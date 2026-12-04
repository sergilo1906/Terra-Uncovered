// Actualitza només quan canvia el calendari local o quan tornem a la pantalla.
import { useEffect, useState } from 'react';
import { calendarIdentity, periodRange } from '../utils/calendar';

function clock() {
  const now = Date.now();
  return { now, key: calendarIdentity(now) };
}

export function useProgressDate(visible: boolean) {
  const [date, setDate] = useState(clock);
  useEffect(() => {
    if (!visible) return;
    let timer: ReturnType<typeof setTimeout>;
    function check() {
      const current = clock();
      setDate((previous) => previous.key === current.key ? previous : current);
      const midnight = +periodRange('day', current.now).end;
      timer = setTimeout(check, Math.min(60_000, Math.max(50, midnight - current.now)));
    }
    timer = setTimeout(check, 0);
    return () => clearTimeout(timer);
  }, [visible]);
  return date.now;
}
