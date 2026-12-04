// Llista llocs, segells i referències del territori sense iniciar el GPS.
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Image, StyleSheet, Switch, Text, View } from 'react-native';
import { AtlasStamp, EntryRow, Ledger, ReadState } from '../components/Editorial';
import { foundation, palette, typography } from '../components/theme';
import { Action, EmptyState, Page, Panel } from '../components/ui';
import { landmarkVisits, markLandmarkEventSeen, recentLandmarkEvents, type LandmarkVisit } from '../database/landmarkVisits';
import { activeTrip, latestRecordedFix } from '../database/explorationRepository';
import { getPreference, savePreference } from '../database/preferences';
import { packageStatus, territoryEntry } from '../geography/catalog';
import { locateTerritories } from '../geography/locate';
import { landmarkWords } from '../i18n/landmarks';
import { experience } from '../i18n/experience';
import { getLandmark, landmarkInfo, landmarkObjectives, type LandmarkRow, type PlaceCategory, territoryLandmarks, visibleLandmarks } from '../landmarks/catalog';
import { landmarkIcons } from '../landmarks/icons';
import { useLandmarkRevision } from '../landmarks/useLandmarkRevision';
import { atlasCoordinates, landmarkPosition } from '../services/discoverAtlas';
import { useAtlasSession } from '../services/ExplorationProvider';
import { useAtlasQuery } from '../services/useAtlasQuery';
import { formatDate, formatDistance, formatNumber } from '../utils/format';
import { distanceMeters } from '../utils/geo';
import { routeCountry, routeText } from '../utils/routeParams';

const preferenceKey = 'landmarkNotices';
const ranges = [5, 25, 100];

export function LandmarksScreen() {
  const { placeId, country } = useLocalSearchParams<{ placeId?: string; country?: string }>();
  const id = routeText(placeId);
  return placeId !== undefined ? <LandmarkDetail key={id} id={id} country={routeCountry(country)} /> : <LandmarkCatalogue />;
}

