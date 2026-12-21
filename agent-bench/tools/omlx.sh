#!/usr/bin/env bash
# Local oMLX probes and allowlisted settings. Exit 2 on rejected credentials.
set -euo pipefail

probe() {
  local code attempt
  if [[ ${OMLX_API_KEY:-} == *$'\n'* || ${OMLX_API_KEY:-} == *$'\r'* ]]; then
    echo "invalid OMLX_API_KEY" >&2
    return 2
  fi
  for ((attempt=1; attempt<=${1:-1}; attempt++)); do
    if code=$(
      if [[ -n ${OMLX_API_KEY:-} ]]; then printf 'Authorization: Bearer %s\n' "$OMLX_API_KEY"; fi |
        curl -q --noproxy '*' -s -m 5 -H @- -o /dev/null -w '%{http_code}' "$base/v1/models"
    ); then
      case "$code" in
        200) return 0 ;;
        401|403) echo "oMLX HTTP $code: check OMLX_API_KEY and inference permissions" >&2; return 2 ;;
      esac
    fi
    if (( attempt < ${1:-1} )); then sleep "${2:-5}"; fi
  done
  echo "oMLX unreachable at $base/v1/models (HTTP ${code:-unknown})" >&2
  return 1
}

settings() {
  local file="$HOME/.omlx/model_settings.json"
  if [[ ! -f $file ]]; then echo unknown; return; fi
  jq -er --arg model "$1" '
    def flag($key): if has($key) and (.[$key]|type)=="boolean" then (.[$key]|tostring) else "default" end;
    .models[$model] |
    if type != "object" then "unknown"
    else "MTP=" + flag("mtp_enabled") + " DFlash=" + flag("dflash_enabled") +
      (if .dflash_enabled == true then " draft_bits=" +
         (if .dflash_draft_quant_enabled == false then "unquantized"
          elif (.dflash_draft_quant_weight_bits|type) == "number" then (.dflash_draft_quant_weight_bits|tostring)
          else "default" end)
       else "" end)
    end' "$file"
}

main() {
  local port=${OMLX_PORT:-8000} base version
  [[ $port =~ ^[0-9]{1,5}$ ]] || { echo "invalid OMLX_PORT" >&2; return 1; }
  base="http://127.0.0.1:$port"
  case ${1:-} in
    probe) shift; probe "$@" ;;
    version) curl -q --noproxy '*' -fsS -m 5 "$base/openapi.json" |
      jq -er '.info.version | strings | select(test("^[0-9][a-zA-Z0-9.+_-]*$"))' ;;
    settings) settings "${2:?model id required}" ;;
    root)
      if [[ -n ${BENCH_ROOT:-} ]]; then echo "$BENCH_ROOT"; return; fi
      if [[ -f /Applications/oMLX.app/Contents/Info.plist ]]; then
        version=$(plutil -extract CFBundleShortVersionString raw /Applications/oMLX.app/Contents/Info.plist)
      else
        version=local
      fi
      echo "$HOME/.cache/agent-bench/runs/omlx-$version" ;;
    *) echo "usage: omlx.sh probe [attempts [delay]] | version | settings MODEL | root" >&2; return 1 ;;
  esac
}

if [[ ${BASH_SOURCE[0]} == "$0" ]]; then main "$@"; fi
