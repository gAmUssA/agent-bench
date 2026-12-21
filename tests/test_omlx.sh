#!/usr/bin/env bash
set -euo pipefail

main() (
  local tmp pid port msg
  tmp=$(mktemp -d)
  trap 'if [[ -n ${pid:-} ]]; then kill "$pid"; fi; rm -rf "$tmp"' EXIT
  mkdir "$tmp/bin"
  for cli in pi opencode ollama rec splash claude; do ln -s /usr/bin/true "$tmp/bin/$cli"; done
  export PATH="$tmp/bin:$PATH"
  export HOME="$tmp" OMLX_API_KEY=fixture
  mkdir "$HOME/.omlx"
  printf '%s\n' '{"models":{"a-mtp":{"trust_remote_code":true},"b":{"mtp_enabled":true},"c":{"dflash_enabled":true,"dflash_draft_quant_weight_bits":4}}}' > "$HOME/.omlx/model_settings.json"
  python3 - "$tmp/port" <<'PY' &
from http.server import BaseHTTPRequestHandler
from socketserver import TCPServer
from pathlib import Path
import sys
class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path == "/openapi.json":
            data = b'{"info":{"version":"0.8.7"}}'
        elif self.path == "/v1/models" and self.headers.get("Authorization") == "Bearer fixture":
            data = b'{"data":[{"id":"a-mtp"}]}'
        else:
            self.send_error(401)
            return
        self.send_response(200)
        self.end_headers()
        self.wfile.write(data)
# Avoid the reverse lookup performed by HTTPServer on the CI runner.
server = TCPServer(("127.0.0.1", 0), Handler)
Path(sys.argv[1]).write_text(str(server.server_address[1]))
server.serve_forever()
PY
  pid=$!
  for _ in {1..100}; do [[ -s "$tmp/port" ]] && break; sleep .05; done
  port=$(cat "$tmp/port")
  export OMLX_PORT="$port" AGENT_BENCH_OUT="$tmp/out" AGENT_BENCH_REPORT="$tmp/report" AGENT_BENCH_WARMUP=0
  if msg=$(OMLX_API_KEY=wrong bash agent-bench/agent-bench.sh -p omlx -h nosuch a-mtp 2>&1); then exit 1; fi
  [[ $msg == *401* && $msg == *OMLX_API_KEY* && $msg != *wrong* ]] || { echo 'missing or unsafe authentication diagnostic'; exit 1; }
  bash agent-bench/agent-bench.sh -p omlx -h nosuch a-mtp
  local helper=agent-bench/tools/omlx.sh
  [[ $(bash "$helper" version) == 0.8.7 ]]
  [[ $(bash "$helper" settings a-mtp) == 'MTP=default DFlash=default' ]]
  [[ $(bash "$helper" settings b) == 'MTP=true DFlash=default' ]]
  [[ $(bash "$helper" settings c) == *'DFlash=true draft_bits=4'* ]]
  [[ $(bash "$helper" settings absent) == unknown ]]
  kill "$pid"; wait "$pid" 2>/dev/null || [[ $? == 143 ]]; pid=''
  if msg=$(bash "$helper" probe 2>&1); then exit 1; fi
  [[ $msg == *unreachable* && $msg != *fixture* ]]
  echo 'PASS: oMLX preflight, credentials, version and saved settings'
)
main "$@"
