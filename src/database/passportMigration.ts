// Separa el territori permanent del diari i recupera les visites documentades.
import type { SQLiteDatabase } from 'expo-sqlite';
import type { Coordinate } from '../types/exploration';
import { PlaceVisits } from './visits';

const passportSchema = `
  ALTER TABLE visited_places RENAME TO old_visited_places;
  CREATE TABLE visited_places (
    kind TEXT NOT NULL CHECK (kind IN ('country', 'region', 'city')), id TEXT NOT NULL,
    name_en TEXT NOT NULL, name_es TEXT NOT NULL, first_seen_at INTEGER NOT NULL,
    PRIMARY KEY (kind, id)
  ) WITHOUT ROWID;
  INSERT INTO visited_places SELECT * FROM old_visited_places;
  DROP TABLE old_visited_places;
  CREATE TABLE place_visits (
    kind TEXT NOT NULL, place_id TEXT NOT NULL, trip_id INTEGER NOT NULL, day TEXT NOT NULL,
    first_at INTEGER NOT NULL, last_at INTEGER NOT NULL,
    PRIMARY KEY (kind, place_id, trip_id, day)
  ) WITHOUT ROWID;
  CREATE INDEX place_visits_trip ON place_visits(trip_id, kind, place_id);
  CREATE INDEX place_visits_recent ON place_visits(kind, place_id, first_at DESC);

  CREATE TABLE territory_strokes (
    trip_id INTEGER NOT NULL, timestamp INTEGER NOT NULL, latitude REAL NOT NULL, longitude REAL NOT NULL,
    discovery_radius REAL NOT NULL, origin_lat REAL, origin_lng REAL, fog_key TEXT NOT NULL,
    PRIMARY KEY (trip_id, timestamp)
  ) WITHOUT ROWID;
  INSERT INTO territory_strokes SELECT trip_id, timestamp, latitude, longitude,
    discovery_radius, origin_lat, origin_lng, fog_key FROM route_points WHERE fog_key IS NOT NULL;
  DROP INDEX IF EXISTS route_points_fog_key;
  CREATE INDEX territory_strokes_fog_key ON territory_strokes(fog_key, timestamp);
  CREATE TRIGGER keep_discovered_stroke AFTER INSERT ON route_points WHEN NEW.fog_key IS NOT NULL BEGIN
    INSERT INTO territory_strokes VALUES (NEW.trip_id, NEW.timestamp, NEW.latitude, NEW.longitude,
      NEW.discovery_radius, NEW.origin_lat, NEW.origin_lng, NEW.fog_key);
  END;

  CREATE TABLE expedition_archive (
    id INTEGER PRIMARY KEY, finished_day TEXT, meters REAL NOT NULL
  );
  INSERT INTO expedition_archive SELECT id,
    CASE WHEN last_time IS NOT NULL THEN date(ended_at / 1000, 'unixepoch', 'localtime') END, meters FROM trips;
  CREATE INDEX expedition_archive_finished ON expedition_archive(finished_day) WHERE finished_day IS NOT NULL;
  CREATE TRIGGER archive_expedition_start AFTER INSERT ON trips BEGIN
    INSERT INTO expedition_archive VALUES (NEW.id, NULL, NEW.meters);
  END;
  CREATE TRIGGER archive_expedition_finish AFTER UPDATE OF ended_at, last_time ON trips
    WHEN NEW.ended_at IS NOT NULL AND NEW.last_time IS NOT NULL BEGIN
    UPDATE expedition_archive SET meters = NEW.meters,
      finished_day = date(NEW.ended_at / 1000, 'unixepoch', 'localtime') WHERE id = NEW.id;
  END;

  CREATE TABLE trip_photos (
    id INTEGER PRIMARY KEY, trip_id INTEGER NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
    base64 TEXT NOT NULL
  );
  CREATE INDEX trip_photos_trip ON trip_photos(trip_id);
  ALTER TABLE personal_goals RENAME TO old_personal_goals;
  CREATE TABLE personal_goals (
    period TEXT PRIMARY KEY NOT NULL CHECK (period IN ('day', 'week', 'month')),
    metric TEXT NOT NULL CHECK (metric IN ('meters', 'area', 'trips')), target REAL NOT NULL CHECK (target > 0)
  ) WITHOUT ROWID;
  INSERT INTO personal_goals SELECT * FROM old_personal_goals;
  DROP TABLE old_personal_goals;
`;

type PreviousFix = Coordinate & { tripId: number; timestamp: number };

export async function migratePassport(db: SQLiteDatabase) {
  await db.execAsync(passportSchema);
  let trip = 0;
  let timestamp = 0;
  for (;;) {
    const fixes = await db.getAllAsync<PreviousFix>(`
      SELECT trip_id AS tripId, timestamp, latitude, longitude FROM route_points
      WHERE (trip_id, timestamp) > (?, ?) ORDER BY trip_id, timestamp LIMIT 512`, trip, timestamp);
    if (!fixes.length) break;
    const visits = new PlaceVisits();
    for (const point of fixes) await visits.record(db, point, point.timestamp, point.tripId);
    await visits.save(db);
    ({ tripId: trip, timestamp } = fixes[fixes.length - 1]);
  }

  // Algunes versions antigues només conserven l'última posició de l'expedició.
  let cursor = 0;
  for (;;) {
    const fixes = await db.getAllAsync<PreviousFix>(`
      SELECT id AS tripId, last_time AS timestamp, last_lat AS latitude, last_lng AS longitude
      FROM trips WHERE id > ? AND last_time IS NOT NULL AND last_lat IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM route_points WHERE trip_id = trips.id AND timestamp = trips.last_time)
      ORDER BY id LIMIT 512`, cursor);
    if (!fixes.length) break;
    const visits = new PlaceVisits();
    for (const point of fixes) await visits.record(db, point, point.timestamp, point.tripId);
    await visits.save(db);
    cursor = fixes[fixes.length - 1].tripId;
  }
  await db.execAsync(`INSERT INTO place_visits
    SELECT v.kind, v.id, 0, date(v.first_seen_at / 1000, 'unixepoch', 'localtime'), v.first_seen_at, v.first_seen_at
    FROM visited_places v WHERE NOT EXISTS (SELECT 1 FROM place_visits p
      WHERE p.kind = v.kind AND p.place_id = v.id AND p.first_at <= v.first_seen_at)`);
}
