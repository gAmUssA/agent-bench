# pi vs OpenCode on Inkling and Qwen4

**I’d keep Inkling 2 Mini with pi for everyday coding.** Inkling passed all 84 hidden checks with either harness, and pi finished first in 13 of 14 paired trials. With Qwen4, I’d switch to OpenCode. It finished first in 11 of 14 pairs and passed three more hidden checks.

21 December 2026 · Mac Studio M5 Max · 64 GiB · oMLX 0.8.7

**[Open the interactive report](../reports/pi-vs-opencode/)** · [All 56 trials (CSV)](../reports/pi-vs-opencode/trials.csv) · [Replay results (CSV)](../reports/pi-vs-opencode/verified.csv)

| Model and harness | Solved | Hidden checks | Median suite |
|---|---:|---:|---:|
| Inkling · pi | 14/14 | 84/84 | 3m 44s |
| Inkling · OpenCode | 14/14 | 84/84 | 5m 42s |
| Qwen4 · pi | 11/14 | 80/84 | 4m 06s |
| Qwen4 · OpenCode | 13/14 | 83/84 | 3m 13s |

Each suite covered Ledger, Shop, Planner and Monorepo. I ran the suite three times per pairing and added two more Shop trials to check discount handling. The extra trials count toward accuracy and per-task medians. Only the three complete suites count toward the median suite time.

## Where the time went

Inkling finished Shop in a median of 56 seconds with pi and 96 seconds with OpenCode. On Planner, Qwen4 took 114 seconds with pi and 67 seconds with OpenCode. Select the screenshot to see the full-size charts.

[![Report showing all four scores and median times for each task](images/pi-vs-opencode/report.png)](images/pi-vs-opencode/report.png)

On Inkling’s first Planner attempt with OpenCode, a single response used all 16,384 tokens. Of those, 16,381 went to reasoning. OpenCode continued automatically and Inkling passed in 372 seconds. The next two attempts took 132 and 136 seconds.

The two models used OpenCode’s twelve tools differently. Inkling chose the shell for all 128 calls. Qwen4 used the dedicated read and edit tools 137 times and the shell 54 times. With OpenCode, Qwen4 generated 43,371 reasoning tokens across the 14 trials, down from 64,338 with pi. The [report](../reports/pi-vs-opencode/) breaks down input size, turns, tool calls and output tokens.

## The bug the visible tests missed

Every pairing passed 109/109 visible checks. All four unsuccessful attempts involved Qwen4 and Shop. On the first attempt with each harness, a lowercase product ID caused the checkout to charge 900 cents instead of 450. A second pi attempt also missed a mixed-case bundle discount. I reproduced every result by running fresh copies of the tests against all 56 saved solutions.

[![Four Qwen4 Shop misses, three with pi and one with OpenCode](images/pi-vs-opencode/shop.png)](images/pi-vs-opencode/shop.png)

To reproduce this view, [open the trial table](../reports/pi-vs-opencode/#attempts), select **Qwen4** and **Shop**, then check **Misses only**.

## The run in Rex

I ran one trial at a time, alternated which harness started each task and warmed each pairing before timing. The scoreboard below shows the final screen from Rex’s HTML export. Times include retries and unsuccessful attempts. They exclude model loading, warmup and grading.

[![Final Rex scoreboard with 56 completed trials, tool counts and median timings](images/pi-vs-opencode/rex.png)](images/pi-vs-opencode/rex.png)

Both [pi 1.11.0](https://github.com/earendil-works/pi/releases/tag/v1.11.0) and [OpenCode 2.6.6](https://github.com/anomalyco/opencode/releases/tag/v2.6.6) used the same [task fixtures](https://github.com/gAmUssA/agent-bench/tree/199a9b7ef487ff76898e217c1835ecfc51019e31/agent-bench/tasks) and local oQ4e builds. Each attempt had a fresh workspace and a 20-minute limit. One Inkling run with OpenCode recovered after the sandbox denied access to the system temporary directory. The clock kept running.

These are small samples with repeated tests. The harnesses differed in prompts, tool choices and reasoning settings, so the results can’t tell us which feature caused a speedup. The [earlier oMLX comparison](omlx-0-8-7) used pi 1.10.0 and a separate set of runs.
