"""Exercise the CLI in a disposable library. Only subprocess and HTTP cross a mock boundary."""

import io
import json
import os
import sqlite3
import subprocess
import tempfile
import unittest
from contextlib import ExitStack, closing, redirect_stderr, redirect_stdout
from pathlib import Path
from unittest.mock import patch

from research.__main__ import main


class ArchiveTests(unittest.TestCase):
    def setUp(self):
        work = tempfile.TemporaryDirectory()
        self.addCleanup(work.cleanup)
        self.root = Path(work.name)
        self.db = self.root / "library" / "sources.sqlite3"
        self.note = self.root / "interview.md"
        self.note.write_text("Private interview: payment offset must be durable.")
        stack = ExitStack()
        self.addCleanup(stack.close)
        self.proc = stack.enter_context(
            patch("subprocess.run", side_effect=AssertionError("Unexpected CLI call"))
        )
        self.http = stack.enter_context(
            patch(
                "http.client.HTTPConnection",
                side_effect=AssertionError("Unexpected HTTP call"),
            )
        )

    def invoke(self, *args):
        out, err = io.StringIO(), io.StringIO()
        with redirect_stdout(out), redirect_stderr(err):
            rc = main(["--library", str(self.db.parent), *map(str, args)])
        return rc, out.getvalue(), err.getvalue()

    def rejected(self, *args, error):
        rc, out, err = self.invoke(*args)
        self.assertEqual(rc, 1, err)
        self.assertEqual(out, "")
        self.assertIn(error, err)
        self.assertNotIn("Private interview", err)

    def cli(self, *args):
        rc, out, err = self.invoke(*args)
        self.assertEqual(rc, 0, err)
        self.assertEqual(err, "")
        return json.loads(out)

    def test_demo_has_two_crosslinked_sources_and_leaves_no_state(self):
        record = self.cli("demo")
        self.assertEqual([s["id"] for s in record["saved"]], [1, 2])
        self.assertEqual(record["first"]["related"][0]["id"], 2)
        self.assertFalse(self.db.exists())

    def test_dedup_revisions_and_links(self):
        alternate = self.root / "alternative.txt"
        alternate.write_text(self.note.read_text())
        transcript = self.root / "training.vtt"
        transcript.write_text("WEBVTT\n\n00:01\nReplay the payment offset safely")
        saved = self.cli("add", self.note, alternate, transcript)
        self.assertEqual([r["added"] for r in saved], [True, True, True])
        self.assertFalse(self.cli("add", self.note)[0]["added"])
        self.assertEqual(len(self.cli("find", "payment")), 2)
        self.assertEqual(
            self.cli("show", 1)["related"],
            [{"id": 3, "title": "training", "terms": ["offset", "payment"]}],
        )
        self.note.write_text("Kafka recovery")
        alternate.write_text("Different data")
        self.assertEqual(self.cli("add", self.note, alternate)[0]["id"], 4)
        self.assertEqual(self.cli("find", "durable"), [])
        self.assertIn("Private interview", self.cli("show", 1)["body"])
        self.assertEqual(self.cli("find", "kafka")[0]["id"], 4)
        self.rejected("show", 900, error="No snapshot")

    def test_local_retrieval_preserves_short_subjects_and_overlap(self):
        self.note.write_text("sample " * 600 + " M5 and Go workflows ")
        self.cli("add", self.note)
        self.assertIn("M5", self.cli("find", "m5 go")[0]["passage"])
        self.rejected("find", "the and", error="subject")

    def test_compound_model_names_match_their_family_and_version(self):
        self.note.write_text("Inkling-2-Mini on oMLX 0.8.10.dev1")
        self.cli("add", self.note)
        self.assertEqual(len(self.cli("find", "Inkling")), 1)
        self.assertEqual(len(self.cli("find", "0.8.10.dev1")), 1)

    def test_rejects_wrong_types_oversized_and_empty_imports_atomically(self):
        for name, content, error in [
            ("data.pdf", "ok", "regular"),
            ("bad.txt", "x" * 1_000_001, "1 MB"),
            ("note.srt", "   ", "source text"),
            ("nul.txt", "xx\0yy", "source text"),
        ]:
            path = self.root / name
            path.write_text(content)
            self.rejected("add", self.note, path, error=error)
            self.assertEqual(self.cli("find", "payment"), [])
        self.note.write_bytes(b"\xff")
        self.rejected("add", self.note, error="UTF-8")

    def test_denies_unknown_schema_corrupt_records_and_symlinks(self):
        self.cli("add", self.note)
        with closing(sqlite3.connect(self.db)) as db:
            db.execute("UPDATE sources SET body='tampered'")
            db.commit()
            self.rejected("show", 1, error="Damaged")
            self.rejected("add", self.note, error="Damaged")
            db.execute("PRAGMA user_version=9")
        self.rejected("find", "payment", error="Unsupported library schema")
        self.db.unlink()
        self.db.symlink_to(self.note)
        self.rejected("find", "payment", error="symlinked")

    def local_response(
        self,
        *,
        ref=1,
        quote="payment offset",
        model="Inkling-2-Mini-oQ4e-mtp",
        finish="stop",
        status=200,
    ):
        self.http.side_effect = None
        message = {
            "findings": [{"id": ref, "claim": "Track the projection.", "quote": quote}]
        }
        payload = {
            "model": model,
            "choices": [
                {"finish_reason": finish, "message": {"content": json.dumps(message)}}
            ],
        }
        response = self.http.return_value.getresponse.return_value
        response.status = status
        response.read.return_value = json.dumps(payload).encode()

    def test_brief_only_calls_loopback_and_checks_evidence(self):
        self.rejected("brief", "payment", error="No local matches")
        self.cli("add", self.note)
        self.local_response()
        result = self.cli("brief", "payment")
        self.http.assert_called_once_with("127.0.0.1", 18000, timeout=180)
        req = self.http.return_value.request.call_args.args
        self.assertEqual(req[:2], ("POST", "/v1/chat/completions"))
        self.assertIn(b"Private interview", req[2])
        self.assertNotIn(str(self.note).encode(), req[2])
        self.assertEqual(result["findings"][0]["id"], 1)
        self.assertEqual(result["sources"][0]["origin"], self.note.resolve().as_uri())

    def test_refuses_unknown_quote_missing_source_truncation_and_redirects(self):
        self.cli("add", self.note)
        for settings, error in [
            ({"quote": "false fact"}, "unmatched quote"),
            ({"ref": 7}, "missing source"),
            ({"ref": True}, "missing source"),
            ({"model": "other"}, "local Inkling"),
            ({"finish": "length"}, "complete"),
            ({"status": 307}, "HTTP 307"),
        ]:
            self.local_response(**settings)
            self.rejected("brief", "payment", error=error)
        self.http.side_effect = ConnectionError("Private interview")
        self.rejected("brief", "payment", error="local proxy")

    def external(self, case="ok"):
        def run(cmd, *, cwd, env, input, **kwargs):
            self.assertNotIn("Private interview", str((cmd, input, env)))
            self.assertNotIn("OPENCODE_API_KEY", env)
            self.assertNotIn("OPENCODE_CONFIG_CONTENT", env)
            self.assertNotIn("TAVILY_API_KEY", env)
            self.assertNotIn(str(self.db), str(cmd))
            if cmd[0] == "tvly":
                self.assertEqual(
                    cmd[1:],
                    [
                        "search",
                        "-",
                        "--depth",
                        "advanced",
                        "--max-results",
                        "10",
                        "--json",
                    ],
                )
                if case == "timeout":
                    raise subprocess.TimeoutExpired(cmd, 120)
                if case == "failed":
                    return subprocess.CompletedProcess(cmd, 1, "", "Private interview")
                if case == "malformed":
                    return subprocess.CompletedProcess(cmd, 0, "Private interview", "")
                url = {
                    "file": "file:///denied",
                    "user": "https://someone@example.org/",
                    "unsafe": "javascript:alert(1)",
                }.get(case, "https://example.org/search#intro")
                data = {
                    "results": []
                    if case == "empty"
                    else [
                        {
                            "title": "Testing",
                            "url": url,
                            "content": "Public payment offset " + input,
                        }
                    ]
                }
                return subprocess.CompletedProcess(cmd, 0, json.dumps(data), "")
            self.assertEqual(cmd[0], "opencode")
            self.assertEqual(cmd[-1], "--standalone")
            self.assertEqual(env["HOME"], str(cwd))
            config = Path(cwd) / ".config/opencode/opencode.json"
            settings = json.loads(config.read_text())
            self.assertEqual(settings["enabled_providers"], ["opencode-go"])
            self.assertEqual(settings["small_model"], "opencode-go/gpt-6-luna")
            self.assertEqual(
                settings["permissions"],
                [{"action": "*", "resource": "*", "effect": "deny"}],
            )
            if cmd[1] == "debug":
                data = [
                    {
                        "type": "document",
                        "path": str(config),
                        "info": {
                            "permissions": settings["permissions"],
                            "policies": [
                                {
                                    "action": "provider.use",
                                    "resource": "*",
                                    "effect": "deny",
                                },
                                {
                                    "action": "provider.use",
                                    "resource": "opencode-go",
                                    "effect": "allow",
                                },
                                {
                                    "action": "tool.use",
                                    "resource": "*",
                                    "effect": "allow" if case == "tools" else "deny",
                                },
                            ],
                        },
                    }
                ]
                if case == "ambient":
                    data += data
            elif cmd[1] == "auth":
                data = [
                    {
                        "id": "opencode",
                        "connections": [
                            {"method": "api" if case == "apikey" else "oauth"}
                        ],
                    }
                ]
                if case == "extra":
                    data.append(
                        {"id": "opencode-go", "connections": [{"method": "api"}]}
                    )
            elif cmd[1] == "api":
                go = {
                    w: {"limited": False, "percent": 67}
                    for w in ["rolling", "monthly", "weekly"]
                }
                if case == "limited":
                    go["monthly"]["limited"] = True
                if case == "low":
                    go["weekly"]["percent"] = 90
                data = {"data": {"go": go}}
            elif cmd[1] == "models":
                listed = "opencode-go/gpt-6-luna\n"
                if case == "paid":
                    listed += "opencode/paid\n"
                return subprocess.CompletedProcess(cmd, 0, listed, "")
            else:
                self.assertEqual(
                    cmd[1:6],
                    ["run", "--format", "json", "--model", "opencode-go/gpt-6-luna"],
                )
                self.assertIn("payment retry", cmd[6])
                queries = ["payments projection", "Kafka offsets"]
                if case == "duplicate":
                    queries[0] = queries[1]
                events = [
                    {
                        "type": "text",
                        "part": {"text": json.dumps({"queries": queries})},
                    },
                    {
                        "type": "step_finish",
                        "part": {"reason": "stop", "cost": 1 if case == "cost" else 0},
                    },
                ]
                if case == "action":
                    events.append({"type": "tool_use"})
                return subprocess.CompletedProcess(
                    cmd, 0, "\n".join(map(json.dumps, events)), ""
                )
            return subprocess.CompletedProcess(cmd, 0, json.dumps(data), "")

        self.proc.side_effect = run

    def test_private_material_joins_public_sources_only_at_local_inference(self):
        self.cli("add", self.note)
        self.external()
        self.local_response()
        with patch.dict(
            os.environ,
            {
                "OPENCODE_CONFIG_CONTENT": "Private interview",
                "OPENCODE_API_KEY": "sentinel",
                "TAVILY_API_KEY": "sentinel",
            },
        ):
            result = self.cli(
                "web",
                "--public-topic",
                "payment retry",
                "--go",
                "--balance-off",
                "--brief",
            )
        self.assertEqual(result["queries"], ["payments projection", "Kafka offsets"])
        self.assertEqual(
            [
                c.kwargs["input"]
                for c in self.proc.call_args_list
                if c.args[0][0] == "tvly"
            ],
            result["queries"],
        )
        self.assertEqual(len(result["saved"]), 1)
        self.assertEqual(result["saved"][0]["origin"], "https://example.org/search")
        local = self.http.return_value.request.call_args.args[2]
        self.assertIn(b"Private interview", local)
        self.assertIn(b"Public payment offset", local)
        self.assertEqual(result["brief"]["findings"][0]["id"], 1)

    def test_web_without_go_uses_one_query_and_keeps_sources_after_local_failure(self):
        self.external()
        self.local_response(status=503)
        self.rejected("web", "--public-topic", "payment", "--brief", error="HTTP 503")
        self.proc.assert_called_once()
        self.assertEqual(self.proc.call_args.kwargs["input"], "payment")
        self.assertEqual(self.cli("show", 1)["title"], "Testing")

    def test_import_saved_tavily_json_offline(self):
        path = self.root / "search.json"
        hit = {
            "title": "Guide",
            "url": "https://example.org/manual",
            "content": "Consumer offsets",
        }
        path.write_text(
            json.dumps(
                {
                    "structuredContent": {
                        "results": [
                            hit,
                            hit | {"url": hit["url"] + "#start", "content": "Consumer"},
                        ]
                    }
                }
            )
        )
        result = self.cli("import-tavily", path)
        self.assertEqual(len(result), 1)
        self.assertEqual(self.cli("show", 1)["body"], "Consumer offsets")
        path.write_text(json.dumps({"results": [hit]}))
        self.assertFalse(self.cli("import-tavily", path)[0]["added"])
        path.write_text("[]")
        self.rejected("import-tavily", path, error="JSON object")
        path.write_text("[" + " " * 2_000_000 + "]")
        self.rejected("import-tavily", path, error="2 MB")

    def test_tavily_skips_userinfo_without_exposing_it(self):
        path = self.root / "search.json"
        hit = {
            "title": "Guide",
            "url": "https://kafka.apache.org/22/javadoc",
            "content": "Consumer offsets",
        }
        path.write_text(
            json.dumps(
                {
                    "results": [
                        hit,
                        hit | {"url": "https://dev@kafka.apache.org/42/javadoc"},
                    ]
                }
            )
        )
        rc, out, err = self.invoke("import-tavily", path)
        self.assertEqual(rc, 0)
        self.assertIn("Skipped 1", err)
        self.assertNotIn("dev@", err + out)
        self.assertEqual(len(json.loads(out)), 1)

    def test_tavily_limit_has_offline_recovery(self):
        self.proc.side_effect = None
        self.proc.return_value = subprocess.CompletedProcess(
            ["tvly"],
            3,
            '{"error":{"code":"ip_rate_limit_exceeded","retry_after_seconds":60}}',
            "",
        )
        self.rejected("web", "--public-topic", "Kafka", error="import-tavily")

    def test_invalid_external_results_fail_closed(self):
        for case, error in [
            ("failed", "exit 1"),
            ("timeout", "Could not run"),
            ("malformed", "UTF-8"),
            ("unsafe", "HTTP"),
            ("file", "HTTP"),
            ("user", "HTTP"),
            ("empty", "1–10"),
        ]:
            self.external(case)
            self.rejected("web", "--public-topic", "payment", error=error)
        self.assertEqual(self.cli("find", "payment"), [])

    def test_plan_does_not_open_the_library_or_contact_tavily(self):
        self.external()
        self.rejected("plan", "--public-topic", "payment retry", error="Use balance")
        plan = self.cli(
            "plan", "--public-topic", "payment retry @notes.txt", "--balance-off"
        )
        self.assertEqual(plan["queries"], ["payments projection", "Kafka offsets"])
        self.assertFalse(self.db.exists())
        self.assertNotIn("@notes", str(self.proc.call_args_list))
        self.assertTrue(
            all(c.args[0][0] == "opencode" for c in self.proc.call_args_list)
        )

    def test_go_rejects_billing_and_permissions_risks_before_search(self):
        flags = ["web", "--public-topic", "payment retry", "--go"]
        self.rejected(*flags, error="Use balance")
        self.proc.assert_not_called()
        for case, error in [
            ("ambient", "unexpected configuration"),
            ("tools", "no-tool"),
            ("apikey", "OAuth"),
            ("extra", "OAuth"),
            ("limited", "quota"),
            ("low", "quota"),
            ("paid", "exclusive"),
            ("cost", "zero reported"),
            ("action", "zero reported"),
            ("duplicate", "duplicate"),
        ]:
            self.external(case)
            self.proc.reset_mock()
            self.rejected(*flags, "--balance-off", error=error)
            self.assertFalse(
                any(c.args[0][0] == "tvly" for c in self.proc.call_args_list)
            )
            if case not in ("cost", "action", "duplicate"):
                self.assertFalse(
                    any("run" in c.args[0] for c in self.proc.call_args_list)
                )


if __name__ == "__main__":
    unittest.main()
