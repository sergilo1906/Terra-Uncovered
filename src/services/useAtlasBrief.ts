// En tornar a l'atles només resumim avenços que SQLite ja ha confirmat.
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { discoveriesAfter } from '../database/discoveryLedger';
import { getPreference, savePreference } from '../database/preferences';

const lastOpened = 'lastAtlasVisitAt';
const firstTraceKey = 'firstTracePending';
const minimumAway = 90_000;
type Brief = Awaited<ReturnType<typeof discoveriesAfter>>;

export function useAtlasBrief(enabled: boolean, active: boolean, epoch: number, cells: number) {
  const [stored, setBrief] = useState<{ epoch: number; value: Brief }>();
  const [seenFirst, setSeenFirst] = useState(false);
  const [first, setFirst] = useState<{ epoch: number; pending: boolean }>();

  useEffect(() => {
    if (!enabled) return;
    const listener = AppState.addEventListener('change', (status) => {
      if (status === 'background') void savePreference(lastOpened, String(Date.now())).catch(() => undefined);
    });
    return () => listener.remove();
  }, [enabled]);

  useEffect(() => {
    if (!enabled || !active) return;
    let current = true;
    async function openAtlas() {
      const now = Date.now();
      const start = Number(await getPreference(lastOpened));
      if (!current) return;
      if (Number.isSafeInteger(start) && start > 0 && now - start >= minimumAway) {
        const value = await discoveriesAfter('real', start, now);
        if (!current) return;
        setBrief(value.area || value.newMeters || value.places || value.awards ? { epoch, value } : undefined);
      }
      if (current) await savePreference(lastOpened, String(now));
    }
    void openAtlas().catch(() => undefined);
    return () => { current = false; };
  }, [enabled, active, epoch]);

  const hasGround = cells > 0;
  useEffect(() => {
    if (!enabled || !active || !hasGround || seenFirst) return;
    let current = true;
    void getPreference(firstTraceKey).then((flag) => {
      if (current) setFirst({ epoch, pending: flag === 'true' });
    }).catch(() => undefined);
    return () => { current = false; };
  }, [enabled, active, hasGround, epoch, seenFirst]);

  return { first: enabled && hasGround && !seenFirst && first?.epoch === epoch && first.pending,
    brief: stored?.epoch === epoch && enabled ? stored.value : undefined,
    closeFirst: () => {
      setSeenFirst(true);
      void savePreference(firstTraceKey, 'false').catch(() => undefined);
    },
    close: () => setBrief(undefined),
  };
}
