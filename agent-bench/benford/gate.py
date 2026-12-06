"""Benford's law visualizer completion gate, for both variants. Prints what failed and exits 1, or prints "gate passed ..." and exits 0.

    uv run --no-project --with playwright --with pillow python gate.py <project-dir> <out-dir> [js|rust]

js   (default) opens <project-dir>/index.html from disk in installed Google Chrome.
rust builds <project-dir>/backend with cargo (offline, std only), starts it on a free port, calls POST /api/analyze
     directly, then drives the page it serves.

Both compare window.benford with an independent calculation on fixed inputs: edge-case tokens, the first 1000 Fibonacci numbers
(conforms to Benford), a seeded uniform list (does not), and whatever the two sample buttons put in #data.
GATE_QUERY (env) is appended to the page URL; the manual validation uses it.
"""
import http.client
import io
import json
import math
import os
import random
import re
import signal
import socket
import subprocess
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

from PIL import Image
from playwright.sync_api import Error as PlaywrightError
from playwright.sync_api import sync_playwright

W, H = 1280, 800
NUM = re.compile(r"^[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?$")
EXPECTED = [math.log10(1 + 1 / d) for d in range(1, 10)]
EDGE = "1.5e3 0.0042 -37 .9 0 0.000 abc 1e-5 +2.5 700 99999999999999999999 NaN 4.2E+2 -0.31 5. 0e7 1,2;3"


def fail(msg: str) -> None:
    print(msg)
    sys.exit(1)


def truth(text: str) -> dict:
    """The reference calculation the prompt describes."""
    counts, skipped = [0] * 9, 0
    for tok in re.split(r"[\s,;]+", text.strip()):
        if not tok:
            continue
        digit = None
        if NUM.match(tok):
            for ch in re.split(r"[eE]", tok.lstrip("+-"))[0]:
                if ch in "123456789":
                    digit = int(ch)
                    break
        if digit is None:
            skipped += 1
        else:
            counts[digit - 1] += 1
    n = sum(counts)
    if n == 0:
        return {"n": 0, "skipped": skipped, "counts": counts, "chi2": None, "mad": None, "level": None}
    freq = [c / n for c in counts]
    mad = sum(abs(f - e) for f, e in zip(freq, EXPECTED)) / 9
    level = "close" if mad < 0.006 else "acceptable" if mad < 0.012 else "marginal" if mad < 0.015 else "nonconforming"
    return {"n": n, "skipped": skipped, "counts": counts, "freq": freq, "expected": EXPECTED, "mad": mad, "level": level,
            "chi2": sum((c - n * e) ** 2 / (n * e) for c, e in zip(counts, EXPECTED))}


def close(a, b, tol=1e-6) -> bool:
    return isinstance(a, (int, float)) and abs(a - b) <= tol * max(1.0, abs(b))


def compare(got, want: dict, label: str) -> str:
    """"" when got matches want, otherwise a sentence naming the first difference."""
    if not isinstance(got, dict):
        return f"{label}: expected an object with the analysis, got {json.dumps(got)[:120]}"
    for key in ("n", "skipped", "counts", "level"):
        if got.get(key) != want[key]:
            return f"{label}: {key} should be {json.dumps(want[key])} but is {json.dumps(got.get(key))}"
    for key in ("chi2", "mad"):
        if want[key] is None:
            if got.get(key) is not None:
                return f"{label}: {key} should be null with no counted numbers but is {json.dumps(got.get(key))}"
        elif not close(got.get(key), want[key]):
            return f"{label}: {key} should be {want[key]:.9g} but is {json.dumps(got.get(key))}"
    if want["n"]:
        for key in ("freq", "expected"):
            v = got.get(key)
            if not (isinstance(v, list) and len(v) == 9 and all(close(a, b, 1e-9) for a, b in zip(v, want[key]))):
                return f"{label}: {key} should be {[round(x, 6) for x in want[key]]} but is {json.dumps(v)[:160]}"
    return ""


def fibonacci_text(count: int = 1000) -> str:
    a, b, out = 1, 1, []
    for _ in range(count):
        out.append(str(a))
        a, b = b, a + b
    return "\n".join(out)


def uniform_text() -> str:
    rng = random.Random(42)
    return ", ".join(str(rng.randint(1, 9999)) for _ in range(5000))


def big_text(count: int = 1_000_000) -> str:
    rng = random.Random(7)
    return "\n".join(str(int(10 ** (rng.random() * 6))) for _ in range(count))


def distinct(png: bytes) -> int:
    img = Image.open(io.BytesIO(png)).convert("RGB").point(lambda v: v >> 4)
    return len(img.getcolors(maxcolors=1 << 20) or [])


def free_port() -> int:
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def post(url: str, text: str, timeout: float = 20) -> tuple[int, str, str]:
    req = urllib.request.Request(url, data=text.encode(), method="POST", headers={"Content-Type": "text/plain"})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return r.status, r.headers.get("Content-Type", ""), r.read().decode(errors="replace")
    except urllib.error.HTTPError as exc:
        return exc.code, exc.headers.get("Content-Type", ""), exc.read().decode(errors="replace")
    except (urllib.error.URLError, http.client.HTTPException, OSError) as exc:
        fail(f"POST {url} failed ({type(exc).__name__}: {exc}) for a {len(text)}-byte body. The server must answer every request, including an empty body, and stay up.")


