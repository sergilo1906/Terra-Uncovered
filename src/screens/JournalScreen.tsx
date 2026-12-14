// Presenta els viatges, els recorreguts i les notes que l'usuari hi ha desat.
import { useFocusEffect, useIsFocused, useNavigation, useRouter } from 'expo-router';
import { Button, Card, Field, IconButton, Type } from '../components/v2/Primitives';
import { type ComponentRef, memo, useCallback, useEffect, useRef, useState } from 'react';
import { Alert, BackHandler, FlatList, type ListRenderItemInfo, Modal, StyleSheet, Text, type TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { atlasFields } from '../components/AtlasFields';
import { MemoryCard } from '../components/v2/Surfaces';
import { useDesignTheme } from '../design/ThemeContext';
import { CalendarFilter, fullCalendar } from '../components/CalendarFilter';
import { Ledger, ReadState, SectionHeading } from '../components/Editorial';
import { ExpeditionFinds } from '../components/ExpeditionFinds';
import { RoutePreview } from '../components/RoutePreview';
import { foundation, space, typography } from '../components/theme';
import { Action, EmptyState, Page, Panel } from '../components/ui';
import { listTripPhotos, listTripPreview } from '../database/atlasRepository';
import { getFinishedTrip, readJournalPage, type JournalCursor, type JournalTrip } from '../database/explorationRepository';
import { expeditionDiscoveries } from '../database/discoveryLedger';
import { listPassport } from '../database/passport';
import { placesAt } from '../exploration/places';
import type { Language } from '../i18n/strings';
import { fieldTrips } from '../i18n/passport';
import { experience } from '../i18n/experience';
import { JourneyMap } from '../maps/JourneyMap';
import { useAtlasSession, useExploration } from '../services/ExplorationProvider';
import { useAtlasQuery } from '../services/useAtlasQuery';
import type { RouteFormat } from '../services/routeFormats';
import { shareRoute } from '../services/shareExports';
import { shareExpeditionImage } from '../services/shareAtlas';
import type { RoutePoint, Trip } from '../types/exploration';
import { useUnlockRevision } from '../unlock/useUnlockRevision';
import { useLandmarkRevision } from '../landmarks/useLandmarkRevision';
import { formatArea, formatDate, formatDuration, formatKilometers, formatNumber, type Units } from '../utils/format';
import { periodRange } from '../utils/calendar';
import { atlasCoordinates } from '../services/discoverAtlas';
import { routeRecordId } from '../utils/routeParams';
import { JourneyPhotos } from './JourneyPhotos';
import { photoMimeType } from '../utils/photoFormat';

const firstPage: JournalCursor[] = [];

export function JournalScreen() {
  const { t, lang, trip, journalRevision, scope, fogEpoch, stats, appActive } = useExploration();
  const words = fieldTrips[lang];
  const { colors } = useDesignTheme();
  const copy = experience[lang];
  const router = useRouter();
  const focused = useIsFocused() && appActive;
  const [calendar, setCalendar] = useState(fullCalendar);
  const [now, setNow] = useState(Date.now);
  const [filterOpen, setFilterOpen] = useState(false);
  const [countryOpen, setCountryOpen] = useState(false);
  const [country, setCountry] = useState('');
  const paginationKey = `${scope}:${fogEpoch}`;
  const [pagination, setPagination] = useState({ key: paginationKey, pages: firstPage });
  const pages = pagination.key === paginationKey ? pagination.pages : firstPage;
  const setPages = (next: JournalCursor[]) => setPagination({ key: paginationKey, pages: next });
  const cursor = pages.at(-1);
  const range = calendar.period === 'all' ? undefined : periodRange(calendar.period, now, calendar.offset);
  const loadCountries = useCallback(() => listPassport(scope), [scope]);
  const countries = useAtlasQuery(`${scope}:${fogEpoch}`, loadCountries, stats.countries, focused && (countryOpen || !!country));
  const start = range?.start.getTime();
  const end = range?.end.getTime();
  const loadPage = useCallback(() => readJournalPage(scope, country,
    start === undefined || end === undefined ? undefined : [start, end], cursor), [scope, country, start, end, cursor]);
  const page = useAtlasQuery(`${scope}:${fogEpoch}:${country}:${start}:${cursor?.id}`, loadPage,
    `${journalRevision}:${stats.trips}:${trip?.id}:${country ? trip?.meters : ''}`, focused);
  const visible = page.data?.trips ?? [];
  const filterCountry = countries.data?.find((place) => place.kind === 'country' && place.id === country);
  // Obrim la fitxa a la pila per mantenir els filtres i protegir les notes mentre editem.
  const openEntry = useCallback((id: number) => {
    router.push({ pathname: '/journal', params: { openTrip: String(id), edit: '0' } });
  }, [router]);
  // Carreguem una única portada, només per al viatge que encapçala la pàgina.
  const leadId = visible[0]?.id;
  const loadCover = useCallback(async () => {
    if (leadId === undefined) return;
    const photos = await listTripPhotos(leadId, scope);
    for (const { base64 } of photos) {
      const mime = photoMimeType(base64);
      if (mime) return `data:${mime};base64,${base64}`;
    }
  }, [leadId, scope]);
  const cover = useAtlasQuery(`${paginationKey}:${leadId}`, loadCover, undefined, focused && leadId !== undefined);
  const render = useCallback(({ item, index }: ListRenderItemInfo<JournalTrip>) =>
    <JourneyLeaf trip={item} open={openEntry} cover={index === 0 ? cover.data : undefined} />, [cover.data, openEntry]);
  useFocusEffect(useCallback(() => { setNow(Date.now()); }, []));
  return (
    <Page title={copy.memories} subtitle={copy.journal} profile={false} scroll={false} navigationHeader editorial locationAlerts={false}
      headingAction={<IconButton icon="map" label={copy.history} onPress={() => router.push('/history')} />}>
      <FlatList data={visible} keyExtractor={(trip) => String(trip.id)} initialNumToRender={4}
        contentContainerStyle={[foundation.column, foundation.pageContent]}
        ListHeaderComponent={<>
          <View style={styles.filter}>
            <Button compact variant="quiet" icon="chevron" expanded={filterOpen} label={words.journalFilters} onPress={() => setFilterOpen((value) => !value)} />
            {filterOpen && <>
              <CalendarFilter selection={calendar} change={(value) => { setPages([]); setCalendar(value); }} now={now} label={words.journalFilters} />
              <Action compact secondary icon="globe" label={filterCountry ? (lang === 'es' ? filterCountry.nameEs : filterCountry.nameEn) : words.allCountries}
                onPress={() => setCountryOpen(true)} />
            </>}
          </View>
        </>}
        ListEmptyComponent={!page.data ? <ReadState loading={t.loadingRecords} failed={page.failed ? t.databaseError : undefined}
          retry={{ label: t.retry, onPress: page.refresh }} /> : calendar.period !== 'all' || country ? <EmptyState icon="journal" message={words.noJourneysMatch} />
          : <EmptyState icon="journal" title={t.journalEmptyTitle} message={t.emptyJournal}
            action={{ label: t.welcomeStart, onPress: () => router.navigate('/explore') }} />}
        ListFooterComponent={pages.length || page.data?.hasNext ? <View style={[foundation.actions, { marginTop: space.md }]}>
          {!!pages.length && <Action compact secondary label={copy.previousPage}
            onPress={() => setPages(pages.slice(0, -1))} />}
          {page.data?.hasNext && <Action compact secondary label={copy.nextPage}
            onPress={() => setPages([...pages, visible[visible.length - 1]])} />}
        </View> : undefined}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        renderItem={render} />
      {countryOpen && <Modal onRequestClose={() => setCountryOpen(false)}>
        <SafeAreaView style={[styles.countrySheet, { backgroundColor: colors.bgPrimary }]}>
          <FlatList data={countries.data?.filter((place) => place.kind === 'country')} keyExtractor={(place) => place.id}
            contentContainerStyle={foundation.pageContent}
            ListHeaderComponent={<Panel>
              <Action label={t.close} compact secondary onPress={() => setCountryOpen(false)} />
              <Action label={words.allCountries} onPress={() => { setPages([]); setCountry(''); setCountryOpen(false); }} />
              {!countries.data && <Text style={typography.body}>{countries.failed ? t.databaseError : t.loadingRecords}</Text>}
              {countries.failed && <Action label={t.retry} compact secondary onPress={countries.refresh} />}
            </Panel>}
            renderItem={({ item }) => <Action compact secondary label={lang === 'es' ? item.nameEs : item.nameEn}
              onPress={() => { setPages([]); setCountry(item.id); setCountryOpen(false); }} />} />
        </SafeAreaView>
      </Modal>}
    </Page>
  );
}

// Un enllaç antic amb openTrip segueix obrint les notes de l'expedició.
export function JournalEntryScreen({ openTrip, edit }: { openTrip: unknown; edit?: unknown }) {
  const { t, lang, trip, scope, fogEpoch, journalRevision } = useExploration();
  const router = useRouter();
  const id = routeRecordId(openTrip);
  const active = id !== undefined && trip?.id === id ? trip : undefined;
  const load = useCallback(() => id === undefined ? Promise.resolve(null) : getFinishedTrip(id, scope), [id, scope]);
  const record = useAtlasQuery(`${scope}:${fogEpoch}:${id ?? ''}`, load, journalRevision, id !== undefined && !active);
  const selected = active ?? record.data;
  const back = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace('/memories');
  }, [router]);
  const hasEntry = !!selected;
  useFocusEffect(useCallback(() => {
    if (hasEntry) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => { back(); return true; });
    return () => subscription.remove();
  }, [back, hasEntry]));
  if (selected) return <JourneyEntry key={`${scope}:${fogEpoch}:${selected.id}`} trip={selected} back={back} startEditing={edit !== '0'} />;
  return <Page title={experience[lang].journal} standalone profile={false} back={back} editorial locationAlerts={false}>
    {id === undefined || record.data === null ? <EmptyState icon="journal" message={fieldTrips[lang].expeditionUnavailable}
      action={{ label: t.backToJournal, onPress: back }} /> :
      <ReadState loading={t.loadingRecords} failed={record.failed ? t.databaseError : undefined}
        retry={{ label: t.retry, onPress: record.refresh }} />}
  </Page>;
}

