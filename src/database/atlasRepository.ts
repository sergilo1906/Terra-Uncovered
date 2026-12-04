// Centralitza les consultes de l'atles, les rutes, els marcadors i els objectius.
import { markerCategories, type Bounds, type Coordinate, type ExplorationScope, type GoalPeriod, type MarkerCategory,
  type PersonalGoal, type RoutePoint, type SavedMarker, type Trip } from '../types/exploration';
import { experienceForArea } from '../services/achievements';
import { wrapLongitude } from '../utils/geo';
import { validGoal } from '../utils/goals';
import { database, withFreshDatabase, write } from './database';
import { readSnapshot } from './transaction';
import type { SQLiteDatabase } from 'expo-sqlite';

export async function getPeriodTotals(scope: ExplorationScope, from: string, to: string, connection?: SQLiteDatabase) {
  const totals = await (connection ?? await database(scope)).getFirstAsync<{ area: number; meters: number; days: number; durationMs: number; trips: number }>(`
    SELECT COALESCE(SUM(area), 0) AS area, COALESCE(SUM(meters), 0) AS meters,
      COALESCE(SUM(observed), 0) AS days, COALESCE(SUM(duration_ms), 0) AS durationMs,
      (SELECT COUNT(*) FROM expedition_archive WHERE finished_day >= ? AND finished_day < ?) AS trips
    FROM daily_exploration WHERE day >= ? AND day < ?`, from, to, from, to);
  if (!totals) throw new Error('Missing period totals.');
  return totals;
}

export async function getDailyAreas(scope: ExplorationScope, from: string, to: string, connection?: SQLiteDatabase) {
  return (connection ?? await database(scope)).getAllAsync<{ day: string; area: number }>(`
    SELECT day, area FROM daily_exploration WHERE day >= ? AND day < ? ORDER BY day`, from, to);
}

export async function listTripRoute(id: number, scope: ExplorationScope) {
  return (await database(scope)).getAllAsync<RoutePoint>(`
    SELECT timestamp, latitude, longitude, segment FROM route_points WHERE trip_id = ? ORDER BY timestamp`, id);
}

// L'exportació llegeix una ruta estable en blocs petits. L'índex (trip_id, timestamp) evita repassar els punts anteriors.
export function readTripRoutePages(id: number, scope: ExplorationScope, consume: (points: RoutePoint[]) => Promise<void>) {
  const pageSize = 1_024;
  return withFreshDatabase((connection) => readSnapshot(connection, async (db) => {
    let after = -Number.MAX_SAFE_INTEGER;
    for (;;) {
      const points = await db.getAllAsync<RoutePoint>(`
        SELECT timestamp, latitude, longitude, segment FROM route_points
        WHERE trip_id = ? AND timestamp > ? ORDER BY timestamp LIMIT ?`, id, after, pageSize);
      if (!points.length) return;
      await consume(points);
      if (points.length < pageSize) return;
      after = points[points.length - 1].timestamp;
    }
  }), scope);
}

// Conservem els extrems de cada tram, fins i tot si és massa curt per al mostreig global.
// La mida és orientativa: els talls de senyal poden requerir més punts.
export async function listTripPreview(id: number, scope: ExplorationScope, sampleSize = 48) {
  if (!Number.isSafeInteger(sampleSize) || sampleSize < 1) throw new Error('Invalid route sample size.');
  return (await database(scope)).getAllAsync<RoutePoint>(`
    WITH numbered AS (
      SELECT timestamp, latitude, longitude, segment,
        ROW_NUMBER() OVER (ORDER BY timestamp) AS position,
        LAG(segment) OVER (ORDER BY timestamp) AS previous_segment,
        LEAD(segment) OVER (ORDER BY timestamp) AS next_segment
      FROM route_points WHERE trip_id = ?
    ), total AS (
      SELECT COUNT(*) AS length FROM route_points WHERE trip_id = ?
    )
    SELECT timestamp, latitude, longitude, segment FROM numbered CROSS JOIN total
    WHERE previous_segment IS NULL OR next_segment IS NULL
      OR previous_segment <> segment OR next_segment <> segment
      OR (position - 1) % MAX(1, (length + ? - 1) / ?) = 0
    ORDER BY timestamp`, id, id, sampleSize, sampleSize);
}

export function updateTripEntry(id: number, title: string, notes: string, scope: ExplorationScope) {
  if (title.length > 72 || notes.length > 5_000) throw new Error('Invalid expedition notes.');
  return write((db) => db.runAsync('UPDATE trips SET title = ?, notes = ? WHERE id = ?', title.trim() || null, notes.trim(), id), scope);
}

export function deleteTripEntry(id: number, scope: ExplorationScope) {
  // SQLite esborra la ruta i les fotos. La boira, el passaport i els totals tenen registres propis.
  return write(async (db) => {
    await db.execAsync('PRAGMA secure_delete = ON');
    return db.runAsync('DELETE FROM trips WHERE id = ? AND ended_at IS NOT NULL', id);
  }, scope);
}

export async function listTripPhotos(id: number, scope: ExplorationScope) {
  return (await database(scope)).getAllAsync<{ id: number; base64: string }>(
    'SELECT id, base64 FROM trip_photos WHERE trip_id = ? ORDER BY id', id);
}

