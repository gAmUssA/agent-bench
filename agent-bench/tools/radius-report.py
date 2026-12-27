"""Build bench-results/hosted-models-radius.md from the raw results of suite-radius.sh under BENCH_ROOT (default ~/.cache/agent-bench).

    python3 agent-bench/tools/radius-report.py > bench-results/hosted-models-radius.md

Reads: suite-radius/ab/<model>-rep1.md (agent tasks) and <task>/radius-<model>-s1/{out/result.json,session/*.jsonl}.
One run per model; every number is that run, not a median.
"""
import glob
import json
import os
import re
import sys
from datetime import date
from pathlib import Path

ARCHIVE = os.path.expanduser("~/.cache/agent-bench")
R = os.environ.get("BENCH_ROOT") or ARCHIVE
HERE = os.path.dirname(os.path.abspath(__file__))
MODELS = [  # key, label, API list price in $ per million tokens (input/output), from the Radius model table
    ("flint", "Flint (recursive/flint)", "free"),
    ("deepseek-v4.1-flash", "DeepSeek V4.1 Flash", "0.15 / 0.60"),
    ("glm-5.3-flash", "GLM-5.3 Flash", "0.15 / 0.50"),
    ("glm-5.3", "GLM-5.3", "1.40 / 4.40"),
    ("mistral-large-4", "Mistral Large 4", "0.70 / 2.10"),
    ("kimi-k3", "Kimi K3", "3.00 / 15.00"),
    ("kimi-k3.1-pro", "Kimi K3.1 Pro", "2.00 / 10.00"),
]
CONTESTS = [("weather", "Weather app (macOS, SwiftUI)"), ("flappy", "Flappy Bird (one HTML file)"),
            ("benford", "Benford's law visualizer (one HTML file)"),
            ("benford-rust", "Benford's law visualizer with a Rust backend")]
AGENT = ["ledger", "shop", "planner", "monorepo"]
GALLERY = [("weather", "Weather app", 200), ("flappy", "Flappy Bird, mid-game", 140),
           ("benford", "Benford visualizer, one HTML file", 300), ("benford-rust", "Benford visualizer with Rust backend", 300)]


def fmt(n):
    return f"{n:,.0f}"


def agent_rows(key):
    res = {}
    f = f"{R}/suite-radius/ab/{key}-rep1.md"
    if not os.path.exists(f):
        return res
    for line in Path(f).read_text().splitlines():
        if line.startswith("| pi |"):
            c = [x.strip().strip("*") for x in line.split("|")]
            if len(c) >= 11:
                res[c[2]] = (c[5], c[6], int(re.sub(r"\D", "", c[8]) or 0), int(re.sub(r"\D", "", c[9]) or 0))
    return res


def read_lines(path):
    with open(path) as stream:
        yield from stream


def session(d):
    turns = out = 0
    cost = 0.0
    for f in glob.glob(d + "/session/*.jsonl"):
        for line in read_lines(f):
            m = json.loads(line).get("message") or {}
            if m.get("role") == "assistant":
                turns += 1
                u = m.get("usage") or {}
                out += u.get("output", 0) or 0
                if isinstance(u.get("cost"), dict):
                    cost += u["cost"].get("total", 0) or 0
    return turns, out, cost


def contest(task, key):
    d = f"{R}/{task}/radius-{key}-s1"
    f = d + "/out/result.json"
    if not os.path.exists(f):
        return None
    j = json.loads(Path(f).read_text())
    # A multi-round total can pass 2700s without any round being killed.
    capped = j["capped"] if "capped" in j else (j["rounds"] == 1 and j["seconds"] >= 2700)
    return (j["status"] == "passed", j["rounds"], j["seconds"], *session(d), capped)


def table_agent():
    out = ["| Model | " + " | ".join(f"{t}: hidden, time (s)" for t in AGENT) + " |", "|---" * (len(AGENT) + 1) + "|"]
    for key, label, _ in MODELS:
        a = agent_rows(key)
        out.append(f"| {label} | " + " | ".join(f"{a[t][1]}; {a[t][2]}" if t in a else "-" for t in AGENT) + " |")
    return "\n".join(out)


