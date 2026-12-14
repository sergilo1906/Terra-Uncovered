// El directori i el detall comparteixen les fitxes del catàleg. Els botons només obren vistes.
import { useIsFocused, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, Text, View } from 'react-native';
import { AtlasChoices, AtlasInput } from '../components/AtlasFields';
import { EntryRow, ReadState, SectionHeading } from '../components/Editorial';
import { Type } from '../components/v2/Primitives';
import { TerritoryRecord } from '../components/TerritoryRecord';
import { foundation, space, typography } from '../components/theme';
import { Action, EmptyState, Page, Panel } from '../components/ui';
import { recentAwards, territorialProgress } from '../database/unlocks';
import { recentVisitedTerritories } from '../database/discoveryLedger';
import { directoryPageSize, packageStatus, territoryChildren, territoryEntry, worldCountries, worldZones } from '../geography/catalog';
import { territory, type Territory } from '../geography/model';
import { discoveryWords } from '../i18n/discovery';
import { experience } from '../i18n/experience';
import { unlockWords } from '../i18n/unlocks';
import type { LandmarkRow } from '../landmarks/catalog';
import { atlasCoordinates, continentName, searchAtlas, type TerritoryProgress } from '../services/discoverAtlas';
import { useAtlasSession, useExploration } from '../services/ExplorationProvider';
import { useAtlasQuery } from '../services/useAtlasQuery';
import { useUnlockRevision } from '../unlock/useUnlockRevision';
import { catalogName } from '../utils/catalogNames';
import { routeText } from '../utils/routeParams';

export function TerritoriesScreen() {
  const { id: param, divisions } = useLocalSearchParams<{ id?: string; divisions?: string }>();
  const id = routeText(param);
  if (divisions !== undefined) return <TerritoryDivisions key={routeText(divisions)} id={routeText(divisions)} />;
  return param !== undefined ? <TerritoryDetails key={id} id={id} /> : <TerritoryDirectory />;
}

function TerritoryDetails({ id }: { id?: string }) {
  const { t, lang, scope, fogEpoch, appActive } = useAtlasSession();
  const router = useRouter();
  const words = unlockWords[lang];
  const copy = discoveryWords[lang];
  const revision = useUnlockRevision(scope);
  const load = useCallback(async () => {
    if (!id) return null;
    const record = await territorialProgress(id, scope);
    if (!record) return null;
    const { entry } = record;
    const [parent, country] = await Promise.all([
      entry.detail.parent ? territoryEntry(entry.detail.parent) : null,
      entry.kind !== 'country' ? territoryEntry(`country:${entry.country}`) : null,
    ]);
    return { record, parent, country };
  }, [id, scope]);
  const query = useAtlasQuery(`${scope}:${fogEpoch}:${id}:${appActive}`, load, revision);
  const detail = query.data;
  const parent = detail?.parent;
  const country = detail?.country;
  const back = () => { if (router.canGoBack()) router.back(); else router.replace('/discover'); };
  return <Page title={words.title} standalone profile={false} back={back} editorial locationAlerts={false}>
    {!detail ? detail === null ? <EmptyState title={words.title} message={words.missing} />
      : <ReadState loading={words.loading} failed={query.failed ? words.error : undefined}
        retry={{ label: t.retry, onPress: query.refresh }} /> : <>
      <Panel textured>
        <TerritoryRecord record={detail.record} parentName={[parent?.[lang], country?.[lang]].filter(Boolean).join(' · ')} full
          selectZone={(zone) => router.push({ pathname: '/territories', params: { id: zone } })}
          frame={() => {
            const { id, lat, lon, kind } = detail.record.entry;
            router.dismissTo({ pathname: '/explore', params: {
              ...atlasCoordinates(lat, lon), territoryId: id, placeZoom: kind === 'country' ? '5' : '9', recordKind: 'territory', recordId: id,
            } });
          }} />
        <View style={foundation.actions}>
          {parent && <Action compact secondary label={parent[lang]}
            onPress={() => router.push({ pathname: '/territories', params: { id: parent.id } })} />}
          {country && <Action compact secondary label={country[lang]}
            onPress={() => router.push({ pathname: '/territories', params: { id: country.id } })} />}
          {detail.record.entry.kind !== 'municipality' && detail.record.entry.kind !== 'district' &&
            <Action compact secondary label={copy.browseDivisions}
              onPress={() => router.push({ pathname: '/territories', params: { divisions: detail.record.entry.id } })} />}
          <Action compact secondary icon="pin" label={detail.record.entry.kind === 'country' ? copy.browsePlaces : copy.relatedPlaces}
            onPress={() => router.push({ pathname: '/places', params: { country: detail.record.entry.country,
              territory: detail.record.entry.kind === 'country' ? undefined : detail.record.entry.id } })} />
        </View>
      </Panel>
      {__DEV__ && scope === 'simulation' && <TerritorySimulation data={detail.record} refresh={query.refresh} />}
    </>}
  </Page>;
}

