// Primer guardem la mostra rebuda. Només s'esborra quan el lot s'ha processat en una transacció.
export const trackingQueueSchema = `
  ALTER TABLE trips ADD COLUMN automatic INTEGER NOT NULL DEFAULT 0 CHECK(automatic IN (0,1));
  UPDATE trips SET automatic=1 WHERE ended_at IS NULL AND EXISTS (
    SELECT 1 FROM preferences WHERE key='automaticExploration' AND value='true');
  INSERT OR IGNORE INTO preferences(key,value) SELECT 'trackingProfile','foreground' WHERE EXISTS (
    SELECT 1 FROM preferences WHERE key='automaticExploration' AND value='true');
  CREATE TABLE gps_inbox (
    timestamp INTEGER PRIMARY KEY CHECK(timestamp>=0), trip_id INTEGER REFERENCES trips(id) ON DELETE CASCADE,
    mode TEXT NOT NULL CHECK(mode IN ('foreground','background')),
    profile TEXT NOT NULL CHECK(profile IN ('foreground','background','battery')),
    latitude REAL NOT NULL CHECK(latitude BETWEEN -90 AND 90), longitude REAL NOT NULL CHECK(longitude BETWEEN -180 AND 180),
    accuracy REAL NOT NULL CHECK(accuracy BETWEEN 0 AND 22), speed REAL, altitude REAL, altitude_accuracy REAL
  );
  CREATE INDEX gps_inbox_trip ON gps_inbox(trip_id);
  CREATE TABLE gps_runtime (
    id INTEGER PRIMARY KEY CHECK(id=1), enabled_at INTEGER NOT NULL DEFAULT 0, paused INTEGER NOT NULL DEFAULT 0 CHECK(paused IN (0,1)),
    last_received INTEGER, last_valid INTEGER, last_processed INTEGER, accuracy REAL,
    motion TEXT NOT NULL DEFAULT '{}', idle_since INTEGER, error TEXT, notice_at INTEGER NOT NULL DEFAULT 0,
    pending INTEGER NOT NULL DEFAULT 0 CHECK(pending>=0)
  );
  INSERT INTO gps_runtime(id) VALUES(1);
  CREATE TRIGGER gps_count_new AFTER INSERT ON gps_inbox BEGIN UPDATE gps_runtime SET pending=pending+1 WHERE id=1; END;
  CREATE TRIGGER gps_count_done AFTER DELETE ON gps_inbox BEGIN UPDATE gps_runtime SET pending=pending-1 WHERE id=1; END;
  CREATE TABLE gps_notices (id TEXT PRIMARY KEY) WITHOUT ROWID;
`;
