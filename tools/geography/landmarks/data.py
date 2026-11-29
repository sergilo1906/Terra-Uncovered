"""Carrega extractes públics, conserva les fonts i prepara els candidats locals."""

from dataclasses import dataclass, field
from pathlib import Path
import json
import re
from zipfile import ZipFile

from shapely.geometry import Point

from ..geometry import distance_km
from ..prepare import name_key

CONFIG = Path(__file__).with_name("config.json")
SOURCES = Path(__file__).with_name("sources.json")
CURATED = Path(__file__).with_name("curated.json")


@dataclass
class Place:
    id: str
    name: str
    en: str
    es: str
    lon: float
    lat: float
    icon: str
    category: str
    sources: list
    population: int = 0
    elevation: int | None = None
    official: str | None = None
    articles: int = 0
    heritage: bool = False
    access: str = "reference"
    radius: int | None = None
    locality: bool = False
    relations: set = field(default_factory=set)
    roles: dict = field(default_factory=dict)

    @property
    def point(self):
        return Point(self.lon, self.lat)


def read_config(path):
    return json.loads(path.read_text(encoding="utf-8"))


def valid_coords(lon, lat):
    return -180 <= lon <= 180 and -90 <= lat <= 90 and (lon != 0 or lat != 0)


def geonames_rows(path):
    with ZipFile(path) as archive, archive.open("allCountries.txt") as rows:
        for raw in rows:
            values = raw.rstrip(b"\r\n").split(b"\t")
            if len(values) >= 19:
                yield values


def prefixed_code(values):
    return values[7].decode("ascii", "ignore")


def geoname(values, rules):
    code = prefixed_code(values)
    lon, lat = float(values[5]), float(values[4])
    if not valid_coords(lon, lat):
        return None
    uid = values[0].decode()
    name = values[1].decode("utf-8")
    if re.search(r"\b(military base|military installation|army base|restricted area|abandoned|ghost town|private residence)\b",
                 name, re.IGNORECASE):
        return None
    population = int(values[14] or 0)
    altitude = int(values[15]) if values[15] else None
    if values[6] == b"P":
        icon, category = "reference", "city"
        official = {"PPLC": "national", "PPLCD": "dependency", "PPLG": "seat-of-government",
                    "PPLA": "regional-seat", "PPLA2": "regional-seat", "PPLA3": "regional-seat",
                    "PPLA4": "regional-seat"}.get(code)
        access = "city"
    else:
        icon, category = rules["featureCodes"][code]
        official = None
        access = "exterior" if icon not in rules["shortlistOnly"] and code in ("MNMT", "MUS", "CTHD") else "reference"
    return Place(f"poi:GN{uid}", name, name, name, lon, lat, icon, category,
                 [{"key": "geonames", "id": uid, "feature": code}], population=population,
                 elevation=altitude, official=official, access=access)


def heritage_rows(path):
    rows = read_config(path)["results"]["bindings"]
    for row in rows:
        uid = row["item"]["value"].rsplit("/", 1)[-1]
        match = re.fullmatch(r"Point\(([-+\d.eE]+) ([-+\d.eE]+)\)", row["point"]["value"])
        name = row.get("en", row.get("es", {})).get("value")
        if not match or not name:
            continue
        lon, lat = map(float, match.groups())
        if valid_coords(lon, lat):
            yield Place(f"poi:{uid}", name, row.get("en", {}).get("value", name), row.get("es", {}).get("value", name),
                        lon, lat, "heritage", "heritage", [{"key": "wikidata", "id": uid}],
                        articles=int(row.get("articles", {}).get("value", 0)), heritage=True)


def reviewed_rows(snapshot):
    points = {}
    for row in snapshot["results"]["bindings"]:
        uid = row["item"]["value"].rsplit("/", 1)[-1]
        points.setdefault(uid, []).append(row)
    for uid, settings in read_config(CURATED).items():
        locations = points.get(uid, [])
        if len(locations) != 1:
            continue
        entry = locations[0]
        match = re.fullmatch(r"Point\(([-+\d.eE]+) ([-+\d.eE]+)\)", entry["point"]["value"])
        if not match:
            continue
        lon, lat = map(float, match.groups())
        if not valid_coords(lon, lat):
            continue
        en, es = settings["en"], settings["es"]
        sources = [{"key": "wikidata", "id": uid},
                   {"key": "review", "url": settings["review"]}]
        yield settings["country"], Place(f"poi:{uid}", en, en, es, lon, lat, settings["icon"], settings["category"], sources,
                                         articles=int(entry["articles"]["value"]), access=settings["access"],
                                         radius=settings.get("radius"), locality=settings.get("locality", False))


def merge_sources(preferred, duplicate):
    preferred.sources.extend(source for source in duplicate.sources if source not in preferred.sources)
    preferred.heritage |= duplicate.heritage
    preferred.articles = max(preferred.articles, duplicate.articles)
    preferred.population = max(preferred.population, duplicate.population)
    preferred.official = preferred.official or duplicate.official
    preferred.locality |= duplicate.locality
    return preferred


def deduplicate(places):
    ids, names, sources, removed = {}, {}, {}, 0
    preferred = sorted(places, key=lambda item: (not item.id.startswith("place:"), not any(s["key"] == "review" for s in item.sources),
                                               item.id.startswith("poi:GN"), item.id, item.lon, item.lat))
    for place in preferred:
        identifiers = [(source["key"], source["id"]) for source in place.sources if source.get("id")]
        equivalent = ids.get(place.id) or next((sources[key] for key in identifiers if key in sources), None)
        # Un nom similar no basta. Compareu la classe i la distància, i conserveu les fonts originals.
        kind = "city" if place.category == "city" or place.locality else place.icon
        keys = {(normalized, kind) for name in (place.name, place.en, place.es) if (normalized := name_key(name))}
        if equivalent is None:
            limit = 7 if kind == "city" else 0.22
            equivalent = next((other for key in sorted(keys) for other in names.get(key, [])
                               if distance_km(other.point, place.point) <= limit), None)
        if equivalent is not None:
            merge_sources(equivalent, place)
            ids[place.id] = equivalent
            removed += 1
        else:
            ids[place.id] = place
        for key in keys:
            names.setdefault(key, []).append(ids[place.id])
        for key in identifiers:
            sources[key] = ids[place.id]
    unique = {item.id: item for item in ids.values()}
    return list(unique.values()), removed