function TerritoryDirectory() {
  const { t, lang, scope, fogEpoch, appActive } = useAtlasSession();
  const visible = useIsFocused() && appActive;
  const router = useRouter();
  const words = unlockWords[lang];
  const copy = discoveryWords[lang];
  const [term, setTerm] = useState('');
  const [stableTerm, setStableTerm] = useState('');
  const [continent, setContinent] = useState('');
  const [chapter, setChapter] = useState<'world' | 'visited' | 'unlocked'>('world');
  const normalized = catalogName(term);
  const searching = normalized.length >= 2;
  useEffect(() => {
    const timer = setTimeout(() => setStableTerm(normalized), 250);
    return () => clearTimeout(timer);
  }, [normalized]);
  const load = useCallback(async () => {
    const [countries, awards, visits] = await Promise.all([worldCountries(), chapter === 'unlocked' ? recentAwards(scope) : [],
      chapter === 'visited' ? recentVisitedTerritories(scope) : []]);
    const visited = (await Promise.all(visits.map(({ id }) => territoryEntry(id)))).filter((entry) => !!entry);
    return { countries, awards, visited };
  }, [scope, chapter]);
  const revision = useUnlockRevision(scope, true);
  const directory = useAtlasQuery(`${scope}:${fogEpoch}:${chapter}`, load, revision, visible && !searching);
  const loadSearch = useCallback((current: () => boolean) => searchAtlas(stableTerm, scope, current, true), [stableTerm, scope]);
  const search = useAtlasQuery(`${scope}:${fogEpoch}:${stableTerm}`, loadSearch, undefined, visible && searching && stableTerm === normalized);
  const result = stableTerm === normalized ? search.data : undefined;
  const rows = useMemo(() => {
    if (searching) return result?.territories ?? [];
    if (!directory.data) return [];
    if (chapter === 'visited') return directory.data.visited;
    if (chapter === 'unlocked') return [];
    return directory.data.countries.filter((entry) => !continent || entry.detail.continent === continent)
      .sort((a, b) => a[lang].localeCompare(b[lang], lang) || a.id.localeCompare(b.id));
  }, [searching, result, directory.data, chapter, continent, lang]);
  const continents = [...new Set((directory.data?.countries ?? []).flatMap(({ detail }) => detail.continent ? [detail.continent] : []))];
  const select = (id: string) => router.push({ pathname: '/territories', params: { id } });
  const unavailable = searching ? !result : !directory.data;
  const state = searching && stableTerm === normalized ? search : directory;
  return <Page title={copy.world} scroll={false} standalone profile={false} editorial locationAlerts={false}
    back={() => { if (router.canGoBack()) router.back(); else router.replace('/discover'); }}>
    <FlatList data={rows} keyExtractor={({ id }) => id} keyboardShouldPersistTaps="handled" initialNumToRender={16}
      contentContainerStyle={[foundation.column, foundation.pageContent, { gap: space.xs }]}
      ListHeaderComponent={<View style={{ gap: space.md }}>
        <AtlasInput accessibilityLabel={words.search} placeholder={words.search} value={term}
          onChangeText={setTerm} maxLength={80} returnKeyType="search" />
        {!!normalized && !searching && <Type tone="textSecondary">{copy.shortSearch}</Type>}
        {!searching && <Panel>
          <AtlasChoices label={words.title} options={[
            { value: 'world', label: copy.countries }, { value: 'visited', label: words.visited },
            { value: 'unlocked', label: words.unlocked },
          ]} selected={chapter} onChange={setChapter} />
          {chapter === 'world' && !!continents.length && <AtlasChoices label={copy.continent} options={[{ value: '', label: copy.all }, ...continents.map((value) => ({
            value, label: continentName(value, lang),
          }))]} selected={continent} onChange={setContinent} />}
        </Panel>}
        {unavailable && <ReadState loading={words.loading} failed={state.failed ? words.error : undefined}
          retry={{ label: t.retry, onPress: state.refresh }} />}
        {!unavailable && rows.length === 0 && (searching || chapter !== 'unlocked' || !directory.data?.awards.length) && <EmptyState message={words.none} />}
        {!searching && !!rows.length && <SectionHeading title={chapter === 'world' ? copy.countries : copy.latest} detail={String(rows.length)} />}
      </View>}
      renderItem={({ item }) => <Panel style={{ paddingVertical: 0 }}><EntryRow title={item[lang]}
        detail={item.kind === 'country' ? [continentName(item.detail.continent, lang),
          item.detail.type === 'Sovereign country' ? copy.roleNation : copy.roleEntity].filter(Boolean).join(' · ')
          : [words.type[item.kind as keyof typeof words.type] ?? copy.territory, result?.countryNames.get(item.country)?.[lang]].filter(Boolean).join(' · ')}
        onPress={() => select(item.id)} /></Panel>}
      ListFooterComponent={!searching && chapter === 'unlocked' && directory.data ? <View style={{ gap: space.sm }}>
        {!!directory.data.awards.length && <><SectionHeading title={words.history} />
          <Panel>{directory.data.awards.map((award) => <EntryRow key={award.territory}
            title={lang === 'es' ? award.name_es : award.name_en} detail={experience[lang].unlocked} onPress={() => select(award.territory)} />)}</Panel></>}
      </View> : undefined} />
  </Page>;
}

