"""Verifica els índexs, les capçaleres i els hashes dels catàlegs publicats."""

from contextlib import closing
import json
from pathlib import Path
import sqlite3
from struct import unpack_from

from shapely.geometry import Point, Polygon

from .export import APPLICATION_ID, LATITUDE_BAND
from .sources import sha256

POINT_QUERY = """
SELECT DISTINCT e.id, e.kind, e.name, p.rings
FROM spatial AS s JOIN polygons AS p ON p.id = s.part JOIN entities AS e ON e.id = p.entity_id
WHERE band = ? AND west <= ? AND east >= ? AND south <= ? AND north >= ?
"""


def decode_polygon(data):
    count, = unpack_from("<I", data)
    offset = 4
    rings = []
    for _ in range(count):
        length, = unpack_from("<I", data, offset)
        offset += 4
        values = unpack_from(f"<{2 * length}i", data, offset)
        offset += 8 * length
        rings.append([(values[i] / 1_000_000, values[i+1] / 1_000_000) for i in range(0, len(values), 2)])
    if offset != len(data):
        raise ValueError("Anell malmès.")
    return Polygon(rings[0], rings[1:])


def locate_file(file, longitude, latitude):
    point = Point(longitude, latitude)
    with closing(sqlite3.connect(file.resolve().as_uri() + "?mode=ro", uri=True)) as db:
        rows = db.execute(POINT_QUERY, (int(latitude // LATITUDE_BAND), longitude, longitude, latitude, latitude))
        return {key: (kind, name) for key, kind, name, rings in rows if decode_polygon(rings).covers(point)}


def validate_export(output: Path):
    manifest = json.loads((output / "manifest.json").read_text(encoding="utf-8"))
    for code, entry in {"world": manifest["world"], **manifest["packs"]}.items():
        file = output / entry["file"]
        if file.stat().st_size != entry["bytes"] or sha256(file) != entry["sha256"]:
            raise ValueError(f"Integritat incorrecta: {code}")
        with closing(sqlite3.connect(file.resolve().as_uri() + "?mode=ro", uri=True)) as db:
            if (db.execute("PRAGMA quick_check").fetchone() != ("ok",)
                or db.execute("PRAGMA application_id").fetchone() != (APPLICATION_ID,)
                or db.execute("PRAGMA user_version").fetchone() != (manifest["version"],)
                or db.execute("SELECT value FROM meta WHERE key = 'country'").fetchone() != (code,)):
                raise ValueError(f"Capçalera incorrecta: {code}")
            if db.execute("""SELECT p.id FROM polygons p LEFT JOIN entities e ON e.id = p.entity_id
                LEFT JOIN (SELECT DISTINCT part FROM spatial WHERE band BETWEEN -45 AND 45) s ON s.part = p.id
                WHERE e.id IS NULL OR s.part IS NULL LIMIT 1""").fetchone():
                raise ValueError(f"Polígon sense entrada espacial: {code}")
            if not any("band=?" in row[3] for row in db.execute("EXPLAIN QUERY PLAN " + POINT_QUERY, (0, 0, 0, 0, 0))):
                raise ValueError(f"Índex espacial absent: {code}")
            for identifier, rings in db.execute("SELECT entity_id, rings FROM polygons"):
                if not decode_polygon(rings).is_valid:
                    raise ValueError(f"Anell exportat invàlid: {code} / {identifier}")
    print(f'{1 + len(manifest["packs"])} catàlegs comprovats. {manifest["summary"]}')
    return manifest
