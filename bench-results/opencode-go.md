# OpenCode Go on four coding tasks

**20 of 21 models that finished the suite passed all 24 hidden checks.** GPT-6 Luna finished in 69 seconds and DeepSeek V4.1 Flash in 75. I ran each task once per model, so I’d treat the six-second gap as a tie.

22 December 2026 · [OpenCode 2.6.7](https://github.com/anomalyco/opencode/releases/tag/v2.6.7) · Go subscription · 85 scored attempts

**[Open the interactive report](../reports/opencode-go/index.html)** · [All trials (CSV)](../reports/opencode-go/trials.csv) · [Replay results (CSV)](../reports/opencode-go/verified.csv)

## Four models finished in under 100 seconds

| Model | Ledger | Shop | Planner | Monorepo | Total | Tool calls |
|---|---:|---:|---:|---:|---:|---:|
| GPT-6 Luna | 15s | 21s | 22s | 11s | 69s | 38 |
| DeepSeek V4.1 Flash | 13s | 27s | 22s | 13s | 75s | 34 |
| Claude Haiku 5.5 | 13s | 22s | 44s | 12s | 91s | 41 |
| Muse Ember 1.1 | 10s | 28s | 44s | 12s | 94s | 65 |

Planner accounted for most of the difference between these four. GPT-6 Luna and DeepSeek each took 22 seconds. Haiku and Muse each took 44. Across all 20 perfect scores, suite time ranged from 69 seconds to 11 minutes 21 seconds.

[![OpenCode Go results with elapsed seconds for each task and tool calls per suite](images/opencode-go/report.png)](../reports/opencode-go/index.html)

## The one failure

GLM-5.3 Flash passed all eight visible Shop tests. Two hidden tests caught missed discounts when the product IDs used different capitalization. The model passed 22 of 24 hidden checks across the suite. The [local pi and OpenCode comparison](pi-vs-opencode) caught a similar bug in Qwen4’s Shop solutions.

Select **Misses only** in the [trial table](../reports/opencode-go/index.html#attempts) to see the failed attempt. Across all 85 submissions, the agents passed 659 of 659 visible checks and 507 of 509 hidden checks. I verified the scores by running fresh copies of the [original tests](https://github.com/gAmUssA/agent-bench/tree/3f1e2238570cc27a6a1a03d5e39b880f294787d8/agent-bench/tasks) against every saved submission.

## What counted

I used the Go subscription exclusively, without API keys or a paid fallback. OpenCode recorded zero additional session charges. Each task had a clean workspace and a 20-minute limit. The clock included startup, network time, inference and tool use. It excluded setup and grading. A solution had to finish normally, leave the tests intact and pass every check.

Qwen3.8 Max passed Ledger in 48 seconds. I stopped the run during Shop to preserve subscription capacity. Ledger counts toward the 85 scored attempts, and the suite comparison includes only the 21 models that completed all four tasks. I excluded the interrupted attempt and any models without a scored result, including two with regional restrictions.

These timings cover a single pass through four Python tasks. The [Radius report](hosted-models-radius) used pi and also covered app builds. The two reports measure different setups.
