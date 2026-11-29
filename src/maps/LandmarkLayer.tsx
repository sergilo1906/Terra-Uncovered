// Dibuixa només els llocs visibles. Tocar un segell obre la fitxa pública.
import { GeoJSONSource, type GeoJSONSourceRef, Layer, Marker } from '@maplibre/maplibre-react-native';
import { useRouter } from 'expo-router';
import type { FeatureCollection, Point } from 'geojson';
import type { MultiPolygon } from 'polygon-clipping';
import { useCallback, useMemo, useRef } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { landmarkVisits } from '../database/landmarkVisits';
import { locateTerritories } from '../geography/locate';
import { type LandmarkRow, visibleLandmarks } from '../landmarks/catalog';
import { landmarkIcons } from '../landmarks/icons';
import { useLandmarkRevision } from '../landmarks/useLandmarkRevision';
import { useExploration } from '../services/ExplorationProvider';
import { useAtlasQuery } from '../services/useAtlasQuery';
import type { Bounds } from '../types/exploration';
import { distanceMeters, wrapLongitude } from '../utils/geo';
import { atlas } from './atlasPalette';
import type { PlacesFilter } from './AtlasOptions';
import { containsTerrain, type FogGeometry } from './fog';

type Viewport = { bounds: Bounds; center: [number, number]; zoom: number };
export const landmarkImages = Object.fromEntries(Object.entries(landmarkIcons).map(([key, image]) => [`field-${key}`, image]));

export function LandmarkLayer({ view, onCluster, filter, fog, reward }: {
  view: Viewport;
  onCluster: (center: [number, number], zoom: number) => void;
  filter: PlacesFilter;
  fog: FogGeometry;
  reward?: MultiPolygon;
}) {
  const router = useRouter();
  const source = useRef<GeoJSONSourceRef>(null);
  const { appActive, scope, fogEpoch, lang } = useExploration();
  const revision = useLandmarkRevision();
  const load = useCallback(async () => {
    if (!appActive || view.zoom < 4.5) return;
    const [longitude, latitude] = view.center;
    const country = view.zoom >= 7 ? (await locateTerritories({
      longitude: wrapLongitude(longitude), latitude, timestamp: Date.now(), accuracy: 5,
    })).country?.country : undefined;
    const places = await visibleLandmarks(view.bounds, view.zoom, country);
    const visits = await landmarkVisits(places.map(({ id }) => id), scope);
    return { places, visits };
  }, [appActive, view, scope]);
  const { data } = useAtlasQuery(`${scope}:${fogEpoch}`, load, revision);
  const points = useMemo(() => {
    const cover = fog.features.map(({ geometry }) => geometry.coordinates) as MultiPolygon;
    const places = (data?.places ?? []).filter(({ id, lon, lat }) => filter === 'pending' || data?.visits.has(id) ||
      (reward?.length && containsTerrain(reward, lon, lat)) || !containsTerrain(cover, lon, lat));
    const source: FeatureCollection<Point> = { type: 'FeatureCollection', features: places.map((place) => ({
      type: 'Feature', geometry: { type: 'Point', coordinates: [place.lon, place.lat] },
      properties: { id: place.id, country: place.country, visited: !!data?.visits.has(place.id),
        eligible: place.dwell > 0, icon: `field-${place.icon}` },
    })) };
    const [longitude, latitude] = view.center;
    const center = { longitude: wrapLongitude(longitude), latitude };
    // Limitem els botons natius accessibles; MapLibre continua dibuixant la resta de segells.
    const badges: LandmarkRow[] = view.zoom < 15.5 ? [] : places.map((place) => ({
      place, meters: distanceMeters(center, { latitude: place.lat, longitude: place.lon }),
    })).sort((a, b) => a.meters - b.meters).slice(0, 16).map(({ place }) => place);
    return { source, badges };
  }, [data, filter, fog, reward, view.center, view.zoom]);
  if (!points.source.features.length || view.zoom < 4.5 || filter === 'hidden') return null;

  function openPlace(placeId: string, country: string) {
    router.push({ pathname: '/places', params: { placeId, country } });
  }

  return <>
    <GeoJSONSource id="atlas-landmarks" ref={source} data={points.source} cluster clusterRadius={42} clusterMaxZoom={14}
      onPress={(event) => {
        event.stopPropagation();
        const { features } = event.nativeEvent;
        const point = features[0];
        if (point?.geometry.type !== 'Point') return;
        const [lon, lat] = point.geometry.coordinates;
        if (point.properties?.cluster) {
          void source.current?.getClusterExpansionZoom(Number(point.properties.cluster_id))
            .then((zoom) => onCluster([lon, lat], zoom)).catch(() => undefined);
        } else if (typeof point.properties?.id === 'string' && typeof point.properties.country === 'string') {
          openPlace(point.properties.id, point.properties.country);
        }
      }}>
      <Layer id="atlas-landmark-groups" type="circle" filter={['has', 'point_count']}
        paint={{ 'circle-radius': 12, 'circle-color': atlas.ink, 'circle-stroke-color': atlas.paper, 'circle-stroke-width': 1.5 }} />
      {/* Els grups es diferencien per dos anells, també amb l'estil local sense fonts remotes. */}
      <Layer id="atlas-landmark-group-rings" type="circle" filter={['has', 'point_count']}
        paint={{ 'circle-color': atlas.ink, 'circle-radius': 5, 'circle-stroke-color': atlas.light, 'circle-stroke-width': 1.3 }} />
      <Layer id="atlas-landmark-seals" type="circle" filter={['!', ['has', 'point_count']]}
        paint={{ 'circle-radius': ['interpolate', ['linear'], ['zoom'], 5, 7.5, 13, 11],
          'circle-color': ['case', ['get', 'visited'], atlas.light, ['get', 'eligible'], atlas.shade, atlas.reward],
          'circle-stroke-color': ['case', ['get', 'visited'], atlas.gold, atlas.frontier], 'circle-stroke-width': 1.35 }} />
      <Layer id="atlas-landmark-emblems" type="symbol" filter={['!', ['has', 'point_count']]}
        layout={{ 'icon-image': ['get', 'icon'], 'icon-size': ['interpolate', ['linear'], ['zoom'], 4.5, 0.22, 14, 0.32],
          'icon-allow-overlap': true, 'icon-ignore-placement': true }}
        paint={{ 'icon-opacity': ['case', ['get', 'visited'], 1, 0.7] }} />
    </GeoJSONSource>
    {view.zoom >= 15.5 && points.badges.map((place) => (
      <Marker key={place.id} id={`landmark:${place.id}`} lngLat={[place.lon, place.lat]}>
        <Pressable accessibilityRole="button" accessibilityLabel={place[lang]} style={styles.marker}
          onPress={() => openPlace(place.id, place.country)} />
      </Marker>
    ))}
  </>;
}

const styles = StyleSheet.create({
  marker: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
