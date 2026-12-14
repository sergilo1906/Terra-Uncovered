// Llista llocs, segells i referències del territori sense iniciar el GPS.
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Image, StyleSheet, Switch, Text, View } from 'react-native';
import { AtlasStamp, EntryRow, Ledger, ReadState } from '../components/Editorial';
import { AtlasChoices, AtlasInput } from '../components/AtlasFields';
import { foundation, palette, space, typography } from '../components/theme';
import { Action, EmptyState, openLocationSettings, Page, Panel } from '../components/ui';
import { countryVisitKeys, landmarkVisits, markLandmarkEventSeen, recentLandmarkEvents } from '../database/landmarkVisits';
import { activeTrip } from '../database/explorationRepository';
import { getPreference, savePreference } from '../database/preferences';
import { landmarkManifest, packageStatus, territoryEntry, worldCountries } from '../geography/catalog';
import { currentCatalogId } from '../geography/model';
import { locateTerritories } from '../geography/locate';
import { landmarkWords } from '../i18n/landmarks';
import { experience } from '../i18n/experience';
import { discoveryWords } from '../i18n/discovery';
import { countryLandmarks, getLandmark, isVisitableLandmark, landmarkInfo, landmarkObjectives, type PlaceCategory, type PlaceStatus,
  nearbyLandmarks, placesPageSize } from '../landmarks/catalog';
import { landmarkIcons } from '../landmarks/icons';
import { useLandmarkRevision } from '../landmarks/useLandmarkRevision';
import { atlasCoordinates, landmarkPosition } from '../services/discoverAtlas';
import { useAtlasSession } from '../services/ExplorationProvider';
import { useAtlasQuery } from '../services/useAtlasQuery';
import { useDiscoveryLocation } from '../services/useDiscoveryLocation';
import { catalogName } from '../utils/catalogNames';
import { formatDate, formatDistance, formatNumber } from '../utils/format';
import { distanceMeters } from '../utils/geo';
import { routeCountry, routeText } from '../utils/routeParams';

const preferenceKey = 'landmarkNotices';
const ranges = [5, 25, 100];

export function LandmarksScreen() {
  const { placeId, country, territory } = useLocalSearchParams<{ placeId?: string; country?: string; territory?: string }>();
  const id = routeText(placeId);
  const code = routeCountry(country);
  const parent = routeText(territory);
  return placeId !== undefined ? <LandmarkDetail key={id} id={id} country={code} />
    : <LandmarkCatalogue key={[code, parent].join(':')} initialCountry={code} territory={parent} />;
}

