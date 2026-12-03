// Reaprofita les petjades GPS permanents i assigna només els metres nous als límits confirmats.
import type { SQLiteDatabase } from 'expo-sqlite';
import { geographyManifest, worldZones } from '../geography/catalog';
import { locateTerritories } from '../geography/locate';
import { currentCatalogId, type GeographicMatch } from '../geography/model';
import type { ExplorationScope } from '../types/exploration';
import { interpolateOnSphere } from '../exploration/sphere';
import { alreadyTraveled, nearbyBuckets, splitDistance, type Line } from '../unlock/distance';
import { database, write } from './database';

type Stroke = { trip_id: number; timestamp: number; latitude: number; longitude: number; origin_lat: number | null; origin_lng: number | null };
type SavedLine = { from_lat: number; from_lon: number; to_lat: number; to_lon: number };
type PendingLine = SavedLine & { id: number; timestamp: number; mm: number; pending: string | null; credited_zone: string | null };
const strokeBatch = 12;
const locationBatch = 48;
const singleZones = new Map<string, string>();

function line(row: SavedLine): Line {
  return { from: { latitude: row.from_lat, longitude: row.from_lon }, to: { latitude: row.to_lat, longitude: row.to_lon } };
}

export async function captureNewDistance(scope: ExplorationScope) {
  return write(async (db) => {
    const cursor = (await db.getFirstAsync<{ trip: number; timestamp: number }>('SELECT trip,timestamp FROM unlock_distance WHERE id=1'))!;
    const rows = await db.getAllAsync<Stroke>(`SELECT trip_id,timestamp,latitude,longitude,origin_lat,origin_lng FROM territory_strokes
      WHERE (trip_id,timestamp)>(?,?) ORDER BY trip_id,timestamp LIMIT ?`, cursor.trip, cursor.timestamp, strokeBatch);
    if (!rows.length) return false;
    let added = 0;
    for (const point of rows) {
      if (point.origin_lat === null || point.origin_lng === null) continue;
      const pieces = splitDistance({ latitude: point.origin_lat, longitude: point.origin_lng }, point);
      const buckets = nearbyBuckets(pieces);
      if (!buckets.length) continue;
      const nearby = await db.getAllAsync<SavedLine>(`SELECT from_lat,from_lon,to_lat,to_lon FROM unlock_lines
        WHERE bucket IN (${buckets.map(() => '?').join(',')})`, ...buckets);
      const history = nearby.map(line);
      const newLines = pieces.filter((piece) => piece.millimeters && !alreadyTraveled(piece, history));
      if (!newLines.length) continue;
      // Escrivim tot el pas junt. El següent pas ja veu aquests trams dins de la mateixa transacció.
      await db.runAsync(`INSERT INTO unlock_lines(bucket,timestamp,from_lat,from_lon,to_lat,to_lon,mm)
        VALUES ${newLines.map(() => '(?,?,?,?,?,?,?)').join(',')}`,
      ...newLines.flatMap(({ from, to, millimeters, bucket }) =>
        [bucket, point.timestamp, from.latitude, from.longitude, to.latitude, to.longitude, millimeters]));
      added += newLines.reduce((total, { millimeters }) => total + millimeters, 0);
    }
    const last = rows.at(-1)!;
    // El cursor es confirma amb els trams. Si la transacció es desfà, el lot es pot tornar a llegir.
    await db.runAsync('UPDATE unlock_distance SET trip=?,timestamp=?,millimeters=millimeters+? WHERE id=1', last.trip_id, last.timestamp, added);
    return rows.length === strokeBatch;
  }, scope);
}

type Credit = Map<string, { mm: number; last: number }>;

async function attribute(db: SQLiteDatabase, credits: Credit, point: PendingLine, match: GeographicMatch, worldZone?: string) {
  const country = match.ambiguousKinds.includes('country') ? null : match.country;
  const pending = match.status === 'missing-detail' && country && geographyManifest.packs[country.country] ? country.country : '';
  if (point.pending && pending === point.pending) return;
  // La mateixa mostra pot arribar a dos contextos de GPS. Un canvi de fase només s'aplica una vegada.
  const updated = await db.runAsync('UPDATE unlock_lines SET pending=?,credited_zone=COALESCE(?,credited_zone) WHERE id=? AND timestamp=? AND pending IS ?',
    pending, worldZone ?? null, point.id, point.timestamp, point.pending);
  if (!updated.changes || !country || (point.pending && point.pending !== country.country)) return;
  const canonical = (id: string) => currentCatalogId(id, geographyManifest.equivalences);
  const alreadyCredited = point.credited_zone && canonical(point.credited_zone);
  const ids = match.territories.map(({ id }) => canonical(id)).filter((id) => id !== alreadyCredited);
  if (!point.pending) {
    ids.push(country.id);
    if (worldZone) ids.push(worldZone);
  }
  for (const territory of new Set(ids)) {
    const prior = credits.get(territory);
    credits.set(territory, { mm: (prior?.mm ?? 0) + point.mm, last: Math.max(prior?.last ?? 0, point.timestamp) });
  }
}

export async function attributeNewDistance(scope: ExplorationScope, country?: string) {
  const db = await database(scope);
  const rows = await db.getAllAsync<PendingLine>(`SELECT * FROM unlock_lines WHERE ${country ? "pending=? AND pending<>''" : 'pending IS NULL'}
    ORDER BY id LIMIT ?`, ...(country ? [country, locationBatch] : [locationBatch]));
  const attributed: { point: PendingLine; match: GeographicMatch; worldZone?: string }[] = [];
  for (const point of rows) {
    const { from, to } = line(point);
    const center = interpolateOnSphere(from, to, .5);
    // Només assignem un tros quan el centre queda prou lluny de la frontera tenint en compte el marge del GPS.
    const match = await locateTerritories({ ...center, accuracy: 22, timestamp: point.timestamp });
    if (match.status === 'unavailable' || (country && match.status === 'missing-detail')) break;
    const code = match.country?.country;
    let worldZone: string | undefined;
    if (match.status === 'missing-detail' && code && match.country?.detail.zones === 1) {
      worldZone = singleZones.get(code) ?? (await worldZones(code))?.[0]?.id;
      if (worldZone) singleZones.set(code, worldZone);
    }
    attributed.push({ point, match, worldZone });
  }
  if (attributed.length) await write(async (transaction) => {
    const credits: Credit = new Map();
    for (const { point, match, worldZone } of attributed) await attribute(transaction, credits, point, match, worldZone);
    // Un lot escriu una sola vegada el total de cada territori afectat, juntament amb les marques de processament.
    for (const [territory, { mm, last }] of credits) {
      await transaction.runAsync(`INSERT INTO unlock_totals VALUES(?,?) ON CONFLICT(territory) DO UPDATE SET mm=unlock_totals.mm+excluded.mm`, territory, mm);
      await transaction.runAsync(`INSERT INTO unlock_dirty(territory,observed_at) VALUES(?,?)
        ON CONFLICT(territory) DO UPDATE SET observed_at=MAX(unlock_dirty.observed_at,excluded.observed_at),country=NULL`, territory, last);
    }
  }, scope);
  return attributed.length === locationBatch;
}

export async function totalNewDistance(scope: ExplorationScope) {
  return (await (await database(scope)).getFirstAsync<{ mm: number }>('SELECT millimeters AS mm FROM unlock_distance WHERE id=1'))?.mm ?? 0;
}
