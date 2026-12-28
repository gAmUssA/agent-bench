"""Local OpenCode matrix on macOS. See matrix.md for inputs and record schema."""

import argparse
import fcntl
import hashlib
import json
import os
import random
import re
import shutil
import signal
import sqlite3
import subprocess
import sys
import tempfile
import time
import urllib.request
from pathlib import Path

REV = "7e0611e77b54e2dea774cdc0aa00cf9f7ed6144f"
API = "http://127.0.0.1:18000/v1"
TASKS = Path(__file__).resolve().parents[1] / "tasks"
PROFILES = {
    "qwen": "Qwen4-35B-A3B-oQ4e-mtp",
    "cascade": "Nemotron-Labs-Cascade-3-30B-A3B-MLX-4bit",
    "medium": "Inkling-2-Mini-oQ4e-mtp",
    "default": "Inkling-2-Mini-oQ4e-mtp",
}
CORE = {"ledger": 13, "shop": 14, "planner": 15, "monorepo": 13}
HARD = {"incident": 10, "booking": 14, "kafka": 13}
KATAS = {
    "beer-song": 8,
    "book-store": 20,
    "bottle-song": 7,
    "bowling": 31,
    "connect": 10,
    "dominoes": 13,
    "dot-dsl": 12,
    "food-chain": 10,
    "forth": 54,
    "go-counting": 11,
    "grade-school": 20,
    "grep": 25,
    "hangman": 7,
    "list-ops": 24,
    "paasio": 25,
    "phone-number": 21,
    "pig-latin": 22,
    "poker": 37,
    "pov": 15,
    "proverb": 8,
    "react": 14,
    "rest-api": 9,
    "robot-name": 4,
    "scale-generator": 17,
    "sgf-parsing": 23,
    "simple-linked-list": 20,
    "transpose": 12,
    "tree-building": 13,
    "two-bucket": 9,
    "variable-length-quantity": 26,
    "wordy": 25,
    "zebra-puzzle": 2,
    "zipper": 14,
}
COUNTS = KATAS | CORE | HARD
PILOT = ["grade-school", "ledger"]
REPS = 5
TIMEOUT = 1200
STATUSES = (
    "pass",
    "tests",
    "protected",
    "timeout",
    "limit",
    "agent",
    "grading-timeout",
)
METRICS = (
    "turns",
    "tools",
    "tool_errors",
    "malformed",
    "truncations",
    "output",
    "reasoning",
    "swapout_mib",
    "swap_used_mib",
    "pressure",
    "free_mib",
)
BAD_ARGS = re.compile(
    r"validation failed|invalid (input|arguments)|arguments provided to the tool are invalid|expected .{0,40} received",
    re.IGNORECASE,
)


def plan():
    order = list(PROFILES)
    for profile in order:
        for task in PILOT:
            yield profile, task, 1
    for rep in range(1, REPS + 1):
        tasks = [t for t in COUNTS if rep > 1 or t not in PILOT]
        random.Random(20261228 + rep).shuffle(tasks)
        i = (rep + 1) % len(order)
        for profile in order[i:] + order[:i]:
            for task in tasks:
                yield profile, task, rep


def config(profile):
    model = PROFILES[profile]
    settings = {"limit": {"context": 65536, "output": 16384}, "tool_call": True}
    if profile == "medium":
        settings["options"] = {"reasoning_effort": "medium"}
    return {
        "enabled_providers": ["omlx"],
        "permission": {
            "websearch": "deny",
            "webfetch": "deny",
            "question": "deny",
            "task": "deny",
        },
        "model": "omlx/" + model,
        "small_model": "omlx/" + model,
        "agent": {"build": {"steps": 80}},
        "provider": {
            "omlx": {
                "npm": "@ai-sdk/openai-compatible",
                "name": "oMLX",
                "options": {"baseURL": API},
                "models": {model: settings},
            }
        },
    }


def prepare(task, exercises, work):
    if task in KATAS:
        src = exercises / task
        solution = src / (task.replace("-", "_") + ".py")
        work.mkdir()
        shutil.copy(solution, work)
        docs = src / ".docs"
        prompt = "\n\n".join(
            (docs / name).read_text()
            for name in ("introduction.md", "instructions.md", "instructions.append.md")
            if (docs / name).exists()
        )
        (work / "TASK.md").write_text(prompt)
        return f"Implement the Python exercise described in TASK.md in {solution.name}. Use only the standard library. Keep the module interface. Work offline. Do not consult external sources. Check your work locally. The grading tests are withheld."
    src = TASKS / task
    shutil.copytree(src / "fixture", work, ignore=shutil.ignore_patterns("__pycache__"))
    if (src / "gen.py").exists():
        subprocess.run([sys.executable, src / "gen.py", work], check=True)
    return (src / "prompt.txt").read_text().strip()


