// Orquestra la càmera, el GPS visible, la boira i els marcadors del mapa principal.
import { Camera, type CameraRef, GeoJSONSource, type GeoJSONSourceRef, Images, Layer, Map, type ViewState, type ViewStateChangeEvent } from '@maplibre/maplibre-react-native';
import { useFocusEffect, useNavigation, useRouter } from 'expo-router';
import type { Feature, FeatureCollection, MultiPolygon as PolygonGeometry, Point } from 'geojson';
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { dimensions, palette, radius, shadow, space, typography } from '../components/theme';
import { FieldHeader, openLocationSettings } from '../components/ui';
import { ShareAtlasDialog, type AtlasShareMode } from '../components/ShareAtlasDialog';
import { getMarker, listMarkers } from '../database/atlasRepository';
import { passportLedger, postcardCountries } from '../database/discoveryLedger';
import { getPreference, savePreference } from '../database/preferences';
import { territoryEntry } from '../geography/catalog';
import { locateTerritories } from '../geography/locate';
import { experience } from '../i18n/experience';
import { offlineWords } from '../i18n/offline';
import { mapViewWords } from '../i18n/mapView';
import type { StringKey } from '../i18n/strings';
import { fieldTrips } from '../i18n/passport';
import { gpsWords } from '../i18n/gps';
import { locateForMap, mapPositionLifetimeMs, recentMapPositionMs, useMapPosition } from '../location/mapPosition';
import { useAtlasSession, useExploration } from '../services/ExplorationProvider';
import { useAtlasQuery } from '../services/useAtlasQuery';
import { continentName } from '../services/discoverAtlas';
import { shareAtlasImage, shareTerritoryImage } from '../services/shareAtlas';
import type { Bounds, Coordinate, Fix, SavedMarker } from '../types/exploration';
import { distanceMeters, wrapLongitude } from '../utils/geo';
import { AtlasAttribution, AtlasControls, AtlasScale } from './AtlasHud';
import { DesignThemeProvider } from '../design/ThemeContext';
import { IconButton } from '../components/v2/Primitives';
import { atlasCameraCenter, canFollowPosition, locationZoom } from './atlasCamera';
import { atlasTitleFont } from './atlasLabels';
import { AtlasPositionLayer } from './AtlasPositionLayer';
import { AtlasOptions } from './AtlasOptions';
import { atlas, atlasImages } from './atlasPalette';
import { makeAtlasStyle, makeLocalAtlasStyle, makeRegionalAtlasStyle, offlineFogAnchor, onlineFogAnchor } from './atlasStyle';
import { AtlasReferenceLayers } from './AtlasReferenceLayers';
import { composePhysicalFog, discoveriesInPeriod, worldBounds } from './fog';
import { shareAtlasStyle } from './exportStyle';
import { configureMapCache } from './mapCache';
import { type AtlasFilters, type AtlasView, type CameraMode, defaultFilters, displayPreference, mapEffectsPreference,
  mapPreferences } from './mapPreferences';
import { chooseOfflineRegion, validOfflineBounds } from './offlineRegion';
import { loadOfflineRegions, offlineRegions, subscribeOfflineRegions } from './regionDownloads';
import { FogLayers } from './FogLayers';
import { ExplorationOverview } from './ExplorationOverview';
import { LandmarkLayer, landmarkImages } from './LandmarkLayer';
import { MarkerBook, markerColors, type MarkerSelection } from './MarkerBook';
import { useAtlasMode } from './useAtlasMode';
import { useFog } from './useFog';
import { useMapNotices } from './useMapNotices';
import type { AtlasPresentation } from './mapPresentation';
import { useMapPresentation } from './useMapPresentation';
import { useTerritoryFog } from './useTerritoryFog';
import { useReducedMotion } from '../components/useReducedMotion';
import { recordBeta } from '../services/betaMetrics';
import { courseFromFixes, positionAppearance, positionMaxAge, validMapPosition } from './positionOverlay';
import { TerritorySheet } from './TerritorySheet';
import { atlasFrontiers, atlasTerritoryAt, loadRewardGeometry, outlineBounds, territoryOutline } from './unlockGeometry';
import { type AtlasArea, type AtlasViewport, atlasViewportPreference, canReuseAtlasArea, degreesFromNorth, discoveryBounds, flatMapBounds,
  maxZoom, minZoom, restoreViewport, saveableViewport, zoomStep } from './viewport';
import { worldLabelBand } from './atlasWorld';
import { WorldLabels } from './WorldLabels';

interface MapProps {
  header?: ReactNode;
  recordBack?: () => void;
  highlightPlace?: boolean;
  footer: (position: Fix | null, share: () => void, sharing: boolean) => ReactNode;
  compact: boolean;
  fullscreen: boolean;
  onFullscreen: () => void;
  historical?: boolean;
  before?: number;
  since?: number;
  place?: Coordinate & { key: string; zoom?: number; territory?: string; markerId?: number };
  optionsRequest?: string;
  offlineMap?: string;
  presentation?: AtlasPresentation;
}

const emptyMap = composePhysicalFog([]);
const mapImages = { ...atlasImages, ...landmarkImages };
// Compartim els estils entre renders del GPS. L'idioma l'apliquen exclusivament les capes d'etiquetes.
const basicStyle = makeLocalAtlasStyle(true);
const onlineStyle = makeAtlasStyle('en', true);

export function ExplorationMap(props: MapProps) {
  const { scope, fogEpoch, t } = useAtlasSession();
  const reduced = useReducedMotion();
  const load = useCallback(() => scope === 'real' ? getPreference(atlasViewportPreference) : Promise.resolve(null), [scope]);
  const saved = useAtlasQuery(`${scope}:${fogEpoch}`, load);
  if (saved.data === undefined && !saved.failed) return <View style={[styles.mapFrame, styles.loading]}>
    <ActivityIndicator accessibilityLabel={t.loadingMap} color={palette.gold} />
    <Text style={typography.bodyLight}>{t.loadingMap}</Text>
  </View>;
  return <DesignThemeProvider overrideReducedMotion={reduced}><AtlasMap {...props} restored={restoreViewport(saved.data)} /></DesignThemeProvider>;
}