function LandmarkDetail({ id, country }: { id?: string; country?: string }) {
  const { lang, t, scope, units, fogEpoch, appActive } = useAtlasSession();
  const words = experience[lang];
  const labels = landmarkWords[lang];
  const router = useRouter();
  const revision = useLandmarkRevision();
  const load = useCallback(async () => {
    if (!id) return null;
    const [place, visits, fix] = await Promise.all([getLandmark(id, country), landmarkVisits([id], scope), latestRecordedFix(scope)]);
    const nation = country ?? place?.country;
    const parent = nation ? await territoryEntry(`country:${nation}`) : null;
    const visit = visits.get(id);
    const targets = place ? await landmarkObjectives(place) : [];
    const linked = await Promise.all(targets.slice(0, 7).map(({ territory }) => territoryEntry(territory)));
    return { place, visit, parent, linked, fix: fix && (scope === 'simulation' || Date.now() - fix.timestamp < 120_000) ? fix : null };
  }, [id, country, scope]);
  const query = useAtlasQuery(`${scope}:${fogEpoch}:${id}:${appActive}`, load, revision);
  const place = query.data?.place;
  const visit = query.data?.visit;
  const parent = query.data?.parent;
  const fix = query.data?.fix;
  const local = place ? landmarkInfo(place) : undefined;
  const roles = local ? [...new Set(Object.values(local.roles).map(({ type }) => type === 'national' ? labels.capital
    : type === 'exploration-reference' ? labels.referenceCity : type === 'regional-seat' ? labels.seat
      : labels.roles[type as keyof typeof labels.roles]).filter(Boolean))] : [];
  const distance = place && fix ? formatDistance(distanceMeters(fix, landmarkPosition(place)), lang, units) : undefined;
  const back = () => { if (router.canGoBack()) router.back(); else router.replace('/discover'); };
  return <Page standalone profile={false} back={back}>
    {query.data === null ? <EmptyState icon="pin" title={words.places} message={t.routeUnavailable} />
      : !query.data ? <ReadState loading={t.loadingRecords} failed={query.failed ? t.databaseError : undefined}
      retry={{ label: t.retry, onPress: query.refresh }} /> : !place ? <EmptyState icon="pin"
      title={visit ? lang === 'es' ? visit.name_es : visit.name_en : words.places} message={words.landmarkUnavailable}
      action={{ label: words.download, onPress: () => router.push({ pathname: '/settings', params: { section: 'catalogs', country } }) }} /> :
      <Panel>
        <View style={styles.plate}>
          {visit ? <AtlasStamp tone={place.icon === 'capital' ? 'capital' : 'landmark'} size={65} /> :
            <Image source={landmarkIcons[place.icon]} style={styles.inkMark} accessible={false} />}
          <Text style={typography.eyebrow}>{labels.categories[place.category]}{parent ? ` · ${parent[lang]}` : ''}</Text>
          <Text accessibilityRole="header" style={styles.name}>{place[lang]}</Text>
          <Text style={typography.label}>{visit ? labels.visited : place.dwell ? labels.pending : words.reference}</Text>
        </View>
        <Ledger items={[
          ...(visit ? [{ label: words.discoveredAt, value: formatDate(visit.first_at, lang) },
            { label: words.lastFound, value: formatDate(visit.last_at, lang) }] : []),
          ...(distance ? [{ label: labels.filterDistance, value: distance }] : []),
        ]} />
        {roles.length > 0 && <Text style={typography.body}>{roles.join(' · ')}</Text>}
        <Text accessibilityRole="header" style={typography.subheading}>{words.visitConditions}</Text>
        <Text style={typography.body}>{place.dwell ? `${formatNumber(place.dwell / 60_000, lang, 1)} ${labels.requirements}` : labels.review}</Text>
        {place.access === 'exterior' && <Text style={typography.body}>{words.usableExterior}</Text>}
        <Text style={typography.small}>{labels.exterior}</Text>
        <Action label={labels.openMap} icon="map" onPress={() => router.dismissTo({ pathname: '/explore',
          params: { ...atlasCoordinates(place.lat, place.lon), recordKind: 'place', recordId: place.id, recordCountry: place.country } })} />
        {!!query.data.linked.filter(Boolean).length && <Text accessibilityRole="header" style={typography.subheading}>{words.landmarkUse}</Text>}
        {query.data.linked.map((entry) => entry && <EntryRow key={entry.id} title={entry[lang]} detail={words.objective}
          onPress={() => router.push({ pathname: '/territories', params: { id: entry.id } })} />)}
      </Panel>}
  </Page>;
}

