"""Genera llocs i capitals des dels extractes locals i els paquets de la fase 12."""

import argparse
from collections import Counter, defaultdict
from contextlib import closing
from dataclasses import asdict
import gzip
import hashlib
import json
import math
from pathlib import Path
import shutil
import sqlite3
import time

from ..export import json_text, write_json
from ..sources import sha256, source_file
from .data import CONFIG, CURATED, SOURCES, Place, deduplicate, geoname, geonames_rows, heritage_rows, prefixed_code, read_config, reviewed_rows
from .export import manifest_entry, reuse_pack, save_pack, save_world
from .selection import BoundaryIndex, UrbanIndex, assign_roles, cities_from_phase12, rank, score


def extract_candidates(path, codes, signature, cache, rules):
    counts = Counter()
    filtered = cache / f"candidates-{signature[:16]}.json.gz"
    if filtered.exists():
        try:
            with gzip.open(filtered, "rt", encoding="utf-8") as stream:
                payload = json.load(stream)
            return {code: [Place(**row) for row in rows] for code, rows in payload["places"].items()}, payload["counts"]
        except (ValueError, OSError, TypeError):
            pass
    places = defaultdict(list)
    city_types = {"PPLC", "PPLCD", "PPLG", "PPLA", "PPLA2", "PPLA3", "PPLA4"}
    for values in geonames_rows(path):
        feature = prefixed_code(values)
        if feature not in city_types and feature not in rules["featureCodes"] and feature != "PPL":
            continue
        if feature == "PPL" and int(values[14] or 0) < 7000:
            continue
        if feature == "PK" and int(values[15] or values[16] or 0) < 1800:
            continue
        if feature in ("PPLA3", "PPLA4") and int(values[14] or 0) < 300:
            continue
        code = codes.get(values[8].decode("ascii", "ignore"))
        if not code:
            continue
        counts["sourceCandidates"] += 1
        try:
            place = geoname(values, rules)
        except (ValueError, UnicodeError):
            place = None
        if place:
            places[code].append(place)
        else:
            counts["invalidOrRestricted"] += 1
    temp = filtered.with_suffix(".build")
    with gzip.open(temp, "wt", encoding="utf-8") as stream:
        payload = {code: [{key: value for key, value in asdict(row).items() if key not in ("relations", "roles")}
                          for row in rows] for code, rows in places.items()}
        json.dump({"places": payload, "counts": dict(counts)}, stream, ensure_ascii=False, separators=(",", ":"))
    temp.replace(filtered)
    return places, dict(counts)


def source_codes(countries_file, geography):
    iso = {}
    for line in countries_file.read_text(encoding="utf-8").splitlines():
        if line and not line.startswith("#"):
            fields = line.split("\t")
            if len(fields) >= 2 and fields[1] in geography:
                iso[fields[0]] = fields[1]
    if "KOS" in geography:
        iso["XK"] = "KOS"
    return iso


