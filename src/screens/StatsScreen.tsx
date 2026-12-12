// Les xifres del període i el terreny atorgat es calculen per separat a partir de SQLite.
import { useIsFocused, useRouter } from 'expo-router';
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
import { progressQuery } from '../database/achievements';
import { withFreshDatabase } from '../database/database';
import { allNewMeters, passportSummary, progressInPeriod } from '../database/discoveryLedger';
import { historicalAreaQuery } from '../database/progressReadSql';
import { readSnapshot } from '../database/transaction';
import { experience } from '../i18n/experience';
import { gamification } from '../i18n/gamification';
import { useLandmarkRevision } from '../landmarks/useLandmarkRevision';
import { estimateRevealedArea } from '../maps/revealedArea';
import { explorationLevel, levels, validExperienceArea } from '../services/achievements';
import { useAtlasSession, useExploration } from '../services/ExplorationProvider';
import { useAtlasQuery } from '../services/useAtlasQuery';
import { useProgressDate } from '../services/useProgressDate';
import type { ProgressStats } from '../types/exploration';
import { useUnlockRevision } from '../unlock/useUnlockRevision';
import { dayKey, periodRange } from '../utils/calendar';
import { chartAreas, chartPeriods, chartValue } from '../utils/chartPeriods';
import { formatArea, formatDuration, formatKilometers, formatNumber } from '../utils/format';
import { DiscoveryHistory } from './DiscoveryPanel';
import { discoveryCopy } from '../i18n/discoveries';
import { PersonalGoals } from './PersonalGoals';

