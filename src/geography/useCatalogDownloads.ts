// Manté una sola feina en primer pla i deixa les cues persistents si la xarxa canvia.
import { getNetworkStateAsync, NetworkStateType, useNetworkState } from 'expo-network';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { type CatalogPolicy, workOnCatalogs } from './automaticCatalogs';

export function catalogNetworkAllowed(policy: CatalogPolicy, type: NetworkStateType | undefined, connected?: boolean, reachable?: boolean) {
  if (!connected || reachable === false || (policy !== 'wifi' && policy !== 'any')) return false;
  return type === NetworkStateType.WIFI || (policy === 'any' && type === NetworkStateType.CELLULAR);
}

export function useCatalogDownloads(active: boolean, policy: CatalogPolicy, applied: () => void, localOnly: boolean) {
  const { type, isConnected, isInternetReachable } = useNetworkState();
  useEffect(() => {
    if (!active) return;
    const session = new AbortController();
    let busy = false;
    async function poll() {
      if (busy || session.signal.aborted || AppState.currentState !== 'active') return;
      busy = true;
      try {
        const available = () => !session.signal.aborted && !localOnly && AppState.currentState === 'active';
        const changed = await workOnCatalogs(session.signal, async () => {
          if (!available() || (policy !== 'wifi' && policy !== 'any')) return false;
          const network = await getNetworkStateAsync();
          return available() &&
            catalogNetworkAllowed(policy, network.type, network.isConnected, network.isInternetReachable);
        }, async () => {
          if (!available()) return false;
          const network = await getNetworkStateAsync();
          return available() && !!network.isConnected && network.isInternetReachable !== false;
        });
        if (changed && !session.signal.aborted) applied();
      } catch { /* Les cues es mantenen a SQLite i es tornaran a llegir. */ }
      finally { busy = false; }
    }
    void poll();
    const timer = setInterval(() => { void poll(); }, 30_000);
    return () => { clearInterval(timer); session.abort(); };
  }, [active, policy, type, isConnected, isInternetReachable, applied, localOnly]);
}
