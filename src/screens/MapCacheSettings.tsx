// Neteja la memòria cau ambiental. La pantalla d'emmagatzematge en comparteix la mesura.
import { useRef, useState } from 'react';
import { Alert, Text } from 'react-native';
import { typography } from '../components/theme';
import { Action, Panel } from '../components/ui';
import { clearMapCache, mapCacheLimit } from '../maps/mapCache';
import { useExploration } from '../services/ExplorationProvider';
import { formatNumber } from '../utils/format';

export function MapCacheSettings({ refresh }: { refresh: () => void }) {
  const { t, lang } = useExploration();
  const clearing = useRef(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  async function clear() {
    if (clearing.current) return;
    clearing.current = true;
    setBusy(true);
    setFailed(false);
    try {
      await clearMapCache();
      refresh();
    }
    catch { setFailed(true); }
    finally { clearing.current = false; setBusy(false); }
  }
  return <Panel>
    <Text style={typography.eyebrow}>{t.mapCache}</Text>
    <Text style={typography.body}>{t.cacheDetail} {formatNumber(mapCacheLimit / 1_048_576, lang)} MiB.</Text>
    <Action compact secondary label={t.clearMapCache} disabled={busy} onPress={() => {
      Alert.alert(t.clearMapCache, t.clearMapCacheConfirm, [
        { text: t.cancel, style: 'cancel' },
        { text: t.clearMapCache, style: 'destructive', onPress: () => { void clear(); } },
      ]);
    }} />
    {failed && <Text accessibilityRole="alert" style={typography.small}>{t.cacheUnavailable}</Text>}
  </Panel>;
}
