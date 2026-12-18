"""Copy each horse app into demos/horse/<slug>/ so the site can serve it.

    uv run --no-project --with playwright python horse-publish.py <horse-root> <demos-dir>

For each setup it loads the app the way the gate does, records every file the page requests from the local server,
and copies exactly those files (no node_modules, no sources the page never loads). The one edit it makes: a Vite
build's absolute /assets/ paths in index.html become ./assets/, because the site serves the app from a subfolder.
"""
import functools
import http.server
import re
import shutil
import sys
import threading
from pathlib import Path
from urllib.parse import urlparse

from playwright.sync_api import sync_playwright

SETUPS = {
    "kimi-k3.1-pro": "radius-kimi-k3.1-pro", "kimi-k3": "radius-kimi-k3", "inkling-oq4e": "inkling-oq4e",
    "mistral-large-4": "radius-mistral-large-4", "glm-5.3": "radius-glm-5.3", "inkling-mtplx": "mtplx",
    "qwen4-oq4e": "qwen4-oq4e", "glm-5.3-flash": "radius-glm-5.3-flash", "deepseek-v4.1-flash": "radius-deepseek-v4.1-flash",
}


def entry(app: Path) -> Path:
    for rel in ("dist/index.html", "build/index.html", "index.html"):
        if (app / rel).is_file():
            return app / rel
    raise SystemExit(f"{app}: no entry page")


def main() -> None:
    root, demos = Path(sys.argv[1]), Path(sys.argv[2]) / "horse"
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a, **k):
            pass
    with sync_playwright() as p:
        browser = p.chromium.launch(channel="chrome", args=["--use-angle=metal", "--ignore-gpu-blocklist"])
        for slug, name in SETUPS.items():
            page_file = entry(root / name / "app")
            base = page_file.parent
            srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(base)))
            threading.Thread(target=srv.serve_forever, daemon=True).start()
            got: set[str] = set()
            page = browser.new_page(viewport={"width": 1280, "height": 800})
            page.on("request", lambda r: got.add(urlparse(r.url).path) if r.url.startswith("http://127.0.0.1") else None)
            page.goto(f"http://127.0.0.1:{srv.server_address[1]}/{page_file.name}", wait_until="load")
            page.wait_for_timeout(4000)
            page.mouse.move(640, 400); page.mouse.down(); page.mouse.move(900, 420, steps=20); page.mouse.up()
            page.mouse.wheel(0, -400); page.wait_for_timeout(1500)
            page.close(); srv.shutdown()
            dest = demos / slug
            shutil.rmtree(dest, ignore_errors=True)
            n = 0
            for path in sorted(got):
                rel = path.lstrip("/") or page_file.name
                src = base / rel
                if not src.is_file() or "favicon.ico" in rel:
                    continue
                (dest / rel).parent.mkdir(parents=True, exist_ok=True)
                shutil.copy2(src, dest / rel); n += 1
            idx = dest / page_file.name
            if not idx.exists():
                shutil.copy2(page_file, idx)
            html = idx.read_text()
            fixed = re.sub(r'((?:src|href)=")/assets/', r'\1./assets/', html)
            if fixed != html:
                idx.write_text(fixed)
            size = sum(f.stat().st_size for f in dest.rglob("*") if f.is_file())
            print(f"{slug}: {n} files, {size / 1e6:.1f} MB")
        browser.close()


if __name__ == "__main__":
    main()
