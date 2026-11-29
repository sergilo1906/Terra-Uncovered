// Mostra els segells, la primera visita i la superfície confirmada de cada territori.
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { BackHandler, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { AtlasChoices } from '../components/AtlasFields';
import { FieldIcon } from '../components/FieldIcon';
import { foundation, palette, space, typography } from '../components/theme';
import { Action, EmptyState, Page, Panel } from '../components/ui';
import { getPlaceCoverage, listPassport, listPlaceVisits, type PassportStamp } from '../database/passport';
import { fieldTrips } from '../i18n/passport';
import { useExploration } from '../services/ExplorationProvider';
import { useAtlasQuery } from '../services/useAtlasQuery';
import type { PlaceKind } from '../types/exploration';
import { formatArea, formatDate, formatNumber } from '../utils/format';

const stampIcons = { country: 'globe', region: 'map', city: 'pin' } as const;

export function PassportScreen() {
  const router = useRouter();
  const { lang, t, scope, fogEpoch, stats } = useExploration();
  const words = fieldTrips[lang];
  const [kind, setKind] = useState<PlaceKind>('country');
  const [selected, select] = useState<PassportStamp>();
  useFocusEffect(useCallback(() => {
    if (!selected) return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => { select(undefined); return true; });
    return () => back.remove();
  }, [selected]));
  const load = useCallback(() => listPassport(scope), [scope]);
  const { data, failed, refresh } = useAtlasQuery(`${scope}:${fogEpoch}`, load, `${stats.countries}:${stats.regions}:${stats.cities}`);
  return (
    <Page title={selected ? (lang === 'es' ? selected.nameEs : selected.nameEn) : words.passport}
      standalone profile={false} scroll={!!selected} back={selected ? () => select(undefined) : () => router.back()}>
      {selected ? <StampDetails key={`${scope}:${fogEpoch}:${selected.kind}:${selected.id}`} stamp={selected} /> :
        <FlatList data={data?.filter((item) => item.kind === kind)} keyExtractor={(item) => item.id}
          contentContainerStyle={[foundation.column, foundation.pageContent]}
          ListHeaderComponent={<Panel><AtlasChoices selected={kind} onChange={setKind} label={words.passport} options={[
            { value: 'country', label: `${words.countriesTab} · ${stats.countries}` },
            { value: 'region', label: `${words.regionsTab} · ${stats.regions}` },
            { value: 'city', label: `${words.citiesTab} · ${stats.cities}` },
          ]} />{kind === 'city' && <Text style={typography.small}>{t.cityCoverage}</Text>}</Panel>}
          ListEmptyComponent={<EmptyState icon="globe" message={failed ? t.databaseError : data ? words.noStamps : t.loadingRecords}
            action={failed ? { label: t.retry, onPress: refresh } : undefined} />}
          renderItem={({ item }) => <Pressable accessibilityRole="button" onPress={() => select(item)}
            style={({ pressed }) => pressed && foundation.pressed}>
            <Panel style={styles.inscription}>
              <View style={styles.stamp}><FieldIcon name={stampIcons[item.kind]} color={palette.rust} size={25} /></View>
              <View style={styles.details}><Text style={typography.subheading}>{lang === 'es' ? item.nameEs : item.nameEn}</Text>
                <Text style={typography.small}>{formatDate(item.first, lang)}</Text></View>
            </Panel>
          </Pressable>} />}
    </Page>
  );
}

function StampDetails({ stamp }: { stamp: PassportStamp }) {
  const { lang, t, scope, fix, stats } = useExploration();
  const words = fieldTrips[lang];
  const [limit, setLimit] = useState(24);
  const [coverage, setCoverage] = useState<{ area: number; percent?: number }>();
  const [failedArea, setFailedArea] = useState(false);
  const area = stats.area;
  const load = useCallback(() => listPlaceVisits(scope, stamp, limit), [scope, stamp, limit]);
  const visits = useAtlasQuery(stamp.id, load, fix?.timestamp);
  useEffect(() => {
    let active = true;
    void getPlaceCoverage(scope, stamp, () => active).then((value) => {
      if (active) { setCoverage(value); setFailedArea(!value); }
    }).catch(() => { if (active) setFailedArea(true); });
    return () => { active = false; };
  }, [scope, stamp, area]);
  const percent = coverage?.percent;
  const formattedPercent = percent === undefined ? null : percent > 0 && percent < 0.01
    ? `< ${formatNumber(0.01, lang, 2)} %` : `≈ ${formatNumber(percent, lang, 2)} %`;
  return <>
    <Panel>
      <View style={styles.stamp}><FieldIcon name={stampIcons[stamp.kind]} color={palette.rust} size={25} /></View>
      <Text style={typography.eyebrow}>{words.firstVisit}</Text>
      <Text style={typography.subheading}>{formatDate(stamp.first, lang)}</Text>
      <Text style={typography.eyebrow}>{t.area}</Text>
      <Text accessibilityLiveRegion="polite" style={typography.subheading}>{coverage
        ? [formatArea(coverage.area, lang), formattedPercent].filter(Boolean).join(' · ') : failedArea ? '—' : t.loadingRecords}</Text>
      {coverage && <Text style={typography.small}>{words.coverageNote}</Text>}
    </Panel>
    <Panel>
      <Text accessibilityRole="header" style={typography.title}>{words.visitHistory}</Text>
      {visits.data?.map((visit) => <Text key={`${visit.tripId}:${visit.day}`} style={typography.body}>
        {formatDate(visit.first, lang)}
        {Math.floor(visit.last / 60_000) > Math.floor(visit.first / 60_000)
          ? ` – ${new Intl.DateTimeFormat(lang, { timeStyle: 'short' }).format(visit.last)}` : ''}
      </Text>)}
      {visits.data?.length === limit && <Action label={words.moreVisits} compact secondary onPress={() => setLimit((value) => value + 24)} />}
      {!visits.data?.length && <Text style={typography.body}>{visits.failed ? t.databaseError : visits.data ? words.noVisits : t.loadingRecords}</Text>}
      {visits.failed && <Action label={t.retry} compact secondary onPress={visits.refresh} />}
    </Panel>
  </>;
}

const styles = StyleSheet.create({
  inscription: { flexDirection: 'row', alignItems: 'center' },
  details: { flex: 1, gap: space.xs },
  stamp: { alignSelf: 'flex-start', width: 50, height: 50, borderRadius: 25, borderWidth: 2,
    borderColor: palette.rust, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center' },
});
