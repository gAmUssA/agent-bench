#!/usr/bin/env bash
set -euo pipefail

main() (
  local tmp root
  tmp=$(mktemp -d)
  trap 'rm -rf "$tmp"' EXIT
  export HOME="$tmp" BENCH_ROOT="$tmp/rerun" PATH="$tmp/bin:$PATH"
  root="$tmp/agent-bench"
  mkdir -p "$root/weather" "$tmp/bin"
  cp agent-bench/suite-radius.sh "$root/"
  cat >"$tmp/bin/pi" <<'PI'
#!/usr/bin/env bash
set -euo pipefail
case $1 in
  auth) echo ready ;;
  --list-models) printf 'radius glm-5.3-flash\nradius kimi-k3.1-pro\n' ;;
  *) exit 1 ;;
esac
PI
  chmod +x "$tmp/bin/pi"
  cat >"$root/agent-bench.sh" <<'AGENT'
#!/usr/bin/env bash
set -euo pipefail
mkdir -p "$AGENT_BENCH_OUT"
if [[ ${AGENT_FAILURE:-0} == 1 ]]; then exit 1; fi
echo 'test report' >"$AGENT_BENCH_REPORT"
for task in ledger shop planner monorepo; do
  printf 'pi\t%s\tradius/glm-5.3-flash\t8\t8\t4\t6\tno\t30\t9\t8\t0\t0\tdone\n' "$task"
done > "$AGENT_BENCH_OUT/results.tsv"
AGENT
  cat >"$root/weather/contest.sh" <<'CONTEST'
#!/usr/bin/env bash
set -euo pipefail
echo "$TASK ${MAX_ROUNDS:-12}" >>"$BENCH_ROOT/seen"
dir="$WEATHER_ROOT/$1"
mkdir -p "$dir/out" "$dir/session"
[[ $TASK != horse || ${NO_RESULT:-0} == 0 ]] || exit 2
printf '{"name":"%s","model":"glm-5.3-flash","provider":"radius","status":"passed","seconds":41,"rounds":1}\n' "$1" >"$dir/out/result.json"
if [[ $TASK == horse && ${SCORED_MISS:-0} == 1 ]]; then
  sed 's/"passed"/"rounds"/' "$dir/out/result.json" >"$dir/out/miss"
  mv "$dir/out/miss" "$dir/out/result.json"
fi
echo '{"message":{"role":"assistant","usage":{"output":901,"cost":{"total":1.25}}}}' >"$dir/session/test.jsonl"
CONTEST
  export MODELS=glm-5.3-flash MAX_ROUNDS=8
  bash "$root/suite-radius.sh" 1
  grep -qx 'horse 1' "$BENCH_ROOT/seen"
  grep -qx 'weather 8' "$BENCH_ROOT/seen"
  python3 agent-bench/tools/radius-report.py >"$tmp/page"
  grep -Fq '## Three.js horse' "$tmp/page"
  grep -Fq '| GLM-5.3 Flash | 0.15 / 0.50 | 5.00 |' "$tmp/page"
  if grep -q 'Mistral Large 4 on ledger' "$tmp/page"; then exit 1; fi
  python3 agent-bench/tools/radius-report.py --json "$tmp/report.json"
  jq -e '.models[] | select(.key=="glm-5.3-flash") |
    .horse.passed and .horse.tokens==901 and .horse.seconds==41 and (.contests | length)==4' "$tmp/report.json"
  bash "$root/suite-radius.sh" 1
  [[ $(wc -l <"$BENCH_ROOT/seen") -eq 5 ]]
  if MODELS=kimi-k3 bash "$root/suite-radius.sh" 1; then exit 1; fi
  if BENCH_ROOT="$tmp/missing" NO_RESULT=1 TASKS=horse bash "$root/suite-radius.sh" 1; then exit 1; fi
  [[ ! -e "$tmp/missing/suite-radius/done/glm-5.3-flash-rep1-horse" ]]
  BENCH_ROOT="$tmp/missing" python3 agent-bench/tools/radius-report.py >"$tmp/incomplete"
  grep -Fq '| GLM-5.3 Flash | 0.15 / 0.50 | - |' "$tmp/incomplete"
  if grep -q '## Three.js horse' "$tmp/incomplete"; then exit 1; fi
  if BENCH_ROOT="$tmp/bad-agent" AGENT_FAILURE=1 TASKS=horse bash "$root/suite-radius.sh" 1; then exit 1; fi
  [[ ! -e "$tmp/bad-agent/suite-radius/done/glm-5.3-flash-rep1-agent" ]]
  BENCH_ROOT="$tmp/missing" SCORED_MISS=1 TASKS=horse bash "$root/suite-radius.sh" 1
  [[ -e "$tmp/missing/suite-radius/done/glm-5.3-flash-rep1-horse" ]]
  BENCH_ROOT="$tmp/missing" python3 agent-bench/tools/radius-report.py --json "$tmp/miss.json"
  jq -e '.models[] | select(.key=="glm-5.3-flash") | .horse.passed == false' "$tmp/miss.json"
  cap=$(mktemp -d)
  mkdir -p "$cap/flappy/radius-glm-5.3-flash-s1/out" "$cap/weather/radius-glm-5.3-flash-s1/out"
  printf '%s\n' '{"name":"flappy","provider":"radius","model":"glm-5.3-flash","status":"passed","rounds":2,"seconds":2800}' > "$cap/flappy/radius-glm-5.3-flash-s1/out/result.json"
  printf '%s\n' '{"name":"weather","provider":"radius","model":"glm-5.3-flash","status":"passed","rounds":1,"seconds":2710}' > "$cap/weather/radius-glm-5.3-flash-s1/out/result.json"
  BENCH_ROOT="$cap" python3 agent-bench/tools/radius-report.py --json "$cap/out.json"
  jq -e '.models[] | select(.key=="glm-5.3-flash") | .contests.flappy.capped == false and .contests.weather.capped == true' "$cap/out.json" >/dev/null
  echo 'PASS: Radius horse is isolated, uses one round and stays outside four-app totals'
)

main "$@"
