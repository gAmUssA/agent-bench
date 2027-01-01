# OpenCode with and without two helpers

1 January 2027 · M5 Max · 64 GB · oMLX 0.8.10.dev1 · OpenCode 2.6.7

**I’d keep Inkling solo.** It passed 8 of 9 attempts on its own and 7 of 9 with help. Across the seven attempts that both setups passed, two helpers saved Inkling a total of four seconds.

Qwen4 went the other way, from 7/9 solo to 8/9 with help. **GPT-6 Luna with two local Inkling helpers passed all nine.** I didn’t run Luna alone, so I can’t tell how much credit the helpers deserve.

[Attempt data (CSV)](../reports/opencode-teams/trials.csv) · [Session data (CSV)](../reports/opencode-teams/sessions.csv)

## About this test

I gave each setup five minutes per fix. In each of three rounds, I ran the same [three tasks](https://github.com/gAmUssA/agent-bench/tree/6333c10da7ea0340361fc18f65499b09ec3d3a16/agent-bench/tasks) in a different order. I also varied which setup went first. All 45 attempts ran on the same Mac Studio.

| Task | Bug | Checks |
|---|---|---:|
| Production Incident | Customers received duplicate order confirmations after a rollout. | 10 |
| Double Booking | Two checkout workers sold the same concert seats. | 14 |
| Kafka Consumer | A consumer applied payments twice after a restart or lost them during a rebalance. | 13 |

### Time on matching fixes

All five setups passed every Production Incident and Double Booking attempt. Kafka accounted for all six misses.

I matched each solo attempt with the team attempt on the same task in the same round. For speed, I counted only pairs where both passed. That keeps a quick failure from looking like a win.

| Model | Pairs that both passed | Solo total | Team total | Team finished first |
|---|---:|---:|---:|---:|
| Inkling 2 Mini | 7 | 742.4 s | 738.6 s | 4 of 7 |
| Qwen4 | 7 | 714.0 s | 763.2 s | 1 of 7 |

On the first Kafka run, Inkling spent 75 seconds waiting for its helpers. The reviewer ran out of time, so only the explorer sent a note. Even with that wait, the team finished in 229 seconds. Inkling took 268 seconds alone.

By round three, Inkling finished Kafka alone in 141 seconds. The team hit five minutes. When I ran the tests on the code it left behind, all 13 passed. The timeout still counts as a miss.

### Kafka retest

My everyday oMLX server loaded another copy of Inkling during Qwen4’s first Kafka pair and Inkling’s second. The Mac wrote 6.5 GiB to swap during Qwen4’s solo attempt. I kept those scores, then ran four extra attempts with the everyday copy out of memory. This time I ran the team first for each model.

| Setup | Original attempt | Retest | Retest swap-outs |
|---|---|---|---:|
| Inkling solo | Timed out | Timed out | 0 MiB |
| Inkling with helpers | Failed tests | Passed in 294 s | 532 MiB |
| Qwen4 solo | Timed out | Passed in 193 s | 0 MiB |
| Qwen4 with helpers | Passed in 238 s | Timed out | 0 MiB |

Qwen4’s one extra pass with helpers came from the pair that reversed on the retest. I wouldn’t change how I use Qwen4 on that evidence. The retests sit outside the 45 attempts above.

[Kafka retest attempts (CSV)](../reports/opencode-teams/retest-trials.csv) · [Kafka retest sessions (CSV)](../reports/opencode-teams/retest-sessions.csv)

### What counted as a pass

Each session started in a fresh workspace with its own OpenCode home. To pass, the lead had to change the target source, leave protected files intact, finish on time and pass every visible and hidden check. I timed OpenCode startup, helper work, inference, tool calls and any tests the agent ran. I excluded model loading, warm-up, subscription checks and [final grading](https://github.com/gAmUssA/agent-bench/blob/6333c10da7ea0340361fc18f65499b09ec3d3a16/agent-bench/tools/matrix_v2.py).

### How the helpers worked

I started two OpenCode sessions at the same time, each with a read-only copy of the broken project. I asked the explorer to trace the failure and suggest a small fix. The reviewer looked for edge cases and suggested regression tests. Only the lead could edit the submission.

I gave each helper up to 75 seconds and set an eight-step limit. I asked for a 120-word note and passed the first 1,600 characters of each completed reply to the lead. The lead had to check the advice, implement the fix and test it in whatever time remained. I set the same 80-step limit for solo agents and leads.

I chose when to ask for help. Two of the 54 helpers ran out of time. Neither sent a note, and the clock kept running. I excluded one setup error before scoring. My driver rejected a tool listing before the lead started, so I corrected the check and restarted that attempt.

### Models and limits

Inkling 2 Mini oQ4e ran with DSpark and medium reasoning. Qwen4 35B A3B oQ4e used DFlash2 with its embedding table on SSD. Both local models had 65,536 context tokens and 16,384 output tokens per response. The isolated oMLX server allowed three simultaneous requests with a 40 GB memory guard. Sessions shared a warm server and its cache. Only one local model ran at a time.

For the hybrid runs I sent the task, the helpers’ notes and the files Luna chose to read to OpenCode Go. I used my Go subscription, enabled only that provider for Luna and checked the model IDs in each OpenCode session database.

### Reading the measurements

To join the two CSV files, match the arm, task and round. A and B are Inkling solo and assisted, C and D are Qwen4 solo and assisted, and E is the hybrid. All times start when the first session launches. I checked the target source for changes about every 100 milliseconds. A helper can make the first tool call. A blank time means I didn’t observe that event.

Token counts come from completed OpenCode steps. They can omit an unfinished response at timeout. Cached input divides cache reads by input tokens plus cache reads and writes, summed across participants. Swap-outs cover the whole machine. A failed attempt can end early, so compare passes before comparing median times.
