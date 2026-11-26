// Retalla els polígons d'atles per deixar visibles les cel·les descobertes.
import type { Feature, FeatureCollection, Polygon as GeoPolygon } from 'geojson';
import { cellsToMultiPolygon, cellToParent } from 'h3-js';
import { difference, type Polygon } from 'polygon-clipping';
import type { Bounds } from '../types/exploration';
import { MERCATOR_LIMIT, wrapLongitude } from '../utils/geo';

export const worldBounds: Bounds = { west: -180, east: 180, south: -MERCATOR_LIMIT, north: MERCATOR_LIMIT };
type FogFeature = Feature<GeoPolygon>;
export type FogGeometry = FeatureCollection<GeoPolygon>;

const worldStrips = Array.from({ length: 6 }, (_, index) => ({
  ...worldBounds,
  west: -180 + index * 60,
  east: -120 + index * 60,
}));

export function collection(features: FogFeature[]): FogGeometry {
  return { type: 'FeatureCollection', features };
}

function feature(coordinates: Polygon): FogFeature {
  return { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates } };
}

function rectangle({ west, east, south, north }: Bounds): Polygon {
  return [[[west, south], [east, south], [east, north], [west, north], [west, south]]];
}

function cutsForCells(cells: Iterable<string>) {
  // Agrupem per un pare H3 perquè cada anell ocupi poc espai. El retall elimina les vores internes compartides.
  const groups = new Map<string, string[]>();
  for (const cell of new Set(cells)) {
    const parent = cellToParent(cell, 7);
    const group = groups.get(parent);
    if (group) group.push(cell);
    else groups.set(parent, [cell]);
  }
  const cuts: { geometry: Polygon; bounds: Bounds }[] = [];
  for (const group of groups.values()) {
    for (const polygon of cellsToMultiPolygon(group, true)) {
      const anchor = polygon[0][0][0];
      const rings: Polygon = polygon.map((ring) => ring.map(([lng, lat]) =>
        [anchor + wrapLongitude(lng - anchor), lat]));
      const bounds = { west: Infinity, east: -Infinity, south: Infinity, north: -Infinity };
      for (const [lng, lat] of rings[0]) {
        bounds.west = Math.min(bounds.west, lng);
        bounds.east = Math.max(bounds.east, lng);
        bounds.south = Math.min(bounds.south, lat);
        bounds.north = Math.max(bounds.north, lat);
      }
      if (bounds.south > MERCATOR_LIMIT || bounds.north < -MERCATOR_LIMIT) continue;
      for (const shift of [-360, 0, 360]) {
        const west = bounds.west + shift;
        const east = bounds.east + shift;
        if (east < -180 || west > 180) continue;
        const geometry = shift === 0 ? rings : rings.map((ring) =>
          ring.map(([lng, lat]): [number, number] => [lng + shift, lat]));
        cuts.push({ geometry, bounds: { ...bounds, west, east } });
      }
    }
  }
  return cuts;
}

function overlaps(a: Bounds, b: Bounds) {
  return a.west < b.east && a.east > b.west && a.south < b.north && a.north > b.south;
}

function subtract(bounds: Bounds, geometry: Polygon[]) {
  const subject = rectangle(bounds);
  return (geometry.length > 0 ? difference(subject, ...geometry) : [subject]).map(feature);
}

export function fogOutsideRegions(regions: Bounds[]) {
  return worldStrips.flatMap((strip) => subtract(strip, regions.filter((bounds) => overlaps(strip, bounds)).map(rectangle)));
}

export function fogInRegion(bounds: Bounds, cells: string[]) {
  const cuts = cutsForCells(cells).filter((cut) => overlaps(bounds, cut.bounds));
  return subtract(bounds, cuts.map(({ geometry }) => geometry));
}

export function revealedInRegions(regions: { bounds: Bounds; cells: string[] }[]): FogGeometry {
  return collection(regions.flatMap(({ bounds, cells }) => {
    const cuts = cutsForCells(cells).filter((cut) => overlaps(bounds, cut.bounds));
    if (!cuts.length) return [];
    // Invertir la màscara dues vegades uneix les obertures veïnes dins la tessel·la.
    const subject = rectangle(bounds);
    const remaining = difference(subject, ...cuts.map(({ geometry }) => geometry));
    return (remaining.length ? difference(subject, remaining) : [subject]).map(feature);
  }));
}

export const initialFog = collection(fogOutsideRegions([]));