function TerritoryDivisions({ id }: { id?: string }) {
  const { t, lang } = useAtlasSession();
  const router = useRouter();
  const copy = discoveryWords[lang];
  const words = unlockWords[lang];
  const [page, setPage] = useState(0);
  const load = useCallback(async () => {
    const entry = id && await territoryEntry(id);
    if (!entry) return null;
    const [children, zones] = await Promise.all([territoryChildren(entry, lang, page * directoryPageSize),
      page === 0 && entry.kind === 'country' ? worldZones(entry.country) : null]);
    return { entry, rows: [...(zones ?? []).map(territory), ...children.slice(0, directoryPageSize)], more: children.length > directoryPageSize };
  }, [id, lang, page]);
  const query = useAtlasQuery(`${id}:${lang}:${page}`, load);
  const data = query.data;
  return <Page title={copy.divisions} subtitle={data?.entry[lang]} scroll={false} standalone profile={false} editorial locationAlerts={false}
    back={() => { if (router.canGoBack()) router.back(); else router.replace('/territories'); }}>
    <FlatList key={page} data={data?.rows ?? []} keyExtractor={({ id }) => id} initialNumToRender={16}
      contentContainerStyle={[foundation.column, foundation.pageContent, { gap: space.xs }]}
      ListEmptyComponent={data === undefined ? <ReadState loading={words.loading} failed={query.failed ? words.error : undefined}
        retry={{ label: t.retry, onPress: query.refresh }} /> : <EmptyState message={data ? words.none : t.routeUnavailable} />}
      ListHeaderComponent={data && packageStatus(data.entry.country) === 'available' ? <Panel><Text style={typography.body}>{words.missing}</Text>
        <Action secondary label={experience[lang].download} onPress={() => router.push({ pathname: '/settings',
          params: { section: 'catalogs', country: data.entry.country } })} /></Panel> : undefined}
      renderItem={({ item }: { item: Territory }) => <Panel style={{ paddingVertical: 0 }}><EntryRow title={item[lang]}
        detail={words.type[item.kind as keyof typeof words.type] ?? copy.territory}
        onPress={() => router.push({ pathname: '/territories', params: { id: item.id } })} /></Panel>}
      ListFooterComponent={data && (page > 0 || data.more) ? <View style={foundation.actions}>
        {page > 0 && <Action secondary compact label={copy.previous} onPress={() => setPage((value) => value - 1)} />}
        {data.more && <Action secondary compact label={copy.more} onPress={() => setPage((value) => value + 1)} />}
      </View> : undefined} />
  </Page>;
}

function TerritorySimulation({ data, refresh }: { data: TerritoryProgress; refresh: () => void }) {
  const { trip, t, lang, resetProgress, busy } = useExploration();
  const words = unlockWords[lang];
  const [working, setWorking] = useState(false);
  const [failed, setFailed] = useState(false);
  if (trip) return null;
  async function run(place?: LandmarkRow, reset = false) {
    setWorking(true);
    setFailed(false);
    try {
      if (reset) await resetProgress();
      else {
        const { simulateUnlockEvidence } = await import('../development/unlockSimulation');
        await simulateUnlockEvidence(data.entry.id, place);
      }
      refresh();
    } catch { setFailed(true); }
    finally { setWorking(false); }
  }
  return <Panel>
    <Text style={typography.eyebrow}>{words.simulate}</Text>
    {failed && <Text accessibilityRole="alert" style={typography.body}>{words.error}</Text>}
    {!!data.rules && <Action compact label={words.simulateDistance} disabled={working} onPress={() => { void run(); }} />}
    {[...data.references, ...data.targets].map((place) => <Action key={place.id} compact secondary disabled={working}
      label={`${words.simulateReference} · ${place[lang]}`} onPress={() => { void run(place); }} />)}
    <Action compact secondary label={t.resetSimulation} disabled={working || busy} onPress={() => { void run(undefined, true); }} />
  </Panel>;
}
