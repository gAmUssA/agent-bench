#!/usr/bin/env bash
# Whole suite for models served by pi's Radius gateway (log in first: pi auth login radius), round-robin by repetition:
# ledger, shop, planner and monorepo through agent-bench.sh, then the weather, flappy, benford and benford-rust contests.
#
#   suite-radius.sh [reps]      default 3; MODELS="name ..." overrides the list (radius-flint is recursive/flint)
#
# Results land under $SUITE (default ~/.cache/agent-bench/suite-radius); status.log says what ran and how it ended.
# Models run one at a time, so build and gate timings stay comparable. A failed step is logged and the run continues.
set -uo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
SUITE="${SUITE:-$HOME/.cache/agent-bench/suite-radius}"; ROOT="$HOME/.cache/agent-bench"
REPS="${1:-3}"; DEADLINE_SECS="${DEADLINE_SECS:-72000}"; START=$(date +%s)
TASKS="${TASKS:-weather flappy benford benford-rust}"
mkdir -p "$SUITE/ab" "$SUITE/done"; LOG="$SUITE/status.log"
log() { echo "$(date '+%m-%d %H:%M:%S') $*" | tee -a "$LOG"; }
late() { [ $(( $(date +%s) - START )) -gt "$DEADLINE_SECS" ]; }

DEFAULT_MODELS="flint deepseek-v4.1-flash glm-5.3-flash glm-5.3 mistral-large-4 kimi-k3 kimi-k3.1-pro"
read -r -a MODELS <<<"${MODELS:-$DEFAULT_MODELS}"

[ "$(pi auth check --provider radius)" = ready ] || { log "radius not logged in; run pi auth login radius"; exit 1; }

for rep in $(seq 1 "$REPS"); do
  for name in "${MODELS[@]}"; do
    setup="radius-$name"; model=$name; [ "$name" = flint ] && model=recursive/flint
    late && { log "deadline reached before $name rep$rep; stopping"; exit 0; }
    log "=== $name rep$rep (radius/$model)"
    [ -e "$SUITE/done/$name-rep$rep-agent" ] || {
      log "$name rep$rep: ledger+shop+planner+monorepo start"
      AGENT_BENCH_OUT="$SUITE/ab/$name-rep$rep" AGENT_BENCH_REPORT="$SUITE/ab/$name-rep$rep.md" \
        bash "$HERE/agent-bench.sh" -h pi -t ledger,shop,planner,monorepo -p radius "$model" > "$SUITE/ab/$name-rep$rep.log" 2>&1; rc=$?
      log "$name rep$rep: agent tasks exit $rc"; touch "$SUITE/done/$name-rep$rep-agent"; }
    for task in $TASKS; do
      [ -e "$SUITE/done/$name-rep$rep-$task" ] && continue
      late && { log "deadline reached before $name $task rep$rep; stopping"; exit 0; }
      [ -d "$ROOT/$task/$setup" ] && mv "$ROOT/$task/$setup" "$ROOT/$task/$setup-prior-$(date +%s)"
      log "$name rep$rep: $task contest start"
      TASK=$task bash "$HERE/weather/contest.sh" "$setup" > "$SUITE/$task-$name-rep$rep.log" 2>&1; rc=$?
      log "$name rep$rep: $task contest exit $rc"; touch "$SUITE/done/$name-rep$rep-$task"
      [ -d "$ROOT/$task/$setup" ] && mv "$ROOT/$task/$setup" "$ROOT/$task/$setup-s$rep"
    done
  done
done
log "all repetitions finished"
