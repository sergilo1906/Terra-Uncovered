"""Llegeix les fonts i conserva els codis oficials quan existeixen."""

from collections import defaultdict
from unicodedata import normalize

from shapely import STRtree, union_all

from .geometry import area_km2, polygonal
from .sources import features
from .zones import Territory

community_codes = {
    "Andalucía": "AN", "Aragón": "AR", "Principado de Asturias": "AS", "Illes Balears": "IB",
    "Canarias": "CN", "Cantabria": "CB", "Castilla y León": "CL", "Castilla-La Mancha": "CM",
    "Cataluña/Catalunya": "CT", "Comunitat Valenciana": "VC", "Extremadura": "EX", "Galicia": "GA",
    "Comunidad de Madrid": "MD", "Región de Murcia": "MC", "Comunidad Foral de Navarra": "NC",
    "País Vasco/Euskadi": "PV", "La Rioja": "RI", "Ciudad Autónoma de Ceuta": "CE", "Ciudad Autónoma de Melilla": "ML",
}
province_names = (
    "Alava|Albacete|Alicante|Almeria|Avila|Badajoz|Balears, Illes|Barcelona|Burgos|Caceres|Cadiz|Castellon|"
    "Ciudad Real|Cordoba|Coruna|Cuenca|Girona|Granada|Guadalajara|Gipuzkoa|Huelva|Huesca|Jaen|Leon|Lleida|"
    "Rioja, La|Lugo|Madrid|Malaga|Murcia|Navarra|Ourense|Asturias|Palencia|Palmas, Las|Pontevedra|Salamanca|"
    "Santa Cruz de Tenerife|Cantabria|Segovia|Sevilla|Soria|Tarragona|Teruel|Toledo|Valencia|Valladolid|Bizkaia|"
    "Zamora|Zaragoza|Ceuta|Melilla"
).split("|")
municipality_codes = {
    "63506558612327": "08019", "4605991862597": "43148", "47131195020786": "43123", "81205253236293": "17079",
    "8187928350090": "25120", "99603285877815": "28079", "46971429846502": "41091", "94107019656400": "48020",
    "37133328486010": "07040", "26952299755348": "38038", "84773333155667": "51001", "36554934506719": "52001",
}


def value(properties, name, default=None):
    result = properties.get(name)
    return default if result in (None, "", "-99", -99, "NA") else result


def name_key(name):
    return "".join(letter for letter in normalize("NFKD", name).casefold() if letter.isascii() and letter.isalnum())


