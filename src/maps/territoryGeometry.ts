// Converteix les petjades geodèsiques i el progrés antic en contorns visuals per tessel·la.
import type { FeatureCollection, LineString } from 'geojson';
import { cellsToMultiPolygon } from 'h3-js';
import { intersection, union, type MultiPolygon, type Polygon } from 'polygon-clipping';
import { destination, initialBearing } from '../exploration/sphere';
import { strokeCenters, type TerritoryStroke } from '../exploration/territory';
import type { Bounds, Coordinate } from '../types/exploration';
import { distanceMeters, wrapLongitude } from '../utils/geo';

// GeoJSON i polygon-clipping esperen [longitud, latitud]. El GPS fa servir camps amb nom.
type Vertex = [number, number];
const fullTurn = Math.PI * 2;
const coordinateScale = 1e8;
const edgeTolerance = 1 / coordinateScale;
const legacyVertexBudget = 1_400;

// Un pas d'aproximadament un mil·límetre alinea coordenades gairebé coincidents abans de fusionar.
function roundVertex([x, y]: Vertex): Vertex {
  return [Math.round(x * coordinateScale) / coordinateScale, Math.round(y * coordinateScale) / coordinateScale];
}

export function snapTerrain(terrain: MultiPolygon): MultiPolygon {
  return terrain.map((polygon) => polygon.map((ring) => ring.map(roundVertex)));
}

export function rectangle({ west, east, south, north }: Bounds): Polygon {
  const ring: Vertex[] = [[west, south], [east, south], [east, north], [west, north], [west, south]];
  return [ring.map(roundVertex)];
}

function boundaryPoint(center: Coordinate, radius: number, angle: number, reference: number, safety = 0): Vertex {
  const phase = Math.sin(center.latitude * 113 + center.longitude * 57) * Math.PI;
  const inset = Math.min(radius * 0.05, 1.8) * (0.58 + 0.23 * Math.sin(angle * 5 + phase) + 0.17 * Math.sin(angle * 9 - phase));
  const point = destination(center, radius - inset - safety, angle);
  // Mantenim el contorn al costat de la tessel·la encara que travessi el meridià de 180 graus.
  return roundVertex([reference + wrapLongitude(point.longitude - reference), point.latitude]);
}

function strokePolygon(stroke: TerritoryStroke, reference: number): Polygon {
  const { from, to, radius } = stroke;
  if (!from) {
    const ring = Array.from({ length: 48 }, (_, index) => boundaryPoint(to, radius, index * fullTurn / 48, reference));
    return [[...ring, ring[0]]];
  }
  // La càpsula dibuixa dos semicercles i dues vores. El marge manté les vores dins dels discos físics.
  const centers = strokeCenters(stroke);
  const spacing = distanceMeters(from, to) / (centers.length - 1);
  const safety = radius - Math.sqrt(radius * radius - (spacing / 2) ** 2);
  const side = Math.PI / 2;
  const startHeading = initialBearing(from, to);
  const endHeading = initialBearing(to, from) + Math.PI;
  const cap = (center: Coordinate, angle: number) => Array.from({ length: 21 }, (_, index) => boundaryPoint(center, radius,
    angle + index * Math.PI / 20, reference, index === 0 || index === 20 ? safety : 0));
  const middle = centers.slice(1, -1);
  const ring = [
    ...cap(from, startHeading + side),
    ...middle.map((point) => boundaryPoint(point, radius, initialBearing(point, to) - side, reference, safety)),
    ...cap(to, endHeading - side),
    ...middle.reverse().map((point) => boundaryPoint(point, radius, initialBearing(point, to) + side, reference, safety)),
  ];
  return [[...ring, ring[0]]];
}

function smoothRing(ring: Vertex[], isOuterRing: boolean) {
  // Retallem els angles que apunten al territori. Un angle entrant es deixa a la boira.
  const first = ring[0];
  let winding = 0;
  for (let i = 1; i < ring.length; i++) {
    const [a, b] = [ring[i - 1], ring[i]];
    winding += (a[0] - first[0]) * (b[1] - first[1]) - (b[0] - first[0]) * (a[1] - first[1]);
  }
  const orientation = Math.sign(winding) * (isOuterRing ? 1 : -1);
  const rounded: Vertex[] = [];
  const last = ring.length - 2;
  for (let index = 0; index <= last; index++) {
    const [a, b, c] = [ring[index === 0 ? last : index - 1], ring[index], ring[index + 1]];
    const turn = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
    if (orientation * turn <= 1e-18) rounded.push(b);
    else rounded.push([b[0] + 0.24 * (a[0] - b[0]), b[1] + 0.24 * (a[1] - b[1])],
      [b[0] + 0.24 * (c[0] - b[0]), b[1] + 0.24 * (c[1] - b[1])]);
  }
  return [...rounded, rounded[0]];
}

function ringBoundsOverlap(ring: Vertex[], { west, east, south, north }: Bounds) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const [x, y] of ring) {
    minX = Math.min(minX, x); maxX = Math.max(maxX, x);
    minY = Math.min(minY, y); maxY = Math.max(maxY, y);
  }
  return minX < east && maxX > west && minY < north && maxY > south;
}

