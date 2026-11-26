// Centralitza les consultes de l'atles, les rutes, els marcadors i els objectius.
import type { Coordinate, ExplorationScope, GoalPeriod, MarkerCategory, PersonalGoal, ProgressStats, RoutePoint, SavedMarker, VisitedPlace } from '../types/exploration';
import { progressQuery } from './achievements';
import { database, write } from './database';

export async function getProgressStats(scope: ExplorationScope) {
  const stats = await (await database(scope)).getFirstAsync<ProgressStats>(progressQuery);
  if (!stats) throw new Error('Missing exploration statistics.');
  return stats;
}

export async function getPeriodTotals(scope: ExplorationScope, from: string, to: string) {
  const totals = await (await database(scope)).getFirstAsync<{ area: number; meters: number; days: number; durationMs: number }>(`
    SELECT COALESCE(SUM(area), 0) AS area, COALESCE(SUM(meters), 0) AS meters,
      COALESCE(SUM(observed), 0) AS days, COALESCE(SUM(duration_ms), 0) AS durationMs
    FROM daily_exploration WHERE day >= ? AND day < ?`, from, to);
  if (!totals) throw new Error('Missing period totals.');
  return totals;
}

export async function listVisitedPlaces(scope: ExplorationScope) {
  return (await database(scope)).getAllAsync<VisitedPlace>(`
    SELECT kind, id, name_en AS nameEn, name_es AS nameEs FROM visited_places ORDER BY first_seen_at, id`);
}

export async function listTripRoute(id: number, scope: ExplorationScope) {
  return (await database(scope)).getAllAsync<RoutePoint>(`
    SELECT timestamp, latitude, longitude, segment FROM route_points WHERE trip_id = ? ORDER BY timestamp`, id);
}

export function updateTripEntry(id: number, title: string, notes: string, scope: ExplorationScope) {
  return write((db) => db.runAsync('UPDATE trips SET title = ?, notes = ? WHERE id = ?', title.trim() || null, notes.trim(), id), scope);
}

export async function listMarkers(scope: ExplorationScope) {
  return (await database(scope)).getAllAsync<SavedMarker>('SELECT id, name, category, latitude, longitude FROM markers ORDER BY created_at DESC, id DESC');
}

export function saveMarker(scope: ExplorationScope, marker: Coordinate & { id?: number; name: string; category: MarkerCategory }) {
  const name = marker.name.trim();
  if (!name || !Number.isFinite(marker.latitude) || Math.abs(marker.latitude) > 90 || !Number.isFinite(marker.longitude) || Math.abs(marker.longitude) > 180) {
    throw new Error('Invalid place marker.');
  }
  return write((db) => marker.id === undefined
    ? db.runAsync('INSERT INTO markers (name, category, latitude, longitude, created_at) VALUES (?, ?, ?, ?, ?)',
      name, marker.category, marker.latitude, marker.longitude, Date.now())
    : db.runAsync('UPDATE markers SET name = ?, category = ? WHERE id = ?', name, marker.category, marker.id), scope);
}

export function removeMarker(scope: ExplorationScope, id: number) {
  return write((db) => db.runAsync('DELETE FROM markers WHERE id = ?', id), scope);
}

export async function listGoals(scope: ExplorationScope) {
  return (await database(scope)).getAllAsync<PersonalGoal>('SELECT period, metric, target FROM personal_goals ORDER BY period');
}

export function saveGoal(scope: ExplorationScope, goal: PersonalGoal) {
  if (!Number.isFinite(goal.target) || goal.target <= 0) throw new Error('Invalid personal goal.');
  return write((db) => db.runAsync(`INSERT INTO personal_goals (period, metric, target) VALUES (?, ?, ?)
    ON CONFLICT(period) DO UPDATE SET metric = excluded.metric, target = excluded.target`, goal.period, goal.metric, goal.target), scope);
}

export function removeGoal(scope: ExplorationScope, period: GoalPeriod) {
  return write((db) => db.runAsync('DELETE FROM personal_goals WHERE period = ?', period), scope);
}