function elapsed(trip: Trip) {
  return Math.max(0, (trip.endedAt ?? Date.now()) - trip.startedAt);
}

function startPlace(point: RoutePoint | undefined, lang: Language, unknown: string) {
  if (!point) return unknown;
  const places = placesAt(point);
  const parts = [places.find((item) => item.kind === 'city'), places.find((item) => item.kind === 'country')]
    .flatMap((place) => place ? [lang === 'es' ? place.nameEs : place.nameEn] : []);
  return parts.join(' · ') || unknown;
}

function newArea(trip: Trip, lang: Language, units: Units) {
  return trip.newCells > 0 && trip.areaCells === 0 ? '—' : formatArea(trip.newArea, lang, units);
}

function JourneyMetrics({ trip, newMeters }: { trip: Trip; newMeters?: number }) {
  const { t, lang, units } = useAtlasSession();
  return <Ledger items={[
    { label: t.distanceShort, value: formatKilometers(trip.meters, lang, units) },
    { label: t.territoryShort, value: newArea(trip, lang, units) },
    { label: t.durationShort, value: formatDuration(elapsed(trip), lang) },
    ...(newMeters === undefined ? [] : [{ label: experience[lang].newDistance, value: formatKilometers(newMeters, lang, units) }]),
  ]} />;
}

