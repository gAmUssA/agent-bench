#!/usr/bin/env bash
# Runs the weather contest for each named setup, one after another, with every other model server stopped.
#
#   [TASK=weather|flappy|benford|benford-rust|horse|settings] contest.sh <setup>...        setups: flint, mtplx, inferd, qwen4-3bit, qwen4-4bit and qwen4-oq4e (oMLX), qwen4-ollama, flint11-rec, flint11-splash, inkling-ollama, inkling-oq4e, sonnet (Claude Code), ember and deepseek (Fireworks API, in pi), radius-<model> (pi's Radius gateway; radius-flint is recursive/flint); the API ones need no local server; TASK picks the task directory (default weather)
#
# For each setup: stop all servers, start its server, run run.sh in its own Rex session (weather-<setup>),
# render the session's screen to a PNG every INTERVAL seconds (default 60), and stop the server when run.sh finishes.
# Output: $WEATHER_ROOT/<setup>/{app,out,frames}; frames/t-NNNN.png and .txt come from `rex capture` of that
# session only. Exit 0 when every setup ran (pass or fail is in out/result.json), 1 on a setup or usage error.
set -uo pipefail

here=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)
task=${TASK:-weather}
task_dir=$(cd -- "$here/../$task" && pwd -P) || { echo "unknown TASK '$task'; use weather, flappy, benford, benford-rust, horse or settings" >&2; exit 1; }
export INFERD_HOME=${INFERD_HOME:-$HOME/.cache/agent-bench/inferd/inferd-0.5.5}
export WEATHER_ROOT=${WEATHER_ROOT:-$HOME/.cache/agent-bench/$task}
interval=${INTERVAL:-60}
[ $# -ge 1 ] || { echo "usage: contest.sh <setup>..." >&2; exit 1; }

stop_all() {
  ~/.local/share/junie-local/current/serverctl.sh stop >/dev/null 2>&1
  pkill -f omlx-server; pkill -f llama-server; pkill -f "mtplx serve"; pkill -f "splash serve"; "$INFERD_HOME/run.sh" stop >/dev/null 2>&1; rec stop >/dev/null 2>&1
  ollama ps 2>/dev/null | awk 'NR>1{print $1}' | while read -r m; do ollama stop "$m"; done
  for _ in $(seq 1 30); do pgrep -f "omlx-server|llama-server|mtplx serve|rec serve|splash serve" >/dev/null || break; sleep 2; done
  sleep 10
}

setup_vars() { # sets prov model start health
  case $1 in
    flint)
      prov=rec model=flint
      start="zsh -c 'source ~/projects/dotfiles/zsh_custom/flint.zsh; flint-serve'"
      health="rec status | jq -e .ready" ;;
    mtplx)
      prov=mtplx model=mtplx-inkling-2-mini-bare-speed
      start="nohup mtplx serve --model Youssofal/Inkling-2-Mini-MTPLX-Bare-Speed --model-search-dir /Volumes/StudioStack/models/huggingface/hub --port 8001 >$WEATHER_ROOT/mtplx-serve.log 2>&1 &"
      health="curl -sf http://127.0.0.1:8001/v1/models" ;;
    inferd)
      prov=inferd model=inkling-2-mini
      start="PY=$HOME/.cache/agent-bench/inferd/venv/bin/python INFERD_MODELS=$HOME/.cache/agent-bench/inferd/models $INFERD_HOME/run.sh start --model inkling --agents 2 --context 65536"
      health="curl -sf http://127.0.0.1:8300/v1/models" ;;
    qwen4-3bit|qwen4-4bit)
      prov=omlx model=Qwen4-35B-A3B-${1#qwen4-}-text
      start="pgrep -f omlx-server >/dev/null || open -a oMLX"
      printf -v health 'bash %q probe' "$here/../tools/omlx.sh" ;;
    qwen4-oq4e)
      prov=omlx model=Qwen4-35B-A3B-oQ4e-mtp
      start="pgrep -f omlx-server >/dev/null || open -a oMLX"
      printf -v health 'bash %q probe' "$here/../tools/omlx.sh" ;;
    inkling-ollama)
      prov=ollama model=inkling-2-mini-ctx64k
      start="ollama list >/dev/null"
      health="curl -sf http://127.0.0.1:11434/api/tags" ;;
    inkling-oq4e)
      prov=omlx model=Inkling-2-Mini-oQ4e-mtp
      start="pgrep -f omlx-server >/dev/null || open -a oMLX"
      printf -v health 'bash %q probe' "$here/../tools/omlx.sh" ;;
    flint11-rec)
      prov=rec model=flint
      start="zsh -c 'source ~/projects/dotfiles/zsh_custom/flint.zsh; flint-serve'"
      health="rec status | jq -e .ready" ;;
    flint11-splash)
      prov=splash model=flint11-splash
      start="nohup splash serve --model unsloth/flint-v1.1-GGUF:UD-Q4_K_XL --served-model-name flint11-splash --port 8100 --max-context 262144 >$WEATHER_ROOT/splash-serve.log 2>&1 &"
      health="curl -sf http://127.0.0.1:8100/v1/models" ;;
    qwen4-ollama)
      prov=ollama model=qwen4:35b-a3b-nvfp4-ctx64k
      start="ollama list >/dev/null"
      health="curl -sf http://127.0.0.1:11434/api/tags" ;;
    ember)
      prov=fireworks model=accounts/fireworks/models/ember-1
      start="true"
      health="true" ;;
    deepseek)
      prov=fireworks model=accounts/fireworks/models/deepseek-v4p1-flash
      start="true"
      health="true" ;;
    junie-blend)
      prov=junie model=local-qwen3.8-3.6-27b-blend-4bit
      start="$HOME/.local/share/junie-local/current/serverctl.sh start && $HOME/.local/share/junie-local/current/serverctl.sh wait"
      health="$HOME/.local/share/junie-local/current/serverctl.sh health" ;;
    radius-*)
      prov=radius model=${1#radius-}
      [ "$model" = flint ] && model=recursive/flint
      start="true"
      health="true" ;;
    sonnet)
      prov=claude model=claude-sonnet-5-5
      start="true"
      health="true" ;;
    *) echo "unknown setup '$1'; use flint, mtplx, inferd, qwen4-3bit, qwen4-4bit, qwen4-oq4e, qwen4-ollama, inkling-ollama, inkling-oq4e, junie-blend, sonnet, ember or deepseek" >&2; return 1 ;;
  esac
}

