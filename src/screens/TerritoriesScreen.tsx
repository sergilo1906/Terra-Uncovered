// El directori i el detall comparteixen les fitxes del catàleg. Els botons només obren vistes.
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { AtlasInput } from '../components/AtlasFields';
import { EntryRow, ReadState, SectionHeading } from '../components/Editorial';
import { TerritoryRecord } from '../components/TerritoryRecord';
import { foundation, typography } from '../components/theme';
import { Action, EmptyState, Page, Panel } from '../components/ui';
import { recentAwards, territorialProgress } from '../database/unlocks';
import { latestRecordedFix } from '../database/explorationRepository';
import { territoryEntry, worldCountries } from '../geography/catalog';
import { locateTerritories } from '../geography/locate';
import { experience } from '../i18n/experience';
import { mapViewWords } from '../i18n/mapView';
import { unlockWords } from '../i18n/unlocks';
import type { LandmarkRow } from '../landmarks/catalog';
import { atlasCoordinates, searchAtlas, type TerritoryProgress } from '../services/discoverAtlas';
import { useAtlasSession, useExploration } from '../services/ExplorationProvider';
import { useAtlasQuery } from '../services/useAtlasQuery';
import { useUnlockRevision } from '../unlock/useUnlockRevision';
import { routeText } from '../utils/routeParams';

export function TerritoriesScreen() {
  const { id: param } = useLocalSearchParams<{ id?: string }>();
  const id = routeText(param);
  return param !== undefined ? <TerritoryDetails key={id} id={id} /> : <TerritoryDirectory />;
}

function TerritoryDetails({ id }: { id?: string }) {
  const { t, lang, scope, fogEpoch, appActive } = useAtlasSession();
  const router = useRouter();
  const words = unlockWords[lang];
  const labels = mapViewWords[lang];
  const revision = useUnlockRevision(scope);
  const load = useCallback(async () => {
    if (!id) return null;
    const record = await territorialProgress(id, scope);
    const parent = record && record.entry.kind !== 'country' ? await territoryEntry(`country:${record.entry.country}`) : null;
    return record ? { record, parent } : null;
  }, [id, scope]);
  const query = useAtlasQuery(`${scope}:${fogEpoch}:${id}:${appActive}`, load, revision);
  const detail = query.data;
  const parent = detail?.parent;
  const back = () => { if (router.canGoBack()) router.back(); else router.replace('/discover'); };
  return <Page standalone profile={false} back={back}>
    {!detail ? detail === null ? <EmptyState title={words.title} message={words.missing} />
      : <ReadState loading={words.loading} failed={query.failed ? words.error : undefined}
        retry={{ label: t.retry, onPress: query.refresh }} /> : <>
      <Panel textured>
        <TerritoryRecord record={detail.record} parentName={detail.parent?.[lang]} full selectZone={(zone) =>
          router.push({ pathname: '/territories', params: { id: zone } })} />
        <View style={foundation.actions}>
          <Action label={labels.fit} icon="map" secondary onPress={() => {
            const { lat, lon, kind } = detail.record.entry;
            router.dismissTo({ pathname: '/explore', params: {
              ...atlasCoordinates(lat, lon), territoryId: detail.record.entry.id, placeZoom: kind === 'country' ? '5' : '9',
              recordKind: 'territory', recordId: detail.record.entry.id,
            } });
          }} />
          {parent && <Action compact secondary label={parent[lang]}
            onPress={() => router.push({ pathname: '/territories', params: { id: parent.id } })} />}
        </View>
      </Panel>
      {__DEV__ && scope === 'simulation' && <TerritorySimulation data={detail.record} refresh={query.refresh} />}
    </>}
  </Page>;
}

function TerritoryDirectory() {
  const { t, lang, scope, fogEpoch } = useAtlasSession();
  const router = useRouter();
  const words = unlockWords[lang];
  const [term, setTerm] = useState('');
  const [stableTerm, setStableTerm] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setStableTerm(term.trim()), 250);
    return () => clearTimeout(timer);
  }, [term]);
  const load = useCallback(async (current: () => boolean) => {
    if (stableTerm.length >= 2) return { rows: (await searchAtlas(stableTerm, scope, current)).territories, awards: [] };
    const [fix, countries, awards] = await Promise.all([latestRecordedFix(scope), worldCountries(), recentAwards(scope)]);
    const found = fix && await locateTerritories(fix);
    const nearby = found ? [found.country, ...found.territories].filter((entry) => !!entry) : [];
    return { rows: [...new Map([...nearby, ...countries.slice(0, 24)].map((entry) => [entry.id, entry])).values()], awards };
  }, [scope, stableTerm]);
  const query = useAtlasQuery(`${scope}:${fogEpoch}:${stableTerm}`, load);
  const result = stableTerm === term.trim() ? query.data : undefined;
  const select = (id: string) => router.push({ pathname: '/territories', params: { id } });
  return <Page title={words.title} standalone profile={false} back={() => { if (router.canGoBack()) router.back(); else router.replace('/discover'); }}>
    <AtlasInput accessibilityLabel={words.search}
      placeholder={words.search} value={term} onChangeText={setTerm} maxLength={80} returnKeyType="search" />
    {!result && <ReadState loading={words.loading} failed={stableTerm === term.trim() && query.failed ? words.error : undefined}
      retry={{ label: t.retry, onPress: query.refresh }} />}
    {result && !result.rows.length && <EmptyState message={words.none} />}
    {!!result?.rows.length && <Panel>{result.rows.map((entry) =>
      <EntryRow key={entry.id} title={entry[lang]} detail={words.type[entry.kind as keyof typeof words.type]} onPress={() => select(entry.id)} />)}</Panel>}
    {!!result?.awards.length && <>
      <SectionHeading title={words.history} />
      <Panel>{result.awards.map((award) => <EntryRow key={award.territory}
        title={lang === 'es' ? award.name_es : award.name_en} detail={experience[lang].unlocked}
        onPress={() => select(award.territory)} />)}</Panel>
    </>}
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
