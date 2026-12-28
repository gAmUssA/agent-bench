#!/usr/bin/env bash
set -euo pipefail

main() {
    cd "$(dirname "${BASH_SOURCE[0]}")/.."
    local runner=(uv)
    if [[ ${GITHUB_ACTIONS:-} == true ]]; then
        # The macOS runner supplies pipx. Review the uv pin quarterly.
        runner=(pipx run --spec uv==0.13.5 uv)
    fi
    "${runner[@]}" run --no-project --no-python-downloads --python '>=3.12' env PYTHONPATH="$PWD/agent-bench/tools" python -B -m unittest discover -s tests -p 'test_matrix*.py'
}

if [[ ${BASH_SOURCE[0]} == "$0" ]]; then main "$@"; fi
