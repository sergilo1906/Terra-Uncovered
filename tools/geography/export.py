"""Escriu catàlegs SQLite i fitxers de diagnòstic amb geometria per dibuixar."""

from contextlib import closing
from html import escape
from math import floor
import json
from pathlib import Path
import sqlite3

from shapely.geometry import MultiPolygon, mapping
from shapely.ops import transform
from shapely import set_precision, union_all

from .geometry import encode_polygon, parts
from .sources import sha256

APPLICATION_ID = 0x54475543
LATITUDE_BAND = 2
SCHEMA = """
CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT NOT NULL) WITHOUT ROWID;
CREATE TABLE entities (id TEXT PRIMARY KEY, kind TEXT NOT NULL, country TEXT NOT NULL, name TEXT NOT NULL,
  en TEXT NOT NULL, es TEXT NOT NULL, area REAL NOT NULL, level INTEGER NOT NULL, source TEXT NOT NULL,
  lon REAL, lat REAL, detail TEXT NOT NULL) WITHOUT ROWID;
CREATE INDEX entity_country_kind ON entities(country, kind);
CREATE TABLE polygons (id INTEGER PRIMARY KEY, entity_id TEXT NOT NULL, rings BLOB NOT NULL);
CREATE TABLE spatial (band INTEGER NOT NULL, part INTEGER NOT NULL, west REAL NOT NULL, south REAL NOT NULL,
  east REAL NOT NULL, north REAL NOT NULL, PRIMARY KEY(band, part)) WITHOUT ROWID;
CREATE TABLE preview (id TEXT PRIMARY KEY, geometry TEXT NOT NULL) WITHOUT ROWID;
"""


def json_text(value):
    return json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(",", ":"))


def write_json(path, data):
    temporary = path.with_suffix(path.suffix + ".build")
    temporary.write_text(json_text(data) + "\n", encoding="utf-8", newline="\n")
    temporary.replace(path)


def simplified(geometry, tolerance=0.065):
    return mapping(geometry.simplify(tolerance, preserve_topology=True))


def write_catalog(path, code, version, entities, indexed_kinds, preview_kinds):
    temporary = path.with_suffix(".build")
    temporary.unlink(missing_ok=True)
    path.parent.mkdir(parents=True, exist_ok=True)
    with closing(sqlite3.connect(temporary)) as db, db:
        db.executescript(f"PRAGMA application_id = {APPLICATION_ID}; PRAGMA user_version = {version};" + SCHEMA)
        db.executemany("INSERT INTO meta VALUES (?, ?)", (("country", code), ("version", str(version))))
        for entry in sorted(entities, key=lambda row: row.id):
            geometry = entry.geometry
            point = geometry.representative_point()
            db.execute("INSERT INTO entities VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", (
                entry.id, entry.kind, entry.country, entry.name, entry.en, entry.es, round(entry.area, 6),
                entry.level, entry.source, point.x, point.y, json_text(entry.metadata)))
            if entry.kind in preview_kinds:
                db.execute("INSERT INTO preview VALUES (?, ?)", (entry.id, json_text(simplified(geometry))))
            if entry.kind not in indexed_kinds:
                continue
            # La mateixa precisió que el format binari evita col·lapsar anells en arrodonir-los després.
            for polygon in parts(set_precision(geometry, 0.000001)):
                part = db.execute("INSERT INTO polygons(entity_id, rings) VALUES (?, ?)",
                                  (entry.id, encode_polygon(polygon))).lastrowid
                west, south, east, north = polygon.bounds
                # Busquem en molt poques bandes abans de comprovar la caixa i després els anells.
                db.executemany("INSERT INTO spatial VALUES (?, ?, ?, ?, ?, ?)", (
                    (band, part, west, south, east, north)
                    for band in range(floor(south / LATITUDE_BAND), floor(north / LATITUDE_BAND) + 1)))
        db.commit()
        if db.execute("PRAGMA quick_check").fetchone() != ("ok",):
            raise ValueError(f"Fitxer invàlid: {path.name}")
    temporary.replace(path)
    return {"file": path.name, "bytes": path.stat().st_size, "sha256": sha256(path)}