def sandbox(root, base, agent):
    java = Path(os.environ["JAVA_HOME"]).resolve(strict=True)
    home = base / "home"
    tmp = base / "tmp"
    for path in (home, tmp):
        path.mkdir(exist_ok=True)
    env = {
        "HOME": str(home),
        "TMPDIR": str(tmp),
        "JAVA_HOME": str(java),
        "LANG": "en_US.UTF-8",
        "SHELL": "/bin/bash",
        "PATH": f"{java}/bin:/opt/homebrew/bin:/usr/bin:/bin:/usr/sbin:/sbin",
        "OPENCODE_DISABLE_MODELS_FETCH": "true",
        "OPENCODE_DISABLE_AUTOUPDATE": "true",
        "OPENCODE_DISABLE_DEFAULT_PLUGINS": "true",
        "OPENCODE_DISABLE_EXTERNAL_SKILLS": "true",
        "XDG_CONFIG_HOME": str(home / ".config"),
        "XDG_CACHE_HOME": str(home / ".cache"),
        "XDG_DATA_HOME": str(home / ".local/share"),
        "XDG_STATE_HOME": str(home / ".local/state"),
    }
    readable = [
        "/System",
        "/private/var/db/dyld",
        "/usr",
        "/bin",
        "/sbin",
        "/Library/Apple",
        "/Library/Developer",
        "/private/etc",
        "/private/var/db/timezone",
        "/dev",
        "/opt/homebrew/bin",
        "/opt/homebrew/Cellar",
        "/opt/homebrew/Frameworks",
        "/opt/homebrew/etc/openssl@4",
        "/opt/homebrew/etc/ca-certificates",
        java,
    ]
    if agent:
        readable.append(root / "runtime")
    paths = " ".join(f"(subpath {json.dumps(str(p))})" for p in readable)
    policy = f"""(version 1)
(allow default)
(deny file-write* network*)
(deny file-read-data)
(allow file-read-data (literal "/") {paths})
(allow file-read-data file-write* (subpath {json.dumps(str(base))}))
(allow file-write* (literal "/dev/null") (literal "/dev/tty"))"""
    if agent:
        policy += '\n(allow network-bind network-inbound (local ip "localhost:*"))\n(allow network-outbound (remote ip "localhost:*"))'
    return ["/usr/bin/sandbox-exec", "-p", policy], env


def execute(cmd, env, work, log, timeout):
    with (
        log.open("wb") as out,
        log.with_suffix(".err").open("wb") as err,
        subprocess.Popen(
            cmd,
            cwd=work,
            env=env,
            stdin=subprocess.DEVNULL,
            stdout=out,
            stderr=err,
            start_new_session=True,
        ) as proc,
    ):
        try:
            return proc.wait(timeout=timeout)
        except subprocess.TimeoutExpired:
            os.killpg(proc.pid, signal.SIGKILL)
            proc.wait()
            return 124


def grade(root, base, task, exercises, log):
    work = base / "work"
    if (
        work.is_symlink()
        or not work.is_dir()
        or any(p.is_symlink() for p in work.rglob("*"))
    ):
        return "protected"
    dest = base / "grade"
    dest.mkdir()
    clean = dest / "work"
    if task in KATAS:
        clean.mkdir()
        src = exercises / task
        name = task.replace("-", "_") + ".py"
        if not (work / name).is_file():
            return "tests"
        shutil.copy(work / name, clean)
        for test in json.loads((src / ".meta/config.json").read_text())["files"][
            "test"
        ]:
            shutil.copy(src / test, clean)
        pattern = "*_test.py"
    else:
        src = TASKS / task
        fixture = src / "fixture"
        protected = [
            p.relative_to(fixture)
            for p in (fixture / "tests").rglob("*")
            if p.suffix in (".py", ".java")
        ]
        if any(
            p.suffix in (".java", ".py") and p.relative_to(work) not in protected
            for p in (work / "tests").rglob("*")
        ):
            return "protected"
        if task == "incident":
            protected.extend(
                map(Path, ("gateway.py", "rollout.json", "events.log.txt"))
            )
        if any(
            not (work / p).is_file()
            or (work / p).read_bytes() != (fixture / p).read_bytes()
            for p in protected
        ):
            return "protected"
        shutil.copytree(
            work,
            clean,
            ignore=shutil.ignore_patterns("tests", "__pycache__", "*.pyc", ".git"),
        )
        shutil.copytree(fixture / "tests", clean / "tests")
        shutil.copy(src / "hidden/test_hidden.py", clean / "tests")
        if task == "incident":
            shutil.copy(fixture / "dispatch.py", clean / "tests/original.py")
        pattern = "tests/test_*.py"
    args, env = sandbox(root, dest, False)
    args.extend(
        [
            sys.executable,
            "-B",
            "-m",
            "unittest",
            "discover",
            "-s",
            str(Path(pattern).parent),
            "-t",
            ".",
            "-p",
            Path(pattern).name,
        ]
    )
    status = execute(args, env, clean, log, 90)
    if status == 124:
        return "grading-timeout"
    result = log.with_suffix(".err").read_text(errors="replace")
    if not re.search(r"^Ran \d+ tests? in ", result, re.MULTILINE):
        raise RuntimeError(f"Grader failed, inspect {log.with_suffix('.err')}")
    return (
        "pass"
        if status == 0
        and re.search(
            rf"^Ran {COUNTS[task]} tests in .*\n\nOK\s*\Z", result, re.MULTILINE
        )
        else "tests"
    )


