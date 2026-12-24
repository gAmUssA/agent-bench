#!/usr/bin/env bash
set -euo pipefail

main() (
    [[ $# == 2 ]] || { echo 'usage: gate.sh PROJECT OUT' >&2; exit 2; }
    local project out here pid
    here=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)
    project=$(cd "$1" && pwd -P)
    mkdir -p "$2"
    out=$(cd "$2" && pwd -P)
    [[ -f "$project/Package.swift" ]] || { echo 'Missing Package.swift' >&2; exit 1; }
    swiftc -parse-as-library -warnings-as-errors "$here/Probe.swift" -o "$out/probe"
    "$out/probe" --permissions
    cd "$project"
    if ! timeout 900 swift build -c release --product SettingsLab >"$out/gate-build.log" 2>&1; then
        tail -n 35 "$out/gate-build.log" >&2
        exit 1
    fi
    local bin
    bin=$(swift build -c release --show-bin-path)
    "$bin/SettingsLab" >"$out/gate-app.log" 2>&1 &
    pid=$!
    trap 'if kill -0 "$pid" 2>/dev/null; then kill "$pid"; fi' EXIT
    timeout 90 "$out/probe" "$pid" "$out"
)

if [[ ${BASH_SOURCE[0]} == "$0" ]]; then main "$@"; fi
