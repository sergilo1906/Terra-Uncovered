"""Agrupa divisions reals i valida el resultat abans d'exportar-lo."""

from dataclasses import dataclass, field
from math import ceil, floor, isfinite, sqrt

from shapely import STRtree, segmentize, union_all
from shapely.geometry import MultiPolygon

from .geometry import area_km2, distance_km, geod, parts, polygonal, valid_coordinates


@dataclass
class Territory:
    id: str
    country: str
    kind: str
    name: str
    en: str
    es: str
    source: str
    geometry: object
    level: int = 0
    metadata: dict = field(default_factory=dict)
    area: float = 0

    def __post_init__(self):
        if not self.area and self.geometry is not None:
            self.area = area_km2(self.geometry)


def target_zones(area, rules):
    return next((count for limit, count in rules["zoneThresholds"] if area <= limit), rules["largestZoneCount"])


def unlock_requirements(kind, area, rules, territory_id=None):
    options = rules["territorialUnlock"]
    kind = options["kindOverrides"].get(territory_id, "comarca" if kind == "district" else kind)
    standard = rules["unlock"].get(kind)
    if standard is None or not isfinite(area) or area <= 0:
        return None
    sites, with_reference, distance = standard
    if kind == "zone":
        with_reference = next((km for limit, km in options["zoneDistance"] if area <= limit),
                              options["largestZoneDistance"])
        distance = 2 * with_reference
    # Fem servir els mateixos llindars i arrodoniment que rulesForTerritory a l'app.
    sensible = max(options["minimumDistanceKm"], floor(sqrt(area) * 20 + 0.5) / 10)
    # Són objectius base: l'app els ajusta als llocs vàlids i a la població coneguda.
    return {"landmarks": sites if area >= 1 else 1, "withReferenceKm": min(with_reference, sensible / 2),
            "distanceOnlyKm": min(distance, sensible), "rulesVersion": options["version"]}


def country_requirements(zones):
    return {"withCapital": ceil(zones * 2 / 3) if zones > 1 else None, "withoutCapital": zones}


def shared_borders(geometries):
    tree = STRtree(geometries)
    edges = {}
    for i, j in zip(*tree.query(geometries, predicate="intersects")):
        if i >= j:
            continue
        border = geometries[i].boundary.intersection(geometries[j].boundary)
        length = geod.geometry_length(border) / 1000
        if length > 0.05:
            edges[int(i), int(j)] = length
    return edges


def group_divisions(divisions, geometries, target, country_area):
    # Primer unim veïns que comparteixen frontera. Si queden illes, triem la unió marítima més propera.
    groups = {i: [i] for i in range(len(divisions))}
    areas = {i: area_km2(geometry) for i, geometry in enumerate(geometries)}
    positions = [geometry.representative_point() for geometry in geometries]
    edges = shared_borders(geometries)
    goal = max(1, country_area / target)
    while len(groups) > target:
        if edges:
            a, b = min(edges, key=lambda pair: (
                (areas[pair[0]] + areas[pair[1]]) / goal - min(edges[pair] / 1200, 0.4), pair))
        else:
            pairs = ((a, b) for a in groups for b in groups if a < b)
            a, b = min(pairs, key=lambda pair: (
                min(distance_km(positions[i], positions[j]) for i in groups[pair[0]] for j in groups[pair[1]]), pair))
        groups[a].extend(groups.pop(b))
        areas[a] += areas.pop(b)
        new_edges = {}
        for (left, right), length in edges.items():
            pair = tuple(sorted((a if left == b else left, a if right == b else right)))
            if pair[0] != pair[1]:
                new_edges[pair] = new_edges.get(pair, 0) + length
        edges = new_edges
    return list(groups.values())


def partition(country, divisions):
    # Les administracions es conserven tal com són. Només el mosaic de zones resol solapaments entre fonts.
    clipped = [polygonal(region.geometry.intersection(country.geometry)) for region in divisions]
    existing = STRtree(clipped)
    regions, geometries = [], []
    for index, (division, geometry) in enumerate(zip(divisions, clipped)):
        earlier = [clipped[i] for i in existing.query(geometry, predicate="intersects") if i < index]
        if earlier:
            overlaps = [shape for shape in earlier if geometry.relate_pattern(shape, "2********")]
            if overlaps:
                geometry = polygonal(geometry.difference(union_all(overlaps)))
        if not geometry.is_empty:
            regions.append(division)
            geometries.append(geometry)
    return regions, geometries


