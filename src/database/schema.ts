// Crea les taules i actualitza les bases antigues sense perdre el progrés.
import type { SQLiteDatabase } from 'expo-sqlite';
import { spatialKey } from '../utils/spatialTiles';
import { saveEarnedAchievements } from './achievements';
import { discoveryPresentationSchema } from './discoveryPresentationSchema';
import { LocalDataError } from './failures';
import { migratePassport } from './passportMigration';
import { progressSchema, restoreProgress } from './progressMigration';
import { atomicWrite } from './transaction';
import { standalonePresenceSchema, trackingQueueSchema } from './trackingSchema';
import { unlockSchema } from './unlockSchema';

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

const territorySchema = `
  ALTER TABLE route_points ADD COLUMN discovery_radius REAL;
  ALTER TABLE route_points ADD COLUMN origin_lat REAL;
  ALTER TABLE route_points ADD COLUMN origin_lng REAL;
  ALTER TABLE route_points ADD COLUMN fog_key TEXT;
  CREATE INDEX route_points_fog_key ON route_points(fog_key) WHERE fog_key IS NOT NULL;
  CREATE INDEX cells_legacy_tile_key ON cells(tile_key) WHERE substr(id, 2, 1) = 'b';
  UPDATE trips SET anchor_lat = NULL, anchor_lng = NULL, anchor_accuracy = NULL,
    footprint = '[]', segment = segment + 1 WHERE ended_at IS NULL AND anchor_lat IS NOT NULL;
`;

const geographicSchema = `
  CREATE TABLE geography_pending (
    trip_id INTEGER NOT NULL, timestamp INTEGER NOT NULL, country TEXT,
    PRIMARY KEY (trip_id, timestamp),
    CHECK (country IS NULL OR length(country) BETWEEN 2 AND 12)
  ) WITHOUT ROWID;
  CREATE INDEX geography_pending_country ON geography_pending(country, timestamp);
  CREATE TABLE geography_visits (
    territory_id TEXT PRIMARY KEY CHECK (length(territory_id) BETWEEN 4 AND 160),
    first_seen_at INTEGER NOT NULL CHECK (first_seen_at >= 0),
    last_seen_at INTEGER NOT NULL CHECK (last_seen_at >= first_seen_at),
    catalog_version INTEGER NOT NULL CHECK (catalog_version > 0)
  ) WITHOUT ROWID;
  CREATE TRIGGER queue_geography AFTER INSERT ON route_points WHEN NEW.accuracy IS NOT NULL BEGIN
    INSERT INTO geography_pending(trip_id, timestamp) VALUES (NEW.trip_id, NEW.timestamp);
  END;
  CREATE TRIGGER remove_geography_queue AFTER DELETE ON route_points BEGIN
    DELETE FROM geography_pending WHERE trip_id = OLD.trip_id AND timestamp = OLD.timestamp;
  END;
`;

const landmarkSchema = `
  ALTER TABLE trips ADD COLUMN poi_sampled_at INTEGER;
  CREATE TABLE poi_evidence (
    trip_id INTEGER NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
    timestamp INTEGER NOT NULL CHECK(timestamp >= 0), session INTEGER NOT NULL,
    latitude REAL NOT NULL CHECK(latitude BETWEEN -90 AND 90), longitude REAL NOT NULL CHECK(longitude BETWEEN -180 AND 180),
    accuracy REAL NOT NULL CHECK(accuracy BETWEEN 0 AND 22), speed REAL, altitude REAL, altitude_accuracy REAL, country TEXT,
    PRIMARY KEY(trip_id,timestamp)
  ) WITHOUT ROWID;
  CREATE INDEX poi_evidence_country ON poi_evidence(country,timestamp,trip_id);
  CREATE TABLE poi_candidates (
    place TEXT NOT NULL, trip_id INTEGER NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
    session INTEGER NOT NULL, first_at INTEGER NOT NULL, sample_at INTEGER NOT NULL, inside_at INTEGER NOT NULL,
    dwell INTEGER NOT NULL CHECK(dwell >= 0), samples INTEGER NOT NULL CHECK(samples >= 0),
    state TEXT NOT NULL CHECK(state IN ('inside','uncertain','outside')), counted INTEGER NOT NULL CHECK(counted IN (0,1)),
    latitude REAL NOT NULL, longitude REAL NOT NULL, accuracy REAL NOT NULL,
    PRIMARY KEY(place,trip_id)
  ) WITHOUT ROWID;
  CREATE INDEX poi_candidates_trip ON poi_candidates(trip_id,sample_at);
  CREATE TABLE poi_visits (
    place TEXT PRIMARY KEY, name_en TEXT NOT NULL, name_es TEXT NOT NULL, category TEXT NOT NULL,
    first_at INTEGER NOT NULL, last_at INTEGER NOT NULL CHECK(last_at >= first_at), dwell INTEGER NOT NULL CHECK(dwell >= 0),
    visits INTEGER NOT NULL CHECK(visits >= 1), territories TEXT NOT NULL, version INTEGER NOT NULL CHECK(version >= 1)
  ) WITHOUT ROWID;
  CREATE TABLE poi_events (
    place TEXT PRIMARY KEY REFERENCES poi_visits(place) ON DELETE CASCADE,
    discovered_at INTEGER NOT NULL, shown INTEGER NOT NULL DEFAULT 0 CHECK(shown IN (0,1))
  ) WITHOUT ROWID;
`;

