#!/usr/bin/env bash
# Harder agent-bench tasks (shop, planner) on the same setups as suite.sh; run it after suite.sh, which leaves ledger saturated at 8/8 + 5/5.
# agent bench ledger (pi), then the weather, flappy, benford and benford-rust contests. Ollama is not used:
# engines are Splash (supports only Qwen3.x and Flint, so it serves Flint 1.1), oMLX, MTPLX (Inkling baseline) and rec (Flint 1.1, needs rec >= 0.1.3).
#
#   suite.sh [reps]            default 3; SETUPS="name|provider|model|contest-setup ..." overrides the list
#
# Starts only after the Junie run (junie-bench.sh) has finished, so the two never share the GPU: it waits for
# "all repetitions finished" in ~/.cache/agent-bench/junie/status.log unless SKIP_WAIT=1.
# Results land under $SUITE (default ~/.cache/agent-bench/suite); status.log says what ran and how it ended.
# A step that fails is logged and the run continues. No new step starts after DEADLINE_SECS (default 20 h).
set -uo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
SUITE="${SUITE:-$HOME/.cache/agent-bench/suite-hard}"; ROOT="$HOME/.cache/agent-bench"
REPS="${1:-3}"; DEADLINE_SECS="${DEADLINE_SECS:-72000}"; START=$(date +%s)
TASKS=""
mkdir -p "$SUITE/ab" "$SUITE/done"; LOG="$SUITE/status.log"
log() { echo "$(date '+%m-%d %H:%M:%S') $*" | tee -a "$LOG"; }
late() { [ $(( $(date +%s) - START )) -gt "$DEADLINE_SECS" ]; }

# name | provider | model | contest setup
DEFAULT_SETUPS=(
  "qwen4-oq4e|omlx|Qwen4-35B-A3B-oQ4e-mtp|qwen4-oq4e"
  "inkling-oq4e|omlx|Inkling-2-Mini-oQ4e-mtp|inkling-oq4e"
  "mtplx-inkling|mtplx|mtplx-inkling-2-mini-bare-speed|mtplx"
  "flint11-rec|rec|flint|flint11-rec"
  "flint11-splash|splash|flint11-splash|flint11-splash"
)
if [ -n "${SETUPS:-}" ]; then read -r -a ROWS <<<"$SETUPS"; else ROWS=("${DEFAULT_SETUPS[@]}"); fi

stop_all() {  # one engine at a time: nothing else may hold GPU memory
  pkill -f "splash serve"; pkill -f "mtplx serve"; osascript -e 'quit app "oMLX"' >/dev/null 2>&1; pkill -f omlx-server; rec stop >/dev/null 2>&1
  ollama ps 2>/dev/null | awk 'NR>1{print $1}' | while read -r m; do ollama stop "$m" >/dev/null 2>&1; done
  local i; for i in $(seq 1 30); do pgrep -f "splash serve|libexec/engine/splash|mtplx serve|omlx-server|MacOS/oMLX" >/dev/null || break; sleep 2; done
  pkill -9 -f "splash serve|libexec/engine/splash|mtplx serve|omlx-server|MacOS/oMLX"; sleep 10; return 0   # an engine unloads GPU memory slowly; never start the next while one lingers
}
# use_engine <contest-setup>: stop everything, start that setup's server, wait until it answers (0) or give up (1)
use_engine() {
  local start health v
  case $1 in
    flint11-splash) start="nohup splash serve --model unsloth/flint-v1.1-GGUF:UD-Q4_K_XL --served-model-name flint11-splash --port 8100 --max-context 262144"
                    health="curl -sf http://127.0.0.1:8100/v1/models" ;;
    qwen4-oq4e|inkling-oq4e) start="open -a oMLX"
                    health="curl -sf http://127.0.0.1:8000/v1/models -H 'Authorization: Bearer omlx'" ;;
    mtplx)          start="nohup mtplx serve --model Youssofal/Inkling-2-Mini-MTPLX-Bare-Speed --model-search-dir /Volumes/StudioStack/models/huggingface/hub --port 8001"
                    health="curl -sf http://127.0.0.1:8001/v1/models" ;;
    flint11-rec)    v=$(rec --version 2>/dev/null | awk '{print $NF}')
                    [ "$(printf '%s\n0.1.3\n' "$v" | sort -V | head -1)" = 0.1.3 ] || { log "rec $v cannot run Flint 1.1; run rec update"; return 1; }
                    start="zsh -c 'source ~/projects/dotfiles/zsh_custom/flint.zsh; flint-serve'"
                    health="rec status | jq -e .ready" ;;
    *) log "unknown setup $1"; return 1 ;;
  esac
  stop_all
  bash -c "$start" >"$SUITE/engine-$1.log" 2>&1 &
  for _ in $(seq 1 240); do bash -c "$health" >/dev/null 2>&1 && return 0; sleep 5; done
  log "$1: server not ready after 20 min; see $SUITE/engine-$1.log"; return 1
}
archive_contest() {  # keep a finished contest dir as <setup>-repN, so the next run starts clean
  local task=$1 setup=$2 rep=$3
  [ -d "$ROOT/$task/$setup" ] && mv "$ROOT/$task/$setup" "$ROOT/$task/$setup-s$rep"
}

if false; then
  log "waiting for the Junie run to finish"
  until grep -qE 'all repetitions finished|deadline reached' "$ROOT/junie/status.log" 2>/dev/null; do sleep 120; done
fi

log "waiting for suite.sh to finish"
until grep -qE 'all repetitions finished|deadline reached' "$ROOT/suite/status.log" 2>/dev/null; do sleep 120; done
DEADLINE_SECS=${DEADLINE_SECS:-14400}; START=$(date +%s)
for rep in $(seq 1 "$REPS"); do
  for row in "${ROWS[@]}"; do
    IFS='|' read -r name prov model setup <<<"$row"
    late && { log "deadline reached before $name rep$rep; stopping"; exit 0; }
    log "=== $name rep$rep ($prov/$model)"
    use_engine "$setup" || { log "$name rep$rep: skipped, engine not ready"; continue; }
    [ -e "$SUITE/done/$name-rep$rep-hard" ] || {
    log "$name rep$rep: shop+planner+monorepo start"
    AGENT_BENCH_OUT="$SUITE/ab/$name-rep$rep" AGENT_BENCH_REPORT="$SUITE/ab/$name-rep$rep.md" \
      bash "$HERE/agent-bench.sh" -h pi -t shop,planner,monorepo -p "$prov" "$model" > "$SUITE/ab/$name-rep$rep.log" 2>&1; rc=$?; log "$name rep$rep: shop+planner+monorepo exit $rc"
    touch "$SUITE/done/$name-rep$rep-hard"; }
    for task in $TASKS; do
      [ -e "$SUITE/done/$name-rep$rep-$task" ] && continue
      late && { log "deadline reached before $name $task rep$rep; stopping"; exit 0; }
      [ -d "$ROOT/$task/$setup" ] && mv "$ROOT/$task/$setup" "$ROOT/$task/$setup-prior-$(date +%s)"
      log "$name rep$rep: $task contest start"
      TASK=$task bash "$HERE/weather/contest.sh" "$setup" > "$SUITE/$task-$name-rep$rep.log" 2>&1; rc=$?; log "$name rep$rep: $task contest exit $rc"
      touch "$SUITE/done/$name-rep$rep-$task"
      archive_contest "$task" "$setup" "$rep"
    done
  done
done
log "all repetitions finished"