def reference_city(geometry, cities, preferred=None):
    candidates = [city for city in cities if geometry.covers(city.geometry)]
    exact = [city for city in candidates if preferred and preferred.casefold() in
             (city.name.casefold(), city.en.casefold(), city.es.casefold())]
    return max(exact or candidates, key=lambda city: (
        bool(city.metadata["nationalCapital"]), bool(city.metadata["regionalCapital"]),
        city.metadata["population"] or 0, city.id), default=None)


def make_zones(country, divisions, cities, rules):
    target = target_zones(country.area, rules)
    configured = rules["namedZones"].get(country.country)
    divisions, shapes = partition(country, sorted(divisions, key=lambda item: item.id))
    if configured:
        codes = {item.id.rsplit(":", 1)[-1]: index for index, item in enumerate(divisions)}
        expected = [code for _, _, _, members in configured.values() for code in members]
        if set(codes) != set(expected) or len(expected) != len(set(expected)) or len(configured) != target:
            raise ValueError(f"Divisió configurada incompatible: {country.id}. Fonts={sorted(codes)}. Objectiu={target}.")
        entries = [(key, en, es, city, [codes[code] for code in members])
                   for key, (en, es, city, members) in configured.items()]
    elif target == 1 or not divisions:
        entries = [("WHOLE", country.en, country.es, None, list(range(len(divisions))))]
    else:
        entries = []
        for indexes in group_divisions(divisions, shapes, min(target, len(divisions)), country.area):
            seed = max(indexes, key=lambda i: (divisions[i].area, divisions[i].id))
            main = divisions[seed]
            entries.append((main.id.rsplit(":", 1)[-1], main.en, main.es, None, indexes))

    if len(entries) == 1:
        zones = [country.geometry]
        slivers = 0.0
    else:
        zones = [polygonal(union_all([shapes[index] for index in indexes])) for _, _, _, _, indexes in entries]
        remainder = polygonal(country.geometry.difference(union_all(zones)))
        slivers = area_km2(remainder)
        by_zone = [[] for _ in zones]
        tree = STRtree(zones)
        # Si la costa nacional és més detallada, afegim les parts sobrants a la zona més propera.
        for piece in parts(remainder):
            indexes = tree.query_nearest(piece.representative_point(), all_matches=True)
            by_zone[min(map(int, indexes))].append(piece)
        zones = [polygonal(union_all([zone, *pieces])) if pieces else zone for zone, pieces in zip(zones, by_zone)]

    result = []
    for (key, en, es, preferred, indexes), geometry in zip(entries, zones):
        city = reference_city(geometry, cities, preferred)
        region_ids = sorted(divisions[index].id for index in indexes)
        result.append(Territory(f"zone:{country.country}:{key}", country.country, "zone", en, en, es, country.source, geometry,
                                metadata={"regions": region_ids, "reference": city.id if city else None,
                                          "status": "ready" if city else "missing-reference"}))
    quality = validate_partition(country, result)
    country.metadata.update({"targetZones": target, "zones": len(result), "unlock": country_requirements(len(result)),
                             "coverage": quality, "gapInAdministrationKm2": round(slivers, 3),
                             "status": "limited-administration" if len(result) < target else "ready"})
    return result


def validate_partition(country, zones):
    if len({zone.id for zone in zones}) != len(zones) or any(
        zone.geometry.is_empty or not zone.geometry.is_valid or not valid_coordinates(zone.geometry) for zone in zones
    ):
        raise ValueError(f"Zona invàlida o repetida: {country.id}")
    combined = polygonal(union_all([zone.geometry for zone in zones])) if zones else MultiPolygon()
    # Un tall afegeix punts sobre línies lon/lat. Densifiquem les restes perquè la mesura geodèsica
    # interpreti les mateixes vores, també quan GEOS retorna triangles gairebé plans.
    def residual_area(geometry):
        return area_km2(segmentize(geometry, 0.02))

    uncovered = residual_area(country.geometry.difference(combined))
    outside = residual_area(combined.difference(country.geometry))
    tree = STRtree([zone.geometry for zone in zones])
    overlap = sum(residual_area(zones[i].geometry.intersection(zones[j].geometry))
                  for i, j in zip(*tree.query([zone.geometry for zone in zones], predicate="intersects")) if i < j)
    # La tolerància cobreix només arrodoniments de GEOS, també en països molt petits.
    tolerance = max(0.002, country.area / 1e7)
    if max(uncovered, outside, overlap) > tolerance:
        raise ValueError(f"Cobertura invàlida de {country.id}: {uncovered:.6f}/{outside:.6f}/{overlap:.6f} km²")
    return {"uncoveredKm2": round(uncovered, 6), "outsideKm2": round(outside, 6), "overlapKm2": round(overlap, 6),
            "polygonParts": sum(len(parts(zone.geometry)) for zone in zones)}
