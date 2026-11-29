// Construeix la màscara inversa amb la resta de món i les tessel·les carregades.
import type { FeatureCollection, Polygon as GeoPolygon } from 'geojson';
import { difference, type MultiPolygon, type Polygon } from 'polygon-clipping';
import type { Bounds } from '../types/exploration';
import { MERCATOR_LIMIT } from '../utils/geo';
import { rectangle } from './territoryGeometry';

export const worldBounds: Bounds = { west: -180, east: 180, south: -MERCATOR_LIMIT, north: MERCATOR_LIMIT };
export type FogGeometry = FeatureCollection<GeoPolygon>;

const worldStrips = Array.from({ length: 6 }, (_, index) => ({
  ...worldBounds, west: -180 + index * 60, east: -120 + index * 60,
}));

export function featuresFor(polygons: MultiPolygon): FogGeometry['features'] {
  return polygons.map((coordinates) => ({ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates } }));
}

export function collection(features: FogGeometry['features']): FogGeometry {
  return { type: 'FeatureCollection', features };
}

export function fogOutsideRegions(regions: Bounds[]) {
  return worldStrips.flatMap((strip) => {
    const cuts = regions.filter(({ west, east }) => west < strip.east && east > strip.west).map(rectangle);
    const subject = rectangle(strip);
    return featuresFor(cuts.length ? difference(subject, ...cuts) : [subject]);
  });
}

export function fogInRegion(bounds: Bounds, terrain: Polygon[]) {
  const subject = rectangle(bounds);
  return featuresFor(terrain.length ? difference(subject, terrain) : [subject]);
}

export const initialFog = collection(fogOutsideRegions([]));
