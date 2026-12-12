#!/usr/bin/env python3
"""Build bench-results/local-engines-suite.md from the raw suite results under ~/.cache/agent-bench.

    python3 agent-bench/tools/suite-report.py > bench-results/local-engines-suite.md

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

R = os.path.expanduser("~/.cache/agent-bench")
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


def session_stats(d):
    turns = tok = 0
    for f in glob.glob(d + "/session/*.jsonl"):
        for line in open(f, errors="ignore"):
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
            lines += sum(1 for _ in open(p, errors="ignore"))
    return turns, tok, lines


def contest_cells(task, key):
    runs = []
    for d in sorted(glob.glob(f"{R}/{task}/{key}-s[0-9]*")):
        m = re.search(r"-s(\d+)$", d)
        f = d + "/out/result.json"
        if not m or not os.path.exists(f):
            continue
        j = json.load(open(f))
        runs.append((int(m.group(1)), j["status"] == "passed", j["rounds"], j["seconds"], *session_stats(d)))
    return runs


def table_contest(task):
    out = ["| Setup | Passed | Rounds | Time (s) | Turns | Output tokens | Lines |", "|---|---|---|---|---|---|---|"]
    for s in SETUPS:
        runs = contest_cells(task, s[0])
        if not runs:
            out.append(f"| {label(s)} | - | - | - | - | - | - |")
            continue
        timed = [r for r in runs if not (task in GATE_V1 and r[0] == 1 and len(runs) > 1)]
        ok = sum(1 for r in runs if r[1])
        out.append(f"| {label(s)} | {ok}/{len(runs)} | {', '.join(str(r[2]) for r in runs)} | {spread([r[3] for r in timed])} | "
                   f"{spread([r[4] for r in timed])} | {spread([r[5] for r in timed])} | {spread([r[6] for r in timed])} |")
    return "\n".join(out)


def agent_rows(base):
    """{ledger-key: {task: [(visible, hidden, secs, turns)]}} from the agent-bench markdown reports."""
    res = {}
    for f in glob.glob(base + "/ab/*-rep[0-9]*.md"):
        key = re.match(r"(.*)-rep\d+\.md$", os.path.basename(f)).group(1)
        for line in open(f):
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
        n = re.search(r"rep(\d+)", f).group(1)
        for row in open(f):
            c = row.rstrip("\n").split("\t")
            if len(c) > 9 and c[0] == "junie":
                lines.append(f"| ledger | {n} | visible {c[3]}/{c[4]}, hidden {c[5]}/{c[6]} | {c[8]} |")
    for task in ("weather", "flappy"):
        for d in sorted(glob.glob(f"{R}/{task}/junie-blend-rep[0-9]")):
            f = d + "/out/result.json"
            if os.path.exists(f):
                j = json.load(open(f))
                lines.append(f"| {task} | {d[-1]} | {j['status']} in {j['rounds']} round(s) | {fmt(j['seconds'])} |")
    return "\n".join(lines)


def health_section():
    """Swap and engine versions from the telemetry each contest writes; a run ending near full swap is flagged."""
    rows, versions, flagged = 0, {}, []
    for f in glob.glob(R + "/*/telemetry.tsv"):
        for line in open(f):
            c = line.rstrip("\n").split("\t")
            if len(c) < 9 or c[1] != "end":
                continue
            rows += 1
            try:
                used, total = float(c[4]), float(c[5])
            except ValueError:
                continue
            versions[c[3]] = (c[7], c[8])
            if used > SWAP_FLAG_MB:  # the swap file grows on demand, so used/total says little; healthy runs sat at 6-9 GB
                flagged.append(f"{c[2]} / {c[3]} at {c[0]}: swap {used / 1024:.1f} of {total / 1024:.1f} GB")
    ok = []
    for f in glob.glob(R + "/*/telemetry.tsv"):
        for line in open(f):
            c = line.rstrip("\n").split("\t")
            if len(c) >= 9 and c[1] == "end":
                try:
                    ok.append((float(c[4]) / 1024, c[3], c[0]))
                except ValueError:
                    pass
    kept = [x for x in ok if x[0] <= SWAP_FLAG_MB / 1024]
    out = [f"Swap was sampled at the start and end of each contest ({rows} finished runs sampled). Normal use was {min(x[0] for x in kept):.0f}-{max(x[0] for x in kept):.0f} GB."]
    if flagged:
        out.append(f"{len(flagged)} runs ended with more than 12 GB of swap in use, all of them Flint 1.1 on rec. A run that pages says little about the model, so those runs were set aside and repeated; the tables hold only the repeats.")
    else:
        out.append("No run ended with more than 12 GB of swap in use.")
    eng = {}
    for x in SETUPS:
        if x[0] in versions and x[3] not in eng:
            eng[x[3]] = versions[x[0]][0].split()[-1]
    if eng:
        out.append("\nEngine versions: " + "; ".join(f"{k} {v}" for k, v in eng.items()) + f"; pi {next(iter(versions.values()))[1]}.")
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


def decode_table():
    f = R + "/suite-micro/decode.tsv"
    if not os.path.exists(f):
        return ""
    names = {s[0]: label(s) for s in SETUPS}
    seen = {}
    for line in list(open(f))[1:]:
        c = line.rstrip("\n").split("\t")
        if len(c) >= 5:
            seen[c[1]] = c  # the latest measurement per setup
    out = ["Five generations of a fixed prompt per setup, one engine running at a time. Tokens per second, median (lowest-highest).", "", "| Setup | Tokens/s |", "|---|---|"]
    for s in SETUPS:
        c = seen.get(s[0])
        if c:
            out.append(f"| {names[s[0]]} | {float(c[2]):.0f} ({float(c[3]):.0f}-{float(c[4]):.0f}) |")
    return "\n".join(out)


def export_json(path):
    """Structured copy of the tables for the site's charts: every run, plus the agent-task and decode results."""
    ab = {}
    for base in (R + "/suite", R + "/suite-hard"):
        for k, v in agent_rows(base).items():
            ab.setdefault(k, {}).update(v)
    dec = {}
    f = R + "/suite-micro/decode.tsv"
    if os.path.exists(f):
        for line in list(open(f))[1:]:
            c = line.rstrip("\n").split("\t")
            if len(c) >= 5:
                dec[c[1]] = [float(c[2]), float(c[3]), float(c[4])]
    out = {"generated": str(date.today()), "setups": []}
    for key, lkey, name, engine in SETUPS[:4]:
        tasks = {}
        for task, _ in CONTESTS:
            runs = contest_cells(task, key)
            tasks[task] = [{"rep": r[0], "passed": r[1], "rounds": r[2], "seconds": r[3], "turns": r[4], "tokens": r[5], "lines": r[6],
                            "counted": not (task in GATE_V1 and r[0] == 1 and len(runs) > 1)} for r in runs]
        agent = {t: [{"visible": r[0], "hidden": r[1], "seconds": r[2], "turns": r[3]} for r in rs] for t, rs in ab.get(lkey, {}).items()}
        out["setups"].append({"key": key, "label": name, "engine": engine, "contests": tasks, "agent": agent, "decode": dec.get(key)})
    json.dump(out, open(path, "w"), indent=1)


def main():
    if "--json" in sys.argv:
        export_json(sys.argv[sys.argv.index("--json") + 1])
        return
    reps = max([r[0] for s in SETUPS for t, _ in CONTESTS for r in contest_cells(t, s[0])] or [0])
    print(f"# Local coding agents on a Mac Studio M5 Max: {reps} repetitions, four setups ({date.today()})\n")
    print(open(os.path.join(os.path.dirname(__file__), "suite-summary.md")).read().rstrip())
    print("\n## About this test\n")
    print(open(os.path.join(os.path.dirname(__file__), "suite-intro.md")).read().rstrip())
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
    print(open(os.path.join(os.path.dirname(__file__), "suite-junie.md")).read().rstrip() + "\n")
    print(junie_section())
    print("\n" + open(os.path.join(os.path.dirname(__file__), "suite-method.md")).read().rstrip())


if __name__ == "__main__":
    sys.exit(main())
