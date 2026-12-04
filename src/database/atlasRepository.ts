// Centralitza les consultes de l'atles, les rutes, els marcadors i els objectius.
import { markerCategories, type Bounds, type Coordinate, type ExplorationScope, type GoalPeriod, type MarkerCategory,
  type PersonalGoal, type RoutePoint, type SavedMarker } from '../types/exploration';
import { wrapLongitude } from '../utils/geo';
import { validGoal } from '../utils/goals';
import { database, write } from './database';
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

export async function getTripRewards(trip: { startedAt: number; endedAt: number; newArea: number }, scope: ExplorationScope) {
  const db = await database(scope);
  const [badges, total] = await Promise.all([
    db.getAllAsync<{ id: string }>('SELECT id FROM achievements WHERE unlocked_at BETWEEN ? AND ? ORDER BY unlocked_at, id',
      trip.startedAt, trip.endedAt),
    // El resum acabat de tancar només necessita el total. Per a un d'antic, restem el terreny posterior.
    db.getFirstAsync<{ area: number }>(`SELECT area - COALESCE(
      (SELECT SUM(area) FROM cells WHERE first_discovered_at > ?), 0) AS area FROM statistics WHERE id = 1`, trip.endedAt),
  ]);
  return { badges: badges.map(({ id }) => id), area: Math.max(trip.newArea, total?.area ?? 0) };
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
