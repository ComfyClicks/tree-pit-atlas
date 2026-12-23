"""Pinned official ACS cells, weighting invariants and NY county scope."""
import json
from pathlib import Path
import unittest
from scripts.population import grouped_median, merge, TABLES


class Population(unittest.TestCase):
    def setUp(self):
        self.profiles = json.loads(Path("data/population.json").read_text())["profiles"]

    def test_scope(self):
        rows = self.profiles
        self.assertEqual(len(rows), 163)
        for k, (geo, pop) in {
            "16-3": ("5101900US3603081", 184209),
            "16-16": ("5101900US3616005", 72024),
            "15-34": ("612U900US36034005", 238741),
            "15-36": ("612U900US36036005", 238946),
        }.items():
            self.assertEqual(rows[k]["geo"], geo)
            self.assertEqual(rows[k]["population"][0], pop)
        self.assertEqual(rows["16-3"]["population"][1], 4249)
        self.assertEqual(rows["16-7"]["income"], [88575, 2409])
        self.assertEqual(rows["city"]["income"], [80483, 601])
        self.assertEqual(rows["city"]["age"], [38.2, 0.1])
        self.assertAlmostEqual(rows["13-50"]["population"][0], 171684.67)
        self.assertEqual(rows["13-50"]["split"], [8.84, 8.62])

    def test_reconciliation(self):
        for prefix, n in zip(["13-", "14-", "15-", "16-", "b"], [51, 65, 28, 13, 5]):
            rows = [r for k, r in self.profiles.items() if k.startswith(prefix)]
            self.assertEqual(len(rows), n)
            for metric in ("population", "adults", "households", "assessed", "units"):
                self.assertAlmostEqual(sum(r[metric][0] for r in rows), self.profiles["city"][metric][0], delta=.1)
            for r in rows:
                self.assertEqual(bool(r["geo"]), prefix != "13-")
                self.assertGreaterEqual(r["coverage"], 99)
                self.assertTrue(100 >= r["highschool"][0] >= r["college"][0] >= r["graduate"][0] >= 0)
                for keys in ("under18 young middle older", "low lower mid upper top", "renter owner",
                             "latino white black native pacific asian multiple other"):
                    self.assertAlmostEqual(sum(r[k][0] for k in keys.split()), 100, delta=.05)

    def test_weights_and_median(self):
        tables = {k: {"1500000USx": [100, 1]} for k in TABLES}
        d = merge(tables, {"x": {1: [3, 1], 2: [1, 4]}})
        self.assertEqual(d[1]["b01003"][0], 75)
        self.assertEqual(d[1]["covered"][0], 20)
        self.assertEqual(grouped_median([1, 4, 1], [0, 10, 20]), 15)
        self.assertIsNone(grouped_median([1, 0, 4], [0, 10, 20]))
