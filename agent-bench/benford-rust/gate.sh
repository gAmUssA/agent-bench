#!/usr/bin/env bash
# The Benford's law visualizer completion gate (Rust backend variant); same checks as ../benford/gate.sh plus the backend.
# Exit 0 when gate.py passes, 1 with the reason on stdout otherwise.
#
#   gate.sh <project-dir> <out-dir>      writes screenshots and cargo-build.txt / server.log to <out-dir>
#
# Needs: uv, cargo and Google Chrome. Cargo runs --offline, so the backend can use only the standard library.
set -euo pipefail
here=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)
[ $# -eq 2 ] || { echo "usage: gate.sh <project-dir> <out-dir>" >&2; exit 1; }
exec uv run --no-project --with playwright --with pillow python "$here/../benford/gate.py" "$1" "$2" rust
