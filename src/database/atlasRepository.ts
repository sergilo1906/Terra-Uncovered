// Centralitza les consultes de l'atles, les rutes, els marcadors i els objectius.
import type { Coordinate, ExplorationScope, GoalPeriod, MarkerCategory, PersonalGoal, ProgressStats, RoutePoint, SavedMarker } from '../types/exploration';
import { progressQuery } from './achievements';
import { database, write } from './database';

export async function getProgressStats(scope: ExplorationScope) {
  const stats = await (await database(scope)).getFirstAsync<ProgressStats>(progressQuery);
  if (!stats) throw new Error('Missing exploration statistics.');
  return stats;
}

export async function getPeriodTotals(scope: ExplorationScope, from: string, to: string) {
  const totals = await (await database(scope)).getFirstAsync<{ area: number; meters: number; days: number; durationMs: number; trips: number }>(`
    SELECT COALESCE(SUM(area), 0) AS area, COALESCE(SUM(meters), 0) AS meters,
      COALESCE(SUM(observed), 0) AS days, COALESCE(SUM(duration_ms), 0) AS durationMs,
      (SELECT COUNT(*) FROM expedition_archive WHERE finished_day >= ? AND finished_day < ?) AS trips
    FROM daily_exploration WHERE day >= ? AND day < ?`, from, to, from, to);
  if (!totals) throw new Error('Missing period totals.');
  return totals;
}

export async function getDailyAreas(scope: ExplorationScope, from: string, to: string) {
  return (await database(scope)).getAllAsync<{ day: string; area: number }>(`
    SELECT day, area FROM daily_exploration WHERE day >= ? AND day < ? ORDER BY day`, from, to);
}

export async function listTripRoute(id: number, scope: ExplorationScope) {
  return (await database(scope)).getAllAsync<RoutePoint>(`
    SELECT timestamp, latitude, longitude, segment FROM route_points WHERE trip_id = ? ORDER BY timestamp`, id);
}

// La miniatura conserva els talls de senyal i només carrega una mostra del recorregut.
export async function listTripPreview(id: number, scope: ExplorationScope, sampleSize = 48) {
  return (await database(scope)).getAllAsync<RoutePoint>(`
    WITH numbered AS (
      SELECT timestamp, latitude, longitude, segment,
        ROW_NUMBER() OVER (ORDER BY timestamp) AS position,
        COUNT(*) OVER () AS length
      FROM route_points WHERE trip_id = ?
    )
    SELECT timestamp, latitude, longitude, segment FROM numbered
    WHERE position = length OR (position - 1) % MAX(1, (length + ? - 1) / ?) = 0
    ORDER BY timestamp`, id, sampleSize, sampleSize);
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

export async function listMarkers(scope: ExplorationScope) {
  return (await database(scope)).getAllAsync<SavedMarker>('SELECT id, name, category, latitude, longitude FROM markers ORDER BY created_at DESC, id DESC');
}

export function saveMarker(scope: ExplorationScope, marker: Coordinate & { id?: number; name: string; category: MarkerCategory }) {
  const name = marker.name.trim();
  if (!name || name.length > 72 || !Number.isFinite(marker.latitude) || Math.abs(marker.latitude) > 90 ||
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
  if (!Number.isFinite(goal.target) || goal.target <= 0 || (goal.metric === 'trips' && !Number.isInteger(goal.target))) {
    throw new Error('Invalid personal goal.');
  }
  return write((db) => db.runAsync(`INSERT INTO personal_goals (period, metric, target) VALUES (?, ?, ?)
    ON CONFLICT(period) DO UPDATE SET metric = excluded.metric, target = excluded.target`, goal.period, goal.metric, goal.target), scope);
}

export function removeGoal(scope: ExplorationScope, period: GoalPeriod) {
  return write((db) => db.runAsync('DELETE FROM personal_goals WHERE period = ?', period), scope);
}
