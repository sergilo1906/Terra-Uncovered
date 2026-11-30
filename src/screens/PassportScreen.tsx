// El passaport distingeix l'arribada, el desbloqueig i els llocs visitats. Cada segell prové d'un registre desat.
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { BackHandler, FlatList, StyleSheet, Text, View } from 'react-native';
import { AtlasChoices } from '../components/AtlasFields';
import { AtlasStamp, EntryRow, Ledger, ReadState, SectionHeading, type StampTone } from '../components/Editorial';
import { foundation, palette, radius, serif, space, typography } from '../components/theme';
import { Action, EmptyState, FieldMark, Page, Panel } from '../components/ui';
import { countStamps, passportLedger, type DiscoveryStamp, type StampKind } from '../database/discoveryLedger';
import { getPlaceCoverage, listPlaceVisits } from '../database/passport';
import { experience } from '../i18n/experience';
import { fieldTrips } from '../i18n/passport';
import { useLandmarkRevision } from '../landmarks/useLandmarkRevision';
import { continentName } from '../services/discoverAtlas';
import { useAtlasSession } from '../services/ExplorationProvider';
import { useAtlasQuery } from '../services/useAtlasQuery';
import { useUnlockRevision } from '../unlock/useUnlockRevision';
import { formatArea, formatDate, formatNumber } from '../utils/format';
import { PassportCollections, type Collection } from './PassportCollections';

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
const orders: Sort[] = ['date', 'continent', 'country', 'kind'];
const empty: DiscoveryStamp[] = [];

export function PassportScreen() {
  const router = useRouter();
  const { lang, t, scope, fogEpoch, appActive } = useAtlasSession();
  const words = experience[lang];
  const [tab, setTab] = useState<'stamps' | 'collections'>('stamps');
  const [sort, setSort] = useState<Sort>('date');
  const [selected, select] = useState<DiscoveryStamp>();
  const [collection, selectCollection] = useState<Collection>();
  const unlockRevision = useUnlockRevision(scope, true);
  const landmarkRevision = useLandmarkRevision();
  const load = useCallback(() => passportLedger(scope), [scope]);
  const query = useAtlasQuery(`${scope}:${fogEpoch}:${appActive}`, load, `${unlockRevision}:${landmarkRevision}`);
  const refresh = query.refresh;
  useFocusEffect(useCallback(() => { refresh(); }, [refresh]));
  useFocusEffect(useCallback(() => {
    if (!selected && !collection) return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      select(undefined);
      selectCollection(undefined);
      return true;
    });
    return () => back.remove();
  }, [collection, selected]));

  const stamps = query.data ?? empty;
  const date = (time: number) => new Intl.DateTimeFormat(lang, { dateStyle: 'medium' }).format(time);
  const { first, last } = useMemo(() => stamps.reduce(({ first, last }, stamp) =>
    ({ first: Math.min(first, stamp.when), last: Math.max(last, stamp.when) }), { first: Infinity, last: -Infinity }), [stamps]);
  const counts = useMemo(() => countStamps(stamps), [stamps]);
  const rows = useMemo(() => {
    function value(stamp: DiscoveryStamp) {
      if (sort === 'kind') return words[stampLayout[stamp.kind].label];
      if (sort === 'continent') return continentName(stamp.continent, lang) || '–';
      if (sort === 'country') return (lang === 'es' ? stamp.countryEs : stamp.countryEn) ?? '–';
      return '';
    }
    return [...stamps].sort((a, b) => value(a).localeCompare(value(b), lang) || b.when - a.when || a.key.localeCompare(b.key));
  }, [stamps, sort, words, lang]);

  function open(stamp: DiscoveryStamp) {
    if (stamp.legacy) select(stamp);
    else if (stamp.territory) router.push({ pathname: '/territories', params: { id: stamp.territory } });
    else if (stamp.place) router.push({ pathname: '/places', params: { placeId: stamp.place, country: stamp.country } });
  }

  if (selected?.legacy) return <Page title={selected[lang]} profile={false} back={() => select(undefined)}>
    <StampDetails stamp={selected} />
  </Page>;
  if (collection) return <Page title={words[collection]} profile={false} back={() => selectCollection(undefined)}>
    <PassportCollections stamps={stamps} kind={collection} select={selectCollection} />
  </Page>;

  const header = <>
    <View style={styles.cover}>
      <FieldMark size={45} />
      <Text style={styles.coverTitle}>{words.passport}</Text>
      {Number.isFinite(first) && <Text style={typography.bodyLight}>{words.fromYear} {new Date(first).getFullYear()}</Text>}
      <View style={styles.coverRule} />
      <Ledger dark items={[
        { label: words.countries, value: formatNumber(counts.countryVisit, lang) },
        { label: words.countriesWon, value: formatNumber(counts.countryAward, lang) },
        { label: words.zones, value: formatNumber(counts.zoneAward, lang) },
        { label: words.capitalVisited, value: formatNumber(counts.capital, lang) },
        { label: words.landmarkVisited, value: formatNumber(counts.landmark, lang) },
        { label: words.regions, value: formatNumber(counts.regionAward, lang) },
      ]} />
      {Number.isFinite(first) && <Text style={typography.metadata}>{words.discoveredAt} · {date(first)}</Text>}
      {Number.isFinite(last) && <Text style={typography.metadata}>{words.lastFound} · {date(last)}</Text>}
    </View>
    <Text style={typography.bodyLight}>{words.mapUnits}</Text>
    <AtlasChoices label={words.passport} selected={tab} onChange={setTab}
      options={[{ value: 'stamps', label: words.stamps }, { value: 'collections', label: words.collections }]} />
    {tab === 'collections' && <PassportCollections stamps={stamps} select={selectCollection} />}
    {tab === 'stamps' && rows.length > 0 && <>
      <SectionHeading title={words.stampHistory} />
      <AtlasChoices label={words.sort} selected={sort} onChange={setSort}
        options={orders.map((value) => ({ value, label: words[value] }))} />
    </>}
  </>;
  return <Page scroll={false}>
    <FlatList data={tab === 'stamps' ? rows : empty} keyExtractor={(stamp) => stamp.key} keyboardShouldPersistTaps="handled"
      contentContainerStyle={[foundation.column, foundation.pageContent]} ListHeaderComponent={<View style={styles.sections}>{header}</View>}
      ListEmptyComponent={tab === 'collections' ? undefined : query.data ? <EmptyState icon="globe" title={words.passportEmpty}
        message={words.passportEmptyBody} action={{ label: words.openMap, onPress: () => router.navigate('/explore') }} /> :
        <ReadState loading={t.loadingRecords} failed={query.failed ? t.databaseError : undefined} retry={{ label: t.retry, onPress: refresh }} />}
      renderItem={({ item }) => {
        const { tone, label } = stampLayout[item.kind];
        const place = item.kind === 'countryVisit' || item.kind === 'countryAward' ? undefined : lang === 'en' ? item.countryEn : item.countryEs;
        const detail = [words[label], place, sort === 'continent' ? continentName(item.continent, lang) : '', date(item.when)].filter(Boolean).join(' · ');
        return <View style={styles.stampPage}><EntryRow title={item[lang]} detail={detail}
          icon={<AtlasStamp tone={tone} />} onPress={() => open(item)} /></View>;
      }} />
  </Page>;
}

