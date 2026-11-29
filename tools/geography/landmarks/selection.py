"""Relaciona amb els polígons de la fase 12 i selecciona una mostra equilibrada."""

from collections import defaultdict
from contextlib import closing
from dataclasses import dataclass
from math import log, sqrt
import json
import sqlite3

from shapely import STRtree, prepare
from shapely.geometry import Polygon

from ..geometry import geod, distance_km, polygonal
from ..prepare import name_key
from ..sources import features
from ..validate import decode_polygon
from .data import Place


@dataclass(frozen=True)
class Division:
    id: str
    kind: str
    name: str
    area: float
    metadata: dict


class BoundaryIndex:
    def __init__(self, file, kinds=None):
        self.records = {}
        self.parts = []
        self.owners = []
        with closing(sqlite3.connect(file.resolve().as_uri() + "?mode=ro", uri=True)) as db:
            for row in db.execute("SELECT id, kind, name, area, detail FROM entities ORDER BY id"):
                uid, kind, name, area, detail = row
                if kind != "reference" and (kinds is None or kind in kinds):
                    self.records[uid] = Division(uid, kind, name, area, json.loads(detail))
            for uid, rings in db.execute("SELECT entity_id,rings FROM polygons ORDER BY id"):
                if uid in self.records:
                    self.parts.append(decode_polygon(rings))
                    self.owners.append(uid)
        self.index = STRtree(self.parts)
        prepare(self.parts)

    def at(self, point):
        return {self.owners[i] for i in self.index.query(point) if self.parts[i].covers(point)}


def cities_from_phase12(file):
    with closing(sqlite3.connect(file.resolve().as_uri() + "?mode=ro", uri=True)) as db:
        for uid, name, en, es, lon, lat, raw in db.execute(
            "SELECT id,name,en,es,lon,lat,detail FROM entities WHERE kind='reference' ORDER BY id"
        ):
            meta = json.loads(raw)
            role = "national" if meta["nationalCapital"] else "regional-seat" if meta["regionalCapital"] else None
            sources = [{"key": "natural-earth", "id": uid}]
            if meta.get("wikidata"):
                sources.append({"key": "wikidata", "id": meta["wikidata"]})
            yield Place(uid, name, en, es, lon, lat, "reference", "city", sources,
                        population=max(0, meta["population"] or 0), official=role, access="city")


def radius_polygon(place, radius):
    coordinates = [geod.fwd(place.lon, place.lat, degrees, radius)[:2] for degrees in range(0, 360, 9)]
    # Els radis travessant 180° es tallen com els polígons del catàleg territorial.
    if max(x for x, _ in coordinates) - min(x for x, _ in coordinates) > 180:
        from shapely.affinity import translate
        from shapely.geometry import box
        from shapely import union_all
        geometry = Polygon([(x + 360 if x < 0 else x, y) for x, y in coordinates])
        return polygonal(union_all([geometry.intersection(box(0, -90, 180, 90)),
                                    translate(geometry.intersection(box(180, -90, 360, 90)), xoff=-360)]))
    return Polygon(coordinates)


class UrbanIndex:
    def __init__(self, file):
        self.shapes = [polygonal(shape, 0.0001) for _, shape in features(file)]
        self.index = STRtree(self.shapes)

    def visit_area(self, place, rules):
        if place.access == "reference":
            return None, 0, "review-required"
        if place.category == "city" or place.locality:
            point = place.point
            matches = self.index.query(point, predicate="within")
            radius = int(min(2200, max(450, 310 + sqrt(place.population or 3500) * 3.2)))
            disk = radius_polygon(place, radius)
            duration = rules["dwellMs"]["town" if place.locality else "city"]
            if len(matches):
                urban = self.shapes[matches[0]]
                clipped = polygonal(urban.intersection(disk))
                if not clipped.is_empty:
                    return clipped, duration, "urban-footprint"
            # Un nucli històric necessita una petjada urbana identificable per comptar com a visita.
            if place.locality:
                return None, 0, "review-required"
            return disk, duration, "approximate-city"
        radius = place.radius or (85 if place.icon == "museum" else 65)
        # Un punt automàtic només és elegible a l'entorn urbà. Fora del nucli cal una revisió del pas públic.
        if place.access == "exterior" and not place.radius and not len(self.index.query(place.point, predicate="within")):
            return None, 0, "review-required"
        duration = rules["dwellMs"]["nature" if place.category in ("nature", "landscape") else "landmark"]
        return radius_polygon(place, radius), duration, "exterior"


