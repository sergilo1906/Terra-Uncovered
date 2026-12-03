"""Proves independents del generador i consultes sobre els fitxers mundials exportats."""

from pathlib import Path
from contextlib import closing
import json
import os
import sqlite3
from tempfile import TemporaryDirectory
import unittest

from shapely.geometry import Polygon, box

from tools.geography.export import check_update, merge_world, write_catalog
from tools.geography.geometry import area_km2, encode_polygon, polygonal
from tools.geography.sources import load_config, sha256, source_file
from tools.geography.validate import decode_polygon, locate_file, validate_export
from tools.geography.zones import Territory, country_requirements, make_zones, target_zones, unlock_requirements

rules = load_config("rules.json")
output = Path(os.environ.get("TERRA_GEOGRAPHY_CATALOG", "catalogs/geography"))


class DivisionTests(unittest.TestCase):
    def test_each_threshold_on_both_sides(self):
        expected = (1, 2, 3, 4, 5, 6, 8, 12, 16, 24)
        limits = (1000, 10000, 50000, 100000, 250000, 500000, 1000000, 3000000, 7000000)
        for index, limit in enumerate(limits):
            with self.subTest(limit=limit):
                self.assertEqual(target_zones(limit, rules), expected[index])
                self.assertEqual(target_zones(limit + 1, rules), expected[index + 1])

    def test_unlock_configuration_uses_actual_zone_count(self):
        for zones, needed in [(1, None), (4, 3), (5, 4), (6, 4), (8, 6), (12, 8), (16, 11), (24, 16)]:
            self.assertEqual(country_requirements(zones), {"withCapital": needed, "withoutCapital": zones})
        self.assertLess(unlock_requirements("zone", 0.4, rules)["distanceOnlyKm"], 2)

    def test_unlock_metadata_matches_mobile_distance_bands_and_overrides(self):
        for area, km in [(10000, 40), (10001, 60), (50000, 60), (50001, 80),
                         (150000, 80), (150001, 100)]:
            with self.subTest(area=area):
                requirement = unlock_requirements("zone", area, rules)
                self.assertEqual(requirement["withReferenceKm"], km)
                self.assertEqual(requirement["distanceOnlyKm"], km * 2)
                self.assertEqual(requirement["rulesVersion"], rules["territorialUnlock"]["version"])
        cork = unlock_requirements("group", 7504, rules, "group:IRL:CORK")
        self.assertEqual((cork["withReferenceKm"], cork["distanceOnlyKm"]), (25, 50))
        self.assertEqual(unlock_requirements("district", 2000, rules)["distanceOnlyKm"], 20)
        self.assertIsNone(unlock_requirements("zone", 0, rules))

    def test_polygon_repair_and_hole_encoding(self):
        before = box(0, 0, 2, 2).difference(box(0.3, 0.4, 0.7, 1))
        self.assertEqual(decode_polygon(encode_polygon(before)), before)
        self.assertGreater(area_km2(before), 45000)
        crossed = Polygon([(0, 0), (2, 2), (0, 2), (2, 0), (0, 0)])
        self.assertTrue(polygonal(crossed).is_valid)

    def test_islands_and_deterministic_zone_ids(self):
        country = Territory("country:TST", "TST", "country", "Test", "Test", "Test", "test",
                            box(0, 0, 2, 1).union(box(5, 0, 5.1, 0.1)))
        divisions = [Territory(f"region:TST:{name}", "TST", "region", name, name, name, "test", geometry)
                     for name, geometry in [("a", box(0, 0, 1, 1)), ("b", box(1, 0, 2, 1)), ("c", box(5, 0, 5.1, 0.1))]]
        result = make_zones(country, divisions, [], rules)
        again = make_zones(country, list(reversed(divisions)), [], rules)
        self.assertEqual([zone.id for zone in result], [zone.id for zone in again])
        self.assertEqual(country.metadata["coverage"]["uncoveredKm2"], 0)
        self.assertEqual(country.metadata["coverage"]["overlapKm2"], 0)
        self.assertGreaterEqual(country.metadata["coverage"]["polygonParts"], 3)

    def test_stable_migrations_and_binary_reproducibility(self):
        with TemporaryDirectory() as folder:
            path = Path(folder) / "world.db"
            zone = Territory("zone:TST:A", "TST", "zone", "A", "A", "A", "test", box(0, 0, 1, 1),
                             metadata={"regions": ["region:TST:A"]})
            a = write_catalog(path, "world", 1, [zone], {"zone"}, {"zone"})
            b = write_catalog(path, "world", 1, [zone], {"zone"}, {"zone"})
            self.assertEqual(a, b)
            check_update(path, [zone], rules, True)
            zone.id = "zone:TST:B"
            with self.assertRaises(ValueError):
                check_update(path, [zone], rules, True)
            check_update(path, [zone], dict(rules, equivalences={"zone:TST:A": ["zone:TST:B"]}), True)

    def test_caches_exact_source_and_rejects_changed_payload_offline(self):
        with TemporaryDirectory() as folder:
            root = Path(folder)
            path = root / "test.geojson"
            path.write_bytes(b"fixture")
            entry = {"file": path.name, "sha256": sha256(path)}
            self.assertEqual(source_file("test", entry, root, True), path)
            path.write_bytes(b"modified")
            with self.assertRaisesRegex(ValueError, "hash"):
                source_file("test", entry, root, True)

    def test_partial_update_replaces_only_selected_country_and_keeps_a_stable_index(self):
        with TemporaryDirectory() as folder:
            root = Path(folder)
            original = root / "old.db"
            update = root / "new.db"
            first = Territory("country:AAA", "AAA", "country", "A", "A", "A", "test", box(0, 0, 1, 1))
            second = Territory("country:BBB", "BBB", "country", "B", "B", "B", "test", box(4, 4, 5, 5))
            before = write_catalog(original, "world", 1, [first, second], {"country"}, {"country"})
            changed = Territory("country:AAA", "AAA", "country", "A", "A", "A", "test", box(0, 0, 3, 3))
            write_catalog(update, "world", 1, [changed], {"country"}, {"country"})
            versions = merge_world(original, update, {"AAA"}, 1)
            self.assertIn(first.id, locate_file(update, 2, 2))
            self.assertIn(second.id, locate_file(update, 4.5, 4.5))
            self.assertEqual(sha256(original), before["sha256"])
            write_catalog(update, "world", 1, [changed], {"country"}, {"country"})
            self.assertEqual(merge_world(original, update, {"AAA"}, 1), versions)


