// Edita un objectiu diari i un de setmanal i en calcula l'avanç des de SQLite.
import { useCallback, useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { AtlasChoices, AtlasProgress, atlasFields } from '../components/AtlasFields';
import { palette, typography } from '../components/theme';
import { Action, Panel } from '../components/ui';
import { getPeriodTotals, listGoals, removeGoal, saveGoal } from '../database/atlasRepository';
import { useExploration } from '../services/ExplorationProvider';
import { useAtlasQuery } from '../services/useAtlasQuery';
import type { GoalMetric, GoalPeriod } from '../types/exploration';
import { periodRange } from '../utils/calendar';
import { formatKilometers, formatSquareKilometers } from '../utils/format';

const periods = ['day', 'week'] as const;
const units: Record<GoalMetric, number> = { meters: 1_000, area: 1_000_000 };

export function PersonalGoals({ now }: { now: number }) {
  const { scope, stats, lang, t, fogEpoch } = useExploration();
  const day = periodRange('day', now);
  const week = periodRange('week', now);
  const { meters, area } = stats;
  const load = useCallback(async () => {
    const [goals, today, thisWeek] = await Promise.all([
      listGoals(scope), getPeriodTotals(scope, day.from, day.to), getPeriodTotals(scope, week.from, week.to),
    ]);
    return { goals, byPeriod: { day: today, week: thisWeek } };
  }, [scope, day.from, day.to, week.from, week.to]);
  const { data, failed, refresh } = useAtlasQuery(`${scope}:${fogEpoch}`, load, `${meters}:${area}`);
  const [editing, setEditing] = useState<GoalPeriod>();
  const [metric, setMetric] = useState<GoalMetric>('area');
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const parsedTarget = /^\d+(?:[.,]\d+)?$/.test(value.trim()) ? Number(value.trim().replace(',', '.')) * units[metric] : 0;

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
      <Text style={typography.eyebrow}>{t.personalGoals}</Text>
      {saveFailed && <Text accessibilityRole="alert" style={typography.body}>{t.databaseError}</Text>}
      {periods.map((period) => {
        const goal = data.goals.find((item) => item.period === period);
        const title = period === 'day' ? t.dailyGoal : t.weeklyGoal;
        const progress = goal ? data.byPeriod[period][goal.metric] : 0;
        const format = goal?.metric === 'meters' ? formatKilometers : formatSquareKilometers;
        return (
          <View key={period} style={{ gap: 8 }}>
            <Text style={typography.subheading}>{title}</Text>
            {goal ? (
              <>
                <Text style={typography.body}>{format(progress, lang)} / {format(goal.target, lang)}</Text>
                <AtlasProgress value={progress / goal.target} label={title} />
                {progress >= goal.target && <Text style={typography.body}>{t.goalHit}</Text>}
              </>
            ) : <Text style={typography.body}>{t.noGoal}</Text>}
            {editing === period ? (
              <>
                <AtlasChoices label={t.goalMetric} selected={metric} onChange={setMetric} options={[
                  { value: 'meters', label: t.goalDistance }, { value: 'area', label: t.goalArea },
                ]} />
                <TextInput accessibilityLabel={t.goalTarget} value={value} onChangeText={setValue}
                  placeholder={metric === 'meters' ? t.goalDistance : t.goalArea} placeholderTextColor={palette.muted}
                  keyboardType="decimal-pad" maxLength={16} style={atlasFields.input} />
                <View style={atlasFields.actions}>
                  <Action compact label={t.save} disabled={busy || !Number.isFinite(parsedTarget) || parsedTarget <= 0}
                    onPress={() => { void change(() => saveGoal(scope, { period, metric, target: parsedTarget })); }} />
                  <Action compact secondary label={t.cancel} disabled={busy} onPress={() => setEditing(undefined)} />
                  {goal && <Action compact secondary label={t.removeGoal} disabled={busy}
                    onPress={() => { void change(() => removeGoal(scope, period)); }} />}
                </View>
              </>
            ) : (
              <View style={atlasFields.actions}>
                <Action compact secondary label={goal ? t.editGoal : t.setGoal} disabled={busy} onPress={() => {
                  setEditing(period);
                  setMetric(goal?.metric ?? 'area');
                  setValue(goal ? String(goal.target / units[goal.metric]) : '');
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
