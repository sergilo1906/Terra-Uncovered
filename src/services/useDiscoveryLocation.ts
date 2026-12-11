// Una consulta de l'atles pot usar el GPS recent sense iniciar una expedició ni desar una ubicació manual.
import { useIsFocused } from 'expo-router';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { latestRecordedFix } from '../database/explorationRepository';
import type { StringKey } from '../i18n/strings';
import { locateForMap } from '../location/mapPosition';
import type { Fix } from '../types/exploration';
import { discoveryPosition, discoveryPositionLifetime } from '../utils/discoveryPosition';
import { useAtlasSession } from './ExplorationProvider';
import { useAtlasQuery } from './useAtlasQuery';

let manualFix: { fix: Fix; epoch: number } | undefined;
const listeners = new Set<() => void>();
const getManual = () => manualFix;
function watchManual(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function useDiscoveryLocation() {
  const { scope, fogEpoch, appActive } = useAtlasSession();
  const visible = useIsFocused() && appActive;
  const manual = useSyncExternalStore(watchManual, getManual);
  const [finding, setFinding] = useState(false);
  const [issue, setIssue] = useState<StringKey>();
  const inFlight = useRef(false);
  const load = useCallback(() => latestRecordedFix(scope), [scope]);
  const saved = useAtlasQuery(`${scope}:${fogEpoch}`, load, undefined, visible);
  const position = discoveryPosition(scope, saved.data, manual?.epoch === fogEpoch ? manual.fix : undefined);
  const refresh = saved.refresh;

  useEffect(() => {
    if (!visible || scope !== 'real') return;
    // Rellegim amb una cadència pròpia de la pantalla. Les mostres GPS no disparen totes les recomanacions.
    const interval = setInterval(refresh, 30_000);
    const expires = position && setTimeout(refresh, Math.max(1, position.timestamp + discoveryPositionLifetime - Date.now()));
    return () => { clearInterval(interval); if (expires) clearTimeout(expires); };
  }, [scope, visible, refresh, position]);

  async function locate() {
    if (scope !== 'real' || inFlight.current) return;
    inFlight.current = true;
    setFinding(true);
    setIssue(undefined);
    try {
      const found = await locateForMap();
      if ('fix' in found && discoveryPosition('real', undefined, found.fix)) {
        manualFix = { fix: found.fix, epoch: fogEpoch };
        for (const listener of listeners) listener();
      } else setIssue('issue' in found ? found.issue : 'noPosition');
    } catch { setIssue('noPosition'); }
    finally { inFlight.current = false; setFinding(false); }
  }

  return { position, visible, finding, issue, locate };
}
