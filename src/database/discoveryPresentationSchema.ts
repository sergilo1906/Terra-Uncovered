// Registra en la mateixa transacció els fets nous que després podrà mostrar l'atles.
export const discoveryPresentationSchema = `
  CREATE TABLE discovery_presentations (
    id TEXT PRIMARY KEY NOT NULL CHECK(length(id) BETWEEN 1 AND 272),
    kind TEXT NOT NULL CHECK(kind IN ('achievement','territory','country','region','city','place','expedition','collection')),
    entity TEXT NOT NULL CHECK(length(entity) BETWEEN 1 AND 224), occurred_at INTEGER NOT NULL CHECK(occurred_at BETWEEN 0 AND 8640000000000000),
    announced INTEGER NOT NULL DEFAULT 0 CHECK(announced IN (0,1)),
    reviewed INTEGER NOT NULL DEFAULT 0 CHECK(reviewed IN (0,1,2))
  ) WITHOUT ROWID;
  CREATE INDEX discovery_presentations_pending ON discovery_presentations(occurred_at DESC,id)
    WHERE reviewed=0;
  CREATE TABLE discovery_review (
    id INTEGER PRIMARY KEY CHECK(id=1), generation TEXT NOT NULL CHECK(length(generation)=32),
    area REAL NOT NULL CHECK(area>=0), millimeters INTEGER NOT NULL CHECK(millimeters>=0),
    opened_at INTEGER, reviewed_at INTEGER
  );
  INSERT INTO discovery_review(id,generation,area,millimeters)
    SELECT 1,lower(hex(randomblob(16))),area,millimeters FROM statistics CROSS JOIN unlock_distance;

  CREATE TRIGGER present_achievement AFTER INSERT ON achievements WHEN NEW.unlocked_at IS NOT NULL BEGIN
    INSERT OR IGNORE INTO discovery_presentations(id,kind,entity,occurred_at)
      VALUES('achievement:'||NEW.id,'achievement',NEW.id,NEW.unlocked_at);
  END;
  CREATE TRIGGER present_territory AFTER INSERT ON unlock_awards BEGIN
    INSERT OR IGNORE INTO discovery_presentations(id,kind,entity,occurred_at)
      VALUES('territory:'||NEW.territory,'territory',NEW.territory,NEW.unlocked_at);
  END;
  CREATE TRIGGER present_country AFTER INSERT ON geography_visits WHEN NEW.territory_id LIKE 'country:%' BEGIN
    INSERT OR IGNORE INTO discovery_presentations(id,kind,entity,occurred_at)
      VALUES('country:'||NEW.territory_id,'country',NEW.territory_id,NEW.first_seen_at);
  END;
  CREATE TRIGGER present_local_visit AFTER INSERT ON visited_places WHEN NEW.kind IN ('region','city') BEGIN
    INSERT OR IGNORE INTO discovery_presentations(id,kind,entity,occurred_at)
      VALUES(NEW.kind||':'||NEW.id,NEW.kind,NEW.id,NEW.first_seen_at);
  END;
  CREATE TRIGGER present_place AFTER INSERT ON poi_events
    WHEN (SELECT category FROM poi_visits WHERE place=NEW.place)<>'city' BEGIN
    INSERT OR IGNORE INTO discovery_presentations(id,kind,entity,occurred_at)
      VALUES('place:'||NEW.place,'place',NEW.place,NEW.discovered_at);
  END;
  CREATE TRIGGER present_expedition AFTER UPDATE OF ended_at ON trips
    WHEN NEW.ended_at IS NOT NULL AND OLD.ended_at IS NULL BEGIN
    INSERT OR IGNORE INTO discovery_presentations(id,kind,entity,occurred_at)
      VALUES('expedition:'||NEW.id||':'||NEW.started_at,'expedition',CAST(NEW.id AS TEXT),NEW.ended_at);
  END;
  CREATE TRIGGER remove_expedition_presentation AFTER DELETE ON trips BEGIN
    DELETE FROM discovery_presentations WHERE id='expedition:'||OLD.id||':'||OLD.started_at;
  END;
`;
