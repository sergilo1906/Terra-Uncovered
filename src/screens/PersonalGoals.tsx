// Edita objectius diaris, setmanals i mensuals; SQLite conserva les unitats originals.
import { useCallback, useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { AtlasChoices, AtlasProgress, atlasFields } from '../components/AtlasFields';
import { palette, typography } from '../components/theme';
import { Action, Panel } from '../components/ui';
import { getPeriodTotals, listGoals, removeGoal, saveGoal } from '../database/atlasRepository';
import { fieldTrips } from '../i18n/passport';
import { useExploration } from '../services/ExplorationProvider';
import { useAtlasQuery } from '../services/useAtlasQuery';
import type { GoalMetric, GoalPeriod } from '../types/exploration';
import { periodRange } from '../utils/calendar';
import { formatKilometers, formatNumber, formatSquareKilometers, goalUnitScale } from '../utils/format';

const periods = ['day', 'week', 'month'] as const;


export function PersonalGoals({ now }: { now: number }) {
  const { scope, stats, lang, t, fogEpoch, units } = useExploration();
  const words = fieldTrips[lang];
  const day = periodRange('day', now);
  const week = periodRange('week', now);
  const month = periodRange('month', now);
  const { meters, area } = stats;
  const load = useCallback(async () => {
    const [goals, today, thisWeek, thisMonth] = await Promise.all([
      listGoals(scope), getPeriodTotals(scope, day.from, day.to), getPeriodTotals(scope, week.from, week.to),
      getPeriodTotals(scope, month.from, month.to),
    ]);
    return { goals, byPeriod: { day: today, week: thisWeek, month: thisMonth } };
  }, [scope, day.from, day.to, week.from, week.to, month.from, month.to]);
  const { data, failed, refresh } = useAtlasQuery(`${scope}:${fogEpoch}`, load, `${meters}:${area}:${stats.trips}`);
  const [editing, setEditing] = useState<GoalPeriod>();
  const [metric, setMetric] = useState<GoalMetric>('area');
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const parsedTarget = /^\d+(?:[.,]\d+)?$/.test(value.trim()) ? Number(value.trim().replace(',', '.')) * goalUnitScale(metric, units) : 0;
  const metricLabels = { meters: units === 'imperial' ? t.goalDistance.replace('(km)', '(mi)') : t.goalDistance,
    area: units === 'imperial' ? t.goalArea.replace('(km²)', '(mi²)') : t.goalArea, trips: t.trips };
  const presets = {
    day: { metric: 'area', target: 50_000, label: words.challengeNew },
    week: { metric: 'trips', target: 3, label: words.challengeTrips },
    month: { metric: 'area', target: 1_000_000, label: words.challengeArea },
  } as const;

  async function change(work: () => Promise<unknown>) {
    setBusy(true);
    setSaveFailed(false);
    try {
      await work();
      setEditing(undefined);
      refresh();
    } catch {
      setSaveFailed(true);
    } finally {
      setBusy(false);
    }
  }

  if (failed) return <Panel><Text style={typography.body}>{t.databaseError}</Text><Action label={t.retry} onPress={refresh} /></Panel>;
  if (!data) return <Panel><Text style={typography.body}>{t.loadingRecords}</Text></Panel>;

  return (
    <Panel>
      <Text style={typography.eyebrow}>{words.challenge}</Text>
      <Text style={typography.body}>{words.challengeHint}</Text>
      {saveFailed && <Text accessibilityRole="alert" style={typography.body}>{t.databaseError}</Text>}
      {periods.map((period) => {
        const goal = data.goals.find((item) => item.period === period);
        const title = { day: words.daily, week: words.weekly, month: words.monthly }[period];
        const progress = goal ? data.byPeriod[period][goal.metric] : 0;
        const format = (amount: number) => goal?.metric === 'meters' ? formatKilometers(amount, lang, units)
          : goal?.metric === 'trips' ? formatNumber(amount, lang) : formatSquareKilometers(amount, lang, units);
        const preset = presets[period];
        return (
          <View key={period} style={{ gap: 8 }}>
            <Text style={typography.subheading}>{title}</Text>
            {goal ? (
              <>
                <Text style={typography.body}>{format(progress)} / {format(goal.target)}</Text>
                <AtlasProgress value={progress / goal.target} label={title} />
                {progress >= goal.target && <Text style={typography.body}>{t.goalHit}</Text>}
              </>
            ) : <Text style={typography.body}>{t.noGoal}</Text>}
            {editing === period ? (
              <>
                <AtlasChoices label={t.goalMetric} selected={metric} onChange={setMetric} options={[
                  { value: 'meters', label: metricLabels.meters }, { value: 'area', label: metricLabels.area }, { value: 'trips', label: t.trips },
                ]} />
                <TextInput accessibilityLabel={t.goalTarget} value={value} onChangeText={setValue}
                  placeholder={metricLabels[metric]} placeholderTextColor={palette.muted}
                  keyboardType={metric === 'trips' ? 'number-pad' : 'decimal-pad'} maxLength={16} style={atlasFields.input} />
                <View style={atlasFields.actions}>
                  <Action compact label={t.save} disabled={busy || !Number.isFinite(parsedTarget) || parsedTarget <= 0 || (metric === 'trips' && !Number.isInteger(parsedTarget))}
                    onPress={() => { void change(() => saveGoal(scope, { period, metric, target: parsedTarget })); }} />
                  <Action compact secondary label={t.cancel} disabled={busy} onPress={() => setEditing(undefined)} />
                  {goal && <Action compact secondary label={t.removeGoal} disabled={busy}
                    onPress={() => { void change(() => removeGoal(scope, period)); }} />}
                </View>
              </>
            ) : (
              <View style={atlasFields.actions}>
                {!goal && <Action compact label={units === 'imperial' && preset.metric === 'area'
                  ? `${metricLabels.area} · ${formatSquareKilometers(preset.target, lang, units)}` : preset.label} disabled={busy} onPress={() => {
                  void change(() => saveGoal(scope, { period, metric: preset.metric, target: preset.target }));
                }} />}
                <Action compact secondary label={goal ? t.editGoal : t.setGoal} disabled={busy} onPress={() => {
                  setEditing(period);
                  setMetric(goal?.metric ?? 'area');
                  setValue(goal ? String(goal.target / goalUnitScale(goal.metric, units)) : '');
                  setSaveFailed(false);
                }} />
              </View>
            )}
          </View>
        );
      })}
    </Panel>
  );
}