def score(place, weights):
    reviewed = any(entry["key"] == "review" for entry in place.sources)
    geonames = any(entry["key"] == "geonames" for entry in place.sources)
    return ((weights["reviewed"] if reviewed else 0) + (weights["heritage"] if place.heritage else 0)
            + (weights["geonames"] if geonames else 0) + (weights["public"] if place.access == "public" else 0)
            + (weights["official"] if place.official else 0) + weights["classification"]
            + min(weights["sitelinksCap"], round(log(place.articles + 1, 2) * 2)))


def rank(choices, limit, weights, partitions):
    selected = []
    categories, subdivisions = set(), set()
    remaining = {place.id: place for place in choices}
    scores = {place.id: score(place, weights) for place in choices}
    nearest = {}
    while remaining and len(selected) < limit:
        def interest(place):
            division = partitions.get(place.id)
            distance = nearest.get(place.id, 0)
            return (scores[place.id]
                    + (weights["newCategory"] if place.category not in categories else 0)
                    + (weights["newSubdivision"] if division and division not in subdivisions else 0)
                    + min(weights["distanceCap"], log(1 + distance, 2) * 3))
        chosen = max(remaining.values(), key=lambda place: (interest(place), place.id))
        selected.append(chosen)
        categories.add(chosen.category)
        if value := partitions.get(chosen.id):
            subdivisions.add(value)
        del remaining[chosen.id]
        for uid, other in remaining.items():
            distance = geod.inv(other.lon, other.lat, chosen.lon, chosen.lat)[2] / 1000
            nearest[uid] = min(nearest.get(uid, float("inf")), distance)
    return selected


def assign_roles(country, country_id, geography, places, rules):
    by_territory = defaultdict(list)
    for place in places:
        for territory in place.relations:
            by_territory[territory].append(place)
    national = [place for place in places if place.category == "city" and country_id in place.relations
                and place.official in ("national", "dependency", "seat-of-government")]
    overrides = {name_key(key): value for key, value in rules["capitalRoles"].get(country, {}).items()}
    if overrides:
        national = [place for place in places if place.category == "city" and name_key(place.name) in overrides
                    and country_id in place.relations]
        national = list({name_key(place.name): place for place in sorted(national,
                         key=lambda item: (item.id.startswith("place:"), bool(item.official), item.population))}.values())
    else:
        # El registre més recent amb codi PPLC preval sobre una capital heretada d'un atles antic.
        current = [place for place in national if any(source.get("feature") == "PPLC" for source in place.sources)]
        if current:
            national = [*current, *(place for place in national
                                      if any(source.get("feature") in ("PPLG", "PPLCD") for source in place.sources)
                                      and place not in current)]
    for place in national:
        features = {source.get("feature") for source in place.sources}
        default_role = next((kind for code, kind in (("PPLC", "national"), ("PPLG", "seat-of-government"),
                                                    ("PPLCD", "dependency")) if code in features), place.official)
        role, eligible, url = overrides.get(name_key(place.name), (default_role, default_role == "national", None))
        place.roles[country_id] = {"type": role, "eligible": eligible, "source": url}
    for uid, area in geography.records.items():
        if area.kind == "country":
            continue
        candidates = [place for place in by_territory[uid] if place.category == "city" and not place.locality]
        if not candidates:
            continue
        # Una coincidència amb un punt de referència anterior té preferència només si continua dins la zona.
        reference = area.metadata.get("reference")
        seat_code = {"region": "PPLA", "province": "PPLA2", "county": "PPLA2"}.get(area.kind)
        seats = {place.id for place in candidates
                 if seat_code and any(source.get("feature") == seat_code for source in place.sources)}
        best = sorted(candidates, key=lambda place: (place.id != reference, place.id not in seats, -place.population, place.id))
        amount = 1 if area.kind != "zone" or area.area < 100_000 else 3
        selected = [best[0]]
        for place in best[1:]:
            if len(selected) >= amount:
                break
            if place.population >= 12_000 and all(distance_km(place.point, other.point) >= 80 for other in selected):
                selected.append(place)
        for place in selected:
            role = "regional-seat" if place.id in seats else "exploration-reference"
            place.roles[uid] = {"type": role, "eligible": True, "source": None}
