// Permet preparar un viatge amb cartografia local o consultar les regions ja desades.
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Alert, Text, View } from 'react-native';
import { AtlasChoices, AtlasInput, AtlasProgress } from '../components/AtlasFields';
import { EntryRow, ReadState, SectionHeading } from '../components/Editorial';
import { foundation, typography } from '../components/theme';
import { Action, Panel } from '../components/ui';
import { localDataFailure } from '../database/failures';
import { Paths } from 'expo-file-system';
import { searchTerritories } from '../geography/catalog';
import { offlineWords } from '../i18n/offline';
import { offlineByteLimit, planOfflineTiles, readOfflineBounds } from '../maps/offlineRegion';
import {
  activeOfflineRegion, downloadOfflineRegion, estimateOfflineRegion, loadOfflineRegions, offlineRegions, pauseOfflineRegion,
  removeOfflineRegion, subscribeOfflineRegions, type OfflineEstimate, type OfflineRegion,
} from '../maps/regionDownloads';
import { atlasTerritoryBounds } from '../maps/unlockGeometry';
import { useExploration } from '../services/ExplorationProvider';
import { useAtlasQuery } from '../services/useAtlasQuery';
import type { Bounds } from '../types/exploration';
import { formatNumber } from '../utils/format';

const levels = [6, 9, 12, 14] as const;
const editionDate = (edition: string) => `${edition.slice(0, 4)}-${edition.slice(4, 6)}-${edition.slice(6, 8)}`;
type Area = { name: string; bounds: Bounds; replacement?: OfflineRegion };

