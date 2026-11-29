// Llista llocs, segells i referències del territori sense iniciar el GPS.
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Image, Switch, Text, View } from 'react-native';
import { foundation, palette, typography } from '../components/theme';
import { Action, Page, Panel } from '../components/ui';
import { landmarkVisits, markLandmarkEventSeen, recentLandmarkEvents, type LandmarkVisit } from '../database/landmarkVisits';
import { getPreference, savePreference } from '../database/preferences';
import { packageStatus } from '../geography/catalog';
import { locateTerritories } from '../geography/locate';
import { landmarkWords } from '../i18n/landmarks';
import { getLandmark, landmarkInfo, type LandmarkRow, type PlaceCategory, territoryLandmarks, visibleLandmarks } from '../landmarks/catalog';
import { landmarkIcons } from '../landmarks/icons';
import { useLandmarkRevision } from '../landmarks/useLandmarkRevision';
import { useExploration } from '../services/ExplorationProvider';
import { useAtlasQuery } from '../services/useAtlasQuery';
import type { Fix } from '../types/exploration';
import { formatNumber } from '../utils/format';
import { distanceMeters } from '../utils/geo';

const preferenceKey = 'landmarkNotices';
const ranges = [5, 25, 100];

export function LandmarksScreen() {
  const { fix, lang, t, scope, trip, fogEpoch } = useExploration();
  const revision = useLandmarkRevision();
  const words = landmarkWords[lang];
  const router = useRouter();
  const params = useLocalSearchParams<{ placeId?: string; country?: string }>();
  const [distance, setDistance] = useState(25);
  const [category, setCategory] = useState<PlaceCategory | 'all'>('all');
  const [status, setStatus] = useState<'all' | 'visited' | 'pending'>('all');
  const [territory, chooseTerritory] = useState('');
  const [selected, setSelected] = useState<LandmarkRow>();
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [pinned, events, notices] = await Promise.all([
      params.placeId ? getLandmark(params.placeId, params.country) : null,
      recentLandmarkEvents(scope), getPreference(preferenceKey),
    ]);
    const at: Fix | null = pinned ? { latitude: pinned.lat, longitude: pinned.lon, timestamp: Date.now(), accuracy: 5 } : fix;
    const location = at ? await locateTerritories(at) : null;
    const country = pinned?.country ?? location?.country?.country;
    const divisions = [...location?.territories ?? [], ...location?.country ? [location.country] : []];
    const active = divisions.find(({ id }) => id === territory) ?? divisions.find(({ kind }) => kind === 'zone') ?? divisions[0];
    const targets = country && active ? await territoryLandmarks(country, active.id) : null;
    const nearby = at ? await visibleLandmarks({
      west: at.longitude - distance / (111 * Math.max(.06, Math.cos(at.latitude * Math.PI / 180))),
      east: at.longitude + distance / (111 * Math.max(.06, Math.cos(at.latitude * Math.PI / 180))),
      south: Math.max(-90, at.latitude - distance / 110), north: Math.min(90, at.latitude + distance / 110),
    }, 13, country) : [];
    const places = [...new Map([...(pinned ? [pinned] : []), ...nearby, ...(targets?.places ?? [])].map((place) => [place.id, place])).values()];
    const ids = [...places.map(({ id }) => id), ...(targets?.references.map(({ id }) => id) ?? [])];
    const visits = await landmarkVisits(ids, scope);
    return { pinned, at, events, notices: notices === 'true', country, divisions, active, targets, places, visits };
  }, [distance, fix, params.country, params.placeId, scope, territory]);
  const { data, failed, refresh } = useAtlasQuery(`${scope}:${fogEpoch}:${revision}:${params.placeId ?? ''}`, load);

  const onMap = useCallback((place: LandmarkRow) => {
    router.dismissTo({ pathname: '/explore', params: {
      placeLat: String(place.lat), placeLon: String(place.lon), placeFocus: String(Date.now()),
    } });
  }, [router]);

  async function localAction(action: () => Promise<unknown>) {
    setBusy(true);
    try { await action(); refresh(); }
    finally { setBusy(false); }
  }

  const rows = data?.places.map((place) => ({ place, visit: data.visits.get(place.id), km: data.at
    ? distanceMeters(data.at, { latitude: place.lat, longitude: place.lon }) / 1000 : 0 }))
    .filter(({ place, visit, km }) => km <= distance && (category === 'all' || category === place.category) &&
      (!territory || landmarkInfo(place).territories.includes(territory)) &&
      (status === 'all' || (status === 'visited' ? !!visit : !visit && place.dwell > 0)))
    .sort((a, b) => a.km - b.km || b.place.score - a.place.score).slice(0, 55);
  const active = data?.pinned ?? undefined;
  const activeVisit = active && data?.visits.get(active.id);
  const unread = !trip && data?.notices ? data.events.find(({ shown }) => !shown) : undefined;

  function statusLabel(place: LandmarkRow, visit?: LandmarkVisit) {
    return visit ? words.visited : place.dwell ? words.pending : words.info;
  }

  function card(place: LandmarkRow, visit?: LandmarkVisit) {
    const info = landmarkInfo(place);
    const names = data?.divisions.filter(({ id }) => info.territories.includes(id)).map((entry) => entry[lang]) ?? [];
    const roles = [...new Set(Object.values(info.roles).map(({ type }) => type === 'exploration-reference' ? words.referenceCity
      : type === 'regional-seat' ? words.seat : words.roles[type as keyof typeof words.roles] ?? words.capital))];
    return <Panel>
      <View style={foundation.actions}>
        <Image source={landmarkIcons[place.icon]} style={{ width: 34, height: 34 }} accessible={false} />
        <Text style={typography.title}>{place[lang]}</Text>
      </View>
      <Text style={typography.label}>{words.categories[place.category]} · {statusLabel(place, visit)}</Text>
      {roles.slice(0, 3).map((role) => <Text key={role} style={typography.small}>{role}</Text>)}
      {visit && <Text style={typography.body}>{new Date(visit.first_at).toLocaleDateString(lang)} · {visit.visits}</Text>}
      <Text style={typography.body}>{place.dwell ? `${place.dwell / 60_000} ${words.requirements}` : words.review}</Text>
      {!!names.length && <Text style={typography.small}>{names.join(' · ')}</Text>}
      <Text style={typography.small}>{words.exterior}</Text>
      <Action label={words.openMap} onPress={() => onMap(place)} icon="map" />
    </Panel>;
  }

  return <Page title={words.title} standalone profile={false} back={() => router.back()}>
    {failed && <Panel><Text accessibilityRole="alert" style={typography.body}>{t.databaseError}</Text>
      <Action label={t.retry} secondary onPress={refresh} /></Panel>}
    {!data && !failed && <Panel><Text style={typography.body}>{t.loadingRecords}</Text></Panel>}
    {!!unread && <Panel>
      <Text style={typography.eyebrow}>{words.unread}</Text>
      <Text style={typography.title}>{lang === 'es' ? unread.name_es : unread.name_en}</Text>
      <Action label={words.acknowledge} disabled={busy} compact secondary
        onPress={() => { void localAction(() => markLandmarkEventSeen(unread.place)).catch(() => undefined); }} />
    </Panel>}
    {active && card(active, activeVisit)}
    {data && <Panel>
      <Text style={typography.eyebrow}>{words.territory}</Text>
      <Text style={typography.title}>{data.active?.[lang] ?? (data.at ? words.location : words.title)}</Text>
      {!data.at && <Text style={typography.body}>{words.noPosition}</Text>}
      {!!data.country && packageStatus(data.country, 'landmarks') === 'available' && <Text style={typography.body}>{words.missing}</Text>}
      {!!data.targets?.references.length && <Text style={typography.body}>
        {words.reference} · {data.targets.references.map((place) => place[lang]).join(', ')}</Text>}
      {!!data.targets?.rule?.available && <Text style={typography.body}>
        {words.progress} · {data.targets.places.filter((place) => place.eligible && data.visits.has(place.id)).length}/{data.targets.rule.minimum}</Text>}
      {!!data.divisions.length && <View style={foundation.actions}>
        <Action label={words.all} secondary={!!territory} compact onPress={() => chooseTerritory('')} />
        {data.divisions.map((entry) => <Action key={entry.id} label={entry[lang]} compact
          secondary={territory !== entry.id} onPress={() => chooseTerritory(entry.id)} />)}
      </View>}
    </Panel>}
    {data?.at && <Panel>
      <Text style={typography.eyebrow}>{words.near}</Text>
      <Text style={typography.small}>{words.filterDistance} · {data.pinned ? words.fixed : words.location}</Text>
      <View style={foundation.actions}>{ranges.map((km) => <Action key={km} label={`${km} km`} compact secondary={distance !== km}
        onPress={() => setDistance(km)} />)}</View>
      <Text style={typography.small}>{words.filterCategory}</Text>
      <View style={foundation.actions}>
        <Action label={words.all} secondary={category !== 'all'} compact onPress={() => setCategory('all')} />
        {(Object.keys(words.categories) as PlaceCategory[]).map((key) => <Action key={key} label={words.categories[key]}
          secondary={category !== key} compact onPress={() => setCategory(key)} />)}
      </View>
      <Text style={typography.small}>{words.filterStatus}</Text>
      <View style={foundation.actions}>{(['all', 'visited', 'pending'] as const).map((key) =>
        <Action key={key} label={words[key]} compact secondary={status !== key} onPress={() => setStatus(key)} />)}</View>
      {!rows?.length && <Text style={typography.body}>{words.noPlaces}</Text>}
    </Panel>}
    {rows?.filter(({ place }) => place.id !== active?.id).map(({ place, visit, km }) => <View key={place.id}>
      <Action label={`${place[lang]} · ${formatNumber(Math.round(km * 10) / 10, lang)} km · ${statusLabel(place, visit)}`}
        secondary onPress={() => setSelected(selected?.id === place.id ? undefined : place)} />
      {selected?.id === place.id && card(place, visit)}
    </View>)}
    {scope === 'real' && <Panel>
      <Text style={typography.eyebrow}>{words.history}</Text>
      <View style={foundation.actions}>
        <Text style={typography.body}>{words.notifications}</Text>
        <Switch accessibilityLabel={words.notifications} value={data?.notices ?? false} disabled={busy || !data}
          trackColor={{ false: palette.border, true: palette.moss }}
          onValueChange={(enabled) => { void localAction(() => savePreference(preferenceKey, String(enabled))).catch(() => undefined); }} />
      </View>
      {data?.events.map((event) => <Text key={event.place} style={typography.body}>
        {lang === 'es' ? event.name_es : event.name_en} · {new Date(event.discovered_at).toLocaleDateString(lang)}</Text>)}
    </Panel>}
  </Page>;
}
