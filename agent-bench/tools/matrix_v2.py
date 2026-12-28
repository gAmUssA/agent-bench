"""Run the second local protocol without modifying the frozen v1 runner."""

import argparse
import fcntl
import hashlib
import json
import os
import shutil
import subprocess
import sys
import tempfile
import time
from pathlib import Path

import matrix as m

CONTRACTS = Path(__file__).with_name("matrix_contracts.json")
PACKAGES = {
    "ledger": "ledger",
    "shop": "shop",
    "planner": "planner",
    "monorepo": "mono",
}
TARGETS = {"kafka": "Consumer.java", "booking": "booking.py", "incident": "dispatch.py"}
GROUPS = {
    "pass": "passed",
    "tests": "model",
    "no-edit": "model",
    "protected": "model",
    "background-wait": "harness",
    "agent": "harness",
    "timeout": "budget",
    "limit": "budget",
    "steps": "budget",
    "grading-timeout": "infrastructure",
}
PUBLIC = ("source_changed", "failure_group")


def contracts():
    data = json.loads(CONTRACTS.read_text())
    if data.keys() != m.KATAS.keys() or any(
        not isinstance(v, str) or not v.strip() for v in data.values()
    ):
        raise ValueError("Provide one nonempty interface contract per exercise")
    return data


def target(task):
    if task in m.KATAS:
        return task.replace("-", "_") + ".py"
    if task in PACKAGES:
        return PACKAGES[task]
    return TARGETS[task]


def prepare(task, exercises, work):
    prompt = m.prepare(task, exercises, work)
    if task in m.KATAS:
        contract = contracts()[task]
        with (work / "TASK.md").open("a") as out:
            out.write("\n\n## Python API contract\n\n" + contract + "\n")
        prompt = f"Implement the exercise in {target(task)}. Read TASK.md and its Python API contract first. The contract takes precedence over placeholder signatures. Use only the standard library. Check your work locally. Grading tests are withheld."
    return f"{prompt}\nWork offline. Search only inside the current working directory. Use relative paths. Apply the fix in {target(task)} before finishing."


def sources(task, work):
    path = work / target(task)
    if work.is_symlink() or path.is_symlink():
        return {}
    files = path.rglob("*.py") if task in PACKAGES else [path]
    return {
        str(p.relative_to(work)): hashlib.sha256(p.read_bytes()).digest()
        for p in files
        if p.is_file()
        and not p.is_symlink()
        and not p.name.startswith("test_")
        and "tests" not in p.relative_to(work).parts
    }


def sandbox(root, base):
    cmd, env = m.sandbox(root, base, True)
    # macOS requires the root entry at startup. Deny descent into its children,
    # except for the isolated session and the libraries needed by task runtimes.
    allowed = [
        base / "work",
        base / "home",
        base / "tmp",
        Path(sys.base_prefix).resolve() / "lib",
        Path(env["JAVA_HOME"]) / "lib",
    ]
    exceptions = " ".join(
        f"(require-not (subpath {json.dumps(str(p))}))" for p in allowed
    )
    cmd[-1] += (
        f'\n(deny file-read-data (require-all (vnode-type DIRECTORY) (require-not (literal "/")) {exceptions}))'
    )
    return cmd, env


def config(profile):
    settings = m.config(profile)
    settings["permission"]["external_directory"] = "deny"
    settings["permission"]["shell"] = {
        "find /*": "deny",
        "find ..*": "deny",
    }
    return settings


def classify(rc, events, counts):
    if rc == 124:
        return (
            "background-wait" if events[-1]["type"] == "background_wait" else "timeout"
        )
    errors = [e["error"] for e in events if e["type"] == "error"]
    if any(e["type"] == "output-limit" for e in errors):
        return "limit"
    if any("Cancelled a request for input" in e.get("message", "") for e in errors):
        return "agent"
    if rc or errors or not counts["turns"]:
        raise RuntimeError(
            "Unclassified session failure. Inspect the private event log before resuming."
        )
    return "steps" if counts["turns"] > 80 else None


def grade(root, base, task, exercises, log, before):
    work = base / "work"
    if not before:
        raise ValueError(f"Missing starter source for {task}")
    result = m.grade(root, base, task, exercises, log)
    changed = sources(task, work) != before
    return submission(result, changed)


def submission(result, changed):
    if not changed and result in ("pass", "tests"):
        result = "no-edit"
    return result, changed


def attempt(root, folder, exercises, profile, task):
    base = folder / "agent"
    base.mkdir()
    work = base / "work"
    prompt = prepare(task, exercises, work)
    initial = sources(task, work)
    if not initial:
        raise ValueError(f"Missing starter source for {task}")
    cmd, env = sandbox(root, base)
    path = base / "home/.config/opencode/opencode.json"
    path.parent.mkdir(parents=True)
    path.write_text(json.dumps(config(profile)))
    model = m.PROFILES[profile]
    cmd.extend(
        [
            root / "runtime/opencode",
            "run",
            "--standalone",
            "--auto",
            "--format",
            "json",
            "-m",
            "omlx/" + model,
            prompt,
        ]
    )
    log = folder / "events.jsonl"
    before = m.memory()
    start = time.monotonic()
    rc = m.execute(cmd, env, work, log, m.TIMEOUT)
    seconds = round(time.monotonic() - start, 2)
    after = m.memory()
    after["swapout_mib"] = max(0, after["swapout_mib"] - before["swapout_mib"])
    events = [json.loads(line) for line in log.read_text().splitlines() if line.strip()]
    m.verified_events(base, model, events)
    counts = m.metrics(events)
    status = classify(rc, events, counts)
    if status is None:
        status, changed = grade(
            root, base, task, exercises, folder / "grade.log", initial
        )
    else:
        changed = sources(task, work) != initial
    return {
        "status": status,
        "failure_group": GROUPS[status],
        "source_changed": changed,
        "seconds": seconds,
        **counts,
        **after,
    }