const JourneyLeaf = memo(function JourneyLeaf({ trip, open, cover }: { trip: JournalTrip; open: (id: number) => void; cover?: string }) {
  const { t, lang, scope, fogEpoch, units } = useAtlasSession();
  const load = useCallback(() => listTripPreview(trip.id, scope), [scope, trip.id]);
  const route = useAtlasQuery(`${scope}:${fogEpoch}:${trip.id}`, load, trip.endedAt ?? Math.floor(trip.meters / 120));
  const label = trip.title || (trip.automatic ? experience[lang].automaticTrip : t.untitledTrip);
  const date = formatDate(trip.startedAt, lang);
  const confirmed = lang === 'es' ? trip.countryEs : trip.countryEn;
  const place = confirmed ? `${confirmed}${trip.countryCount > 1 ? ` +${trip.countryCount - 1}` : ''}`
    : route.data?.length ? startPlace(route.data[0], lang, t.placeUnknown) : undefined;
  return (
    <MemoryCard title={label} action={t.openJourney} onPress={() => open(trip.id)}
      image={cover ? { uri: cover } : undefined}
      details={[date, trip.endedAt === null && t.activeTrip, place, formatKilometers(trip.meters, lang, units),
        newArea(trip, lang, units), formatDuration(elapsed(trip), lang)].filter(Boolean).join(' · ')}
      preview={route.data?.length && route.data.length <= 512
        ? <RoutePreview label={t.routePreview} singleLabel={t.singleFix} points={route.data} /> : undefined}>
      {!cover && (route.data?.length ? route.data.length > 512 ? <Type tone="textSecondary">{fieldTrips[lang].openFullRoute}</Type> : null
        : <Type tone="textSecondary">{route.failed ? t.databaseError : route.data ? t.noRoute : t.loadingRecords}</Type>)}
      {!!trip.notes && <Type tone="textSecondary" style={styles.noteExcerpt}>{trip.notes}</Type>}
    </MemoryCard>
  );
});

