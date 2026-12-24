#!/usr/bin/env bash
# suite.sh [reps] runs ledger and contests. The hard and micro wrappers share engine setup.
# SKIP_WAIT=1 runs a stage independently. See tools/suite-runs.md for resume rules.
set -uo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT=$(bash "$HERE/tools/omlx.sh" root) || exit 1
stage=suite
group=ledger
agent_tasks=ledger
TASKS="${TASKS-weather flappy benford benford-rust}"
wait_for="$HOME/.cache/agent-bench/junie/status.log"
case ${1:-} in
  --hard) shift; stage=suite-hard; group=hard; agent_tasks=shop,planner,monorepo; TASKS=""; wait_for="$ROOT/suite/status.log" ;;
  --micro) shift; stage=suite-micro; wait_for="$ROOT/suite-hard/status.log" ;;
esac
if [[ $stage == suite-micro* ]]; then
  case ${OMLX_CACHE:-default} in
    off) stage=suite-micro-off ;;
    default) ;;
    *) echo "OMLX_CACHE must be default or off" >&2; exit 1 ;;
  esac
fi
SUITE="${SUITE:-$ROOT/$stage}"
REPS="${1:-3}"; DEADLINE_SECS="${DEADLINE_SECS:-72000}"
[[ $REPS =~ ^[1-9][0-9]*$ ]] || { echo "expected a positive repetition count" >&2; exit 1; }
mkdir -p "$SUITE/ab" "$SUITE/done" || exit 1
LOG="$SUITE/status.log"
log() { echo "$(date '+%m-%d %H:%M:%S') $*" | tee -a "$LOG"; }
late() { [ $(( $(date +%s) - START )) -gt "$DEADLINE_SECS" ]; }

# name | provider | model | contest setup
DEFAULT_SETUPS=(
  "qwen4-oq4e|omlx|Qwen4-35B-A3B-oQ4e-mtp|qwen4-oq4e"
  "inkling-oq4e|omlx|Inkling-2-Mini-oQ4e-mtp|inkling-oq4e"
  "mtplx-inkling|mtplx|mtplx-inkling-2-mini-bare-speed|mtplx"
  "flint11-rec|rec|flint|flint11-rec"
)
if [ -n "${SETUPS:-}" ]; then read -r -a ROWS <<<"$SETUPS"; else ROWS=("${DEFAULT_SETUPS[@]}"); fi

stop_all() {  # one engine at a time: nothing else may hold GPU memory
  pkill -f "splash serve"; pkill -f "mtplx serve"; pkill -f "mtplx\.server"; osascript -e 'quit app "oMLX"' >/dev/null 2>&1; pkill -f omlx-server; rec stop >/dev/null 2>&1
  ollama ps 2>/dev/null | awk 'NR>1{print $1}' | while read -r m; do ollama stop "$m" >/dev/null 2>&1; done
  for _ in $(seq 1 30); do pgrep -f "splash serve|libexec/engine/splash|mtplx serve|mtplx\.server|omlx-server|MacOS/oMLX" >/dev/null || break; sleep 2; done
  pkill -9 -f "splash serve|libexec/engine/splash|mtplx serve|mtplx\.server|omlx-server|MacOS/oMLX"; sleep 10; return 0   # an engine unloads GPU memory slowly; never start the next while one lingers
}
# use_engine <contest-setup>: stop everything, start that setup's server, wait until it answers (0) or give up (1)
use_engine() {
  local start health v
  case $1 in
    flint11-splash) start="nohup splash serve --model unsloth/flint-v1.1-GGUF:UD-Q4_K_XL --served-model-name flint11-splash --port 8100 --max-context 262144"
                    health="curl -sf http://127.0.0.1:8100/v1/models" ;;
    qwen4-oq4e|inkling-oq4e) start="open -a oMLX"
                    health=omlx ;;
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
  if [[ $health == omlx ]]; then
    bash "$HERE/tools/omlx.sh" probe 240 || return 1
    version=$(bash "$HERE/tools/omlx.sh" version) || { log "Cannot identify oMLX server version"; return 1; }
    if [[ -z ${BENCH_ROOT:-} && $ROOT != */omlx-"$version" ]]; then
      log "Live oMLX $version differs from $ROOT. Set BENCH_ROOT to a separate directory for this server."
      return 1
    fi
    saved=$(bash "$HERE/tools/omlx.sh" settings "$model") || return 1
    log "$name: oMLX $version saved $saved"
    return 0
  fi
  for _ in $(seq 1 240); do
    if bash -c "$health" >/dev/null 2>&1; then
      version=$("$prov" --version) || { log "cannot read $prov version"; return 1; }
      return 0
    fi
    sleep 5
  done
  log "$1: server not ready after 20 min; see $SUITE/engine-$1.log"; return 1
}

