"""Proves del catàleg publicat i dels criteris de selecció."""

from pathlib import Path
import json
import unittest

from shapely.geometry import Point

from tools.geography.landmarks.data import Place, deduplicate
from tools.geography.landmarks.selection import rank
from tools.geography.landmarks.validate import NEARBY_QUERY, readonly
from tools.geography.validate import decode_polygon

ROOT = Path(__file__).resolve().parents[3]
CATALOG = ROOT / "catalogs" / "landmarks"
RULES = json.loads((ROOT / "tools" / "geography" / "landmarks" / "config.json").read_text(encoding="utf-8"))


def landmark(uid, name, lon, lat, category="history", en=None):
    return Place(uid, name, en or name, name, lon, lat, "monument", category, [{"key": "geonames", "id": uid}])


class LandmarkTests(unittest.TestCase):
    def test_deduplicates_translations_but_keeps_distant_homonyms(self):
        records = [
            landmark("point:a", "Castell del Rei", 1, 41, en="King's Castle"),
            landmark("point:b", "King's Castle", 1.0005, 41),
            landmark("point:c", "King's Castle", 1.1, 43),
        ]
        remaining, removed = deduplicate(records)
        self.assertEqual(removed, 1)
        self.assertEqual([p.id for p in remaining], ["point:a", "point:c"])
        self.assertEqual(len(remaining[0].sources), 2)

    def test_ranking_covers_more_than_one_subdivision_and_category(self):
        places = [landmark("a", "Same city first", 1, 41), landmark("b", "Same city second", 1.02, 41),
                  landmark("c", "Regional landmark", 4, 41, "nature")]
        places[0].articles = 1_000
        result = rank(places, 2, RULES["scores"], {"a": "west", "b": "west", "c": "east"})
        self.assertEqual([p.id for p in result], ["a", "c"])

    def test_ireland_market_has_usable_area_and_restricted_sites_are_references(self):
        with readonly(CATALOG / "IRL.db") as db:
            place = db.execute("SELECT lat,lon,dwell,detail FROM places WHERE id='poi:Q3054294'").fetchone()
            lat, lon, dwell, detail = place
            self.assertEqual(dwell, 180_000)
            self.assertIn("country:IRL", json.loads(detail)["territories"])
            band = int(lat // .25)
            areas = {uid: decode_polygon(rings) for uid, rings in db.execute(NEARBY_QUERY, (band, band, lon, lon, lat, lat))}
            self.assertTrue(areas["poi:Q3054294"].contains(Point(lon, lat)))
            rows = dict(db.execute("SELECT id,dwell FROM places WHERE id IN ('poi:Q881739','poi:Q1064401','poi:Q840681')"))
            self.assertEqual(rows, {"poi:Q881739": 0, "poi:Q1064401": 0, "poi:Q840681": 0})

    def test_spanish_monument_contributes_to_city_province_region_zone_and_country(self):
        with readonly(CATALOG / "ESP.db") as db:
            row = db.execute("SELECT detail FROM places WHERE id='poi:Q48435'").fetchone()
            self.assertTrue({"country:ESP", "municipality:ESP:08019", "province:ESP:08", "region:ESP:CT",
                             "zone:ESP:NORTHEAST"}.issubset(json.loads(row[0])["territories"]))
            for place in ("poi:Q2746482", "poi:Q5047861"):
                self.assertIsNotNone(db.execute("SELECT 1 FROM places WHERE id=?", (place,)).fetchone())

    def test_multiple_capitals_current_capital_microstate_and_pending_coverage(self):
        with readonly(CATALOG / "ZAF.db") as db:
            rows = [json.loads(value)["roles"]["country:ZAF"]["type"]
                    for value, in db.execute("SELECT detail FROM places WHERE icon='capital'")]
            self.assertEqual(set(rows), {"administrative", "legislative", "judicial"})
        for country, city in (("AND", "Andorra la Vella"), ("BDI", "Gitega")):
            with readonly(CATALOG / f"{country}.db") as db:
                self.assertEqual(db.execute("SELECT name FROM places WHERE icon='capital'").fetchall(), [(city,)])
        with readonly(CATALOG / "VAT.db") as db:
            self.assertIsNotNone(db.execute("SELECT 1 FROM places WHERE country='VAT' LIMIT 1").fetchone())
        manifest = json.loads((CATALOG / "manifest.json").read_text(encoding="utf-8"))
        self.assertEqual(manifest["rulesVersion"], RULES["rulesVersion"])
        self.assertEqual(len(manifest["packs"]), 258)
        self.assertGreater(manifest["summary"]["territoriesPending"], 0)
