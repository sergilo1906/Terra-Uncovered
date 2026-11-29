// Orquestra la càmera, el GPS visible, la boira i els marcadors del mapa principal.
import { Camera, type CameraRef, GeoJSONSource, Images, Layer, Map, StaticMapImageManager, type ViewStateChangeEvent } from '@maplibre/maplibre-react-native';
import { useFocusEffect, useNavigation } from 'expo-router';
import type { Feature, FeatureCollection, Point } from 'geojson';
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { dimensions, palette, radius, shadow, space, typography } from '../components/theme';
import { openLocationSettings } from '../components/ui';
import { listMarkers } from '../database/atlasRepository';
import { listPassport } from '../database/passport';
import { getPreference, savePreference } from '../database/preferences';
import type { StringKey } from '../i18n/strings';
import { fieldTrips } from '../i18n/passport';
import { landmarkIcons } from '../landmarks/icons';
import { locateForMap } from '../location/tracking';
import { useExploration } from '../services/ExplorationProvider';
import { useAtlasQuery } from '../services/useAtlasQuery';
import { shareExport } from '../services/shareExports';
import type { Bounds, Coordinate, Fix, SavedMarker } from '../types/exploration';
import { MERCATOR_LIMIT, wrapLongitude } from '../utils/geo';
import { AtlasAttribution, AtlasControls, AtlasScale } from './AtlasHud';
import { atlas, atlasImages } from './atlasPalette';
import { makeAtlasStyle, makeLocalAtlasStyle, offlineFogAnchor, onlineFogAnchor } from './atlasStyle';
import { worldBounds } from './fog';
import { shareAtlasStyle } from './exportStyle';
import { configureMapCache } from './mapCache';
import { FogLayers } from './FogLayers';
import { LandmarkLayer } from './LandmarkLayer';
import { MarkerBook, markerColors, type MarkerSelection } from './MarkerBook';
import { useAtlasMode } from './useAtlasMode';
import { useFog } from './useFog';
import { useReducedMotion } from '../components/useReducedMotion';
import { type AtlasViewport, atlasViewportPreference, degreesFromNorth, discoveryBounds, maxZoom, minZoom, restoreViewport, saveableViewport, zoomStep } from './viewport';

interface MapProps {
  header: ReactNode;
  footer: (position: Fix | null, share: () => void, sharing: boolean) => ReactNode;
  compact: boolean;
  fullscreen: boolean;
  onFullscreen: () => void;
  historical?: boolean;
  before?: number;
  place?: Coordinate & { key: string };
}

const explorationImages = { ...atlasImages, ...landmarkIcons };

export function ExplorationMap(props: MapProps) {
  const { scope, fogEpoch, t } = useExploration();
  const load = useCallback(() => scope === 'real' ? getPreference(atlasViewportPreference) : Promise.resolve(null), [scope]);
  const saved = useAtlasQuery(`${scope}:${fogEpoch}`, load);
  if (saved.data === undefined && !saved.failed) return <View style={[styles.mapFrame, styles.loading]}>
    <ActivityIndicator accessibilityLabel={t.loadingMap} color={palette.gold} />
    <Text style={typography.bodyLight}>{t.loadingMap}</Text>
  </View>;
  return <AtlasMap {...props} restored={restoreViewport(saved.data)} />;
}