function AtlasMap({ header, recordBack, highlightPlace, footer, compact, fullscreen, onFullscreen, restored, historical = false, before, since, place, optionsRequest, offlineMap, presentation }: MapProps & { restored?: AtlasViewport }) {
  const { fix, trip, fogUpdate, fogEpoch, scope, lang, t, scenario, appActive, localAtlasOnly, units, gps } = useExploration();
  const navigation = useNavigation();
  const router = useRouter();
  const reduced = useReducedMotion();
  const copy = mapViewWords[lang];
  const words = experience[lang];
  const gpsCopy = gpsWords[lang];
  const simCenter = __DEV__ && scope === 'simulation'
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- La ruta fictícia només es carrega en desenvolupament.
    ? (require('../development/simulationRoute') as typeof import('../development/simulationRoute')).simulationCenter(scenario)
    : undefined;
  const safe = useSafeAreaInsets();
  const [debugOffline, setDebugOffline] = useState(false);
  const [debugBlocks, setDebugBlocks] = useState(false);
  const simulated = __DEV__ && scope === 'simulation';
  const pretendOffline = simulated && debugOffline;
  useEffect(() => { void configureMapCache().catch(() => undefined); }, []);
  const { offline, failed, local, setFailed } = useAtlasMode(localAtlasOnly || pretendOffline);
  const [attempt, setAttempt] = useState(0);
  const [readyKey, setReadyKey] = useState<string>();
  const [localMapError, setLocalMapError] = useState<string>();
  const mode = localAtlasOnly ? 'private' : offline || pretendOffline ? 'offline' : failed ? 'fallback' : 'live';
  const camera = useRef<CameraRef>(null);
  const [mapSize, setMapSize] = useState<{ width: number; height: number }>();
  const [cameraMode, setCameraMode] = useState<CameraMode>('free');
  const [display, setDisplay] = useState<AtlasView>('exploration');
  const [filters, setFilters] = useState<AtlasFilters>(defaultFilters);
  const [effects, setEffects] = useState(true);
  const [territory, showTerritory] = useState<{ id: string; fromGps?: boolean }>();
  const [selectedTerritory, setSelectedTerritory] = useState<string>();
  const [headerHeight, setHeaderHeight] = useState<number>(dimensions.header);
  const tap = useRef(0);
  const [locationError, setLocationError] = useState<StringKey | null>(null);
  const locatingRef = useRef(false);
  const [locating, setLocating] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [postcard, showPostcard] = useState(false);
  const [focused, setFocused] = useState(false);
  useFocusEffect(useCallback(() => {
    setFocused(true);
    return () => { tap.current++; setFocused(false); };
  }, []));
  useFocusEffect(useCallback(() => {
    if (scope !== 'real' || historical) return;
    let current = true;
    void Promise.all([getPreference(mapEffectsPreference), getPreference(displayPreference)]).then(([effect, display]) => {
      if (current) {
        setEffects(effect !== 'false');
        const saved = mapPreferences(display);
        setDisplay(saved.view);
        setFilters(saved.filters);
      }
    }).catch(() => undefined);
    return () => { current = false; };
  }, [scope, historical]));

  function updateDisplay(nextView: AtlasView, nextFilters: AtlasFilters) {
    setDisplay(nextView);
    setFilters(nextFilters);
    if (scope === 'real' && !historical) void savePreference(displayPreference, JSON.stringify({ view: nextView, filters: nextFilters })).catch(() => undefined);
  }
  const visual = useMapPosition(scope === 'real' && appActive && focused && !historical);
  const position = historical ? null : simulated && fix && validMapPosition(fix) ? fix : visual.position?.fix ?? null;
  const positionTick = position?.timestamp;
  const [clock, updateClock] = useState(Date.now);
  const age = positionTick === undefined ? Infinity : clock - positionTick;
  const currentPosition = age < mapPositionLifetimeMs || simulated ? position : null;
  const stalePosition = !!currentPosition && (age >= positionMaxAge || visual.position?.source === 'cached');
  const priorFix = useRef<Fix>(undefined);
  const [course, setCourse] = useState<{ timestamp: number; bearing?: number }>();
  useEffect(() => {
    if (!currentPosition || stalePosition || visual.access === 'approximate') { priorFix.current = undefined; return; }
    if (currentPosition.timestamp === priorFix.current?.timestamp) return;
    setCourse({ timestamp: currentPosition.timestamp, bearing: courseFromFixes(priorFix.current, currentPosition) });
    priorFix.current = currentPosition;
  }, [currentPosition, stalePosition, visual.access]);
  useEffect(() => {
    if (!appActive || !focused || positionTick === undefined || simulated) return;
    const now = Date.now();
    const future = [positionMaxAge, mapPositionLifetimeMs].map((limit) => positionTick + limit - now).filter((delay) => delay > 0);
    const timers = [0, ...future].map((delay) => setTimeout(() => updateClock(Date.now()), delay));
    return () => { timers.forEach(clearTimeout); };
  }, [positionTick, appActive, focused, simulated]);
  const bearing = !stalePosition && course?.timestamp === positionTick ? course?.bearing : undefined;
  const linkedPlace = useMemo<Feature<Point> | undefined>(() => place && highlightPlace ? {
    type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [place.longitude, place.latitude] },
  } : undefined, [place, highlightPlace]);

  const [viewState, setViewState] = useState<AtlasViewport>(() => restored ?? ({
    center: (simCenter ?? [0, 16]) as [number, number],
    zoom: simCenter ? 15.75 : minZoom,
    bearing: 0,
  }));
  const [visible, setVisible] = useState<{ bounds: Bounds; zoom: number }>({ bounds: worldBounds, zoom: minZoom });
  const [placesView, setPlacesView] = useState<AtlasArea>();
  const [settledCenter, setSettledCenter] = useState<AtlasViewport['center']>();
  const selectedBounds = useRef<Bounds>(worldBounds);
  const availableRegions = useSyncExternalStore(subscribeOfflineRegions, offlineRegions, offlineRegions);
  const [badArchives, setBadArchives] = useState(() => new Set<string>());
  const [displayedArchive, setDisplayedArchive] = useState<string>();
  useEffect(() => { if (scope === 'real') void loadOfflineRegions().catch(() => undefined); }, [scope]);
  const [lon, lat] = settledCenter ?? viewState.center;
  const archive = useMemo(() => {
    if (scope !== 'real') return;
    const position = [wrapLongitude(lon), lat] as const;
    return chooseOfflineRegion(availableRegions, position, { pinned: offlineMap, displayed: displayedArchive,
      allowAutomatic: local, unavailable: badArchives });
  }, [scope, lon, lat, availableRegions, offlineMap, local, badArchives, displayedArchive]);
  const archiveUri = archive?.uri;
  const basic = local && !archiveUri;
  const atlasStyle = useMemo(() => archiveUri ? makeRegionalAtlasStyle('en', archiveUri, true) : basic ? basicStyle : onlineStyle, [archiveUri, basic]);
  const mapKey = `${archiveUri ?? (basic ? 'basic' : 'online')}:${attempt}`;
  const shownPlace = useRef<string>(undefined);
  // Moure la càmera tria quina boira llegim. El progrés només canvia quan SQLite confirma petjades GPS.
  const trackingView = appActive && focused;
  const physical = useFog(visible.bounds, visible.zoom, scope, fogEpoch, fogUpdate, before, trackingView && filters.physical,
    simulated && debugBlocks && since === undefined);
  const earlier = useFog(visible.bounds, visible.zoom, scope, fogEpoch, fogUpdate, since, trackingView && filters.physical && since !== undefined);
  const fogFailed = physical.failed || (since !== undefined && earlier.failed);
  const footprintPending = trackingView && filters.physical && visible.zoom >= 10.5 && !fogFailed &&
    (!physical.loaded || (since !== undefined && !earlier.loaded));
  const { fog, edge } = useMemo(() => {
    if (!filters.physical) return emptyMap;
    if (since === undefined) return physical;
    if (!physical.loaded || !earlier.loaded) return emptyMap;
    try { return discoveriesInPeriod(physical.fog, earlier.fog); }
    catch { return emptyMap; }
  }, [since, physical, earlier, filters.physical]);
  const settled = placesView ?? { bounds: worldBounds, zoom: minZoom };
  const rewardZoom = Math.min(11, Math.floor(settled.zoom));
  const territorial = useTerritoryFog(fog, settled.zoom < 2 ? worldBounds : settled.bounds, rewardZoom, scope, fogEpoch,
    trackingView, display !== 'physical', historical, before, since);
  const frontierZoom = settled.zoom < 5 ? 1 : settled.zoom < 7.5 ? 5 : settled.zoom < 10 ? 8 : settled.zoom < 13 ? 11 : 13;
  const frontierCenter = frontierZoom < 5 ? undefined : placesView?.center;
  const loadFrontiers = useCallback(() => {
    if (display !== 'territories' || !trackingView || !filters.frontiers) return Promise.resolve(undefined);
    return atlasFrontiers({ longitude: wrapLongitude(frontierCenter?.[0] ?? 0), latitude: frontierCenter?.[1] ?? 0 },
      frontierZoom, territorial.awarded, lang);
  }, [display, trackingView, frontierCenter, frontierZoom, territorial.awarded, lang, filters.frontiers]);
  const frontiers = useAtlasQuery(`${scope}:${fogEpoch}:${frontierZoom}:${frontierCenter?.join(',') ?? 'world'}:${before}:${since}`, loadFrontiers);
  const viewport = useRef(viewState);
  const lastReadout = useRef(0);
  const lastFogViewport = useRef(0);
  const zoomTarget = useRef<{ zoom: number; expiresAt: number } | null>(null);
  const saveOnSettle = useRef(false);
  const cameraTouched = useRef(false);
  const followedFix = useRef<{ fix: Fix; bearing?: number }>(undefined);
  const lastSaved = useRef(restored ? saveableViewport(restored) : undefined);
  const [markerBook, setMarkerBook] = useState<MarkerSelection>();
  const markerSource = useRef<GeoJSONSourceRef>(null);
  const markerBounds = placesView?.bounds;
  const loadMarkers = useCallback(() => markerBounds ? listMarkers(scope, markerBounds) : Promise.resolve([]), [scope, markerBounds]);
  const markers = useAtlasQuery(`${scope}:${fogEpoch}`, loadMarkers, undefined,
    !historical && trackingView && display !== 'physical' && filters.personalPins);
  const viewPlace = useCallback(async () => {
    if (historical || !trackingView) return;
    if (selectedTerritory) {
      const selected = await territoryEntry(selectedTerritory);
      if (selected) return { name: selected[lang], selected: true, territory: selected };
    }
    if (!placesView || placesView.zoom < 2.2) return;
    const [longitude, latitude] = placesView.center;
    const position = { longitude: wrapLongitude(longitude), latitude };
    if (placesView.zoom < 4) {
      const match = await locateTerritories({ ...position, accuracy: 0, timestamp: Date.now() });
      const continent = continentName(match.continent ?? match.country?.detail.continent, lang);
      return continent ? { name: continent, selected: false } : undefined;
    }
    const id = await atlasTerritoryAt(position, placesView.zoom);
    const entry = id ? await territoryEntry(id) : null;
    return entry ? { name: entry[lang], selected: false, territory: entry } : undefined;
  }, [historical, trackingView, selectedTerritory, placesView, lang]);
  const mapTitle = useAtlasQuery(`${scope}:${fogEpoch}:${lang}:${selectedTerritory ?? 'center'}`, viewPlace).data;
  const savedPoints = useMemo<FeatureCollection<Point>>(() => ({
    type: 'FeatureCollection',
    features: (markers.data ?? []).map(({ id, latitude, longitude, category }) => ({
      type: 'Feature', properties: { id, color: markerColors[category], icon: category === 'favorite' ? 'atlas-favorite' : 'atlas-marker' },
      geometry: { type: 'Point', coordinates: [longitude, latitude] },
    })),
  }), [markers.data]);

  async function exportPostcard(chosen: AtlasShareMode) {
    const words = fieldTrips[lang];
    showPostcard(false);
    setSharing(true);
    try {
      const { center, zoom, bearing } = viewState;
      if (chosen === 'region' && mapTitle?.territory) {
        await shareTerritoryImage(mapTitle.territory.id, mapTitle.territory.lon, mapTitle.name);
      } else if (chosen === 'detail') {
        if (fogFailed) throw new Error('Unavailable map fog.');
        await shareAtlasImage(shareAtlasStyle({ fog }), { center, zoom, bearing, landscape: true }, words.shareMap);
      } else {
        const countries = postcardCountries(await passportLedger(scope), before, since);
        const territory = await loadRewardGeometry(countries.ids, worldBounds, 2);
        // El format vertical i la càmera fixa eviten incloure l'àrea que estava consultant l'usuari.
        await shareAtlasImage(shareAtlasStyle({ territory, legacyCountries: countries.legacy }),
          { center: [0, 0], zoom: Math.log2(1000 / 512) }, words.shareMap);
      }
    } catch {
      Alert.alert(words.shareError);
    } finally {
      setSharing(false);
    }
  }

  function openMarkers(initial?: Coordinate | SavedMarker) {
    const [longitude, latitude] = viewport.current.center;
    setMarkerBook({ center: { latitude, longitude: wrapLongitude(longitude) }, initial });
  }

  const loading = appActive && !local && !archive && readyKey !== mapKey;
  useEffect(() => {
    if (!loading) return;
    const deadline = setTimeout(() => setFailed(true), 18_000);
    return () => clearTimeout(deadline);
  }, [loading, mapKey, setFailed]);

  const initialPosition = useRef<'cached' | 'live'>(undefined);
  const flyToFix = useCallback((position: Coordinate, zoom?: number, automatic = false) => {
    if (!camera.current) return;
    if (!automatic) {
      cameraTouched.current = true;
      saveOnSettle.current = true;
    }
    const center = atlasCameraCenter(position, viewport.current.center[0]);
    if (!center) return;
    const next = { center, zoom: zoomStep(zoom ?? Math.max(viewport.current.zoom, 15.75), 0) };
    if (reduced) camera.current.jumpTo(next);
    else camera.current.flyTo({ ...next, duration: 620 });
  }, [reduced]);

  const fitTerritory = useCallback((bounds: [number, number, number, number]) => {
    const side = Math.min(60, (mapSize?.width ?? 375) * 0.18);
    const vertical = Math.min(144, (mapSize?.height ?? 650) * 0.22);
    cameraTouched.current = true;
    saveOnSettle.current = true;
    camera.current?.fitBounds(bounds, { padding: { top: vertical, right: side, bottom: vertical, left: side },
      duration: reduced ? 0 : 520, easing: 'ease' });
  }, [mapSize?.height, mapSize?.width, reduced]);

  const outlineId = place?.territory;
  const loadOutline = useCallback(async () => outlineId ? await territoryOutline(outlineId) ?? null : null, [outlineId]);
  const { data: outline, failed: outlineFailed } = useAtlasQuery(outlineId ?? '', loadOutline, undefined, focused && !!outlineId);
  const linkedOutline = useMemo<Feature<PolygonGeometry> | undefined>(() => selectedTerritory === outlineId && outline?.length ? ({
    type: 'Feature', geometry: { type: 'MultiPolygon', coordinates: outline }, properties: {},
  }) : undefined, [outline, outlineId, selectedTerritory]);

  useEffect(() => {
    if (!place || !focused || readyKey !== mapKey || shownPlace.current === place.key) return;
    if (place.territory && outline === undefined && !outlineFailed) return;
    let active = true;
    const frame = requestAnimationFrame(() => {
      shownPlace.current = place.key;
      setSelectedTerritory(place.territory);
      tap.current++;
      setCameraMode('free');
      const bounds = outlineBounds(outline ?? undefined, place.longitude);
      if (bounds) fitTerritory(bounds);
      else flyToFix(place, place.zoom);
      if (place.markerId) void getMarker(scope, place.markerId).then((marker) => {
        if (active && marker) setMarkerBook({ center: marker, initial: marker });
      }).catch(() => undefined);
    });
    return () => { active = false; cancelAnimationFrame(frame); };
  }, [place, focused, readyKey, mapKey, outline, outlineFailed, fitTerritory, flyToFix, scope]);
  useEffect(() => {
    if (cameraTouched.current || historical || restored || place || !trackingView ||
      readyKey !== mapKey || initialPosition.current === 'live' || !visual.position) return;
    const { fix, source } = visual.position;
    if (source === initialPosition.current || Date.now() - fix.timestamp > recentMapPositionMs) return;
    // Podem afinar la primera posició de memòria una sola vegada. Un gest sempre pren prioritat.
    const precision = fix.accuracy ?? Infinity;
    if (precision > 50 && visual.searching && source === 'live' && visual.access !== 'approximate') return;
    initialPosition.current = source;
    if (initialPosition.current === 'live' && viewport.current.zoom >= 13 &&
      distanceMeters({ longitude: viewport.current.center[0], latitude: viewport.current.center[1] }, fix) < 12) return;
    flyToFix(fix, locationZoom(fix.accuracy, viewport.current.zoom, visual.access === 'approximate', source === 'cached'), true);
  }, [visual, flyToFix, historical, mapKey, place, readyKey, restored, trackingView]);

  useEffect(() => {
    if (!trackingView || readyKey !== mapKey || cameraMode === 'free' || !currentPosition ||
      !canFollowPosition(currentPosition, stalePosition, visual.access === 'approximate')) {
      followedFix.current = undefined;
      return;
    }
    const last = followedFix.current;
    const heading = cameraMode === 'course' ? bearing : undefined;
    if (last && distanceMeters(last.fix, currentPosition) < Math.max(4, (currentPosition.accuracy ?? 0) * 0.4) &&
      (heading === undefined || last.bearing !== undefined && Math.abs(degreesFromNorth(heading - last.bearing)) < 8)) return;
    followedFix.current = { fix: currentPosition, bearing: heading };
    const center = atlasCameraCenter(currentPosition, viewport.current.center[0]);
    if (!center) return;
    const options = { center, ...(heading === undefined ? {} : { bearing: heading }) };
    if (reduced) camera.current?.jumpTo(options);
    else camera.current?.easeTo({ ...options, duration: 420 });
  }, [trackingView, cameraMode, currentPosition, bearing, stalePosition, visual.access, readyKey, mapKey, reduced]);

  async function recenter() {
    if (locatingRef.current) return;
    setLocationError(null);
    if (simCenter) {
      if (currentPosition) flyToFix(currentPosition);
      else camera.current?.flyTo({ center: simCenter, zoom: 15.75, duration: 710 });
      return;
    }
    cameraTouched.current = true;
    const request = ++tap.current;
    locatingRef.current = true;
    setLocating(true);
    try {
      const result = await locateForMap();
      if (request !== tap.current || !navigation.isFocused()) return;
      if ('issue' in result) return;
      if (validMapPosition(result.fix)) {
        const remembered = result.source === 'cached' || Date.now() - result.fix.timestamp >= positionMaxAge;
        flyToFix(result.fix, locationZoom(result.fix.accuracy, viewport.current.zoom, visual.access === 'approximate', remembered));
      } else setLocationError('noPosition');
    } catch {
      if (request === tap.current && navigation.isFocused()) setLocationError('noPosition');
    } finally {
      locatingRef.current = false;
      setLocating(false);
    }
  }

  const updateVisibleArea = useCallback((view: Pick<ViewState, 'bounds' | 'center' | 'zoom'>, settled: boolean) => {
    const bounds = discoveryBounds(view);
    setVisible({ bounds, zoom: view.zoom });
    if (settled) {
      const [west, south, east, north] = view.bounds;
      selectedBounds.current = { west, south, east, north };
      setSettledCenter((old) => old?.[0] === view.center[0] && old[1] === view.center[1] ? old : view.center);
      const next = { bounds, center: view.center, zoom: view.zoom };
      setPlacesView((previous) => previous && canReuseAtlasArea(previous, next) ? previous : next);
    }
  }, []);

  // Quan la vista nativa es recrea, la càmera pot no estar disponible. Els gestos continuen rebent els límits natius.
  useEffect(() => {
    if (!mapSize || !trackingView || readyKey !== mapKey) return;
    const lastUpdate = lastFogViewport.current;
    const frame = requestAnimationFrame(() => {
      if (lastFogViewport.current !== lastUpdate) return;
      const current = viewport.current;
      updateVisibleArea({ ...current, bounds: flatMapBounds(current, mapSize) }, true);
    });
    return () => cancelAnimationFrame(frame);
  }, [mapSize, mapKey, readyKey, trackingView, updateVisibleArea]);

  const updateViewport = (view: ViewStateChangeEvent, settled: boolean) => {
    if (view.userInteraction) {
      if (cameraMode !== 'free' || selectedTerritory !== undefined || !cameraTouched.current || locatingRef.current) tap.current++;
      cameraTouched.current = true;
      setCameraMode('free');
      setSelectedTerritory(undefined);
    }
    const bearing = degreesFromNorth(view.bearing);
    viewport.current = { center: view.center, bearing, zoom: view.zoom };
    const now = Date.now();
    if (settled || now - lastReadout.current > 65) {
      lastReadout.current = now;
      setViewState(viewport.current);
    }
    if (settled || now - lastFogViewport.current >= 290) {
      lastFogViewport.current = now;
      updateVisibleArea(view, settled);
    }
    // Les pulsacions consecutives comparteixen la destinació mentre dura l'animació.
    const target = zoomTarget.current;
    if (target && (view.userInteraction || target.expiresAt <= now || Math.abs(target.zoom - view.zoom) < 0.04)) zoomTarget.current = null;
    if (settled && (view.userInteraction || saveOnSettle.current)) {
      saveOnSettle.current = zoomTarget.current !== null;
      if (historical || scope !== 'real' || !navigation.isFocused()) return;
      const previous = saveableViewport(viewport.current);
      if (previous === lastSaved.current) return;
      lastSaved.current = previous;
      void savePreference(atlasViewportPreference, previous).catch(() => {
        if (lastSaved.current === previous) lastSaved.current = undefined;
      });
    }
  };

  function changeZoom(step: number) {
    if (!camera.current) return;
    tap.current++;
    cameraTouched.current = true;
    const now = Date.now();
    const pending = zoomTarget.current;
    const zoom = zoomStep(pending && pending.expiresAt > now ? pending.zoom : viewport.current.zoom, step);
    zoomTarget.current = { zoom, expiresAt: now + 510 };
    saveOnSettle.current = true;
    camera.current.zoomTo(zoom, { duration: reduced ? 0 : 270, easing: 'ease' });
  }

  function returnNorth() {
    tap.current++;
    cameraTouched.current = true;
    setCameraMode((current) => current === 'course' ? 'follow' : current);
    saveOnSettle.current = true;
    camera.current?.setStop({ bearing: 0, duration: reduced ? 0 : 320, easing: 'ease' });
  }

  const approximate = !simulated && visual.access === 'approximate';
  const positionState = positionAppearance(currentPosition, stalePosition, approximate);
  const visualNotice = historical || simulated || !focused ? null
    : visual.access === 'gpsDisabled' ? t.gpsDisabled
      : visual.access === 'foregroundDenied' ? t.foregroundDenied
        : visual.access === 'permissionRequired' ? gpsCopy.permissionRequired
          : visual.access === 'approximate' ? t.gpsApproximate
            : !currentPosition && visual.issue?.issue === 'noPosition' ? t.noPosition
              : visual.access === 'requesting' ? gpsCopy.requesting
                : !currentPosition && visual.searching ? gpsCopy.searching
                  : stalePosition ? gpsCopy.lastKnown : null;
  function inspectTerritory(point: Coordinate, zoom: number, fromGps = false, accuracy = 0) {
    const request = ++tap.current;
    void atlasTerritoryAt(point, zoom, accuracy).then((id) => {
      if (request !== tap.current || !navigation.isFocused()) return;
      if (id) {
        showTerritory({ id, fromGps });
        if (!fromGps) setSelectedTerritory(id);
      } else if (fromGps) setLocationError('noPosition');
    }).catch(() => undefined);
  }
  const anchor = basic ? offlineFogAnchor : onlineFogAnchor;
  const localMapFailed = localMapError === mapKey;
  const mapStatus = localMapFailed ? t.localMapUnavailable : archive ? `${offlineWords[lang].localDetail} · ${archive.name}` :
    localAtlasOnly ? t.localAtlasStatus : offline || pretendOffline ? t.offlineMap : failed ? t.mapUnavailable : loading ? t.loadingMap : null;
  const compactLandscape = compact && mapSize && mapSize.width > mapSize.height;
  const statusNotice = mapStatus && !fullscreen && (
    <View style={styles.notice}>
      {loading && <ActivityIndicator size="small" color={palette.rust} />}
      <Text accessibilityLiveRegion="polite" style={styles.noticeText}>{mapStatus}</Text>
      {local && !localMapFailed && !archive && !compact && <Text style={styles.noticeText}>{localAtlasOnly ? copy.localDetail : t.offlineDetail}</Text>}
      {(mode === 'fallback' || localMapFailed) && (
        <Pressable accessibilityRole="button" onPress={() => {
          setFailed(false);
          setAttempt((value) => value + 1);
        }} style={styles.noticeAction}>
          <Text style={styles.noticeLink}>{t.retryMap}</Text>
        </Pressable>
      )}
    </View>
  );
  const left = Math.max(safe.left, space.md);
  const right = Math.max(safe.right, space.md);
  const top = safe.top + space.xs;
  const bottom = fullscreen ? Math.max(safe.bottom, space.md) : historical ? safe.bottom + space.sm : space.sm;
  const controls = (
    <AtlasControls t={t} bearing={viewState.bearing} zoom={viewState.zoom} locating={locating}
      compact={compact || fullscreen} fullscreen={fullscreen}
      onNorth={returnNorth}
      onZoom={changeZoom} onLocate={historical ? undefined : () => { void recenter(); }} onFullscreen={onFullscreen} />
  );
  const traveling = ['vehicle', 'rail', 'airborne'].includes(gps?.motion.activity ?? '');
  const notice = useMapNotices(trackingView && !historical && scope === 'real', fogEpoch);
  const recent = territorial.event?.awards;
  const awardIds = useMemo(() => recent?.map(({ territory }) => territory), [recent]);
  useMapPresentation(presentation, trackingView && readyKey === mapKey && scope === 'real' && !historical,
    fogEpoch, positionState === 'live', physical.reveal?.revision, awardIds);
  const latestAward = traveling ? undefined : recent?.find(({ kind }) => kind === 'country') ??
    recent?.find(({ kind }) => kind === 'zone') ?? recent?.[0];
  const awardCount = territorial.event?.awards.length ?? 0;
  const awardNotice = latestAward && (awardCount === 1
    ? (lang === 'es' ? latestAward.name_es : latestAward.name_en) : `${awardCount} · ${copy.territories}`);

  // Desmuntem la vista nativa quan l'app no és visible. El GPS i SQLite continuen independentment.
  if (!appActive) return <View style={styles.mapFrame} />;
  return (
    <View style={styles.mapFrame} onLayout={({ nativeEvent: { layout: { width, height } } }) => {
      if (width > 0 && height > 0) {
        setMapSize((size) => size?.width === width && size.height === height ? size : { width, height });
      }
    }}>
      <Map
        key={mapKey}
        accessibilityLabel={t.explorationMap}
        style={StyleSheet.absoluteFill}
        androidView="texture"
        preferredFramesPerSecond={trip?.profile === 'battery' ? 30 : undefined}
        mapStyle={atlasStyle}
        dragPan
        touchZoom
        doubleTapZoom
        touchPitch={false}
        touchRotate
        attribution={false}
        logo={false}
        compass={false}
        onDidFinishLoadingMap={() => { setReadyKey(mapKey); setLocalMapError(undefined); setDisplayedArchive(archiveUri); }}
        onDidFailLoadingMap={() => {
          if (scope === 'real') void recordBeta({ mapError: 1 });
          if (archive) setBadArchives((old) => old.has(archive.uri) ? old : new Set([...old, archive.uri]));
          else if (local) setLocalMapError(mapKey);
          else setFailed(true);
        }}
        onRegionWillChange={({ nativeEvent }) => {
          if (!nativeEvent.userInteraction) return;
          tap.current++;
          cameraTouched.current = true;
          setCameraMode('free');
        }}
        onRegionIsChanging={({ nativeEvent }) => updateViewport(nativeEvent, false)}
        onRegionDidChange={({ nativeEvent }) => updateViewport(nativeEvent, true)}
        onPress={historical || fullscreen || display === 'physical' ? undefined : ({ nativeEvent: { lngLat: [longitude, latitude] } }) =>
          inspectTerritory({ longitude: wrapLongitude(longitude), latitude }, viewport.current.zoom)}
        onLongPress={historical ? undefined : ({ nativeEvent: { lngLat: [longitude, latitude] } }) =>
          openMarkers({ longitude: wrapLongitude(longitude), latitude })}
      >
        <Camera ref={camera} initialViewState={viewState} minZoom={minZoom} maxZoom={maxZoom} />
        <Images images={mapImages} />
        <FogLayers fog={territorial.fog} tint={territorial.tint} reward={territorial.area} edge={edge}
          reveal={historical || !filters.physical ? undefined : physical.reveal} anchor={anchor} animations={trackingView && effects && !traveling}
          celebration={traveling ? undefined : territorial.celebration} national={latestAward?.kind === 'country'} />
        {filters.physical && <ExplorationOverview bounds={settled.bounds} zoom={viewState.zoom} scope={scope} epoch={fogEpoch}
          revision={fogUpdate.revision} before={before} since={since} active={trackingView} fallback={visible.zoom >= 10.5 && !physical.loaded} />}
        {readyKey === mapKey && <AtlasReferenceLayers basic={basic} vectorLabels={!basic && !archive} lang={lang} frontiers={filters.frontiers} capitals={filters.capitals} />}
        <WorldLabels band={worldLabelBand(viewState.zoom)} lang={lang} />
        {display === 'territories' && filters.frontiers && !!frontiers.data?.features.length && <GeoJSONSource id="atlas-frontiers" data={frontiers.data}
          onPress={historical || fullscreen ? undefined : (event) => {
            event.stopPropagation();
            const top = event.nativeEvent.features.find(({ properties }) => properties?.kind !== 'country') ?? event.nativeEvent.features[0];
            if (typeof top?.properties?.id === 'string') {
              tap.current++; showTerritory({ id: top.properties.id }); setSelectedTerritory(top.properties.id);
            }
          }}>
          <Layer id="atlas-frontier-hit" type="fill" paint={{
            'fill-color': atlas.gold, 'fill-opacity': ['case', ['get', 'rewarded'], 0.1, 0],
          }} />
          <Layer id="atlas-official-frontiers" type="line" filter={['!', ['in', ['get', 'kind'], ['literal', ['zone', 'country']]]]}
            paint={{ 'line-color': atlas.ink, 'line-width': 1, 'line-opacity': 0.72 }} />
          <Layer id="atlas-zone-frontiers" type="line" filter={['==', ['get', 'kind'], 'zone']}
            paint={{ 'line-color': atlas.frontier, 'line-width': 1.65, 'line-dasharray': [2.8, 1.8] }} />
          {!basic && !archive && <Layer id="atlas-frontier-labels" type="symbol" minzoom={5} maxzoom={11}
            filter={['!=', ['get', 'kind'], 'country']} layout={{
              'text-field': ['get', 'name'], 'text-font': atlasTitleFont,
              'text-size': 11, 'text-letter-spacing': 0.08, 'text-max-width': 10,
            }} paint={{ 'text-color': atlas.ink, 'text-halo-color': atlas.light, 'text-halo-width': 0.9 }} />}
        </GeoJSONSource>}
        {!historical && focused && placesView && display !== 'physical' &&
          (filters.capitals || filters.confirmedPlaces || filters.pendingPlaces) && <LandmarkLayer view={placesView}
          filters={filters}
          onCluster={(center, expansion) => {
            const request = ++tap.current;
            void expansion.then((zoom) => {
              if (request !== tap.current || !navigation.isFocused()) return;
              setCameraMode('free');
              flyToFix({ longitude: center[0], latitude: center[1] }, zoom);
            }).catch(() => undefined);
          }} />}
        {display !== 'physical' && filters.personalPins && savedPoints.features.length > 0 && (
          <GeoJSONSource ref={markerSource} id="atlas-markers" data={savedPoints} cluster clusterRadius={32} clusterMaxZoom={17} onPress={(event) => {
            event.stopPropagation();
            const point = event.nativeEvent.features[0];
            const cluster = point?.properties?.cluster_id;
            if (typeof cluster === 'number' && point.geometry.type === 'Point') {
              const [longitude, latitude] = point.geometry.coordinates;
              const request = ++tap.current;
              void markerSource.current?.getClusterExpansionZoom(cluster).then((zoom) => {
                if (request !== tap.current || !navigation.isFocused()) return;
                setCameraMode('free');
                flyToFix({ longitude, latitude }, Math.min(maxZoom, zoom));
              }).catch(() => undefined);
            } else {
              const id = Number(point?.properties?.id);
              const selected = markers.data?.find((item) => item.id === id);
              if (selected) openMarkers(selected);
            }
          }}>
            <Layer id="atlas-marker-groups" type="circle" filter={['has', 'point_count']} paint={{
              'circle-color': atlas.ink, 'circle-radius': ['step', ['get', 'point_count'], 9, 10, 12, 100, 15],
              'circle-stroke-color': atlas.gold, 'circle-stroke-width': 1.5,
            }} />
            {!basic && !archive && <Layer id="atlas-marker-counts" type="symbol" filter={['has', 'point_count']} layout={{
              'text-field': ['to-string', ['get', 'point_count_abbreviated']], 'text-font': atlasTitleFont, 'text-size': 10,
              'text-allow-overlap': true,
            }} paint={{ 'text-color': atlas.light }} />}
            <Layer id="atlas-marker-seals" type="circle" filter={['!', ['has', 'point_count']]} paint={{ 'circle-color': ['get', 'color'], 'circle-radius': 5,
              'circle-stroke-color': atlas.light, 'circle-stroke-width': 1.5 }} />
            <Layer id="atlas-marker-pins" type="symbol" filter={['!', ['has', 'point_count']]} layout={{ 'icon-image': ['get', 'icon'], 'icon-size': 0.28,
              'icon-allow-overlap': true, 'icon-ignore-placement': true }} />
          </GeoJSONSource>
        )}
        {linkedOutline && <GeoJSONSource id="atlas-linked-territory" data={linkedOutline}>
          <Layer type="line" id="atlas-linked-territory-outline" paint={{ 'line-color': atlas.ink,
            'line-width': 2.2, 'line-opacity': 0.9, 'line-dasharray': [3, 1.5] }} />
        </GeoJSONSource>}
        {linkedPlace && <GeoJSONSource id="atlas-linked-place" data={linkedPlace}>
          <Layer type="circle" id="atlas-linked-place-ring" paint={{
            'circle-color': atlas.paper, 'circle-opacity': 0.21, 'circle-radius': 14,
            'circle-stroke-color': atlas.ink, 'circle-stroke-width': 2,
          }} />
        </GeoJSONSource>}
        <AtlasPositionLayer fix={currentPosition} stale={stalePosition} approximate={approximate} bearing={bearing} />
      </Map>
      <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
        {!fullscreen && <View pointerEvents="none" style={[styles.statusInset, { height: safe.top }]} />}
        <View pointerEvents="box-none" style={[styles.top, styles.anchored, { top, left, right }]}>
          {!fullscreen && <View onLayout={({ nativeEvent }) => setHeaderHeight(nativeEvent.layout.height)}>
            {header ?? <FieldHeader map back={recordBack} backLabel={t.backToRecord} title={mapTitle?.name ?? words.world} detail={
              `${mapTitle?.selected ? words.selected : words.viewing} · ${stalePosition ? gpsCopy.lastKnown :
                positionState === 'approximate' ? t.gpsApproximate : currentPosition ? cameraMode === 'free' ? copy.gpsAvailable : copy[cameraMode] : words.unknownLocation}`
            } />}
          </View>}
          {!fullscreen && <View pointerEvents="box-none" style={[styles.viewTools, compact && styles.compactTools, compactLandscape && styles.wideTools]}>
            <AtlasOptions mode={display} setMode={(value) => updateDisplay(value, value === 'physical' ? { ...filters, physical: true } : filters)}
            filters={filters} setFilter={(key, value) => updateDisplay(display, { ...filters, [key]: value })}
            camera={cameraMode} setCamera={historical ? undefined : (value) => {
              if (value === 'free') tap.current++;
              cameraTouched.current = true;
              setCameraMode(value);
              if (value !== 'free' && (!currentPosition || stalePosition)) void recenter();
              else if (value !== 'free' && currentPosition && viewport.current.zoom < 10) {
                flyToFix(currentPosition, locationZoom(currentPosition.accuracy, viewport.current.zoom, approximate));
              }
            }} effects={effects} setEffects={(value) => {
              setEffects(value);
              if (scope === 'real') void savePreference(mapEffectsPreference, String(value)).catch(() => undefined);
            }} currentTerritory={currentPosition && !stalePosition && currentPosition.accuracy != null
              ? () => inspectTerritory(currentPosition, 13, true, currentPosition.accuracy!) : undefined}
            markers={!historical ? () => openMarkers() : undefined} fullscreen={onFullscreen} request={optionsRequest}
            offlineMaps={scope === 'real' && !historical ? () => {
              const bounds = selectedBounds.current;
              router.push({ pathname: '/settings', params: { section: 'offlineMaps',
                area: validOfflineBounds(bounds) ? JSON.stringify(bounds) : undefined } });
            } : undefined}
            debug={simulated ? (close) => {
              // La vista de prova no està disponible al paquet de producció.
              // eslint-disable-next-line @typescript-eslint/no-require-imports
              const { AtlasSimulationOptions } = require('../development/AtlasSimulationOptions') as typeof import('../development/AtlasSimulationOptions');
              return <AtlasSimulationOptions offline={debugOffline} setOffline={setDebugOffline} blocks={debugBlocks} setBlocks={setDebugBlocks}
                show={(center, zoom) => {
                  close(); setCameraMode('free');
                  camera.current?.setStop({ center, zoom, duration: reduced ? 0 : 500, easing: 'ease' });
                }} />;
            } : undefined} />
            {!historical && <IconButton icon="search" label={copy.findPlace} onPress={() => router.push('/discover')} floating />}
            {compact && controls}
            {compactLandscape && statusNotice}
          </View>}
          {!fullscreen && awardNotice && notice.territory && <View pointerEvents="none" style={styles.notice}>
            <Text accessibilityLiveRegion="polite" style={styles.noticeText}>
              {latestAward?.kind === 'country' ? words.unlocked : latestAward?.kind === 'zone' ? words.zoneWon : words.regionWon} · {awardNotice}
            </Text>
          </View>}
          {!fullscreen && !traveling && notice.place && <LandmarkNotice place={notice.place} onPress={() => {
            const place = notice.place;
            if (!place) return;
            const country = (JSON.parse(place.territories) as string[]).find((id) => id.startsWith('country:'))?.split(':')[1];
            router.push({ pathname: '/places', params: { placeId: place.place, country } });
          }} />}
          {simCenter && !fullscreen && <View style={styles.notice}><Text style={styles.noticeText}>{t.simulationTag}</Text></View>}
          {!compactLandscape && statusNotice}
          {!fullscreen && !mapStatus && footprintPending && <FootprintLoadingNotice label={copy.loadingFootprints} />}
          {!fullscreen && (locationError || visualNotice || fogFailed || territorial.failed) && (
            <View style={styles.notice}>
              <Text accessibilityLiveRegion="polite" style={styles.noticeText}>{locationError ? t[locationError] : visualNotice ?? t.databaseError}</Text>
              {(visual.access === 'foregroundDenied' || visual.access === 'gpsDisabled' || visual.access === 'approximate') && (
                <Pressable accessibilityRole="button" onPress={() => openLocationSettings(visual.access === 'gpsDisabled')} style={styles.noticeAction}>
                  <Text style={styles.noticeLink}>{t.systemSettings}</Text>
                </Pressable>
              )}
              {visual.access === 'permissionRequired' || locationError === 'noPosition' ||
                visual.issue?.issue === 'noPosition' || (stalePosition && !visual.searching) ? (
                <Pressable accessibilityRole="button" onPress={() => { void recenter(); }} style={styles.noticeAction}>
                  <Text style={styles.noticeLink}>{visual.access === 'permissionRequired' ? gpsCopy.allowLocation : t.retry}</Text>
                </Pressable>
              ) : null}
              {locationError && <Pressable accessibilityRole="button" onPress={() => setLocationError(null)} style={styles.noticeAction}>
                <Text style={styles.noticeLink}>{t.dismiss}</Text>
              </Pressable>}
              {!locationError && !visualNotice && <Pressable accessibilityRole="button" onPress={() => {
                if (physical.failed) physical.refresh();
                if (since !== undefined && earlier.failed) earlier.refresh();
                if (territorial.failed) territorial.refresh();
              }} style={styles.noticeAction}><Text style={styles.noticeLink}>{t.retry}</Text></Pressable>}
            </View>
          )}
        </View>
        {!compact && !fullscreen && (
          <View pointerEvents="box-none" style={[styles.anchored, { top: top + headerHeight + space.lg, right }]}>
            {controls}
          </View>
        )}
        <View pointerEvents="box-none" style={[styles.bottom, styles.anchored, { bottom, left, right }]}>
          {fullscreen && <View style={styles.exit}>{controls}</View>}
          <View pointerEvents="box-none" style={styles.mapFoot}>
            <AtlasScale latitude={viewState.center[1]} zoom={viewState.zoom} lang={lang} label={t.geographicScale} units={units} compact={compact} />
            <View style={styles.creditGroup}><AtlasAttribution /></View>
          </View>
          {!fullscreen && footer(currentPosition, () => showPostcard(true), sharing)}
        </View>
      </View>
      {postcard && <ShareAtlasDialog close={() => showPostcard(false)} region={mapTitle?.territory && mapTitle.name}
        share={(chosen) => { void exportPostcard(chosen); }} />}
      {markerBook && <MarkerBook selection={markerBook} onChange={markers.refresh} close={() => setMarkerBook(undefined)} show={(position) => {
          setMarkerBook(undefined);
          tap.current++;
          setCameraMode('free');
          flyToFix(position);
        }} />}
      {territory && !historical && <TerritorySheet key={territory.id} {...territory} close={() => showTerritory(undefined)}
        fit={(bounds) => {
          tap.current++;
          setCameraMode('free');
          fitTerritory(bounds);
        }} />}
    </View>
  );
}

