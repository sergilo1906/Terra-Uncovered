// Calcula dies i períodes locals, incloses les rutes que passen de mitjanit.
export type Period = 'day' | 'week' | 'month' | 'year';

function midnight(date: Date) {
  const day = new Date(date);
  day.setHours(0, 0, 0, 0);
  return day;
}

function shiftDay(date: Date, amount: number) {
  const day = new Date(date);
  day.setDate(day.getDate() + amount);
  return day;
}

export function dayKey(time: number | Date) {
  const date = new Date(time);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function calendarIdentity(time: number) {
  // El nom de zona també diferencia calendaris amb el mateix desplaçament en aquest instant.
  return `${dayKey(time)}:${new Date(time).getTimezoneOffset()}:${new Intl.DateTimeFormat().resolvedOptions().timeZone ?? ''}`;
}

export function periodRange(period: Period, now: number, offset = 0) {
  const day = midnight(new Date(now));
  let start: Date;
  let end: Date;
  switch (period) {
    case 'day':
      start = shiftDay(day, offset);
      end = shiftDay(start, 1);
      break;
    case 'week':
      start = shiftDay(day, offset * 7 - (day.getDay() + 6) % 7);
      end = shiftDay(start, 7);
      break;
    case 'month':
      start = new Date(day.getFullYear(), day.getMonth() + offset, 1);
      end = new Date(start.getFullYear(), start.getMonth() + 1, 1);
      break;
    case 'year':
      start = new Date(day.getFullYear() + offset, 0, 1);
      end = new Date(start.getFullYear() + 1, 0, 1);
      break;
  }
  return { start, end, from: dayKey(start), to: dayKey(end) };
}

export function splitByDay(start: number, end: number, visit: (day: string, duration: number) => void) {
  for (let time = start; time < end;) {
    const boundary = shiftDay(midnight(new Date(time)), 1).getTime();
    const stop = Math.min(end, boundary);
    visit(dayKey(time), stop - time);
    time = stop;
  }
}
