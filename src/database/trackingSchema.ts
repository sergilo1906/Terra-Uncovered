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

// El context 0 és una estada sense viatge. Els contextos lligats a un viatge mantenen l'esborrat en cascada.
export const standalonePresenceSchema = `
  ALTER TABLE poi_evidence RENAME TO old_poi_evidence;
  CREATE TABLE poi_evidence (
    trip_id INTEGER NOT NULL CHECK(trip_id>=0),
    timestamp INTEGER NOT NULL CHECK(timestamp>=0), session INTEGER NOT NULL,
    latitude REAL NOT NULL CHECK(latitude BETWEEN -90 AND 90), longitude REAL NOT NULL CHECK(longitude BETWEEN -180 AND 180),
    accuracy REAL NOT NULL CHECK(accuracy BETWEEN 0 AND 22), speed REAL, altitude REAL, altitude_accuracy REAL, country TEXT,
    linked_trip INTEGER GENERATED ALWAYS AS (NULLIF(trip_id,0)) VIRTUAL REFERENCES trips(id) ON DELETE CASCADE,
    PRIMARY KEY(trip_id,timestamp)
  ) WITHOUT ROWID;
  INSERT INTO poi_evidence SELECT * FROM old_poi_evidence;
  DROP TABLE old_poi_evidence;
  CREATE INDEX poi_evidence_country ON poi_evidence(country,timestamp,trip_id);
  CREATE INDEX poi_evidence_linked ON poi_evidence(linked_trip);

  ALTER TABLE poi_candidates RENAME TO old_poi_candidates;
  CREATE TABLE poi_candidates (
    place TEXT NOT NULL, trip_id INTEGER NOT NULL CHECK(trip_id>=0),
    session INTEGER NOT NULL, first_at INTEGER NOT NULL, sample_at INTEGER NOT NULL, inside_at INTEGER NOT NULL,
    dwell INTEGER NOT NULL CHECK(dwell>=0), samples INTEGER NOT NULL CHECK(samples>=0),
    state TEXT NOT NULL CHECK(state IN ('inside','uncertain','outside')), counted INTEGER NOT NULL CHECK(counted IN (0,1)),
    latitude REAL NOT NULL, longitude REAL NOT NULL, accuracy REAL NOT NULL,
    linked_trip INTEGER GENERATED ALWAYS AS (NULLIF(trip_id,0)) VIRTUAL REFERENCES trips(id) ON DELETE CASCADE,
    PRIMARY KEY(place,trip_id)
  ) WITHOUT ROWID;
  INSERT INTO poi_candidates SELECT * FROM old_poi_candidates;
  DROP TABLE old_poi_candidates;
  CREATE INDEX poi_candidates_trip ON poi_candidates(trip_id,sample_at);
  CREATE INDEX poi_candidates_linked ON poi_candidates(linked_trip);

  ALTER TABLE geography_pending ADD COLUMN latitude REAL CHECK(latitude BETWEEN -90 AND 90);
  ALTER TABLE geography_pending ADD COLUMN longitude REAL CHECK(longitude BETWEEN -180 AND 180);
  ALTER TABLE geography_pending ADD COLUMN accuracy REAL CHECK(accuracy BETWEEN 0 AND 22);

  ALTER TABLE gps_runtime ADD COLUMN detached_path TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(detached_path));
  UPDATE gps_runtime SET paused=1 WHERE EXISTS (SELECT 1 FROM trips WHERE ended_at IS NULL AND paused_at IS NOT NULL);

  CREATE TABLE gps_diagnostics (
    id INTEGER PRIMARY KEY CHECK(id=1), received INTEGER NOT NULL DEFAULT 0, rejected INTEGER NOT NULL DEFAULT 0,
    processed INTEGER NOT NULL DEFAULT 0, possible_flight INTEGER NOT NULL DEFAULT 0,
    last_delivery INTEGER, last_mode TEXT, last_app_state TEXT, last_rejection TEXT,
    started_at INTEGER, stopped_at INTEGER, stop_reason TEXT
  );
  INSERT INTO gps_diagnostics(id) VALUES(1);
`;
