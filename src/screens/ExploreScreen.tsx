// Mostra l'atles i el panell de l'expedició sense modificar com es registra el viatge.
import { useFocusEffect, useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { useCallback, useLayoutEffect, useMemo, useState } from 'react';
import { Animated, BackHandler, Easing, Pressable, ScrollView, StatusBar, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { FieldIcon } from '../components/FieldIcon';
import { atlasTabBar, dimensions, foundation, motion, palette, radius, shadow, space, typography } from '../components/theme';
import { Action, ErrorBanner, Panel } from '../components/ui';
import { useReducedMotion } from '../components/useReducedMotion';
import { discoveryCopy } from '../i18n/discoveries';
import { fieldTrips } from '../i18n/passport';
import { gpsWords } from '../i18n/gps';
import { useTrackingState } from '../location/status';
import { atlas } from '../maps/atlasPalette';
import { ExplorationMap } from '../maps/ExplorationMap';
import type { AtlasPresentation } from '../maps/mapPresentation';
import { useAtlasSession, useExploration } from '../services/ExplorationProvider';
import { useAtlasBrief } from '../services/useAtlasBrief';
import type { Fix } from '../types/exploration';
import { DiscoveryPanel } from './DiscoveryPanel';
import { formatArea, formatDistance } from '../utils/format';
import { mapRoutePlace, routeCountry, routeText } from '../utils/routeParams';

export function ExploreScreen() {
  const { scope, appActive, fogEpoch, welcomed } = useAtlasSession();
  const { stats, gps, journalRevision, unlockedBadges } = useExploration();
  const [focused, setFocused] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const traveling = ['vehicle', 'rail', 'airborne'].includes(gps?.motion.activity ?? '');
  const discoveries = useAtlasBrief(scope === 'real' && welcomed, appActive, focused, fogEpoch,
    `${stats.area}:${gps?.pending}:${journalRevision}:${unlockedBadges.length}`, traveling || fullscreen);
  const refreshDiscoveries = discoveries.refresh;
  const presentation = useMemo<AtlasPresentation>(() => ({
    // El mapa pot avisar quan la petjada visible ja s'ha compost. Tornem a llegir els fets confirmats.
    onEvent(event) { if (event.kind === 'physical-reveal') refreshDiscoveries(); },
  }), [refreshDiscoveries]);
  useFocusEffect(useCallback(() => {
    setFocused(true);
    return () => setFocused(false);
  }, []));
  const navigation = useNavigation();
  const router = useRouter();
  const { placeLat, placeLon, placeFocus, placeZoom, territoryId, markerId, atlasOptions, offlineMap,
    recordKind, recordId: recordParam, recordCountry } = useLocalSearchParams<{
    placeLat?: string; placeLon?: string; placeFocus?: string; placeZoom?: string; territoryId?: string; markerId?: string; atlasOptions?: string;
    offlineMap?: string; recordKind?: string; recordId?: string; recordCountry?: string;
  }>();
  const place = useMemo(() => mapRoutePlace({ placeLat, placeLon, placeFocus, placeZoom, territoryId, markerId }),
    [placeLat, placeLon, placeFocus, placeZoom, territoryId, markerId]);
  const recordId = place && (recordKind === 'place' || recordKind === 'territory') ? routeText(recordParam) : undefined;
  const returnToRecord = useCallback(() => {
    if (!recordId) return false;
    // Consumim el retorn perquè el botó enrere de la fitxa no torni a obrir-la.
    router.setParams({ recordKind: '', recordId: '', recordCountry: '' });
    if (recordKind === 'place') router.navigate({ pathname: '/places', params: { placeId: recordId, country: routeCountry(recordCountry) } });
    else router.navigate({ pathname: '/territories', params: { id: recordId } });
    return true;
  }, [recordId, recordKind, recordCountry, router]);
  const reduced = useReducedMotion();
  const { width, height, fontScale } = useWindowDimensions();
  const compact = width < 355 || height < 610 || width / fontScale < 275;

  useLayoutEffect(() => {
    navigation.setOptions({ tabBarStyle: fullscreen ? { display: 'none' } : atlasTabBar });
  }, [fullscreen, navigation]);

  useFocusEffect(useCallback(() => {
    const statusBar = fullscreen ? StatusBar.pushStackEntry({ hidden: true, animated: !reduced }) : undefined;
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!fullscreen) return returnToRecord();
      setFullscreen(false);
      return true;
    });
    return () => { back.remove(); if (statusBar) StatusBar.popStackEntry(statusBar); };
  }, [fullscreen, reduced, returnToRecord]));

  return (
    <View style={styles.screen}>
      <ExplorationMap key={scope} compact={compact} fullscreen={fullscreen} place={place}
        recordBack={recordId ? returnToRecord : undefined} highlightPlace={!!recordId && recordKind === 'place'}
        offlineMap={routeText(offlineMap)}
        onFullscreen={() => setFullscreen((value) => !value)}
        optionsRequest={routeText(atlasOptions)} presentation={presentation} firstDiscoveryAt={discoveries.brief?.first?.occurred_at}
        footer={(position, share, sharing) => <ExpeditionPanel position={position} share={share} sharing={sharing}
          discoveries={discoveries} showDiscoveries={focused && appActive && !traveling && scope === 'real'} />} />
    </View>
  );
}

