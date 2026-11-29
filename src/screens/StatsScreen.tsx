// Presenta les xifres del progrés i permet consultar períodes de calendari.
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { AtlasChoices, AtlasProgress, atlasFields } from '../components/AtlasFields';
import { AreaChart } from '../components/AreaChart';
import { periodLabels } from '../components/CalendarFilter';
import { FieldIcon } from '../components/FieldIcon';
import { foundation, palette, radius, space, typography } from '../components/theme';
import { Action, Page, Panel } from '../components/ui';
import { getDailyAreas } from '../database/atlasRepository';
import { fieldTrips } from '../i18n/passport';
import { explorationLevel } from '../services/achievements';
import { useExploration } from '../services/ExplorationProvider';
import { useAtlasQuery } from '../services/useAtlasQuery';
import { dayKey, type Period, periodRange } from '../utils/calendar';
import { chartAreas, chartPeriods } from '../utils/chartPeriods';
import { formatArea, formatDuration, formatKilometers, formatNumber, formatPeriodRange } from '../utils/format';
import { PersonalGoals } from './PersonalGoals';

export function StatsScreen() {
  const { t, lang, stats, scope, fogEpoch } = useExploration();
  const router = useRouter();
  const words = fieldTrips[lang];
  const [period, setPeriod] = useState<Period>('week');
  const [offset, setOffset] = useState(0);
  const [more, setMore] = useState(false);
  const [now, setNow] = useState(Date.now);
  useFocusEffect(useCallback(() => {
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []));

  const { from, to, start, end } = useMemo(() => periodRange(period, now, offset), [period, now, offset]);
  const today = dayKey(now);
  const bins = useMemo(() => chartPeriods(period, start, end).filter((bin) => bin.from <= today), [period, start, end, today]);
  const { area, meters, days, durationMs, countries, cities } = stats;
  const firstDay = bins[0].from;
  // El gràfic diari també mostra uns dies de context. El total només compta el període triat.
  const loadPeriod = useCallback(() => getDailyAreas(scope, firstDay, to), [scope, firstDay, to]);
  const totals = useAtlasQuery(`${scope}:${fogEpoch}:${firstDay}:${to}`, loadPeriod, `${area}:${meters}:${days}:${durationMs}`);
  const selectedArea = totals.data?.reduce((total, day) => day.day >= from ? total + day.area : total, 0);
  const areas = totals.data ? chartAreas(bins, totals.data) : undefined;
  const level = explorationLevel(area);
  const label = formatPeriodRange({ start, end }, lang, period === 'day');
  const quantities = [
    [t.cells, formatNumber(stats.cells, lang)],
    [t.countriesVisited, formatNumber(countries, lang)], [t.citiesVisited, formatNumber(cities, lang)],
    [words.regions, formatNumber(stats.regions, lang)],
    [t.explorationTime, formatDuration(durationMs, lang)],
    [t.dailyRecord, formatKilometers(stats.recordMeters, lang)], [t.trips, formatNumber(stats.trips, lang)],
  ];

  return (
    <Page title={t.statsTitle}>
      <View style={styles.overview}>
        <Text style={typography.metadata}>{t.area}</Text>
        <Text style={styles.mainValue}>{formatArea(area, lang)}</Text>
        <View style={foundation.darkRule} />
        <View style={styles.tallyGrid}>
          <View style={styles.primaryTally}><Text style={styles.lightValue}>{formatKilometers(meters, lang)}</Text><Text style={typography.bodyLight}>{t.distance}</Text></View>
          <View style={styles.primaryTally}><Text style={styles.lightValue}>{formatNumber(days, lang)}</Text><Text style={typography.bodyLight}>{t.explorationDays}</Text></View>
        </View>
      </View>
      <Panel>
        <Text accessibilityRole="header" style={typography.title}>{t.areaTrend}</Text>
        <AtlasChoices label={t.areaByPeriod} selected={period} options={periodLabels.map(([value, key]) => ({ value, label: t[key] }))}
          onChange={(value) => { setPeriod(value); setOffset(0); }} />
        <View style={styles.periodHeading}>
          <Text style={[typography.body, styles.rankName]}>{label}</Text>
          {selectedArea !== undefined && <Text style={typography.subheading}>{formatArea(selectedArea, lang)}</Text>}
        </View>
        {period === 'day' && <Text style={typography.small}>{t.recentDays}</Text>}
        {areas && <AreaChart key={`${period}:${from}`} bins={bins} areas={areas} lang={lang} period={period} />}
        {areas?.every((value) => value === 0) && <Text style={typography.small}>{t.emptyChart}</Text>}
        {!totals.data && <Text accessibilityLiveRegion="polite" style={typography.body}>{totals.failed ? t.databaseError : t.loadingRecords}</Text>}
        <View style={atlasFields.actions}>
          <Action compact secondary label={t.previousPeriod} onPress={() => setOffset((value) => value - 1)} />
          <Action compact secondary label={t.nextPeriod} disabled={offset === 0} onPress={() => setOffset((value) => Math.min(0, value + 1))} />
          {totals.failed && <Action compact secondary label={t.retry} onPress={totals.refresh} />}
        </View>
        <Text style={typography.small}>{t.confirmedHistory}</Text>
      </Panel>
      <Panel style={styles.rankPanel}>
        <View style={styles.rankLine}>
          <View style={styles.rankMark}><FieldIcon name="badge" size={23} color={palette.rust} /></View>
          <View style={styles.rankName}>
            <Text style={typography.eyebrow}>{t.rank} {level.number} / 10</Text>
            <Text style={styles.rank}>{level.current[lang]}</Text>
          </View>
          <Text style={styles.xp}>{formatNumber(level.xp, lang)} XP</Text>
        </View>
        <AtlasProgress value={level.progress} label={t.rank} />
        <Text style={typography.body}>{level.next
          ? `${t.nextRank} · ${level.next[lang]} · ${formatNumber(level.next.xp, lang)} XP` : t.maxRank}</Text>
      </Panel>
      <Panel>
        <Action compact secondary icon="globe" label={words.passport} onPress={() => router.push('/passport')} />
        <Action compact secondary label={more ? t.lessStats : t.moreStats} onPress={() => setMore((value) => !value)} />
        {more && <>
        <View style={styles.tallyGrid}>
          {quantities.map(([title, value]) => (
            <View key={title} style={styles.tally}>
              <Text style={typography.body}>{title}</Text>
              <Text style={typography.subheading}>{value}</Text>
            </View>
          ))}
        </View>
        </>}
      </Panel>
      <PersonalGoals key={`${scope}:${fogEpoch}`} now={now} />
    </Page>
  );
}

const styles = StyleSheet.create({
  overview: { paddingHorizontal: space.xs, gap: space.sm, paddingBottom: space.sm },
  mainValue: { ...typography.metric, color: palette.cream, fontSize: 46, lineHeight: 53 },
  primaryTally: { flexGrow: 1, flexBasis: '42%', gap: 2 },
  lightValue: { ...typography.title, color: palette.cream },
  periodHeading: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', gap: space.sm },
  rankPanel: { borderLeftWidth: 3, borderLeftColor: palette.rust },
  rankMark: { width: 43, height: 43, borderColor: palette.border, borderWidth: 1, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  rankLine: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.md },
  rankName: { flexGrow: 1, flexShrink: 1, gap: space.xs },
  rank: { ...typography.title, fontSize: 24 },
  xp: { ...typography.eyebrow, color: palette.ink, borderRadius: radius.small, backgroundColor: palette.gold, padding: space.sm },
  tallyGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tally: { flexBasis: '45%', flexGrow: 1, borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: palette.border, paddingVertical: 7, gap: 3 },
});