def start_backend(proj: Path, out: Path) -> tuple[subprocess.Popen, str]:
    """Build and start the Rust server; fail() with the reason when it cannot."""
    manifest = proj / "backend" / "Cargo.toml"
    if not manifest.is_file():
        fail("There is no backend/Cargo.toml. Create a Cargo project in backend/ that serves the page and POST /api/analyze.")
    if not (proj / "index.html").is_file():
        fail("There is no index.html in the project root; the server must serve it at GET /.")
    build = subprocess.run(
        ["cargo", "build", "--release", "--offline", "--manifest-path", str(manifest)],
        cwd=proj, capture_output=True, text=True, timeout=900,
    )
    (out / "cargo-build.txt").write_text(build.stdout + build.stderr)
    if build.returncode != 0:
        tail = "\n".join((build.stderr or build.stdout).strip().splitlines()[-25:])
        fail("`cargo build --release --offline --manifest-path backend/Cargo.toml` failed (use only the standard library, no crates):\n" + tail)
    port = free_port()
    server = subprocess.Popen(
        ["cargo", "run", "--release", "--offline", "--quiet", "--manifest-path", str(manifest)],
        cwd=proj, env={**os.environ, "PORT": str(port)}, start_new_session=True,
        stdout=open(out / "server.log", "w"), stderr=subprocess.STDOUT,
    )
    base = f"http://127.0.0.1:{port}"
    deadline = time.time() + 30
    while time.time() < deadline:
        if server.poll() is not None:
            tail = "\n".join((out / "server.log").read_text().strip().splitlines()[-15:])
            fail(f"The server exited with code {server.returncode} right after starting (PORT={port}):\n{tail}")
        try:
            with socket.create_connection(("127.0.0.1", port), timeout=0.5):
                return server, base
        except OSError:
            time.sleep(0.3)
    stop(server)
    fail(f"The server did not listen on 127.0.0.1:{port} (the PORT environment variable) within 30 s.")


def stop(server: subprocess.Popen) -> None:
    if server.poll() is None:
        try:
            os.killpg(server.pid, signal.SIGTERM)
            server.wait(timeout=5)
        except (ProcessLookupError, subprocess.TimeoutExpired):
            os.killpg(server.pid, signal.SIGKILL)


def check_api(base: str) -> None:
    status, ctype, body = post(base + "/api/analyze", EDGE)
    if status != 200 or "json" not in ctype:
        fail(f"POST /api/analyze must answer 200 application/json; got {status} {ctype!r}: {body[:120]}")
    try:
        got = json.loads(body)
    except ValueError:
        fail("POST /api/analyze did not return valid JSON: " + body[:160])
    for label, text in (("API, edge-case tokens", EDGE), ("API, Fibonacci", fibonacci_text()), ("API, uniform", uniform_text()),
                        ("API, empty body", ""), ("API, no numbers", "abc 0 NaN")):
        status, _, body = post(base + "/api/analyze", text)
        try:
            got = json.loads(body)
        except ValueError:
            fail(f"{label}: status {status}, not JSON: {body[:120]}")
        problem = compare(got, truth(text), label)
        if status != 200 or problem:
            fail(problem or f"{label}: status {status}")
    text = big_text()
    want = truth(text)
    t0 = time.time()
    status, _, body = post(base + "/api/analyze", text, timeout=60)
    secs = time.time() - t0
    try:
        got = json.loads(body)
    except ValueError:
        fail(f"API, one million numbers: status {status}, not JSON: {body[:120]}")
    problem = compare(got, want, "API, one million numbers")
    if problem:
        fail(problem)
    if secs > 8:
        fail(f"POST /api/analyze took {secs:.1f} s for one million numbers (limit 8 s). Parse the bytes without allocating a String per token and build with --release.")


