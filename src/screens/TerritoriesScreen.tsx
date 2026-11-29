// Mostra els objectius de l'atles i la recompensa visual sense modificar el progrés físic.
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Switch, Text, TextInput, View } from 'react-native';
import { atlasFields } from '../components/AtlasFields';
import { foundation, palette, typography } from '../components/theme';
import { Action, Page, Panel } from '../components/ui';
import { getPreference, savePreference } from '../database/preferences';
import { totalNewDistance } from '../database/unlockDistance';
import { acknowledgeAwards, recentAwards, territorialProgress } from '../database/unlocks';
import { searchTerritories } from '../geography/catalog';
import { locateTerritories } from '../geography/locate';
import { unlockWords } from '../i18n/unlocks';
import type { LandmarkRow } from '../landmarks/catalog';
import { useExploration } from '../services/ExplorationProvider';
import { useAtlasQuery } from '../services/useAtlasQuery';
import { mmPerKm } from '../unlock/rules';
import { useUnlockRevision } from '../unlock/useUnlockRevision';

const noticesKey = 'territoryNotices';

export function TerritoriesScreen() {
  const { t, lang, scope, fix, fogEpoch, appActive, trip, resetProgress, busy } = useExploration();
  const { id: initialId } = useLocalSearchParams<{ id?: string }>();
  const router = useRouter();
  const words = unlockWords[lang];
  const revision = useUnlockRevision(scope);
  const [selected, select] = useState(initialId);
  const [term, setTerm] = useState('');
  const [world, setWorld] = useState(false);
  const [working, setWorking] = useState(false);
  const [actionError, showError] = useState(false);
  const load = useCallback(async () => {
    const location = fix ? await locateTerritories(fix) : null;
    const nearby = [...location?.territories ?? [], ...location?.country ? [location.country] : []];
    const id = selected || nearby.find(({ kind }) => kind === 'zone')?.id || nearby[0]?.id;
    const choices = term.trim() || world ? await searchTerritories(term, world ? undefined : selected?.split(':')[1] ?? location?.country?.country) : nearby;
    const [progress, awards, notices, newDistance] = await Promise.all([
      id ? territorialProgress(id, scope) : null, recentAwards(scope), getPreference(noticesKey), totalNewDistance(scope),
    ]);
    return { choices, progress, awards, notices: notices === 'true', newDistance };
  }, [fix, scope, selected, term, world]);
  const { data, failed, refresh } = useAtlasQuery(`${scope}:${fogEpoch}:${appActive}`, load, revision);
  const current = data?.progress;
  const unread = !trip && data?.notices ? data.awards.filter(({ shown }) => !shown) : [];
  const names = (rows: LandmarkRow[]) => rows.map((place) => place[lang]).join(', ');
  const km = (mm: number) => `${(mm / mmPerKm).toLocaleString(lang, { maximumFractionDigits: 3 })} km`;
  const kindName = (kind: string) => words.type[kind as keyof typeof words.type] ?? kind;

  async function update(action: () => Promise<unknown>) {
    setWorking(true);
    showError(false);
    try { await action(); refresh(); }
    catch { showError(true); }
    finally { setWorking(false); }
  }

  async function simulate(place?: LandmarkRow) {
    if (!__DEV__ || scope !== 'simulation' || !current || trip) return;
    await update(async () => {
      const { simulateUnlockEvidence } = await import('../development/unlockSimulation');
      await simulateUnlockEvidence(current.entry.id, place);
    });
  }

  return <Page title={words.title} profile={false} standalone back={() => { if (router.canGoBack()) router.back(); else router.replace('/explore'); }}>
    <Panel>
      <Text style={typography.eyebrow}>{scope === 'simulation' ? words.simulate : words.global}</Text>
      <Text style={typography.title}>{km(data?.newDistance ?? 0)}</Text>
      <TextInput style={atlasFields.input} accessibilityLabel={words.search} placeholder={words.search} onChangeText={setTerm} value={term} maxLength={80} />
      <Action compact secondary={!world} label={words.all} onPress={() => setWorld(!world)} />
      {!term && !world && !!data?.choices.length && <Text style={typography.small}>{words.nearby}</Text>}
      <View style={foundation.actions}>{data?.choices.map((entry) => <Action key={entry.id} compact secondary={entry.id !== current?.entry.id}
        label={entry[lang]} onPress={() => select(entry.id)} />)}</View>
      {!!term && !data?.choices.length && <Text style={typography.body}>{words.none}</Text>}
      {!data && !failed && <Text style={typography.body}>{words.loading}</Text>}
      {(failed || actionError) && <><Text accessibilityRole="alert" style={typography.body}>{words.error}</Text><Action compact label={t.retry} onPress={refresh} /></>}
    </Panel>
    {current && <Panel>
      <Text style={typography.eyebrow}>{current.entry.country} · {kindName(current.entry.kind)}</Text>
      <Text style={typography.title}>{current.entry[lang]}</Text>
      <Text style={typography.body}>{current.state === 'unlocked' ? words.unlocked : current.state === 'exploring' ? words.explore : words.unknown} · {current.percent}%</Text>
      {current.inherited && !current.saved && <Text style={typography.body}>{words.inherited} {lang === 'es' ? current.inherited.name_es : current.inherited.name_en}</Text>}
      <Text style={typography.body}>{words.distance} · {km(current.mm)}</Text>
      {current.saved && <Text style={typography.small}>{words[current.saved.method]} · {new Date(current.saved.unlocked_at).toLocaleDateString(lang)}</Text>}
      {!current.saved && current.nearest && <Text style={typography.small}>{words.nearest} · {words[current.nearest]}</Text>}
      {!current.catalogReady && <Text style={typography.small}>{words.missing}</Text>}
      {!!current.totalZones && <Text style={typography.body}>{words.zones} · {current.ownZones}/{current.totalZones}</Text>}
      {current.methods.map((method) => <View key={method.method}>
        <Text style={typography.eyebrow}>{words[method.method]}</Text>
        <Text style={typography.body}>{method.available ? `${method.percent}%` : words.unavailable}</Text>
        {method.available && !method.complete && current.remaining && <Text style={typography.small}>
          {method.method === 'adventurer' ? `${words.landmarks} · ${current.landmarks.length}/${current.rules?.landmarkCount}${(current.rules?.subdivisions ?? 0) > 1 ? ` · ${words.spread} ${current.subdivisions}/${current.rules?.subdivisions}` : ''}`
            : `${words.newKm} · ${km(method.method === 'explorer' ? current.remaining.explorerMm : current.remaining.travelerMm)}${method.method === 'explorer' && current.remaining.reference ? ` · ${words.requires}` : ''}`}</Text>}
        {method.method === 'zone-capital' && method.available && !method.complete && <Text style={typography.small}>
          {words.zones} · {current.ownZones}/{current.requiredZones}{current.capitals.length ? '' : ` · ${words.requires}`}</Text>}
      </View>)}
      {!!current.references.length && <Text style={typography.body}>{words.reference} · {names(current.references)}</Text>}
      {!!current.capitals.length && <Text style={typography.small}>{words.visited} · {names(current.capitals)}</Text>}
      {!!current.landmarks.length && <Text style={typography.body}>{words.landmarks} · {names(current.landmarks)}</Text>}
      {!!current.zones.length && <View style={foundation.actions}>{current.zones.map((zone) => <Action key={zone.id} compact secondary label={zone[lang]} onPress={() => select(zone.id)} />)}</View>}
    </Panel>}
    {__DEV__ && scope === 'simulation' && current && !trip && <Panel>
      <Text style={typography.eyebrow}>{words.simulate}</Text>
      {!!current.rules && <Action compact label={words.simulateDistance} disabled={working} onPress={() => { void simulate(); }} />}
      {[...current.references, ...current.targets].map((place) => <Action key={place.id} compact secondary disabled={working}
        label={`${words.simulateReference} · ${place[lang]}`} onPress={() => { void simulate(place); }} />)}
      <Action compact secondary label={t.resetSimulation} disabled={working || busy} onPress={() => { void update(resetProgress); }} />
    </Panel>}
    {!trip && scope === 'real' && <Panel>
      <View style={foundation.actions}>
        <Text style={typography.body}>{words.notices}</Text>
        <Switch accessibilityLabel={words.notices} value={data?.notices ?? false} disabled={working || !data}
          trackColor={{ false: palette.border, true: palette.moss }} onValueChange={(value) => { void update(() => savePreference(noticesKey, String(value))); }} />
      </View>
      {!!unread.length && <><Text accessibilityLiveRegion="polite" style={typography.body}>{words.awards} · {unread.length}</Text>
        <Action compact label={words.acknowledge} disabled={working} onPress={() => { void update(() => acknowledgeAwards(scope, unread.map(({ territory }) => territory))); }} /></>}
    </Panel>}
    {!!data?.awards.length && <Panel><Text style={typography.eyebrow}>{words.history}</Text>
      {data.awards.map((award) => <Action compact secondary key={award.territory} label={lang === 'es' ? award.name_es : award.name_en}
        onPress={() => select(award.territory)} />)}
    </Panel>}
  </Page>;
}
