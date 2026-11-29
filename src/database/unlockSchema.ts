// Manté el progrés territorial en taules pròpies. La boira física i el diari conserven les seves dades.
export const unlockSchema = `
  CREATE TABLE unlock_distance (
    id INTEGER PRIMARY KEY CHECK(id=1), trip INTEGER NOT NULL, timestamp INTEGER NOT NULL,
    millimeters INTEGER NOT NULL CHECK(millimeters>=0)
  );
  INSERT INTO unlock_distance VALUES(1,0,0,0);
  CREATE TABLE unlock_lines (
    id INTEGER PRIMARY KEY AUTOINCREMENT, bucket TEXT NOT NULL CHECK(length(bucket)=15),
    timestamp INTEGER NOT NULL CHECK(timestamp>=0),
    from_lat REAL NOT NULL CHECK(from_lat BETWEEN -90 AND 90), from_lon REAL NOT NULL CHECK(from_lon BETWEEN -180 AND 180),
    to_lat REAL NOT NULL CHECK(to_lat BETWEEN -90 AND 90), to_lon REAL NOT NULL CHECK(to_lon BETWEEN -180 AND 180),
    mm INTEGER NOT NULL CHECK(mm BETWEEN 1 AND 12001), pending TEXT CHECK(length(pending)<=12), credited_zone TEXT
  );
  CREATE INDEX unlock_lines_bucket ON unlock_lines(bucket);
  CREATE INDEX unlock_lines_pending ON unlock_lines(pending,id) WHERE pending IS NULL OR pending<>'';
  CREATE TABLE unlock_totals (territory TEXT PRIMARY KEY, mm INTEGER NOT NULL CHECK(mm>=0)) WITHOUT ROWID;
  CREATE TABLE unlock_dirty (
    territory TEXT PRIMARY KEY, observed_at INTEGER NOT NULL CHECK(observed_at>=0), country TEXT
  ) WITHOUT ROWID;
  CREATE INDEX unlock_dirty_country ON unlock_dirty(country,observed_at,territory);
  CREATE TABLE unlock_place_links (
    territory TEXT NOT NULL, place TEXT NOT NULL REFERENCES poi_visits(place) ON DELETE CASCADE,
    PRIMARY KEY(territory,place)
  ) WITHOUT ROWID;
  CREATE INDEX unlock_places_key ON unlock_place_links(place);
  CREATE TABLE unlock_awards (
    territory TEXT PRIMARY KEY, kind TEXT NOT NULL, name_en TEXT NOT NULL, name_es TEXT NOT NULL,
    unlocked_at INTEGER NOT NULL CHECK(unlocked_at>=0),
    method TEXT NOT NULL CHECK(method IN ('adventurer','explorer','traveler','zone-capital','all-zones')),
    rules_version INTEGER NOT NULL CHECK(rules_version>0), catalog_version INTEGER NOT NULL CHECK(catalog_version>0),
    requirements TEXT NOT NULL, shown INTEGER NOT NULL DEFAULT 0 CHECK(shown IN (0,1))
  ) WITHOUT ROWID;
  CREATE INDEX unlock_awards_recent ON unlock_awards(unlocked_at DESC,territory);

  INSERT OR IGNORE INTO unlock_place_links SELECT j.value,v.place FROM poi_visits v,json_each(v.territories) j WHERE j.type='text';
  INSERT INTO unlock_dirty(territory,observed_at) SELECT territory_id,last_seen_at FROM geography_visits;
  INSERT INTO unlock_dirty(territory,observed_at) SELECT l.territory,MAX(v.last_at)
    FROM unlock_place_links l JOIN poi_visits v ON v.place=l.place GROUP BY l.territory
    ON CONFLICT(territory) DO UPDATE SET observed_at=MAX(unlock_dirty.observed_at,excluded.observed_at);
  CREATE TRIGGER unlock_presence AFTER INSERT ON geography_visits BEGIN
    INSERT INTO unlock_dirty(territory,observed_at) VALUES(NEW.territory_id,NEW.last_seen_at)
      ON CONFLICT(territory) DO UPDATE SET observed_at=MAX(unlock_dirty.observed_at,excluded.observed_at);
  END;
  ${['INSERT', 'UPDATE OF territories'].map((action, index) => `CREATE TRIGGER unlock_landmark_${index} AFTER ${action} ON poi_visits BEGIN
    INSERT OR IGNORE INTO unlock_place_links SELECT value,NEW.place FROM json_each(NEW.territories) WHERE type='text';
    INSERT INTO unlock_dirty(territory,observed_at) SELECT territory,NEW.last_at FROM unlock_place_links WHERE place=NEW.place
      ON CONFLICT(territory) DO UPDATE SET observed_at=MAX(unlock_dirty.observed_at,excluded.observed_at);
  END;`).join('\n')}
`;
