"""Mesura la cerca espacial de llocs i els polígons en conjunts reproduïbles."""

from contextlib import closing
from math import floor
from pathlib import Path
from tempfile import TemporaryDirectory
from time import perf_counter
import json
import random
import tracemalloc

from shapely.geometry import Point, box

from ..benchmark import timed
from ..validate import decode_polygon
from .export import open_builder, save_areas
from .validate import NEARBY_QUERY, readonly


def build_fixture(path, amount):
    rng = random.Random(1403)
    with closing(open_builder(path, "test", 1, "benchmark")) as db, db:
        for index in range(amount):
            lon, lat = ((index % 20 - 10) * .003, (index % 80 - 40) * .001) if index % 100 == 0 else (
                rng.uniform(-175, 175), rng.uniform(-75, 75))
            uid = f"test:{index}"
            db.execute("INSERT INTO places VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                       (uid, "TST", uid, uid, uid, lon, lat, "monument", "history", 1, "public", 180000, "exterior", None, "{}"))
            save_areas(db, uid, box(lon - .0006, lat - .0006, lon + .0006, lat + .0006))


def measure(path, points):
    def open_one():
        with readonly(path) as db:
            db.execute("SELECT value FROM meta WHERE key='country'").fetchone()
    with readonly(path) as db:
        index = 0
        def lookup():
            nonlocal index
            lon, lat = points[index % len(points)]
            index += 1
            point = Point(lon, lat)
            south, north = lat - .001, lat + .001
            rows = db.execute(NEARBY_QUERY, (floor(south * 4), floor(north * 4), lon + .001, lon - .001, north, south))
            return sum(decode_polygon(rings).covers(point) for _, rings in rows)

        preparation = timed(30, open_one)
        lookup_time = timed(240, lookup)
        tracemalloc.start()
        try:
            hits = sum(lookup() for _ in range(len(points)))
            peak = tracemalloc.get_traced_memory()[1]
        finally:
            tracemalloc.stop()
    return {"bytes": path.stat().st_size, "opening": preparation, "queryAndGeometry": lookup_time,
            "pythonPeakKiB": round(peak / 1024, 2), "hits": hits}


def main():
    with TemporaryDirectory(prefix="terra-landmark-benchmark-") as temporary:
        results = {}
        for amount in (1_000, 10_000, 100_000):
            path = Path(temporary) / f"{amount}.db"
            start = perf_counter()
            build_fixture(path, amount)
            seconds = round(perf_counter() - start, 3)
            points = [((i % 20 - 10) * .003, (i % 80 - 40) * .001) for i in range(0, 2_400, 100)]
            results[str(amount)] = {**measure(path, points), "buildSeconds": seconds}
        for pack, points in {
            "IRL": [(-8.4741, 51.8976), (-8.4756, 51.8985), (-6.2603, 53.3498)],
            "ESP": [(1.1087, 41.1498), (2.1743, 41.4036), (-3.7038, 40.4168)],
            "world": [(-8.4741, 51.8976), (2.1743, 41.4036), (12.4532, 41.9041), (-140, 0)],
        }.items():
            results[f"real:{pack}"] = measure(Path("catalogs/landmarks") / f"{pack}.db", points)
        print(json.dumps(results, indent=2))


if __name__ == "__main__":
    main()
