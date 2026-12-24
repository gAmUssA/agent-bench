# Inkling 2 Mini on three harder coding tasks

December 24, 2026 · Mac Studio M5 Max · 64 GB · pi 1.11.0 · oMLX 0.8.9

**Inkling solved 8 of 9 trials.** It passed all 39 visible checks and 71/72 hidden checks. The only miss was a Kafka offset after two records finished out of order. I replayed all nine submissions against fresh copies of the tests and reproduced the scores.

| Task | Round 1 | Round 2 | Round 3 | Median | Solved | Hidden |
|---|---:|---:|---:|---:|---:|---:|
| Production Incident | 53s | 56s | 64s | 56s | 3/3 | 18/18 |
| Double Booking | 40s | 98s | 70s | 70s | 3/3 | 27/27 |
| Kafka Consumer | 194s | 146s | 206s | 194s | 2/3 | 26/27 |
| All three | 287s | 300s | 340s | 300s | 8/9 | 71/72 |

[Download nine trials (CSV)](../reports/agentic-hard/trials.csv) · [Task definitions and grading](https://github.com/gAmUssA/agent-bench/blob/9e0ac0af1df7354f1330789e6791006dbb337ed6/agent-bench/tasks/agentic-hard.md)

## Why the Kafka consumer missed one check

In round three the consumer received offsets **3, 9 and 17**. Record 17 finished first, then 3. Record 9 was still pending. The task asks the consumer to store one past the last successful record before the gap. That means **4**. Inkling stored **9**, the offset of the pending record.

The payment balance was correct. The failure in `test_sparse_prefix` concerns the exact offset required by the exercise. The Java 17 test driver replays deliveries offline, so this result tells us little about payment loss on a live broker.

## What the other tasks caught

- **Production Incident** starts with passing tests. The agent has to trace duplicate confirmations after a timeout, fix the retry behavior and write a regression test that fails on the original code and passes after the fix.
- **Double Booking** sends six workers after the same seats in SQLite. The checks cover overselling, transaction rollback, retries and cancellation.

All three Inkling configurations passed every hidden check on the [earlier Python suite](omlx-0-8-9). Here I tried only Inkling with bundled DSpark. The [OpenCode follow-up](inkling-opencode) compares the same tasks and tests three reasoning settings on Kafka.

## Run conditions

Each trial gave `Inkling-2-Mini-oQ4e-mtp` a fresh sandbox, a 262,144-token context, a 16,384-token response limit and 20 minutes. All nine finished without changing the supplied tests. Counts include repeated checks. Times include tool calls and exclude warm-up and grading. Local work on Settings Lab overlapped these runs, so treat the times as approximate.

## Settings Lab, the SwiftUI reference app

WeatherApp remains the default SwiftUI task. [Settings Lab](https://github.com/gAmUssA/agent-bench/tree/9e0ac0af1df7354f1330789e6791006dbb337ed6/agent-bench/settings) adds an optional challenge to reproduce the macOS System Settings interface. **These screenshots show the reference app. No model submissions have been scored yet.**

The reference has 12 panes and simulates changes inside the app. I tested resizing to 800 × 620, switching appearance, searching for volume and returning to the Sound pane to check that the slider kept its value. The app targets macOS 26 and ran on macOS 27.0.1.

[![Settings Lab reference window at compact size](images/settings-lab/compact.png)](images/settings-lab/compact.png)

[![Settings Lab reference app in dark mode](images/settings-lab/dark.png)](images/settings-lab/dark.png)

[Full window](images/settings-lab/gate.png) · [Sound controls](images/settings-lab/sound.png)