valid_agent() {
  [[ -s $1.md && -s $1/results.tsv ]] || return 1
  awk -F '\t' -v tasks="$agent_tasks" -v model="$prov/$model" '
    BEGIN { n=split(tasks, names, ",") }
    NF != 14 || $1 != "pi" || $2 != names[NR] || $3 != model || $14 != "done" ||
      $4 !~ /^[0-9]+$/ || $5 !~ /^[1-9][0-9]*$/ || $6 !~ /^[0-9]+$/ ||
      $7 !~ /^[1-9][0-9]*$/ || $10 !~ /^[1-9][0-9]*$/ { bad=1 }
    END { exit (bad || NR != n) }
  ' "$1/results.tsv"
}

run_agent_tasks() {
  local base="$SUITE/ab/$name-rep$rep" marker="$SUITE/done/$name-rep$rep-$group" rc
  if [[ -f $marker && $(<"$marker") == "$identity" ]] && valid_agent "$base"; then return 0; fi
  rm -f "$marker" || return 1
  local work
  work=$(mktemp -d "$SUITE/ab/.attempt.XXXXXX") || return 1
  if [[ -e $base ]]; then mv "$base" "$work/previous" || return 1; fi
  if [[ -e $base.md ]]; then mv "$base.md" "$work/previous.md" || return 1; fi
  AGENT_BENCH_OUT="$work/result" AGENT_BENCH_REPORT="$work/result.md" AGENT_BENCH_APPEND=0 \
    bash "$HERE/agent-bench.sh" -h pi -t "$agent_tasks" -p "$prov" "$model" >"$base.log" 2>&1
  rc=$?
  if [[ $rc != 0 ]] || ! valid_agent "$work/result"; then
    log "$name rep$rep: incomplete $group (exit $rc), see $base.log and $work"
    return 1
  fi
  mv "$work/result" "$base" && mv "$work/result.md" "$base.md" &&
    printf '%s\n' "$identity" >"$marker"
}

valid_contest() {
  [[ -s $1/out/result.json ]] && jq -e --arg name "$setup" --arg model "$model" --arg provider "$prov" '
    .name == $name and .model == $model and .provider == $provider and
    (.seconds | type == "number") and (.rounds | type == "number") and
    (.status == "passed" or .status == "timeout" or .status == "rounds")
  ' "$1/out/result.json" >/dev/null
}

run_contest() {
  local task=$1 dir="$ROOT/$1" marker="$SUITE/done/$name-rep$rep-$1" archive="$ROOT/$1/$setup-s$rep"
  if [[ -f $marker && $(<"$marker") == "$identity" ]] && valid_contest "$archive"; then return 0; fi
  rm -f "$marker" || return 1
  mkdir -p "$dir" || return 1
  local work
  work=$(mktemp -d "$dir/.attempt.XXXXXX") || return 1
  if [[ -e $archive ]]; then mv "$archive" "$work/previous" || return 1; fi
  WEATHER_ROOT="$work" TASK=$task bash "$HERE/weather/contest.sh" "$setup" >"$SUITE/$task-$name-rep$rep.log" 2>&1 || return 1
  valid_contest "$work/$setup" || return 1
  if [[ -f $work/telemetry.tsv ]]; then cat "$work/telemetry.tsv" >>"$dir/telemetry.tsv" || return 1; fi
  mv "$work/$setup" "$archive" && printf '%s\n' "$identity" >"$marker"
}

