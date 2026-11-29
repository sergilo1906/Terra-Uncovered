"""Operacions comunes per arreglar, mesurar i desar els polígons."""

from array import array
from math import isfinite
from struct import pack
from sys import byteorder

from pyproj import Geod
from shapely import force_2d, make_valid, normalize, orient_polygons, union_all
from shapely.geometry import MultiPolygon, Polygon

geod = Geod(ellps="WGS84")


def parts(geometry):
    if geometry.is_empty:
        return []
    if geometry.geom_type == "Polygon":
        return [geometry]
    if geometry.geom_type in ("MultiPolygon", "GeometryCollection"):
        return [polygon for part in geometry.geoms for polygon in parts(part)]
    return []


def polygonal(geometry, tolerance=0):
    """Recupera les parts amb superfície i conserva les illes i els forats."""
    geometry = force_2d(geometry)
    if not geometry.is_valid:
        geometry = make_valid(geometry, method="structure", keep_collapsed=False)
    polygons = parts(geometry)
    if not polygons:
        return MultiPolygon()
    cleaned = MultiPolygon(polygons)
    if not cleaned.is_valid:
        cleaned = union_all(polygons)
    if tolerance:
        cleaned = cleaned.simplify(tolerance, preserve_topology=True)
    return normalize(cleaned)


def area_km2(geometry):
    # WGS84 mesura l'àrea sobre l'el·lipsoide, amb els forats restats pel sentit de l'anell.
    return sum(abs(geod.geometry_area_perimeter(polygon)[0]) for polygon in parts(orient_polygons(geometry))) / 1e6


def distance_km(a, b):
    return geod.inv(a.x, a.y, b.x, b.y)[2] / 1000


def valid_coordinates(geometry):
    return all(isfinite(value) for value in geometry.bounds) and (
        -180.000001 <= geometry.bounds[0] <= geometry.bounds[2] <= 180.000001
        and -90 <= geometry.bounds[1] <= geometry.bounds[3] <= 90
    )


def encode_polygon(polygon: Polygon):
    """Cada anell conserva els vèrtexs en enters de milionèsima de grau."""
    rings = [polygon.exterior, *polygon.interiors]
    fields = [pack("<I", len(rings))]
    for ring in rings:
        coordinates = array("i", (round(value * 1_000_000) for pair in ring.coords for value in pair))
        if byteorder != "little":
            coordinates.byteswap()
        fields.extend((pack("<I", len(coordinates) // 2), coordinates.tobytes()))
    return b"".join(fields)