def table_contest(task):
    out = ["| Model | Result | Rounds | Time (s) | Turns | Output tokens | Cost ($) |", "|---|---|---|---|---|---|---|"]
    for key, label, _ in MODELS:
        c = contest(task, key)
        if not c:
            out.append(f"| {label} | - | - | - | - | - | - |")
            continue
        cost = "free" if key == "flint" else f"{c[5]:.2f}"
        out.append(f"| {label} | {'passed' if c[0] else 'failed'} | {c[1]} | {fmt(c[2])} | {c[3]} | {fmt(c[4])} | {cost} |")
    return "\n".join(out)


def table_cost():
    out = ["| Model | List price, $ per million tokens (in / out) | Cost of the four contests ($) |", "|---|---|---|"]
    for key, label, price in MODELS:
        costs = [c[5] for task, _ in CONTESTS if (c := contest(task, key))]
        total = "-"
        if len(costs) == len(CONTESTS):
            total = "free" if key == "flint" else f"{sum(costs):.2f}"
        out.append(f"| {label} | {price} | {total} |")
    return "\n".join(out)


def gallery():
    out = ["Each image is what that model built from the same prompt, as the gate captured it. Flint's weather app never built, so it has no image.", ""]
    for task, title, width in GALLERY:
        figs = ""
        for key, label, _ in MODELS:
            if not os.path.exists(os.path.join(HERE, "../../bench-results/images/radius", f"{task}-{key}.webp")):
                continue
            figs += (f'<figure style="margin:0;flex:1 1 {width}px;max-width:{width}px"><img src="images/radius/{task}-{key}.webp" '
                     f'alt="{title}, {label}" style="width:100%;height:auto"><figcaption style="font-size:0.85em">{label}</figcaption></figure>')
        out += [f"### {title}", "", f'<div style="display:flex;flex-wrap:wrap;gap:12px;align-items:flex-start">{figs}</div>', ""]
    return "\n".join(out)


def read(name):
    return (Path(HERE) / name).read_text().rstrip()


def measurements(c):
    passed, rounds, seconds, turns, tokens, cost, capped = c
    return {
        "passed": passed, "rounds": rounds, "seconds": seconds, "turns": turns,
        "tokens": tokens, "cost": cost, "capped": capped,
    }


def export_json(path):
    """Horse is separate so existing charts total only the four app builds."""
    out = {"generated": str(date.today()), "models": []}
    for key, label, price in MODELS:
        contests = {t: measurements(c) for t, _ in CONTESTS if (c := contest(t, key))}
        agent = {t: {"visible": v[0], "hidden": v[1], "seconds": v[2], "turns": v[3]} for t, v in agent_rows(key).items()}
        row = {"key": key, "label": label, "price": price, "contests": contests, "agent": agent}
        if horse := contest("horse", key):
            row["horse"] = measurements(horse)
        out["models"].append(row)
    Path(path).write_text(json.dumps(out, indent=1) + "\n")


def main():
    if "--json" in sys.argv:
        export_json(sys.argv[sys.argv.index("--json") + 1])
        return
    has_horse = any(Path(R, "horse", f"radius-{key}-s1", "out", "result.json").is_file() for key, _, _ in MODELS)
    archived = R == ARCHIVE and not has_horse
    if archived:
        print(f"# Hosted open-weight models on Radius, same coding-agent suite: one run each ({date.today()})\n")
        print(read("radius-summary.md"))
        print("\n## About this test\n")
        print(read("radius-intro.md"))
    else:
        print(f"# Hosted models on Radius ({date.today()})\n")
        print("First repetition only. A dash means the result is unavailable.")
    print("\n## Agent tasks\n")
    if archived:
        print("Hidden tests are the ones the agent never sees. Visible tests were 8 of 8 (7 of 7 on monorepo) in every run except Mistral Large 4 on ledger (a gateway error; see Method). Time is per task.\n")
    print(table_agent())
    for task, title in CONTESTS:
        if not archived and task == "flappy":
            title = "Tap-to-fly game (one HTML file)"
        print(f"\n## {title}\n")
        print(table_contest(task))
    if has_horse:
        print("\n## Three.js horse\n")
        print("One attempt per model. A pass records a rendered canvas. Inspect the screenshots for anatomy, orbit and zoom.\n")
        print(table_contest("horse"))
    print("\n## Cost\n" if archived else "\n## Cost of the four apps, excluding Horse\n")
    print(table_cost())
    if archived:
        print("\n## What they built\n")
        print(gallery())
        print("\n" + read("radius-method.md"))


if __name__ == "__main__":
    sys.exit(main())
