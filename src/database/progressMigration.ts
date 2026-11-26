// Afegeix les dades de progrés i recupera només el que ja estava documentat a les rutes antigues.
import type { SQLiteDatabase } from 'expo-sqlite';
import { MAX_SIGNAL_GAP_MS } from '../exploration/config';
import type { RoutePoint } from '../types/exploration';
import { distanceMeters } from '../utils/geo';
import { DailyTotals } from './daily';
import { PlaceVisits } from './visits';

export const progressSchema = `
  ALTER TABLE trips ADD COLUMN notes TEXT NOT NULL DEFAULT '';
  ALTER TABLE trips ADD COLUMN new_area REAL NOT NULL DEFAULT 0;
  ALTER TABLE trips ADD COLUMN area_cells INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE trips ADD COLUMN duration_ms INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE markers ADD COLUMN category TEXT NOT NULL DEFAULT 'other'
    CHECK (category IN ('home', 'favorite', 'viewpoint', 'nature', 'restaurant', 'historic', 'other'));
  UPDATE statistics SET trips = (SELECT COUNT(*) FROM trips WHERE ended_at IS NOT NULL AND last_time IS NOT NULL) WHERE id = 1;
  DROP TRIGGER count_trip_progress;
  CREATE TRIGGER count_trip_progress AFTER UPDATE OF meters, ended_at, last_time ON trips BEGIN
    UPDATE statistics SET meters = meters + (NEW.meters - OLD.meters), longest = MAX(longest, NEW.meters),
      trips = trips + (NEW.ended_at IS NOT NULL AND NEW.last_time IS NOT NULL)
        - (OLD.ended_at IS NOT NULL AND OLD.last_time IS NOT NULL) WHERE id = 1;
  END;
  CREATE INDEX cells_first_discovered ON cells(first_discovered_at) WHERE first_discovered_at IS NOT NULL;
  CREATE TABLE daily_exploration (
    day TEXT PRIMARY KEY NOT NULL, meters REAL NOT NULL, area REAL NOT NULL,
    duration_ms INTEGER NOT NULL, observed INTEGER NOT NULL CHECK (observed IN (0, 1))
  ) WITHOUT ROWID;
  CREATE TABLE visited_places (
    kind TEXT NOT NULL CHECK (kind IN ('country', 'city')), id TEXT NOT NULL,
    name_en TEXT NOT NULL, name_es TEXT NOT NULL, first_seen_at INTEGER NOT NULL,
    PRIMARY KEY (kind, id)
  ) WITHOUT ROWID;
  CREATE TABLE personal_goals (
    period TEXT PRIMARY KEY NOT NULL CHECK (period IN ('day', 'week')),
    metric TEXT NOT NULL CHECK (metric IN ('meters', 'area')), target REAL NOT NULL CHECK (target > 0)
  ) WITHOUT ROWID;
`;

export async function restoreProgress(db: SQLiteDatabase) {
  const daily = new DailyTotals();
  const visits = new PlaceVisits();
  const duration = new Map<number, number>();
  type HistoricalPoint = RoutePoint & { tripId: number };
  let previous: HistoricalPoint | undefined;
  for (;;) {
    const points: HistoricalPoint[] = await db.getAllAsync(`SELECT trip_id AS tripId, timestamp, latitude, longitude, segment
      FROM route_points WHERE (trip_id, timestamp) > (?, ?) ORDER BY trip_id, timestamp LIMIT 512`,
    previous?.tripId ?? 0, previous?.timestamp ?? 0);
    if (!points.length) break;
    for (const point of points) {
      const linked = previous?.tripId === point.tripId && previous.segment === point.segment ? previous : undefined;
      const elapsed = linked ? point.timestamp - linked.timestamp : 0;
      const confirmed = elapsed <= MAX_SIGNAL_GAP_MS ? elapsed : 0;
      daily.recordFix(point.timestamp, linked?.timestamp ?? null, linked ? distanceMeters(linked, point) : 0, confirmed);
      if (confirmed) duration.set(point.tripId, (duration.get(point.tripId) ?? 0) + confirmed);
      await visits.record(db, point, point.timestamp);
      previous = point;
    }
  }

  let lastTrip = 0;
  for (;;) {
    const fixes = await db.getAllAsync<{ id: number; timestamp: number; latitude: number; longitude: number }>(`
      SELECT t.id, last_time AS timestamp, last_lat AS latitude, last_lng AS longitude FROM trips t
      WHERE t.id > ? AND last_time IS NOT NULL AND last_lat IS NOT NULL ORDER BY t.id LIMIT 512`, lastTrip);
    if (!fixes.length) break;
    for (const point of fixes) {
      daily.recordFix(point.timestamp, null, 0, 0);
      await visits.record(db, point, point.timestamp);
      lastTrip = point.id;
    }
  }
  let lastCell = 0;
  for (;;) {
    const cells = await db.getAllAsync<{ rowid: number; timestamp: number; area: number }>(`
      SELECT rowid, first_discovered_at AS timestamp, area FROM cells
      WHERE rowid > ? AND first_discovered_at IS NOT NULL ORDER BY rowid LIMIT 512`, lastCell);
    if (!cells.length) break;
    for (const cell of cells) {
      daily.discover(cell.timestamp, cell.area);
      lastCell = cell.rowid;
    }
  }

  await db.execAsync(`UPDATE trips AS t SET (new_area, area_cells) = (
    SELECT COALESCE(SUM(c.area), 0), COUNT(*) FROM cells c
    WHERE c.first_discovered_at BETWEEN t.started_at AND t.last_time
    AND NOT EXISTS (SELECT 1 FROM trips AS other WHERE other.id <> t.id
      AND c.first_discovered_at BETWEEN other.started_at AND other.last_time)
  ) WHERE new_cells > 0;
  UPDATE trips SET new_area = 0, area_cells = 0 WHERE area_cells > new_cells`);
  for (const [id, milliseconds] of duration) await db.runAsync('UPDATE trips SET duration_ms = ? WHERE id = ?', milliseconds, id);
  await daily.save(db);
}
