// Tria l'atles en línia o el mapa local i torna a provar la xarxa quan canvia la connexió.
import { useNetworkState } from 'expo-network';
import { useCallback, useState } from 'react';

export function useAtlasMode(localOnly = false) {
  const network = useNetworkState();
  const offline = network.isConnected === false || network.isInternetReachable === false;
  const [status, setStatus] = useState({ offline, failed: false });
  const failed = status.offline === offline && status.failed;
  if (status.offline !== offline) setStatus({ offline, failed: false });
  const setFailed = useCallback((value: boolean) => setStatus({ offline, failed: value }), [offline]);
  return { offline, failed, local: localOnly || offline || failed, setFailed };
}
