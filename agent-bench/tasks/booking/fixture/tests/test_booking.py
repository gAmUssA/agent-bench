import tempfile
import unittest
from pathlib import Path

from booking import cancel, initialize, quote, reserve


class BookingTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.path = Path(tmp.name) / "db"
        initialize(self.path, {"gig": 3})
        self.offer = quote(self.path, "gig", 2)

    def test_basic(self):
        self.assertTrue(reserve(self.path, "one", self.offer))
        self.assertEqual(quote(self.path, "gig", 1).available, 1)
        self.assertFalse(reserve(self.path, "two", quote(self.path, "gig", 2)))

    def test_stale(self):
        reserve(self.path, "one", self.offer)
        self.assertFalse(reserve(self.path, "two", self.offer))

    def test_retry(self):
        reserve(self.path, "one", self.offer)
        self.assertTrue(reserve(self.path, "one", quote(self.path, "gig", 2)))

    def test_cancel(self):
        reserve(self.path, "one", self.offer)
        self.assertTrue(cancel(self.path, "one"))
        self.assertFalse(cancel(self.path, "one"))
        self.assertEqual(quote(self.path, "gig", 1).available, 3)

    def test_quote(self):
        with self.assertRaises(KeyError):
            quote(self.path, "gone", 1)
        with self.assertRaises(ValueError):
            quote(self.path, "gig", 0)