def check(root, exercises):
    for task in COUNTS:
        with tempfile.TemporaryDirectory(dir=root) as folder:
            base = Path(folder)
            work = base / "work"
            prepare(task, exercises, work)
            if task in KATAS:
                shutil.copy(
                    exercises / task / ".meta/example.py",
                    work / (task.replace("-", "_") + ".py"),
                )
            expected = "pass" if task in KATAS else "tests"
            result = grade(root, base, task, exercises, root / "check.log")
            if result != expected:
                raise ValueError((task, result, expected))
            print(task, result, flush=True)


def field(pattern, text):
    match = re.search(pattern, text, re.MULTILINE)
    if not match:
        raise ValueError(f"Missing system counter {pattern}")
    return match[1]


def memory():
    vm = subprocess.check_output(["vm_stat"], text=True)
    page = int(field(r"page size of (\d+)", vm))

    def mib(name):
        return int(field(rf"^{name}:\s+(\d+)", vm)) * page // 1048576

    swap = subprocess.check_output(["sysctl", "-n", "vm.swapusage"], text=True)
    return {
        "swapout_mib": mib("Swapouts"),
        "free_mib": mib("Pages free"),
        "swap_used_mib": int(float(field(r"used =\s*([0-9.]+)M", swap))),
        "pressure": int(
            subprocess.check_output(
                ["sysctl", "-n", "kern.memorystatus_vm_pressure_level"]
            )
        ),
    }


def metrics(events):
    steps = [e["part"] for e in events if e["type"] == "step_finish"]
    tools = [e["part"]["state"] for e in events if e["type"] == "tool_use"]
    errors = [t.get("error", "") for t in tools if t["status"] == "error"]
    return {
        "turns": sum(e["type"] == "step_start" for e in events),
        "tools": len(tools),
        "tool_errors": len(errors),
        "malformed": sum(bool(BAD_ARGS.search(str(e))) for e in errors),
        "truncations": sum(s["reason"] == "length" for s in steps),
        "output": sum(s["tokens"]["output"] for s in steps),
        "reasoning": sum(s["tokens"]["reasoning"] for s in steps),
    }


def verified_events(base, model, events):
    ids = {e["sessionID"] for e in events}
    if len(ids) != 1:
        raise ValueError("Expected exactly one OpenCode session")
    db = base / "home/.local/share/opencode/opencode.db"
    with sqlite3.connect(db.as_uri() + "?mode=ro", uri=True) as conn:
        actual = conn.execute(
            """SELECT DISTINCT json_extract(data,'$.model.id'),
        json_extract(data,'$.model.providerID') FROM session_message
        WHERE type='assistant' AND session_id=?""",
            (ids.pop(),),
        ).fetchall()
    if actual != [(model, "omlx")]:
        raise ValueError("Unverified model identity")


def warm(root, model):
    if "MATRIX_ROTATE" in os.environ:
        subprocess.run([os.environ["MATRIX_ROTATE"], model], check=True, timeout=720)
    body = json.dumps(
        {
            "model": model,
            "max_tokens": 12,
            "messages": [{"role": "user", "content": "Reply OK"}],
        }
    ).encode()
    req = urllib.request.Request(
        API + "/chat/completions", body, {"Content-Type": "application/json"}
    )
    with urllib.request.build_opener(urllib.request.ProxyHandler({})).open(
        req, timeout=300
    ) as response:
        result = json.load(response)
        if result.get("model") != model or not result.get("choices"):
            raise ValueError("Wrong warm-up model")


