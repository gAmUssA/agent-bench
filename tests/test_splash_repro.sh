#!/usr/bin/env bash
# agent-bench/repro/splash/run.sh --check against a stub /v1/models.
# splash, pi and opencode are PATH stubs; no model is run.
set -euo pipefail

fail() { printf 'FAIL: %s\n' "$*" >&2; exit 1; }

main() (
  local repo sandbox port server=""
  repo=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd -P)
  sandbox=$(mktemp -d "${TMPDIR:-/tmp}/splash-repro-test.XXXXXX")
  # A `return` in the trap command itself returns from this subshell and clears `exit 1`.
  cleanup() {
    if [[ -n "${server:-}" ]]; then kill "$server" 2>/dev/null || true; fi
    rm -rf -- "$sandbox"
  }
  trap cleanup EXIT

  mkdir -p "$sandbox/bin" "$sandbox/www/v1"
  local tool
  for tool in splash pi opencode; do
    printf '#!/bin/sh\nexit 0\n' >"$sandbox/bin/$tool"
    chmod +x "$sandbox/bin/$tool"
  done
  port=$(python3 -c 'import socket; s=socket.socket(); s.bind(("127.0.0.1", 0)); print(s.getsockname()[1]); s.close()')

  # Run the check; print its stderr, succeed iff it accepts.
  check() {
    # shellcheck disable=SC2069 # keep stderr (the message under test), drop stdout
    PATH="$sandbox/bin:$PATH" SPLASH_PORT=$port SPLASH_MODEL=mlx-community/Qwen3.8-27B-4bit \
      "$repo/agent-bench/repro/splash/run.sh" --check 2>&1 >/dev/null
  }

  local err
  if err=$(check); then fail "accepted with no server on :$port"; fi
  [[ "$err" == *"splash serve --model mlx-community/Qwen3.8-27B-4bit --port $port"* ]] \
    || fail "no-server message names no start command: $err"
  printf 'PASS: no server is refused, with the command that starts one\n'

  printf '{"data":[{"id":"unsloth/Qwen3.8-27B-GGUF:UD-Q4_K_M"}]}' >"$sandbox/www/v1/models"
  # TCPServer skips the reverse lookup http.server performs on the CI runner.
  python3 - "$sandbox/port" "$sandbox/www/v1/models" <<'PY' &
from http.server import BaseHTTPRequestHandler
from pathlib import Path
from socketserver import TCPServer
import sys
body = Path(sys.argv[2])
class Handler(BaseHTTPRequestHandler):
    def log_message(self, fmt, *args):
        return
    def do_GET(self):
        if self.path.split("?", 1)[0] != "/v1/models":
            self.send_error(404)
            return
        data = body.read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)
TCPServer.allow_reuse_address = True
server = TCPServer(("127.0.0.1", 0), Handler)
Path(sys.argv[1]).write_text(str(server.server_address[1]))
server.serve_forever()
PY
  server=$!
  local _
  for _ in $(seq 50); do [[ -s "$sandbox/port" ]] && break; sleep 0.05; done
  port=$(<"$sandbox/port")
  [[ "$port" =~ ^[0-9]+$ ]] || fail "models server published no port"
  for _ in $(seq 50); do curl -sf --max-time 1 --noproxy '*' "http://127.0.0.1:$port/v1/models" >/dev/null && break; sleep 0.1; done
  if err=$(check); then fail "accepted a server serving another model"; fi
  [[ "$err" == *"unsloth/Qwen3.8-27B-GGUF:UD-Q4_K_M"* ]] || fail "wrong-model message names no served model: $err"
  printf 'PASS: a server serving another model is refused, naming what it serves\n'

  printf '{"data":[{"id":"mlx-community/Qwen3.8-27B-4bit"}]}' >"$sandbox/www/v1/models"
  check || fail "refused a server serving the model"
  printf 'PASS: a server serving the model is accepted\n'
)

if [[ "${BASH_SOURCE[0]}" == "$0" ]]; then
  main "$@"
fi
