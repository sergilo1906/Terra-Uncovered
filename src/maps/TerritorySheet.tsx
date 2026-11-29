// Consulta els objectius, els premis i la superfície des de la fitxa del mapa.
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Modal, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AtlasProgress } from '../components/AtlasFields';
import { foundation, space, typography } from '../components/theme';
import { Action, Panel } from '../components/ui';
import { useReducedMotion } from '../components/useReducedMotion';
import { territorialProgress } from '../database/unlocks';
import { mapViewWords } from '../i18n/mapView';
import { unlockWords } from '../i18n/unlocks';
import { useAtlasQuery } from '../services/useAtlasQuery';
import { useExploration } from '../services/ExplorationProvider';
import { mmPerKm } from '../unlock/rules';
import { useUnlockRevision } from '../unlock/useUnlockRevision';
import { formatArea, formatDate, formatNumber } from '../utils/format';
import { atlasCoverage, atlasTerritoryBounds } from './unlockGeometry';

export function TerritorySheet({ id, close, fit }: {
  id: string;
  close: () => void;
  fit: (bounds: [number, number, number, number]) => void;
}) {
  const { scope, fogEpoch, lang, t } = useExploration();
  const router = useRouter();
  const words = unlockWords[lang];
  const labels = mapViewWords[lang];
  const reduced = useReducedMotion();
  const revision = useUnlockRevision(scope);
  const load = useCallback(() => territorialProgress(id, scope), [id, scope]);
  const { data, failed, refresh } = useAtlasQuery(`${scope}:${fogEpoch}:${id}`, load, revision);
  const [requested, measure] = useState(false);
  const [area, setArea] = useState<number | null>();
  const [fitting, setFitting] = useState(false);
  const [fitError, showFitError] = useState(false);
  useEffect(() => {
    if (!requested) return;
    let current = true;
    void atlasCoverage(id, scope, () => current)
      .then((value) => { if (current) setArea(value ?? null); })
      .catch(() => { if (current) setArea(null); });
    return () => { current = false; };
  }, [requested, id, scope, fogEpoch]);

  const km = (mm: number) => `${formatNumber(mm / mmPerKm, lang, 3)} km`;
  return <Modal transparent visible onRequestClose={close} animationType={reduced ? 'none' : 'fade'}
    supportedOrientations={['portrait', 'landscape-left', 'landscape-right']}>
    <SafeAreaView style={styles.backdrop}>
      <Panel style={styles.panel}>
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator>
          {data ? <>
            <Text style={typography.eyebrow}>{words.type[data.entry.kind as keyof typeof words.type] ?? data.entry.kind} · {data.entry.country}</Text>
            <Text accessibilityRole="header" style={typography.title}>{data.entry[lang]}</Text>
            <Text style={typography.label}>
              {data.saved ? words.unlocked : data.state === 'exploring' ? words.explore : words.unknown} · {data.percent}%
            </Text>
            <AtlasProgress value={data.percent / 100} label={data.entry[lang]} />
            {data.inherited && !data.saved && <Text style={typography.body}>{labels.inheritedNotice} {lang === 'es' ? data.inherited.name_es : data.inherited.name_en}</Text>}
            {data.saved && <Text style={typography.body}>{words[data.saved.method]} · {formatDate(data.saved.unlocked_at, lang)}</Text>}
            {(data.saved || data.inherited) && data.entry.area > 0 && <Text style={typography.body}>
              {labels.revealedArea} · {formatArea(data.entry.area * 1_000_000, lang)}
            </Text>}
            <Text style={typography.body}>{words.distance} · {km(data.mm)}</Text>
            {!!data.targets.length && <Text style={typography.body}>{words.landmarks} · {data.landmarks.length}/{data.targets.length}</Text>}
            {!!data.references.length && <Text style={typography.body}>{words.reference} · {data.capitals.length
              ? data.capitals.map((place) => place[lang]).join(', ') : words.requires}</Text>}
            {!!data.totalZones && <Text style={typography.body}>{words.zones} · {data.ownZones}/{data.totalZones}</Text>}
            {!data.saved && data.nearest && <Text style={typography.label}>{words.nearest} · {words[data.nearest]}</Text>}
            {data.methods.filter(({ available, complete }) => available && !complete).map(({ method, percent }) =>
              <Text key={method} style={typography.small}>{words[method]} · {percent}%
                {data.remaining && method === 'explorer' ? ` · ${words.newKm} ${km(data.remaining.explorerMm)}` : ''}
                {data.remaining && method === 'traveler' ? ` · ${words.newKm} ${km(data.remaining.travelerMm)}` : ''}
              </Text>)}
            {!data.catalogReady && <Text style={typography.small}>{words.missing}</Text>}
            {requested && <Text accessibilityLiveRegion="polite" style={typography.small}>{area === undefined ? words.loading
              : area === null ? labels.noMeasure : `${labels.traveledArea} · ${formatArea(area, lang)}`}</Text>}
            {fitError && <Text accessibilityRole="alert" style={typography.small}>{words.missing}</Text>}
          </> : <Text accessibilityLiveRegion="polite" style={typography.body}>{failed ? words.error : data === null ? words.missing : words.loading}</Text>}
        </ScrollView>
        <View style={foundation.actions}>
          {data && <>
            <Action compact secondary label={labels.fit} disabled={fitting} onPress={async () => {
              setFitting(true);
              try {
                const bounds = await atlasTerritoryBounds(id, data.entry.lon);
                if (bounds) { close(); fit(bounds); return; }
                showFitError(true);
              } catch { showFitError(true); }
              finally { setFitting(false); }
            }} />
            {!requested && <Action compact secondary label={labels.measure} onPress={() => measure(true)} />}
            <Action compact secondary label={labels.records} onPress={() => { close(); router.push({ pathname: '/territories', params: { id } }); }} />
          </>}
          {failed && <Action compact secondary label={t.retry} onPress={refresh} />}
          <Action compact label={t.close} onPress={close} />
        </View>
      </Panel>
    </SafeAreaView>
  </Modal>;
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: '#251E1766', paddingHorizontal: space.md, paddingBottom: space.sm },
  panel: { width: '100%', maxWidth: 620, maxHeight: '84%', alignSelf: 'center' },
  content: { gap: space.sm, paddingBottom: space.md },
});
