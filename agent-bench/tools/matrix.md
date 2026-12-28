# Local coding matrix

Run on Apple silicon with macOS sandbox-exec, uv, Homebrew Python 3.12 or later, a JDK supporting Java 17, and OpenCode 2.6.7 for arm64. Set JAVA_HOME to the resolved JDK home. The local oMLX 0.8.9 proxy must serve the four profiles in matrix.py at http://127.0.0.1:18000/v1 without credentials. No hosted accounts are used. Use a trusted, private scratch directory. The sandbox permits loopback for OpenCode, so isolate sensitive local services before running untrusted code.

From the repository root, set OPENCODE_BIN to the verified OpenCode executable. Use the same ROOT for checks, execution, and reporting.

```bash
set -euo pipefail
umask 077
ROOT=$(mktemp -d)
mkdir "$ROOT/runtime"
cp "$OPENCODE_BIN" "$ROOT/runtime/opencode"
git clone --filter=blob:none --sparse https://github.com/Aider-AI/polyglot-benchmark "$ROOT/poly"
git -C "$ROOT/poly" sparse-checkout set python
git -C "$ROOT/poly" checkout --detach 7e0611e77b54e2dea774cdc0aa00cf9f7ed6144f
matrix_python() { uv run --no-project --no-python-downloads --python /opt/homebrew/bin/python3 python -B "$@"; }
matrix_python agent-bench/tools/matrix.py check "$ROOT"
matrix_python agent-bench/tools/matrix.py run "$ROOT"
matrix_python agent-bench/tools/matrix_report.py "$ROOT" "$ROOT/trials.csv" > "$ROOT/tables.md"
```

The check expects 33 passing reference implementations and seven failing repository baselines. Execution uses one fresh home per attempt. Enable DSpark on Inkling and DFlash2 on Qwen in oMLX before the run. If the server cannot hold two models, set MATRIX_ROTATE to an absolute path to a trusted local executable accepting the next model ID. It must wait for idle service, evict other benchmark models if needed and exit zero on success. Keep credentials out of the runner and the OpenCode environment. The final warm-up selects Inkling again.

The runner prints progress and stores logs, code and grading diagnostics under ROOT. It takes an exclusive lock. A nonzero exit requires inspecting the failure before resuming with the same run command. Preserve interrupted attempts for audit. Distinguish infrastructure interruptions from actual attempts and document exclusions. Never retry a scored failure. Store a new run in a fresh directory for any change in runner, model settings, Python or CLI. Keep these inputs fixed. No server configuration is written or fingerprinted.

## Record contract

matrix.py owns schema version 1. Only the runner writes ROOT/records/PROFILE-TASK-REP.json, atomically after verification. Only the runner and matrix_report.py read it. Keep the private directory through audit and publication. Do not publish private logs or generated code. Unknown versions and mismatched fingerprints stop resumption. A new schema requires an explicit migration by the owner or a fresh run.

- schema_version is 1. digest is the SHA-256 over the runner source including exercise revision, OpenCode executable, and ordered fixture paths and bytes. profile, task and rep identify one planned slot. Repetitions are integers 1 to 5.
- seconds is positive agent wall time, excluding warm-up and grading. status is pass, tests, protected, timeout, limit, agent or grading-timeout. Only pass earns credit. Tests includes missing solutions and any wrong test count. Protected covers changes to protected inputs or symlinks. Agent covers an unanswerable interaction or excess steps. Limit means an output-limit error.
- turns, tools, tool_errors, malformed, truncations, output and reasoning are nonnegative OpenCode event totals. Tokens only cover completed steps. Malformed uses error text matching. Intermediate truncation can recover.
- free_mib, swap_used_mib and pressure sample system counters at the end. swapout_mib is the nonnegative change in machine swap-out volume. These measurements include other applications.

The reporter emits Markdown to stdout and a CSV at the specified destination. It checks the private records before exporting a fixed column list. Missing or incompatible results fail with a nonzero exit. Add --preview for the fixed first round of Grade School and Ledger only. The full report requires all 800 results. The intervals use 10,000 paired task resamples with seed 20261228. They are descriptive, unadjusted for the six comparisons.

Run the deterministic checks with `PYTHONPATH=agent-bench/tools uv run --no-project --no-python-downloads --python /opt/homebrew/bin/python3 python -B tests/test_matrix.py`.

## Mistral NeMo tool support

The December 28 run used [MLX Community’s 8-bit NeMo Instruct 2407](https://huggingface.co/mlx-community/Mistral-Nemo-Instruct-2407-8bit/tree/cee137b138200237c0b18130cea7d9e279fcd225). The default conversion template rejects tool messages. For this model only, extract the chat_template string from [Mistral’s tokenizer configuration](https://huggingface.co/mistralai/Mistral-Nemo-Instruct-2407/blob/04d8a90549d23fc6bd7f642064003592df51e9b3/tokenizer_config.json). In a private model copy, apply the following changes.

1. Change both tool ID length checks from `!= 9` to `< 9`.
2. When emitting a tool ID, use `tool_call.id[-9:]` for calls and `message.tool_call_id[-9:]` for results. Leave the original IDs intact in the agent.
3. Save this template in both chat_template.jinja and the chat_template field of tokenizer_config.json. The UTF-8 template SHA-256 is `0c896c4113aaf2b489fdbfed99b18a0f6a23988c2b20e2651c73dbeb6ca9c1be`.
4. Reload the model while idle. Verify that OpenCode can read a file and write its exact contents to another file before scoring. Exclude that probe.

The initial runner used Cascade 3 in slot four. After the correction we archived its original records and checked that the only runner change was the profile substitution. We carried over seven unchanged Qwen and Inkling results under the new fingerprint and excluded both Cascade attempts. The final comparison uses only the four profiles listed in matrix.py.
