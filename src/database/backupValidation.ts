// Rebutja fitxers aliens i esquemes manipulats abans de tocar la base instal·lada.
import type { SQLiteDatabase } from 'expo-sqlite';
import { getResolution, isValidCell } from 'h3-js';
import { H3_RESOLUTION, LEGACY_H3_RESOLUTION } from '../exploration/config';
import { currentSchemaVersion } from './schema';

// El valor es desa a la capçalera SQLite. user_version continua identificant l'esquema.
export const backupApplicationId = 0x54525241;
const supportedBackupVersions = [6, 7, 8, 9, 10, 11, 12, 13, 14, 15, currentSchemaVersion];

export async function backupVersion(db: SQLiteDatabase) {
  const id = await db.getFirstAsync<{ application_id: number }>('PRAGMA application_id');
  const version = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  if (!version || !supportedBackupVersions.includes(version.user_version) ||
    (id?.application_id !== backupApplicationId && id?.application_id !== 0)) throw new Error('Unsupported Terra Uncovered backup.');
  return version.user_version;
}

type SchemaObject = { type: string; name: string; tbl_name: string; sql: string | null };
const schemaSql = 'SELECT type, name, tbl_name, sql FROM sqlite_schema ORDER BY type, name';

export async function validateBackup(db: SQLiteDatabase, reference: SQLiteDatabase) {
  await db.execAsync('PRAGMA trusted_schema = OFF; PRAGMA query_only = ON');
  const [actual, expected] = await Promise.all([
    db.getAllAsync<SchemaObject>(schemaSql), reference.getAllAsync<SchemaObject>(schemaSql),
  ]);
  // La còpia antiga podia tenir l'índex redundant que s'ha retirat a la v7.
  const normalize = (objects: SchemaObject[]) => objects.filter(({ name }) => name !== 'cells_tile_key').map((entry) =>
    ({ ...entry, sql: entry.sql?.trim().replace(/'(?:[^']|'')*'|"(?:[^"]|"")*"|\s+/g,
      (part) => part.trim() ? part : ' ') }));
  const legacyIndex = actual.find(({ name }) => name === 'cells_tile_key');
  if (legacyIndex && (legacyIndex.type !== 'index' || legacyIndex.tbl_name !== 'cells' ||
    !/^CREATE INDEX cells_tile_key ON cells\s*\(\s*tile_key\s*\)$/i.test(legacyIndex.sql?.trim() ?? ''))) {
    throw new Error('Invalid backup index.');
  }
  if (JSON.stringify(normalize(actual)) !== JSON.stringify(normalize(expected))) throw new Error('Backup schema mismatch.');

  const integrity = await db.getFirstAsync<Record<string, string>>('PRAGMA integrity_check(1)');
  if (!integrity || Object.values(integrity)[0] !== 'ok' || await db.getFirstAsync('PRAGMA foreign_key_check')) {
    throw new Error('Backup integrity error.');
  }
  const invalid = await db.getFirstAsync(`
    SELECT 1 FROM cells WHERE typeof(id) <> 'text' OR length(id) <> 15
      OR id GLOB '*[^0-9a-f]*' OR latitude NOT BETWEEN -90 AND 90 OR longitude NOT BETWEEN -180 AND 180
      OR area <= 0 OR area >= 1e12 OR visits < 1 OR length(tile_key) <> 16 OR tile_key GLOB '*[^0-3]*'
    UNION ALL
    SELECT 1 FROM route_points WHERE latitude IS NULL OR longitude IS NULL OR
      latitude NOT BETWEEN -90 AND 90 OR longitude NOT BETWEEN -180 AND 180 OR timestamp NOT BETWEEN 0 AND 8640000000000000
      OR accuracy < 0 OR segment < 0
    UNION ALL
    SELECT 1 FROM territory_strokes WHERE latitude NOT BETWEEN -90 AND 90 OR longitude NOT BETWEEN -180 AND 180
      OR discovery_radius <= 0 OR discovery_radius > 10000 OR timestamp NOT BETWEEN 0 AND 8640000000000000
      OR length(fog_key) <> 16 OR fog_key GLOB '*[^0-3]*'
      OR (origin_lat IS NULL) <> (origin_lng IS NULL)
      OR origin_lat NOT BETWEEN -90 AND 90 OR origin_lng NOT BETWEEN -180 AND 180
    UNION ALL
    SELECT 1 FROM trips WHERE started_at NOT BETWEEN 0 AND 8640000000000000
      OR ended_at NOT BETWEEN started_at AND 8640000000000000 OR meters NOT BETWEEN 0 AND 1e12
      OR duration_ms NOT BETWEEN 0 AND 8640000000000000 OR length(title) > 72 OR length(notes) > 5000
    UNION ALL
    SELECT 1 FROM markers WHERE length(name) NOT BETWEEN 1 AND 72 OR typeof(name) <> 'text'
      OR latitude NOT BETWEEN -90 AND 90 OR longitude NOT BETWEEN -180 AND 180
    UNION ALL
    SELECT 1 FROM trip_photos WHERE typeof(base64) <> 'text' OR length(base64) NOT BETWEEN 1 AND 1400000
      OR length(base64) % 4 <> 0 OR base64 GLOB '*[^A-Za-z0-9+/=]*'
    UNION ALL
    SELECT 1 FROM preferences WHERE typeof(key) <> 'text' OR typeof(value) <> 'text'
      OR length(key) > 128 OR length(value) > 4096
    UNION ALL
    SELECT 1 FROM statistics WHERE id <> 1 OR cells <> (SELECT COUNT(*) FROM cells)
      OR area < 0 OR meters < 0 OR trips < 0 OR abs(area - (SELECT COALESCE(SUM(area), 0) FROM cells)) > MAX(0.1, area * 1e-8)
    LIMIT 1
  `);
  const totals = await db.getFirstAsync('SELECT 1 FROM statistics WHERE id = 1');
  if (invalid || !totals) throw new Error('Invalid backup data.');
  if (actual.some(({ name }) => name === 'geography_pending')) {
    const standalone = actual.some(({ name }) => name === 'gps_diagnostics');
    const invalidGeography = await db.getFirstAsync(`SELECT 1 FROM geography_pending g
      LEFT JOIN route_points r ON r.trip_id = g.trip_id AND r.timestamp = g.timestamp
      WHERE ${standalone ? `(g.trip_id<>0 AND (r.trip_id IS NULL OR g.latitude IS NOT NULL OR g.longitude IS NOT NULL OR g.accuracy IS NOT NULL))
        OR (g.trip_id=0 AND (g.latitude IS NULL OR g.longitude IS NULL OR g.accuracy IS NULL OR g.timestamp NOT BETWEEN 0 AND 8640000000000000))`
    : 'r.trip_id IS NULL'} OR (g.country IS NOT NULL AND (g.country GLOB '*[^A-Z0-9-]*' OR length(g.country) > 12))
      UNION ALL SELECT 1 FROM geography_visits WHERE territory_id GLOB '*[^a-zA-Z0-9_:~.-]*'
        OR last_seen_at > 8640000000000000 LIMIT 1`);
    if (invalidGeography) throw new Error('Invalid geographic observations.');
  }
  if (actual.some(({ name }) => name === 'poi_evidence')) {
    const invalidPlaces = await db.getFirstAsync(`SELECT 1 FROM poi_evidence WHERE session > timestamp OR timestamp > 8640000000000000
      OR (country IS NOT NULL AND (country GLOB '*[^A-Z0-9-]*' OR length(country) NOT BETWEEN 2 AND 12))
      UNION ALL SELECT 1 FROM poi_candidates WHERE session > sample_at OR first_at > inside_at OR inside_at > sample_at
        OR latitude NOT BETWEEN -90 AND 90 OR longitude NOT BETWEEN -180 AND 180 OR accuracy NOT BETWEEN 0 AND 22
      UNION ALL SELECT 1 FROM poi_visits WHERE place GLOB '*[^a-zA-Z0-9_:~.-]*' OR length(place) NOT BETWEEN 4 AND 160
        OR length(name_en) > 256 OR length(name_es) > 256 OR length(territories) > 12000
        OR NOT CASE WHEN json_valid(territories) AND json_type(territories) = 'array' THEN
          NOT EXISTS (SELECT 1 FROM json_each(territories) WHERE type <> 'text'
            OR value GLOB '*[^a-zA-Z0-9_:~.-]*' OR length(value) NOT BETWEEN 4 AND 160) ELSE 0 END
      LIMIT 1`);
    if (invalidPlaces) throw new Error('Invalid landmark observations.');
  }
  if (actual.some(({ name }) => name === 'unlock_distance')) {
    const invalidUnlock = await db.getFirstAsync(`SELECT 1 FROM unlock_awards
      WHERE territory GLOB '*[^a-zA-Z0-9_:~.-]*' OR length(territory) NOT BETWEEN 4 AND 160
      OR unlocked_at > 8640000000000000 OR length(requirements) > 16000 OR NOT json_valid(requirements)
      UNION ALL SELECT 1 FROM unlock_lines WHERE timestamp > 8640000000000000 OR bucket GLOB '*[^0-9a-f]*'
      OR (pending IS NOT NULL AND pending <> '' AND (length(pending)<2 OR pending GLOB '*[^A-Z0-9-]*')) LIMIT 1`);
    const distance = await db.getFirstAsync(`SELECT 1 FROM unlock_distance WHERE id=1 AND trip>=0 AND timestamp>=0
      AND millimeters = (SELECT COALESCE(SUM(mm),0) FROM unlock_lines)`);
    if (invalidUnlock || !distance) throw new Error('Invalid territorial progress.');
  }
  if (actual.some(({ name }) => name === 'gps_inbox')) {
    const invalidGps = await db.getFirstAsync(`SELECT 1 FROM gps_inbox WHERE timestamp>8640000000000000
      UNION ALL SELECT 1 FROM gps_runtime WHERE enabled_at<0 OR enabled_at>8640000000000000
        OR length(motion)>4096 OR NOT json_valid(motion) OR length(error)>80 LIMIT 1`);
    if (invalidGps || !await db.getFirstAsync('SELECT 1 FROM gps_runtime WHERE id=1 AND pending=(SELECT COUNT(*) FROM gps_inbox)'))
      throw new Error('Invalid GPS state.');
  }
  let cursor = '';
  for (;;) {
    const cells: { id: string }[] = await db.getAllAsync('SELECT id FROM cells WHERE id > ? ORDER BY id LIMIT 4096', cursor);
    for (const { id } of cells) {
      if (!isValidCell(id) || ![LEGACY_H3_RESOLUTION, H3_RESOLUTION].includes(getResolution(id))) {
        throw new Error('Invalid geographic cell.');
      }
    }
    if (cells.length < 4096) break;
    cursor = cells[cells.length - 1].id;
  }
}
