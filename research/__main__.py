"""Run with python -m research. See README.md for commands and data boundaries."""

import argparse
import http.client
import json
import os
import sqlite3
import sys
from pathlib import Path
from tempfile import TemporaryDirectory

from .library import ResearchError, find, library, local_file, required, save, show
from .services import brief, collect, distinct, go_plan, passages


def execute(args):
    if args.command == "plan":
        return {"queries": go_plan(args.public_topic, args.balance_off)}
    if args.command == "demo":
        with TemporaryDirectory() as folder, library(Path(folder)) as db:
            paths = sorted(Path(__file__).with_name("examples").glob("*.md"))
            saved = save(db, map(local_file, paths))
            return {
                "saved": saved,
                "hits": find(db, "payment offset"),
                "first": show(db, 1),
            }
    with library(args.library) as db:
        if args.command == "add":
            return save(db, map(local_file, args.files))
        if args.command == "show":
            return show(db, args.id)
        if args.command == "import-tavily":
            with args.file.open("rb") as source:
                raw = source.read(2_000_001)
            if len(raw) > 2_000_000:
                raise ResearchError("Split the Tavily JSON into files of 2 MB or less.")
            payload = json.loads(raw)
            if not isinstance(payload, dict):
                raise ResearchError("Expected a Tavily JSON object.")
            return save(
                db, distinct(passages(payload.get("structuredContent", payload)))
            )
        if args.command == "web":
            queries, docs = collect(args.public_topic, args.go, args.balance_off)
            saved = save(db, docs)
            result = {"queries": queries, "saved": saved}
            if args.brief:
                result["brief"] = brief(args.public_topic, find(db, args.public_topic))
            return result
        query = required(args.question, "question", 2000)
        sources = find(db, query)
        return brief(query, sources) if args.command == "brief" else sources


def main(argv=None):
    parser = argparse.ArgumentParser(
        description="Build a private, searchable collection of research snapshots."
    )
    parser.add_argument(
        "--library",
        type=Path,
        default=Path.home() / ".local/share/agent-bench/research",
        help="Directory for local source snapshots",
    )
    commands = parser.add_subparsers(dest="command", required=True)
    commands.add_parser(
        "demo", help="Import and cross-link two examples in a temporary offline library"
    )
    commands.add_parser("add", help="Import UTF-8 notes and transcripts").add_argument(
        "files", type=Path, nargs="+"
    )
    commands.add_parser(
        "find", help="Search locally for matching passages"
    ).add_argument("question")
    commands.add_parser(
        "show", help="Read a snapshot and find related sources"
    ).add_argument("id", type=int)
    commands.add_parser(
        "brief", help="Ask local Inkling for cited findings"
    ).add_argument("question")
    commands.add_parser(
        "import-tavily",
        help="Archive a saved Tavily JSON response without network access",
    ).add_argument("file", type=Path)
    web = commands.add_parser(
        "web",
        help="Send an explicit public topic to Tavily and archive its search excerpts",
    )
    plan = commands.add_parser(
        "plan",
        help="Use OpenCode Go to plan two public queries without searching or reading the library",
    )
    for command in (web, plan):
        command.add_argument("--public-topic", required=True)
        command.add_argument(
            "--balance-off",
            action="store_true",
            help="Confirm you disabled Use balance in the Go console",
        )
    web.add_argument(
        "--go",
        action="store_true",
        help="Have OpenCode Go plan two Tavily queries from this topic",
    )
    web.add_argument(
        "--brief",
        action="store_true",
        help="Synthesize local matches after saving the results",
    )
    args = parser.parse_args(argv)
    try:
        result = execute(args)
    except ResearchError as exc:
        print(str(exc), file=sys.stderr)
        return 1
    except (KeyError, IndexError, TypeError, ValueError):
        print(
            "Invalid input encoding or unexpected service response. Check UTF-8 and service versions.",
            file=sys.stderr,
        )
        return 1
    except (OSError, sqlite3.Error, http.client.HTTPException) as exc:
        print(
            f"{type(exc).__name__}. Check source access, library permissions and the local proxy.",
            file=sys.stderr,
        )
        return 1
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    os.umask(0o077)
    sys.exit(main())