function StampDetails({ stamp }: { stamp: DiscoveryStamp }) {
  const { lang, t, scope, units } = useAtlasSession();
  const router = useRouter();
  const tripLabels = fieldTrips[lang];
  const words = experience[lang];
  const [limit, setLimit] = useState(24);
  const entry = stamp.legacy!;
  const loadVisits = useCallback(() => listPlaceVisits(scope, entry, limit), [scope, entry, limit]);
  const visits = useAtlasQuery(stamp.key, loadVisits);
  const loadArea = useCallback((current: () => boolean) => getPlaceCoverage(scope, entry, current).then((value) => value ?? null), [scope, entry]);
  const area = useAtlasQuery(stamp.key, loadArea);
  const coverage = area.data;
  const percent = coverage?.percent;
  const estimate = percent === undefined ? '' : percent > 0 && percent < .01
    ? `< ${formatNumber(.01, lang, 2)} %` : `≈ ${formatNumber(percent, lang, 2)} %`;
  return <>
    <Panel>
      <AtlasStamp tone="presence" size={58} />
      <Text style={typography.eyebrow}>{words.discoveredAt}</Text>
      <Text style={typography.subheading}>{formatDate(stamp.when, lang)}</Text>
      <Text style={typography.eyebrow}>{words.physical}</Text>
      {coverage ? <Text style={typography.subheading}>{[formatArea(coverage.area, lang, units), estimate].filter(Boolean).join(' · ')}</Text>
        : coverage === null ? <Text style={typography.small}>{words.measuredMissing}</Text>
          : <ReadState dark={false} loading={t.loadingRecords} failed={area.failed ? words.measuredMissing : undefined}
            retry={{ label: t.retry, onPress: area.refresh }} />}
      {coverage && <Text style={typography.small}>{tripLabels.coverageNote}</Text>}
      {!!stamp.territory && <Action compact secondary icon="globe" label={words.territories}
        onPress={() => router.push({ pathname: '/territories', params: { id: stamp.territory } })} />}
    </Panel>
    <SectionHeading title={words.visitArchive} />
    <Panel>
      {visits.data?.map((row) => <EntryRow key={`${row.tripId}:${row.day}`} title={formatDate(row.first, lang)}
        end={Math.floor(row.last / 60_000) > Math.floor(row.first / 60_000) ? new Intl.DateTimeFormat(lang, { timeStyle: 'short' }).format(row.last) : undefined} />)}
      {visits.data?.length === limit && <Action label={tripLabels.moreVisits} compact secondary onPress={() => setLimit((value) => value + 24)} />}
      {visits.data && !visits.data.length && <Text style={typography.body}>{tripLabels.noVisits}</Text>}
      {!visits.data && <ReadState dark={false} loading={t.loadingRecords} failed={visits.failed ? t.databaseError : undefined}
        retry={{ label: t.retry, onPress: visits.refresh }} />}
    </Panel>
  </>;
}

const styles = StyleSheet.create({
  cover: { backgroundColor: palette.leather, borderRadius: radius.panel, paddingHorizontal: space.xl, paddingVertical: space.xl,
    borderColor: palette.darkBorder, borderWidth: 1, alignItems: 'stretch', gap: space.sm },
  coverTitle: { color: palette.cream, fontFamily: serif, fontSize: 38, lineHeight: 44, fontWeight: '600' },
  coverRule: { ...foundation.darkRule, marginVertical: space.sm },
  sections: { gap: space.md },
  stampPage: { backgroundColor: palette.panel, paddingHorizontal: space.md, borderRadius: radius.small },
});
