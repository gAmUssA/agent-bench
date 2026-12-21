#!/usr/bin/env bash
# agent-bench/tools/decode-bench.py against a stub streaming server and a closed port.
# The stub streams only a `reasoning` field (as rec does). Accept: three timed runs and a SUMMARY line, with the stub's 7 tokens. Reject: a closed port
# exits 1 and names the URL. Throughput is never asserted (it depends on the clock).
set -euo pipefail

fail() { printf 'FAIL: %s\n' "$*" >&2; exit 1; }

main() (
  local repo sandbox port out err code
  repo=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd -P)
  sandbox=$(mktemp -d "${TMPDIR:-/tmp}/decode-bench-test.XXXXXX")
  # shellcheck disable=SC2329 # Called by the exit trap.
  cleanup() {
    if [[ -n ${server_pid:-} ]] && kill -0 "$server_pid" 2>/dev/null; then
      kill "$server_pid"
      wait "$server_pid" 2>/dev/null || [[ $? == 143 ]]
    fi
    rm -rf "$sandbox"
    return 0
  }
  trap cleanup EXIT

  export HOME="$sandbox"
  mkdir "$HOME/.omlx"
  echo '{"models":{"omlx":{"mtp_enabled":true}}}' >"$HOME/.omlx/model_settings.json"
  cat >"$sandbox/stub.py" <<'PY'
import http.server, json, socketserver
class H(http.server.BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def do_GET(self):
        self.send_response(200)
        self.end_headers()
        self.wfile.write(b'{"info":{"version":"0.8.7"}}')
    def do_POST(self):
        body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        if body["model"] == "omlx" and (self.headers.get("X-oMLX-Cache") != "off" or self.headers.get("Authorization") != "Bearer fixture"):
            self.send_error(401)
            return
        self.send_response(200); self.send_header("Content-Type", "text/event-stream"); self.end_headers()
        for piece in ("a", "b"):
            self.wfile.write(("data: " + json.dumps({"choices": [{"delta": {"reasoning": piece}}]}) + "\n\n").encode())
        self.wfile.write(("data: " + json.dumps({"choices": [], "usage": {"completion_tokens": 7, "prompt_tokens_details":{"cached_tokens":51 if body["model"]=="cached" else 0}, "completion_tokens_details":{"reasoning_tokens":3}, "time_to_first_token":0.2, "prompt_tokens_per_second":123.5, "model_load_duration":2.1}}) + "\n\n").encode())
        self.wfile.write(b"data: [DONE]\n\n")
# HTTPServer resolves the host name during bind, which can block on runner DNS.
srv = socketserver.TCPServer(("127.0.0.1", 0), H)
print(srv.server_address[1], flush=True)
srv.serve_forever()
PY
  python3 "$sandbox/stub.py" >"$sandbox/port" &
  server_pid=$!
  for _ in $(seq 1 50); do [ -s "$sandbox/port" ] && break; sleep 0.1; done
  port=$(<"$sandbox/port")
  [ -n "$port" ] || fail "the stub server did not start"

  out=$(python3 "$repo/agent-bench/tools/decode-bench.py" --base-url "http://127.0.0.1:$port/v1" --model stub --runs 3)
  [ "$(grep -c '^run ' <<<"$out")" -eq 3 ] || fail "expected 3 timed runs, got: $out"
  grep -q 'tokens 7$' <<<"$out" || fail "the stub's token count is missing: $out"
  grep -q '^SUMMARY min ' <<<"$out" || fail "no SUMMARY line: $out"
  echo "PASS: a stub server gives 3 runs and a summary"

  out=$(OMLX_API_KEY=fixture python3 "$repo/agent-bench/tools/decode-bench.py" --base-url "http://127.0.0.1:$port/v1" --model omlx --omlx --cache-off --runs 3)
  [[ $out == *"oMLX 0.8.7 model=omlx saved MTP=true"* ]]
  [[ $out == *"ttft_s=0.2"* && $out == *"prefill_tps=123.5"* && $out == *"cached_tokens=0"* ]]
  [[ $out == *"reasoning_tokens=3"* && $out == *"load_s=2.1"* && $out != *fixture* ]]
  if err=$(OMLX_API_KEY=wrong python3 "$repo/agent-bench/tools/decode-bench.py" --base-url "http://127.0.0.1:$port/v1" --model omlx --omlx --cache-off 2>&1); then exit 1; fi
  [[ $err == *401* && $err != *wrong* ]]
  if err=$(python3 "$repo/agent-bench/tools/decode-bench.py" --base-url "http://127.0.0.1:$port/v1" --model cached --omlx --cache-off 2>&1); then exit 1; fi
  [[ $err == *"expected zero cached tokens"* ]]
  if err=$(python3 "$repo/agent-bench/tools/decode-bench.py" --base-url "https://example.invalid/v1" --model x --omlx 2>&1); then exit 1; fi
  [[ $err == *loopback* ]]
  echo "PASS: cache bypass, timing, auth and redaction"
  kill "$server_pid"; wait "$server_pid" 2>/dev/null || [[ $? == 143 ]]; server_pid=""
  code=0
  err=$(python3 "$repo/agent-bench/tools/decode-bench.py" --base-url "http://127.0.0.1:$port/v1" --model stub --runs 1 2>&1 >/dev/null) || code=$?
  [ "$code" -eq 1 ] || fail "a closed port should exit 1, got $code"
  grep -q "http://127.0.0.1:$port/v1" <<<"$err" || fail "the error does not name the URL: $err"
  echo "PASS: a closed port exits 1 naming the URL"
)

main "$@"
