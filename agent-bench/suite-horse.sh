#!/usr/bin/env bash
# Fireship's horse prompt, one attempt per setup, local models first and then pi's Radius gateway.
#
#   suite-horse.sh            SETUPS="name ..." overrides the list (radius-<model> for hosted ones)
#
# The prompt is horse/prompt.txt, verbatim and sent once (MAX_ROUNDS=1): no gate feedback, no retry. The gate only
# checks that the page rendered; how the horse looks is judged from the screenshots. Results land in
# ~/.cache/agent-bench/horse/<setup>/{app,out}; status.log says what ran and how it ended.
set -uo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
OUT="${HORSE_LOG:-$HOME/.cache/agent-bench/horse-suite}"; mkdir -p "$OUT"
LOG="$OUT/status.log"
log() { echo "$(date '+%m-%d %H:%M:%S') $*" | tee -a "$LOG"; }

DEFAULT_SETUPS="qwen4-oq4e inkling-oq4e mtplx radius-deepseek-v4.1-flash radius-glm-5.3-flash radius-glm-5.3 radius-mistral-large-4 radius-kimi-k3 radius-kimi-k3.1-pro"
read -r -a SETUPS <<<"${SETUPS:-$DEFAULT_SETUPS}"

for s in "${SETUPS[@]}"; do
  case $s in radius-*) [ "$(pi auth check --provider radius)" = ready ] || { log "radius not logged in; run pi auth login radius"; exit 1; } ;; esac
  log "=== $s"
  TASK=horse MAX_ROUNDS=1 bash "$HERE/weather/contest.sh" "$s" > "$OUT/$s.log" 2>&1; rc=$?
  log "$s: contest exit $rc; $(cat "$HOME/.cache/agent-bench/horse/$s/out/result.json" 2>/dev/null)"
done
log "all setups finished"