function LandmarkDetail({ id, country }: { id?: string; country?: string }) {
  const { lang, t, scope, units, fogEpoch } = useAtlasSession();
  const { position, visible } = useDiscoveryLocation();
  const words = experience[lang];
  const labels = landmarkWords[lang];
  const copy = discoveryWords[lang];
  const router = useRouter();
  const revision = useLandmarkRevision();
  const load = useCallback(async () => {
    if (!id) return null;
    const key = currentCatalogId(id, landmarkManifest.equivalences);
    const [place, visits] = await Promise.all([getLandmark(key, country), landmarkVisits([key], scope)]);
    const visit = visits.get(key);
    const savedTerritories = visit ? JSON.parse(visit.territories) as string[] : [];
    const nation = place?.country ?? country ?? savedTerritories.map((id) => routeCountry(id.split(':')[1])).find(Boolean);
    const fullPlace = place ?? (nation && nation !== country ? await getLandmark(key, nation) : null);
    const targets = fullPlace ? (await landmarkObjectives(fullPlace)).map(({ territory }) => territory) : [];
    const [parent, ...linked] = await Promise.all([nation ? territoryEntry(`country:${nation}`) : null,
      ...[...new Set([...targets, ...savedTerritories])].slice(0, 8).map(territoryEntry)]);
    return { place: fullPlace, visit, parent, linked, nation };
  }, [id, country, scope]);
  const query = useAtlasQuery(`${scope}:${fogEpoch}:${id}:${country}`, load, revision, visible);
  const place = query.data?.place;
  const visit = query.data?.visit;
  const parent = query.data?.parent;
  const local = place ? landmarkInfo(place) : undefined;
  const roles = local ? [...new Set(Object.values(local.roles).map(({ type }) => type === 'national' ? labels.capital
    : type === 'exploration-reference' ? labels.referenceCity : type === 'regional-seat' ? labels.seat
      : labels.roles[type as keyof typeof labels.roles]).filter(Boolean))] : [];
  const distance = place && position ? formatDistance(distanceMeters(position, landmarkPosition(place)), lang, units) : undefined;
  const download = (code?: string) => router.push({ pathname: '/settings', params: { section: 'catalogs', country: code } });
  const back = () => { if (router.canGoBack()) router.back(); else router.replace('/discover'); };
  return <Page title={words.places} standalone profile={false} back={back} editorial locationAlerts={false}>
    {query.data === null ? <EmptyState icon="pin" title={words.places} message={t.routeUnavailable} />
      : !query.data ? <ReadState loading={t.loadingRecords} failed={query.failed ? t.databaseError : undefined}
      retry={{ label: t.retry, onPress: query.refresh }} /> : !place && !visit ? <EmptyState icon="pin"
      title={words.places} message={words.landmarkUnavailable} action={query.data.nation && packageStatus(query.data.nation, 'landmarks') === 'available'
        ? { label: words.download, onPress: () => download(query.data?.nation) } : undefined} /> :
      <Panel>
        <View style={styles.plate}>
          {visit ? <AtlasStamp tone={place?.icon === 'capital' ? 'capital' : 'landmark'} size={65} /> : place &&
            <Image source={landmarkIcons[place.icon]} style={styles.inkMark} accessible={false} />}
          <Text style={typography.eyebrow}>{[place ? labels.categories[place.category] : copy.historicalVisit, parent?.[lang]].filter(Boolean).join(' · ')}</Text>
          <Text accessibilityRole="header" style={styles.name}>{place?.[lang] ?? (lang === 'es' ? visit?.name_es : visit?.name_en)}</Text>
          <Text style={typography.label}>{visit ? labels.visited : place && isVisitableLandmark(place) ? labels.pending : labels.info}</Text>
        </View>
        <Ledger items={[
          ...(visit ? [{ label: words.discoveredAt, value: formatDate(visit.first_at, lang) },
            { label: words.lastFound, value: formatDate(visit.last_at, lang) }] : []),
          ...(distance ? [{ label: labels.filterDistance, value: distance }] : []),
        ]} />
        {roles.length > 0 && <Text style={typography.body}>{roles.join(' · ')}</Text>}
        {place ? <>
          <Text accessibilityRole="header" style={typography.subheading}>{words.visitConditions}</Text>
          <Text style={typography.body}>{isVisitableLandmark(place)
            ? `${formatNumber(place.dwell / 60_000, lang, 1)} ${labels.requirements}. ${copy.landmarkEvidence}` : labels.review}</Text>
          {place.access === 'exterior' && <Text style={typography.body}>{words.usableExterior}</Text>}
          <Text style={typography.small}>{labels.exterior}</Text>
          <Action label={labels.openMap} icon="map" onPress={() => router.dismissTo({ pathname: '/explore',
            params: { ...atlasCoordinates(place.lat, place.lon), recordKind: 'place', recordId: place.id, recordCountry: place.country } })} />
        </> : <Text style={typography.body}>{words.landmarkUnavailable}</Text>}
        {!place && query.data.nation && packageStatus(query.data.nation, 'landmarks') === 'available' &&
          <Action label={words.download} compact secondary onPress={() => download(query.data?.nation)} />}
        {!!query.data.linked.filter(Boolean).length && <Text accessibilityRole="header" style={typography.subheading}>{words.landmarkUse}</Text>}
        {query.data.linked.map((entry) => entry && <EntryRow key={entry.id} title={entry[lang]} detail={words.objective}
          onPress={() => router.push({ pathname: '/territories', params: { id: entry.id } })} />)}
      </Panel>}
  </Page>;
}

