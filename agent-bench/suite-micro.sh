#!/usr/bin/env bash
# Decode speed of each setup on one fixed prompt (tools/decode-bench.py), with swap and memory beside it. Runs after suite-hard.sh so it never shares the GPU.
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
SUITE="${SUITE:-$HOME/.cache/agent-bench/suite-micro}"; ROOT="$HOME/.cache/agent-bench"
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

log "waiting for suite-hard.sh to finish"
until grep -qE 'all repetitions finished|deadline reached' "$ROOT/suite-hard/status.log" 2>/dev/null; do sleep 120; done
printf 'time\tsetup\tmedian_tok_s\tmin\tmax\tswap_used_mb\tfree_pct\n' >"$SUITE/decode.tsv"
for row in "${ROWS[@]}"; do
  IFS='|' read -r name prov model setup <<<"$row"
  use_engine "$setup" || { log "$name: skipped, engine not ready"; continue; }
  case $prov in
    omlx)   url=http://127.0.0.1:8000/v1; key=omlx ;;
    mtplx)  url=http://127.0.0.1:8001/v1; key=none ;;
    splash) url=http://127.0.0.1:8100/v1; key=none ;;
    rec)    url=http://127.0.0.1:11500/v1; key=$(rec auth token) ;;
  esac
  log "$name: decode bench"
  out=$(python3 "$HERE/tools/decode-bench.py" --base-url "$url" --model "$model" --api-key "$key" --runs 5 2>&1); rc=$?
  echo "$out" >"$SUITE/decode-$name.log"
  sum=$(sed -n 's/^SUMMARY min \([0-9.]*\) median \([0-9.]*\) max \([0-9.]*\).*/\2\t\1\t\3/p' <<<"$out")
  bash "$HERE/tools/sys-snapshot.sh" "$SUITE/telemetry.tsv" decode micro "$name" "$prov"
  swap=$(sysctl -n vm.swapusage | awk '{gsub("M","",$6); print $6}'); free=$(memory_pressure | awk -F': ' '/free percentage/{gsub("%","",$2); print $2}')
  [ "$rc" -eq 0 ] && [ -n "$sum" ] && printf '%s\t%s\t%s\t%s\t%s\n' "$(date '+%F %T')" "$name" "$sum" "$swap" "$free" >>"$SUITE/decode.tsv" || log "$name: decode bench failed (rc $rc); see decode-$name.log"
done
stop_all
log "all repetitions finished"
