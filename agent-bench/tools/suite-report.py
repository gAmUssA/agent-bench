#!/usr/bin/env python3
"""Build bench-results/local-engines-suite.md from the raw suite results under ~/.cache/agent-bench.

    uv run --no-project python agent-bench/tools/suite-report.py > bench-results/local-engines-suite.md

Reads: <task>/<setup>-s<N>/{out/result.json,session/*.jsonl,app/**} for the contests, suite/ab/*.md (ledger),
suite-hard/ab/*.md (shop, planner), junie/ab/rep<N>/results.tsv and <task>/junie-blend-rep<N> for Junie.
Every cell reports the median and the range over the repetitions that exist; nothing is a best run.
"""
import glob
import json
import os
import re
import statistics as st
import sys
from datetime import date
from pathlib import Path

LEGACY_ROOT = os.path.expanduser("~/.cache/agent-bench")
R = os.environ.get("BENCH_ROOT") or LEGACY_ROOT
HISTORICAL = os.path.abspath(R) == LEGACY_ROOT
MICRO = "suite-micro-off" if os.getenv("OMLX_CACHE") == "off" else "suite-micro"
SETUPS = [  # key (contest dir), ledger key, label, engine
    ("qwen4-oq4e", "qwen4-oq4e", "Qwen4-35B-A3B oQ4e", "oMLX"),
    ("inkling-oq4e", "inkling-oq4e", "Inkling 2 Mini oQ4e", "oMLX"),
    ("mtplx", "mtplx-inkling", "Inkling 2 Mini Bare Speed", "MTPLX"),
    ("flint11-rec", "flint11-rec", "Flint 1.1 int4", "rec"),
    ("flint11-splash", "flint11-splash", "Flint 1.1 Q4_K_XL", "Splash, disqualified"),
]
CONTESTS = [("weather", "Weather app (macOS, SwiftUI)"), ("flappy", "Flappy Bird (one HTML file)"),
            ("benford", "Benford's law visualizer (one HTML file)"),
            ("benford-rust", "Benford's law visualizer with a Rust backend")]
SWAP_FLAG_MB = 12 * 1024
GATE_V1 = {"benford", "benford-rust"}  # repetition 1 ran on a gate that gave false failures; see Gate history


def label(s):
    return f"{s[2]}, {s[3]}"


def fmt(n):
    return f"{n:,.0f}"


def spread(vals, f=fmt):
    if not vals:
        return "-"
    return f"{f(st.median(vals))} ({f(min(vals))}-{f(max(vals))})" if len(vals) > 1 else f(vals[0])


def read_lines(path):
    with open(path, errors="replace") as stream:
        yield from stream


def session_stats(d):
    turns = tok = 0
    for f in glob.glob(d + "/session/*.jsonl"):
        for line in read_lines(f):
            try:
                o = json.loads(line)
            except ValueError:
                continue
            m = o.get("message") or {}
            if m.get("role") == "assistant":
                turns += 1
                tok += (m.get("usage") or {}).get("output", 0) or 0
    lines = 0
    for p in glob.glob(d + "/app/**/*", recursive=True):
        if os.path.isfile(p) and "/.build/" not in p and "/target/" not in p and p.endswith((".swift", ".html", ".js", ".css", ".rs")):
            lines += sum(1 for _ in read_lines(p))
    return turns, tok, lines


def contest_cells(task, key):
    runs = []
    for d in sorted(glob.glob(f"{R}/{task}/{key}-s[0-9]*")):
        m = re.search(r"-s(\d+)$", d)
        f = d + "/out/result.json"
        if not m or not os.path.exists(f):
            continue
        j = json.loads(Path(f).read_text())
        runs.append((int(m.group(1)), j["status"] == "passed", j["rounds"], j["seconds"], *session_stats(d)))
    return runs


def table_contest(task):
    out = ["| Setup | Passed | Rounds | Time (s) | Turns | Output tokens | Lines |", "|---|---|---|---|---|---|---|"]
    for s in SETUPS:
        runs = contest_cells(task, s[0])
        if not runs:
            out.append(f"| {label(s)} | - | - | - | - | - | - |")
            continue
        timed = [r for r in runs if not (HISTORICAL and task in GATE_V1 and r[0] == 1 and len(runs) > 1)]
        ok = sum(1 for r in runs if r[1])
        out.append(f"| {label(s)} | {ok}/{len(runs)} | {', '.join(str(r[2]) for r in runs)} | {spread([r[3] for r in timed])} | "
                   f"{spread([r[4] for r in timed])} | {spread([r[5] for r in timed])} | {spread([r[6] for r in timed])} |")
    return "\n".join(out)


def agent_rows(base):
    """{ledger-key: {task: [(visible, hidden, secs, turns)]}} from the agent-bench markdown reports."""
    res = {}
    for f in glob.glob(base + "/ab/*-rep[0-9]*.md"):
        match = re.fullmatch(r"(.*)-rep\d+\.md", os.path.basename(f))
        if not match:
            continue
        key = match.group(1)
        for line in read_lines(f):
            if line.startswith("| pi |"):
                c = [x.strip().strip("*") for x in line.split("|")]
                if len(c) < 11:
                    continue
                task, vis, hid, secs, turns = c[2], c[5], c[6], c[8], c[9]
                s = int(re.sub(r"\D", "", secs) or 0)
                res.setdefault(key, {}).setdefault(task, []).append((vis, hid, s, int(re.sub(r'\D', '', turns) or 0)))
    return res


