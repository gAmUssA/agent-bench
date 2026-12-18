#!/usr/bin/env bash
# The horse render check. Exit 0 when the page renders, 1 with the reason on stdout otherwise.
#
#   gate.sh <project-dir> <out-dir>      writes ready.png, t3.png, drag.png, zoom.png and gate.json to <out-dir>
#
# Needs: uv and Google Chrome. Playwright is fetched by uv; it drives the installed Chrome, no browser download.
set -euo pipefail
here=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)
[ $# -eq 2 ] || { echo "usage: gate.sh <project-dir> <out-dir>" >&2; exit 1; }
exec uv run --no-project --with playwright --with pillow python "$here/gate.py" "$1" "$2"
