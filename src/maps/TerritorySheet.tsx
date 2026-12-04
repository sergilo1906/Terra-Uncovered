// Obre una fitxa tàctil sense moure la càmera ni registrar cap visita.
import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Modal, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ReadState } from '../components/Editorial';
import { TerritoryRecord } from '../components/TerritoryRecord';
import { foundation, palette, radius, space, typography } from '../components/theme';
import { Action, Panel } from '../components/ui';
import { useReducedMotion } from '../components/useReducedMotion';
import { territorialProgress } from '../database/unlocks';
import { territoryEntry } from '../geography/catalog';
import { mapViewWords } from '../i18n/mapView';
import { unlockWords } from '../i18n/unlocks';
import { useAtlasSession } from '../services/ExplorationProvider';
import { useAtlasQuery } from '../services/useAtlasQuery';
import { useUnlockRevision } from '../unlock/useUnlockRevision';
import { atlasTerritoryBounds } from './unlockGeometry';

export function TerritorySheet({ id, fromGps, close, fit }: {
  id: string; fromGps?: boolean; close: () => void; fit: (bounds: [number, number, number, number]) => void;
}) {
  const { scope, fogEpoch, lang, t } = useAtlasSession();
  const router = useRouter();
  const words = unlockWords[lang];
  const labels = mapViewWords[lang];
  const reduced = useReducedMotion();
  const revision = useUnlockRevision(scope);
  const load = useCallback(async () => {
    const record = await territorialProgress(id, scope);
    const parent = record?.entry.kind !== 'country' && record ? await territoryEntry(`country:${record.entry.country}`) : null;
    return record ? { record, parent } : null;
  }, [id, scope]);
  const { data, failed, refresh } = useAtlasQuery(`${scope}:${fogEpoch}:${id}`, load, revision);
  const [fitting, setFitting] = useState(false);
  const [fitError, showFitError] = useState(false);
  async function fitTerritory() {
    if (!data || fitting) return;
    setFitting(true);
    try {
      const bounds = await atlasTerritoryBounds(id, data.record.entry.lon);
      if (bounds) { close(); fit(bounds); return; }
      showFitError(true);
    } catch { showFitError(true); }
    finally { setFitting(false); }
  }
  return <Modal transparent visible onRequestClose={close} animationType={reduced ? 'none' : 'fade'}
    supportedOrientations={['portrait', 'landscape-left', 'landscape-right']}>
    <SafeAreaView style={styles.backdrop}>
      <View style={styles.sheet} accessibilityViewIsModal>
        <Panel style={styles.panel}>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator>
            <Text style={typography.eyebrow}>{fromGps ? labels.here : labels.selection}</Text>
            {data ? <TerritoryRecord record={data.record} parentName={data.parent?.[lang]} /> : data === null
              ? <Text style={typography.body}>{words.missing}</Text>
              : <ReadState dark={false} loading={words.loading} failed={failed ? words.error : undefined}
                retry={{ label: t.retry, onPress: refresh }} />}
            {fitError && <Text accessibilityRole="alert" style={typography.small}>{words.missing}</Text>}
          </ScrollView>
          <View style={foundation.actions}>
            {data && <>
              <Action compact secondary label={labels.fit} disabled={fitting} onPress={() => { void fitTerritory(); }} />
              <Action compact secondary label={labels.records} onPress={() => { close(); router.push({ pathname: '/territories', params: { id } }); }} />
            </>}
            <Action compact label={t.close} onPress={close} />
          </View>
        </Panel>
      </View>
    </SafeAreaView>
  </Modal>;
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: palette.scrim, paddingHorizontal: space.sm, paddingBottom: space.sm },
  sheet: { width: '100%', maxWidth: 620, maxHeight: '85%', alignSelf: 'center', flexShrink: 1 },
  panel: { borderRadius: radius.sheet, flexShrink: 1 },
  content: { gap: space.sm, paddingBottom: space.md },
});
