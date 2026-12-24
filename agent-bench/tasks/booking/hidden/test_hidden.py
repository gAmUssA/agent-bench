import json
import sqlite3
import tempfile
import unittest
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
from pathlib import Path
from threading import Barrier

from booking import Quote, cancel, initialize, quote, reserve


def race(operation):
    gate = Barrier(6, timeout=15)

    def worker(number):
        gate.wait()
        return operation(str(number))

    with ThreadPoolExecutor(max_workers=6) as pool:
        return list(pool.map(worker, range(6)))


class CheckoutTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.path = Path(tmp.name) / "box.db"
        initialize(self.path, {"a": 5, "b": 4})
        self.offer = quote(self.path, "a", 2)

    def inventory(self, available, active):
        with closing(sqlite3.connect(self.path)) as db:
            self.assertEqual(
                db.execute("SELECT id, available FROM shows ORDER BY id").fetchall(),
                [("a", available), ("b", 4)],
            )
            self.assertEqual(
                db.execute(
                    "SELECT count(*) FROM reservations WHERE active=1"
                ).fetchone(),
                (active,),
            )

    def test_last_seats(self):
        result = race(lambda key: reserve(self.path, key, self.offer))
        self.assertEqual(result.count(True), 2)
        self.assertEqual(result.count(False), 4)
        self.inventory(1, 2)

    def test_concurrent_retries(self):
        self.assertEqual(
            race(lambda _: reserve(self.path, "id", self.offer)), [True] * 6
        )
        self.inventory(3, 1)

    def test_concurrent_cancel(self):
        reserve(self.path, "id", self.offer)
        result = race(lambda _: cancel(self.path, "id"))
        self.assertEqual(result.count(True), 1)
        self.assertEqual(result.count(False), 5)
        self.inventory(5, 0)

    def test_released_stock(self):
        reserve(self.path, "x", quote(self.path, "a", 5))
        stale = quote(self.path, "a", 3)
        self.assertFalse(reserve(self.path, "y", stale))
        cancel(self.path, "x")
        self.assertTrue(reserve(self.path, "y", stale))
        self.inventory(2, 1)

    def test_cancelled_key_is_final(self):
        self.assertFalse(cancel(self.path, "id"))
        reserve(self.path, "id", self.offer)
        cancel(self.path, "id")
        self.assertFalse(reserve(self.path, "id", self.offer))
        self.inventory(5, 0)

    def test_payload_conflicts(self):
        reserve(self.path, "id", self.offer)
        with self.assertRaises(ValueError):
            reserve(self.path, "id", quote(self.path, "a", 3))
        cancel(self.path, "id")
        with self.assertRaises(ValueError):
            reserve(self.path, "id", quote(self.path, "b", 2))
        self.inventory(5, 0)

    def test_untrusted_quote(self):
        for seats in json.loads("[-1, 0, true, 1.5]"):
            with self.assertRaises(ValueError):
                reserve(self.path, "id", Quote("a", seats, 4))
        with self.assertRaises(KeyError):
            reserve(self.path, "missing", Quote("other", 1, 0))
        self.inventory(5, 0)

    def test_write_failure_rolls_back(self):
        with closing(sqlite3.connect(self.path)) as db, db:
            db.execute("""CREATE TRIGGER blocked BEFORE INSERT ON reservations
                          BEGIN SELECT RAISE(ABORT, 'storage failure'); END""")
        with self.assertRaisesRegex(sqlite3.IntegrityError, "storage failure"):
            reserve(self.path, "blocked", self.offer)
        self.inventory(5, 0)

    def test_cancel_failure_rolls_back(self):
        reserve(self.path, "id", self.offer)
        with closing(sqlite3.connect(self.path)) as db, db:
            db.execute("""CREATE TRIGGER blocked BEFORE UPDATE ON reservations
                          BEGIN SELECT RAISE(ABORT, 'storage failure'); END""")
        with self.assertRaisesRegex(sqlite3.IntegrityError, "storage failure"):
            cancel(self.path, "id")
        self.inventory(3, 1)