export const currentSchemaVersion = 16;

export async function migrate(db: SQLiteDatabase, target = currentSchemaVersion) {
  await db.execAsync('PRAGMA busy_timeout = 2500; PRAGMA journal_mode = WAL');
  await atomicWrite(db, async (transaction) => {
    const row = await transaction.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
    const version = row?.user_version ?? 0;
    if (version > target) throw new LocalDataError('databaseNewer');
    if (version === target) return;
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
    }
    if (version < 3) await transaction.execAsync(trackingSchema);
    if (version < 4) {
      await transaction.execAsync(progressSchema);
      if (version > 0) await restoreProgress(transaction);
    }
    if (version < 5) await transaction.execAsync(territorySchema);
    if (version < 6) {
      await migratePassport(transaction);
      await saveEarnedAchievements(transaction, null);
    }
    if (target === 6) {
      await transaction.execAsync('PRAGMA user_version = 6');
      return;
    }
    // La boira ja utilitza l'índex parcial de cel·les antigues. SQLite reutilitza les pàgines alliberades.
    if (version < 7) await transaction.execAsync(`DROP INDEX IF EXISTS cells_tile_key;
      DROP INDEX IF EXISTS trips_started_at;
      CREATE INDEX trips_started_at ON trips(started_at DESC, id DESC);
      PRAGMA user_version = 7`);
    // La v8 afegeix registres derivats. El territori, les rutes i els segells antics queden al mateix lloc.
    if (target >= 8 && version < 8) await transaction.execAsync(geographicSchema + 'PRAGMA user_version = 8');
    if (target >= 9 && version < 9) await transaction.execAsync(landmarkSchema + 'PRAGMA user_version = 9');
    if (target >= 10 && version < 10) await transaction.execAsync(unlockSchema + 'PRAGMA user_version = 10');
    if (target >= 11 && version < 11) await transaction.execAsync(trackingQueueSchema + 'PRAGMA user_version = 11');
    // Els resums a zoom baix necessiten trobar una cel·la sense escanejar totes les visites.
    if (target >= 12 && version < 12) await transaction.execAsync(`
      CREATE INDEX cells_overview_tile ON cells(tile_key, first_discovered_at);
      PRAGMA user_version = 12`);
    // El diari i el resum de tornada llegeixen només els metres nous dins del període demanat.
    if (target >= 13 && version < 13) await transaction.execAsync(`
      CREATE INDEX unlock_lines_date ON unlock_lines(timestamp);
      PRAGMA user_version = 13`);
    // Detectem hores compartides entre viatges sense repassar totes les petjades del mapa.
    if (target >= 14 && version < 14) await transaction.execAsync(`
      CREATE INDEX territory_strokes_date ON territory_strokes(timestamp);
      PRAGMA user_version = 14`);
    if (target >= 15 && version < 15) await transaction.execAsync(standalonePresenceSchema + 'PRAGMA user_version = 15');
    if (target >= 16 && version < 16) await transaction.execAsync(discoveryPresentationSchema + 'PRAGMA user_version = 16');
  });
}
