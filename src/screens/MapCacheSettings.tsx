// Mostra l'espai físic de MapLibre i permet netejar-lo des dels ajustos.
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Text } from 'react-native';
import { typography } from '../components/theme';
import { Action, Panel } from '../components/ui';
import { clearMapCache, mapCacheBytes, mapCacheLimit } from '../maps/mapCache';
import { useExploration } from '../services/ExplorationProvider';
import { formatNumber } from '../utils/format';

export function MapCacheSettings({ onCleared }: { onCleared?: () => void }) {
  const { t, lang } = useExploration();
  const [bytes, setBytes] = useState<number>();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const refresh = useCallback(async (clear = false) => {
    setBusy(true);
    setFailed(false);
    try {
      setBytes(await (clear ? clearMapCache() : mapCacheBytes()));
      if (clear) onCleared?.();
    }
    catch { setFailed(true); }
    finally { setBusy(false); }
  }, [onCleared]);
  useFocusEffect(useCallback(() => { void refresh(); }, [refresh]));
  return <Panel>
    <Text style={typography.eyebrow}>{t.mapCache}</Text>
    <Text accessibilityLiveRegion="polite" style={typography.subheading}>
      {failed ? t.cacheUnavailable : bytes === undefined ? t.loadingRecords : `${formatNumber(bytes / 1_048_576, lang, 2)} MiB`}
    </Text>
    <Text style={typography.body}>{t.cacheDetail} {formatNumber(mapCacheLimit / 1_048_576, lang)} MiB.</Text>
    <Action compact secondary label={t.clearMapCache} disabled={busy} onPress={() => {
      Alert.alert(t.clearMapCache, t.clearMapCacheConfirm, [
        { text: t.cancel, style: 'cancel' },
        { text: t.clearMapCache, style: 'destructive', onPress: () => { void refresh(true); } },
      ]);
    }} />
    {failed && <Action compact secondary label={t.retry} disabled={busy} onPress={() => { void refresh(); }} />}
  </Panel>;
}
