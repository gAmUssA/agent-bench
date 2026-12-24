#!/usr/bin/env bash
# Run the real suite entry points with isolated engine, agent and contest processes.
set -euo pipefail

main() (
  local tmp
  tmp=$(mktemp -d)
  trap 'rm -rf "$tmp"' EXIT
  mkdir -p "$tmp"/{tools,weather,bin}
  cp agent-bench/suite*.sh "$tmp/"
  cp agent-bench/tools/omlx.sh "$tmp/tools/"
  cd "$tmp"
  export HOME="$tmp" PATH="$tmp/bin:$PATH" SKIP_WAIT=1 BENCH_ROOT="$tmp/data"
  export SETUPS="qwen4-oq4e|omlx|example|qwen4-oq4e" TASKS=weather
  for cmd in pkill pgrep osascript rec ollama open sleep; do ln -s /usr/bin/false "bin/$cmd"; done
  ln -sf /usr/bin/true bin/open
  cat >bin/curl <<'SH'
#!/bin/bash
case "$*" in
  *openapi.json*) printf '{"info":{"version":"%s"}}' "${VERSION:-0.8.7}" ;;
  *) echo 200 ;;
esac
SH
  chmod +x bin/curl
  cat > agent-bench.sh <<'SH'
#!/bin/bash
echo run >>"$HOME/calls"
mkdir -p "$AGENT_BENCH_OUT"
for task in ${4//,/ }; do
  printf 'pi\t%s\tomlx/example\t8\t8\t4\t6\tno\t12\t3\t1\t0\t0\t%s\n' "$task" "${END:-done}"
done >"$AGENT_BENCH_OUT/results.tsv"
echo report > "$AGENT_BENCH_REPORT"
exit "${RC:-0}"
SH
  cat >weather/contest.sh <<'SH'
#!/bin/bash
mkdir -p "$WEATHER_ROOT/$1/out"
printf '{"name":"%s","provider":"omlx","model":"example","status":"%s","seconds":4,"rounds":1}\n' "$1" "${RESULT:-passed}" > "$WEATHER_ROOT/$1/out/result.json"
SH
  local marker="$BENCH_ROOT/suite-hard/done/qwen4-oq4e-rep1-hard"
  mkdir -p "$(dirname "$marker")" "$HOME/.cache/agent-bench/suite"
  echo "all repetitions finished" >"$HOME/.cache/agent-bench/suite/status.log"
  touch "$marker"
  if RC=5 bash suite-hard.sh 1; then echo 'accepted failed process' >&2; exit 1; fi
  [[ ! -e $marker ]]
  if END=TIMEOUT bash suite-hard.sh 1; then echo 'accepted timed out agent' >&2; exit 1; fi
  [[ ! -e $marker ]]
  bash suite-hard.sh 1
  [[ -s $marker ]]
  bash suite-hard.sh 1
  [[ $(wc -l <calls) -eq 3 ]]
  rm "$BENCH_ROOT/suite-hard/ab/qwen4-oq4e-rep1/results.tsv"
  bash suite-hard.sh 1
  [[ $(wc -l <calls) -eq 4 ]]
  VERSION=0.8.8 bash suite-hard.sh 1
  [[ $(wc -l <calls) -eq 5 ]]
  if RESULT=server-down bash suite.sh 1; then echo 'accepted failed contest' >&2; exit 1; fi
  [[ ! -e $BENCH_ROOT/suite/done/qwen4-oq4e-rep1-weather ]]
  bash suite.sh 1
  [[ -s $BENCH_ROOT/suite/done/qwen4-oq4e-rep1-weather ]]
  TASKS=settings bash suite.sh 1
  [[ -s $BENCH_ROOT/suite/done/qwen4-oq4e-rep1-settings ]]
  [[ -s $BENCH_ROOT/settings/qwen4-oq4e-s1/out/result.json ]]
  cat >bin/uv <<'SH'
#!/bin/bash
[[ "$*" == *"--omlx --cache-off"* && "$*" != *"$OMLX_API_KEY"* ]] || exit 1
echo "SUMMARY min 111 median 118 max 121"
SH
  chmod +x bin/uv
  printf 'exit 0\n' >tools/sys-snapshot.sh
  OMLX_CACHE=off OMLX_API_KEY=fixture bash suite-micro.sh
  grep -q $'qwen4-oq4e\t118\t111\t121' "$BENCH_ROOT/suite-micro-off/decode.tsv"
  [[ ! -e $BENCH_ROOT/suite-micro/decode.tsv ]]
  if OMLX_CACHE=bad bash suite-micro.sh; then exit 1; fi
  echo 'PASS: resume only complete results matching the engine version'
)
main "$@"
