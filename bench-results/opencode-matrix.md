# OpenCode on Inkling, Qwen4 and Mistral NeMo

December 28, 2026 · Mac Studio M5 Max · 64 GB · oMLX 0.8.9 · OpenCode 2.6.7

**Qwen4 and both Inkling profiles passed Ledger. None of the four profiles passed Grade School.** Qwen4 finished Ledger in 17.87 seconds. Inkling took 27.90 seconds at medium effort and 30.43 seconds at default. Mistral NeMo stopped after one search on each task without editing either solution.

**Preview · 8 of 800 planned trials.** We’re testing whether medium reasoning helps Inkling beyond [Kafka Consumer](inkling-opencode). The full run covers 40 tasks with five independent attempts per profile.

## First two tasks

One attempt per task and profile. These eight trials count toward the full run. They are too few to rank the models.

| Profile | Grade School | Ledger | Reasoning tokens | Tool errors | Truncations |
|---|---:|---:|---:|---:|---:|
| Qwen4 · DFlash2 | Failed tests · 32.64s | Passed · 17.87s | 3016 | 0 | 0 |
| Mistral NeMo 12B | Failed tests · 4.12s | Failed tests · 4.49s | 0 | 0 | 0 |
| Inkling · medium | Failed tests · 29.69s | Passed · 27.90s | 3064 | 0 | 0 |
| Inkling · default | Timed out · 1200.01s | Passed · 30.43s | 8582 | 2 | 0 |

The last three columns total both attempts. A zero in the reasoning column means OpenCode reported no separate reasoning tokens.

Inkling default wrote a solution and issued its final response, but OpenCode waited for a background file search until the 20-minute limit. The timeout counts as a failed attempt. The grader never evaluated that submission.

[Download the trial data (CSV)](../reports/opencode-matrix/trials.csv) · [Reproduce the run](https://github.com/gAmUssA/agent-bench/blob/main/agent-bench/tools/matrix.md)

## What counts as a pass

Each attempt starts with an empty OpenCode home and a fresh workspace. The agent can edit and run local checks. It gets one submission, with no feedback from hidden tests. A pass requires a clean finish, every expected test passing and intact protected files. Each task contributes one vote regardless of test count. A tool error can be recovered within an attempt.

## Why five of the first eight attempts failed

We checked the saved source files and OpenCode events for the first attempt at Grade School and Ledger. The original scores and CSV still use protocol v1.

| Profile | Passed | Incorrect solution | No source edit | Background timeout |
|---|---:|---:|---:|---:|
| Qwen4 · DFlash2 | 1 | 1 | 0 | 0 |
| Mistral NeMo 12B | 0 | 0 | 2 | 0 |
| Inkling · medium | 1 | 1 | 0 | 0 |
| Inkling · default | 1 | 0 | 0 | 1 |

**Grade School left a detail unspecified.** Qwen4 and Inkling medium returned student names from `added()`. The grader expected one boolean per enrollment attempt, including `False` for duplicates. Inkling default wrote code, then OpenCode waited for a background search from the filesystem root until the time limit.

**NeMo stopped after one search on each task.** It looked for TypeScript files in the Python exercise and searched for the literal text `Ledger.monthly_totals()` in Ledger. Neither search led to a source change. The original grader recorded two failed test runs. Ledger has eight visible and five hidden tests, including checks on money handling and monthly totals.

The [v2 protocol](https://github.com/gAmUssA/agent-bench/blob/main/agent-bench/tools/matrix.md#protocol-v2) gives all 33 Python exercises explicit interfaces, keeps grading tests hidden and restricts searches outside the task directory. It detects unchanged submissions and reports model, harness, budget and grading failures separately. Every attempt still counts. The scores on this page come from v1.

## The 40 tasks

| Group | Tasks | Attempts per profile |
|---|---:|---:|
| [Aider / Exercism Python](https://github.com/Aider-AI/polyglot-benchmark/tree/7e0611e77b54e2dea774cdc0aa00cf9f7ed6144f/python/exercises/practice) | 33 | 165 |
| Ledger, Shop, Planner, Monorepo | 4 | 20 |
| Production Incident, Double Booking, Kafka Consumer | 3 | 15 |

We verified all 33 exercise reference solutions and confirmed that all seven repository baselines fail. The pinned checkout contains 34 exercises. We excluded `affine-cipher`. The exercise agent receives the starter module and instructions. Our seven tasks retain their visible tests. Hidden tests run in a separate sandbox. Visual tasks are scored separately.

The [comparison that prompted this run](https://claude.ai/artifact/QdFGz4seiCdH9pSYdvpNdf) used 36 tasks. Its three custom tasks, exact exercise list and “Nemo” checkpoint were unspecified. We selected [Mistral NeMo Instruct 2407](https://mistral.ai/news/mistral-nemo), the 12B model developed with NVIDIA. The source report does not give enough detail to verify a checkpoint match.

We ran [Mistral NeMo in 8-bit MLX](https://huggingface.co/mlx-community/Mistral-Nemo-Instruct-2407-8bit/tree/cee137b138200237c0b18130cea7d9e279fcd225), `Qwen4-35B-A3B-oQ4e-mtp` with DFlash2 and `Inkling-2-Mini-oQ4e-mtp` with DSpark. Both Inkling profiles use the same weights. One requests medium reasoning and one leaves the setting unset. The [Mistral 5 Nano trials](mistral-5) cover a different model.

## How to read the numbers

The full comparison averages five first-attempt outcomes per task, then averages across tasks. The 95% intervals come from 10,000 paired resamples of those 40 tasks. An interval containing zero leaves the difference unresolved. The six pairwise intervals have no multiple-comparison adjustment. Public exercises may be familiar from training.

Time includes the OpenCode session and its tools. It excludes model loading, warm-up and final grading. The budget is 20 minutes per session, 80 configured build steps, 65,536 context tokens and 16,384 output tokens per response. Profiles run sequentially in blocks with rotating order. Reasoning counts cover completed steps as reported by OpenCode. Swap and memory readings cover the whole Mac.

## Run log

Two Qwen starts were discarded before scoring. The first stopped for a Web Search approval and the launcher restarted it automatically. We stopped the retry, disabled interactive questions and web tools across all four profiles, then froze the run. The first model rotation required a restart before the next attempt. Two exploratory Nemotron Cascade 3 trials were excluded when we confirmed Mistral NeMo as the fourth profile. We retained every scored Qwen and Inkling attempt, including the timeout.

The MLX conversion of NeMo shipped with a chat template that rejects tool messages. We used Mistral’s tool-aware template and shortened long tool identifiers to nine characters for the model. NeMo passed an unscored read-and-write check before the first trial.
