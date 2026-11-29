// Construeix la màscara inversa amb la resta de món i les tessel·les carregades.
import type { FeatureCollection, LineString, Polygon as GeoPolygon } from 'geojson';
import { difference, type MultiPolygon, type Polygon } from 'polygon-clipping';
import type { Bounds } from '../types/exploration';
import { MERCATOR_LIMIT } from '../utils/geo';
import { rectangle, territoryEdges } from './territoryGeometry';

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

export function composePhysicalFog(tiles: { region: { bounds: Bounds }; terrain: MultiPolygon }[]) {
  const features: FogGeometry['features'] = [];
  const edges: FeatureCollection<LineString>['features'] = [];
  for (const strip of worldStrips) {
    const subject = rectangle(strip);
    const cuts = tiles.filter(({ region: { bounds } }) => bounds.west < strip.east && bounds.east > strip.west)
      .map(({ terrain }) => terrain);
    // Cada franja es pinta una sola vegada. Els límits dels blocs de lectura no són vores visibles.
    const cover = cuts.length ? difference(subject, ...cuts) : [subject];
    features.push(...featuresFor(cover));
    if (cuts.length) edges.push(...territoryEdges(strip, cover));
  }
  return { fog: collection(features), edge: { type: 'FeatureCollection', features: edges } as FeatureCollection<LineString> };
}

// Comparació amb el dibuix anterior, utilitzada només pel simulador i el banc de proves.
export function composeBlockFog(tiles: Parameters<typeof composePhysicalFog>[0]) {
  return {
    fog: collection([...fogOutsideRegions(tiles.map(({ region }) => region.bounds)),
      ...tiles.flatMap(({ region, terrain }) => fogInRegion(region.bounds, terrain))]),
    edge: { type: 'FeatureCollection', features: tiles.flatMap(({ region, terrain }) =>
      territoryEdges(region.bounds, terrain)) } as FeatureCollection<LineString>,
  };
}

export const initialFog = composePhysicalFog([]).fog;

// Una data de tall conserva la unió de totes les petjades fins llavors. Per mostrar
// només les novetats del període restem el que ja s'havia descobert abans.
export function discoveriesInPeriod(latest: FogGeometry, earlier: FogGeometry) {
  const latestCover = latest.features.map(({ geometry }) => geometry.coordinates as Polygon);
  const earlierCover = earlier.features.map(({ geometry }) => geometry.coordinates as Polygon);
  const added = difference(earlierCover, latestCover);
  return composePhysicalFog(added.length ? [{ region: { bounds: worldBounds }, terrain: added }] : []);
}

export function containsTerrain(terrain: MultiPolygon, x: number, y: number) {
  const inRing = (ring: Polygon[number]) => {
    let inside = false;
    for (let i = 0, previous = ring.length - 1; i < ring.length; previous = i++) {
      const [ax, ay] = ring[i];
      const [bx, by] = ring[previous];
      if ((ay > y) !== (by > y) && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
    }
    return inside;
  };
  return terrain.some(([outer, ...holes]) => inRing(outer) && !holes.some(inRing));
}