function ExpeditionPanel({ position, share, sharing, discoveries, showDiscoveries }: {
  position: Fix | null; share: () => void; sharing: boolean; discoveries: ReturnType<typeof useAtlasBrief>; showDiscoveries: boolean;
}) {
  const { t, lang, units, stats, trip, busy, trackingPaused, startTrip, stopTrip, pauseTrip, resumeTrip,
    scope, gps, automatic, appActive, progressReady, error, changeAutomatic, pauseExpedition, retryTracking } = useExploration();
  const router = useRouter();
  const words = fieldTrips[lang];
  const reduced = useReducedMotion();
  const { width, height, fontScale } = useWindowDimensions();
  const stacked = width / fontScale < 310;
  const [expanded, setExpanded] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const [transition] = useState(() => new Animated.Value(0));
  const simulated = scope === 'simulation';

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

  // El mapa ja presenta els avisos del sensor amb l'acció corresponent; evitem un segon avís igual.
  const mapShowsLocationIssue = error === 'foregroundDenied' || error === 'gpsDisabled' || error === 'gpsApproximate';
  const area = progressReady ? formatArea(stats.area, lang, units) : t.loadingRecords;
  const wordsGps = gpsWords[lang];
  const desired = automatic || !!trip;
  const state = useTrackingState(gps, desired && !simulated, trackingPaused, appActive);
  const active = simulated ? !!trip : state === 'recentForeground' || state === 'recentBackground' || state === 'low' || state === 'idle';
  const status = simulated ? (active ? t.statusActive : t.statusReady) : !desired ? t.statusReady : wordsGps[state];
  const recentAccuracy = position?.accuracy ?? (active ? gps?.accuracy : undefined);
  const accuracy = recentAccuracy != null ? `±${formatDistance(recentAccuracy, lang, units)}` : null;
  const readout = trackingPaused && desired ? t.gpsStopped : accuracy ?? (desired ? t.gpsIdle : t.gpsInactive);
  const detail = simulated || !desired ? null : trackingPaused ? t.pausedTracking
    : trip?.pausedAt != null && automatic ? wordsGps.expeditionPaused
      : state === 'stopped' ? t.staleFix : state === 'searching' ? t.awaitingFix
      : (trip?.mode ?? (gps?.profile === 'foreground' ? 'foreground' : 'background')) === 'foreground' ? t.foregroundHint : t.backgroundHint;
  const firstExploration = progressReady && stats.cells === 0;
  const tripLabel = simulated ? (trip ? t.simulationStop : t.simulationStart) : trip ? t.expeditionFinish
    : automatic ? (trackingPaused ? t.resumeShort : t.pauseShort) : firstExploration ? discoveryCopy[lang].startHere : wordsGps.startAutomatic;

  return (
    <View style={[styles.footer, width >= 660 && styles.wideFooter]} pointerEvents="box-none">
      {!mapShowsLocationIssue && <ErrorBanner />}
      <DiscoveryPanel model={discoveries} enabled={showDiscoveries} compact={expanded || height < 610 || fontScale > 1.55}
        showQuiet={expanded} />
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
              <Text style={styles.area}>{area}{progressReady && <Text style={styles.areaLabel}> {t.locatedArea.toLowerCase()}</Text>}</Text>
            </View>
            <FieldIcon name="chevron" flip={expanded} color={palette.gold} size={18} />
          </Pressable>
          <Action label={tripLabel} disabled={busy} onPress={trip ? async () => {
            if (await stopTrip()) router.push({ pathname: '/summary/[id]', params: { id: String(trip.id) } });
          } : simulated ? startTrip : automatic ? (trackingPaused ? resumeTrip : pauseTrip) : () => changeAutomatic(true, firstExploration ? 'foreground' : undefined)} compact />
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
                {!simulated && (position || gps?.last_received) && <Text style={typography.small}>
                  {wordsGps.received} · {new Date(position?.timestamp ?? gps!.last_received!).toLocaleTimeString(lang)}
                </Text>}
                <View style={foundation.actions}>
                  {!automatic && !simulated && !trip && <Action compact secondary label={t.expeditionStart} disabled={busy} onPress={startTrip} />}
                  {!simulated && <Action compact secondary label={wordsGps.details} onPress={() => router.push({ pathname: '/settings', params: { gps: '1' } })} />}
                  {['stopped', 'recoverable', 'disabled'].includes(state) && <Action compact secondary label={t.retry} disabled={busy} onPress={retryTracking} />}
                  <Action compact secondary label={words.shareMap} disabled={sharing} onPress={share} />
                  {!!trip && !simulated && automatic && <Action compact secondary disabled={busy || trackingPaused}
                    label={trip.pausedAt != null ? wordsGps.resumeExpedition : wordsGps.pauseExpedition}
                    onPress={() => pauseExpedition(trip.pausedAt == null)} />}
                  {!!trip && !simulated && <Action compact secondary disabled={busy} label={trackingPaused ? wordsGps.resumeAll : wordsGps.pauseAll}
                    onPress={trackingPaused ? resumeTrip : pauseTrip} />}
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
