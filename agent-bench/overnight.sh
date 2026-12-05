#!/usr/bin/env bash
# Repeats the same tests for four local setups, round-robin by repetition so that stopping early still leaves a
# balanced sample: Inkling 2 Mini and Qwen4-35B-A3B, each on Ollama and on oMLX.
#
#   overnight.sh [reps]            default 3
#
# Per setup and repetition, one engine at a time:
#   1. Java/Kotlin/Swift code bench     (Ollama setups only; ollama-code-bench-one.sh generates through Ollama's API)
#   2. agent bench: ledger, shop, planner  (pi harness)
#   3. weather contest, then flappy contest
# Everything lands under $OVN (default ~/.cache/agent-bench/overnight); status.log says what ran and how it ended.
# A step that fails is logged and the run continues. No new step starts after DEADLINE_SECS (default 10 h).
set -uo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"; REPO="$(dirname "$HERE")"
OVN="${OVN:-$HOME/.cache/agent-bench/overnight}"; ROOT="$HOME/.cache/agent-bench"
REPS="${1:-3}"; DEADLINE_SECS="${DEADLINE_SECS:-36000}"; START=$(date +%s)
mkdir -p "$OVN"/{ab,cb}; LOG="$OVN/status.log"
log() { echo "$(date '+%m-%d %H:%M:%S') $*" | tee -a "$LOG"; }
late() { [ $(( $(date +%s) - START )) -gt "$DEADLINE_SECS" ]; }

# name | provider | model | contest setup | has Ollama tag for the code bench
SETUPS=(
  "qwen4-ollama|ollama|qwen4:35b-a3b-nvfp4-ctx64k|qwen4-ollama|yes"
  "inkling-ollama|ollama|inkling-2-mini-ctx64k|inkling-ollama|yes"
  "qwen4-oq4e|omlx|Qwen4-35B-A3B-oQ4e-mtp|qwen4-oq4e|no"
  "inkling-oq4e|omlx|Inkling-2-Mini-oQ4e-mtp|inkling-oq4e|no"
)

unload_ollama() { ollama ps 2>/dev/null | awk 'NR>1{print $1}' | while read -r m; do ollama stop "$m" >/dev/null 2>&1; done; return 0; }
use_engine() {  # make $1 the only engine holding a model, and wait until it answers
  case $1 in
    ollama) pkill -f omlx-server; unload_ollama
            for _ in $(seq 1 30); do curl -sf -m3 localhost:11434/api/version >/dev/null && return 0; sleep 5; done ;;
    omlx)   unload_ollama; pgrep -f omlx-server >/dev/null || open -a oMLX
            for _ in $(seq 1 60); do curl -sf -m3 localhost:8000/v1/models -H 'Authorization: Bearer omlx' >/dev/null && return 0; sleep 5; done ;;
  esac
  return 1
}
archive_contest() {  # keep a finished contest dir as <setup>-repN, so the next run starts clean
  local task=$1 setup=$2 rep=$3
  [ -d "$ROOT/$task/$setup" ] && mv "$ROOT/$task/$setup" "$ROOT/$task/$setup-rep$rep"
}

# The two Qwen4 contest runs made earlier today are repetition 1 for their setups.
for s in qwen4-ollama qwen4-oq4e; do for t in weather flappy; do
  [ -d "$ROOT/$t/$s" ] && [ ! -d "$ROOT/$t/$s-rep1" ] && mv "$ROOT/$t/$s" "$ROOT/$t/$s-rep1"
done; done

for rep in $(seq 1 "$REPS"); do
  for row in "${SETUPS[@]}"; do
    IFS='|' read -r name prov model setup code <<<"$row"
    late && { log "deadline reached before $name rep$rep; stopping"; exit 0; }
    log "=== $name rep$rep ($prov/$model)"

    if [ "$code" = yes ]; then
      use_engine "$prov" || log "$name: engine not ready for the code bench"
      log "$name rep$rep: code bench start"
      bash "$REPO/ollama-code-bench-one.sh" "$model" > "$OVN/cb/$name-rep$rep.log" 2>&1; log "$name rep$rep: code bench exit $?"
    fi

    use_engine "$prov" || log "$name: engine not ready for the agent bench"
    log "$name rep$rep: agent bench start"
    AGENT_BENCH_OUT="$OVN/ab/$name-rep$rep" AGENT_BENCH_REPORT="$OVN/ab/$name-rep$rep.md" \
      bash "$HERE/agent-bench.sh" -h pi -t ledger,shop,planner -p "$prov" "$model" > "$OVN/ab/$name-rep$rep.log" 2>&1; log "$name rep$rep: agent bench exit $?"

    # earlier Qwen4 contest runs count as repetition 1
    if [ "$rep" -eq 1 ] && [[ $name == qwen4-* ]]; then continue; fi
    for task in weather flappy; do
      late && { log "deadline reached before $name $task rep$rep; stopping"; exit 0; }
      log "$name rep$rep: $task contest start"
      TASK=$task bash "$HERE/weather/contest.sh" "$setup" > "$OVN/$task-$name-rep$rep.log" 2>&1; log "$name rep$rep: $task contest exit $?"
      archive_contest "$task" "$setup" "$rep"
    done
  done
done
log "all repetitions finished"
