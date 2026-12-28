"""Local matrix tests. Run with the command in agent-bench/tools/matrix.md."""

import contextlib
import io
import json
import sqlite3
import tempfile
import unittest
from pathlib import Path

import matrix as m
import matrix_report as report


class MatrixTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name).resolve()

    def test_plan(self):
        scheduled = list(m.plan())
        self.assertEqual(len(scheduled), 800)
        self.assertEqual(
            set(scheduled),
            {(p, t, r) for p in m.PROFILES for t in m.COUNTS for r in range(1, 6)},
        )
        self.assertEqual(
            scheduled[:8], [(p, t, 1) for p in m.PROFILES for t in m.PILOT]
        )
        self.assertEqual(scheduled, list(m.plan()))

    def test_config(self):
        for p, model in m.PROFILES.items():
            config = m.config(p)
            self.assertEqual(config["enabled_providers"], ["omlx"])
            self.assertEqual(config["model"], "omlx/" + model)
            self.assertEqual(config["permission"]["websearch"], "deny")
            self.assertNotIn("apiKey", json.dumps(config))
            provider = config["provider"]["omlx"]
            self.assertEqual(
                provider["options"], {"baseURL": "http://127.0.0.1:18000/v1"}
            )
            effort = (
                provider["models"][model].get("options", {}).get("reasoning_effort")
            )
            self.assertEqual(effort, "medium" if p == "medium" else None)

    def test_protected(self):
        work = self.root / "work"
        m.prepare("incident", self.root, work)
        (work / "gateway.py").write_text("changed")
        self.assertEqual(
            m.grade(self.root, self.root, "incident", self.root, self.root / "log"),
            "protected",
        )

    def test_exercise_isolation(self):
        src = self.root / "proverb"
        (src / ".docs").mkdir(parents=True)
        (src / ".docs/instructions.md").write_text("instructions")
        (src / "proverb.py").write_text("stub")
        (src / "proverb_test.py").write_text("withheld")
        work = self.root / "work"
        m.prepare("proverb", self.root, work)
        self.assertEqual(
            sorted(p.name for p in work.iterdir()), ["TASK.md", "proverb.py"]
        )
        (work / "proverb.py").unlink()
        self.assertEqual(
            m.grade(self.root, self.root, "proverb", self.root, self.root / "log"),
            "tests",
        )

    def test_identity(self):
        db = self.root / "home/.local/share/opencode/opencode.db"
        db.parent.mkdir(parents=True)
        with contextlib.closing(sqlite3.connect(db)) as conn:
            conn.execute("CREATE TABLE session_message(data, type, session_id)")
            conn.execute(
                "INSERT INTO session_message VALUES(?,?,?)",
                (
                    json.dumps({"model": {"id": "ok", "providerID": "omlx"}}),
                    "assistant",
                    "a",
                ),
            )
            conn.commit()
        events = [{"sessionID": "a"}]
        m.verified_events(self.root, "ok", events)
        with self.assertRaises(ValueError):
            m.verified_events(self.root, "wrong", events)
        with self.assertRaises(ValueError):
            m.verified_events(self.root, "ok", [])

    def test_events(self):
        result = m.metrics(
            [
                {"type": "step_start"},
                {
                    "type": "step_finish",
                    "part": {
                        "reason": "length",
                        "tokens": {"output": 11, "reasoning": 22},
                    },
                },
                {
                    "type": "tool_use",
                    "part": {
                        "state": {"status": "error", "error": "invalid arguments"}
                    },
                },
            ]
        )
        self.assertEqual(
            result,
            {
                "turns": 1,
                "truncations": 1,
                "tools": 1,
                "tool_errors": 1,
                "malformed": 1,
                "reasoning": 22,
                "output": 11,
            },
        )
        with self.assertRaises(ValueError):
            m.field("missing", "counter")

    def test_pairs(self):
        a = {"a": 1, "b": 0}
        self.assertEqual(report.paired(a, a), (0, 0, 0))
        self.assertEqual(report.paired(a, {"b": 0, "a": 0}), (0.5, 0, 1))
        with self.assertRaises(ValueError):
            report.paired(a, {"a": 1})

    def test_export(self):
        root = self.root
        (root / "runtime").mkdir()
        (root / "runtime/opencode").write_bytes(b"test")
        (root / "records").mkdir()
        digest = m.fingerprint(root)
        with self.assertRaises(FileNotFoundError):
            report.load(root, True)
        for i, slot in enumerate(m.plan()):
            profile, task, rep = slot
            record = {
                "schema_version": 1,
                "profile": profile,
                "task": task,
                "rep": rep,
                "seconds": 10,
                "status": "pass",
                "digest": digest,
                "private": "omitted",
                **dict.fromkeys(m.METRICS, 0),
            }
            m.filename(root, slot).write_text(json.dumps(record))
            if i == 7:
                preview, _ = report.load(root, True)
                self.assertEqual(len(preview), 8)
                with self.assertRaises(FileNotFoundError):
                    report.load(root)
        full, _ = report.load(root)
        self.assertEqual(len(full), 800)
        self.assertNotIn("private", full[0])
        buf = io.StringIO()
        with contextlib.redirect_stdout(buf):
            report.report(full, False)
        self.assertIn("200/200 | 100.0% | 165/165 | 20/20 | 15/15", buf.getvalue())
        slot = next(m.plan())
        first = json.loads(m.filename(root, slot).read_text())
        for changes in [
            {"schema_version": 2},
            {"digest": "wrong"},
            {"rep": 2},
            {"status": "unknown"},
            {"seconds": 0},
            {"turns": -1},
            {"tool_errors": 1},
        ]:
            with self.assertRaises(ValueError):
                m.validate(first | changes, slot, digest)
        (root / "records/bogus.json").write_text("{}")
        with self.assertRaises(ValueError):
            report.load(root)


if __name__ == "__main__":
    unittest.main()