function AtlasMap({ header, footer, compact, fullscreen, onFullscreen, restored, historical, before, place }: MapProps & { restored?: AtlasViewport }) {
  const { fix, trip, fogUpdate, fogEpoch, scope, lang, t, scenario, appActive, localAtlasOnly } = useExploration();
  const navigation = useNavigation();
  const reduced = useReducedMotion();
  const simCenter = __DEV__ && scope === 'simulation'
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- La ruta fictícia només es carrega en desenvolupament.
    ? (require('../development/simulationRoute') as typeof import('../development/simulationRoute')).simulationCenter(scenario)
    : undefined;
  const safe = useSafeAreaInsets();
  useEffect(() => { void configureMapCache().catch(() => undefined); }, []);
  const { offline, failed, local, setFailed } = useAtlasMode(localAtlasOnly);
  const [attempt, setAttempt] = useState(0);
  const [readyKey, setReadyKey] = useState<string>();
  const mode = localAtlasOnly ? 'private' : offline ? 'offline' : failed ? 'fallback' : 'live';
  const mapKey = `${mode}:${attempt}:${lang}`;
  const onlineAtlas = useMemo(() => makeAtlasStyle(lang), [lang]);
  const localAtlas = useMemo(() => makeLocalAtlasStyle(), []);
  const camera = useRef<CameraRef>(null);
  const lastCenteredTrip = useRef(restored && trip ? `${trip.id}:${trip.startedAt}` : undefined);
  const [locationError, setLocationError] = useState<StringKey | null>(null);
  const [location, setLocation] = useState<Fix | null>(null);
  const locatingRef = useRef(false);
  const [locating, setLocating] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [focused, setFocused] = useState(false);
  useFocusEffect(useCallback(() => {
    setFocused(true);
    return () => setFocused(false);
  }, []));
  const currentPosition = historical ? null : fix && (!location || fix.timestamp >= location.timestamp) ? fix : location;

  const [viewState, setViewState] = useState<AtlasViewport>(() => restored ?? ({
    center: (fix ? [fix.longitude, Math.max(-MERCATOR_LIMIT, Math.min(MERCATOR_LIMIT, fix.latitude))] : simCenter ?? [0, 16]) as [number, number],
    zoom: simCenter ? 15.75 : fix ? 15 : minZoom,
    bearing: 0,
  }));
  const [visible, setVisible] = useState<{ bounds: Bounds; zoom: number }>({ bounds: worldBounds, zoom: minZoom });
  const [placesView, setPlacesView] = useState<{ bounds: Bounds; center: [number, number]; zoom: number }>();
  const shownPlace = useRef<string>(undefined);
  // Moure la càmera tria quina boira llegim. El progrés només canvia quan SQLite confirma petjades GPS.
  const { fog, edge, reveal, failed: fogFailed } = useFog(visible.bounds, visible.zoom, scope, fogEpoch, fogUpdate, before, appActive && focused);
  const viewport = useRef(viewState);
  const lastReadout = useRef(0);
  const lastFogViewport = useRef(0);
  const zoomTarget = useRef<{ zoom: number; expiresAt: number } | null>(null);
  const saveOnSettle = useRef(false);
  const lastSaved = useRef(restored ? saveableViewport(restored) : undefined);
  const [markerBook, setMarkerBook] = useState<MarkerSelection>();
  const loadMarkers = useCallback(() => historical ? Promise.resolve([]) : listMarkers(scope), [historical, scope]);
  const markers = useAtlasQuery(scope + ':' + fogEpoch, loadMarkers);
  const savedPoints = useMemo<FeatureCollection<Point>>(() => ({
    type: 'FeatureCollection',
    features: (markers.data ?? []).map(({ id, latitude, longitude, category }) => ({
      type: 'Feature', properties: { id, color: markerColors[category], icon: category === 'favorite' ? 'atlas-favorite' : 'atlas-marker' },
      geometry: { type: 'Point', coordinates: [longitude, latitude] },
    })),
  }), [markers.data]);

  async function exportPostcard(privateView: boolean) {
    const words = fieldTrips[lang];
    setSharing(true);
    try {
      const { center, zoom, bearing } = viewState;
      // La postal privada dibuixa només països. La precisa reutilitza la boira que veu l'usuari.
      const countries = privateView ? (await listPassport(scope))
        .filter((place) => place.kind === 'country' && (before === undefined || place.first < before)) : [];
      const image = await new Promise<string>((resolve, reject) => {
        // En Android una errada interna del capturador pot quedar sense resposta al pont natiu.
        const deadline = setTimeout(() => reject(new Error('Map snapshot timed out.')), 20_000);
        void StaticMapImageManager.createImage({
          mapStyle: shareAtlasStyle(privateView ? { countries } : { fog }),
          // A zoom 0 el món fa 512 punts lògics. Amb aquest zoom surt una sola còpia entre els dos meridians 180.
          center: privateView ? [0, 0] : center, zoom: privateView ? Math.log2(1000 / 512) : zoom,
          bearing: privateView ? 0 : bearing, width: 1000, height: privateView ? 980 : 700, output: 'base64', logo: false,
        }).then(resolve, reject).finally(() => clearTimeout(deadline));
      });
      await shareExport('atlas.png', image.replace(/^data:image\/png;base64,/, ''), 'image/png', words.shareMap, 'base64');
    } catch {
      Alert.alert(words.shareError);
    } finally {
      setSharing(false);
    }
  }

  function sharePostcard() {
    const words = fieldTrips[lang];
    Alert.alert(words.shareMap, words.shareExplanation, [
      { text: t.cancel, style: 'cancel' },
      { text: words.sharePrivate, onPress: () => { void exportPostcard(true); } },
      { text: words.shareExact, onPress: () => { if (!fogFailed) void exportPostcard(false); else Alert.alert(words.shareError); } },
    ]);
  }

  function openMarkers(initial?: Coordinate | SavedMarker) {
    const [longitude, latitude] = viewport.current.center;
    setMarkerBook({ center: { latitude, longitude: wrapLongitude(longitude) }, initial });
  }

  const loading = !local && readyKey !== mapKey;
  useEffect(() => {
    if (!loading) return;
    const deadline = setTimeout(() => setFailed(true), 18_000);
    return () => clearTimeout(deadline);
  }, [loading, mapKey, setFailed]);

  const flyToFix = useCallback((position: Coordinate) => {
    if (!camera.current) return;
    saveOnSettle.current = true;
    const next = {
      center: [position.longitude, Math.max(-MERCATOR_LIMIT, Math.min(MERCATOR_LIMIT, position.latitude))] as [number, number],
      zoom: Math.max(viewport.current.zoom, 15.75),
    };
    if (reduced) camera.current.jumpTo(next);
    else camera.current.flyTo({ ...next, duration: 620 });
  }, [reduced]);

  useEffect(() => {
    if (!place || !focused || readyKey !== mapKey || shownPlace.current === place.key) return;
    shownPlace.current = place.key;
    flyToFix(place);
  }, [place, focused, readyKey, mapKey, flyToFix]);

  useEffect(() => {
    if (historical || !trip || !fix || fix.timestamp < trip.startedAt || readyKey !== mapKey) return;
    const key = `${trip.id}:${trip.startedAt}`;
    if (lastCenteredTrip.current === key) return;
    lastCenteredTrip.current = key;
    flyToFix(fix);
  }, [fix, trip, readyKey, mapKey, flyToFix, historical]);

  async function recenter() {
    if (locatingRef.current) return;
    setLocationError(null);
    if (simCenter) {
      if (currentPosition) flyToFix(currentPosition);
      else camera.current?.flyTo({ center: simCenter, zoom: 15.75, duration: 710 });
      return;
    }
    if (currentPosition && Date.now() - currentPosition.timestamp < 30_000) {
      flyToFix(currentPosition);
      return;
    }
    locatingRef.current = true;
    setLocating(true);
    try {
      const result = await locateForMap();
      if ('issue' in result) {
        if (currentPosition) flyToFix(currentPosition);
        setLocationError(result.issue);
        return;
      }
      setLocation(result.fix);
      flyToFix(result.fix);
    } catch {
      if (currentPosition) flyToFix(currentPosition);
      setLocationError('noPosition');
    } finally {
      locatingRef.current = false;
      setLocating(false);
    }
  }

  const updateViewport = (view: ViewStateChangeEvent, settled: boolean) => {
    const bearing = degreesFromNorth(view.bearing);
    viewport.current = { center: view.center, bearing, zoom: view.zoom };
    const now = Date.now();
    if (settled || now - lastReadout.current > 65) {
      lastReadout.current = now;
      setViewState(viewport.current);
    }
    if (settled || now - lastFogViewport.current >= 290) {
      lastFogViewport.current = now;
      const bounds = discoveryBounds(view);
      setVisible({ bounds, zoom: view.zoom });
      if (settled && !historical) setPlacesView({ bounds, center: view.center, zoom: view.zoom });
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
    const now = Date.now();
    const pending = zoomTarget.current;
    const zoom = zoomStep(pending && pending.expiresAt > now ? pending.zoom : viewport.current.zoom, step);
    zoomTarget.current = { zoom, expiresAt: now + 510 };
    saveOnSettle.current = true;
    camera.current.zoomTo(zoom, { duration: reduced ? 0 : 270, easing: 'ease' });
  }

  function returnNorth() {
    saveOnSettle.current = true;
    camera.current?.setStop({ bearing: 0, duration: reduced ? 0 : 320, easing: 'ease' });
  }

  const marker = useMemo<Feature<Point> | undefined>(() => currentPosition ? {
    type: 'Feature',
    properties: {},
    geometry: { type: 'Point', coordinates: [currentPosition.longitude, currentPosition.latitude] },
  } : undefined, [currentPosition]);
  const anchor = local ? offlineFogAnchor : onlineFogAnchor;
  const mapStatus = localAtlasOnly ? t.localAtlasStatus : offline ? t.offlineMap : failed ? t.mapUnavailable : loading ? t.loadingMap : null;
  const left = Math.max(safe.left, space.md);
  const right = Math.max(safe.right, space.md);
  const top = safe.top + space.xs;
  const bottom = fullscreen ? Math.max(safe.bottom, space.md) : historical ? safe.bottom + space.sm : space.sm;
  const controls = (
    <AtlasControls t={t} bearing={viewState.bearing} zoom={viewState.zoom} locating={locating}
      compact={compact} fullscreen={fullscreen}
      onNorth={returnNorth}
      onZoom={changeZoom} onLocate={historical ? undefined : () => { void recenter(); }} onFullscreen={onFullscreen}
      onMarkers={historical ? undefined : () => openMarkers()} />
  );

  return (
    <View style={styles.mapFrame}>
      <Map
        key={mapKey}
        accessibilityLabel={t.explorationMap}
        style={StyleSheet.absoluteFill}
        androidView="texture"
        preferredFramesPerSecond={trip?.profile === 'battery' ? 30 : undefined}
        mapStyle={local ? localAtlas : onlineAtlas}
        dragPan
        touchZoom
        doubleTapZoom
        touchPitch={false}
        touchRotate
        attribution={false}
        logo={false}
        compass={false}
        onDidFinishLoadingMap={() => setReadyKey(mapKey)}
        onDidFailLoadingMap={() => { if (!local) setFailed(true); }}
        onRegionIsChanging={({ nativeEvent }) => updateViewport(nativeEvent, false)}
        onRegionDidChange={({ nativeEvent }) => updateViewport(nativeEvent, true)}
        onLongPress={historical ? undefined : ({ nativeEvent: { lngLat: [longitude, latitude] } }) =>
          openMarkers({ longitude: wrapLongitude(longitude), latitude })}
      >
        <Camera ref={camera} initialViewState={viewState} minZoom={minZoom} maxZoom={maxZoom} />
        <Images images={explorationImages} />
        <FogLayers fog={fog} edge={edge} reveal={reveal} anchor={anchor} local={local} />
        {!historical && !fullscreen && focused && placesView && <LandmarkLayer view={placesView}
          onCluster={(center, zoom) => {
            saveOnSettle.current = true;
            camera.current?.setStop({ center, zoom: Math.min(zoom, maxZoom), duration: reduced ? 0 : 350, easing: 'ease' });
          }} />}
        {savedPoints.features.length > 0 && (
          <GeoJSONSource id="atlas-markers" data={savedPoints} onPress={({ nativeEvent: { features } }) => {
            const id = Number(features[0]?.properties?.id);
            const selected = markers.data?.find((item) => item.id === id);
            if (selected) openMarkers(selected);
          }}>
            <Layer id="atlas-marker-seals" type="circle" paint={{ 'circle-color': ['get', 'color'], 'circle-radius': 5,
              'circle-stroke-color': atlas.light, 'circle-stroke-width': 1.5 }} />
            <Layer id="atlas-marker-pins" type="symbol" layout={{ 'icon-image': ['get', 'icon'], 'icon-size': 0.28,
              'icon-allow-overlap': true, 'icon-ignore-placement': true }} />
          </GeoJSONSource>
        )}
        {marker && (
          <GeoJSONSource id="exploration-position" data={marker}>
            <Layer type="circle" id="atlas-gps-seal" paint={{ 'circle-color': atlas.red, 'circle-radius': 6,
              'circle-stroke-color': atlas.light, 'circle-stroke-width': 2 }} />
            <Layer type="symbol" id="atlas-gps-mark" layout={{ 'icon-image': 'atlas-location', 'icon-size': 0.43,
              'icon-allow-overlap': true, 'icon-ignore-placement': true }} />
          </GeoJSONSource>
        )}
      </Map>
      <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, compact && [styles.compactOverlay, {
        paddingTop: top, paddingBottom: bottom, paddingLeft: left, paddingRight: right,
      }]]}>
        {!fullscreen && <View pointerEvents="none" style={[styles.statusInset, { height: safe.top }]} />}
        <View pointerEvents="box-none" style={[styles.top, !compact && [styles.anchored, { top, left, right }]]}>
          {!fullscreen && header}
          {compact && !fullscreen && controls}
          {simCenter && !fullscreen && <View style={styles.notice}><Text style={styles.noticeText}>{t.simulationTag}</Text></View>}
          {mapStatus && !fullscreen && (
            <View style={styles.notice}>
              {loading && <ActivityIndicator size="small" color={palette.rust} />}
              <Text accessibilityLiveRegion="polite" style={styles.noticeText}>{mapStatus}</Text>
              {offline && !localAtlasOnly && <Text style={styles.noticeText}>{t.offlineDetail}</Text>}
              {mode === 'fallback' && (
                <Pressable accessibilityRole="button" onPress={() => {
                  setFailed(false);
                  setAttempt((value) => value + 1);
                }} style={styles.noticeAction}>
                  <Text style={styles.noticeLink}>{t.retryMap}</Text>
                </Pressable>
              )}
            </View>
          )}
          {!fullscreen && (locationError || fogFailed) && (
            <View style={styles.notice}>
              <Text accessibilityRole="alert" style={styles.noticeText}>{locationError ? t[locationError] : t.databaseError}</Text>
              {(locationError === 'foregroundDenied' || locationError === 'gpsDisabled') && (
                <Pressable accessibilityRole="button" onPress={() => openLocationSettings(locationError === 'gpsDisabled')} style={styles.noticeAction}>
                  <Text style={styles.noticeLink}>{t.systemSettings}</Text>
                </Pressable>
              )}
              {locationError && <Pressable accessibilityRole="button" onPress={() => setLocationError(null)} style={styles.noticeAction}>
                <Text style={styles.noticeLink}>{t.dismiss}</Text>
              </Pressable>}
            </View>
          )}
        </View>
        {!compact && !fullscreen && (
          <View pointerEvents="box-none" style={[styles.anchored, { top: top + dimensions.header + space.lg, right }]}>
            {controls}
          </View>
        )}
        <View pointerEvents="box-none" style={[styles.bottom, (!compact || fullscreen) && [styles.anchored, { bottom, left, right }]]}>
          {fullscreen && <View style={styles.exit}>{controls}</View>}
          <View pointerEvents="box-none" style={styles.mapFoot}>
            <AtlasScale latitude={viewState.center[1]} zoom={viewState.zoom} lang={lang} label={t.geographicScale} />
            <View style={styles.creditGroup}><AtlasAttribution /></View>
          </View>
          {!fullscreen && footer(currentPosition, sharePostcard, sharing)}
        </View>
      </View>
      {markerBook && <MarkerBook selection={markerBook} markers={markers.data} failed={!!markers.failed}
        refresh={markers.refresh} close={() => setMarkerBook(undefined)} show={(position) => {
          setMarkerBook(undefined);
          flyToFix(position);
        }} />}
    </View>
  );
}

const styles = StyleSheet.create({
  mapFrame: { flex: 1, backgroundColor: atlas.fog },
  loading: { alignItems: 'center', justifyContent: 'center', gap: space.md, backgroundColor: palette.coal },
  statusInset: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: palette.coal },
  // Les dues zones deixen pas als gestos del mapa en l'espai que hi ha entre elles.
  compactOverlay: { justifyContent: 'space-between' },
  anchored: { position: 'absolute' },
  top: { gap: space.sm },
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
});
