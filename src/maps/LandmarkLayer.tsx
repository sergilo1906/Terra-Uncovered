// Dibuixa només els llocs visibles. Tocar un segell obre la fitxa pública.
import { GeoJSONSource, type GeoJSONSourceRef, Layer, Marker } from '@maplibre/maplibre-react-native';
import { useRouter } from 'expo-router';
import type { FeatureCollection, Point } from 'geojson';
import { useCallback, useRef } from 'react';
import { Image, Pressable, StyleSheet } from 'react-native';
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

type Viewport = { bounds: Bounds; center: [number, number]; zoom: number };
type VisiblePlaces = { points: FeatureCollection<Point>; badges: LandmarkRow[] };

export function LandmarkLayer({ view, onCluster }: {
  view: Viewport;
  onCluster: (center: [number, number], zoom: number) => void;
}) {
  const router = useRouter();
  const source = useRef<GeoJSONSourceRef>(null);
  const { appActive, scope, fogEpoch, lang } = useExploration();
  const revision = useLandmarkRevision();
  const load = useCallback(async (): Promise<VisiblePlaces | undefined> => {
    if (!appActive || view.zoom < 4.5) return;
    const [longitude, latitude] = view.center;
    const country = view.zoom >= 7 ? (await locateTerritories({
      longitude: wrapLongitude(longitude), latitude, timestamp: Date.now(), accuracy: 5,
    })).country?.country : undefined;
    const places = await visibleLandmarks(view.bounds, view.zoom, country);
    const visits = await landmarkVisits(places.map(({ id }) => id), scope);
    const center = { longitude: wrapLongitude(longitude), latitude };
    // A escala de carrer només carreguem les icones més properes. Els altres punts continuen al mapa.
    const badges = view.zoom < 15.5 ? [] : places.map((place) => ({
      place, meters: distanceMeters(center, { latitude: place.lat, longitude: place.lon }),
    })).sort((a, b) => a.meters - b.meters).slice(0, 16).map(({ place }) => place);
    return { badges, points: { type: 'FeatureCollection', features: places.map((place) => ({
      type: 'Feature', geometry: { type: 'Point', coordinates: [place.lon, place.lat] },
      properties: { id: place.id, country: place.country, visited: visits.has(place.id), eligible: place.dwell > 0 },
    })) } };
  }, [appActive, view, scope]);
  const { data } = useAtlasQuery(`${scope}:${fogEpoch}`, load, revision);
  if (!data?.points.features.length || view.zoom < 4.5) return null;

  function openPlace(placeId: string, country: string) {
    router.push({ pathname: '/places', params: { placeId, country } });
  }

  return <>
    <GeoJSONSource id="atlas-landmarks" ref={source} data={data.points} cluster clusterRadius={42} clusterMaxZoom={14}
      onPress={({ nativeEvent: { features } }) => {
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
          'circle-color': ['case', ['get', 'visited'], '#B1B397', ['get', 'eligible'], atlas.light, atlas.relief],
          'circle-stroke-color': ['case', ['get', 'visited'], '#535F45', atlas.road], 'circle-stroke-width': 1.1 }} />
    </GeoJSONSource>
    {view.zoom >= 15.5 && data.badges.map((place) => (
      <Marker key={place.id} id={`landmark:${place.id}`} lngLat={[place.lon, place.lat]}>
        <Pressable accessibilityRole="button" accessibilityLabel={place[lang]} style={styles.marker}
          onPress={() => openPlace(place.id, place.country)}>
          <Image source={landmarkIcons[place.icon]} style={styles.symbol} accessible={false} />
        </Pressable>
      </Marker>
    ))}
  </>;
}

const styles = StyleSheet.create({
  marker: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  symbol: { width: 18, height: 18 },
});