def public_records(code, divisions, all_places, urban, rules):
    weights = rules["scores"]
    lookup = {place.id: place for place in all_places}
    places, targets, area_rules, world = [], [], [], set()
    sites = [item for item in all_places if item.category != "city" or item.locality]
    by_territory = defaultdict(list)
    for place in sites:
        for uid in place.relations:
            by_territory[uid].append(place)
    chosen_ids = {place.id for place in all_places if place.roles}
    areas = {}
    for uid, division in sorted(divisions.items()):
        bounds = rules["catalogLimits"].get(division.kind, (2, 6))
        width = max(bounds[0], min(bounds[1], int(bounds[0] + math.log10(max(division.area, 1)))))
        candidates = by_territory[uid]
        for place in candidates:
            if place.id not in areas:
                areas[place.id] = urban.visit_area(place, rules)
        supported = [place for place in candidates if areas[place.id][0] is not None]
        unavailable = [place for place in candidates if areas[place.id][0] is None]
        subdivisions = {}
        for place in candidates:
            allowed = {"zone", "region", "province", "county", "municipality", "city", "district", "comarca"}
            choices = [divisions[key] for key in place.relations if key in divisions and key != uid
                       and divisions[key].kind in allowed and divisions[key].area < division.area * .995]
            if choices:
                subdivisions[place.id] = max(choices, key=lambda item: (item.area, item.id)).id
        # Donem prioritat als llocs visitables. Les fitxes amb accés desconegut poden completar la mostra.
        selected = rank(supported, width, weights, subdivisions)
        if len(selected) < width:
            selected.extend(rank(unavailable, width - len(selected), weights, subdivisions))
        valid = []
        for index, place in enumerate(selected):
            eligible = areas[place.id][0] is not None
            targets.append((uid, place.id, index, int(eligible), subdivisions.get(place.id)))
            chosen_ids.add(place.id)
            if eligible:
                valid.append(place)
        unlock = division.metadata.get("unlock") or {}
        required = min(unlock.get("landmarks", 2 if division.kind in ("district", "municipality", "city") else 3), len(valid))
        spread = len({subdivisions.get(place.id) for place in valid} - {None})
        separate = 2 if required >= 2 and spread >= 2 and division.kind in ("zone", "region", "country") else 1 if required else 0
        status = "ready" if required else "pending"
        area_rules.append((uid, division.name, required, separate, status, len(valid)))
        if division.kind == "zone":
            world.update(place.id for place in valid[:2])
            if not valid and selected:
                world.add(selected[0].id)
    # Conservem les fitxes revisades encara que el límit de selecció del seu territori s'hagi omplert.
    chosen_ids.update(place.id for place in all_places if any(source["key"] == "review" for source in place.sources))
    summary = Counter(candidates=len(sites), countries=1, territories=len(area_rules),
                      withTargets=sum(rule[2] > 0 for rule in area_rules))
    for uid in sorted(chosen_ids):
        place = lookup[uid]
        shape, dwell, area_type = areas.get(uid) or urban.visit_area(place, rules)
        city = place.category == "city" and not place.locality
        nation = place.roles.get(f"country:{code}")
        if nation and (display := rules["capitalDisplay"].get(uid)):
            place.name = place.en = place.es = display
        icon = "capital" if nation and nation["type"] != "dependency" and nation["type"] != "seat-of-government" else place.icon
        if nation or any(territory.startswith("zone:") for territory in place.roles):
            world.add(uid)
        summary["nationalCapitals"] += int(nation is not None and nation["type"] not in ("dependency", "seat-of-government"))
        summary["regionalSeats"] += sum(role["type"] == "regional-seat" for role in place.roles.values())
        summary["referenceCities"] += int(city and any(role["type"] == "exploration-reference" for role in place.roles.values()))
        summary["landmarks"] += int(not city)
        summary["visitableLandmarks"] += int(not city and shape is not None)
        information = {"territories": sorted(place.relations), "roles": place.roles, "sources": place.sources, "population": place.population}
        places.append(((uid, code, place.name, place.en, place.es, place.lon, place.lat, icon, place.category,
                        score(place, weights), place.access, dwell, area_type, place.elevation, json_text(information)), shape))
    summary["territoriesPending"] = summary["territories"] - summary["withTargets"]
    return places, targets, area_rules, world, summary


def fingerprint(*values):
    return hashlib.sha256(json_text(values).encode()).hexdigest()