function legacyCellTerrain(bounds: Bounds, cells: string[], subject: Polygon): MultiPolygon {
  const candidates: MultiPolygon = [];
  let vertices = 0;
  const reference = (bounds.west + bounds.east) / 2;
  for (const polygon of cellsToMultiPolygon(cells, true)) {
    const first = reference + wrapLongitude(polygon[0][0][0] - reference);
    const rings: Polygon = polygon.map((ring) => ring.map(([lng, lat]) => [first + wrapLongitude(lng - first), lat]));
    for (const translation of [-360, 0, 360]) {
      const visible: Polygon = translation ? rings.map((ring) => ring.map(([lng, lat]) => [lng + translation, lat])) : rings;
      if (!ringBoundsOverlap(visible[0], bounds)) continue;
      const nearby = [visible[0], ...visible.slice(1).filter((ring) => ringBoundsOverlap(ring, bounds))];
      vertices += nearby.reduce((sum, ring) => sum + ring.length, 0);
      // Un bloc antic amb milers de forats es manté cobert fins que es pot consultar més de prop.
      if (vertices > legacyVertexBudget) return [];
      candidates.push(nearby);
    }
  }
  if (!candidates.length) return [];
  const softened = candidates.map((polygon) => polygon.map((ring, index) => {
    const rounded = smoothRing(ring, index === 0);
    return ring.length <= 48 ? smoothRing(rounded, index === 0) : rounded;
  }));
  return intersection(subject, snapTerrain(softened));
}

function mergePolygonsInBatches(shapes: MultiPolygon): MultiPolygon {
  // Unim per grups perquè una ruta llarga no enviï tots els discos al mateix tall geomètric.
  if (shapes.length < 2) return shapes;
  let pieces: MultiPolygon[] = [];
  for (let i = 0; i < shapes.length; i += 32) pieces.push(snapTerrain(union(shapes.slice(i, i + 32))));
  while (pieces.length > 1) {
    const next: MultiPolygon[] = [];
    for (let i = 0; i < pieces.length; i += 16) next.push(snapTerrain(union(pieces[i], ...pieces.slice(i + 1, i + 16))));
    pieces = next;
  }
  return pieces[0];
}

export function discoveredTerrain(bounds: Bounds, legacyCells: string[], strokes: TerritoryStroke[]): MultiPolygon {
  const subject = rectangle(bounds);
  const shapes = legacyCellTerrain(bounds, legacyCells, subject);
  const reference = (bounds.west + bounds.east) / 2;
  const seenStrokes = new Set<string>();
  for (const stroke of strokes) {
    const { from, to, radius } = stroke;
    const key = `${from?.latitude}:${from?.longitude}:${to.latitude}:${to.longitude}:${radius}`;
    if (seenStrokes.has(key)) continue;
    seenStrokes.add(key);
    // Fem servir el punt final com a àncora perquè un segment curt a 180° no esdevingui una línia mundial.
    const anchor = reference + wrapLongitude(to.longitude - reference);
    const shape = strokePolygon(stroke, anchor);
    if (ringBoundsOverlap(shape[0], bounds)) shapes.push(shape);
    if (bounds.east - bounds.west > 180 && Math.abs(anchor - reference) > 90) {
      const shift = anchor < reference ? 360 : -360;
      const wrapped: Polygon = shape.map((ring) => ring.map(([x, y]) => [x + shift, y]));
      if (ringBoundsOverlap(wrapped[0], bounds)) shapes.push(wrapped);
    }
  }
  return strokes.length && shapes.length ? intersection(subject, mergePolygonsInBatches(snapTerrain(shapes))) : shapes;
}

// Les vores que ha afegit el retall de tessel·la no han de deixar cap costura al mapa.
export function territoryEdges(bounds: Bounds, terrain: MultiPolygon): FeatureCollection<LineString>['features'] {
  const features: FeatureCollection<LineString>['features'] = [];
  const onEdge = (a: Vertex, b: Vertex) => [bounds.west, bounds.east].some((x) =>
    Math.abs(a[0] - x) <= edgeTolerance && Math.abs(b[0] - x) <= edgeTolerance) || [bounds.south, bounds.north].some((y) =>
    Math.abs(a[1] - y) <= edgeTolerance && Math.abs(b[1] - y) <= edgeTolerance);
  for (const ring of terrain.flat()) {
    const firstEdge = ring.findIndex((point, index) => index > 0 && onEdge(ring[index - 1], point));
    const ordered = firstEdge < 0 ? ring : [...ring.slice(firstEdge, -1), ...ring.slice(0, firstEdge + 1)];
    let line: Vertex[] = [ordered[0]];
    for (let i = 1; i < ordered.length; i++) {
      if (onEdge(ordered[i - 1], ordered[i])) {
        if (line.length > 1) features.push({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: line } });
        line = [];
      }
      line.push(ordered[i]);
    }
    if (line.length > 1) features.push({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: line } });
  }
  return features;
}
