"""Mesura consultes amb SQLite i els polígons reals sobre Windows o Linux."""

from contextlib import closing
import argparse
import json
from pathlib import Path
from statistics import median, quantiles
import sqlite3
import time
import tracemalloc

from shapely.geometry import Point

from .export import LATITUDE_BAND
from .validate import POINT_QUERY, decode_polygon


def timed(runs, function):
    timings = []
    for _ in range(runs):
        start = time.perf_counter_ns()
        function()
        timings.append((time.perf_counter_ns() - start) / 1e6)
    return {"medianMs": round(median(timings), 3), "p95Ms": round(quantiles(timings, n=20)[18], 3)}


def workload(path, points):
    uri = path.resolve().as_uri() + "?mode=ro"
    def open_db():
        with closing(sqlite3.connect(uri, uri=True)) as db:
            db.execute("SELECT value FROM meta WHERE key = 'country'").fetchone()
    metrics = {"bytes": path.stat().st_size, "open": timed(25, open_db)}
    with closing(sqlite3.connect(uri, uri=True)) as db:
        index = 0
        def lookup():
            nonlocal index
            x, y = points[index % len(points)]
            index += 1
            point = Point(x, y)
            rows = db.execute(POINT_QUERY, (int(y // LATITUDE_BAND), x, x, y, y))
            return sum(decode_polygon(rings).covers(point) for _, _, _, rings in rows)
        metrics["lookup"] = timed(140, lookup)
        tracemalloc.start()
        _, peak = 0, 0
        try:
            for _ in range(30):
                lookup()
            _, peak = tracemalloc.get_traced_memory()
        finally:
            tracemalloc.stop()
        metrics["pythonPeakMiB"] = round(peak / 1_048_576, 2)
    return metrics


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=Path("catalogs/geography"))
    args = parser.parse_args()
    cases = {
        "world": [(-8.4756, 51.8985), (1.1087, 41.1498), (12.4532, 41.9041), (-75.6972, 45.4215), (-140, 0)],
        "IRL": [(-8.4756, 51.8985), (-8.523, 51.705), (-6.2603, 53.3498)],
        "ESP": [(1.1087, 41.1498), (2.1734, 41.3851), (-3.7038, 40.4168), (-16.2518, 28.4636)],
        "USA": [(-77.0369, 38.9072), (-122.4194, 37.7749), (-149.9003, 61.2181)],
    }
    results = {code: workload(args.output / f"{code}.db", points) for code, points in cases.items()}
    print(json.dumps({"samplesPerCatalog": 140, "openingRuns": 25, "results": results}, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
