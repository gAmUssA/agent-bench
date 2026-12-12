## Method and caveats

I ran each model once. The local page used three repetitions, so repeat before relying on a ranking between close results.

The times include the provider. Network latency, queueing and rate limits are inside every number. Flint's three 2,700 s results are the round limit, not a time to finish: the agent was stopped while still working. On Flappy Bird its last steps were trying to run a downloaded headless Chrome that would not execute on macOS.

Flint's weather failure was `400 Bad Request: Model recursive/flint does not support image inputs`. The agent had read a screenshot, and every later round failed at once, so 12 rounds took 580 s. The same task passed for Flint on a local engine on the local page, where this limit does not apply.

On ledger, Mistral Large 4's first run got `Upstream idle timeout exceeded` from the gateway on every call, made no tool calls and scored 4/8 visible and 1/5 hidden after 500 s. That is a provider error, not a model result, so I ran the task once more: 8/8 visible, 5/5 hidden, 154 s. The table shows the first run. It is the only rerun I made for any model.

Cost is what pi computes from the list prices in the Radius table, for the four contests only. The agent tasks are not included, and I am on a plan, so this is not an invoice.

MiniMax M3, MiniMax M3.1 Flash and GLM-5.4 were not run because they are not on my plan.

The scripts are `agent-bench/suite-radius.sh` and `agent-bench/tools/radius-report.py`.