def natural_earth(paths, selected):
    countries, regions, cities, disputes = {}, defaultdict(list), defaultdict(list), []
    codes = {}
    for p, raw in features(paths["countries"]):
        source_code = p["adm0_a3"]
        iso = value(p, "iso_a3", value(p, "iso_a3_eh"))
        code = iso if iso and iso not in ("XKX", "XKS", "XKO") else source_code
        if code in countries:
            code = source_code
        if selected and code not in selected:
            continue
        geometry = polygonal(raw)
        if code in countries:
            raise ValueError(f"Clau de país duplicada: {code}")
        codes[source_code] = code
        countries[code] = Territory(f"country:{code}", code, "country", p["admin"],
                                     value(p, "name_en", p["name"]), value(p, "name_es", p["name"]), "countries", geometry,
                                     metadata={"iso": iso, "legacyId": p["sov_a3"], "type": p["type"],
                                               "continent": p["continent"], "sourceId": source_code,
                                               "sovereignty": p["sovereignt"]})

    if "VAT" in countries:
        old = countries["VAT"].geometry
        vatican = polygonal(next(features(paths["VAT-ADM0"]))[1])
        countries["VAT"].geometry = vatican
        countries["VAT"].area = area_km2(vatican)
        countries["VAT"].source = "VAT-ADM0"
        if "ITA" in countries:
            italy = countries["ITA"]
            italy.geometry = polygonal(union_all([italy.geometry, old]).difference(vatican))
            italy.area = area_km2(italy.geometry)
            italy.metadata["boundaryAdjustment"] = "VAT-ADM0"

    for p, raw in features(paths["regions"]):
        code = codes.get(p["adm0_a3"])
        if not code or code in ("IRL", "ESP", "VAT"):
            continue
        iso = value(p, "iso_3166_2")
        key = iso or f"NE-{p['ne_id']}"
        # Alguns codis ISO antics es repeteixen. L'identificador propi de la font els distingeix.
        if any(item.id == f"region:{code}:{key}" for item in regions[code]):
            key = f"NE-{p['ne_id']}"
        # La font marca alguns trossos sense administració. La geometria del país ja els conserva.
        name = value(p, "name")
        if not name or name.strip() in ("-", "?"):
            continue
        geometry = polygonal(raw)
        if not geometry.is_empty:
            regions[code].append(Territory(f"region:{code}:{key}", code, "region", name, value(p, "name_en", name),
                                              value(p, "name_es", name), "regions", geometry, 1,
                                              {"officialType": p["type_en"], "iso": iso, "legacyId": p["adm1_code"],
                                               "wikidata": value(p, "wikidataid")}))

    for p, point in features(paths["cities"]):
        code = codes.get(p["adm0_a3"])
        if not code:
            continue
        name = p["name"]
        wikidata = value(p, "wikidataid")
        cities[code].append(Territory(f"place:{code}:{wikidata or p['ne_id']}", code, "reference", name,
                                         value(p, "name_en", name), value(p, "name_es", name), "cities", point,
                                         metadata={"nationalCapital": bool(p["adm0cap"]),
                                                   "regionalCapital": p["featurecla"] == "Admin-1 capital",
                                                   "population": value(p, "pop_max") or None, "wikidata": wikidata}))

    for p, raw in features(paths["disputes"]):
        name = p["name"]
        if raw.geom_type not in ("Polygon", "MultiPolygon"):
            continue
        geometry = polygonal(raw)
        if not geometry.is_empty:
            disputes.append(Territory(f"dispute:NE-{p['ne_id']}", "", "dispute", name, value(p, "name_en", name),
                                          value(p, "name_es", name), "disputes", geometry,
                                          metadata={"officialType": p["featurecla"]}))
    return countries, regions, cities, disputes


def from_boundary(code, kind, level, source, identifier, name, geometry, **metadata):
    return Territory(f"{kind}:{code}:{identifier}", code, kind, name, name, name, source, geometry, level, metadata)


def ireland(paths, country):
    # Els comtats tradicionals defineixen les províncies del joc. Les administracions urbanes tenen fitxa pròpia.
    country.geometry = polygonal(next(features(paths["IRL-ADM0"]))[1], 0.00006)
    country.source = "IRL-ADM0"
    country.area = area_km2(country.geometry)
    counties = [from_boundary("IRL", "county", 1, "IRL-ADM1", p["shapeISO"].removeprefix("IE-"), p["shapeName"],
                              polygonal(g, 0.00006), iso=p["shapeISO"], historic=True)
                for p, g in features(paths["IRL-ADM1"])]
    shapes = [item.geometry for item in counties]
    tree = STRtree(shapes)
    districts = []
    cities = {"Cork City": "CO-CITY", "Dublin City": "D-CITY", "Galway City": "G-CITY",
              "Limerick City": "LK-CITY", "Waterford City": "WD-CITY"}
    for p, g in features(paths["IRL-ADM2"]):
        name = p["shapeName"]
        geometry = polygonal(g, 0.00006)
        if geometry.is_empty:
            continue
        parent = next((counties[i].id for i in tree.query(geometry.representative_point(), predicate="within")), None)
        # Cork, Dublin i Galway tenen ajuntaments propis. La resta conserva el tipus de districte de la font.
        urban = name in ("Cork City", "Dublin City", "Galway City")
        districts.append(from_boundary("IRL", "city" if urban else "district", 2, "IRL-ADM2", cities.get(name, p["shapeID"]),
                                       name, geometry, parent=parent))
    cork = next(item for item in counties if item.id == "county:IRL:CO")
    city = next(item for item in districts if item.id == "city:IRL:CO-CITY")
    municipal_cork = from_boundary("IRL", "county", 1, "IRL-ADM1", "CO", "County Cork",
                                   polygonal(cork.geometry.difference(city.geometry)), excludes=city.id, iso="IE-CO")
    grouped_cork = from_boundary("IRL", "group", 1, "IRL-ADM1", "CORK", "Cork", polygonal(union_all([cork.geometry, city.geometry])),
                                 members=[municipal_cork.id, city.id], administrative=False)
    city.metadata["parent"] = None
    city.metadata["group"] = grouped_cork.id
    for item in (municipal_cork,):
        item.metadata["group"] = grouped_cork.id
    return counties, [item for item in counties if item is not cork] + [municipal_cork, grouped_cork, *districts]


