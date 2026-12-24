#!/usr/bin/env bash
set -euo pipefail

main() (
  local root tmp
  root=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
  tmp=$(mktemp -d)
  trap 'rm -rf -- "$tmp"' EXIT
  mkdir "$tmp/bin" "$tmp/home"
  export HOME="$tmp/home" TMPDIR="$tmp" PYTHONDONTWRITEBYTECODE=1
  unset AGENT_BENCH_APPEND
  export AGENT_BENCH_OUT="$tmp/out" AGENT_BENCH_REPORT="$tmp/report.md" AGENT_BENCH_WARMUP=0
  export PATH="$tmp/bin:$PATH"
  for tool in curl ollama opencode claude rec splash; do
    printf '#!/bin/sh\nexit 0\n' > "$tmp/bin/$tool"
  done
  printf '#!/bin/sh\nshift\nexec "$@"\n' > "$tmp/bin/timeout"
  cat > "$tmp/bin/pi" <<'PI'
#!/bin/bash
set -euo pipefail
if [[ $1 == --version ]]; then echo fixture; exit 0; fi
[[ ! -e tests/test_hidden.py && ! -e tests/original.py ]]
if [[ -f Consumer.java ]]; then
  echo 'invalid edit' >> tests/Replay.java
  if [[ ${BREAK_BUILD:-} == yes ]]; then echo 'broken' > Consumer.java; fi
fi
if [[ -f dispatch.py && ${EDIT_GATEWAY:-} == yes ]]; then
  echo 'broken' > gateway.py
fi
echo '{"type":"turn_start"}'
PI
  chmod +x "$tmp/bin/"*
  bash "$root/agent-bench/agent-bench.sh" -p splash -h pi -t agentic-hard stub
  cut -f2,4-8,10,14 "$tmp/out/results.tsv" > "$tmp/actual"
  diff -u - "$tmp/actual" <<'EXPECTED'
incident	4	4	0	6	no	1	done
booking	2	5	1	9	no	1	done
kafka	1	4	1	9	YES	1	done
EXPECTED
  EDIT_GATEWAY=yes BREAK_BUILD=yes bash "$root/agent-bench/agent-bench.sh" -p splash -t incident,kafka stub
  cut -f2,4-8 "$tmp/out/results.tsv" > "$tmp/actual"
  diff -u - "$tmp/actual" <<'EXPECTED'
incident	4	4	0	6	YES
kafka	0	4	0	9	YES
EXPECTED

  printf '#!/bin/sh\necho "javac 11.0.1"\n' > "$tmp/bin/javac"
  chmod +x "$tmp/bin/javac"
  if bash "$root/agent-bench/agent-bench.sh" -p splash -t kafka stub > "$tmp/old" 2>&1; then
    echo "unexpected success with Java 11" >&2
    exit 1
  fi
  grep -F 'JDK 17+' "$tmp/old"
  printf '#!/bin/sh\nexit 1\n' > "$tmp/bin/javac"
  if bash "$root/agent-bench/agent-bench.sh" -p splash -t agentic-hard stub > "$tmp/missing" 2>&1; then
    echo "unexpected success without a compiler" >&2
    exit 1
  fi
  grep -F 'javac unavailable' "$tmp/missing"
)

if [[ ${BASH_SOURCE[0]} == "$0" ]]; then main; fi
