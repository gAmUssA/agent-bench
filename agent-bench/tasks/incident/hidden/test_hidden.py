import json
import shutil
import subprocess
import sys
import tempfile
import unittest
from dataclasses import replace
from pathlib import Path

from dispatch import deliver
from gateway import Gateway, Notice


class IncidentTest(unittest.TestCase):
    def setUp(self):
        self.event = Notice("a:b", "c", "confirmed", 1, "job")

    def test_lost_reply(self):
        gateway = Gateway({}, ["read", "connect", "read"])
        self.assertEqual(deliver(gateway, self.event), "m1")
        self.assertEqual(gateway.calls, 4)
        self.assertEqual(len(gateway.receipts), 1)

    def test_restart_after_exhaustion(self):
        store = {}
        with self.assertRaisesRegex(TimeoutError, "response"):
            deliver(Gateway(store, ["connect", "read"]), self.event, 2)
        replay = replace(self.event, trace="new-worker")
        self.assertEqual(deliver(Gateway(store), replay), "m1")
        self.assertEqual(len(store), 1)

    def test_existing_receipt(self):
        store = {self.event.legacy_key(): "delivered"}
        self.assertEqual(deliver(Gateway(store), self.event), "delivered")
        self.assertEqual(len(store), 1)

    def test_distinct_notices(self):
        gateway = Gateway({})
        events = [
            self.event,
            replace(self.event, tenant="a", order="b:c"),
            replace(self.event, tenant="A:B"),
            replace(self.event, revision=2),
            replace(self.event, kind="shipped"),
            replace(self.event, order="d"),
        ]
        self.assertEqual(len({deliver(gateway, event) for event in events}), 6)

    def test_evidence(self):
        report = json.loads(Path("incident.json").read_text())
        self.assertEqual(report["order"], "K-93")
        self.assertEqual(report["receipts"], ["m681", "m683"])
        self.assertEqual(report["setting"], "key_source")
        self.assertIsInstance(report["explanation"], str)
        self.assertTrue(report["explanation"].strip())

    def test_regression_catches_original(self):
        with tempfile.TemporaryDirectory() as tmp:
            for name in ("gateway.py", "rollout.json", "regression.py"):
                shutil.copy(name, tmp)
            for source, broken in (("dispatch.py", False), ("tests/original.py", True)):
                shutil.copy(source, Path(tmp) / "dispatch.py")
                result = subprocess.run(
                    [sys.executable, "-B", "-m", "unittest", "regression"],
                    cwd=tmp,
                    check=False,
                    capture_output=True,
                    timeout=15,
                    text=True,
                )
                self.assertEqual(result.returncode, int(broken), result.stderr)
                self.assertRegex(result.stderr, r"Ran [1-9]\d* tests? in")
                if broken:
                    self.assertRegex(result.stderr, r"FAILED \(failures=[1-9]\d*\)")