export function saveTripPhoto(id: number, base64: string, scope: ExplorationScope) {
  if (!base64.length || base64.length > 1_400_000) throw new Error('Unusable photo.');
  return write((db) => db.runAsync(`INSERT INTO trip_photos (trip_id, base64)
    SELECT ?, ? WHERE (SELECT COUNT(*) FROM trip_photos WHERE trip_id = ?) < 4`, id, base64, id), scope);
}

export function deleteTripPhoto(trip: number, photo: number, scope: ExplorationScope) {
  return write(async (db) => {
    await db.execAsync('PRAGMA secure_delete = ON');
    return db.runAsync('DELETE FROM trip_photos WHERE trip_id = ? AND id = ?', trip, photo);
  }, scope);
}

export function getTripRewards(trip: Trip & { endedAt: number }, scope: ExplorationScope) {
  return withFreshDatabase((connection) => readSnapshot(connection, async (db) => {
    const badges = await db.getAllAsync<{ id: string }>(`SELECT id FROM achievements a WHERE unlocked_at BETWEEN ? AND ?
      AND NOT EXISTS (SELECT 1 FROM trips t WHERE t.id <> ? AND t.started_at <= a.unlocked_at
        AND (t.ended_at IS NULL OR t.ended_at >= a.unlocked_at)) ORDER BY unlocked_at, id`, trip.startedAt, trip.endedAt, trip.id);
    if (!trip.newCells) return { badges: badges.map(({ id }) => id), xp: 0 };
    const totals = await db.getFirstAsync<{ after: number; during: number; area: number }>(`SELECT
      COALESCE(SUM(CASE WHEN first_discovered_at > ? THEN area ELSE 0 END), 0) AS after,
      COALESCE(SUM(CASE WHEN first_discovered_at <= ? THEN area ELSE 0 END), 0) AS during,
      (SELECT area FROM statistics WHERE id = 1) AS area
      FROM cells WHERE first_discovered_at >= ?`, trip.endedAt, trip.endedAt, trip.startedAt);
    // Els viatges antics poden tenir cel·les sense data. Només calculem XP si quadra tota la superfície del viatge.
    const confirmed = totals && trip.areaCells === trip.newCells &&
      Math.abs(totals.during - trip.newArea) < 0.0001 && totals.area - totals.after >= trip.newArea - 0.0001;
    const xp = confirmed ? experienceForArea(totals.area - totals.after)
      - experienceForArea(totals.area - totals.after - totals.during) : undefined;
    return { badges: badges.map(({ id }) => id), xp };
  }), scope);
}

const markerFields = 'SELECT id, name, category, latitude, longitude FROM markers';

export async function listMarkers(scope: ExplorationScope, bounds?: Bounds) {
  const db = await database(scope);
  if (!bounds) return db.getAllAsync<SavedMarker>(`${markerFields} ORDER BY created_at DESC, id DESC`);
  // Consultem la finestra visible i admetem les dues bandes si la vista travessa els 180 graus.
  const { south, north } = bounds;
  const west = wrapLongitude(bounds.west), east = wrapLongitude(bounds.east);
  if (bounds.east - bounds.west >= 360) return db.getAllAsync<SavedMarker>(`${markerFields} WHERE latitude BETWEEN ? AND ?`, south, north);
  const range = west <= east ? 'longitude BETWEEN ? AND ?' : '(longitude >= ? OR longitude <= ?)';
  return db.getAllAsync<SavedMarker>(`${markerFields} WHERE latitude BETWEEN ? AND ? AND ${range}`, south, north, west, east);
}

export async function getMarker(scope: ExplorationScope, id: number) {
  return (await database(scope)).getFirstAsync<SavedMarker>(`${markerFields} WHERE id = ?`, id);
}

export function saveMarker(scope: ExplorationScope, marker: Coordinate & { id?: number; name: string; category: MarkerCategory }) {
  const name = marker.name.trim();
  if (!name || name.length > 72 || !markerCategories.includes(marker.category) || !Number.isFinite(marker.latitude) || Math.abs(marker.latitude) > 90 ||
    !Number.isFinite(marker.longitude) || Math.abs(marker.longitude) > 180) {
    throw new Error('Invalid place marker.');
  }
  return write((db) => marker.id === undefined
    ? db.runAsync('INSERT INTO markers (name, category, latitude, longitude, created_at) VALUES (?, ?, ?, ?, ?)',
      name, marker.category, marker.latitude, marker.longitude, Date.now())
    : db.runAsync('UPDATE markers SET name = ?, category = ? WHERE id = ?', name, marker.category, marker.id), scope);
}

export function removeMarker(scope: ExplorationScope, id: number) {
  return write(async (db) => {
    await db.execAsync('PRAGMA secure_delete = ON');
    return db.runAsync('DELETE FROM markers WHERE id = ?', id);
  }, scope);
}

export async function listGoals(scope: ExplorationScope) {
  return (await database(scope)).getAllAsync<PersonalGoal>('SELECT period, metric, target FROM personal_goals ORDER BY period');
}

export function saveGoal(scope: ExplorationScope, goal: PersonalGoal) {
  if (!validGoal(goal)) {
    throw new Error('Invalid personal goal.');
  }
  return write((db) => db.runAsync(`INSERT INTO personal_goals (period, metric, target) VALUES (?, ?, ?)
    ON CONFLICT(period) DO UPDATE SET metric = excluded.metric, target = excluded.target`, goal.period, goal.metric, goal.target), scope);
}

export function removeGoal(scope: ExplorationScope, period: GoalPeriod) {
  return write((db) => db.runAsync('DELETE FROM personal_goals WHERE period = ?', period), scope);
}
