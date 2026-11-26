// Presenta les xifres del progrés i permet consultar períodes de calendari.
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { AtlasChoices, AtlasProgress, atlasFields } from '../components/AtlasFields';
import { palette, typography } from '../components/theme';
import { Action, Page, Panel } from '../components/ui';
import { getPeriodTotals, listVisitedPlaces } from '../database/atlasRepository';
import type { StringKey } from '../i18n/strings';
import { explorationLevel } from '../services/achievements';
import { useExploration } from '../services/ExplorationProvider';
import { useAtlasQuery } from '../services/useAtlasQuery';
import { type Period, periodRange } from '../utils/calendar';
import { formatDuration, formatKilometers, formatNumber, formatSquareKilometers } from '../utils/format';
import { PersonalGoals } from './PersonalGoals';

const periodLabels: [Period, StringKey][] = [
  ['day', 'periodDay'], ['week', 'periodWeek'], ['month', 'periodMonth'], ['year', 'periodYear'],
];

export function StatsScreen() {
  const { t, lang, stats, scope, fogEpoch } = useExploration();
  const [period, setPeriod] = useState<Period>('day');
  const [offset, setOffset] = useState(0);
  const [showPlaces, setShowPlaces] = useState(false);
  const [now, setNow] = useState(Date.now);
  useFocusEffect(useCallback(() => {
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []));

  const { from, to, start, end } = periodRange(period, now, offset);
  const { area, meters, days, durationMs, countries, cities } = stats;
  const firstDay = String(from);
  const nextDay = String(to);
  const loadPeriod = useCallback(() => getPeriodTotals(scope, firstDay, nextDay), [scope, firstDay, nextDay]);
  const totals = useAtlasQuery(`${scope}:${fogEpoch}:${firstDay}:${nextDay}`, loadPeriod, `${area}:${meters}:${days}:${durationMs}`);
  const loadPlaces = useCallback(() => showPlaces ? listVisitedPlaces(scope) : Promise.resolve([]),
    [scope, showPlaces]);
  const places = useAtlasQuery(`${scope}:${fogEpoch}:${showPlaces}`, loadPlaces, `${countries}:${cities}`);
  const level = explorationLevel(area);
  const date = new Intl.DateTimeFormat(lang, { dateStyle: 'medium' });
  const label = period === 'day' ? date.format(start) : `${date.format(start)} – ${date.format(end.getTime() - 1)}`;
  const quantities = [
    [t.distance, formatKilometers(meters, lang)], [t.cells, formatNumber(stats.cells, lang)],
    [t.countriesVisited, formatNumber(countries, lang)], [t.citiesVisited, formatNumber(cities, lang)],
    [t.explorationDays, formatNumber(days, lang)], [t.explorationTime, formatDuration(durationMs, lang)],
    [t.dailyRecord, formatKilometers(stats.recordMeters, lang)], [t.trips, formatNumber(stats.trips, lang)],
  ];

  return (
    <Page title={t.statsTitle}>
      <Panel>
        <View style={styles.rankLine}>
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
        <Text style={typography.eyebrow}>{t.area}</Text>
        <Text style={typography.metric}>{formatSquareKilometers(area, lang)}</Text>
        <View style={styles.tallyGrid}>
          {quantities.map(([title, value]) => (
            <View key={title} style={styles.tally}>
              <Text style={typography.body}>{title}</Text>
              <Text style={typography.subheading}>{value}</Text>
            </View>
          ))}
        </View>
        <View style={atlasFields.actions}>
          <Action compact secondary label={showPlaces ? t.hidePlaces : t.showPlaces} onPress={() => setShowPlaces((value) => !value)} />
        </View>
        {showPlaces && (
          <View style={styles.placeList}>
            {places.failed && <Action compact secondary label={t.retry} onPress={places.refresh} />}
            {(['country', 'city'] as const).map((kind) => {
              const names = places.data?.filter((place) => place.kind === kind).map((place) => lang === 'es' ? place.nameEs : place.nameEn);
              return <View key={kind}>
                <Text style={typography.subheading}>{kind === 'country' ? t.countriesVisited : t.citiesVisited}</Text>
                <Text style={typography.body}>{names ? names.join(' · ') || '—' : t.loadingRecords}</Text>
              </View>;
            })}
            <Text style={typography.body}>{t.cityCoverage}</Text>
          </View>
        )}
      </Panel>
      <Panel>
        <Text style={typography.eyebrow}>{t.areaByPeriod}</Text>
        <AtlasChoices label={t.areaByPeriod} selected={period} options={periodLabels.map(([value, key]) => ({ value, label: t[key] }))}
          onChange={(value) => { setPeriod(value); setOffset(0); }} />
        <Text style={typography.subheading}>{label}</Text>
        {totals.data && <Text style={typography.metric}>{formatSquareKilometers(totals.data.area, lang)}</Text>}
        {!totals.data && <Text style={typography.body}>{totals.failed ? t.databaseError : t.loadingRecords}</Text>}
        <View style={atlasFields.actions}>
          <Action compact secondary label={t.previousPeriod} onPress={() => setOffset((value) => value - 1)} />
          <Action compact secondary label={t.nextPeriod} disabled={offset === 0} onPress={() => setOffset((value) => Math.min(0, value + 1))} />
          {totals.failed && <Action compact secondary label={t.retry} onPress={totals.refresh} />}
        </View>
        <Text style={typography.body}>{t.confirmedHistory}</Text>
      </Panel>
      <PersonalGoals key={`${scope}:${fogEpoch}`} now={now} />
    </Page>
  );
}

const styles = StyleSheet.create({
  rankLine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  rankName: { flexShrink: 1, gap: 5 },
  rank: { ...typography.metric, fontSize: 33 },
  xp: { ...typography.eyebrow, color: palette.ink, borderRadius: 5, backgroundColor: palette.gold, padding: 8 },
  tallyGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tally: { flexBasis: '45%', flexGrow: 1, borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: palette.border, paddingVertical: 7, gap: 3 },
  placeList: { gap: 10 },
});
