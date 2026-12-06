#!/usr/bin/env bash
# Keeps suite.sh alive overnight: relaunches it (it resumes from its done markers) if it exits before "all repetitions finished"
# or "deadline reached", and thins Time Machine local snapshots when the data volume runs short. Logs to suite/supervisor.log.
set -uo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"; SUITE="$HOME/.cache/agent-bench/suite"; mkdir -p "$SUITE"
log() { echo "$(date '+%m-%d %H:%M:%S') $*" >>"$SUITE/supervisor.log"; }
while :; do
  if grep -qE 'all repetitions finished|deadline reached' "$SUITE/status.log" 2>/dev/null; then log "suite finished; supervisor exits"; exit 0; fi
  if ! pgrep -f "agent-bench/suite.sh" >/dev/null; then
    log "suite is not running; relaunching"
    SKIP_WAIT=1 nohup caffeinate -ims bash "$HERE/suite.sh" 3 >>"$SUITE/relaunch.log" 2>&1 &
    sleep 60
  fi
  free=$(df -g /System/Volumes/Data | awk 'NR==2{print $4}')
  if [ "${free:-100}" -lt 40 ]; then log "data volume has ${free} GB free; thinning snapshots"; tmutil thinlocalsnapshots / 60000000000 1 >/dev/null 2>&1; fi
  sleep 120
done
