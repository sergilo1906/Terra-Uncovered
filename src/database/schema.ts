// Crea les taules i actualitza les bases antigues sense perdre el progrés.
import type { SQLiteDatabase } from 'expo-sqlite';
import { spatialKey } from '../utils/spatialTiles';
import { saveEarnedAchievements } from './achievements';
import { progressSchema, restoreProgress } from './progressMigration';
import { atomicWrite } from './transaction';

const initialSchema = `
  CREATE TABLE IF NOT EXISTS preferences (
    key TEXT PRIMARY KEY NOT NULL,
    value TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS trips (
    id INTEGER PRIMARY KEY,
    title TEXT,
    started_at INTEGER NOT NULL,
    ended_at INTEGER,
    mode TEXT NOT NULL CHECK (mode IN ('foreground', 'background')),
    meters REAL NOT NULL DEFAULT 0,
    new_cells INTEGER NOT NULL DEFAULT 0,
    last_lat REAL,
    last_lng REAL,
    last_accuracy REAL,
    last_time INTEGER
  );
  CREATE UNIQUE INDEX IF NOT EXISTS one_open_trip ON trips((1)) WHERE ended_at IS NULL;
  CREATE TABLE IF NOT EXISTS cells (
    id TEXT PRIMARY KEY NOT NULL,
    latitude REAL NOT NULL,
    longitude REAL NOT NULL,
    area REAL NOT NULL
  );
  CREATE INDEX IF NOT EXISTS cells_position ON cells(latitude, longitude);
`;

const visitColumns = `
  ALTER TABLE cells ADD COLUMN first_discovered_at INTEGER;
  ALTER TABLE cells ADD COLUMN last_visited_at INTEGER;
  ALTER TABLE cells ADD COLUMN visits INTEGER NOT NULL DEFAULT 1;
  ALTER TABLE cells ADD COLUMN tile_key TEXT NOT NULL DEFAULT '';
  ALTER TABLE trips ADD COLUMN anchor_lat REAL;
  ALTER TABLE trips ADD COLUMN anchor_lng REAL;
  ALTER TABLE trips ADD COLUMN anchor_accuracy REAL;
  ALTER TABLE trips ADD COLUMN footprint TEXT NOT NULL DEFAULT '[]';
`;

const trackingSchema = `
  ALTER TABLE trips ADD COLUMN profile TEXT NOT NULL DEFAULT 'foreground' CHECK (profile IN ('foreground', 'background', 'battery'));
  ALTER TABLE trips ADD COLUMN paused_at INTEGER;
  ALTER TABLE trips ADD COLUMN recording_since INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE trips ADD COLUMN segment INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE trips ADD COLUMN task_error_at INTEGER;
  UPDATE trips SET profile = mode, recording_since = started_at;
  CREATE UNIQUE INDEX IF NOT EXISTS one_open_trip ON trips((1)) WHERE ended_at IS NULL;
  CREATE INDEX trips_started_at ON trips(started_at DESC);
  CREATE INDEX trips_last_time ON trips(last_time DESC) WHERE last_time IS NOT NULL;

  CREATE TABLE route_points (
    trip_id INTEGER NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
    timestamp INTEGER NOT NULL,
    latitude REAL NOT NULL,
    longitude REAL NOT NULL,
    accuracy REAL NOT NULL,
    segment INTEGER NOT NULL,
    PRIMARY KEY (trip_id, timestamp)
  ) WITHOUT ROWID;
  CREATE TABLE statistics (
    id INTEGER PRIMARY KEY CHECK (id = 1), cells INTEGER NOT NULL, area REAL NOT NULL,
    meters REAL NOT NULL, trips INTEGER NOT NULL, longest REAL NOT NULL
  );
  INSERT INTO statistics SELECT 1, (SELECT COUNT(*) FROM cells), (SELECT COALESCE(SUM(area), 0) FROM cells),
    COALESCE(SUM(meters), 0), COUNT(ended_at), COALESCE(MAX(meters), 0) FROM trips;
  CREATE TRIGGER count_new_cell AFTER INSERT ON cells BEGIN
    UPDATE statistics SET cells = cells + 1, area = area + NEW.area WHERE id = 1;
  END;
  CREATE TRIGGER count_removed_cell AFTER DELETE ON cells BEGIN
    UPDATE statistics SET cells = cells - 1, area = CASE WHEN cells = 1 THEN 0 ELSE area - OLD.area END WHERE id = 1;
  END;
  CREATE TRIGGER count_trip_progress AFTER UPDATE OF meters, ended_at ON trips BEGIN
    UPDATE statistics SET meters = meters + (NEW.meters - OLD.meters),
      longest = MAX(longest, NEW.meters), trips = trips + (NEW.ended_at IS NOT NULL) - (OLD.ended_at IS NOT NULL)
      WHERE id = 1;
  END;
  CREATE TABLE achievements (id TEXT PRIMARY KEY NOT NULL, unlocked_at INTEGER);
  CREATE TABLE markers (
    id INTEGER PRIMARY KEY, name TEXT NOT NULL, created_at INTEGER NOT NULL,
    latitude REAL NOT NULL CHECK (latitude BETWEEN -90 AND 90),
    longitude REAL NOT NULL CHECK (longitude BETWEEN -180 AND 180)
  );
  CREATE INDEX markers_created_at ON markers(created_at DESC);
  INSERT OR IGNORE INTO preferences (key, value)
    SELECT 'trackingProfile', CASE value WHEN 'true' THEN 'background' ELSE 'foreground' END
    FROM preferences WHERE key = 'background';
  DELETE FROM preferences WHERE key = 'background';
`;

export async function migrate(db: SQLiteDatabase) {
  await db.execAsync('PRAGMA busy_timeout = 2500; PRAGMA journal_mode = WAL');
  await atomicWrite(db, async (transaction) => {
    const row = await transaction.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
    const version = row?.user_version ?? 0;
    if (version >= 4) return;
    if (version === 0) await transaction.execAsync(initialSchema);
    if (version < 2) {
      await transaction.execAsync(visitColumns);
      let cursor = 0;
      for (;;) {
        const batch = await transaction.getAllAsync<{ rowid: number; latitude: number; longitude: number }>(
          'SELECT rowid, latitude, longitude FROM cells WHERE rowid > ? ORDER BY rowid LIMIT 256', cursor,
        );
        if (!batch.length) break;
        for (const cell of batch) {
          await transaction.runAsync('UPDATE cells SET tile_key = ? WHERE rowid = ?', spatialKey(cell), cell.rowid);
        }
        cursor = batch[batch.length - 1].rowid;
      }
      await transaction.execAsync('CREATE INDEX cells_tile_key ON cells(tile_key)');
    }
    if (version < 3) await transaction.execAsync(trackingSchema);
    await transaction.execAsync(progressSchema);
    if (version > 0) await restoreProgress(transaction);
    await saveEarnedAchievements(transaction, null);
    await transaction.execAsync('PRAGMA user_version = 4');
  });
}