function JourneyEntry({ trip, back, startEditing = false }: { trip: Trip; back: () => void; startEditing?: boolean }) {
  const { t, lang, scope, fix, busy, updateJournal, removeJournal } = useExploration();
  const words = fieldTrips[lang];
  const copy = experience[lang];
  const navigation = useNavigation();
  const router = useRouter();
  const [interact, setInteract] = useState(false);
  const revision = trip.endedAt === null ? fix?.timestamp : trip.endedAt;
  const load = useCallback(() => listTripPreview(trip.id, scope, 768), [trip.id, scope]);
  const { data, failed, refresh } = useAtlasQuery(scope + ':' + trip.id, load, revision);
  const loadFinds = useCallback(() => trip.endedAt === null ? Promise.resolve(undefined)
    : expeditionDiscoveries(scope, { ...trip, endedAt: trip.endedAt }), [scope, trip]);
  const unlockRevision = useUnlockRevision(scope);
  const landmarkRevision = useLandmarkRevision();
  const finds = useAtlasQuery(`${scope}:${trip.id}:${trip.endedAt}`, loadFinds, `${unlockRevision}:${landmarkRevision}`, trip.endedAt !== null);
  const [editing, setEditing] = useState(startEditing);
  const [name, setName] = useState(trip.title ?? '');
  const [notes, setNotes] = useState(trip.notes);
  const [exporting, setExporting] = useState(false);
  const saving = useRef(false);
  const sharing = useRef(false);
  const notesInput = useRef<ComponentRef<typeof TextInput>>(null);
  const dirty = editing && (name !== (trip.title ?? '') || notes !== trip.notes);
  const leave = useCallback(() => {
    if (saving.current) return;
    if (!dirty) return back();
    Alert.alert(words.unsavedNotes, undefined, [
      { text: t.cancel, style: 'cancel' }, { text: words.discardNotes, style: 'destructive', onPress: back },
    ]);
  }, [back, dirty, t.cancel, words]);
  useFocusEffect(useCallback(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => { leave(); return true; });
    return () => subscription.remove();
  }, [leave]));
  useEffect(() => {
    if (!dirty) return;
    navigation.setOptions({ gestureEnabled: false });
    return () => navigation.setOptions({ gestureEnabled: true });
  }, [dirty, navigation]);
  async function saveNotes() {
    if (saving.current) return;
    saving.current = true;
    try { if (await updateJournal(trip.id, name, notes)) setEditing(false); }
    finally { saving.current = false; }
  }
  async function exportFile(prepare: () => Promise<void>) {
    if (sharing.current) return;
    sharing.current = true;
    setExporting(true);
    try { await prepare(); }
    catch { Alert.alert(words.shareError); }
    finally {
      sharing.current = false;
      setExporting(false);
    }
  }
  async function exportJourney(format: RouteFormat) {
    if (!data?.length) return;
    await exportFile(() => shareRoute(trip.id, scope, trip.title || t.untitledTrip, format, words.exportRoute));
  }

  function confirmRouteExport(format: RouteFormat) {
    Alert.alert(words.exportRoute, t.sharePreciseRoute, [
      { text: t.cancel, style: 'cancel' },
      { text: t.continue, onPress: () => { void exportJourney(format); } },
    ]);
  }
  function confirmImage() {
    if (!data?.length) return;
    Alert.alert(copy.detailedShare, copy.detailedShareHelp, [{ text: t.cancel, style: 'cancel' },
      { text: t.continue, onPress: () => { void exportFile(() => shareExpeditionImage(data, trip.title || copy.journal)); } }]);
  }
  return (
    <Page title={trip.title || (trip.automatic ? copy.automaticTrip : t.untitledTrip)} standalone profile={false} back={leave} editorial locationAlerts={false}>
      <Panel>
        <Text style={typography.eyebrow}>{formatDate(trip.startedAt, lang)}</Text>
        {data && <Text style={typography.title}>{startPlace(data[0], lang, t.placeUnknown)}</Text>}
        <JourneyMetrics trip={trip} newMeters={finds.data?.newMeters} />
        {finds.data && finds.data.newMeters === undefined && <Text style={typography.small}>{words.newDistanceUnavailable}</Text>}
        {trip.durationMs > 0 && <Text style={typography.body}>{t.explorationTime} · {formatDuration(trip.durationMs, lang)}</Text>}
        <Text style={typography.body}>
          {formatNumber(trip.newCells, lang)} {t.newCells.toLowerCase()}
        </Text>
        {trip.areaCells < trip.newCells && <Text style={typography.body}>{t.partialArea}</Text>}
      </Panel>
      <JourneyPhotos id={trip.id} />
      <SectionHeading title={t.journeyMap} />
      {data?.length ? <>
        <JourneyMap points={data} interactive={interact} />
        <View style={foundation.actions}>
          <Button label={interact ? words.routePreview : words.interactRoute} variant="secondary" selected={interact}
            onPress={() => setInteract((current) => !current)} />
          <Button label={words.locateJourney} variant="quiet" icon="locate" disabled={dirty || busy} onPress={() => {
            const first = data[0];
            router.dismissTo({ pathname: '/explore', params: {
              ...atlasCoordinates(first.latitude, first.longitude), placeZoom: '14', recordKind: 'journey', recordId: String(trip.id),
            } });
          }} />
        </View>
        <Type tone="textSecondary">{words.routeSample}</Type>
      </> : (
        <Panel>
          <Text style={typography.body}>{failed ? t.databaseError : data ? t.noRoute : t.loadingRecords}</Text>
          {failed && <Action compact label={t.retry} onPress={refresh} />}
        </Panel>
      )}
      {finds.data && <ExpeditionFinds discoveries={finds.data} />}
      {finds.failed && <ReadState loading={t.loadingRecords} failed={t.databaseError} retry={{ label: t.retry, onPress: finds.refresh }} />}
      <Card>
        <Type variant="heading" header>{t.journeyNotes}</Type>
        {editing ? (
          <>
            <Field label={t.tripName} placeholder={t.untitledTrip}
              value={name} onChangeText={setName} maxLength={72} returnKeyType="next" submitBehavior="submit"
              onSubmitEditing={() => notesInput.current?.focus()} />
            <Field ref={notesInput} label={t.journeyNotes}
              value={notes} onChangeText={setNotes} maxLength={5_000} multiline style={styles.notes} />
            <View style={atlasFields.actions}>
              <Action label={t.save} disabled={busy} compact onPress={saveNotes} />
              <Action label={t.cancel} disabled={busy} compact secondary onPress={() => setEditing(false)} />
            </View>
          </>
        ) : (
          <>
            <Type>{trip.notes || t.noNotes}</Type>
            <View style={atlasFields.actions}>
              <Action label={t.editJourney} compact secondary onPress={() => {
                setName(trip.title ?? '');
                setNotes(trip.notes);
                setEditing(true);
              }} />
            </View>
          </>
        )}
      </Card>
      {!!data?.length && <Panel>
        <Text style={typography.eyebrow}>{words.exportRoute}</Text>
        <Text style={typography.body}>{words.preciseRoute}</Text>
        <View style={foundation.actions}>
          <Action label="GPX" compact secondary disabled={exporting} onPress={() => confirmRouteExport('gpx')} />
          <Action label="GeoJSON" compact secondary disabled={exporting} onPress={() => confirmRouteExport('geojson')} />
          <Action label={words.shareMap} icon="map" compact secondary disabled={exporting} onPress={confirmImage} />
        </View>
      </Panel>}
      {trip.endedAt !== null && <Action label={words.removeTrip} compact variant="destructive" disabled={busy} onPress={() => {
        Alert.alert(words.removeTrip, words.removeTripBody, [
          { text: t.cancel, style: 'cancel' },
          { text: t.erase, style: 'destructive', onPress: () => { void removeJournal(trip.id); } },
        ]);
      }} />}
    </Page>
  );
}

const styles = StyleSheet.create({
  separator: { height: space.md },
  noteExcerpt: { fontStyle: 'italic' },
  notes: { minHeight: 112, textAlignVertical: 'top' },
  filter: { marginBottom: space.md, alignItems: 'flex-start' },
  countrySheet: { flex: 1 },
});
