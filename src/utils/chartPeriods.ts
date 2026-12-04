// Agrupa dies del calendari local sense aplicar una durada fixa als dies amb canvi d'hora.
import { dayKey, type Period } from './calendar';

export interface ChartBin { start: Date; end: Date; from: string; to: string }

function shift(date: Date, days: number) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

export function chartPeriods(period: Period, start: Date, end: Date): ChartBin[] {
  const bins: ChartBin[] = [];
  for (let date = period === 'day' ? shift(start, -6) : start; date < end;) {
    const next = period === 'year' ? new Date(date.getFullYear(), date.getMonth() + 1, 1) : shift(date, period === 'month' ? 7 : 1);
    const last = next < end ? next : end;
    bins.push({ start: date, end: last, from: dayKey(date), to: dayKey(last) });
    date = last;
  }
  return bins;
}

export function chartAreas(bins: ChartBin[], rows: { day: string; area: number }[]) {
  const totals = bins.map(() => 0);
  for (const { day, area } of rows) {
    // Els intervals són disjunts. Una cerca binària situa cada dia en una sola columna.
    let start = 0, end = bins.length;
    while (start < end) {
      const middle = Math.floor((start + end) / 2);
      if (day < bins[middle].to) end = middle;
      else start = middle + 1;
    }
    if (bins[start] && day >= bins[start].from) totals[start] += chartValue(area) ?? NaN;
  }
  return totals;
}

// Un valor desconegut queda sense barra. El zero mesurat manté una marca a l'eix.
export function chartValue(value?: number) {
  return value !== undefined && Number.isFinite(value) && value >= 0 ? value : undefined;
}

export function chartBarHeight(value: number, maximum: number) {
  return maximum > 0 ? Math.max(2, 80 * (value / maximum)) : 2;
}
