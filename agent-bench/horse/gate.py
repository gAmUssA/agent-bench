"""Horse render check. Exits 0 when the page renders and 1 with the reason otherwise; quality is judged by eye.

    uv run --no-project --with playwright --with pillow python gate.py <project-dir> <out-dir>

The prompt names no file, so this finds the entry page itself: a built dist/ or build/ page first (a Vite source index.html cannot resolve bare imports), then index.html, or the
only .html file in the project. It serves the project over local HTTP (module imports do not load from file://),
opens it in installed Google Chrome with WebGL, and writes ready.png, t3.png, drag.png and zoom.png to <out-dir>.
"Passed" means: a page was found, a canvas drew something that is not a flat colour, and page errors did not stop it.
Whether the thing looks like a horse, and whether dragging rotated it, is for a person to look at in the screenshots.
It also writes gate.json with the console errors, network requests that left localhost, and whether the frames changed.
"""
import functools
import http.server
import io
import json
import sys
import threading
from pathlib import Path

from PIL import Image
from playwright.sync_api import sync_playwright

W, H = 1280, 800


def fail(msg: str) -> None:
    print(msg)
    sys.exit(1)


def entry(proj: Path) -> Path | None:
    for rel in ("dist/index.html", "build/index.html", "index.html", "public/index.html"):
        if (proj / rel).is_file():
            return proj / rel
    pages = [p for p in proj.rglob("*.html") if "node_modules" not in p.parts]
    return pages[0] if len(pages) == 1 else None


def distinct(png: bytes) -> int:
    img = Image.open(io.BytesIO(png)).convert("RGB").resize((160, 100))
    return len(img.quantize(colors=64).getcolors() or [])


def diff(a: bytes, b: bytes) -> float:
    x = Image.open(io.BytesIO(a)).convert("L").resize((160, 100))
    y = Image.open(io.BytesIO(b)).convert("L").resize((160, 100))
    px = sum(abs(p - q) for p, q in zip(x.tobytes(), y.tobytes()))
    return px / (160 * 100 * 255)


def main() -> None:
    if len(sys.argv) != 3:
        fail("usage: gate.py <project-dir> <out-dir>")
    proj, out = Path(sys.argv[1]).resolve(), Path(sys.argv[2]).resolve()
    out.mkdir(parents=True, exist_ok=True)
    page_file = entry(proj)
    if page_file is None:
        fail("no index.html (or single .html file) in the project")
    root = page_file.parent

    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *args, **kwargs):
            pass

    handler = functools.partial(Quiet, directory=str(root))
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{srv.server_address[1]}/{page_file.name}"

    errors: list[str] = []
    external: list[str] = []
    with sync_playwright() as p:
        browser = p.chromium.launch(channel="chrome", args=["--use-angle=metal", "--ignore-gpu-blocklist", "--enable-unsafe-swiftshader"])
        page = browser.new_page(viewport={"width": W, "height": H})
        page.on("console", lambda m: errors.append(m.text) if m.type == "error" and "favicon" not in (m.location.get("url") or "") else None)
        page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
        page.on("request", lambda r: external.append(r.url) if not r.url.startswith(("http://127.0.0.1", "data:", "blob:")) else None)
        page.goto(url, wait_until="load", timeout=60000)
        page.wait_for_timeout(4000)
        s0 = page.screenshot(path=str(out / "ready.png"))
        page.wait_for_timeout(3000)
        s1 = page.screenshot(path=str(out / "t3.png"))
        page.mouse.move(W / 2, H / 2)
        page.mouse.down()
        page.mouse.move(W / 2 + 320, H / 2 + 20, steps=25)
        page.mouse.up()
        page.wait_for_timeout(800)
        s2 = page.screenshot(path=str(out / "drag.png"))
        page.mouse.move(W / 2, H / 2)
        page.mouse.wheel(0, -600)
        page.wait_for_timeout(800)
        s3 = page.screenshot(path=str(out / "zoom.png"))
        canvases = page.evaluate("() => document.querySelectorAll('canvas').length")
        browser.close()
    srv.shutdown()

    report = {
        "entry": str(page_file.relative_to(proj)),
        "canvases": canvases,
        "colours": distinct(s0),
        "idle_change": round(diff(s0, s1), 4),
        "drag_change": round(diff(s1, s2), 4),
        "zoom_change": round(diff(s2, s3), 4),
        "console_errors": errors[:20],
        "external_requests": sorted(set(external))[:20],
    }
    (out / "gate.json").write_text(json.dumps(report, indent=1))
    if canvases == 0:
        fail("the page has no canvas, so nothing was drawn with WebGL: " + json.dumps(report))
    if report["colours"] < 6:
        fail("the page rendered a flat image (" + str(report["colours"]) + " colours): " + json.dumps(report))
    print("gate passed " + json.dumps(report))


if __name__ == "__main__":
    main()
