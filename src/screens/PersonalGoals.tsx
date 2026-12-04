// Edita objectius diaris, setmanals i mensuals; SQLite conserva les unitats originals.
import { useCallback, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { AtlasChoices, AtlasInput, AtlasProgress, atlasFields } from '../components/AtlasFields';
import { typography } from '../components/theme';
import { Action, Panel } from '../components/ui';
import { getPeriodTotals, listGoals, removeGoal, saveGoal } from '../database/atlasRepository';
import { fieldTrips } from '../i18n/passport';
import { gamification } from '../i18n/gamification';
import { useExploration } from '../services/ExplorationProvider';
import { useAtlasQuery } from '../services/useAtlasQuery';
import type { GoalMetric, GoalPeriod } from '../types/exploration';
import { periodRange } from '../utils/calendar';
import { formatNumber, goalUnitScale, type Units } from '../utils/format';
import { goalDraft, parseGoalTarget } from '../utils/goals';

const periods = ['day', 'week', 'month'] as const;


export function PersonalGoals({ now, visible }: { now: number; visible: boolean }) {
  const { scope, stats, lang, t, fogEpoch, units } = useExploration();
  const words = fieldTrips[lang];
  const copy = gamification[lang];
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
  const { data, failed, refresh } = useAtlasQuery(`${scope}:${fogEpoch}:${day.from}`, load, `${meters}:${area}:${stats.trips}`, visible);
  const [editing, setEditing] = useState<GoalPeriod>();
  const [metric, setMetric] = useState<GoalMetric>('area');
  const [value, setValue] = useState('');
  const [editorUnits, setEditorUnits] = useState<Units>(units);
  const [originalDraft, setOriginalDraft] = useState('');
  const pending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const parsedTarget = parseGoalTarget(value, metric, editorUnits);
  const unit = (kind: GoalMetric, system: Units) => kind === 'trips' ? '' : system === 'imperial' ? kind === 'area' ? 'mi²' : 'mi'
    : kind === 'area' ? 'km²' : 'km';
  const metricLabels = { meters: `${copy.goalDistance} (${unit('meters', editorUnits)})`,
    area: `${copy.goalArea} (${unit('area', editorUnits)})`, trips: copy.goalTrips };
  const display = (amount: number, kind: GoalMetric) => {
    const number = amount / goalUnitScale(kind, units);
    if (kind === 'trips') return formatNumber(number, lang);
    return `${number > 0 && number < .0001 ? `< ${formatNumber(.0001, lang, 4)}` : formatNumber(number, lang, 4)} ${unit(kind, units)}`;
  };
  const presets = {
    day: { metric: 'area', target: 50_000, label: words.challengeNew },
    week: { metric: 'trips', target: 3, label: words.challengeTrips },
    month: { metric: 'area', target: 1_000_000, label: words.challengeArea },
  } as const;

  async function change(work: () => Promise<unknown>) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setSaveFailed(false);
    try {
      await work();
      setEditing(undefined);
      refresh();
    } catch {
      setSaveFailed(true);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  if (failed) return <Panel><Text style={typography.body}>{t.databaseError}</Text><Action label={t.retry} onPress={refresh} /></Panel>;
  if (!data) return <Panel><Text style={typography.body}>{t.loadingRecords}</Text></Panel>;

  return (
    <Panel>
      <Text style={typography.eyebrow}>{words.challenge}</Text>
      <Text style={typography.body}>{words.challengeHint}</Text>
      <Text style={typography.small}>{copy.goalHint}</Text>
      {saveFailed && <Text accessibilityRole="alert" style={typography.body}>{t.databaseError}</Text>}
      {periods.map((period) => {
        const goal = data.goals.find((item) => item.period === period);
        const title = { day: words.daily, week: words.weekly, month: words.monthly }[period];
        const progress = goal ? data.byPeriod[period][goal.metric] : 0;
        const preset = presets[period];
        const unchanged = goal?.metric === metric && originalDraft === value.trim();
        return (
          <View key={period} style={{ gap: 8 }}>
            <Text style={typography.subheading}>{title}</Text>
            {goal ? (
              <>
                <Text style={typography.body}>{display(progress, goal.metric)} / {display(goal.target, goal.metric)}</Text>
                <AtlasProgress value={progress / goal.target} label={title} />
                {progress >= goal.target && <Text style={typography.body}>{t.goalHit}</Text>}
              </>
            ) : <Text style={typography.body}>{t.noGoal}</Text>}
            {editing === period ? (
              <>
                <AtlasChoices label={t.goalMetric} selected={metric} onChange={(kind) => { setMetric(kind); setValue(''); }} options={[
                  { value: 'meters', label: metricLabels.meters }, { value: 'area', label: metricLabels.area }, { value: 'trips', label: metricLabels.trips },
                ]} />
                <AtlasInput label={t.goalTarget} value={value} onChangeText={setValue}
                  placeholder={metricLabels[metric]} keyboardType={metric === 'trips' ? 'number-pad' : 'decimal-pad'} maxLength={48} />
                <View style={atlasFields.actions}>
                  <Action compact label={t.save} disabled={busy || (!unchanged && parsedTarget === undefined)} onPress={() => {
                    if (unchanged) setEditing(undefined);
                    else if (parsedTarget !== undefined) void change(() => saveGoal(scope, { period, metric, target: parsedTarget }));
                  }} />
                  <Action compact secondary label={t.cancel} disabled={busy} onPress={() => setEditing(undefined)} />
                  {goal && <Action compact secondary label={t.removeGoal} disabled={busy}
                    onPress={() => { void change(() => removeGoal(scope, period)); }} />}
                </View>
              </>
            ) : (
              <View style={atlasFields.actions}>
                {!goal && <Action compact label={units === 'imperial' && preset.metric === 'area'
                  ? `${copy.goalArea} · ${display(preset.target, preset.metric)}` : preset.label} disabled={busy} onPress={() => {
                  void change(() => saveGoal(scope, { period, metric: preset.metric, target: preset.target }));
                }} />}
                <Action compact secondary label={goal ? t.editGoal : t.setGoal} disabled={busy} onPress={() => {
                  setEditing(period);
                  setMetric(goal?.metric ?? 'area');
                  setEditorUnits(units);
                  const initial = goal ? goalDraft(goal.target, goal.metric, units, lang) : '';
                  setOriginalDraft(initial);
                  setValue(initial);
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
