"""Check protocol boundaries using private, temporary fixtures."""

import csv
import json
import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

import matrix as m
import matrix_report as report
import matrix_v2 as v


class ProtocolTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name).resolve()
        self.work = self.root / "work"

    def test_public_contracts(self):
        self.assertEqual(set(v.contracts()), set(m.KATAS))
        self.assertEqual(len(v.contracts()), 33)
        for task, contract in v.contracts().items():
            src = self.root / task
            (src / ".docs").mkdir(parents=True)
            (src / ".docs/instructions.md").write_text("Original exercise")
            (src / v.target(task)).write_text("pass")
            (src / "hidden_test.py").write_text("private")
            work = self.root / ("work-" + task)
            prompt = v.prepare(task, self.root, work)
            self.assertIn(v.target(task), prompt)
            self.assertEqual(
                {p.name for p in work.iterdir()}, {v.target(task), "TASK.md"}
            )
            text = (work / "TASK.md").read_text()
            self.assertTrue(text.startswith("Original exercise"))
            self.assertIn(contract, text)
            self.assertNotIn("private", text)
        self.assertIn(
            "list of booleans in attempt order", v.contracts()["grade-school"]
        )

    def test_unchanged_and_protected(self):
        for task in m.CORE | m.HARD:
            work = self.root / task
            prompt = v.prepare(task, self.root, work)
            self.assertIn(v.target(task), prompt)
            before = v.sources(task, work)
            self.assertTrue(before)
            (work / "notes.py").write_text("pass")
            self.assertEqual(v.sources(task, work), before)
            if task in v.PACKAGES:
                path = work / v.target(task)
                (path / "test_probe.py").write_text("pass")
                self.assertEqual(v.sources(task, work), before)
                (path / "new_module.py").write_text("pass")
            else:
                (work / v.target(task)).write_text("changed")
            self.assertNotEqual(v.sources(task, work), before)
        v.prepare("incident", self.root, self.work)
        before = v.sources("incident", self.work)
        (self.work / "gateway.py").write_text("changed")
        args = (self.root, self.root, "incident", self.root, self.root / "log")
        self.assertEqual(v.grade(*args, before), ("protected", False))
        with self.assertRaises(ValueError):
            v.grade(*args, {})

    def test_no_edit(self):
        v.prepare("ledger", self.root, self.work)
        before = v.sources("ledger", self.work)
        (self.work / "README.md").write_text("finished")
        changed = v.sources("ledger", self.work) != before
        for result in ("pass", "tests"):
            self.assertEqual(v.submission(result, changed), ("no-edit", False))
            self.assertEqual(v.submission(result, True), (result, True))
        for result in ("grading-timeout", "protected"):
            self.assertEqual(v.submission(result, changed), (result, False))

    def test_session_outcomes(self):
        turns = {"turns": 1}
        wait = {"type": "background_wait"}
        stop = {"type": "step_finish"}
        self.assertEqual(v.classify(124, [wait], turns), "background-wait")
        self.assertEqual(v.classify(124, [wait, stop], turns), "timeout")
        self.assertEqual(v.classify(0, [stop], {"turns": 81}), "steps")
        self.assertIsNone(v.classify(0, [stop], {"turns": 80}))
        error = {"type": "error", "error": {"type": "output-limit"}}
        self.assertEqual(v.classify(1, [error], turns), "limit")
        cancelled = {
            "type": "error",
            "error": {"type": "unknown", "message": "Cancelled a request for input"},
        }
        self.assertEqual(v.classify(1, [cancelled], turns), "agent")
        with self.assertRaises(RuntimeError):
            v.classify(0, [stop], {"turns": 0})
        with self.assertRaises(RuntimeError):
            v.classify(1, [stop], turns)

    def test_search_permissions(self):
        for profile in m.PROFILES:
            settings = v.config(profile)
            self.assertNotIn("apiKey", json.dumps(settings))
            self.assertEqual(settings["permission"]["external_directory"], "deny")
            self.assertEqual(settings["permission"]["shell"]["find /*"], "deny")
            self.assertNotIn("shell", m.config(profile)["permission"])
        self.work.mkdir()
        (self.work / "marker").touch()
        (self.root / "marker").touch()
        if "JAVA_HOME" not in os.environ:
            os.environ["JAVA_HOME"] = sys.base_prefix
            self.addCleanup(os.environ.pop, "JAVA_HOME")
        cmd, env = v.sandbox(self.root, self.root)

        def search(path):
            return subprocess.run(
                [*cmd, "/usr/bin/find", path, "-name", "marker"],
                cwd=self.work,
                env=env,
                capture_output=True,
                check=False,
                text=True,
                timeout=10,
            )

        local = search(".")
        self.assertEqual(local.returncode, 0, local.stderr)
        self.assertEqual(local.stdout.strip(), "./marker")
        for path in ("..", "/"):
            external = search(path)
            self.assertNotEqual(external.returncode, 0)
            self.assertNotIn("marker", external.stdout)

    def row(self, slot, digest, status):
        profile, task, rep = slot
        return dict.fromkeys(m.METRICS, 0) | {
            "schema_version": 2,
            "digest": digest,
            "profile": profile,
            "task": task,
            "rep": rep,
            "status": status,
            "seconds": 1,
            "turns": 81 if status == "steps" else 1,
            "source_changed": status != "no-edit",
            "failure_group": v.GROUPS[status],
        }

    def test_invalid_evidence(self):
        slot = next(m.plan())
        row = self.row(slot, "digest", "pass")
        for field, value in [
            ("schema_version", 1),
            ("digest", "stale"),
            ("task", "wrong"),
            ("rep", True),
            ("failure_group", "harness"),
            ("status", "unknown"),
            ("seconds", float("nan")),
            ("tools", -1),
            ("turns", 0),
            ("turns", 81),
            ("tool_errors", 1),
            ("source_changed", 1),
            ("source_changed", False),
        ]:
            with self.subTest(field=field), self.assertRaises(ValueError):
                v.validate(row | {field: value}, slot, "digest")
        with self.assertRaises(ValueError):
            v.validate(
                self.row(slot, "digest", "steps") | {"turns": 80}, slot, "digest"
            )
        with self.assertRaises(ValueError):
            v.validate(
                self.row(slot, "digest", "no-edit") | {"source_changed": True},
                slot,
                "digest",
            )

    def test_reports(self):
        (self.root / "runtime").mkdir()
        (self.root / "runtime/opencode").write_bytes(b"test")
        (self.root / "v2/records").mkdir(parents=True)
        digest = v.fingerprint(self.root)
        self.assertNotEqual(m.fingerprint(self.root), digest)
        dest = self.root / "v2.csv"
        cmd = [sys.executable, "-B", report.__file__, "--v2", str(self.root), str(dest)]
        for profile, task, rep in m.plan():
            slot = (profile, task, rep)
            reason = ["pass", "no-edit", "background-wait", "steps", "grading-timeout"][
                rep - 1
            ]
            path = m.filename(self.root / "v2", slot)
            path.write_text(json.dumps(self.row(slot, digest, reason)))
        with self.assertRaises(FileNotFoundError):
            report.load(self.root)
        for preview, count in [(True, 8), (False, 800)]:
            output = subprocess.check_output(
                [*cmd, *(["--preview"] if preview else [])], text=True
            )
            self.assertIn("## Failure attribution", output)
            if not preview:
                self.assertIn("| Mistral NeMo 12B | 40 | 40 | 40 | 40 | 40 |", output)
                self.assertIn("40/200 | 20.0%", output)
            with dest.open() as stream:
                reader = csv.DictReader(stream)
                self.assertEqual(reader.fieldnames, report.V2_FIELDS)
                self.assertEqual(len(list(reader)), count)
        path = m.filename(self.root / "v2", next(m.plan()))
        path.unlink()
        with self.assertRaises(FileNotFoundError):
            report.load(self.root, v2=True)
        path.write_text(json.dumps(self.row(next(m.plan()), "stale", "pass")))
        with self.assertRaises(ValueError):
            report.load(self.root, v2=True)


if __name__ == "__main__":
    unittest.main()
