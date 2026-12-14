// El passaport distingeix l'arribada, el desbloqueig i els llocs visitats. Cada segell prové d'un registre desat.
import { useFocusEffect, useIsFocused, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { BackHandler, FlatList, StyleSheet, Text, View } from 'react-native';
import { Button, Card, Choices, Metric } from '../components/v2/Primitives';
import { BrandEmblem } from '../components/v2/Surfaces';
import { AtlasStamp, EntryRow, Ledger, ReadState, SectionHeading, type StampTone } from '../components/Editorial';
import { foundation, space, typography } from '../components/theme';
import { Action, EmptyState, Page, Panel } from '../components/ui';
import { countStamps, knownStampDate, passportLedger, stampDates, type DiscoveryStamp, type StampKind } from '../database/discoveryLedger';
import { getPlaceCoverage, listPlaceVisits } from '../database/passport';
import { experience } from '../i18n/experience';
import { fieldTrips } from '../i18n/passport';
import { gamification } from '../i18n/gamification';
import { unlockWords } from '../i18n/unlocks';
import { useLandmarkRevision } from '../landmarks/useLandmarkRevision';
import { continentName } from '../services/discoverAtlas';
import { useAtlasSession } from '../services/ExplorationProvider';
import { useAtlasQuery } from '../services/useAtlasQuery';
import { useUnlockRevision } from '../unlock/useUnlockRevision';
import { formatArea, formatDate, formatNumber } from '../utils/format';
import type { Collection } from '../services/passportCollections';
import { PassportCollections } from './PassportCollections';

type StampLabel = 'entered' | 'regionVisit' | 'cityVisit' | 'unlocked' | 'zoneWon' | 'regionWon' | 'capitalVisited' | 'landmarkVisited';
const stampLayout: Record<StampKind, { tone: StampTone; label: StampLabel }> = {
  countryVisit: { tone: 'presence', label: 'entered' },
  regionVisit: { tone: 'presence', label: 'regionVisit' },
  cityVisit: { tone: 'presence', label: 'cityVisit' },
  countryAward: { tone: 'country', label: 'unlocked' },
  zoneAward: { tone: 'region', label: 'zoneWon' },
  regionAward: { tone: 'region', label: 'regionWon' },
  capital: { tone: 'capital', label: 'capitalVisited' },
  landmark: { tone: 'landmark', label: 'landmarkVisited' },
};

type Sort = 'date' | 'continent' | 'country' | 'kind';
type StampFilter = 'all' | 'presence' | 'awards' | 'places';
const orders: Sort[] = ['date', 'continent', 'country', 'kind'];
const empty: DiscoveryStamp[] = [];

export function PassportScreen() {
  const router = useRouter();
  const { lang, t, scope, fogEpoch, appActive } = useAtlasSession();
  const words = experience[lang];
  const copy = gamification[lang];
  const [tab, setTab] = useState<'stamps' | 'collections'>('stamps');
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [sort, setSort] = useState<Sort>('date');
  const [filter, setFilter] = useState<StampFilter>('all');
  const [selection, select] = useState<{ key: string; scope: string }>();
  const [collection, selectCollection] = useState<Collection>();
  const unlockRevision = useUnlockRevision(scope, true);
  const landmarkRevision = useLandmarkRevision();
  const load = useCallback(() => passportLedger(scope), [scope]);
  const focused = useIsFocused();
  const query = useAtlasQuery(`${scope}:${fogEpoch}`, load, `${unlockRevision}:${landmarkRevision}`, focused && appActive);
  const stamps = query.data ?? empty;
  const recordScope = `${scope}:${fogEpoch}`;
  const selected = selection?.scope === recordScope ? stamps.find(({ key }) => key === selection.key) : undefined;
  useFocusEffect(useCallback(() => {
    if (!selected && !collection) return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      select(undefined);
      selectCollection(undefined);
      return true;
    });
    return () => back.remove();
  }, [collection, selected]));

  const dates = useMemo(() => new Intl.DateTimeFormat(lang, { dateStyle: 'medium' }), [lang]);
  const { first, last } = useMemo(() => stampDates(stamps), [stamps]);
  const counts = useMemo(() => countStamps(stamps), [stamps]);
  const rows = useMemo(() => {
    function value(stamp: DiscoveryStamp) {
      if (sort === 'kind') return words[stampLayout[stamp.kind].label];
      if (sort === 'continent') return continentName(stamp.continent, lang) || '–';
      if (sort === 'country') return (lang === 'es' ? stamp.countryEs : stamp.countryEn) ?? '–';
      return '';
    }
    return stamps.filter(({ kind }) => filter === 'all' || (filter === 'presence' ? kind.endsWith('Visit')
      : filter === 'awards' ? kind.endsWith('Award') : kind === 'capital' || kind === 'landmark'))
      .sort((a, b) => value(a).localeCompare(value(b), lang) || (knownStampDate(b.when) ? b.when : -1) -
        (knownStampDate(a.when) ? a.when : -1) || a.key.localeCompare(b.key));
  }, [stamps, sort, words, lang, filter]);

  if (selected) return <Page title={selected[lang]} profile={false} editorial locationAlerts={false} back={() => select(undefined)}>
    <StampDetails key={selected.key} stamp={selected} />
  </Page>;
  if (collection) return <Page title={words[collection]} profile={false} editorial locationAlerts={false} back={() => selectCollection(undefined)}>
    <PassportCollections key={collection} stamps={stamps} kind={collection} select={selectCollection} />
  </Page>;

  // Mostrem el segell datat més recent abans dels filtres de l'arxiu.
  const featured = filter === 'all' && sort === 'date' && rows[0] && knownStampDate(rows[0].when) ? rows[0] : undefined;
  function stampRow(item: DiscoveryStamp) {
    const { tone, label } = stampLayout[item.kind];
    const place = item.kind === 'countryVisit' || item.kind === 'countryAward' ? undefined : lang === 'en' ? item.countryEn : item.countryEs;
    const detail = [words[label], place, sort === 'continent' ? continentName(item.continent, lang) : '',
      knownStampDate(item.when) ? dates.format(item.when) : copy.dateUnknown].filter(Boolean).join(' · ');
    return <EntryRow title={item[lang]} detail={detail} icon={<AtlasStamp tone={tone} />}
      onPress={() => select({ key: item.key, scope: recordScope })} />;
  }

  const header = <>
    {!!query.data?.length && <Card editorial>
      <View style={styles.coverHeading}>
        <BrandEmblem size={42} />
        <View style={styles.metrics}>
          <Metric label={words.countries} value={formatNumber(counts.countryVisit, lang)} />
          <Metric label={words.stamps} value={formatNumber(stamps.length, lang)} />
        </View>
      </View>
      {!!query.data?.length && <Button variant="quiet" icon="stats" expanded={detailsOpen}
        label={words.records} onPress={() => setDetailsOpen((open) => !open)} />}
      {detailsOpen && !!query.data?.length && <Panel><Ledger items={[
        { label: words.countries, value: formatNumber(counts.countryVisit, lang) },
        { label: words.countriesWon, value: formatNumber(counts.countryAward, lang) },
        { label: words.zones, value: formatNumber(counts.zoneAward, lang) },
        { label: words.capitalVisited, value: formatNumber(counts.capital, lang) },
        { label: words.landmarkVisited, value: formatNumber(counts.landmark, lang) },
        { label: words.regions, value: formatNumber(counts.regionAward, lang) },
        { label: copy.regionPresence, value: formatNumber(counts.regionVisit, lang) },
        { label: copy.cityPresence, value: formatNumber(counts.cityVisit, lang) },
      ]} />
      {first !== undefined && <Text style={typography.small}>{words.discoveredAt} · {dates.format(first)}</Text>}
      {last !== undefined && first !== undefined && dates.format(last) !== dates.format(first) &&
        <Text style={typography.small}>{words.lastFound} · {dates.format(last)}</Text>}
      <Text style={typography.small}>{words.mapUnits}</Text></Panel>}
    </Card>}
    <Choices label={words.passport} value={tab} onChange={setTab}
      options={[{ value: 'stamps', label: words.stamps }, { value: 'collections', label: words.collections }]} />
    {tab === 'collections' && <PassportCollections stamps={stamps} select={selectCollection} />}
    {tab === 'stamps' && featured && stampRow(featured)}
    {tab === 'stamps' && stamps.length > 0 && <>
      <SectionHeading title={words.stampHistory} />
      <Button variant="quiet" compact icon="chevron" expanded={filtersOpen}
        label={words.sort + ' · ' + copy.stampType} onPress={() => setFiltersOpen((open) => !open)} />
      {filtersOpen && <Choices label={copy.stampType} value={filter} onChange={setFilter} options={[
        { value: 'all', label: copy.allStamps }, { value: 'presence', label: copy.territoryStamps },
        { value: 'awards', label: copy.rewardStamps }, { value: 'places', label: copy.placeStamps },
      ]} />}
      {filtersOpen && <Choices label={words.sort} value={sort} onChange={setSort}
        options={orders.map((value) => ({ value, label: words[value] }))} />}
    </>}
  </>;
  return <Page title={words.passport} scroll={false} profile={false} navigationHeader
    editorial locationAlerts={false}>
    <FlatList data={tab === 'stamps' ? featured ? rows.slice(1) : rows : empty} keyExtractor={(stamp) => stamp.key} keyboardShouldPersistTaps="handled"
      contentContainerStyle={[foundation.column, foundation.pageContent]} ListHeaderComponent={<View style={styles.sections}>{header}</View>}
      ListEmptyComponent={tab === 'collections' || featured ? undefined : query.data ? stamps.length ? <EmptyState message={copy.stampsEmpty} />
        : <EmptyState icon="globe" title={words.passportEmpty} message={words.passportEmptyBody}
          action={{ label: words.openMap, onPress: () => router.navigate('/explore') }} /> :
        <ReadState loading={t.loadingRecords} failed={query.failed ? t.databaseError : undefined} retry={{ label: t.retry, onPress: query.refresh }} />}
      renderItem={({ item }) => stampRow(item)} />
  </Page>;
}

