// Orquestra la càmera, el GPS visible, la boira i els marcadors del mapa principal.
import { Camera, type CameraRef, GeoJSONSource, Images, Layer, Map, type ViewState } from '@maplibre/maplibre-react-native';
import type { Feature, FeatureCollection, Point } from 'geojson';
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { palette } from '../components/theme';
import { listMarkers } from '../database/atlasRepository';
import type { StringKey } from '../i18n/strings';
import { locateForMap } from '../location/tracking';
import { useExploration } from '../services/ExplorationProvider';
import { useAtlasQuery } from '../services/useAtlasQuery';
import type { Bounds, Coordinate, Fix, SavedMarker } from '../types/exploration';
import { MERCATOR_LIMIT, wrapLongitude } from '../utils/geo';
import { AtlasAttribution, AtlasControls, AtlasScale } from './AtlasHud';
import { localAtlas, makeAtlasStyle, offlineFogAnchor, onlineFogAnchor } from './atlasStyle';
import { worldBounds } from './fog';
import { FogLayers } from './FogLayers';
import { MarkerBook, markerColors, type MarkerSelection } from './MarkerBook';
import { useAtlasMode } from './useAtlasMode';
import { useFog } from './useFog';
import { degreesFromNorth, discoveryBounds, maxZoom, minZoom, zoomStep } from './viewport';

const images = { 'atlas-paper': require('../../assets/map-paper.png') };

interface MapProps {
  header: ReactNode;
  footer: ReactNode;
  fullscreen: boolean;
  onFullscreen: () => void;
}

