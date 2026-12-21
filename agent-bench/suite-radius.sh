#!/usr/bin/env bash
# Whole suite for models served by pi's Radius gateway (log in first: pi auth login radius), round-robin by repetition:
# Four agent tasks, four app builds, then a separate single-attempt Three.js horse check.
#
#   suite-radius.sh [reps]      default 3; MODELS="name ..." overrides the list (radius-flint is recursive/flint)
#
# Use a fresh BENCH_ROOT for each comparison. SUITE overrides the agent and status directory only.
# Models run one at a time, so build and gate timings stay comparable. A failed step is logged and the run continues.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="${BENCH_ROOT:-$HOME/.cache/agent-bench}"
SUITE="${SUITE:-$ROOT/suite-radius}"
REPS="${1:-3}"; DEADLINE_SECS="${DEADLINE_SECS:-72000}"; START=$(date +%s)
TASKS="${TASKS:-weather flappy benford benford-rust horse}"
mkdir -p "$SUITE/ab" "$SUITE/done"; LOG="$SUITE/status.log"
log() { echo "$(date '+%m-%d %H:%M:%S') $*" | tee -a "$LOG"; }
late() { [ $(( $(date +%s) - START )) -gt "$DEADLINE_SECS" ]; }

DEFAULT_MODELS="flint deepseek-v4.1-flash glm-5.3-flash glm-5.3 mistral-large-4 kimi-k3.1-pro"
read -r -a MODELS <<<"${MODELS:-$DEFAULT_MODELS}"

[ "$(pi auth check --provider radius)" = ready ] || { log "radius not logged in; run pi auth login radius"; exit 1; }
available=$(pi --list-models radius) || exit 1
for name in "${MODELS[@]}"; do
  model=$name; if [[ $name == flint ]]; then model=recursive/flint; fi
  # pi can silently select kimi-k3.1-pro for a request when kimi-k3 is unavailable.
  awk -v id="$model" '$1=="radius" && $2==id {found=1} END {exit !found}' <<<"$available" ||
    { log "no exact Radius model $model; check pi --list-models radius"; exit 1; }
done

failed=0
for rep in $(seq 1 "$REPS"); do
  for name in "${MODELS[@]}"; do
    setup="radius-$name"; model=$name; [ "$name" = flint ] && model=recursive/flint
    late && { log "deadline reached before $name rep$rep; stopping"; exit 1; }
    log "=== $name rep$rep (radius/$model)"
    [ -e "$SUITE/done/$name-rep$rep-agent" ] || {
      log "$name rep$rep: ledger+shop+planner+monorepo start"
      rc=0
      AGENT_BENCH_OUT="$SUITE/ab/$name-rep$rep" AGENT_BENCH_REPORT="$SUITE/ab/$name-rep$rep.md" \
        bash "$HERE/agent-bench.sh" -h pi -t ledger,shop,planner,monorepo -p radius "$model" > "$SUITE/ab/$name-rep$rep.log" 2>&1 || rc=$?
      log "$name rep$rep: agent tasks exit $rc"
      if [[ $rc == 0 && -s "$SUITE/ab/$name-rep$rep.md" ]] && awk -F '\t' -v expected="radius/$model" '
        BEGIN {split("ledger shop planner monorepo", tasks, " ")}
        NF!=14 || $2!=tasks[NR] || $3!=expected || $5!~/^[1-9][0-9]*$/ || $7!~/^[1-9][0-9]*$/ ||
          ($14!="done" && $14!="TIMEOUT"){bad=1}
        END {exit (bad || NR!=4)}
      ' "$SUITE/ab/$name-rep$rep/results.tsv"; then
        touch "$SUITE/done/$name-rep$rep-agent"
      else
        log "$name rep$rep: incomplete agent tasks"; failed=1
      fi
    }
    for task in $TASKS; do
      [ -e "$SUITE/done/$name-rep$rep-$task" ] && continue
      late && { log "deadline reached before $name $task rep$rep; stopping"; exit 1; }
      dir="$ROOT/$task"
      dest="$dir/$setup-s$rep"
      mkdir -p "$dir" || exit 1
      work=$(mktemp -d "$dir/.attempt.XXXXXX") || exit 1
      rounds=${MAX_ROUNDS:-12}
      if [[ $task == horse ]]; then rounds=1; fi
      log "$name rep$rep: $task contest start"
      rc=0
      WEATHER_ROOT="$work" TASK=$task MAX_ROUNDS=$rounds bash "$HERE/weather/contest.sh" "$setup" > "$SUITE/$task-$name-rep$rep.log" 2>&1 || rc=$?
      log "$name rep$rep: $task contest exit $rc"
      if [[ $rc != 0 || ! -s "$work/$setup/out/result.json" ]] || ! jq -e --arg model "$model" --arg task "$task" '
        .provider=="radius" and .model==$model and (.seconds|type=="number") and
        (.rounds|type=="number") and .rounds>=1 and ($task!="horse" or .rounds==1) and
        (.status=="passed" or .status=="rounds" or .status=="timeout")
      ' "$work/$setup/out/result.json" >/dev/null; then
        log "$name rep$rep: incomplete $task, inspect $work"; failed=1; continue
      fi
      if [[ -e $dest ]]; then mv "$dest" "$work/previous" || exit 1; fi
      mv "$work/$setup" "$dest" || exit 1
      touch "$SUITE/done/$name-rep$rep-$task" || exit 1
    done
  done
done
if [[ $failed != 0 ]]; then log "suite incomplete"; exit 1; fi
log "all repetitions finished"
