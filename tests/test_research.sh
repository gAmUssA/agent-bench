#!/usr/bin/env bash
# Run the offline research CLI suite. Never touch personal archives or invoke a provider.
set -euo pipefail

main() {
    cd "$(dirname "${BASH_SOURCE[0]}")/.."
    local runner=(uv)
    if [[ ${GITHUB_ACTIONS:-} == true ]]; then
        # Keep the CI uv pin aligned with tests/test_matrix.sh on quarterly reviews.
        runner=(pipx run --spec uv==0.13.5 uv)
    fi
    "${runner[@]}" run --no-project --no-python-downloads --python '>=3.12' \
        python -B -c 'import unittest,sys
suite = unittest.defaultTestLoader.discover("tests", pattern="test_research.py")
if not suite.countTestCases():
    sys.exit("No research tests discovered")
sys.exit(not unittest.TextTestRunner().run(suite).wasSuccessful())'
}

if [[ ${BASH_SOURCE[0]} == "$0" ]]; then main "$@"; fi
