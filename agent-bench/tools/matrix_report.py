"""Validate local trials and export a matched comparison. See matrix.md."""

import argparse
import csv
import itertools
import json
import math
import random
import statistics
import sys
from collections import Counter
from pathlib import Path

import matrix_v2
from matrix import (
    CORE,
    HARD,
    KATAS,
    METRICS,
    PILOT,
    PROFILES,
    REPS,
    STATUSES,
    filename,
    fingerprint,
    plan,
    validate,
)

LABELS = {
    "qwen": "Qwen4 · DFlash2",
    "nemo": "Mistral NeMo 12B",
    "medium": "Inkling · medium",
    "default": "Inkling · default",
}
FIELDS = ["profile", "task", "rep", "status", "seconds", *METRICS]
V2_FIELDS = ["schema_version", *FIELDS, *matrix_v2.PUBLIC]


def load(root, preview=False, *, v2=False):
    expected = list(plan())
    digest = matrix_v2.fingerprint(root) if v2 else fingerprint(root)
    if v2:
        root = root / "v2"
    check = matrix_v2.validate if v2 else validate
    fields = V2_FIELDS if v2 else FIELDS
    paths = {filename(root, slot) for slot in expected}
    if set((root / "records").glob("*.json")) - paths:
        raise ValueError("Unexpected record in matrix")
    results = []
    for slot in expected:
        if preview and (slot[1] not in PILOT or slot[2] != 1):
            continue
        row = json.loads(filename(root, slot).read_text())
        check(row, slot, digest)
        if (
            type(row["rep"]) is not int
            or type(row["seconds"]) not in (int, float)
            or not math.isfinite(row["seconds"])
        ):
            raise ValueError(f"Invalid numeric fields {slot}")
        results.append({k: row[k] for k in fields})
    return results, digest


def paired(a, b):
    if not a or set(a) != set(b):
        raise ValueError("Need the same nonempty task set")
    delta = [a[t] - b[t] for t in sorted(a)]
    rng = random.Random(20261228)
    draws = sorted(
        sum(rng.choices(delta, k=len(delta))) / len(delta) for _ in range(10000)
    )
    return statistics.mean(delta), draws[249], draws[9749]


def rates(rows):
    groups = {}
    for r in rows:
        groups.setdefault(r["task"], []).append(r["status"] == "pass")
    return {task: statistics.mean(group) for task, group in groups.items()}


def duration(values):
    return f"{statistics.median(values):.1f}s" if values else "—"


def failure_groups(grouped):
    print("\n## Failure attribution\n")
    print(
        "All attempts count toward end-to-end success. Model failures cover submissions that failed checks, left the target unchanged or modified protected inputs. Harness failures cover interactive cancellations and timeouts while waiting on background jobs. Other session limits count against the budget. Grading timeouts count as infrastructure failures. These labels describe what happened. They cannot establish the underlying cause.\n"
    )
    print("| Profile | Passed | Model | Harness | Budget | Infrastructure |")
    print("|---|---:|---:|---:|---:|---:|")
    for key, group in grouped.items():
        counts = Counter(row["failure_group"] for row in group)
        totals = [
            str(counts[g])
            for g in ("passed", "model", "harness", "budget", "infrastructure")
        ]
        print(f"| {LABELS[key]} | " + " | ".join(totals) + " |")


