// L'editor i SQLite comparteixen la mateixa validació. Les metes es desen en unitats SI.
import type { Language } from '../i18n/strings';
import type { GoalMetric, PersonalGoal } from '../types/exploration';
import { goalUnitScale, type Units } from './format';

export function validGoal({ period, metric, target }: PersonalGoal) {
  return ['day', 'week', 'month'].includes(period) && ['meters', 'area', 'trips'].includes(metric) &&
    Number.isFinite(target) && target > 0 && target <= Number.MAX_SAFE_INTEGER &&
    (metric !== 'trips' || Number.isSafeInteger(target));
}

export function parseGoalTarget(text: string, metric: GoalMetric, units: Units) {
  if (!/^(?:\d+(?:[.,]\d+)?|[.,]\d+)$/.test(text.trim())) return undefined;
  const amount = Number(text.trim().replace(',', '.')) * goalUnitScale(metric, units);
  return validGoal({ period: 'day', metric, target: amount }) ? amount : undefined;
}

export function goalDraft(target: number, metric: GoalMetric, units: Units, lang: Language) {
  // El valor exacte continua a la base mentre només obrim o tanquem l'editor.
  return new Intl.NumberFormat(lang, { useGrouping: false, maximumSignificantDigits: 12 })
    .format(target / goalUnitScale(metric, units));
}