export function StatsScreen() {
  const { t, lang, units, scope, fogEpoch, appActive } = useAtlasSession();
  const { stats: live } = useExploration();
  const router = useRouter();
  const visible = useIsFocused() && appActive;
  const words = experience[lang];
  const copy = gamification[lang];
  const [selection, setSelection] = useState(fullCalendar);
  const [goals, showGoals] = useState(false);
  const [history, showHistory] = useState(false);
  const [measure, setMeasure] = useState(false);
  const now = useProgressDate(visible);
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
  const load = useCallback(() => withFreshDatabase((connection) => readSnapshot(connection, async (db) => {
    const [progress, unique, undated] = await Promise.all([
      db.getFirstAsync<ProgressStats>(progressQuery), allNewMeters(scope, db),
      db.getFirstAsync<{ area: number }>(historicalAreaQuery),
    ]);
    if (!progress) throw new Error('Missing exploration statistics.');
    // Els resums diaris ja contenen l'àrea amb data. No cal recórrer tot l'índex de cel·les.
    return { ...progress, newMeters: unique,
      undated: progress.area - (undated?.area ?? 0) > Math.max(.001, progress.area * 1e-10) };
  }), scope), [scope]);
  const revision = `${live.area}:${live.meters}:${live.trips}:${live.days}:${live.durationMs}`;
  const unlocks = useUnlockRevision(scope);
  const visits = useLandmarkRevision();
  const ledger = useAtlasQuery(`${scope}:${fogEpoch}`, load, `${revision}:${unlocks}`, visible);
  const refresh = ledger.refresh;
  const loadWindow = useCallback(() => withFreshDatabase((connection) => readSnapshot(connection, async (db) => {
    const [days, total] = await Promise.all([
      getDailyAreas(scope, firstDay, lastDay, db), range ? progressInPeriod(scope, range.start, range.end, db) : undefined,
    ]);
    return { days, total };
  }), scope), [firstDay, lastDay, range, scope]);
  const window = useAtlasQuery(`${scope}:${fogEpoch}:${period}:${firstDay}:${lastDay}`, loadWindow, `${revision}:${unlocks}`, visible);
  const loadSummary = useCallback(() => passportSummary(scope, range && { from: +range.start, to: +range.end }), [range, scope]);
  const milestones = useAtlasQuery(`${scope}:${fogEpoch}:${period}:${firstDay}:${lastDay}`, loadSummary,
    `${live.countries}:${live.cities}:${live.regions}:${unlocks}:${visits}`, visible);
  const total = ledger.data;
  const stats = all ? total : window.data?.total;
  const counts = milestones.data?.counts;
  const awarded = milestones.data?.awarded;
  const measureArea = useCallback((current: () => boolean) => measure && awarded?.length
    ? estimateRevealedArea(awarded, current).then((value) => value ?? null) : Promise.resolve(undefined), [awarded, measure]);
  const revealed = useAtlasQuery(`${scope}:${fogEpoch}:${awarded?.join(',')}`, measureArea, undefined, visible && measure);
  const areas = useMemo(() => window.data ? chartAreas(bins, window.data.days) : undefined, [bins, window.data]);
  const trendData = areas?.some((value) => (chartValue(value) ?? 0) > 0);
  const level = total && validExperienceArea(total.area) ? explorationLevel(total.area) : null;
  const showCount = (count: number) => formatNumber(count, lang);

  return <Page title={words.progress}>
    <View style={styles.overview}>
      <Text style={typography.metadata}>{words.physical}</Text>
      {stats ? <>
        <Text style={styles.mainValue}>{validExperienceArea(stats.area) ? formatArea(stats.area, lang, units) : t.unavailableValue}</Text>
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
        {stats && total && counts && <>
          {!all && <Text style={typography.small}>{words.firstInPeriod}</Text>}
          <Ledger items={[
            { label: words.countries, value: showCount(counts.countryVisit) },
            { label: words.countriesWon, value: showCount(counts.countryAward) },
            { label: words.regions, value: showCount(counts.regionAward) },
            { label: copy.regionPresence, value: showCount(counts.regionVisit) },
            { label: copy.cityPresence, value: showCount(counts.cityVisit) },
            { label: words.zones, value: showCount(counts.zoneAward) },
            { label: words.capitals, value: showCount(counts.capital) },
            { label: words.places, value: showCount(counts.landmark) },
            { label: words.trips, value: showCount(stats.trips) },
            { label: copy.observedTime, value: formatDuration(stats.durationMs, lang) },
            { label: t.explorationDays, value: showCount(stats.days) },
            ...(all ? [{ label: t.dailyRecord, value: formatKilometers(total.recordMeters, lang, units) },
              { label: copy.bestCompleted, value: formatKilometers(total.completedLongest, lang, units) },
              { label: copy.activeWeeks, value: showCount(total.activeWeeks) }] : []),
          ]} />
        </>}
        {!counts && <ReadState dark={false} loading={t.loadingRecords} failed={milestones.failed ? t.databaseError : undefined}
          retry={{ label: t.retry, onPress: milestones.refresh }} />}
        <Text style={typography.label}>{words.revealed}</Text>
        <Text style={typography.small}>{words.physicalVsReward}</Text>
        {awarded && (awarded.length ? measure ? typeof revealed.data === 'number'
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
          lang={lang} units={units} period={chartPeriod} /> : <Text style={typography.body}>{areas.some((value) => chartValue(value) === undefined)
            ? t.unavailableValue : words.noPeriodActivity}</Text> :
          <ReadState dark={false} loading={t.loadingRecords} failed={window.failed ? t.databaseError : undefined}
            retry={{ label: t.retry, onPress: window.refresh }} />}
        {!!total?.undated && <Text style={typography.small}>{words.partialHistory}</Text>}
      </Panel>
    </View>
    {level ? <Panel>
      <View style={styles.rank}><AtlasStamp tone="region" />
        <View style={styles.rankCopy}><Text style={typography.eyebrow}>{t.rank} {level.number} / {levels.length}</Text>
          <Text style={typography.subheading}>{level.current[lang]} · {showCount(level.xp)} XP</Text></View></View>
      <AtlasProgress label={t.rank} value={level.progress} />
      <Text style={typography.small}>{level.next ? `${level.next[lang]} · ${showCount(level.remaining)} ${copy.nextXp}` : t.maxRank}</Text>
    </Panel> : total && <Panel><Text style={typography.body}>{copy.pendingExperience}</Text></Panel>}
    <View style={foundation.actions}><Action label={words.optionalGoals} variant="quiet" compact
      onPress={() => showGoals((visible) => !visible)} />
      {scope === 'real' && <Action label={discoveryCopy[lang].history} variant="quiet" compact onPress={() => showHistory(true)} />}
    </View>
    {history && scope === 'real' && <DiscoveryHistory onClose={() => showHistory(false)} />}
    {goals && <PersonalGoals key={`${scope}:${fogEpoch}`} now={now} visible={visible} />}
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
