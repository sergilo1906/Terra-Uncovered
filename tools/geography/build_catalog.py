"""Punt d'entrada del generador mundial. Executa'l des de l'arrel del projecte."""

import argparse
from collections import Counter
import json
from pathlib import Path
import shutil
import time

from shapely import STRtree
from shapely.errors import GEOSException

from .export import check_update, diagnostics, merge_world, refresh_maps, write_catalog, write_json
from .geometry import valid_coordinates
from .prepare import ireland, lower_divisions, natural_earth, spain
from .sources import load_config, source_file
from .zones import make_zones, target_zones, unlock_requirements


def enrich(regions, zones, cities, rules):
    tree = STRtree([zone.geometry for zone in zones])
    for region in regions:
        point = region.geometry.representative_point()
        hits = tree.query(point, predicate="within")
        region.metadata["zones"] = sorted(zones[i].id for i in hits)
        region.metadata["unlock"] = unlock_requirements(region.kind, region.area, rules, region.id)
        if reference_name := region.metadata.get("referenceName"):
            plausible = [place for place in cities if place.name == reference_name and region.geometry.covers(place.geometry)]
            if len(plausible) == 1:
                region.metadata["reference"] = plausible[0].id


def assemble(paths, sources, rules, selected, output):
    countries, divisions, cities, disputes = natural_earth(paths, selected)
    absent = sorted(selected.difference(countries))
    if absent:
        raise ValueError(f"Codis inexistents a la font mundial: {', '.join(absent)}")
    output.mkdir(parents=True, exist_ok=True)
    work = output / ".candidate"
    work.mkdir(exist_ok=True)
    catalog, all_zones, details, country_rows = {}, [], {}, []
    version = rules["catalogVersion"]
    for code, country in sorted(countries.items()):
        started = time.perf_counter()
        try:
            base = regions = divisions[code]
            if code == "IRL":
                base, regions = ireland(paths, country)
            elif code == "ESP":
                base, regions = spain(paths, country)
            elif (lower := f"{code}-ADM2") in paths:
                base, regions = lower_divisions(paths[lower], lower, sources[lower]["kind"], country, base,
                                                target_zones(country.area, rules))
            if country.geometry.is_empty or not country.geometry.is_valid or not valid_coordinates(country.geometry):
                raise ValueError("El país no té un polígon WGS84 vàlid.")
            places = {city.id: city for city in cities[code]}
            capitals = sorted(city.id for city in places.values() if city.metadata["nationalCapital"])
            country.metadata["capitalCandidates"] = capitals
            country.metadata["capital"] = capitals[0] if len(capitals) == 1 else None
            zones = make_zones(country, base, list(places.values()), rules)
            enrich(regions, zones, list(places.values()), rules)
            for zone in zones:
                zone.metadata["unlock"] = unlock_requirements("zone", zone.area, rules)
            details[code] = write_catalog(work / f"{code}.db", code, version,
                                          [country, *zones, *regions, *places.values()],
                                          {zone.kind for zone in zones} | {region.kind for region in regions},
                                          {"country", "zone", "region", "county", "city", "province", "comarca", "group"})
            all_zones.extend(zones)
            if code in {"IRL", "ESP", "USA", "VAT", "JPN", "RUS"}:
                diagnostics(work / "diagnostics" / f"{code}.svg", country, zones, base, disputes)
            row = {"regions": len(regions), "missingReferences": sum(not zone.metadata["reference"] for zone in zones),
                   "levels": dict(Counter(region.kind for region in regions))}
        except (GEOSException, RuntimeError, ValueError, KeyError) as error:
            country.metadata.update({"targetZones": target_zones(country.area, rules), "zones": 0,
                                     "status": "pending", "error": str(error), "unlock": None})
            row = {"regions": 0, "missingReferences": 0, "levels": {}}
        row.update({key: country.metadata[key] for key in ("status", "targetZones", "zones")})
        row.update({"id": country.id, "name": country.es, "areaKm2": round(country.area, 3),
                    "continent": country.metadata["continent"], "error": country.metadata.get("error")})
        country_rows.append(row)
        print(f'{code}: {row["zones"]}/{row["targetZones"]} zones, {row["regions"]} regions, '
              f'{time.perf_counter() - started:.2f} s, {row["status"]}', flush=True)
        if row["error"]:
            print(f'  {row["error"]}', flush=True)
    check_update((output / "world.db").resolve(), all_zones, rules, not selected)
    all_records = [*countries.values(), *disputes, *all_zones]
    world = write_catalog(work / "world.db", "world", version, all_records, {"country", "dispute"}, {"country", "zone"})
    return work, {"version": version, "rulesVersion": rules["rulesVersion"], "generatedDate": rules["sourceDate"],
                  "world": world, "packs": details, "countries": country_rows,
                  "equivalences": rules["equivalences"], "embedded": rules["offlineIncluded"]}


