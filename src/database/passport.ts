// Consulta els segells i suma la superfície real de les cel·les dins de cada territori.
import { boundaryFor } from '../exploration/places';
import type { Cell, ExplorationScope, VisitedPlace } from '../types/exploration';
import { distanceMeters, EARTH_RADIUS_METERS, wrapLongitude } from '../utils/geo';
import { database } from './database';

export type PassportStamp = VisitedPlace & { first: number };
type VisitDay = { tripId: number; day: string; first: number; last: number };

export async function listPassport(scope: ExplorationScope) {
  return (await database(scope)).getAllAsync<PassportStamp>(`SELECT kind, id, name_en AS nameEn,
    name_es AS nameEs, first_seen_at AS first FROM visited_places ORDER BY first_seen_at DESC, id`);
}

export async function listPlaceVisits(scope: ExplorationScope, place: VisitedPlace, limit: number) {
  return (await database(scope)).getAllAsync<VisitDay>(`SELECT trip_id AS tripId, day,
    first_at AS first, last_at AS last FROM place_visits WHERE kind = ? AND place_id = ?
    ORDER BY first_at DESC, trip_id DESC LIMIT ?`, place.kind, place.id, limit);
}

function ringArea(ring: number[]) {
  const radians = Math.PI / 180;
  let total = 0;
  for (let index = 2; index < ring.length; index += 2) {
    total += wrapLongitude(ring[index] - ring[index - 2]) * radians *
      (Math.sin(ring[index - 1] * radians) + Math.sin(ring[index + 1] * radians));
  }
  return Math.abs(total) * EARTH_RADIUS_METERS ** 2 / 2;
}

// Una cel·la només ha de mirar els segments de frontera que arriben a la seva latitud.
// Això evita repetir una passada per tot el contorn quan el país té moltes cel·les.
function ringLookup(ring: number[]) {
  const edges = new Map<number, [number, number, number, number][]>();
  for (let i = 2; i < ring.length; i += 2) {
    const edge: [number, number, number, number] = [ring[i - 2], ring[i - 1], ring[i], ring[i + 1]];
    const [, a, , b] = edge;
    if (a === b) continue;
    for (let slice = Math.floor(Math.min(a, b) * 10); slice <= Math.floor(Math.max(a, b) * 10); slice++) {
      const list = edges.get(slice);
      if (list) list.push(edge);
      else edges.set(slice, [edge]);
    }
  }
  return (x: number, y: number) => {
    let inside = false;
    for (const [a, b, c, d] of edges.get(Math.floor(y * 10)) ?? []) {
      if ((b > y) !== (d > y) && x < a + (c - a) * (y - b) / (d - b)) inside = !inside;
    }
    return inside;
  };
}

export async function getPlaceCoverage(scope: ExplorationScope, place: VisitedPlace, current: () => boolean) {
  const boundary = boundaryFor(place);
  if (!boundary) return undefined;
  type Contains = (longitude: number, latitude: number) => boolean;
  const bins = new Map<number, Contains[]>();
  let west = 180, east = -180, south = 90, north = -90;
  for (const [x, y, x2, y2, rings] of boundary.polygons) {
    west = Math.min(west, x); east = Math.max(east, x2);
    south = Math.min(south, y); north = Math.max(north, y2);
    const [outer, ...holes] = rings.map(ringLookup);
    const contains: Contains = (lng, lat) => lng >= x && lng <= x2 && lat >= y && lat <= y2 &&
      outer(lng, lat) && !holes.some((hole) => hole(lng, lat));
    for (let slice = Math.floor(y * 10); slice <= Math.floor(y2 * 10); slice++) {
      const polygons = bins.get(slice);
      if (polygons) polygons.push(contains);
      else bins.set(slice, [contains]);
    }
  }
  let area = 0;
  const db = await database(scope);
  // El cursador i l'índex espacial eviten carregar totes les cel·les alhora.
  let afterLatitude = -91;
  let afterRow = 0;
  while (current()) {
    const batch: (Cell & { row: number })[] = await db.getAllAsync(`SELECT rowid AS row, latitude, longitude, area
      FROM cells WHERE latitude BETWEEN ? AND ? AND longitude BETWEEN ? AND ?
      AND (latitude, rowid) > (?, ?) ORDER BY latitude, rowid LIMIT 2048`,
    Math.max(south, afterLatitude), north, west, east, afterLatitude, afterRow);
    for (const cell of batch) {
      if ((!boundary.centre || distanceMeters(boundary.centre, cell) <= 5_000) &&
        bins.get(Math.floor(cell.latitude * 10))?.some((contains) => contains(cell.longitude, cell.latitude))) area += cell.area;
    }
    if (batch.length < 2048) break;
    ({ latitude: afterLatitude, row: afterRow } = batch[batch.length - 1]);
  }
  const total = boundary.area ?? (place.kind === 'country' ? boundary.polygons.reduce((sum, [, , , , rings]) =>
    sum + ringArea(rings[0]) - rings.slice(1).reduce((holes, ring) => holes + ringArea(ring), 0), 0) : undefined);
  return { area, percent: total && area <= total ? 100 * area / total : undefined };
}

export async function tripIdsInCountry(scope: ExplorationScope, country: string) {
  const rows = await (await database(scope)).getAllAsync<{ id: number }>(`
    SELECT DISTINCT trip_id AS id FROM place_visits WHERE kind = 'country' AND place_id = ? AND trip_id > 0`, country);
  return new Set(rows.map(({ id }) => id));
}