def attempt(root, folder, exercises, profile, task):
    base = folder / "agent"
    base.mkdir()
    work = base / "work"
    prompt = prepare(task, exercises, work)
    cmd, env = sandbox(root, base, True)
    path = base / "home/.config/opencode/opencode.json"
    path.parent.mkdir(parents=True)
    path.write_text(json.dumps(config(profile)))
    model = PROFILES[profile]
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
    before = memory()
    start = time.monotonic()
    log = folder / "events.jsonl"
    rc = execute(cmd, env, work, log, TIMEOUT)
    seconds = round(time.monotonic() - start, 2)
    after = memory()
    after["swapout_mib"] = max(0, after["swapout_mib"] - before["swapout_mib"])
    events = [json.loads(line) for line in log.read_text().splitlines() if line.strip()]
    verified_events(base, model, events)
    counts = metrics(events)
    errors = [e["error"]["type"] for e in events if e["type"] == "error"]
    if rc == 124:
        status = "timeout"
    elif "output-limit" in errors:
        status = "limit"
    elif "unknown" in errors and any(
        "Cancelled a request for input" in e["error"].get("message", "")
        for e in events
        if e["type"] == "error"
    ):
        status = "agent"
    elif rc or errors or not counts["turns"]:
        raise RuntimeError(f"Unclassified OpenCode failure {rc} in {folder}")
    elif counts["turns"] > 80:
        status = "agent"
    else:
        status = grade(root, base, task, exercises, folder / "grade.log")
    return dict(status=status, seconds=seconds, **counts, **after)


def validate(row, slot, digest):
    if (
        (row["profile"], row["task"], row["rep"]) != slot
        or row["schema_version"] != 1
        or row["digest"] != digest
    ):
        raise ValueError(f"Record mismatch {slot}")
    if row["status"] not in STATUSES or not 0 < row["seconds"] < TIMEOUT + 30:
        raise ValueError(f"Invalid result {slot}")
    for field in METRICS:
        if type(row[field]) is not int or row[field] < 0:
            raise ValueError(f"Invalid {field} for {slot}")
    if not row["malformed"] <= row["tool_errors"] <= row["tools"]:
        raise ValueError(f"Inconsistent tool counts {slot}")


def filename(root, slot):
    profile, task, rep = slot
    return root / "records" / f"{profile}-{task}-{rep}.json"


def fingerprint(root):
    h = hashlib.sha256(Path(__file__).read_bytes())
    h.update((root / "runtime/opencode").read_bytes())
    for name in CORE | HARD:
        for path in sorted((TASKS / name).rglob("*")):
            if path.is_file() and "__pycache__" not in path.parts:
                h.update(str(path.relative_to(TASKS)).encode())
                h.update(path.read_bytes())
    return h.hexdigest()


def run(root, exercises):
    (root / "records").mkdir(exist_ok=True)
    digest = fingerprint(root)
    print("Protocol", digest, flush=True)
    previous = None
    for index, slot in enumerate(plan(), 1):
        profile, task, rep = slot
        record = filename(root, slot)
        if record.exists():
            validate(json.loads(record.read_text()), slot, digest)
            continue
        print(time.ctime(), index, profile, task, rep, flush=True)
        if previous != profile:
            warm(root, PROFILES[profile])
            previous = profile
        folder = Path(tempfile.mkdtemp(prefix=record.stem + "-", dir=root))
        data = attempt(root, folder, exercises, profile, task)
        row = dict(
            schema_version=1, digest=digest, profile=profile, task=task, rep=rep, **data
        )
        validate(row, slot, digest)
        tmp = record.with_suffix(".tmp")
        tmp.write_text(json.dumps(row) + "\n")
        tmp.replace(record)
        print(data["status"], data["seconds"], flush=True)
        shutil.rmtree(folder / "agent/home")
        shutil.rmtree(folder / "agent/tmp")
        if (folder / "agent/grade").exists():
            shutil.rmtree(folder / "agent/grade")
    warm(root, PROFILES["medium"])
    print("Completed", flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=["check", "run"])
    parser.add_argument("root", type=Path)
    args = parser.parse_args()
    os.umask(0o077)
    root = args.root.resolve(strict=True)
    poly = root / "poly"
    git = ["git", "-C", poly]
    if subprocess.check_output(
        [*git, "rev-parse", "HEAD"], text=True
    ).strip() != REV or subprocess.check_output([*git, "status", "--porcelain"]):
        raise ValueError("Expected a clean pinned Polyglot checkout")
    with (root / "matrix.lock").open("a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        exercises = poly / "python/exercises/practice"
        if args.action == "check":
            check(root, exercises)
        else:
            run(root, exercises)


if __name__ == "__main__":
    main()