def publish(work, output, manifest, mobile):
    rows = manifest["countries"]
    manifest["summary"] = {"countryCount": len(rows), "readyCountries": sum(row["status"] == "ready" for row in rows),
                           "limitedCountries": sum(row["status"] == "limited-administration" for row in rows),
                           "pendingCountries": sum(row["status"] == "pending" for row in rows),
                           "zones": sum(row["zones"] for row in rows), "regions": sum(row["regions"] for row in rows),
                           "bytes": manifest["world"]["bytes"] + sum(item["bytes"] for item in manifest["packs"].values())}
    manifest["continents"] = sorted({row["continent"] for row in rows})
    # El manifest només s'actualitza quan totes les peces de la generació ja són al destí.
    for filename in ["world.db", *(item["file"] for item in manifest["packs"].values())]:
        staged = work / filename
        if staged.exists():
            staged.replace(output / filename)
    for picture in (work / "diagnostics").glob("*.svg"):
        target = output / "diagnostics" / picture.name
        target.parent.mkdir(exist_ok=True)
        picture.replace(target)
    write_json(output / "manifest.json", manifest)
    table = ["# Catálogo geográfico mundial", "", "| ID | País o unidad cartográfica | km² | Objetivo | Zonas | Regiones | Estado |",
             "| --- | --- | ---: | ---: | ---: | ---: | --- |"]
    for row in manifest["countries"]:
        table.append(f'| {row["id"]} | {row["name"]} | {row["areaKm2"]:,.3f} | {row["targetZones"]} | '
                     f'{row["zones"]} | {row["regions"]} | {row["status"]} |')
    (output / "PAISES.md").write_text("\n".join(table) + "\n", encoding="utf-8")
    if mobile:
        mobile.mkdir(parents=True, exist_ok=True)
        for filename in ["world.db", *(manifest["packs"][code]["file"] for code in manifest["embedded"])]:
            staged = mobile / (filename + ".build")
            shutil.copyfile(output / filename, staged)
            staged.replace(mobile / filename)
        # El manifest mòbil manté el hash de cada paquet i evita obrir bases de dades desconegudes.
        write_json(mobile / "manifest.json", manifest)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=["download", "build", "update", "validate", "maps"])
    parser.add_argument("--cache", type=Path, default=Path(".geography-cache"))
    parser.add_argument("--output", type=Path, default=Path("catalogs/geography"))
    parser.add_argument("--countries", nargs="+", default=[], metavar="ISO")
    parser.add_argument("--offline", action="store_true")
    parser.add_argument("--mobile", type=Path, help="Escriu els recursos mòbils després d'una generació mundial.")
    args = parser.parse_args()
    if args.mobile and args.countries and args.command != "update":
        parser.error("Cal generar el món sencer per actualitzar els recursos mòbils.")
    if args.command == "validate":
        from .validate import validate_export
        validate_export(args.output)
        return
    if args.command == "maps":
        refresh_maps(args.output)
        return
    rules = load_config("rules.json")
    sources = load_config("sources.json")
    selected = {code.upper() for code in args.countries}
    previous_manifest = args.output / "manifest.json"
    previous = json.loads(previous_manifest.read_text(encoding="utf-8")) if previous_manifest.exists() else None
    if args.command == "update" and (not selected or not previous or previous["version"] != rules["catalogVersion"]):
        parser.error("L'actualització parcial requereix --countries i un catàleg existent de la mateixa versió.")
    if args.command == "build" and selected and previous and {item["id"][8:] for item in previous["countries"]} != selected:
        parser.error("Usa una sortida separada per a subconjunts, o el comandament update.")
    paths = {}
    for key, entry in sources.items():
        if selected and "-ADM" in key and key[:3] not in selected:
            continue
        if selected and key == "ICGC-comarques" and "ESP" not in selected:
            continue
        paths[key] = source_file(key, entry, args.cache, args.offline)
        print(f'{key}: {paths[key].stat().st_size:,} bytes · {entry["version"]}', flush=True)
    if args.command == "download":
        return
    work, manifest = assemble(paths, sources, rules, selected, args.output)
    manifest["sources"] = {key: sources[key] for key in paths}
    manifest["zoneThresholds"] = rules["zoneThresholds"]
    if args.command == "update":
        if set(manifest["packs"]) != selected:
            raise ValueError("Una actualització parcial conserva el catàleg anterior si falta algun paquet.")
        manifest["world"] = merge_world(args.output / "world.db", work / "world.db", selected, manifest["version"])
        manifest["packs"] = {**previous["packs"], **manifest["packs"]}
        manifest["sources"] = {**previous["sources"], **manifest["sources"]}
        updated = {row["id"]: row for row in manifest["countries"]}
        manifest["countries"] = sorted(
            [row for row in previous["countries"] if row["id"] not in updated] + list(updated.values()), key=lambda row: row["id"])
    if args.mobile and any(code not in manifest["packs"] for code in rules["offlineIncluded"]):
        raise ValueError("No s'han pogut preparar tots els paquets inclosos a l'aplicació.")
    publish(work, args.output, manifest, args.mobile)
    print(manifest["summary"], flush=True)


if __name__ == "__main__":
    main()