function FootprintLoadingNotice({ label }: { label: string }) {
  const [visible, show] = useState(false);
  useEffect(() => {
    // Deixem que les lectures curtes acabin sense anunciar un estat transitori.
    const timer = setTimeout(() => show(true), 650);
    return () => clearTimeout(timer);
  }, []);
  return visible ? <View pointerEvents="none" style={styles.notice}>
    <Text accessibilityLiveRegion="polite" style={styles.noticeText}>{label}</Text>
  </View> : null;
}

function LandmarkNotice({ place, onPress }: {
  place: NonNullable<ReturnType<typeof useMapNotices>['place']>; onPress: () => void;
}) {
  const { lang } = useAtlasSession();
  return <Pressable accessibilityRole="button" style={[styles.notice, styles.newPlace]} onPress={onPress}>
    <Text accessibilityLiveRegion="polite" style={styles.noticeText}>{experience[lang].landmarkVisited} · {lang === 'es' ? place.name_es : place.name_en}</Text>
  </Pressable>;
}

const styles = StyleSheet.create({
  mapFrame: { flex: 1, backgroundColor: atlas.fog },
  loading: { alignItems: 'center', justifyContent: 'center', gap: space.md, backgroundColor: palette.coal },
  statusInset: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: palette.coal },
  // Fixem les dues zones per conservar els controls inferiors també en pantalles baixes.
  anchored: { position: 'absolute' },
  top: { gap: space.sm },
  viewTools: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  compactTools: { flexWrap: 'wrap', gap: space.xs },
  wideTools: { flexWrap: 'wrap' },
  bottom: { gap: space.xs },
  exit: { alignSelf: 'flex-end' },
  mapFoot: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: space.xs },
  creditGroup: { flexShrink: 1 },
  notice: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', alignSelf: 'flex-start', maxWidth: '79%', columnGap: space.sm,
    backgroundColor: palette.panel, borderColor: palette.border, borderWidth: 1, paddingHorizontal: space.md,
    paddingVertical: space.xs, borderRadius: radius.field, boxShadow: shadow.float },
  noticeText: { ...typography.small, color: palette.ink, flexShrink: 1 },
  noticeAction: { minHeight: dimensions.touch, justifyContent: 'center', paddingHorizontal: space.xs },
  noticeLink: { color: palette.rust, fontWeight: '700', fontSize: 12 },
  newPlace: { minHeight: dimensions.touch, borderLeftWidth: 3, borderLeftColor: palette.gold },
});