def table_agent(base, tasks):
    res = agent_rows(base)
    head = "| Setup | " + " | ".join(f"{t}: hidden tests, time (s)" for t in tasks) + " |"
    out = [head, "|---" * (len(tasks) + 1) + "|"]
    for s in SETUPS:
        cells = []
        for t in tasks:
            runs = res.get(s[1], {}).get(t, [])
            if not runs:
                cells.append("-")
                continue
            hid = ", ".join(r[1] for r in runs)
            cells.append(f"{hid}; {spread([r[2] for r in runs])}")
        out.append(f"| {label(s)} | " + " | ".join(cells) + " |")
    return "\n".join(out)


def junie_section():
    lines = ["| Task | Run | Result | Time (s) |", "|---|---|---|---|"]
    for f in sorted(glob.glob(R + "/junie/ab/rep*/results.tsv")):
        match = re.fullmatch(r"rep(\d+)", Path(f).parent.name)
        if not match:
            continue
        n = match.group(1)
        for row in read_lines(f):
            c = row.rstrip("\n").split("\t")
            if len(c) > 9 and c[0] == "junie":
                lines.append(f"| ledger | {n} | visible {c[3]}/{c[4]}, hidden {c[5]}/{c[6]} | {c[8]} |")
    for task in ("weather", "flappy"):
        for d in sorted(glob.glob(f"{R}/{task}/junie-blend-rep[0-9]*")):
            match = re.fullmatch(r"junie-blend-rep(\d+)", Path(d).name)
            if not match:
                continue
            f = d + "/out/result.json"
            if os.path.exists(f):
                j = json.loads(Path(f).read_text())
                lines.append(f"| {task} | {match.group(1)} | {j['status']} in {j['rounds']} round(s) | {fmt(j['seconds'])} |")
    return "\n".join(lines)


def health_section():
    samples = []
    versions = set()
    flagged = []
    for stage in ("suite", "suite-hard"):
        for report in (Path(R) / stage / "ab").glob("*-rep*.md"):
            for line in read_lines(report):
                fields = line.split("|")
                if len(fields) >= 6 and fields[4].strip().startswith("`oMLX "):
                    versions.add(" ".join(field.strip(" `") for field in fields[3:5]))
    for path in sorted(Path(R).glob("*/telemetry.tsv")):
        if path.parent.name.startswith("suite-micro") and path.parent.name != MICRO:
            continue
        for line in path.read_text().splitlines():
            c = line.split("\t")
            if len(c) < 9 or c[1] not in ("end", "decode"):
                continue
            saved = f", saved {c[9]}" if len(c) > 9 and c[9] != "-" else ""
            versions.add(f"{c[3]} {c[7]}, pi {c[8]}{saved}")
            try:
                used = float(c[4])
            except ValueError:
                continue
            if c[1] == "end":
                samples.append(used / 1024)
            if used > SWAP_FLAG_MB:
                flagged.append(f"- {c[2]} / {c[3]} at {c[0]} used {used / 1024:.1f} GiB of swap.")
    out = [f"{len(samples)} contest swap samples ranged from {min(samples):.1f} to {max(samples):.1f} GiB."
           if samples else "No contest swap samples available."]
    if flagged:
        out += ["\nReview samples above 12 GiB before comparing times.\n", *flagged]
    if versions:
        out += ["\nRecorded configurations\n", *(f"- {v}" for v in sorted(versions))]
    return "\n".join(out)


GALLERY = [("weather", "Weather app", 200), ("flappy", "Flappy Bird, mid-game", 140),
           ("benford", "Benford visualizer, one HTML file", 300), ("benford-rust", "Benford visualizer with Rust backend", 300)]


def gallery():
    """Repetition 1 screenshot of each setup from the gate; files live in bench-results/images/suite."""
    out = ["Repetition 1 of each setup, as the gate captured it after the run passed. Each image is what that model built from the same prompt.", ""]
    for task, title, width in GALLERY:
        figs = "".join(
            f'<figure style="margin:0;flex:1 1 {width}px;max-width:{width}px"><img src="images/suite/{task}-{s[0]}.webp" alt="{title}, {label(s)}" '
            f'style="width:100%;height:auto"><figcaption style="font-size:0.85em">{label(s)}</figcaption></figure>' for s in SETUPS[:4])
        out += [f"### {title}", "", f'<div style="display:flex;flex-wrap:wrap;gap:12px;align-items:flex-start">{figs}</div>', ""]
    return "\n".join(out)


