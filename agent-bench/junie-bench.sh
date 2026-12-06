#!/usr/bin/env bash
# Junie CLI on its shipped local model and engine (Junie Local), repeated: python ledger, weather and flappy contests.
#
#   junie-bench.sh [reps]            default 3; run it inside a Rex terminal (the harness drives Junie in Rex blocks)
#
# Per repetition: agent bench ledger (agent-bench.sh -h junie), then the weather and flappy contests (setup junie-blend).
# Output: $JB (default ~/.cache/agent-bench/junie): status.log, ab/<rep>, and contest dirs <task>/junie-blend-rep<N>.
# A failed step is logged and the run continues; no new step starts after DEADLINE_SECS (default 8 h).
set -uo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"; ROOT="$HOME/.cache/agent-bench"
JB="${JB:-$ROOT/junie}"; REPS="${1:-3}"; DEADLINE_SECS="${DEADLINE_SECS:-28800}"; START=$(date +%s)
MODEL=local-qwen3.8-3.6-27b-blend-4bit; SCTL="$HOME/.local/share/junie-local/current/serverctl.sh"
[ -n "${REX_BLOCK:-}" ] || { echo "run junie-bench.sh inside a Rex terminal (REX_BLOCK is unset)" >&2; exit 1; }
mkdir -p "$JB/ab"; LOG="$JB/status.log"
log() { echo "$(date '+%m-%d %H:%M:%S') $*" | tee -a "$LOG"; }
late() { [ $(( $(date +%s) - START )) -gt "$DEADLINE_SECS" ]; }

for rep in $(seq 1 "$REPS"); do
  late && { log "deadline reached before rep$rep; stopping"; exit 0; }
  log "=== junie-blend rep$rep"
  # contest.sh stops every other engine; do the same before the agent bench
  pkill -f omlx-server; ollama ps 2>/dev/null | awk 'NR>1{print $1}' | while read -r m; do ollama stop "$m" >/dev/null 2>&1; done
  "$SCTL" start >/dev/null 2>&1; "$SCTL" wait >/dev/null 2>&1 || log "engine did not report ready"
  log "rep$rep: agent bench start"
  AGENT_BENCH_OUT="$JB/ab/rep$rep" AGENT_BENCH_REPORT="$JB/ab/rep$rep.md" \
    bash "$HERE/agent-bench.sh" -h junie -t ledger -p junie-local "$MODEL" > "$JB/ab/rep$rep.log" 2>&1; log "rep$rep: agent bench exit $?"
  for task in weather flappy; do
    late && { log "deadline reached before $task rep$rep; stopping"; exit 0; }
    log "rep$rep: $task contest start"
    TASK=$task bash "$HERE/weather/contest.sh" junie-blend > "$JB/$task-rep$rep.log" 2>&1; log "rep$rep: $task contest exit $?"
    [ -d "$ROOT/$task/junie-blend" ] && mv "$ROOT/$task/junie-blend" "$ROOT/$task/junie-blend-rep$rep"
  done
done
"$SCTL" stop >/dev/null 2>&1
log "all repetitions finished"