def spain(paths, country):
    autonomous = [from_boundary("ESP", "region", 1, "ESP-ADM1", community_codes[p["shapeName"]], p["shapeName"],
                                polygonal(g, 0.000035), iso="ES-" + community_codes[p["shapeName"]])
                  for p, g in features(paths["ESP-ADM1"])]
    catalonia = next(item for item in autonomous if item.id == "region:ESP:CT")
    catalonia.en, catalonia.es = "Catalonia", "Cataluña"
    # Una sola font per al límit exterior i les comunitats evita retallar Ceuta i Melilla amb una costa menys precisa.
    country.geometry = polygonal(union_all([item.geometry for item in autonomous]))
    country.source = "ESP-ADM1"
    country.area = area_km2(country.geometry)
    province_codes = {name: f"{i:02d}" for i, name in enumerate(province_names, 1)}
    community_tree = STRtree([item.geometry for item in autonomous])
    provinces = []
    for p, g in features(paths["ESP-ADM2"]):
        name = p["shapeName"]
        geometry = polygonal(g, 0.000035)
        parents = community_tree.query(geometry.representative_point(), predicate="within")
        parent = autonomous[parents[0]].id if len(parents) == 1 else None
        provinces.append(from_boundary("ESP", "province", 2, "ESP-ADM2", province_codes[name], name, geometry, parent=parent))

    province_tree = STRtree([item.geometry for item in provinces])
    municipalities = []
    for p, g in features(paths["ESP-ADM3"]):
        name = p["shapeName"]
        geometry = polygonal(g, 0.000035)
        if geometry.is_empty:
            continue
        parents = province_tree.query(geometry.representative_point(), predicate="within")
        parent = provinces[parents[0]].id if len(parents) == 1 else None
        official_code = municipality_codes.get(p["shapeID"].split("B", 1)[-1])
        municipalities.append(from_boundary("ESP", "municipality", 3, "ESP-ADM3", official_code or p["shapeID"],
                                            name, geometry, parent=parent, officialCode=official_code, sourceId=p["shapeID"]))

    comarcas = [from_boundary("ESP", "comarca", 3, "ICGC-comarques", p["CODICOMAR"], p["NOMCOMAR"],
                             polygonal(g, 0.000035), parent="region:ESP:CT", referenceName=p["CAPCOMAR"])
                for p, g in features(paths["ICGC-comarques"])]
    return autonomous, [*autonomous, *provinces, *municipalities, *comarcas]


def lower_divisions(path, source, kind, country, regions, target):
    # Només subdividim una regió gran si la capa inferior cobreix gairebé tot el seu territori.
    tree = STRtree([region.geometry for region in regions])
    children = defaultdict(list)
    detail = []
    for p, raw in features(path):
        geometry = polygonal(raw, 0.0001)
        if geometry.is_empty:
            continue
        candidates = tree.query(geometry.representative_point(), predicate="within")
        parent = regions[candidates[0]] if len(candidates) == 1 else None
        item = from_boundary(country.country, kind, 2, source, p["shapeID"], p["shapeName"], geometry,
                             parent=parent.id if parent else None, administrative=kind != "economic-region")
        detail.append(item)
        if parent:
            children[parent.id].append(item)

    units = list(regions)
    for parent in sorted(regions, key=lambda region: (-region.area, region.id)):
        if len(units) >= target:
            break
        candidates = children[parent.id]
        if len(candidates) < 2:
            continue
        coverage = union_all([item.geometry for item in candidates]).intersection(parent.geometry)
        if coverage.area < parent.geometry.area * 0.97:
            continue
        units.remove(parent)
        units.extend(from_boundary(country.country, item.kind, item.level, source, item.id.rsplit(":", 1)[-1],
                                  item.name, polygonal(item.geometry.intersection(parent.geometry)), **item.metadata)
                     for item in candidates)
    return units, [*regions, *detail]
