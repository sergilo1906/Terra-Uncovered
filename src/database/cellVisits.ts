// Desa les visites amb operacions per lots. Això evita una crida a SQLite per cada cel·la.
import type { SQLiteDatabase } from 'expo-sqlite';
import { cellToBoundary, cellToLatLng, gridDisk, latLngToCell } from 'h3-js';
import { intersection, type Polygon } from 'polygon-clipping';
import { LEGACY_H3_RESOLUTION } from '../exploration/config';
import { describeCell } from '../exploration/footprint';
import { wrapLongitude } from '../utils/geo';
import { spatialKey } from '../utils/spatialTiles';
import type { DailyTotals } from './daily';

export type PendingVisit = { first: number; last: number; entries: number; discover: boolean };
type Visits = [id: string, visit: PendingVisit][];
const batchSize = 8_000;

function cellPolygon(id: string, reference: number): Polygon {
  return [cellToBoundary(id, true).map(([lng, lat]) => [reference + wrapLongitude(lng - reference), lat])];
}

// Les resolucions H3 no encaixen com polígons. Evitem sumar de nou una zona històrica solapada.
export async function keepLegacyCoverage(db: SQLiteDatabase, pending: Map<string, PendingVisit>, previousFootprint: ReadonlySet<string>) {
  const neighborhoods = new Map<string, string[]>();
  const owners: [string, string, number][] = [];
  const candidates = new Set<string>();
  for (const id of pending.keys()) {
    const [lat, lng] = cellToLatLng(id);
    const center = latLngToCell(lat, lng, LEGACY_H3_RESOLUTION);
    if (!neighborhoods.has(center)) {
      const neighbors = gridDisk(center, 1);
      neighborhoods.set(center, neighbors);
      for (const neighbor of neighbors) candidates.add(neighbor);
    }
    owners.push([id, center, lng]);
  }
  if (!owners.length) return;
  const found = await db.getAllAsync<{ id: string }>('SELECT cells.id FROM cells JOIN json_each(?) input ON input.value = cells.id',
    JSON.stringify([...candidates]));
  const historic = new Set(found.map(({ id }) => id));
  if (!historic.size) return;
  const observed = new Map<string, PendingVisit>();
  const alreadyInside = new Set<string>();
  for (const [id, center, lng] of owners) {
    const visit = pending.get(id)!;
    const neighbors = neighborhoods.get(center)!;
    const overlap = neighbors.every((old) => historic.has(old)) ? [center]
      : neighbors.filter((old) => historic.has(old) && intersection(cellPolygon(id, lng), cellPolygon(old, lng)).length);
    if (overlap.length) pending.delete(id);
    for (const old of overlap) {
      if (previousFootprint.has(id)) alreadyInside.add(old);
      const previous = observed.get(old);
      observed.set(old, { ...visit, last: Math.max(visit.last, previous?.last ?? 0),
        entries: Math.min(1, Math.max(visit.entries, previous?.entries ?? 0)), discover: false });
    }
  }
  for (const [id, visit] of observed) pending.set(id, { ...visit, entries: alreadyInside.has(id) ? 0 : visit.entries });
}

async function saveBatch(db: SQLiteDatabase, batch: Visits, daily: DailyTotals, discovered: string[]) {
  const candidates = batch.filter(([, visit]) => visit.discover).map(([id]) => id);
  const missing = candidates.length ? await db.getAllAsync<{ id: string }>(`
    SELECT pending.value AS id FROM json_each(?) pending
    LEFT JOIN cells existing ON existing.id = pending.value WHERE existing.id IS NULL`, JSON.stringify(candidates)) : [];
  const missingIds = new Set(missing.map(({ id }) => id));
  const inserts: unknown[][] = [];
  const updates: unknown[][] = [];
  let area = 0;

  for (const [id, visit] of batch) {
    if (missingIds.has(id)) {
      const cell = describeCell(id);
      discovered.push(id);
      area += cell.area;
      daily.discover(visit.first, cell.area);
      inserts.push([id, cell.latitude, cell.longitude, cell.area, spatialKey(cell), visit.first, visit.last, Math.max(1, visit.entries)]);
    } else {
      updates.push([id, visit.last, visit.entries]);
    }
  }
  if (inserts.length) await db.runAsync(`INSERT INTO cells
      (id, latitude, longitude, area, tile_key, first_discovered_at, last_visited_at, visits)
    SELECT value ->> 0, value ->> 1, value ->> 2, value ->> 3, value ->> 4, value ->> 5, value ->> 6, value ->> 7
    FROM json_each(?)`, JSON.stringify(inserts));
  if (updates.length) await db.runAsync(`UPDATE cells AS cell
    SET last_visited_at = MAX(COALESCE(cell.last_visited_at, 0), pending.value ->> 1),
      visits = cell.visits + (pending.value ->> 2)
    FROM json_each(?) pending WHERE cell.id = pending.value ->> 0`, JSON.stringify(updates));
  return area;
}

export async function saveCellVisits(db: SQLiteDatabase, pending: Map<string, PendingVisit>, daily: DailyTotals) {
  const newCells: string[] = [];
  const batch: Visits = [];
  let newArea = 0;
  // El JSON es passa com a paràmetre i es divideix perquè els lots siguin petits.
  for (const entry of pending) {
    batch.push(entry);
    if (batch.length === batchSize) {
      newArea += await saveBatch(db, batch, daily, newCells);
      batch.length = 0;
    }
  }
  if (batch.length) newArea += await saveBatch(db, batch, daily, newCells);
  return { newCells, newArea };
}
