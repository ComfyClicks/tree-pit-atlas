from unittest import TestCase
import sys

sys.path.insert(0, "scripts")
from ingest import flags, physical, day


class Reconciliation(TestCase):
    def test_dates(self):
        self.assertEqual(day("2016 Dec 05 05:50:00 PM"), "2016-12-05")
        self.assertEqual(day("06/14/2020 12:00:00 AM"), "2020-06-14")
        self.assertEqual(day("2023-05-15 04:00:00.0000000"), "2023-05-15")
        self.assertEqual(day(""), "")

    def test_closure_is_not_completion(self):
        self.assertEqual(
            flags(0, [], [[1, "Tree Plant-Street Tree", "Closed", "", "2026-01-02"]]), 8
        )
        self.assertEqual(
            flags(0, [], [[1, "Tree Removal", "Cancel", "2026-01-01"]]), 64
        )
        self.assertEqual(
            flags(0, [], [[1, "Tree Removal", "Closed", "2026-01-01"]]), 12
        )

    def test_independent_events(self):
        self.assertEqual(
            flags(0, [[1, "Full", "", "", "2025-01-01"]], [[1, "Pruning", "Open", ""]]),
            19,
        )
        self.assertEqual(flags(2, [[1, "Full", "", "", ""]], []), 0)
        self.assertEqual(flags(0, [], []), 32)
        self.assertEqual(flags(0, [], [], [1]), 128)

    def test_segment(self):
        self.assertEqual(physical("0003456"), physical("3,456"))
        self.assertFalse(physical("000"))
        self.assertIsNone(physical(""))