export function ExplorationMap({ header, footer, fullscreen, onFullscreen }: MapProps) {
  const { fix, trip, fogUpdate, fogEpoch, scope, lang, t } = useExploration();
  const simCenter = __DEV__ && scope === 'simulation'
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- La ruta fictícia només es carrega en desenvolupament.
    ? (require('../development/simulationRoute') as typeof import('../development/simulationRoute')).simulationCenter
    : undefined;
  const safe = useSafeAreaInsets();
  const { offline, failed, local, setFailed } = useAtlasMode();
  const [attempt, setAttempt] = useState(0);
  const [readyKey, setReadyKey] = useState<string>();
  const mode = offline ? 'offline' : failed ? 'fallback' : 'live';
  const mapKey = `${mode}:${attempt}:${local ? 'world' : lang}`;
  const onlineAtlas = useMemo(() => makeAtlasStyle(lang), [lang]);
  const camera = useRef<CameraRef>(null);
  const lastCenteredTrip = useRef<string | undefined>(undefined);
  const [locationError, setLocationError] = useState<StringKey | null>(null);
  const [location, setLocation] = useState<Fix | null>(null);
  const locatingRef = useRef(false);
  const [locating, setLocating] = useState(false);
  const currentPosition = fix && (!location || fix.timestamp >= location.timestamp) ? fix : location;

  const [viewState, setViewState] = useState(() => ({
    center: (fix ? [fix.longitude, Math.max(-MERCATOR_LIMIT, Math.min(MERCATOR_LIMIT, fix.latitude))] : simCenter ?? [0, 16]) as [number, number],
    zoom: simCenter ? 15.75 : fix ? 15 : minZoom,
    bearing: 0,
  }));
  const [visible, setVisible] = useState<{ bounds: Bounds; zoom: number }>({ bounds: worldBounds, zoom: minZoom });
  const { fog, reveal, failed: fogFailed } = useFog(visible.bounds, visible.zoom, scope, fogEpoch, fogUpdate);
  const viewport = useRef(viewState);
  const lastReadout = useRef(0);
  const lastFogViewport = useRef(0);
  const zoomTarget = useRef<number | null>(null);
  const [markerBook, setMarkerBook] = useState<MarkerSelection>();
  const loadMarkers = useCallback(() => listMarkers(scope), [scope]);
  const markers = useAtlasQuery(scope + ':' + fogEpoch, loadMarkers);
  const savedPoints = useMemo<FeatureCollection<Point>>(() => ({
    type: 'FeatureCollection',
    features: (markers.data ?? []).map(({ id, latitude, longitude, category }) => ({
      type: 'Feature', properties: { id, color: markerColors[category] }, geometry: { type: 'Point', coordinates: [longitude, latitude] },
    })),
  }), [markers.data]);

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
    camera.current?.flyTo({
      center: [position.longitude, Math.max(-MERCATOR_LIMIT, Math.min(MERCATOR_LIMIT, position.latitude))],
      zoom: Math.max(viewport.current.zoom, 15.75),
      duration: 710,
    });
  }, []);

  useEffect(() => {
    if (!trip || !fix || fix.timestamp < trip.startedAt || readyKey !== mapKey) return;
    const key = `${trip.id}:${trip.startedAt}`;
    if (lastCenteredTrip.current === key) return;
    lastCenteredTrip.current = key;
    flyToFix(fix);
  }, [fix, trip, readyKey, mapKey, flyToFix]);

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

  const updateViewport = (view: ViewState, settled: boolean) => {
    const bearing = degreesFromNorth(view.bearing);
    viewport.current = { center: view.center, bearing, zoom: view.zoom };
    const now = Date.now();
    if (settled || now - lastReadout.current > 65) {
      lastReadout.current = now;
      setViewState(viewport.current);
    }
    if (settled || now - lastFogViewport.current >= 180) {
      lastFogViewport.current = now;
      setVisible({ bounds: discoveryBounds(view), zoom: view.zoom });
    }
    if (settled) zoomTarget.current = null;
  };

  function changeZoom(step: number) {
    const zoom = zoomStep(zoomTarget.current ?? viewport.current.zoom, step);
    zoomTarget.current = zoom;
    camera.current?.zoomTo(zoom, { duration: 260, easing: 'ease' });
  }

  const marker = useMemo<Feature<Point> | undefined>(() => currentPosition ? {
    type: 'Feature',
    properties: {},
    geometry: { type: 'Point', coordinates: [currentPosition.longitude, currentPosition.latitude] },
  } : undefined, [currentPosition]);
  const anchor = local ? offlineFogAnchor : onlineFogAnchor;
  const mapStatus = offline ? t.offlineMap : failed ? t.mapUnavailable : loading ? t.loadingMap : null;

  return (
    <View style={styles.mapFrame}>
      <Map
        key={mapKey}
        accessibilityLabel={t.explorationMap}
        style={StyleSheet.absoluteFill}
        androidView="texture"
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
        onLongPress={({ nativeEvent: { lngLat: [longitude, latitude] } }) => openMarkers({ longitude: wrapLongitude(longitude), latitude })}
      >
        <Camera ref={camera} initialViewState={viewState} minZoom={minZoom} maxZoom={maxZoom} />
        <Images images={images} />
        <FogLayers fog={fog} reveal={reveal} anchor={anchor} local={local} />
        {savedPoints.features.length > 0 && (
          <GeoJSONSource id="atlas-markers" data={savedPoints} onPress={({ nativeEvent: { features } }) => {
            const id = Number(features[0]?.properties?.id);
            const selected = markers.data?.find((item) => item.id === id);
            if (selected) openMarkers(selected);
          }}>
            <Layer id="atlas-marker-pins" type="circle" paint={{
              'circle-color': ['get', 'color'], 'circle-radius': 7, 'circle-stroke-width': 2, 'circle-stroke-color': palette.panel,
            }} />
          </GeoJSONSource>
        )}
        {marker && (
          <GeoJSONSource id="exploration-position" data={marker}>
            <Layer type="circle" id="atlas-gps-halo" paint={{ 'circle-color': palette.gold, 'circle-opacity': 0.28, 'circle-radius': 17 }} />
            <Layer type="circle" id="atlas-gps-ring" paint={{
              'circle-color': palette.panel, 'circle-radius': 9, 'circle-stroke-width': 1.4, 'circle-stroke-color': palette.ink,
            }} />
            <Layer type="circle" id="atlas-gps-center" paint={{ 'circle-color': palette.rust, 'circle-radius': 5 }} />
          </GeoJSONSource>
        )}
      </Map>
      <View pointerEvents="box-none" style={[styles.top, { top: safe.top + 8, right: Math.max(safe.right, 12), left: Math.max(safe.left, 12) }]}>
        {!fullscreen && header}
        {simCenter && <View style={styles.notice}><Text style={styles.noticeText}>{t.simulationTag}</Text></View>}
        {mapStatus && (
          <View style={styles.notice}>
            {loading && <ActivityIndicator size="small" color={palette.rust} />}
            <Text accessibilityLiveRegion="polite" style={styles.noticeText}>{mapStatus}</Text>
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
        {(locationError || fogFailed) && (
          <View style={styles.notice}>
            <Text accessibilityRole="alert" style={styles.noticeText}>{locationError ? t[locationError] : t.databaseError}</Text>
            {locationError === 'foregroundDenied' && (
              <Pressable accessibilityRole="button" onPress={() => { void Linking.openSettings(); }} style={styles.noticeAction}>
                <Text style={styles.noticeLink}>{t.systemSettings}</Text>
              </Pressable>
            )}
            {locationError && <Pressable accessibilityRole="button" onPress={() => setLocationError(null)} style={styles.noticeAction}>
              <Text style={styles.noticeLink}>{t.dismiss}</Text>
            </Pressable>}
          </View>
        )}
      </View>
      <View pointerEvents="box-none" style={[styles.rail, { top: safe.top + (fullscreen ? 63 : 104), right: Math.max(safe.right, 12) }]}>
        <AtlasControls
          t={t}
          bearing={viewState.bearing}
          zoom={viewState.zoom}
          locating={locating}
          fullscreen={fullscreen}
          onNorth={() => camera.current?.setStop({ bearing: 0, duration: 340, easing: 'ease' })}
          onZoom={changeZoom}
          onLocate={() => { void recenter(); }}
          onFullscreen={onFullscreen}
          onMarkers={() => openMarkers()}
        />
      </View>
      <View pointerEvents="box-none" style={[styles.bottom, { bottom: fullscreen ? Math.max(safe.bottom, 10) : 8, left: Math.max(safe.left, 12), right: Math.max(safe.right, 12) }]}>
        <View pointerEvents="box-none" style={styles.mapFoot}>
          <AtlasScale latitude={viewState.center[1]} zoom={viewState.zoom} lang={lang} label={t.geographicScale} />
          <View style={styles.creditGroup}><AtlasAttribution /></View>
        </View>
        {footer}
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
  mapFrame: { flex: 1, backgroundColor: palette.fog },
  top: { position: 'absolute', gap: 7 },
  bottom: { position: 'absolute', gap: 8 },
  rail: { position: 'absolute' },
  mapFoot: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', gap: 6 },
  creditGroup: { flexShrink: 1 },
  notice: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', alignSelf: 'flex-start', maxWidth: '81%', columnGap: 8, backgroundColor: palette.panel, borderColor: palette.border, borderWidth: 1, paddingHorizontal: 9, paddingVertical: 5, borderRadius: 6 },
  noticeText: { color: palette.ink, fontSize: 12, flexShrink: 1 },
  noticeAction: { minHeight: 36, justifyContent: 'center' },
  noticeLink: { color: palette.rust, fontWeight: '700', fontSize: 12 },
});
