# Inkling and Qwen4 on oMLX 0.8.9

December 23–24, 2026 · Mac Studio M5 Max · 64 GB · macOS 27.0.1 · pi 1.11.0

**I’d keep Inkling 2 Mini with bundled DSpark for daily coding.** All three Inkling setups solved every trial. DFlash2 generated tokens 23% faster on a short prompt, but DSpark and DFlash2 each won six head-to-head coding trials and tied twice.

**For Qwen4, I’d enable DFlash2.** The median time for four tasks fell from 6m 03s to 3m 27s. Both setups missed the same lowercase SKU check. Memory pressure varied enough that I’d treat the 43% reduction as an observation from this Mac.

## Four Python tasks, 70 trials

| Model and setup | Solved | Hidden | Three rounds (s) | Median | Decode (tokens/s) |
|---|---:|---:|---|---:|---:|
| Inkling · DSpark | 14/14 | 84/84 | 238, 196, 205 | 3m 25s | 111.1 |
| Inkling · DFlash2 | 14/14 | 84/84 | 188, 208, 237 | 3m 28s | 136.7 |
| Inkling · DSpark + LoopCD | 14/14 | 84/84 | 252, 223, 239 | 3m 59s | 103.3 |
| Qwen4 · DFlash2 on | 13/14 | 83/84 | 256, 167, 207 | 3m 27s | 260.7 |
| Qwen4 · DFlash2 off | 13/14 | 83/84 | 334, 474, 363 | 6m 03s | 112.9 |

Each setup ran Ledger, Shop, Planner and Monorepo three times, then Shop twice more. The suite median uses the three complete rounds. Scores and per-task medians include the extra Shop trials. Every setup passed 109/109 visible checks. No submission changed the supplied tests.

[Inkling trials (CSV)](../reports/omlx-0-8-9/inkling.csv) · [Qwen4 trials (CSV)](../reports/omlx-0-8-9/qwen4.csv) · [Task sources](https://github.com/gAmUssA/agent-bench/tree/04854ea83fa5553bd17ad6a50a5dae1dab0a4620/agent-bench/tasks)

## Where the time went

| Median per task | Ledger | Shop | Planner | Monorepo |
|---|---:|---:|---:|---:|
| Inkling · DSpark | 22s | 64s | 82s | 28s |
| Inkling · DFlash2 | 18s | 64s | 105s | 37s |
| Inkling · DSpark + LoopCD | 24s | 73s | 99s | 40s |
| Qwen4 · DFlash2 on | 17s | 52s | 85s | 24s |
| Qwen4 · DFlash2 off | 30s | 104s | 177s | 67s |

Inkling with DFlash2 saved 24 seconds in total across all 14 trials, yet took three seconds longer on the median four-task round. The two measures answer different questions, and neither gives a clear winner. DSpark alone beat DSpark with LoopCD in 12 of 14 paired trials.

Qwen4 with DFlash2 cut the Planner median by 92 seconds. Both Qwen4 profiles failed `test_rules_with_lowercase_skus` on the fourth Shop trial. All other hidden checks passed.

## What changed between runs

**Inkling 2 Mini** used `Inkling-2-Mini-oQ4e-mtp` with a 262,144-token context and 16,384-token response limit. I ran the profiles in table order, each with a fresh prompt cache. DFlash2 replaced the bundled draft with IncoAI’s 4-bit draft, group size 64. LoopCD kept DSpark and skipped thinking blocks. System-wide swap-outs were about 0, 577 and 684 MiB respectively.

**Qwen4** used `Qwen4-35B-A3B-oQ4e-mtp` with a 65,536-token context, 32,768-token response limit, prefix caching and PLE offload. Native MTP was off in both runs. I tested RadixArk’s 4-bit DFlash2 draft first. Another server loaded Inkling during its third round and kept it resident through the extra Shop trials. System-wide swap-outs totaled 17,304 MiB with DFlash2 and 2,169 MiB without it. Those totals include warm-up and other apps.

**Decode speed** comes from separate fixed-prompt measurements. Each median uses five warm generations of 400 tokens. Most tokens went to reasoning. That gives limited evidence about LoopCD’s effect on code. The Qwen4 [timings CSV](../reports/omlx-0-8-9/qwen4-timings.csv) also includes separate cache and rename tests.

| Inkling decode (tokens/s) | 1 | 2 | 3 | 4 | 5 |
|---|---:|---:|---:|---:|---:|
| DSpark | 107.5 | 112.7 | 113.2 | 111.1 | 106.9 |
| DFlash2 | 150.5 | 149.7 | 136.7 | 133.4 | 133.9 |
| DSpark + LoopCD | 103.3 | 102.2 | 98.1 | 104.1 | 104.5 |

Three rounds on one Mac leave little room to interpret small timing differences. To see where Inkling still makes mistakes, read the [Production Incident, Double Booking and Kafka Consumer results](agentic-hard). The [pi versus OpenCode comparison](pi-vs-opencode) used an earlier setup.
