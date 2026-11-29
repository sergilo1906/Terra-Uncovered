// Converteix les xifres emmagatzemades en text segons l'idioma i la unitat.
import type { Language } from '../i18n/strings';

export function formatNumber(value: number, language: Language, digits = 0) {
  return new Intl.NumberFormat(language, { maximumFractionDigits: digits }).format(value);
}

export function formatDistance(value: number, language: Language) {
  return value < 1_000 ? `${formatNumber(value, language)} m` : `${formatNumber(value / 1_000, language, 2)} km`;
}

export function formatArea(value: number, language: Language) {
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

export function formatKilometers(meters: number, language: Language) {
  return `${formatNumber(meters / 1_000, language, 3)} km`;
}

export function formatSquareKilometers(area: number, language: Language) {
  return `${formatNumber(area / 1_000_000, language, 4)} km²`;
}

export function formatDuration(milliseconds: number, language: Language) {
  const seconds = Math.floor(milliseconds / 1_000);
  if (seconds < 60) return `${formatNumber(seconds, language)} s`;
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  return hours ? `${formatNumber(hours, language)} h ${formatNumber(minutes % 60, language)} min` : `${formatNumber(minutes, language)} min`;
}
