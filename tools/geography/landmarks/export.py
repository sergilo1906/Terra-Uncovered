"""Formats SQLite públics, compartits pel catàleg mundial i els paquets de país."""

from contextlib import closing
from math import floor
import json
import sqlite3

from shapely import set_precision

from ..export import json_text
from ..geometry import encode_polygon, parts
from ..sources import sha256

APPLICATION_ID = 0x54504f49
SCHEMA = """
CREATE TABLE meta(key TEXT PRIMARY KEY,value TEXT NOT NULL) WITHOUT ROWID;
CREATE TABLE places(
  id TEXT PRIMARY KEY, country TEXT NOT NULL, name TEXT NOT NULL, en TEXT NOT NULL, es TEXT NOT NULL,
  lon REAL NOT NULL, lat REAL NOT NULL, icon TEXT NOT NULL, category TEXT NOT NULL, score INTEGER NOT NULL,
  access TEXT NOT NULL, dwell INTEGER NOT NULL, area_type TEXT NOT NULL, elevation REAL, detail TEXT NOT NULL
) WITHOUT ROWID;
CREATE INDEX places_lat_lon ON places(lat,lon);
CREATE INDEX places_country ON places(country,score DESC,id);
CREATE TABLE visit_areas(part INTEGER PRIMARY KEY, place TEXT NOT NULL, rings BLOB NOT NULL);
CREATE INDEX visit_areas_place ON visit_areas(place);
CREATE TABLE spatial(band INTEGER NOT NULL, part INTEGER NOT NULL, west REAL NOT NULL,
 south REAL NOT NULL, east REAL NOT NULL, north REAL NOT NULL, PRIMARY KEY(band,part)) WITHOUT ROWID;
CREATE INDEX spatial_part ON spatial(part);
CREATE TABLE targets(territory TEXT NOT NULL, place TEXT NOT NULL, ordinal INTEGER NOT NULL,
 eligible INTEGER NOT NULL, subdivision TEXT, PRIMARY KEY(territory,place)) WITHOUT ROWID;
CREATE INDEX targets_order ON targets(territory,ordinal);
CREATE TABLE territory_rules(territory TEXT PRIMARY KEY, name TEXT NOT NULL, minimum INTEGER NOT NULL,
 subdivisions INTEGER NOT NULL, status TEXT NOT NULL, available INTEGER NOT NULL) WITHOUT ROWID;
"""


def open_builder(path, code, version, signature):
    db = sqlite3.connect(path)
    db.executescript(f"PRAGMA application_id={APPLICATION_ID}; PRAGMA user_version={version};" + SCHEMA)
    db.executemany("INSERT INTO meta VALUES (?,?)", [("country", code), ("signature", signature)])
    return db


def save_areas(db, uid, geometry):
    if geometry is None:
        return
    for shape in parts(set_precision(geometry, 0.000001)):
        bounds = shape.bounds
        row = db.execute("INSERT INTO visit_areas(place,rings) VALUES (?,?)", (uid, encode_polygon(shape))).lastrowid
        db.executemany("INSERT INTO spatial VALUES (?,?,?,?,?,?)",
                       [(band, row, *bounds) for band in range(floor(bounds[1] * 4), floor(bounds[3] * 4) + 1)])


def save_pack(path, code, version, signature, places, targets, rules, global_ids, summary):
    temp = path.with_suffix(".build")
    temp.unlink(missing_ok=True)
    with closing(open_builder(temp, code, version, signature)) as db, db:
        for row, geometry in places:
            db.execute("INSERT INTO places VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)", row)
            save_areas(db, row[0], geometry)
        db.executemany("INSERT INTO targets VALUES (?,?,?,?,?)", targets)
        db.executemany("INSERT INTO territory_rules VALUES (?,?,?,?,?,?)", rules)
        db.executemany("INSERT INTO meta VALUES (?,?)", [("global", json_text(sorted(global_ids))), ("summary", json_text(summary))])
        if db.execute("PRAGMA quick_check").fetchone() != ("ok",):
            raise ValueError(f"Catàleg de llocs invàlid: {code}")
    temp.replace(path)


def reuse_pack(path, signature):
    if not path.is_file():
        return None
    try:
        with closing(sqlite3.connect(path.resolve().as_uri() + "?mode=ro", uri=True)) as db:
            actual = db.execute("SELECT value FROM meta WHERE key='signature'").fetchone()
            if actual == (signature,) and db.execute("PRAGMA quick_check").fetchone() == ("ok",):
                return json.loads(db.execute("SELECT value FROM meta WHERE key='summary'").fetchone()[0])
    except sqlite3.Error:
        pass
    return None


def manifest_entry(path):
    return {"file": path.name, "bytes": path.stat().st_size, "sha256": sha256(path)}


def save_world(path, version, signature, packs):
    temp = path.with_suffix(".build")
    temp.unlink(missing_ok=True)
    with closing(open_builder(temp, "world", version, signature)) as db:
        for pack in packs:
            with closing(sqlite3.connect(pack.resolve().as_uri() + "?mode=ro", uri=True)) as local:
                identifiers = json.loads(local.execute("SELECT value FROM meta WHERE key='global'").fetchone()[0])
                for uid in identifiers:
                    place = local.execute("SELECT * FROM places WHERE id=?", (uid,)).fetchone()
                    # Si la mateixa font té un lloc en dos paquets en disputa, no el dupliquem al món.
                    if not db.execute("INSERT OR IGNORE INTO places VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)", place).rowcount:
                        continue
                    for part, rings in local.execute("SELECT part,rings FROM visit_areas WHERE place=? ORDER BY part", (uid,)):
                        inserted = db.execute("INSERT INTO visit_areas(place,rings) VALUES (?,?)", (uid, rings)).lastrowid
                        boxes = local.execute("SELECT band,west,south,east,north FROM spatial WHERE part=? ORDER BY band", (part,))
                        db.executemany("INSERT INTO spatial VALUES (?,?,?,?,?,?)",
                                       [(band, inserted, w, s, e, n) for band, w, s, e, n in boxes])
                    db.executemany("INSERT OR IGNORE INTO targets VALUES (?,?,?,?,?)",
                                   local.execute("SELECT * FROM targets WHERE place=? AND territory LIKE 'zone:%'", (uid,)))
                db.executemany("INSERT OR IGNORE INTO territory_rules VALUES (?,?,?,?,?,?)",
                               local.execute("SELECT * FROM territory_rules WHERE territory LIKE 'zone:%' OR territory LIKE 'country:%'"))
            db.commit()
        if db.execute("PRAGMA quick_check").fetchone() != ("ok",):
            raise ValueError("El catàleg mundial de llocs no és vàlid.")
    temp.replace(path)
