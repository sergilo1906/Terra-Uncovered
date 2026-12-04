// Converteix les xifres emmagatzemades en text segons l'idioma i la unitat.
import type { Language } from '../i18n/strings';
import type { GoalMetric } from '../types/exploration';

export type Units = 'metric' | 'imperial';
const mile = 1_609.344;
const foot = 0.3048;

export function formatNumber(value: number, language: Language, digits = 0) {
  return new Intl.NumberFormat(language, { maximumFractionDigits: digits }).format(value);
}

export function formatDistance(value: number, language: Language, units: Units = 'metric') {
  if (units === 'imperial') return value < foot * 1_000
    ? `${formatNumber(value / foot, language)} ft` : `${formatNumber(value / mile, language, 2)} mi`;
  return value < 1_000 ? `${formatNumber(value, language)} m` : `${formatNumber(value / 1_000, language, 2)} km`;
}

export function formatArea(value: number, language: Language, units: Units = 'metric') {
  if (units === 'imperial') return value < 1_000_000
    ? `${formatNumber(value / foot ** 2, language)} ft²` : `${formatNumber(value / mile ** 2, language, 2)} mi²`;
  return value < 1_000_000
    ? `${formatNumber(value, language)} m²`
    : `${formatNumber(value / 1_000_000, language, 2)} km²`;
}

export function formatDate(value: number, language: Language) {
  return new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeStyle: 'short' }).format(value);
}

export function formatPeriodRange({ start, end }: { start: Date; end: Date }, language: Language, singleDay: boolean) {
  const date = new Intl.DateTimeFormat(language, { dateStyle: 'medium' });
  // La consulta acaba a mitjanit del dia següent, però a la pantalla mostrem l'últim dia inclòs.
  return singleDay ? date.format(start) : `${date.format(start)} – ${date.format(end.getTime() - 1)}`;
}

export function formatKilometers(meters: number, language: Language, units: Units = 'metric') {
  return units === 'imperial' ? `${formatNumber(meters / mile, language, 3)} mi` : `${formatNumber(meters / 1_000, language, 3)} km`;
}

export function formatSquareKilometers(area: number, language: Language, units: Units = 'metric') {
  return units === 'imperial' ? `${formatNumber(area / mile ** 2, language, 4)} mi²`
    : `${formatNumber(area / 1_000_000, language, 4)} km²`;
}

// Els objectius es guarden sempre en metres, metres quadrats o nombre de viatges.
export function goalUnitScale(metric: GoalMetric, units: Units = 'metric') {
  const length = units === 'imperial' ? mile : 1_000;
  return metric === 'meters' ? length : metric === 'area' ? length ** 2 : 1;
}

export function formatDuration(milliseconds: number, language: Language) {
  const seconds = Math.floor(milliseconds / 1_000);
  if (seconds < 60) return `${formatNumber(seconds, language)} s`;
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  return hours ? `${formatNumber(hours, language)} h ${formatNumber(minutes % 60, language)} min` : `${formatNumber(minutes, language)} min`;
}