def fingerprint(root):
    digest = hashlib.sha256(m.fingerprint(root).encode())
    for path in (Path(__file__), CONTRACTS):
        digest.update(path.read_bytes())
    return digest.hexdigest()


def validate(row, slot, digest):
    status = row["status"]
    if (
        (row["profile"], row["task"], row["rep"]) != slot
        or type(row["rep"]) is not int
        or type(row["schema_version"]) is not int
        or row["schema_version"] != 2
        or row["digest"] != digest
    ):
        raise ValueError(f"Wrong protocol or slot {slot}")
    if (
        status not in GROUPS
        or row["failure_group"] != GROUPS[status]
        or type(row["source_changed"]) is not bool
    ):
        raise ValueError(f"Inconsistent outcome {slot}")
    if (status in ("pass", "tests") and not row["source_changed"]) or (
        status == "no-edit" and row["source_changed"]
    ):
        raise ValueError(f"Inconsistent source evidence {slot}")
    if (
        type(row["seconds"]) not in (int, float)
        or not 0 < row["seconds"] < m.TIMEOUT + 30
    ):
        raise ValueError(f"Invalid time {slot}")
    if any(type(row[k]) is not int or row[k] < 0 for k in m.METRICS):
        raise ValueError(f"Invalid counters {slot}")
    if status in ("pass", "tests", "protected", "no-edit", "grading-timeout") and not (
        1 <= row["turns"] <= 80
    ):
        raise ValueError(f"Invalid graded turn count {slot}")
    if status == "steps" and row["turns"] <= 80:
        raise ValueError(f"Step limit was not exceeded {slot}")
    if not row["malformed"] <= row["tool_errors"] <= row["tools"]:
        raise ValueError(f"Inconsistent tool counts {slot}")


def run(root, exercises, preview=False):
    out = root / "v2"
    (out / "records").mkdir(parents=True, exist_ok=True)
    digest = fingerprint(root)
    print("Protocol v2", digest, flush=True)
    previous = None
    for index, slot in enumerate(m.plan(), 1):
        profile, task, rep = slot
        if preview and (rep != 1 or task not in m.PILOT):
            continue
        record = m.filename(out, slot)
        if record.exists():
            validate(json.loads(record.read_text()), slot, digest)
            continue
        print(time.ctime(), index, profile, task, rep, flush=True)
        if previous != profile:
            m.warm(root, m.PROFILES[profile])
            previous = profile
        folder = Path(tempfile.mkdtemp(prefix=record.stem + "-", dir=out))
        data = attempt(root, folder, exercises, profile, task)
        row = {
            "schema_version": 2,
            "digest": digest,
            "profile": profile,
            "task": task,
            "rep": rep,
            **data,
        }
        validate(row, slot, digest)
        tmp = record.with_suffix(".tmp")
        tmp.write_text(json.dumps(row) + "\n")
        tmp.replace(record)
        print(data["status"], data["seconds"], flush=True)
        for sub in ("home", "tmp", "grade"):
            path = folder / "agent" / sub
            if path.exists():
                shutil.rmtree(path)
    m.warm(root, m.PROFILES["medium"])
    print("Completed v2", flush=True)


def check(root, exercises):
    for task in m.COUNTS:
        with tempfile.TemporaryDirectory(dir=root) as folder:
            base = Path(folder)
            work = base / "work"
            prepare(task, exercises, work)
            before = sources(task, work)
            if task in m.KATAS:
                shutil.copy(exercises / task / ".meta/example.py", work / target(task))
            expected = ("pass", True) if task in m.KATAS else ("no-edit", False)
            result = grade(root, base, task, exercises, root / "v2-check.log", before)
            if result != expected:
                raise ValueError((task, result, expected))
            print(task, result[0], flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=["check", "run"])
    parser.add_argument("root", type=Path)
    parser.add_argument("--preview", action="store_true")
    args = parser.parse_args()
    os.umask(0o077)
    root = args.root.resolve(strict=True)
    git = ["git", "-C", root / "poly"]
    if subprocess.check_output(
        [*git, "rev-parse", "HEAD"], text=True
    ).strip() != m.REV or subprocess.check_output([*git, "status", "--porcelain"]):
        raise ValueError("Expected a clean pinned Polyglot checkout")
    with (root / "matrix.lock").open("a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        exercises = root / "poly/python/exercises/practice"
        contracts()
        if args.action == "check":
            check(root, exercises)
        else:
            run(root, exercises, args.preview)


if __name__ == "__main__":
    main()
