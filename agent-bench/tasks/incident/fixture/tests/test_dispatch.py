import unittest

from dispatch import deliver
from gateway import Gateway, Notice


class DispatchTest(unittest.TestCase):
    def setUp(self):
        self.event = Notice("a", "42", "confirmed", 1, "job")

    def test_receipt(self):
        self.assertEqual(deliver(Gateway({}), self.event), "m1")

    def test_connection_recovers(self):
        gateway = Gateway({}, ["connect"])
        self.assertEqual(deliver(gateway, self.event), "m1")
        self.assertEqual(gateway.calls, 2)

    def test_no_attempts(self):
        gateway = Gateway({})
        with self.assertRaises(ValueError):
            deliver(gateway, self.event, 0)
        self.assertEqual(gateway.calls, 0)

    def test_permanent_error(self):
        gateway = Gateway({}, ["invalid"])
        with self.assertRaises(ValueError):
            deliver(gateway, self.event)
        self.assertEqual(gateway.calls, 1)
