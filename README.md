# agent-bench

Benchmarks for local models on Apple Silicon. Results are published at
**[gamov.io/agent-bench](https://gamov.io/agent-bench)**.

- `agent-bench/agent-bench.sh` runs three edit-and-test tasks (`tasks/ledger`, `shop`, `planner`)
  through an agent harness (`-h pi | opencode | claude`) against a model provider
  (`-p ollama | omlx | rec | splash | unsloth | mtplx | nebius | fireworks | anthropic`).
  Hidden tests and a tamper check grade the result. Usage is in the script header.
- `ollama-code-bench.sh`, `ollama-bench.sh`, `bench-record.sh` run the older single-prompt coding
  and decode benchmarks and record one file per machine.
- [Local suite runs](agent-bench/tools/suite-runs.md) covers oMLX authentication, prefix cache controls, saved decoder settings and safe retries.
- `agent-bench/tools/compare-decode.py` measures greedy decode tokens per second.
- `agent-bench/repro/splash/` reproduces the Splash runs from a clean machine.
- `bench-results/` holds the results; the Pages site renders them.

## Setup

The harnesses read provider and model entries from your own agent config: `~/.pi/agent/models.json`
(or a directory given by `PI_CODING_AGENT_DIR`) for pi, `~/.config/opencode/opencode.json` for OpenCode.
A provider's header comment in `agent-bench.sh` names the model alias to register and the server to start.
Raw run output goes to `bench-out/` (gitignored); set `AGENT_BENCH_OUT` and `AGENT_BENCH_REPORT` to redirect it.

## Tests

```bash
bash scripts/run-tests.sh
```

## Publishing results

Pages builds the React site from `main`. Add a Markdown file under `bench-results/` and register the result in `site/src/lib/data.ts`.

Licensed MIT.

## The site

`site/` holds the Vite + React app behind https://gamov.io/agent-bench/. Run it locally with `cd site && npm ci && npm run dev`;
`npm test` runs its tests and `npm run build` writes `site/dist`. After a new run, regenerate the pages and chart data with
`uv run --no-project --no-python-downloads python agent-bench/tools/suite-report.py > bench-results/local-engines-suite.md` and `--json site/src/data/local-suite.json`
(and the same with `radius-report.py` for the hosted page). The decision is recorded in `docs/adr/0001-react-site-built-in-actions.md`.