def decode_metrics(key):
    path = Path(R) / MICRO / f"decode-{key}.log"
    rows = []
    if path.is_file():
        for line in path.read_text().splitlines():
            if line.startswith("run "):
                rows.append(dict(re.findall(r"(\w+)=([0-9]+(?:\.[0-9]+)?)", line)))
    values = []
    for metric in ("client_ttft_s", "prefill_tps", "cached_tokens", "reasoning_tokens"):
        samples = [float(row[metric]) for row in rows if metric in row]
        values.append(f"{st.median(samples):g}" if samples else "-")
    return " | ".join(values)


def decode_rows():
    path = Path(R) / MICRO / "decode.tsv"
    seen = {}
    if path.is_file():
        for line in path.read_text().splitlines()[1:]:
            fields = line.split("\t")
            if len(fields) >= 5:
                key = "mtplx" if fields[1] == "mtplx-inkling" else fields[1]
                seen[key] = fields
    return seen


def decode_table():
    seen = decode_rows()
    if not seen:
        return ""
    names = {s[0]: label(s) for s in SETUPS}
    cache = "off" if MICRO.endswith("-off") else "default"
    out = [f"Five timed generations per setup. Medians with the decode range in parentheses. oMLX prefix cache {cache}.", "",
           "| Setup | Tokens/s | First token (s) | Prefill tokens/s | Cached tokens | Reasoning tokens |",
           "|---|---|---|---|---|---|"]
    for s in SETUPS:
        c = seen.get(s[0])
        if c:
            out.append(f"| {names[s[0]]} | {float(c[2]):.0f} ({float(c[3]):.0f}-{float(c[4]):.0f}) | {decode_metrics(c[1])} |")
    return "\n".join(out)


def export_json(path):
    """Structured copy of the tables for the site's charts: every run, plus the agent-task and decode results."""
    ab = {}
    for base in (R + "/suite", R + "/suite-hard"):
        for k, v in agent_rows(base).items():
            ab.setdefault(k, {}).update(v)
    dec = {key: list(map(float, row[2:5])) for key, row in decode_rows().items()}
    out = {"generated": str(date.today()), "setups": []}
    for key, lkey, name, engine in SETUPS[:4]:
        tasks = {}
        for task, _ in CONTESTS:
            runs = contest_cells(task, key)
            tasks[task] = [{"rep": r[0], "passed": r[1], "rounds": r[2], "seconds": r[3], "turns": r[4], "tokens": r[5], "lines": r[6],
                            "counted": not (HISTORICAL and task in GATE_V1 and r[0] == 1 and len(runs) > 1)} for r in runs]
        agent = {t: [{"visible": r[0], "hidden": r[1], "seconds": r[2], "turns": r[3]} for r in rs] for t, rs in ab.get(lkey, {}).items()}
        out["setups"].append({"key": key, "label": name, "engine": engine, "contests": tasks, "agent": agent, "decode": dec.get(key)})
    Path(path).write_text(json.dumps(out, indent=1) + "\n")


def main():
    if "--json" in sys.argv:
        export_json(sys.argv[sys.argv.index("--json") + 1])
        return
    reps = max([r[0] for s in SETUPS for t, _ in CONTESTS for r in contest_cells(t, s[0])] or [0])
    if not HISTORICAL:
        print(f"# Local coding agents ({date.today()})\n")
        for stage, tasks in [("suite", ["ledger"]), ("suite-hard", ["shop", "planner", "monorepo"])]:
            if glob.glob(f"{R}/{stage}/ab/*.md"):
                print(table_agent(f"{R}/{stage}", tasks), "\n")
        for task, title in CONTESTS:
            if any(contest_cells(task, s[0]) for s in SETUPS):
                print(f"## {title}\n")
                print(table_contest(task), "\n")
        if table := decode_table():
            print("## Decode speed\n", table, "\n", sep="\n")
        print("## Run health\n")
        print(health_section())
        return
    print(f"# Local coding agents on a Mac Studio M5 Max: {reps} repetitions, four setups ({date.today()})\n")
    print(Path(__file__).with_name("suite-summary.md").read_text().rstrip())
    print("\n## About this test\n")
    print(Path(__file__).with_name("suite-intro.md").read_text().rstrip())
    print("\n## Agent tasks\n")
    print("Visible tests are 8 per task and always passed. Hidden tests are the ones the agent never sees. Time is per task.\n")
    print("### Ledger (easy)\n")
    print(table_agent(R + "/suite", ["ledger"]))
    if glob.glob(R + "/suite-hard/ab/*.md"):
        print("\n### Shop, planner and monorepo (harder)\n")
        print(table_agent(R + "/suite-hard", ["shop", "planner", "monorepo"]))
    for task, title in CONTESTS:
        print(f"\n## {title}\n")
        print(table_contest(task))
    print("\n## What they built\n")
    print(gallery())
    d = decode_table()
    if d:
        print("\n## Decode speed\n")
        print(d)
    print("\n## Run health\n")
    print(health_section())
    print("\n## JetBrains Junie Local (separate harness)\n")
    print(Path(__file__).with_name("suite-junie.md").read_text().rstrip() + "\n")
    print(junie_section())
    print("\n" + Path(__file__).with_name("suite-method.md").read_text().rstrip())


if __name__ == "__main__":
    sys.exit(main())