function StampDetails({ stamp }: { stamp: DiscoveryStamp }) {
  const { lang, t, scope, units } = useAtlasSession();
  const router = useRouter();
  const tripLabels = fieldTrips[lang];
  const words = experience[lang];
  const copy = gamification[lang];
  const [limit, setLimit] = useState(24);
  const [measure, setMeasure] = useState(false);
  const entry = stamp.legacy;
  const loadVisits = useCallback(() => entry ? listPlaceVisits(scope, entry, limit) : Promise.resolve([]), [scope, entry, limit]);
  const visits = useAtlasQuery(stamp.key, loadVisits, undefined, !!entry);
  const loadArea = useCallback(async (current: () => boolean) => entry ? await getPlaceCoverage(scope, entry, current) ?? null : null, [scope, entry]);
  const area = useAtlasQuery(stamp.key, loadArea, undefined, measure && !!entry);
  const coverage = area.data;
  const percent = coverage?.percent;
  const estimate = percent === undefined ? '' : percent > 0 && percent < .01
    ? `< ${formatNumber(.01, lang, 2)} %` : `≈ ${formatNumber(percent, lang, 2)} %`;
  return <>
    <Panel>
      <AtlasStamp tone={stampLayout[stamp.kind].tone} size={58} />
      <Text style={typography.label}>{words[stampLayout[stamp.kind].label]}</Text>
      {!!stamp.award && <Text style={typography.body}>{unlockWords[lang][stamp.award.method]}</Text>}
      <Text style={typography.eyebrow}>{words.discoveredAt}</Text>
      <Text style={typography.subheading}>{knownStampDate(stamp.when) ? formatDate(stamp.when, lang) : copy.dateUnknown}</Text>
      {knownStampDate(stamp.last) && stamp.last !== stamp.when &&
        <Text style={typography.body}>{words.lastFound} · {formatDate(stamp.last, lang)}</Text>}
      {entry && !measure && <Action label={words.physical} compact secondary onPress={() => setMeasure(true)} />}
      {entry && measure && (coverage ? <Text style={typography.subheading}>{[formatArea(coverage.area, lang, units), estimate].filter(Boolean).join(' · ')}</Text>
        : coverage === null ? <Text style={typography.small}>{words.measuredMissing}</Text>
          : <ReadState dark={false} loading={t.loadingRecords} failed={area.failed ? words.measuredMissing : undefined}
            retry={{ label: t.retry, onPress: area.refresh }} />)}
      {coverage && <Text style={typography.small}>{tripLabels.coverageNote}</Text>}
      {!!stamp.territory && <Action compact secondary icon="globe" label={copy.record}
        onPress={() => router.push({ pathname: '/territories', params: { id: stamp.territory } })} />}
      {!!stamp.place && <Action compact secondary icon="pin" label={copy.record}
        onPress={() => router.push({ pathname: '/places', params: { placeId: stamp.place, country: stamp.country } })} />}
    </Panel>
    {!!entry && <>
    <SectionHeading title={words.visitArchive} />
    <Panel>
      {visits.data?.map((row) => <EntryRow key={`${row.tripId}:${row.day}`} title={formatDate(row.first, lang)}
        end={Math.floor(row.last / 60_000) > Math.floor(row.first / 60_000) ? new Intl.DateTimeFormat(lang, { timeStyle: 'short' }).format(row.last) : undefined} />)}
      {visits.data?.length === limit && <Action label={tripLabels.moreVisits} compact secondary onPress={() => setLimit((value) => value + 24)} />}
      {visits.data && !visits.data.length && <Text style={typography.body}>{tripLabels.noVisits}</Text>}
      {!visits.data && <ReadState dark={false} loading={t.loadingRecords} failed={visits.failed ? t.databaseError : undefined}
        retry={{ label: t.retry, onPress: visits.refresh }} />}
    </Panel>
    </>}
  </>;
}

const styles = StyleSheet.create({
  coverHeading: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  metrics: { flex: 1, minWidth: 0, flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  sections: { gap: space.md },
});
