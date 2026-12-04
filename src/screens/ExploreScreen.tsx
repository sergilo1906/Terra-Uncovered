// Mostra l'atles i el panell de l'expedició sense modificar com es registra el viatge.
import { useFocusEffect, useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { useCallback, useLayoutEffect, useMemo, useState } from 'react';
import { Animated, BackHandler, Easing, Pressable, ScrollView, StatusBar, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { FieldIcon } from '../components/FieldIcon';
import { atlasTabBar, dimensions, foundation, motion, palette, radius, shadow, space, typography } from '../components/theme';
import { Action, ErrorBanner, Panel } from '../components/ui';
import { useReducedMotion } from '../components/useReducedMotion';
import { fieldTrips } from '../i18n/passport';
import { experience } from '../i18n/experience';
import { gpsWords } from '../i18n/gps';
import { useTrackingState } from '../location/status';
import { atlas } from '../maps/atlasPalette';
import { ExplorationMap } from '../maps/ExplorationMap';
import { useAtlasSession, useExploration } from '../services/ExplorationProvider';
import { useAtlasBrief } from '../services/useAtlasBrief';
import type { Fix } from '../types/exploration';
import { formatArea, formatDistance, formatKilometers, formatNumber } from '../utils/format';

export function ExploreScreen() {
  const { scope } = useAtlasSession();
  const [fullscreen, setFullscreen] = useState(false);
  const navigation = useNavigation();
  const { placeLat, placeLon, placeFocus, placeZoom, territoryId, markerId, atlasOptions, offlineMap } = useLocalSearchParams<{
    placeLat?: string; placeLon?: string; placeFocus?: string; placeZoom?: string; territoryId?: string; markerId?: string; atlasOptions?: string;
    offlineMap?: string;
  }>();
  const place = useMemo(() => {
    const latitude = Number(placeLat), longitude = Number(placeLon);
    if (!placeFocus || !Number.isFinite(latitude) || !Number.isFinite(longitude) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return;
    const zoom = Number(placeZoom);
    const marker = Number(markerId);
    return { latitude, longitude, key: placeFocus, territory: territoryId,
      zoom: Number.isFinite(zoom) && zoom >= 1 && zoom <= 20 ? zoom : undefined,
      markerId: Number.isSafeInteger(marker) && marker > 0 ? marker : undefined };
  }, [placeLat, placeLon, placeFocus, placeZoom, territoryId, markerId]);
  const reduced = useReducedMotion();
  const { width, height } = useWindowDimensions();
  const compact = width < 355 || height < 610;

  useLayoutEffect(() => {
    navigation.setOptions({ tabBarStyle: fullscreen ? { display: 'none' } : atlasTabBar });
  }, [fullscreen, navigation]);

  useFocusEffect(useCallback(() => {
    if (!fullscreen) return;
    const statusBar = StatusBar.pushStackEntry({ hidden: true, animated: !reduced });
    const back = BackHandler.addEventListener('hardwareBackPress', () => { setFullscreen(false); return true; });
    return () => { back.remove(); StatusBar.popStackEntry(statusBar); };
  }, [fullscreen, reduced]));

  return (
    <View style={styles.screen}>
      <ExplorationMap key={scope} compact={compact} fullscreen={fullscreen} place={place}
        offlineMap={offlineMap}
        onFullscreen={() => setFullscreen((value) => !value)}
        optionsRequest={atlasOptions}
        footer={(position, share, sharing) => <ExpeditionPanel position={position} share={share} sharing={sharing} />} />
    </View>
  );
}

function ExpeditionPanel({ position, share, sharing }: { position: Fix | null; share: () => void; sharing: boolean }) {
  const { t, lang, units, stats, trip, busy, trackingPaused, startTrip, stopTrip, pauseTrip, resumeTrip,
    scope, gps, automatic, appActive, fogEpoch, welcomed } = useExploration();
  const router = useRouter();
  const words = fieldTrips[lang];
  const copy = experience[lang];
  const reduced = useReducedMotion();
  const { width, height, fontScale } = useWindowDimensions();
  const stacked = width / fontScale < 310;
  const [expanded, setExpanded] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const [transition] = useState(() => new Animated.Value(0));
  const simulated = scope === 'simulation';
  const { first, brief, closeFirst, close } = useAtlasBrief(!simulated && welcomed, appActive, fogEpoch, stats.cells);

  function toggle() {
    const next = !expanded;
    setExpanded(next);
    transition.stopAnimation();
    if (next) setShowDetails(true);
    if (reduced) {
      transition.setValue(next ? 1 : 0);
      setShowDetails(next);
    } else Animated.timing(transition, {
      toValue: next ? 1 : 0, duration: motion.sheet, easing: Easing.out(Easing.cubic), useNativeDriver: true,
    }).start(({ finished }) => { if (finished && !next) setShowDetails(false); });
  }

  const area = formatArea(stats.area, lang, units);
  const wordsGps = gpsWords[lang];
  const desired = automatic || !!trip;
  const state = useTrackingState(gps, desired && !simulated, trackingPaused, appActive);
  const active = simulated ? !!trip : state === 'recent' || state === 'low';
  const status = simulated ? (active ? t.statusActive : t.statusReady) : !desired ? t.statusReady : wordsGps[state];
  const recentAccuracy = simulated ? position?.accuracy : gps?.accuracy;
  const accuracy = active && recentAccuracy != null ? `±${formatDistance(recentAccuracy, lang, units)}` : null;
  const readout = trackingPaused && desired ? t.gpsStopped : accuracy ?? (desired ? t.gpsIdle : t.gpsInactive);
  const detail = simulated || !desired ? null : trackingPaused ? t.pausedTracking
    : state === 'stopped' ? t.staleFix : state === 'searching' ? t.awaitingFix
      : (trip?.mode ?? (gps?.profile === 'foreground' ? 'foreground' : 'background')) === 'foreground' ? t.foregroundHint : t.backgroundHint;
  const tripLabel = simulated ? (trip ? t.simulationStop : t.simulationStart) : trip ? t.expeditionFinish
    : automatic ? (trackingPaused ? t.resumeShort : t.pauseShort) : t.expeditionStart;
  const traveling = ['vehicle', 'rail', 'airborne'].includes(gps?.motion.activity ?? '');
  const briefCopy = first ? copy.firstRevealBody : brief ? [
    brief.newMeters > 0 ? `${copy.newDistance} ${formatKilometers(brief.newMeters, lang, units)}` : '',
    brief.area > 0 ? `${copy.physical} ${formatArea(brief.area, lang, units)}` : '',
    brief.places ? `${copy.places} ${formatNumber(brief.places, lang)}` : '',
    brief.awards ? `${copy.rewardsEarned} ${formatNumber(brief.awards, lang)}` : '',
  ].filter(Boolean).join(' · ') : '';
  const briefPanel = !traveling && (first || brief) ? <>
    <Text accessibilityRole="header" style={typography.subheading}>{first ? copy.firstReveal : copy.sinceLast}</Text>
    <Text style={typography.body}>{briefCopy}</Text>
    <View style={foundation.actions}>
      {!first && <Action label={copy.seeDiscoveries} compact secondary onPress={() => { close(); router.navigate('/progress'); }} />}
      <Action label={first ? t.close : copy.dismiss} compact secondary onPress={first ? closeFirst : close} />
    </View>
  </> : null;

  return (
    <View style={[styles.footer, width >= 660 && styles.wideFooter]} pointerEvents="box-none">
      <ErrorBanner />
      {briefPanel && !expanded && height >= 610 && fontScale <= 1.55 && <Panel style={styles.brief}>{briefPanel}</Panel>}
      <View style={styles.sheet}>
        <View style={[styles.sheetTop, stacked && styles.stacked]}>
          <Pressable onPress={toggle} accessibilityRole="button" accessibilityState={{ expanded }}
            accessibilityLabel={`${expanded ? t.panelClose : t.panelOpen} · ${status} · ${t.area} ${area}`}
            style={({ pressed }) => [styles.summaryButton, pressed && foundation.pressed]}>
            <View style={styles.readout}>
              <View style={styles.status}>
                <View style={[styles.dot, active && styles.dotActive, trackingPaused && styles.dotPaused]} />
                <Text style={styles.statusCopy}>{status}{active && accuracy ? ` · ${accuracy}` : ''}</Text>
              </View>
              <Text style={styles.area}>{area} <Text style={styles.areaLabel}>{t.locatedArea.toLowerCase()}</Text></Text>
            </View>
            <FieldIcon name="chevron" flip={expanded} color={palette.gold} size={18} />
          </Pressable>
          <Action label={tripLabel} disabled={busy} onPress={trip ? async () => {
            if (await stopTrip()) router.push({ pathname: '/summary/[id]', params: { id: String(trip.id) } });
          } : automatic && !simulated ? (trackingPaused ? resumeTrip : pauseTrip) : startTrip} compact />
        </View>
        {showDetails && (
          <Animated.View accessibilityElementsHidden={!expanded} importantForAccessibility={expanded ? 'auto' : 'no-hide-descendants'}
            style={[styles.details, { maxHeight: Math.max(110, height * (height < 530 ? 0.35 : 0.43)), opacity: transition,
              transform: [{ translateY: transition.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }] }]}>
            <ScrollView keyboardShouldPersistTaps="handled" nestedScrollEnabled showsVerticalScrollIndicator={height < 560}>
              <Panel style={styles.detailsPaper}>
                <View style={styles.detailHead}>
                  <FieldIcon name="gps" color={palette.rust} size={19} />
                  <Text style={styles.detailLabel}>{t.gpsAccuracy}</Text>
                  <Text style={typography.label}>{readout}</Text>
                </View>
                {!!detail && <Text accessibilityLiveRegion="polite" style={typography.body}>{detail}</Text>}
                {briefPanel}
                <View style={foundation.actions}>
                  {!automatic && !simulated && !trip && <Action icon="gps" compact secondary label={wordsGps.startAutomatic}
                    onPress={() => router.push({ pathname: '/settings', params: { section: 'exploration' } })} />}
                  {!simulated && <Action compact secondary label={wordsGps.details} onPress={() => router.push({ pathname: '/settings', params: { gps: '1' } })} />}
                  <Action compact secondary label={words.shareMap} disabled={sharing} onPress={share} />
                  {!!trip && !simulated && <Action compact secondary disabled={trackingPaused && busy} label={trackingPaused ? t.resumeShort : t.pauseShort}
                    accessibilityLabel={trackingPaused ? t.resume : t.pause} onPress={trackingPaused ? resumeTrip : pauseTrip} />}
                </View>
              </Panel>
            </ScrollView>
          </Animated.View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: atlas.fog },
  footer: { width: '100%', maxWidth: 575, alignSelf: 'center', gap: space.sm },
  wideFooter: { alignSelf: 'flex-end' },
  brief: { padding: space.md, gap: space.xs, borderLeftColor: palette.gold, borderLeftWidth: 3 },
  sheet: { backgroundColor: palette.coal, borderColor: palette.darkBorder, borderWidth: 1,
    borderRadius: radius.sheet, padding: space.sm, gap: space.sm, boxShadow: shadow.sheet },
  sheetTop: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  stacked: { flexDirection: 'column', alignItems: 'stretch' },
  summaryButton: { flexGrow: 1, flexShrink: 1, minHeight: dimensions.touch, flexDirection: 'row',
    alignItems: 'center', paddingLeft: space.xs, gap: space.xs },
  readout: { flex: 1, gap: 1 },
  status: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 7, height: 7, borderRadius: 4, borderWidth: 1, borderColor: palette.gold },
  dotActive: { backgroundColor: palette.gold },
  dotPaused: { backgroundColor: palette.pauseLight, borderColor: palette.pauseLight },
  statusCopy: { color: palette.onDarkMuted, fontSize: 12, lineHeight: 16, fontWeight: '600', flexShrink: 1 },
  area: { ...typography.metric, color: palette.cream, fontSize: 19, lineHeight: 25 },
  areaLabel: { ...typography.small, color: palette.onDarkMuted },
  details: { borderRadius: radius.field, overflow: 'hidden' },
  detailsPaper: { gap: space.sm, padding: space.md },
  detailHead: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.sm },
  detailLabel: { ...typography.small, flexGrow: 1 },
});
