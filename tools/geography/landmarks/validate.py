"""Comprova els paquets, els identificadors i les formes abans de distribuir-los."""

from contextlib import closing
import json
import sqlite3

from ..sources import sha256
from ..validate import decode_polygon
from .export import APPLICATION_ID

NEARBY_QUERY = """
SELECT DISTINCT p.id, a.rings
FROM spatial s JOIN visit_areas a ON a.part = s.part JOIN places p ON p.id = a.place
WHERE s.band BETWEEN ? AND ? AND s.west <= ? AND s.east >= ? AND s.south <= ? AND s.north >= ?
"""
CATEGORIES = {"city", "history", "architecture", "culture", "nature", "landscape", "heritage"}


def readonly(path):
    return closing(sqlite3.connect(path.resolve().as_uri() + "?mode=ro", uri=True))


def check(condition, message):
    if not condition:
        raise ValueError(message)


def validate(output, geography):
    manifest = json.loads((output / "manifest.json").read_text(encoding="utf-8"))
    for code, entry in {"world": manifest["world"], **manifest["packs"]}.items():
        file = output / entry["file"]
        check(entry["file"] == f"{code}.db" and file.stat().st_size == entry["bytes"]
              and sha256(file) == entry["sha256"], f"Mida o hash incorrecte: {code}")
        with readonly(file) as db:
            check(db.execute("PRAGMA quick_check").fetchone() == ("ok",)
                  and db.execute("PRAGMA application_id").fetchone() == (APPLICATION_ID,)
                  and db.execute("PRAGMA user_version").fetchone() == (manifest["version"],)
                  and db.execute("SELECT value FROM meta WHERE key='country'").fetchone() == (code,),
                  f"Capçalera incorrecta: {code}")
            check(any("band>?" in row[3] for row in db.execute("EXPLAIN QUERY PLAN " + NEARBY_QUERY, (0, 0, 0, 0, 0, 0))),
                  f"No s'utilitza l'índex espacial: {code}")
            # Els paquets locals només poden referir-se a identificadors de la fase 12.
            path = geography / f"{code}.db"
            ids = {f"country:{code}"}
            if code != "world" and path.exists():
                with readonly(path) as divisions:
                    ids.update(key for key, in divisions.execute("SELECT id FROM entities WHERE kind <> 'reference'"))
            for uid, country, lon, lat, category, details in db.execute("SELECT id,country,lon,lat,category,detail FROM places"):
                place = json.loads(details)
                related = set(place["territories"])
                check(-180 <= lon <= 180 and -90 <= lat <= 90 and category in CATEGORIES
                      and related and f"country:{country}" in related and place["sources"]
                      and set(place["roles"]) <= related and (code == "world" or (code == country and related <= ids)),
                      f"Fitxa no vàlida: {code}/{uid}")
            wrong = db.execute("""SELECT p.id FROM places p WHERE
                (p.dwell > 0) != EXISTS (SELECT 1 FROM visit_areas a WHERE a.place=p.id)
                UNION ALL SELECT t.place FROM targets t LEFT JOIN places p ON p.id=t.place
                LEFT JOIN territory_rules r ON r.territory=t.territory
                WHERE p.id IS NULL OR r.territory IS NULL OR (t.eligible=1 AND p.dwell=0)
                UNION ALL SELECT territory FROM territory_rules WHERE minimum>available OR status NOT IN ('ready','pending')
                LIMIT 1""").fetchone()
            check(not wrong, f"Entrada incompleta: {code}/{wrong}")
            for place, part, rings in db.execute("SELECT place,part,rings FROM visit_areas"):
                shape = decode_polygon(rings)
                indexed = db.execute("SELECT 1 FROM spatial WHERE part=? LIMIT 1", (part,)).fetchone()
                check(shape.is_valid and not shape.is_empty and indexed, f"Àrea invàlida: {code}/{place}")
    print(f'{1 + len(manifest["packs"])} catàlegs validats. {manifest["summary"]}')
    return manifest