export function OfflineMapSettings({ initialArea }: { initialArea?: string }) {
  const { lang, t, localAtlasOnly } = useExploration();
  const copy = offlineWords[lang];
  const router = useRouter();
  const areas = useSyncExternalStore(subscribeOfflineRegions, offlineRegions, offlineRegions);
  const [area, setArea] = useState<Area | undefined>(() => {
    const bounds = readOfflineBounds(initialArea);
    return bounds && { bounds, name: copy.userArea };
  });
  const [term, setTerm] = useState('');
  const [zoom, setZoom] = useState<number>(14);
  const [estimate, setEstimate] = useState<OfflineEstimate>();
  const [busy, setBusy] = useState(false);
  const [error, showError] = useState('');
  const estimateRequest = useRef<AbortController>(null);
  const choice = useRef(0);
  const review = useCallback(() => loadOfflineRegions(), []);
  const inventory = useAtlasQuery('offline-maps', review);
  const search = useCallback(() => term.trim().length >= 2 ? searchTerritories(term.trim()) : Promise.resolve([]), [term]);
  const results = useAtlasQuery(term, search).data ?? [];
  const tiles = area && planOfflineTiles(area.bounds, zoom);
  const size = (bytes: number) => `${formatNumber(bytes / 1_000_000, lang, 2)} MB`;
  const selectedPack = activeOfflineRegion();
  useEffect(() => () => estimateRequest.current?.abort(), []);

  async function choose(id: string, name: string, lon: number) {
    if (busy || estimateRequest.current) return;
    const request = ++choice.current;
    setEstimate(undefined);
    showError('');
    const bounds = await atlasTerritoryBounds(id, lon).catch(() => undefined);
    if (request !== choice.current) return;
    if (!bounds) { showError(copy.failedMap); return; }
    const [west, south, east, north] = bounds;
    setArea({ name, bounds: { west, south, east, north } });
    setTerm('');
  }

  async function measure() {
    if (!area || !tiles || localAtlasOnly || busy || estimateRequest.current) return;
    // Una cerca anterior no pot substituir l'àrea de la qual ja mesurem una tessel·la.
    choice.current++;
    setBusy(true);
    showError('');
    const controller = new AbortController();
    estimateRequest.current = controller;
    try {
      const value = await estimateOfflineRegion(area.name, area.bounds, zoom, controller.signal, area.replacement?.id);
      if (value.plan.edition === area.replacement?.edition && zoom === area.replacement?.zoom) {
        showError(copy.sameEdition);
      } else setEstimate(value);
    } catch { if (!controller.signal.aborted) showError(copy.failedMap); }
    finally { estimateRequest.current = null; setBusy(false); }
  }

  async function download(selection: OfflineEstimate | { id: string }) {
    setBusy(true);
    showError('');
    try {
      if (await downloadOfflineRegion(selection)) setEstimate(undefined);
    } catch (failure) { showError(localDataFailure(failure) === 'storageFull' ? t.storageFull : copy.failedMap); }
    finally { setBusy(false); }
  }

  function confirmDownload() {
    if (!estimate) return;
    Alert.alert(copy.download, copy.networkHint, [
      { text: t.cancel, style: 'cancel' }, { text: t.continue, onPress: () => { void download(estimate); } },
    ]);
  }

  function open(region: OfflineRegion, request: number) {
    const { west, east, south, north } = region.bounds;
    router.dismissTo({ pathname: '/explore', params: {
      placeLat: String((south + north) / 2), placeLon: String((west + east) / 2),
      placeZoom: String(Math.max(4, region.zoom - 1)), placeFocus: `local-${region.id}-${request}`, offlineMap: region.id,
    } });
  }

  function remove(region: OfflineRegion) {
    Alert.alert(copy.remove, copy.removeHint, [
      { text: t.cancel, style: 'cancel' }, { text: t.erase, style: 'destructive', onPress: () => {
        void removeOfflineRegion(region.id, region.ready).catch(() => showError(copy.failedMap));
      } },
    ]);
  }

  return <>
    <Panel><Text style={typography.body}>{copy.mapWorld}</Text>
      <Text style={typography.small}>{copy.detail}</Text>
      <Text style={typography.small}>{copy.delayed}</Text>
    </Panel>
    <Panel>
      <Text accessibilityRole="header" style={typography.subheading}>{copy.chooseArea}</Text>
      <AtlasInput value={term} onChangeText={setTerm} editable={!busy} maxLength={75} accessibilityLabel={copy.areas}
        placeholder={copy.areas} />
      {results.slice(0, 7).map((entry) => <EntryRow key={entry.id} title={entry[lang]}
        onPress={() => { void choose(entry.id, entry[lang], entry.lon); }} />)}
      {area && <>
        <AtlasInput value={area.name} onChangeText={(name) => { setArea({ ...area, name }); setEstimate(undefined); }}
          editable={!busy} maxLength={100} label={copy.mapName} />
        <Text style={typography.small}>{copy.areaCoverage} · {copy.latitude} {formatNumber(area.bounds.south, lang, 4)}° → {formatNumber(area.bounds.north, lang, 4)}°
          {' · '}{copy.longitude} {formatNumber(area.bounds.west, lang, 4)}° → {formatNumber(area.bounds.east, lang, 4)}°</Text>
        <AtlasChoices label={copy.maxDetail} selected={String(zoom)} options={levels.map((value) => ({ value: String(value), label: String(value) }))}
          disabled={busy} onChange={(value) => { setZoom(Number(value)); setEstimate(undefined); }} />
        <Text style={typography.label}>{tiles ? `${copy.tileCount} · ${formatNumber(tiles.length, lang)}` : copy.tooWide}</Text>
        <Text style={typography.small}>{copy.maxNetwork} · {size(offlineByteLimit)} · {copy.available} {size(Paths.availableDiskSpace)}</Text>
        {localAtlasOnly && <Text style={typography.small}>{t.localAtlasDetail}</Text>}
        {estimate ? <>
          <Text style={typography.body}>{copy.sampled} · {size(estimate.estimatedBytes)}</Text>
          <Text style={typography.small}>{copy.edition} · {editionDate(estimate.plan.edition)}. {copy.sampleNote}</Text>
          <Action label={copy.download} disabled={busy || !!selectedPack || localAtlasOnly} onPress={confirmDownload} />
        </> : <Action label={copy.sampling} secondary disabled={!tiles || busy || localAtlasOnly} onPress={() => { void measure(); }} />}
      </>}
      {!!error && <Text accessibilityRole="alert" style={typography.body}>{error}</Text>}
    </Panel>
    <SectionHeading title={copy.savedMaps} />
    {!inventory.data && <ReadState loading={t.loadingRecords} failed={inventory.failed ? copy.failedMap : undefined}
      retry={{ label: t.retry, onPress: inventory.refresh }} />}
    {inventory.data && !areas.length && <Text style={typography.bodyLight}>{copy.emptyMaps}</Text>}
    {areas.map((region) => <Panel key={region.id}>
      <Text accessibilityRole="header" style={typography.subheading}>{region.name}</Text>
      <Text style={typography.small}>{region.ready ? copy.localDetail : copy.incomplete} · {size(region.bytes)}</Text>
      <Text style={typography.small}>{copy.edition} {editionDate(region.edition)} · {copy.maxDetail} {region.zoom}</Text>
      {!region.ready && <>
        <AtlasProgress label={copy.progress} value={region.total > 0 ? region.tiles / region.total : undefined}
          loading={selectedPack === region.id && region.total <= 0} />
        <Text style={typography.small}>{region.total > 0 ? `${region.tiles}/${region.total} · ` : ''}{size(region.received)}</Text>
      </>}
      <View style={foundation.actions}>
        {region.ready ? <>
          <Action label={copy.localView} compact onPress={() => open(region, Date.now())} />
          <Action label={copy.replace} compact secondary disabled={busy || localAtlasOnly}
            onPress={() => { choice.current++; setArea({ ...region, replacement: region }); setZoom(region.zoom); setEstimate(undefined); }} />
        </> : selectedPack === region.id ? <Action label={copy.pause} compact secondary onPress={() => pauseOfflineRegion(region.id)} />
          : <Action label={copy.resume} compact secondary disabled={busy || !!selectedPack || localAtlasOnly}
            onPress={() => { void download({ id: region.id }); }} />}
        {selectedPack !== region.id && <Action label={copy.remove} compact secondary onPress={() => remove(region)} />}
      </View>
    </Panel>)}
  </>;
}