@unittest.skipUnless((output / "manifest.json").is_file(), "Cal generar el catàleg mundial abans de provar-lo.")
class WorldCatalogTests(unittest.TestCase):
    def test_integrity_and_spatial_query_plan(self):
        manifest = validate_export(output)
        self.assertGreaterEqual(manifest["summary"]["countryCount"], 200)
        self.assertGreaterEqual(manifest["summary"]["zones"], 700)

    def country(self, code, longitude, latitude):
        self.assertIn(f"country:{code}", locate_file(output / "world.db", longitude, latitude))

    def test_irish_cities_counties_and_border(self):
        samples = [
            ("CO-CITY", "city", -8.4756, 51.8985, "MUNSTER"),
            ("CO", "county", -8.658, 51.886, "MUNSTER"),
            ("CO", "county", -8.523, 51.705, "MUNSTER"),
            ("D-CITY", "city", -6.2603, 53.3498, "LEINSTER"),
            ("G-CITY", "city", -9.051, 53.273, "CONNACHT"),
            ("LK", "county", -8.6267, 52.6638, "MUNSTER"),
            ("DL", "county", -8.1096, 54.6549, "ULSTER"),
        ]
        for identifier, kind, lon, lat, zone in samples:
            with self.subTest(region=identifier, lon=lon):
                self.country("IRL", lon, lat)
                local = locate_file(output / "IRL.db", lon, lat)
                self.assertIn(f"{kind}:IRL:{identifier}", local)
                self.assertIn(f"zone:IRL:{zone}", local)
        city = locate_file(output / "IRL.db", -8.4756, 51.8985)
        self.assertIn("group:IRL:CORK", city)
        self.assertNotIn("county:IRL:CO", city)
        belfast = locate_file(output / "world.db", -5.9301, 54.5973)
        self.assertIn("country:GBR", belfast)
        self.assertNotIn("country:IRL", belfast)

    def test_spanish_municipalities_regions_and_islands(self):
        for identifier, longitude, latitude, region in [
            ("08019", 2.1734, 41.3851, "CT"), ("43148", 1.2445, 41.1189, "CT"), ("43123", 1.1087, 41.1498, "CT"),
            ("17079", 2.8214, 41.9794, "CT"), ("25120", 0.6222, 41.6176, "CT"), ("28079", -3.7038, 40.4168, "MD"),
            ("41091", -5.9845, 37.3891, "AN"), ("48020", -2.935, 43.263, "PV"), ("07040", 2.6502, 39.5696, "IB"),
            ("38038", -16.2518, 28.4636, "CN"), ("51001", -5.3213, 35.8894, "CE"), ("52001", -2.9381, 35.2923, "ML"),
        ]:
            with self.subTest(municipality=identifier):
                self.country("ESP", longitude, latitude)
                local = locate_file(output / "ESP.db", longitude, latitude)
                self.assertIn(f"municipality:ESP:{identifier}", local)
                self.assertIn(f"region:ESP:{region}", local)
        self.assertIn("comarca:ESP:08", locate_file(output / "ESP.db", 1.1087, 41.1498))

    def test_other_continents_microstates_and_ocean(self):
        for code, x, y in [
            ("VAT", 12.4532, 41.9041), ("AND", 1.5218, 42.5078), ("MCO", 7.4246, 43.7384), ("SMR", 12.4578, 43.9424),
            ("LUX", 6.1319, 49.6116), ("BEL", 4.3517, 50.8503), ("PRT", -9.1393, 38.7223), ("CHE", 7.4474, 46.9480),
            ("NLD", 4.9041, 52.3676), ("FRA", 2.3522, 48.8566), ("DEU", 13.405, 52.52),
            ("ARG", -58.3816, -34.6037), ("BRA", -47.8825, -15.7942), ("USA", -77.0369, 38.9072),
            ("CAN", -75.6972, 45.4215), ("CHN", 116.4074, 39.9042), ("AUS", 149.13, -35.2809),
            ("JPN", 139.6917, 35.6895), ("PHL", 120.9842, 14.5995), ("IDN", 106.8456, -6.2088),
            ("NZL", 174.7762, -41.2865), ("ISL", -21.9426, 64.1466), ("RUS", -170.0, 66.12),
            ("RUS", 179.3, 65.57), ("ATA", 20, -84),
        ]:
            with self.subTest(country=code, x=x):
                self.country(code, x, y)
        self.assertEqual(locate_file(output / "world.db", -140, 0), {})
        self.assertNotIn("country:ITA", locate_file(output / "world.db", 12.4532, 41.9041))
        self.assertTrue(any(kind == "dispute" for kind, _ in locate_file(output / "world.db", -5.3213, 35.8894).values()))

    def test_manifest_matches_zone_coverage(self):
        manifest = json.loads((output / "manifest.json").read_text(encoding="utf-8"))
        with closing(sqlite3.connect(output / "world.db")) as db:
            for entry in manifest["countries"]:
                if entry["status"] == "pending":
                    self.assertTrue(entry["error"])
                    continue
                data, = db.execute("SELECT detail FROM entities WHERE id = ?", (entry["id"],)).fetchone()
                country = json.loads(data)
                self.assertEqual(country["unlock"], country_requirements(entry["zones"]))
                self.assertLessEqual(country["coverage"]["outsideKm2"], max(0.002001, entry["areaKm2"] / 1e7 + 1e-6))


if __name__ == "__main__":
    unittest.main()
