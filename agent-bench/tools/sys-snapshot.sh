#!/usr/bin/env bash
# One tab-separated line describing the machine right now, appended to the file given as $1:
#   sys-snapshot.sh <file> <label> <task> <setup> <engine>
# columns: time, label, task, setup, swap used MB, swap total MB, free memory %, engine version, pi version, saved decoder settings
# Swap usage flags runs for review. It cannot establish paging during the run.
set -uo pipefail
file=${1:?file}; label=${2:?label}; task=${3:-}; setup=${4:-}; engine=${5:-}
read -r used total < <(sysctl -n vm.swapusage | awk '{gsub("M","",$3); gsub("M","",$6); print $6, $3}')
free=$(memory_pressure 2>/dev/null | awk -F': ' '/free percentage/{gsub("%","",$2); print $2}')
saved=-
case $engine in
  omlx)   helper="$(dirname "$0")/omlx.sh"
          ver=$(bash "$helper" version) || ver=unknown
          saved=$(bash "$helper" settings "${6:-unknown}") || saved=unknown ;;
  mtplx)  ver=$(mtplx --version 2>/dev/null | head -1 || echo unknown) ;;
  rec)    ver=$(rec --version 2>/dev/null | head -1 || echo unknown) ;;
  splash) ver=$(splash --version 2>/dev/null | head -1 || echo unknown) ;;
  *)      ver=- ;;
esac
pi_ver=$(pi --version 2>/dev/null | head -1 || echo unknown)
printf '%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\n' "$(date '+%F %T')" "$label" "$task" "$setup" "${used:-?}" "${total:-?}" "${free:-?}" "${ver:-unknown}" "${pi_ver:-unknown}" "$saved" >>"$file"