function LandmarkCatalogue() {
  const { lang, t, units, scope, fogEpoch, appActive } = useAtlasSession();
  const revision = useLandmarkRevision();
  const words = landmarkWords[lang];
  const router = useRouter();
  const [distance, setDistance] = useState(25);
  const [category, setCategory] = useState<PlaceCategory | 'all'>('all');
  const [status, setStatus] = useState<'all' | 'visited' | 'pending'>('all');
  const [territory, chooseTerritory] = useState('');
  const [busy, setBusy] = useState(false);
  const [actionFailed, setActionFailed] = useState(false);

  const load = useCallback(async () => {
    const [at, trip, events, notices] = await Promise.all([
      latestRecordedFix(scope), activeTrip(scope),
      recentLandmarkEvents(scope), getPreference(preferenceKey),
    ]);
    const location = at ? await locateTerritories(at) : null;
    const country = location?.country?.country;
    const divisions = [...location?.territories ?? [], ...location?.country ? [location.country] : []];
    const active = divisions.find(({ id }) => id === territory) ?? divisions.find(({ kind }) => kind === 'zone') ?? divisions[0];
    const targets = country && active ? await territoryLandmarks(country, active.id) : null;
    const nearby = at ? await visibleLandmarks({
      west: at.longitude - distance / (111 * Math.max(.06, Math.cos(at.latitude * Math.PI / 180))),
      east: at.longitude + distance / (111 * Math.max(.06, Math.cos(at.latitude * Math.PI / 180))),
      south: Math.max(-90, at.latitude - distance / 110), north: Math.min(90, at.latitude + distance / 110),
    }, 13, country) : [];
    const places = [...new Map([...nearby, ...(targets?.places ?? [])].map((place) => [place.id, place])).values()];
    const ids = [...places.map(({ id }) => id), ...(targets?.references.map(({ id }) => id) ?? [])];
    const visits = await landmarkVisits(ids, scope);
    return { at, trip, events, notices: notices === 'true', country, divisions, active, targets, places, visits };
  }, [distance, scope, territory]);
  const { data, failed, refresh } = useAtlasQuery(`${scope}:${fogEpoch}:${revision}:${appActive}`, load);

  async function localAction(action: () => Promise<unknown>) {
    setBusy(true);
    setActionFailed(false);
    try { await action(); refresh(); }
    catch { setActionFailed(true); }
    finally { setBusy(false); }
  }

  const rows = data?.places.map((place) => ({ place, visit: data.visits.get(place.id), km: data.at
    ? distanceMeters(data.at, { latitude: place.lat, longitude: place.lon }) / 1000 : 0 }))
    .filter(({ place, visit, km }) => km <= distance && (category === 'all' || category === place.category) &&
      (!territory || landmarkInfo(place).territories.includes(territory)) &&
      (status === 'all' || (status === 'visited' ? !!visit : !visit && place.dwell > 0)))
    .sort((a, b) => a.km - b.km || b.place.score - a.place.score).slice(0, 55);
  const unread = !data?.trip && data?.notices ? data.events.find(({ shown }) => !shown) : undefined;

  function statusLabel(place: LandmarkRow, visit?: LandmarkVisit) {
    return visit ? words.visited : place.dwell ? words.pending : words.info;
  }

  return <Page title={words.title} standalone profile={false} back={() => { if (router.canGoBack()) router.back(); else router.replace('/discover'); }}>
    {failed && <Panel><Text accessibilityRole="alert" style={typography.body}>{t.databaseError}</Text>
      <Action label={t.retry} secondary onPress={refresh} /></Panel>}
    {!data && !failed && <ReadState loading={t.loadingRecords} />}
    {!!unread && <Panel>
      <Text style={typography.eyebrow}>{words.unread}</Text>
      <Text style={typography.title}>{lang === 'es' ? unread.name_es : unread.name_en}</Text>
      <Action label={words.acknowledge} disabled={busy} compact secondary
        onPress={() => { void localAction(() => markLandmarkEventSeen(unread.place)); }} />
    </Panel>}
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
      <Text style={typography.small}>{words.filterDistance} · {words.location}</Text>
      <View style={foundation.actions}>{ranges.map((km) => <Action key={km} label={formatDistance(km * 1_000, lang, units)} compact secondary={distance !== km}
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
    {!!rows?.length && <Panel>{rows.map(({ place, visit, km }) => <EntryRow key={place.id} title={place[lang]}
      detail={`${formatDistance(km * 1_000, lang, units)} · ${statusLabel(place, visit)}`} onPress={() => {
        router.push({ pathname: '/places', params: { placeId: place.id, country: place.country } });
      }} />)}</Panel>}
    {scope === 'real' && <Panel>
      <Text style={typography.eyebrow}>{words.history}</Text>
      <View style={foundation.actions}>
        <Text style={typography.body}>{words.notifications}</Text>
        <Switch accessibilityLabel={words.notifications} value={data?.notices ?? false} disabled={busy || !data}
          trackColor={{ false: palette.border, true: palette.moss }}
          onValueChange={(enabled) => { void localAction(() => savePreference(preferenceKey, String(enabled))); }} />
      </View>
      {actionFailed && <Text accessibilityRole="alert" style={typography.body}>{t.databaseError}</Text>}
      {data?.events.map((event) => <Text key={event.place} style={typography.body}>
        {lang === 'es' ? event.name_es : event.name_en} · {new Date(event.discovered_at).toLocaleDateString(lang)}</Text>)}
    </Panel>}
  </Page>;
}

const styles = StyleSheet.create({
  plate: { gap: 7, paddingVertical: 8 },
  inkMark: { width: 62, height: 62, resizeMode: 'contain' },
  name: { ...typography.title, fontSize: 33, lineHeight: 39 },
});
