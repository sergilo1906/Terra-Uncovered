// Comparteix un listener del sistema i dóna prioritat als canvis que arriben en directe.
export function reducedMotionPreference(
  read: () => Promise<boolean>,
  listen: (changed: (value: boolean) => void) => () => void,
) {
  const subscribers = new Set<() => void>();
  let reduced = true;
  let stop: (() => void) | undefined;

  function subscribe(notify: () => void) {
    subscribers.add(notify);
    if (!stop) {
      let active = true;
      let receivedEvent = false;
      const publish = (value: boolean) => {
        if (!active || value === reduced) return;
        reduced = value;
        for (const listener of subscribers) listener();
      };
      const remove = listen((value) => {
        receivedEvent = true;
        publish(value);
      });
      stop = () => { active = false; remove(); };
      void read().then((value) => { if (!receivedEvent) publish(value); }).catch(() => undefined);
    }
    return () => {
      subscribers.delete(notify);
      if (subscribers.size) return;
      stop?.();
      stop = undefined;
      reduced = true;
    };
  }
  return { subscribe, snapshot: () => reduced };
}