def build(args):
    rules = read_config(CONFIG)
    sources = read_config(SOURCES)
    files = {key: source_file(key, entry, args.cache, args.offline) for key, entry in sources.items()}
    geography = read_config(args.geography / "manifest.json")
    country_rows = {item["id"].split(":")[-1]: item for item in geography["countries"]}
    iso = source_codes(files["country-info"], country_rows)
    generator = ("build.py", "data.py", "export.py", "selection.py")
    reviewed = read_config(CURATED)
    previous = read_config(args.output / "manifest.json") if args.update else None
    signature = fingerprint(sources, rules, reviewed,
                            [sha256(Path(__file__).with_name(name)) for name in generator])
    args.output.mkdir(parents=True, exist_ok=True)
    candidates, extraction = extract_candidates(files["geonames"], iso, signature, args.cache, rules)
    known_countries = BoundaryIndex(args.geography / "world.db", {"country", "dispute"})
    urban = UrbanIndex(files["urban"])
    selected = set(args.countries or country_rows)
    if selected - country_rows.keys():
        raise ValueError(f"Països desconeguts: {selected - country_rows.keys()}")
    for place in heritage_rows(files["heritage"]):
        owners = {uid.split(":")[-1] for uid in known_countries.at(place.point) if uid.startswith("country:")}
        if len(owners) == 1:
            candidates.setdefault(owners.pop(), []).append(place)
    for code, place in reviewed_rows(read_config(files["reviewed"])):
        candidates.setdefault(code, []).append(place)
    results, metadata, paths, rejected = {}, {}, [], 0
    for code in sorted(selected):
        stage = time.perf_counter()
        boundary = args.geography / f"{code}.db"
        national = f"country:{code}"
        path = args.output / f"{code}.db"
        edition = fingerprint(signature, geography["world"]["sha256"], geography["packs"].get(code))
        summary = reuse_pack(path, edition) if not args.territory else None
        if summary is None:
            local = BoundaryIndex(boundary) if boundary.exists() else None
            divisions = ({**local.records, national: known_countries.records[national]} if local
                         else {national: known_countries.records[national]})
            if args.territory and args.territory not in divisions:
                raise ValueError(f"Territori desconegut: {args.territory}")
            raw = candidates.get(code, [])
            if boundary.exists():
                raw = [*raw, *cities_from_phase12(boundary)]
            places, removed = deduplicate(raw)
            valid = []
            for place in places:
                owners = known_countries.at(place.point)
                if national not in owners or any(uid.startswith("dispute:") for uid in owners) or len(owners) != 1:
                    rejected += 1
                    continue
                place.relations = (local.at(place.point) if local else set()) | {national}
                # Conservem la clau i el punt de GeoNames. La revisió només acredita l'entorn públic.
                if place.id.startswith("poi:GN"):
                    review = reviewed.get(place.id.removeprefix("poi:"))
                    if review and review["country"] == code:
                        place.access, place.radius = review["access"], review["radius"]
                        place.sources.append({"key": "review", "url": review["review"]})
                if args.territory and args.territory not in place.relations:
                    continue
                valid.append(place)
            assign_roles(code, national, local or known_countries, valid, rules)
            payload, targets, visit_rules, global_ids, summary = public_records(code, divisions, valid, urban, rules)
            summary["duplicates"] = removed
            summary["sites"] = len(payload)
            save_pack(path, code, rules["version"], edition, payload, targets, visit_rules, global_ids, dict(summary))
        results[code] = dict(summary)
        metadata[code] = manifest_entry(path)
        paths.append(path)
        print(f'{code}: {summary.get("sites",0)} llocs, {summary.get("nationalCapitals",0)} capitals, {time.perf_counter() - stage:.2f} s', flush=True)
    if previous:
        # Els altres països conserven exactament els fitxers que ja es poden descarregar.
        for code in sorted(previous["packs"].keys() - metadata.keys()):
            path = args.output / f"{code}.db"
            entry = previous["packs"][code]
            if manifest_entry(path) != entry:
                raise ValueError(f"El paquet existent ha canviat: {code}")
            metadata[code] = entry
            results[code] = previous["countries"][code]
            paths.append(path)
        paths.sort()
    save_world(args.output / "world.db", rules["version"], signature, paths)
    summary = Counter()
    for values in results.values():
        summary.update(values)
    summary.update(extraction)
    summary["bytes"] = (args.output / "world.db").stat().st_size + sum(entry["bytes"] for entry in metadata.values())
    manifest = {"version": rules["version"], "rulesVersion": rules["rulesVersion"], "date": rules["date"],
                "world": manifest_entry(args.output / "world.db"), "packs": metadata, "summary": dict(summary),
                "countries": results, "sources": sources, "equivalences": rules["aliases"], "inputExcludedThisRun": rejected}
    write_json(args.output / "manifest.json", manifest)
    report = ["# Catálogo de capitales y lugares", "", "| País | Capitales | Referencias | Lugares | Visitables | Territorios con objetivos | Pendientes |",
              "| --- | ---: | ---: | ---: | ---: | ---: | ---: |"]
    for code, country in sorted(results.items()):
        values = [country.get(key, 0) for key in ("nationalCapitals","referenceCities","landmarks","visitableLandmarks","withTargets","territoriesPending")]
        report.append("| " + " | ".join(map(str, [code, *values])) + " |")
    (args.output / "LUGARES.md").write_text("\n".join(report) + "\n", encoding="utf-8")
    if args.mobile:
        args.mobile.mkdir(parents=True, exist_ok=True)
        for code in ("world", "IRL", "ESP"):
            shutil.copyfile(args.output / f"{code}.db", args.mobile / f"{code}.db")
        write_json(args.mobile / "manifest.json", manifest)
    print(dict(summary), flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=("download", "build", "validate"))
    parser.add_argument("--geography", type=Path, default=Path("catalogs/geography"))
    parser.add_argument("--cache", type=Path, default=Path(".geography-cache/landmarks"))
    parser.add_argument("--output", type=Path, default=Path("catalogs/landmarks"))
    parser.add_argument("--mobile", type=Path)
    parser.add_argument("--offline", action="store_true")
    parser.add_argument("--countries", nargs="+", metavar="ISO")
    parser.add_argument("--update", action="store_true", help="Regenera només els països indicats dins una còpia del catàleg complet.")
    parser.add_argument("--territory", help="Clau estable de la ciutat, regió o zona que vols exportar.")
    args = parser.parse_args()
    if args.territory:
        args.countries = [args.territory.split(":")[1]]
    if args.update and (not args.countries or args.territory):
        parser.error("--update requereix --countries i un manifest previ.")
    if args.mobile and (args.countries or args.territory) and not args.update:
        parser.error("Els recursos de l'aplicació requereixen un catàleg mundial.")
    if args.command == "download":
        for key, entry in read_config(SOURCES).items():
            print(source_file(key, entry, args.cache, args.offline), flush=True)
    elif args.command == "validate":
        from .validate import validate
        validate(args.output, args.geography)
    else:
        build(args)


if __name__ == "__main__":
    main()
