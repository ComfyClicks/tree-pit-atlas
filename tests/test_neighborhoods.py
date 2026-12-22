from unittest import TestCase
import sys

sys.path.insert(0, "scripts")
from neighborhoods import choose


class Neighborhoods(TestCase):
    def test_assignments(self):
        self.assertEqual(choose([1]), (1, "matched"))
        self.assertEqual(choose([]), (0, "outside"))
        self.assertEqual(choose([2, 1]), (0, "ambiguous"))