def diagnostics(path, country, zones, regions, disputes=()):
    """El mapa SVG es fa amb els mateixos contorns que exportem per al mapa."""
    across_dateline = country.geometry.bounds[2] - country.geometry.bounds[0] > 300
    def local(geometry):
        if not across_dateline:
            return geometry
        # Movem cada illa sencera. Les dades GPS continuen als meridians originals.
        return union_all([transform(lambda x, y: ([value + 360 for value in x], y), polygon)
                          if polygon.representative_point().x < 0 else polygon for polygon in parts(geometry)])

    west, south, east, north = local(country.geometry).bounds
    units = max(east - west, north - south)
    scale = 660 / max(units, 1e-6)
    width, height = 1020, max(240, 110 + (north - south) * scale, 95 + len(zones) * 22)
    palette = ("#9d5844", "#2d786f", "#a7882e", "#6d5a91", "#628742", "#4676a1", "#9b5685", "#576773")
    def label_area(area):
        return f"{area:,.3f}" if area < 10 else f"{area:,.0f}"

    def path_for(geometry):
        output = []
        for polygon in parts(local(geometry).simplify(units / 1200, preserve_topology=True)):
            for ring in [polygon.exterior, *polygon.interiors]:
                output.append("M" + " ".join(f"{28+(x-west)*scale:.2f},{60+(north-y)*scale:.2f}" for x, y in ring.coords) + "Z")
        return " ".join(output)

    rows = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{height:.0f}" viewBox="0 0 {width} {height:.0f}">',
            f'<rect width="{width}" height="{height:.0f}" fill="#faf5e9"/>',
            '<defs><pattern id="dispute" width="5" height="5" patternUnits="userSpaceOnUse"><path d="M0,5 L5,0" stroke="#342820" stroke-width="1"/></pattern></defs>',
            f'<text x="28" y="33" fill="#30261e" font-size="23" font-family="Georgia">{escape(country.es)} · {len(zones)} '
            f'{"zona" if len(zones) == 1 else "zonas"} · {label_area(country.area)} km²</text>']
    for index, zone in enumerate(zones):
        color = palette[index % len(palette)]
        rows += [f'<path d="{path_for(zone.geometry)}" fill="{color}" fill-opacity=".68" fill-rule="evenodd" stroke="#332d27" stroke-width=".8"/>',
                 f'<rect x="710" y="{54+22*index}" width="12" height="12" fill="{color}"/>',
                 f'<text x="730" y="{64+22*index}" fill="#30261e" font-size="12" font-family="sans-serif">'
                 f'{escape(zone.es)} · {label_area(zone.area)} km² · {len(zone.metadata["regions"])} div.</text>']
    for region in regions:
        rows.append(f'<path d="{path_for(region.geometry)}" fill="none" stroke="#2b261e" stroke-opacity=".45" stroke-width=".55"/>')
    disputed = union_all([country.geometry.intersection(item.geometry) for item in disputes
                          if country.geometry.intersects(item.geometry)])
    if disputed.area:
        rows.append(f'<path d="{path_for(disputed)}" fill="url(#dispute)" opacity=".8"/>')
        rows.append(f'<text x="710" y="{79+22*len(zones)}" fill="#30261e" font-size="12" font-family="sans-serif">Trama · disputa cartografiada</text>')
    rows += [f'<path d="{path_for(country.geometry)}" fill="none" stroke="#1d1813" stroke-width="1.2"/>', '</svg>']
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text("\n".join(rows), encoding="utf-8")


def previous_ids(path):
    if not path.exists():
        return {}
    with closing(sqlite3.connect(path.as_uri() + "?mode=ro", uri=True)) as db:
        return {row[0]: tuple(json.loads(row[1]).get("regions", []))
                for row in db.execute("SELECT id, detail FROM entities WHERE kind = 'zone'")}