function LandmarkCatalogue({ initialCountry, territory }: { initialCountry?: string; territory?: string }) {
  const { lang, t, units, scope, fogEpoch } = useAtlasSession();
  const { position, visible, locate, finding, issue } = useDiscoveryLocation();
  const revision = useLandmarkRevision();
  const words = landmarkWords[lang];
  const copy = discoveryWords[lang];
  const router = useRouter();
  const [radius, setRadius] = useState(25);
  const [category, setCategory] = useState<PlaceCategory | 'all'>('all');
  const [status, setStatus] = useState<PlaceStatus>('all');
  const [country, setCountry] = useState(initialCountry);
  const [choosing, chooseCountry] = useState(false);
  const [countryName, searchCountry] = useState('');
  const [name, setName] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [busy, setBusy] = useState(false);
  const actionPending = useRef(false);
  const [actionFailed, setActionFailed] = useState(false);
  const term = catalogName(name);
  const selectedTerritory = country === initialCountry ? territory : undefined;
  useEffect(() => {
    const timer = setTimeout(() => setSearch(term), 250);
    return () => clearTimeout(timer);
  }, [term]);

  const loadInfo = useCallback(async () => {
    const [trip, events, notices, countries] = await Promise.all([activeTrip(scope), recentLandmarkEvents(scope),
      scope === 'real' ? getPreference(preferenceKey) : undefined, worldCountries()]);
    return { trip, events, notices: notices === 'true', countries };
  }, [scope]);
  const history = useAtlasQuery([scope, fogEpoch].join(':'), loadInfo, revision, visible);
  const load = useCallback(async () => {
    const location = !country && position ? await locateTerritories(position) : null;
    const code = country ?? location?.country?.country;
    const requested = selectedTerritory ? await territoryEntry(selectedTerritory) : null;
    const active = requested?.country === country ? requested : null;
    const filter = category === 'all' ? undefined : category;
    const visited = country && status !== 'all' ? await countryVisitKeys(country, scope) : [];
    const places = country ? await countryLandmarks(country, filter, active?.id, search.length >= 2 ? search : '', page * placesPageSize, status, visited)
      : position ? (await nearbyLandmarks(position, radius * 1_000, code)).map(({ place }) => place) : [];
    const visits = await landmarkVisits(places.map(({ id }) => id), scope);
    return { code, active, places, visits, more: !!country && places.length > placesPageSize };
  }, [country, position, selectedTerritory, category, search, page, radius, scope, status]);
  const activeFilters = visible && !choosing && (!!country || !!position) && (!country || search === term);
  const query = useAtlasQuery([scope, fogEpoch, country, selectedTerritory, category, search, page, radius, status, position?.timestamp].join(':'),
    load, revision, activeFilters);
  const data = !country || search === term ? query.data : undefined;

  async function localAction(action: () => Promise<unknown>) {
    if (actionPending.current) return;
    actionPending.current = true;
    setBusy(true);
    setActionFailed(false);
    try { await action(); history.refresh(); }
    catch { setActionFailed(true); }
    finally { actionPending.current = false; setBusy(false); }
  }

  const rows = data?.places.slice(0, country ? placesPageSize : undefined).flatMap((place) => {
    const visit = data.visits.get(currentCatalogId(place.id, landmarkManifest.equivalences));
    const state: 'visited' | 'pending' | 'info' = visit ? 'visited' : isVisitableLandmark(place) ? 'pending' : 'info';
    return (status === 'all' || status === state) && (category === 'all' || category === place.category) ? [{ place, state }] : [];
  }).slice(0, 55);
  const unread = !history.data?.trip && history.data?.notices ? history.data.events.find(({ shown }) => !shown) : undefined;
  const nameQuery = catalogName(countryName);
  const options = choosing ? history.data?.countries.filter((entry) => nameQuery.length >= 2 &&
    [entry.name, entry.en, entry.es, entry.country].some((value) => catalogName(value).includes(nameQuery))).slice(0, 16) : undefined;
  const countryTitle = history.data?.countries.find((entry) => entry.country === (country ?? data?.code))?.[lang];
  const openPlace = (placeId: string, code?: string) => router.push({ pathname: '/places', params: { placeId, country: code } });

  function selectCountry(code?: string) {
    setCountry(code);
    chooseCountry(false);
    searchCountry('');
    setName('');
    setSearch('');
    setPage(0);
  }

  return <Page title={words.title} standalone profile={false} editorial locationAlerts={false} back={() => { if (router.canGoBack()) router.back(); else router.replace('/discover'); }}>
    <Panel>
      <Text style={typography.eyebrow}>{copy.selectedCountry}</Text>
      <Text accessibilityRole="header" style={typography.subheading}>{data?.active?.[lang] ?? countryTitle ?? words.title}</Text>
      <View style={foundation.actions}>
        <Action label={copy.chooseCountry} compact secondary onPress={() => chooseCountry((value) => !value)} />
        {country && <Action label={words.near} compact secondary onPress={() => selectCountry()} />}
      </View>
      {choosing && <>
        <AtlasInput label={copy.selectedCountry} value={countryName} maxLength={70} onChangeText={searchCountry} />
        {options?.map((entry) => <EntryRow key={entry.id} title={entry[lang]} onPress={() => selectCountry(entry.country)} />)}
        {nameQuery.length >= 2 && options?.length === 0 && <Text style={typography.body}>{copy.catalogCoverage}</Text>}
      </>}
      {!country && !position && !choosing && <>
        <Text style={typography.body}>{experience[lang].nearWithoutPosition}</Text>
        {scope === 'real' && <Action label={finding ? t.locating : experience[lang].yourLocation} icon="gps" compact secondary
          disabled={finding} onPress={() => { void locate(); }} />}
        {issue && <Text accessibilityRole="alert" style={typography.body}>{t[issue]}</Text>}
        {(issue === 'foregroundDenied' || issue === 'gpsDisabled') && <Action label={t.systemSettings} secondary compact
          onPress={() => openLocationSettings(issue === 'gpsDisabled')} />}
      </>}
    </Panel>
    {!!unread && <Panel>
      <Text style={typography.eyebrow}>{words.unread}</Text>
      <Text style={typography.title}>{lang === 'es' ? unread.name_es : unread.name_en}</Text>
      <Action label={words.acknowledge} disabled={busy} compact secondary
        onPress={() => { void localAction(() => markLandmarkEventSeen(unread.place)); }} />
    </Panel>}
    {!choosing && (country || position) && <>
      {country && <AtlasInput accessibilityLabel={copy.placeSearch} placeholder={copy.placeSearch} value={name}
        onChangeText={(value) => { setName(value); setPage(0); }} maxLength={80} />}
      {data?.code && packageStatus(data.code, 'landmarks') === 'available' && <Panel>
        <Text style={typography.body}>{words.missing}</Text>
        <Action label={experience[lang].download} compact secondary onPress={() => router.push({ pathname: '/settings',
          params: { section: 'catalogs', country: data.code } })} />
      </Panel>}
      <Panel>
        {!country && position && <>
          <Text style={typography.label}>{words.filterDistance}</Text>
          <AtlasChoices label={words.filterDistance} selected={String(radius)}
            options={ranges.map((km) => ({ value: String(km), label: formatDistance(km * 1_000, lang, units) }))}
            onChange={(value) => setRadius(Number(value))} />
        </>}
        <Text style={typography.label}>{words.filterCategory}</Text>
        <AtlasChoices<PlaceCategory | 'all'> label={words.filterCategory} selected={category}
          options={[{ value: 'all', label: words.all }, ...(Object.keys(words.categories) as PlaceCategory[])
            .map((value) => ({ value, label: words.categories[value] }))]}
          onChange={(value) => { setCategory(value); setPage(0); }} />
        <Text style={typography.label}>{words.filterStatus}</Text>
        <AtlasChoices label={words.filterStatus} selected={status}
          options={(['all', 'visited', 'pending', 'info'] as const).map((value) => ({ value, label: words[value] }))}
          onChange={(value) => { setStatus(value); setPage(0); }} />
      </Panel>
      {!data && <ReadState loading={t.loadingRecords} failed={activeFilters && query.failed ? t.databaseError : undefined}
        retry={{ label: t.retry, onPress: query.refresh }} />}
      {data && !rows?.length && <EmptyState icon="pin" message={words.noPlaces} />}
      {!!rows?.length && <Panel style={{ gap: space.xs }}>{rows.map(({ place, state }) => <EntryRow key={place.id} title={place[lang]}
        detail={[place.icon === 'capital' ? words.capital : words.categories[place.category], words[state],
          position && formatDistance(distanceMeters(position, landmarkPosition(place)), lang, units) + ' ' + experience[lang].straightLine]
          .filter(Boolean).join(' · ')} onPress={() => openPlace(place.id, place.country)} />)}</Panel>}
      {country && data && (page > 0 || data.more) && <View style={foundation.actions}>
        {page > 0 && <Action label={copy.previous} compact secondary onPress={() => setPage((value) => value - 1)} />}
        {data.more && <Action label={copy.more} compact secondary onPress={() => setPage((value) => value + 1)} />}
      </View>}
    </>}
    {scope === 'real' && <Panel>
      <Text style={typography.eyebrow}>{words.history}</Text>
      <View style={foundation.actions}>
        <Text style={typography.body}>{words.notifications}</Text>
        <Switch accessibilityLabel={words.notifications} value={history.data?.notices ?? false} disabled={busy || !history.data}
          trackColor={{ false: palette.border, true: palette.moss }}
          onValueChange={(enabled) => { void localAction(() => savePreference(preferenceKey, String(enabled))); }} />
      </View>
      {actionFailed && <Text accessibilityRole="alert" style={typography.body}>{t.databaseError}</Text>}
      {history.failed && <Action label={t.retry} compact secondary onPress={history.refresh} />}
      {history.data?.events.map((event) => <EntryRow key={event.place} title={lang === 'es' ? event.name_es : event.name_en}
        detail={formatDate(event.discovered_at, lang)} onPress={() => openPlace(event.place)} />)}
    </Panel>}
  </Page>;
}

const styles = StyleSheet.create({
  plate: { gap: 7, paddingVertical: 8 },
  inkMark: { width: 62, height: 62, resizeMode: 'contain' },
  name: { ...typography.title, fontSize: 33, lineHeight: 39 },
});