run_decode() {
  local url key="" output="$SUITE/decode-$name.log" sum swap free
  local -a flags
  flags=(--runs 5)
  case $prov in
    omlx) url="http://127.0.0.1:${OMLX_PORT:-8000}/v1"; flags+=(--omlx)
          if [[ ${OMLX_CACHE:-default} == off ]]; then flags+=(--cache-off); fi ;;
    mtplx) url=http://127.0.0.1:8001/v1; key=none ;;
    splash) url=http://127.0.0.1:8100/v1; key=none ;;
    rec) url=http://127.0.0.1:11500/v1; key=$(rec auth token) || return 1 ;;
    *) log "unsupported decoder $prov"; return 1 ;;
  esac
  echo "$identity" >"$output" || return 1
  DECODE_API_KEY="$key" uv run --no-project --no-python-downloads python "$HERE/tools/decode-bench.py" \
    --base-url "$url" --model "$model" "${flags[@]}" >>"$output" 2>&1 || return 1
  sum=$(awk '/^SUMMARY min / {printf "%s\t%s\t%s", $5, $3, $7}' "$output") || return 1
  [[ -n $sum ]] || return 1
  bash "$HERE/tools/sys-snapshot.sh" "$SUITE/telemetry.tsv" decode micro "$name" "$prov" "$model" || return 1
  swap=$(sysctl -n vm.swapusage | awk '{gsub("M","",$6); print $6}') || return 1
  free=$(memory_pressure | awk -F': ' '/free percentage/{gsub("%","",$2); print $2}') || return 1
  printf '%s\t%s\t%s\t%s\t%s\n' "$(date '+%F %T')" "$name" "$sum" "$swap" "$free" >>"$SUITE/decode.tsv"
}

if [[ -z ${SKIP_WAIT:-} ]]; then
  log "waiting for $wait_for"
  until [[ -f $wait_for ]] && grep -qE 'all repetitions finished|deadline reached' <<<"$(tail -1 "$wait_for")"; do sleep 120; done
fi
if [[ $stage == suite-micro* ]]; then
  REPS=1
  : >"$SUITE/telemetry.tsv" || exit 1
  printf 'time\tsetup\tmedian_tok_s\tmin\tmax\tswap_used_mb\tfree_pct\n' >"$SUITE/decode.tsv" || exit 1
fi
START=$(date +%s)
failed=0
for rep in $(seq 1 "$REPS"); do
  for row in "${ROWS[@]}"; do
    IFS='|' read -r name prov model setup <<<"$row"
    late && { log "deadline reached before $name rep$rep"; exit 1; }
    log "=== $name rep$rep ($prov/$model)"
    if [[ ! $name =~ ^[a-zA-Z0-9._-]+$ || -z $model || -z $prov ]]; then
      log "invalid setup row, expected name|provider|model|contest-setup"
      exit 1
    fi
    version=unknown saved=unknown
    use_engine "$setup" || { log "$name: engine not ready"; failed=1; continue; }
    identity=$(jq -cn --arg row "$row" --arg version "$version" --arg saved "$saved" \
      '{schema_version:1,setup:$row,version:$version,saved:$saved}') || exit 1
    if [[ $stage == suite-micro* ]]; then
      run_decode || { log "$name: decode failed, see decode-$name.log"; failed=1; }
      continue
    fi
    run_agent_tasks || failed=1
    for task in $TASKS; do
      case $task in weather|flappy|benford|benford-rust|horse|settings) ;; *) log "unknown contest $task"; exit 1 ;; esac
      late && { log "deadline reached before $name $task rep$rep"; exit 1; }
      run_contest "$task" || { log "$name rep$rep: $task incomplete"; failed=1; }
    done
  done
done
if [[ $stage == suite-micro* ]]; then stop_all; fi
if [[ $failed == 1 ]]; then log "suite incomplete"; exit 1; fi
log "all repetitions finished"
