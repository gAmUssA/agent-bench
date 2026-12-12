## Method and caveats

- **One run per model.** The local page used three. Repeat before relying on a ranking between close results.
- **Times include the provider.** Hosted latency, queueing and rate limits are inside every number. Flint's three 2,700 s results are the round limit, not a time to finish: the agent was stopped while still working. On Flappy Bird its last steps were trying to run a downloaded headless Chrome that would not execute on macOS.
- **Flint's weather failure** was `400 Bad Request: Model recursive/flint does not support image inputs`. The agent had read a screenshot; every later round failed at once, so 12 rounds took 580 s. The same task passed for Flint on a local engine on the local page, where this limit does not apply.
- **Mistral Large 4 on ledger:** the first run hit `Upstream idle timeout exceeded` from the gateway on every call, made no tool calls and scored 4/8 visible and 1/5 hidden after 500 s. That is a provider error, not a model result, so the task was run once more: 8/8 visible, 5/5 hidden, 154 s. The table shows the first run; the rerun is the only one made for any model.
- **Cost** is what pi computes from the list prices in the Radius table, for the four contests only; the agent tasks are not included. The account is on a plan, so this is not an invoice.
- **Not run:** MiniMax M3, MiniMax M3.1 Flash, GLM-5.4 (not on the plan).
- Raw runs and scripts: `agent-bench/suite-radius.sh`, `agent-bench/tools/radius-report.py`.