def report(rows, preview):
    v2 = rows[0].get("schema_version") == 2
    if v2:
        print("## OpenCode matrix v2\n")

    grouped = {key: [r for r in rows if r["profile"] == key] for key in PROFILES}
    if preview:
        outcomes = {
            "pass": "Passed",
            "no-edit": "No source edit",
            "background-wait": "Background wait",
            "steps": "Step limit",
            "tests": "Failed tests",
            "protected": "Protected files changed",
            "timeout": "Timed out",
            "limit": "Output limit",
            "agent": "Agent error",
            "grading-timeout": "Grading timeout",
        }
        print("## First two tasks\n")
        print(
            "One attempt per task and profile. These eight trials count toward the full run. They are too few to rank the models.\n"
        )
        print(
            "| Profile | Grade School | Ledger | Reasoning tokens | Tool errors | Truncations |"
        )
        print("|---|---:|---:|---:|---:|---:|")
        for key, group in grouped.items():
            cells = [f"{outcomes[r['status']]} · {r['seconds']:.2f}s" for r in group]
            print(
                f"| {LABELS[key]} | {' | '.join(cells)} | {sum(r['reasoning'] for r in group)} | {sum(r['tool_errors'] for r in group)} | {sum(r['truncations'] for r in group)} |"
            )
        if v2:
            failure_groups(grouped)
        return
    scores = {k: rates(g) for k, g in grouped.items()}
    print("## First-attempt success across 40 tasks\n")
    print(
        "| Profile | Passed | Pass@1 | Exercises | Core | Hard | Median | Median on passes |"
    )
    print("|---|---:|---:|---:|---:|---:|---:|---:|")
    for key, group in grouped.items():
        passed = [r for r in group if r["status"] == "pass"]
        suites = [
            f"{sum(r['task'] in suite for r in passed)}/{len(suite) * REPS}"
            for suite in (KATAS, CORE, HARD)
        ]
        print(
            f"| {LABELS[key]} | {len(passed)}/{len(group)} | {statistics.mean(scores[key].values()):.1%} | {' | '.join(suites)} | {duration([r['seconds'] for r in group])} | {duration([r['seconds'] for r in passed])} |"
        )
    print("\n## Paired differences in percentage points\n")
    print("| First minus second | Difference | 95% interval | Includes zero |")
    print("|---|---:|---:|---|")
    for a, b in itertools.combinations(PROFILES, 2):
        mean, lo, hi = paired(scores[a], scores[b])
        print(
            f"| {LABELS[a]} − {LABELS[b]} | {mean * 100:+.1f} | [{lo * 100:+.1f}, {hi * 100:+.1f}] | {'Yes' if lo <= 0 <= hi else 'No'} |"
        )
    if v2:
        failure_groups(grouped)
    reasons: list[str] = list(STATUSES[1:])
    headers = [
        "Tests",
        "Protected files",
        "Timeout",
        "Output limit",
        "Agent",
        "Grading timeout",
    ]
    if v2:
        reasons.extend(["no-edit", "background-wait", "steps"])
        headers.extend(["No source edit", "Background wait", "Step limit"])
    print("\n## What failed\n")
    print("| Profile | " + " | ".join(headers) + " |")
    print("|---|" + "---:|" * len(headers))
    for key, group in grouped.items():
        counts = Counter(r["status"] for r in group)
        print(
            f"| {LABELS[key]} | " + " | ".join(str(counts[s]) for s in reasons) + " |"
        )
    print("\n## Agent and machine measurements\n")
    print(
        "| Profile | Median reasoning tokens | Tool errors / calls | Malformed | Truncations | Swap out (MiB) | Peak sampled swap used (MiB) |"
    )
    print("|---|---:|---:|---:|---:|---:|---:|")
    for key, group in grouped.items():
        totals = Counter()
        for row in group:
            totals.update({k: row[k] for k in METRICS})
        print(
            f"| {LABELS[key]} | {statistics.median(r['reasoning'] for r in group):g} | {totals['tool_errors']} / {totals['tools']} | {totals['malformed']} | {totals['truncations']} | {totals['swapout_mib']} | {max(r['swap_used_mib'] for r in group)} |"
        )
    print("\n## Passes out of five by task\n")
    print("| Task | " + " | ".join(LABELS.values()) + " |")
    print("|---|---:|---:|---:|---:|")
    for task in KATAS | CORE | HARD:
        print(
            f"| {task} | "
            + " | ".join(str(round(scores[k][task] * REPS)) for k in PROFILES)
            + " |"
        )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("root", type=Path)
    parser.add_argument("csv", type=Path)
    parser.add_argument("--preview", action="store_true")
    parser.add_argument(
        "--v2", action="store_true", help="Read only schema 2 records under ROOT/v2"
    )
    args = parser.parse_args()
    rows, digest = load(args.root, args.preview, v2=args.v2)
    print(f"Verified {len(rows)} slots, protocol {digest}", file=sys.stderr)
    with args.csv.open("w", newline="") as out:
        writer = csv.DictWriter(
            out, fieldnames=V2_FIELDS if args.v2 else FIELDS, lineterminator="\n"
        )
        writer.writeheader()
        writer.writerows(rows)
    report(rows, args.preview)


if __name__ == "__main__":
    main()
