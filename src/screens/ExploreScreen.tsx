// Mostra el mapa i els controls per iniciar, pausar o acabar un viatge.
import { useFocusEffect, useNavigation } from 'expo-router';
import { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { BackHandler, StatusBar, StyleSheet, Text, View } from 'react-native';
import { atlasTabBar, palette, serif } from '../components/theme';
import { Action, ErrorBanner } from '../components/ui';
import { CompassNeedle } from '../maps/AtlasHud';
import { ExplorationMap } from '../maps/ExplorationMap';
import { useExploration } from '../services/ExplorationProvider';
import { formatArea } from '../utils/format';

export function ExploreScreen() {
  const { t, lang, stats, fix, trip, busy, trackingPaused, startTrip, stopTrip, pauseTrip, resumeTrip, scope } = useExploration();
  const [fullscreen, setFullscreen] = useState(false);
  const navigation = useNavigation();

  useLayoutEffect(() => {
    navigation.setOptions({ tabBarStyle: fullscreen ? { display: 'none' } : atlasTabBar });
  }, [fullscreen, navigation]);

  useFocusEffect(useCallback(() => {
    if (!fullscreen) return;
    const statusBar = StatusBar.pushStackEntry({ hidden: true, animated: true });
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      setFullscreen(false);
      return true;
    });
    return () => {
      back.remove();
      StatusBar.popStackEntry(statusBar);
    };
  }, [fullscreen]));

  const area = formatArea(stats.area, lang);
  const simulated = scope === 'simulation';
  const [expiredFix, setExpiredFix] = useState<number>();
  const latestUpdate = trip && !trackingPaused && !simulated ? Math.max(trip.recordingSince, fix?.timestamp ?? 0) : null;
  useEffect(() => {
    if (latestUpdate === null) return;
    const timeout = setTimeout(() => setExpiredFix(latestUpdate), Math.max(0, latestUpdate + 60_000 - Date.now()));
    return () => clearTimeout(timeout);
  }, [latestUpdate]);
  const status = !trip ? t.inactive : simulated ? t.simulationRunning : trackingPaused ? t.paused
    : trip.profile === 'foreground' ? t.profileForeground : trip.profile === 'battery' ? t.profileBattery : t.profileBackground;
  let detail: string | null = null;
  if (trip && !simulated) {
    if (trackingPaused) detail = t.pausedTracking;
    else if (trip.taskErrorAt !== null) detail = t.backgroundInterrupted;
    else if (latestUpdate === expiredFix) detail = t.staleFix;
    else if (!fix || fix.timestamp < trip.recordingSince) detail = t.awaitingFix;
    else if (trip.mode === 'foreground') detail = t.foregroundHint;
    else detail = t.backgroundHint;
  }

  return (
    <View style={styles.screen}>
      <ExplorationMap
        key={scope}
        fullscreen={fullscreen}
        onFullscreen={() => setFullscreen((value) => !value)}
        header={(
          <View style={styles.header}>
            <View style={styles.brand}>
              <View style={styles.mark}><CompassNeedle /></View>
              <Text accessibilityRole="header" style={styles.wordmark}>Terra Uncovered</Text>
            </View>
            <View style={styles.tally} accessible accessibilityLabel={`${t.area} · ${area}`}>
              <Text style={styles.tallyLabel}>{t.locatedArea}</Text>
              <Text style={styles.area}>{area}</Text>
            </View>
          </View>
        )}
        footer={(!fullscreen || !!trip) && (
          <>
            <ErrorBanner />
            <View style={styles.tripStrip}>
              <View style={styles.tripCopy}>
                <View style={styles.status}>
                  <View style={[styles.dot, trip && !trackingPaused && styles.active]} />
                  <Text style={styles.statusText}>{status}</Text>
                </View>
                {detail && <Text style={styles.detail}>{detail}</Text>}
              </View>
              <View style={styles.actions}>
                {trip && !simulated && (trackingPaused
                  ? <Action label={t.resume} onPress={resumeTrip} disabled={busy} compact />
                  : <Action label={t.pause} onPress={pauseTrip} disabled={busy} secondary compact />)}
                <Action label={trip ? (simulated ? t.simulationStop : t.finish) : (simulated ? t.simulationStart : t.start)}
                  onPress={trip ? stopTrip : startTrip} disabled={busy} secondary={!!trip} compact />
              </View>
            </View>
          </>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.fog },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 9,
    minHeight: 66, paddingHorizontal: 11, paddingVertical: 9, backgroundColor: palette.panel,
    borderWidth: 1, borderColor: palette.border, borderRadius: 9, boxShadow: '0 2px 8px #3D322844',
  },
  brand: { flexDirection: 'row', alignItems: 'center', flexShrink: 1, gap: 9 },
  mark: {
    width: 31, height: 31, borderWidth: 1, borderColor: palette.gold, borderRadius: 16,
    alignItems: 'center', justifyContent: 'center', backgroundColor: palette.background,
  },
  wordmark: { flexShrink: 1, color: palette.ink, fontFamily: serif, fontWeight: '700', fontSize: 23, letterSpacing: -0.6 },
  tally: { alignItems: 'flex-end', paddingLeft: 10, borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: palette.border, flexShrink: 0 },
  area: { color: palette.ink, fontFamily: serif, fontSize: 17, fontWeight: '700', fontVariant: ['tabular-nums'] },
  tallyLabel: { color: palette.rust, fontWeight: '700', fontSize: 9, textTransform: 'uppercase', letterSpacing: 0.85 },
  tripStrip: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, padding: 8,
    paddingLeft: 11, backgroundColor: palette.panel, borderWidth: 1, borderColor: palette.border, borderRadius: 9,
    boxShadow: '0 2px 7px #3D322844',
  },
  tripCopy: { flex: 1, gap: 2 },
  actions: { alignItems: 'stretch', gap: 4, flexShrink: 1 },
  status: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: palette.gold },
  active: { backgroundColor: palette.rust },
  statusText: { color: palette.ink, fontSize: 13, flexShrink: 1, fontWeight: '700' },
  detail: { color: palette.muted, fontSize: 11, lineHeight: 15 },
});
