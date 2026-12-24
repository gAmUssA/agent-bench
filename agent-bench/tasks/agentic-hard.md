# Agentic Hard

Use `-t agentic-hard` with the existing agent runner to select three offline tasks.
The individual IDs also work with `-t`. The default tasks and the separate
`suite-hard.sh` model selection stay unchanged.

| ID | Scenario | Visible | Hidden |
|---|---|---:|---:|
| `incident` | Diagnose duplicate confirmations from a deployment log, repair delivery and write a regression test | 4 | 6 |
| `booking` | Prevent a SQLite reservation service from overselling seats across workers | 5 | 9 |
| `kafka` | Repair a Java payment consumer that processes records asynchronously | 4 | 9 |

## Verify without a model

Use Bash, [uv](https://docs.astral.sh/uv/), an installed Python 3.11+ with SQLite,
[Java 17+](https://adoptium.net/temurin/releases/) with both `java` and `javac` on PATH,
and the runner's standard Unix tools including `shasum`. No broker or external
packages are needed. From the repo root run

```sh
uv run --no-project --no-python-downloads --python '>=3.11' bash tests/test_agentic_hard.sh
```

The test uses a stub agent in a temporary directory. It checks the scores of the
shipped bugs, detects edits to the grader and exercises compilation and JDK failures.
It exits nonzero on mismatch and removes the scratch directory on exit. The
incident starts with all four visible tests passing by design.

## Run one local trial per task

Use an isolated environment with [pi](https://pi.dev/), GNU `timeout`, `jq`,
and the model registered with pi's oMLX provider. Both the agent and the grading
processes execute code. Use a disposable sandbox with no personal credentials
and allow access to the inference endpoint and the JDK. The runner creates fresh
workspaces but does not provide OS isolation.

This example assumes pi already targets a keyless loopback proxy on port 18000.
`OMLX_PORT` sets the runner's probe port. It does not configure pi.

```sh
mkdir -p bench-out
run=$(mktemp -d "$PWD/bench-out/agentic-hard.XXXXXX")
OMLX_PORT=18000 AGENT_BENCH_OUT="$run" AGENT_BENCH_REPORT="$run/report.md" \
  uv run --no-project --no-python-downloads --python '>=3.11' \
  bash agent-bench/agent-bench.sh -p omlx -h pi -t agentic-hard Inkling-2-Mini-oQ4e-mtp
```

Repeat the whole block for independent runs. Keep each directory to compare
`results.tsv`, the Markdown report, agent events and saved submissions. Use
Ctrl-C to interrupt. A completed command can contain failed trials.

## Grading

Count a solve only when the agent finishes normally, leaves the protected files
alone and passes all visible and hidden checks. Report per-task outcomes and
median times across at least three runs, including the spread. Time excludes
warm-up and grading. Keep these scores separate from the four-task benchmark.

- Incident checks the order, receipts and configuration key and requires a
  nonempty explanation. Review the prose manually. The submitted regression
  must pass on the repair and produce an assertion failure on the original.
- Booking synchronizes six callers using independent SQLite connections. Hidden
  tests also exercise stale quotes, idempotency and rollback on write errors.
- Kafka replays deterministic delivery, completion, rebalance and restart events
  against a Java store that survives consumer replacement. This tests the
  consumer's state transitions. It does not measure broker behavior or throughput.
