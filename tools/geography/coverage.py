"""Compta territoris i objectius publicats a partir dels SQLite de distribució."""

import argparse
from collections import Counter
from contextlib import closing
import csv
import json
from pathlib import Path
import sqlite3

from .sources import load_config
from .zones import unlock_requirements


def readonly(path):
    return closing(sqlite3.connect(path.resolve().as_uri() + "?mode=ro", uri=True))


def manifest(directory):
    return json.loads((directory / "manifest.json").read_text(encoding="utf-8"))


# Una fitxa sense àrea de visita o accés admès es conserva com a informació.
VISITABLE = """
p.dwell > 0 AND p.access IN ('public','exterior','city') AND p.lon BETWEEN -180 AND 180
AND p.lat BETWEEN -90 AND 90 AND EXISTS (SELECT 1 FROM visit_areas a WHERE a.place=p.id)
"""


def place_coverage(path):
    with readonly(path) as db:
        places, coordinates, areas, discoverable, restricted = db.execute(f"""
            SELECT COUNT(*), SUM(p.lon BETWEEN -180 AND 180 AND p.lat BETWEEN -90 AND 90),
                SUM(EXISTS (SELECT 1 FROM visit_areas a WHERE a.place=p.id)), SUM({VISITABLE}),
                SUM(p.access NOT IN ('public','exterior','city')) FROM places p
        """).fetchone()
        adventurer = {uid for uid, in db.execute(f"""
            SELECT DISTINCT t.territory FROM targets t JOIN places p ON p.id=t.place WHERE t.eligible=1 AND {VISITABLE}
        """)}
        references = db.execute(f"""
            WITH candidates AS (
              SELECT role.key AS territory, p.id, json_extract(role.value,'$.type') AS role,
                json_extract(role.value,'$.eligible') AND ({VISITABLE}) AS eligible,
                ROW_NUMBER() OVER (PARTITION BY role.key ORDER BY p.score DESC,p.id) AS rank
              FROM places p, json_each(p.detail,'$.roles') role WHERE p.category='city'
            ) SELECT territory,id,role,eligible,rank FROM candidates
        """).fetchall()
    return {
        "catalogados": places, "con_coordenadas": coordinates or 0, "con_area": areas or 0,
        "descubribles": discoverable or 0, "informativos": places - (discoverable or 0),
        "acceso_no_validado": restricted or 0, "territorios_aventurero": adventurer,
        "referencias_validas": {uid for _, uid, _, eligible, rank in references if eligible and rank <= 4},
        "territorios_explorador": {territory for territory, _, _, eligible, rank in references if eligible and rank <= 4},
        "capitales": {uid for _, uid, role, _, _ in references if role == "national"},
        "capitales_validas": {uid for _, uid, role, eligible, rank in references if role == "national" and eligible and rank <= 4},
    }


def country_rows(geography, landmarks):
    geography_manifest = manifest(geography)
    landmark_manifest = manifest(landmarks)
    rules = load_config("rules.json")
    with readonly(geography / geography_manifest["world"]["file"]) as db:
        countries = db.execute("SELECT id, country, es, area, detail FROM entities WHERE kind='country' ORDER BY country").fetchall()
        world_zones = dict(db.execute("SELECT country,COUNT(*) FROM entities WHERE kind='zone' GROUP BY country"))
    for identifier, code, name, area, detail in countries:
        details = json.loads(detail)
        geographic_pack = geography_manifest["packs"].get(code)
        landmark_pack = landmark_manifest["packs"].get(code)
        entities = []
        if geographic_pack:
            with readonly(geography / geographic_pack["file"]) as db:
                entities = db.execute("SELECT id,kind,area FROM entities WHERE kind NOT IN ('country','reference')").fetchall()
        catalog = place_coverage(landmarks / landmark_pack["file"]) if landmark_pack else {}
        eligible = {uid for uid, kind, size in entities if unlock_requirements(kind, size, rules, uid)}
        adventurer = eligible & catalog.get("territorios_aventurero", set())
        explorer = eligible & catalog.get("territorios_explorador", set())
        zones = {uid for uid, kind, _ in entities if kind == "zone"}
        total_zones = world_zones.get(code, 0)
        target = details.get("targetZones", 0)
        levels = Counter(kind for _, kind, _ in entities)
        issues = []
        if total_zones < target:
            issues.append("menos zonas que el objetivo")
        if not geographic_pack or not landmark_pack:
            issues.append("paquete ausente")
        if total_zones > 1 and not catalog.get("capitales_validas"):
            issues.append("sin vía nacional por capital")
        if zones - adventurer:
            issues.append("zonas sin Aventurero")
        if zones - explorer:
            issues.append("zonas sin Explorador")
        yield {
            "id": identifier, "codigo": code, "nombre": name, "tipo_fuente": details.get("type"),
            "soberania_fuente": details.get("sovereignty"), "superficie_km2": round(area, 5),
            "zonas_objetivo": target, "zonas_generadas": total_zones, "estado_geografico": details.get("status"),
            "regiones": levels["region"], "provincias": levels["province"], "condados": levels["county"],
            "comarcas": levels["comarca"], "distritos": levels["district"], "municipios": levels["municipality"],
            "ciudades": levels["city"], "grupos": levels["group"],
            "otros_niveles": sum(levels[kind] for kind in levels if kind not in
                                 {"zone", "region", "province", "county", "comarca", "district", "municipality", "city", "group"}),
            "capitales": len(catalog.get("capitales", ())), "capitales_validas": len(catalog.get("capitales_validas", ())),
            "referencias_validas": len(catalog.get("referencias_validas", ())),
            **{key: catalog.get(key, 0) for key in ("catalogados", "con_coordenadas", "con_area", "descubribles",
                                                  "informativos", "acceso_no_validado")},
            "territorios_aventurero": len(adventurer), "territorios_explorador": len(explorer),
            "territorios_viajero": len(eligible), "zonas_sin_aventurero": len(zones - adventurer),
            "zonas_sin_explorador": len(zones - explorer),
            "geografia_publicada": bool(geographic_pack), "lugares_publicados": bool(landmark_pack),
            "incorporado": code in geography_manifest["embedded"], "incidencias": " | ".join(issues),
        }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--geography", type=Path, default=Path("catalogs/geography"))
    parser.add_argument("--landmarks", type=Path, default=Path("catalogs/landmarks"))
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    rows = list(country_rows(args.geography, args.landmarks))
    args.output.parent.mkdir(parents=True, exist_ok=True)
    with args.output.open("w", encoding="utf-8-sig", newline="") as stream:
        writer = csv.DictWriter(stream, fieldnames=rows[0].keys())
        writer.writeheader()
        writer.writerows(rows)
    print(f"{len(rows)} unitats cartogràfiques a {args.output}")


if __name__ == "__main__":
    main()
