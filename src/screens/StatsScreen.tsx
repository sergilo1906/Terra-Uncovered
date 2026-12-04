// Les xifres del període i el terreny atorgat es calculen per separat a partir de SQLite.
import { useFocusEffect, useIsFocused, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { AtlasProgress } from '../components/AtlasFields';
import { AreaChart } from '../components/AreaChart';
import { CalendarFilter, fullCalendar } from '../components/CalendarFilter';
import { AtlasStamp, EntryRow, Ledger, ReadState, SectionHeading } from '../components/Editorial';
import { FieldIcon } from '../components/FieldIcon';
import { foundation, palette, space, typography } from '../components/theme';
import { Action, Page, Panel } from '../components/ui';
import { getDailyAreas } from '../database/atlasRepository';
import { database } from '../database/database';
import { allNewMeters, countStamps, passportLedger, progressInPeriod } from '../database/discoveryLedger';
import { readExplorationProgress } from '../database/explorationRepository';
import { experience } from '../i18n/experience';
import { estimateRevealedArea } from '../maps/revealedArea';
import { explorationLevel } from '../services/achievements';
import { useAtlasSession } from '../services/ExplorationProvider';
import { useAtlasQuery } from '../services/useAtlasQuery';
import { dayKey, periodRange } from '../utils/calendar';
import { chartAreas, chartPeriods } from '../utils/chartPeriods';
import { formatArea, formatDuration, formatKilometers, formatNumber } from '../utils/format';
import { PersonalGoals } from './PersonalGoals';

export function StatsScreen() {
  const { t, lang, units, scope, fogEpoch, appActive } = useAtlasSession();
  const router = useRouter();
  const visible = useIsFocused() && appActive;
  const words = experience[lang];
  const [selection, setSelection] = useState(fullCalendar);
  const [goals, showGoals] = useState(false);
  const [measure, setMeasure] = useState(false);
  const [now, setNow] = useState(Date.now);
  const { period, offset } = selection;
  const all = period === 'all';
  const range = useMemo(() => period === 'all' ? undefined : periodRange(period, now, offset), [period, now, offset]);
  const span = useMemo(() => {
    if (range) return range;
    const current = new Date(now);
    return { start: new Date(current.getFullYear(), current.getMonth() - 11, 1),
      end: new Date(current.getFullYear(), current.getMonth() + 1, 1) };
  }, [range, now]);
  const chartPeriod = period === 'all' ? 'year' : period;
  const bins = useMemo(() => chartPeriods(chartPeriod, span.start, span.end).filter((bin) => bin.from <= dayKey(now)),
    [chartPeriod, span, now]);
  const firstDay = bins[0]?.from ?? dayKey(span.start);
  const lastDay = dayKey(span.end);
  const load = useCallback(async () => {
    const [progress, unique, stamps, undated] = await Promise.all([
      readExplorationProgress(scope), allNewMeters(scope), passportLedger(scope),
      (await database(scope)).getFirstAsync('SELECT 1 FROM cells WHERE first_discovered_at IS NULL LIMIT 1'),
    ]);
    return { ...progress.stats, newMeters: unique, stamps, undated: !!undated };
  }, [scope]);
  const ledger = useAtlasQuery(`${scope}:${fogEpoch}`, load, undefined, visible);
  const refresh = ledger.refresh;
  useFocusEffect(useCallback(() => { setNow(Date.now()); }, []));
  const loadWindow = useCallback(async () => {
    const [days, total] = await Promise.all([
      getDailyAreas(scope, firstDay, lastDay), range ? progressInPeriod(scope, range.start, range.end) : undefined,
    ]);
    return { days, total };
  }, [firstDay, lastDay, range, scope]);
  const window = useAtlasQuery(`${scope}:${fogEpoch}:${period}:${firstDay}:${lastDay}`, loadWindow, ledger.data?.area, visible);
  const total = ledger.data;
  const stats = all ? total : window.data?.total;
  const counts = useMemo(() => countStamps(total?.stamps ?? [],
    range ? { from: +range.start, to: +range.end } : undefined), [total, range]);
  const awarded = useMemo(() => (total?.stamps ?? []).flatMap(({ kind, when, territory }) =>
    territory && ['countryAward', 'zoneAward', 'regionAward'].includes(kind) &&
    (!range || when >= +range.start && when < +range.end) ? [territory] : []), [total, range]);
  const measureArea = useCallback((current: () => boolean) => measure && awarded.length
    ? estimateRevealedArea(awarded, current).then((value) => value ?? null) : Promise.resolve(undefined), [awarded, measure]);
  const revealed = useAtlasQuery(`${scope}:${fogEpoch}:${awarded.join(',')}`, measureArea, undefined, visible && measure);
  const areas = window.data ? chartAreas(bins, window.data.days) : undefined;
  const trendData = areas?.some((value) => value > 0);
  const level = total ? explorationLevel(total.area) : null;
  const showCount = (count: number) => formatNumber(count, lang);

  return <Page title={words.progress}>
    <View style={styles.overview}>
      <Text style={typography.metadata}>{words.physical}</Text>
      {stats ? <>
        <Text style={styles.mainValue}>{formatArea(stats.area, lang, units)}</Text>
        <Ledger dark items={[
          { label: words.totalDistance, value: formatKilometers(stats.meters, lang, units) },
          { label: words.newDistance, value: formatKilometers(stats.newMeters, lang, units) },
        ]} />
      </> : <ReadState loading={t.loadingRecords} failed={ledger.failed || window.failed ? t.databaseError : undefined}
        retry={{ label: t.retry, onPress: () => { refresh(); window.refresh(); } }} />}
    </View>
    <View style={styles.index}>
      <EntryRow dark title={words.journal} onPress={() => router.push('/journal')}
        icon={<FieldIcon name="journal" color={palette.gold} />} />
      <EntryRow dark title={words.awards} onPress={() => router.push('/achievements')}
        icon={<FieldIcon name="badge" color={palette.gold} />} />
      <EntryRow dark title={words.history} onPress={() => router.push('/history')}
        icon={<FieldIcon name="map" color={palette.gold} />} />
    </View>
    <View style={styles.chapter}>
      <SectionHeading title={words.records} />
      <Panel>
        <CalendarFilter selection={selection} change={(value) => { setMeasure(false); setSelection(value); }}
          now={now} label={t.areaByPeriod} allLabel={words.allHistory} />
        {stats && total && <>
          {!all && <Text style={typography.small}>{words.firstInPeriod}</Text>}
          <Ledger items={[
            { label: words.countries, value: showCount(counts.countryVisit) },
            { label: words.countriesWon, value: showCount(counts.countryAward) },
            { label: words.regions, value: showCount(counts.regionAward) },
            { label: words.zones, value: showCount(counts.zoneAward) },
            { label: words.capitals, value: showCount(counts.capital) },
            { label: words.places, value: showCount(counts.landmark) },
            { label: words.trips, value: showCount(stats.trips) },
            { label: t.explorationTime, value: formatDuration(stats.durationMs, lang) },
            ...(all ? [{ label: t.dailyRecord, value: formatKilometers(total.recordMeters, lang, units) },
              { label: t.explorationDays, value: showCount(total.days) }] : []),
          ]} />
        </>}
        <Text style={typography.label}>{words.revealed}</Text>
        <Text style={typography.small}>{words.physicalVsReward}</Text>
        {total && (awarded.length ? measure ? typeof revealed.data === 'number'
          ? <Text style={typography.subheading}>{formatArea(revealed.data, lang, units)} · {words.approximate}</Text>
          : revealed.data === null || revealed.failed ? <Text style={typography.body}>{words.measuredMissing}</Text>
            : <ReadState dark={false} loading={t.loadingRecords} />
          : <Action label={words.measureReward} compact secondary onPress={() => setMeasure(true)} /> :
          <Text style={typography.body}>{formatArea(0, lang, units)}</Text>)}
      </Panel>
    </View>
    <View style={styles.chapter}>
      <SectionHeading title={words.timeline} detail={all ? words.recentMonths : period === 'day' ? t.recentDays : undefined} />
      <Panel>
        {areas ? trendData ? <AreaChart key={`${period}:${firstDay}`} bins={bins} areas={areas}
          lang={lang} units={units} period={chartPeriod} /> : <Text style={typography.body}>{words.noPeriodActivity}</Text> :
          <ReadState dark={false} loading={t.loadingRecords} failed={window.failed ? t.databaseError : undefined}
            retry={{ label: t.retry, onPress: window.refresh }} />}
        {!!total?.undated && <Text style={typography.small}>{words.partialHistory}</Text>}
      </Panel>
    </View>
    {level && <Panel>
      <View style={styles.rank}><AtlasStamp tone="region" />
        <View style={styles.rankCopy}><Text style={typography.eyebrow}>{t.rank} {level.number} / 10</Text>
          <Text style={typography.subheading}>{level.current[lang]} · {showCount(level.xp)} XP</Text></View></View>
      <AtlasProgress label={t.rank} value={level.progress} />
      <Text style={typography.small}>{level.next ? `${t.nextRank} · ${level.next[lang]} · ${showCount(level.next.xp)} XP` : t.maxRank}</Text>
    </Panel>}
    <View style={foundation.actions}><Action label={words.optionalGoals} variant="quiet" compact
      onPress={() => showGoals((visible) => !visible)} /></View>
    {goals && <PersonalGoals key={`${scope}:${fogEpoch}`} now={now} />}
  </Page>;
}

const styles = StyleSheet.create({
  overview: { gap: space.xs, paddingHorizontal: space.xs },
  mainValue: { ...typography.metric, color: palette.cream, fontSize: 46, lineHeight: 52 },
  index: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: palette.darkBorder },
  chapter: { gap: space.sm },
  rank: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  rankCopy: { flex: 1 },
});