def main() -> None:
    if len(sys.argv) < 3:
        fail("usage: gate.py <project-dir> <out-dir> [js|rust]")
    proj, out = Path(sys.argv[1]).resolve(), Path(sys.argv[2]).resolve()
    mode = sys.argv[3] if len(sys.argv) > 3 else "js"
    out.mkdir(parents=True, exist_ok=True)
    index = proj / "index.html"
    if not index.is_file():
        fail("There is no index.html in the project root. Create the page as a single index.html file.")
    html = index.read_text(errors="replace")
    ext = re.findall(r"""(?:src|href)\s*=\s*["']\s*(?:https?:)?//[^"']+|@import\s+url\(\s*["']?(?:https?:)?//|url\(\s*["']?https?://""", html)
    if ext:
        fail("index.html makes external requests (" + ext[0].strip()[:80] + "). Inline everything; no CDN, fonts or images by URL.")

    server, base = (None, "")
    if mode == "rust":
        server, base = start_backend(proj, out)
    try:
        if server:
            check_api(base)
        errors: list[str] = []
        api_calls: list[str] = []
        with sync_playwright() as p:
            try:
                browser = p.chromium.launch(channel="chrome", headless=True)
            except PlaywrightError as exc:
                fail("internal: could not start Google Chrome: " + str(exc).splitlines()[0])
            page = browser.new_context(viewport={"width": W, "height": H}, device_scale_factor=2).new_page()
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.on("console", lambda m: errors.append(m.text) if m.type == "error" and not m.location.get("url", "").endswith("/favicon.ico") else None)
            page.on("request", lambda r: api_calls.append(r.url) if "/api/analyze" in r.url else None)
            url = (base + "/" if server else index.as_uri()) + os.environ.get("GATE_QUERY", "")
            page.goto(url)
            page.wait_for_timeout(800)
            if errors:
                fail("The page logged JavaScript errors on load:\n" + "\n".join(errors[:5]))
            for sel in ("#data", "#analyze", "#sample-benford", "#sample-uniform", "#chart", "#n", "#chi2", "#mad", "#verdict"):
                if page.query_selector(sel) is None:
                    fail(f"Element {sel} is missing. The prompt names these ids exactly: #data #analyze #sample-benford #sample-uniform #chart #n #chi2 #mad #verdict.")
            chart = page.evaluate("() => { const r = document.querySelector('#chart').getBoundingClientRect(); return [r.width, r.height]; }")
            if chart[0] < 400 or chart[1] < 200:
                fail(f"#chart is {chart[0]:.0f}x{chart[1]:.0f} px; it must be at least 400x200 so the nine bars are readable.")

            def analyze(label: str, text: str | None, button: str = "#analyze") -> dict:
                if text is not None:
                    page.fill("#data", text)
                api_before = len(api_calls)
                page.evaluate("() => { window.__benfordStale = JSON.stringify(window.benford || null); }")
                page.click(button)
                shown = page.input_value("#data") if text is None else text
                want = truth(shown)
                got, deadline = None, time.time() + 15
                while time.time() < deadline:
                    got = page.evaluate("() => window.benford ? JSON.parse(JSON.stringify(window.benford)) : null")
                    if got and not compare(got, want, label):
                        break
                    page.wait_for_timeout(150)
                if got is None:
                    fail(f"{label}: window.benford is missing after clicking {button}. Expose the latest analysis as window.benford.")
                problem = compare(got, want, label)
                if problem:
                    fail(problem + f"\nInput started with: {shown[:80]!r}")
                if server:
                    if len(api_calls) == api_before:
                        fail(f"{label}: the page never called POST /api/analyze; the Rust server must do the counting.")
                    if got.get("source") != "rust":
                        fail(f'{label}: window.benford.source must be "rust" (got {json.dumps(got.get("source"))}).')
                for sel in (("#n",) if server else ("#n", "#verdict")) if not want["n"] else ("#n", "#chi2", "#mad", "#verdict"):
                    if not re.search(r"\d|\w", page.inner_text(sel)):
                        fail(f"{label}: {sel} is empty after the analysis.")
                level = page.get_attribute("#verdict", "data-level")
                if want["n"] and level != want["level"]:
                    fail(f'{label}: #verdict must carry data-level="{want["level"]}" but has {json.dumps(level)}.')
                return want

            analyze("Edge-case tokens", EDGE)
            analyze("Fibonacci numbers", fibonacci_text())
            analyze("Uniform numbers", uniform_text())
            analyze("No numbers", "abc 0 NaN")
            if errors:
                fail("The page logged JavaScript errors while analyzing:\n" + "\n".join(errors[:5]))

            def chart_png() -> bytes:
                return page.locator("#chart").screenshot()  # scrolls the chart into view; the page can be taller than the window

            w1 = analyze("Benford sample", None, "#sample-benford")
            if w1["n"] < 2000 or w1["level"] not in ("close", "acceptable"):
                fail(f"#sample-benford must put at least 2000 Benford-distributed numbers in #data; its text gives n={w1['n']}, level {w1['level']}.")
            page.wait_for_timeout(300)
            a = chart_png()
            page.screenshot(path=str(out / "benford.png"))
            w2 = analyze("Uniform sample", None, "#sample-uniform")
            if w2["n"] < 2000 or w2["level"] != "nonconforming":
                fail(f"#sample-uniform must put at least 2000 uniform numbers from 1..9999 in #data; its text gives n={w2['n']}, level {w2['level']}.")
            page.wait_for_timeout(300)
            b = chart_png()
            page.screenshot(path=str(out / "uniform.png"))
            if distinct(a) < 6:
                fail("#chart looks blank or flat after the Benford sample. Draw the bars, the expected curve and the axis labels.")
            if a == b:
                fail("#chart is identical for the Benford and the uniform sample; redraw it on every analysis.")
            browser.close()
        print(f"gate passed: {mode} variant, window.benford matches on 6 inputs" + (", API checked on 1M numbers" if server else ""))
    finally:
        if server:
            stop(server)


if __name__ == "__main__":
    main()