frame() { # name n
  local dir=$WEATHER_ROOT/$1/frames
  mkdir -p "$dir"
  local txt png
  txt=$(printf '%s/t-%04d.txt' "$dir" "$2"); png=${txt%.txt}.png
  if rex capture -s "$task-$1" --trim >"$txt" 2>/dev/null; then
    uv run --no-project --with pillow python "$here/render-frame.py" "$txt" "$png" "$task-$1  $(date +%H:%M:%S)" || echo "frame $2 not rendered" >&2
  else
    echo "frame $2: rex capture failed" >&2
  fi
}

mkdir -p "$WEATHER_ROOT"
for name in "$@"; do
  setup_vars "$name" || exit 1
  echo "$(date +%H:%M:%S) === $name: stopping servers"
  stop_all
  echo "$(date +%H:%M:%S) $name: starting the model server"
  bash -c "$start" >>"$WEATHER_ROOT/server-start.log" 2>&1
  up=0
  if [[ $prov == omlx ]]; then
    bash "$here/../tools/omlx.sh" probe 120 3 || exit $?
    up=1
  else
    for _ in $(seq 1 120); do timeout 30 bash -c "$health" >/dev/null 2>&1 && { up=1; break; }; sleep 3; done
  fi
  [ "$up" -eq 1 ] || { echo "$name: model server did not come up; see $WEATHER_ROOT/server-start.log" >&2; exit 1; }

  rm -rf "${WEATHER_ROOT:?}/$name/out/result.json"
  if ! bash "$here/../tools/sys-snapshot.sh" "$WEATHER_ROOT/telemetry.tsv" start "$task" "$name" "$prov" "$model"; then echo "telemetry snapshot failed (the run continues)" >&2; fi
  rex new "$task-$name" --cwd "$here" --keep-open --interactive -- \
    env WEATHER_ROOT="$WEATHER_ROOT" TASK_DIR="$task_dir" ${MAX_ROUNDS:+MAX_ROUNDS=$MAX_ROUNDS} bash "$here/run.sh" "$name" "$prov" "$model" --health "$health" --restart "$start" >/dev/null || exit 1
  n=0
  while [ ! -f "$WEATHER_ROOT/$name/out/result.json" ]; do
    n=$((n + 1)); frame "$name" "$n"; sleep "$interval"
  done
  n=$((n + 1)); frame "$name" "$n"
  if ! bash "$here/../tools/sys-snapshot.sh" "$WEATHER_ROOT/telemetry.tsv" end "$task" "$name" "$prov" "$model"; then echo "telemetry snapshot failed (the run continues)" >&2; fi
  echo "$(date +%H:%M:%S) $name: $(cat "$WEATHER_ROOT/$name/out/result.json")"
  stop_all
done
echo "contest finished"