def merge_world(previous, updated, codes, version):
    """Refà els índexs del món mantenint els registres de països que no s'han actualitzat."""
    merged = updated.with_name("world-merged.db")
    merged.unlink(missing_ok=True)
    with closing(sqlite3.connect(merged)) as db, db:
        db.executescript(f"PRAGMA application_id = {APPLICATION_ID}; PRAGMA user_version = {version};" + SCHEMA)
        db.execute("ATTACH DATABASE ? AS previous", (str(previous.resolve()),))
        db.execute("ATTACH DATABASE ? AS updated", (str(updated.resolve()),))
        db.execute("CREATE TEMP TABLE changed (country TEXT PRIMARY KEY)")
        db.executemany("INSERT INTO changed VALUES (?)", ((code,) for code in sorted(codes)))
        db.execute("INSERT INTO meta SELECT * FROM updated.meta")
        for table, fields in (("entities", "e.*"), ("preview", "p.*")):
            selector = "entities e" if table == "entities" else "preview p JOIN {schema}.entities e ON e.id = p.id"
            original = "previous." + selector.format(schema="previous")
            replacement = "updated." + selector.format(schema="updated")
            db.execute(f"""INSERT INTO {table} SELECT {fields} FROM {original}
                WHERE e.country NOT IN (SELECT country FROM changed) UNION ALL
                SELECT {fields} FROM {replacement} WHERE e.country IN (SELECT country FROM changed) ORDER BY 1""")
        # Els identificadors interns es refan ordenats. Els identificadors territorials continuen sent els mateixos.
        db.executescript("""
          CREATE TEMP TABLE remap AS SELECT row_number() OVER (ORDER BY entity, old_part) AS part, origin, old_part, entity
          FROM (SELECT 0 AS origin, p.id AS old_part, p.entity_id AS entity FROM previous.polygons p
            JOIN previous.entities e ON e.id = p.entity_id WHERE e.country NOT IN (SELECT country FROM changed)
          UNION ALL SELECT 1, p.id, p.entity_id FROM updated.polygons p
            JOIN updated.entities e ON e.id = p.entity_id WHERE e.country IN (SELECT country FROM changed));
          CREATE INDEX remap_origin_part ON remap(origin, old_part);
          INSERT INTO polygons SELECT r.part, r.entity, p.rings FROM remap r JOIN previous.polygons p ON r.old_part = p.id WHERE r.origin = 0
            UNION ALL SELECT r.part, r.entity, p.rings FROM remap r JOIN updated.polygons p ON r.old_part = p.id WHERE r.origin = 1 ORDER BY 1;
          INSERT INTO spatial SELECT s.band, r.part, s.west, s.south, s.east, s.north FROM remap r
            JOIN previous.spatial s ON s.part = r.old_part WHERE r.origin = 0
            UNION ALL SELECT s.band, r.part, s.west, s.south, s.east, s.north FROM remap r
            JOIN updated.spatial s ON s.part = r.old_part WHERE r.origin = 1 ORDER BY 1, 2;
        """)
        if db.execute("PRAGMA quick_check").fetchone() != ("ok",):
            raise ValueError("Error en actualitzar l'índex mundial.")
    merged.replace(updated)
    return {"file": updated.name, "bytes": updated.stat().st_size, "sha256": sha256(updated)}


def refresh_maps(output):
    # Els informes també es poden regenerar sense tornar a processar les fonts originals.
    from .validate import decode_polygon
    from .zones import Territory

    def read_entries(path, where, arguments=()):
        with closing(sqlite3.connect(path.resolve().as_uri() + "?mode=ro", uri=True)) as db:
            db.row_factory = sqlite3.Row
            rows = db.execute(f"""SELECT e.*, p.rings FROM entities e JOIN polygons p ON p.entity_id = e.id
                WHERE {where} ORDER BY e.id, p.id""", arguments)
            grouped = {}
            for row in rows:
                if row["id"] not in grouped:
                    grouped[row["id"]] = (row, [])
                grouped[row["id"]][1].append(decode_polygon(row["rings"]))
            return [Territory(row["id"], row["country"], row["kind"], row["name"], row["en"], row["es"], row["source"],
                              MultiPolygon(polygons), row["level"], json.loads(row["detail"]), row["area"])
                    for row, polygons in grouped.values()]

    world = output / "world.db"
    disputes = read_entries(world, "e.kind = 'dispute'")
    for code in ("IRL", "ESP", "USA", "VAT", "JPN", "RUS"):
        nation = read_entries(world, "e.kind = 'country' AND e.country = ?", (code,))
        detail = output / f"{code}.db"
        if not nation or not detail.is_file():
            continue
        entries = read_entries(detail, "e.kind = 'zone' OR (e.level = 1 AND e.kind IN ('region','county'))")
        diagnostics(output / "diagnostics" / f"{code}.svg", nation[0],
                    [entry for entry in entries if entry.kind == "zone"], [entry for entry in entries if entry.kind != "zone"], disputes)


def check_update(path, zones, rules, full):
    current = {zone.id: tuple(zone.metadata["regions"]) for zone in zones}
    codes = {zone.country for zone in zones}
    for old, members in previous_ids(path).items():
        if not full and old.split(":")[1] not in codes:
            continue
        if current.get(old) == members:
            continue
        migration = rules["equivalences"].get(old)
        if not migration or not all(identifier in current for identifier in migration):
            raise ValueError(f"Canvi de zona sense equivalència explícita: {old}")
