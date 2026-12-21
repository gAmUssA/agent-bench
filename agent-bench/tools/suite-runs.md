# Local suite runs

For a single model on an already running oMLX 0.8.7 server, use Python 3.11+ and [uv](https://docs.astral.sh/uv/). Use the model ID listed by the local server. This command makes one warmup request and five timed requests.

```bash
uv run --no-project --no-python-downloads python agent-bench/tools/decode-bench.py \
  --omlx --base-url http://127.0.0.1:8000/v1 --model Qwen4-35B-A3B-oQ4e-mtp
```

Add `--cache-off` to send `X-oMLX-Cache: off`. The request must report zero cached tokens. This bypasses prefix reuse while the weights can stay loaded. It does not measure cold model startup. Keep the same prompt, sampling settings and output limit across comparisons. Record both medians and ranges.

## Credentials

The probes use the loopback inference endpoint on `OMLX_PORT` (default 8000). For protected inference, export `OMLX_API_KEY` from your secret manager using the inference key issued in oMLX Settings. Leave it unset for keyless local inference. The probe and direct decoder read the variable themselves. The agent harnesses use their own provider configurations. Point them at the same server and set the pi provider's `apiKey` to `"OMLX_API_KEY"` or OpenCode's `options.apiKey` to `"{env:OMLX_API_KEY}"`. The runners never rewrite personal configuration.

## Full suite

These macOS runners stop other local engines. Use a dedicated benchmark session. Install jq, pi and the selected engines, register the model in pi and configure the contest prerequisites before starting. The default order is Junie, ledger and contests, hard tasks, then decode. Use `SKIP_WAIT=1` only when the GPU is free.

```bash
export SETUPS='qwen4-oq4e|omlx|Qwen4-35B-A3B-oQ4e-mtp|qwen4-oq4e inkling-oq4e|omlx|Inkling-2-Mini-oQ4e-mtp|inkling-oq4e'
export BENCH_ROOT="$(bash agent-bench/tools/omlx.sh root)"
SKIP_WAIT=1 bash agent-bench/suite.sh 3
bash agent-bench/suite-hard.sh 3
bash agent-bench/suite-micro.sh
uv run --no-project --no-python-downloads python agent-bench/tools/suite-report.py
OMLX_CACHE=off bash agent-bench/suite-micro.sh
OMLX_CACHE=off uv run --no-project --no-python-downloads python agent-bench/tools/suite-report.py
```

The default suite root is `~/.cache/agent-bench/runs/omlx-<app version>`. A standalone server without the app needs an explicit, version-specific `BENCH_ROOT`. Use a fresh directory for each experimental condition, including changes to drafts or model weights. Export the same root for the report. With no root selected, the report reads the original `~/.cache/agent-bench` archive and its historical commentary. `SUITE` overrides only one stage directory. Each decode invocation replaces that stage's table and logs. Bypass measurements use `suite-micro-off` independently of `suite-micro`.

## Measurements and resume files

- The decoder retains the original `SUMMARY min … median … max …` line and writes metrics on each run. Client time to first token includes the request and counts reasoning. Server first-token, first-visible-token, prefill, reasoning, cache and load measurements are optional. Missing measurements stay unknown. Model load time can appear only in the warmup.
- `sys-snapshot.sh` appends saved decoder settings as column 10 of telemetry.tsv. The report accepts the original nine columns. Only the selected model's MTP and DFlash flags and draft precision are read from the oMLX-owned `~/.omlx/model_settings.json`. Default means no explicit flag. Unknown means no record was available. Saved settings do not prove the runtime attached a draft. Check the server log for actual MTP or DFlash activity.
- `suite.sh` owns the JSON markers under each stage's `done/` for the life of that run. Each marker has `schema_version` 1, the `setup` row (name|provider|model|contest setup), engine `version` and `saved` settings string. Resume requires an exact match and the corresponding results. Missing, empty, malformed, older or newer markers trigger a fresh attempt. Only a complete attempt writes a replacement. Previous outputs and incomplete attempts stay under hidden `.attempt.*` directories.
- Agent command failures, missing grades, incomplete task lists and server failures remain retryable. A completed evaluation with a low test score, a contest round limit or a contest time budget exhausted remains a scored outcome. Retrying until the model succeeds would bias the sample. Inspect `status.log` for failures and rerun the same stage to resume.

## Radius and the Three.js horse

Sign in using `pi auth login radius` and check `pi --list-models radius` for the exact model IDs available on your plan. The suite uses hosted credits. It also needs the local app prerequisites, Rex, Chrome and permission to capture the Weather window. The contest launcher stops local inference services. Run it in a dedicated session.

```bash
export BENCH_ROOT="$HOME/.cache/agent-bench/runs/radius-$(date +%Y%m%d-%H%M%S)"
MODELS="glm-5.3-flash kimi-k3.1-pro" bash agent-bench/suite-radius.sh 1
uv run --no-project --no-python-downloads python agent-bench/tools/radius-report.py
```

Use the same root for a resume and the report. The report reads repetition one. Without a custom root, the report includes the historical commentary. `TASKS=horse` limits the app stage to Horse. The four agent tasks still run. Each Horse trial gets one prompt and one round, even if other apps allow retries. Check the original, drag and zoom screenshots in `$BENCH_ROOT/horse/radius-<model>-s1/out` before judging interaction or realism. The JSON export puts the optional `horse` result alongside `contests` so the four-app totals remain comparable.
