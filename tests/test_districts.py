from unittest import TestCase
import sys

import numpy as np
from shapely.geometry import box

sys.path.insert(0, "scripts")
from districts import classify, unique, aggregate, eligible


class Districts(TestCase):
    def test_offshore_boundary_and_ambiguity(self):
        x = np.array([-1, 0, 0.5, 1, 1.5])
        y = np.ones(5) * 0.5
        ids = classify(x, y, {6: box(0, 0, 1, 1), 7: box(1, 0, 2, 1)})
        self.assertEqual(ids.tolist(), [0, 6, 6, -1, 7])
        table = aggregate(unique(ids), np.array([1, 1, 2, 2, 2]),
                          np.array([True, True, False, True, False]),
                          np.array([True, False, True, True, False]))
        self.assertEqual(table[6], [[1, 1, 1, 0, 0], [2, 0, 1, 1, 0]])
        self.assertEqual(sum(p[2] for p in table[0]), 2)

    def test_status_universe(self):
        for site in ("", "Park", "Street"):
            for status in ("Empty", "Populated", "Empty - DNP", "Retired", "Retired - DNP", ""):
                self.assertEqual(eligible(site, status), (site, status) in
                                 {("Street", "Empty"), ("Street", "Populated")})
