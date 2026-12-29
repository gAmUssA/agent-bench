# oMLX 0.8.10.dev1 on a 64 GB M5 Max

December 29, 2026 · Mac Studio · macOS 27.0.1 · OpenCode 2.6.7

**I’d keep Inkling 2 Mini for daily coding.** Inkling and Muse Glimmer 1.5 both solved all seven tasks on dev1. Each passed 9/9 attempts on the three hardest tasks across three rounds. Inkling had the lower median time on all three.

**Qwen4 benefited most under concurrency.** Four simultaneous requests rose from 240 to 307 output tokens/s in total. With one request, the rate fell from 142 to 134. For Inkling, neither workload got faster.

[56 OpenCode trials (CSV)](../reports/omlx-0-8-10-dev1/trials.csv) · [12 hard-task retests (CSV)](../reports/omlx-0-8-10-dev1/retests.csv) · [84 speed measurements (CSV)](../reports/omlx-0-8-10-dev1/speed.csv)

## About this test

We gave six models the same four Python repositories and three harder fixes. Each had five minutes per task. We also ran our two local leaders on stable oMLX 0.8.9 with the same OpenCode harness, tasks and limits.

### Inkling and Muse on the hard tasks

Muse finished the first seven tasks in 10m 13s and Inkling in 11m 24s. Most of the gap came from Kafka Consumer, where Muse saved 61 seconds. We picked the two perfect scorers for two additional rounds on the three hard tasks, alternating which model went first. Inkling finished all six follow-up attempts faster.

| Task | Inkling · 3 runs (s) | Median | Muse · 3 runs (s) | Median |
|---|---|---:|---|---:|
| Production Incident | 56, 48, 59 | 56 s | 79, 93, 85 | 85 s |
| Double Booking | 73, 60, 44 | 60 s | 108, 112, 108 | 108 s |
| Kafka Consumer | 223, 162, 144 | 162 s | 162, 203, 192 | 192 s |

These results include the original attempt in each row. The seven-task chart and totals use the first round only, so every model has the same number of opportunities.

### All seven tasks

| Model | oMLX | Passed | Total time | Passed after timeout |
|---|---|---:|---:|---:|
| Muse Glimmer 1.5 | 0.8.10.dev1 | 7/7 | 613.0 s | 0 |
| Inkling 2 Mini | 0.8.10.dev1 | 7/7 | 684.2 s | 0 |
| Qwen4 | 0.8.10.dev1 | 5/7 | 547.8 s | 1 |
| Qwen3.6 | 0.8.10.dev1 | 4/7 | 768.9 s | 1 |
| NemoChonk Nano | 0.8.10.dev1 | 4/7 | 1557.5 s | 3 |
| Gemma 4 | 0.8.10.dev1 | 1/7 | 1596.4 s | 1 |
| Inkling 2 Mini | 0.8.9 | 6/7 | 644.3 s | 0 |
| Qwen4 | 0.8.9 | 5/7 | 625.4 s | 0 |

**Qwen4 saved 34 seconds on the five tasks it solved on both builds.** Those tasks took 263 seconds on stable and 229 on dev1. Both versions missed the same two Shop checks for discounts and lowercase product codes. Both timed out on Kafka.

**Inkling solved one more task on dev1.** On stable it chose the wrong evidence in Production Incident. On the six shared passes, Inkling took 538 seconds on stable and 629 on dev1. The dev1 run coincided with about 5.6 GiB of system swap-outs, compared with 0.6 GiB on stable and 0.3 GiB during Muse’s first round. Other apps were running. We cannot isolate a version effect from that difference.

## What was on disk at five minutes?

We separately graded copies of every timed-out workspace without letting the agent make further edits. Six of the ten passed. The original scores still require a clean finish within the limit. The final CSV column, `timeout_grade`, records the extra checks.

- **NemoChonk Nano** had working code for Planner, Double Booking and Kafka when the clock ran out. With those three submissions, the saved code passed all seven tasks. Its four on-time passes took more than ten minutes combined.
- **Qwen4** had a passing Kafka fix on dev1. On stable it reached the limit without changing the consumer.
- **Qwen3.6** solved Planner but OpenCode was waiting on a background unit-test command at the deadline. The submitted Double Booking and Kafka fixes failed tests.
- **Gemma 4** had a passing Kafka fix. Its other three timed-out submissions still failed checks.

## Where the speed gains showed up

The [release notes](https://github.com/jundot/omlx/releases/tag/v0.8.10.dev1) report a 23% throughput gain for four concurrent Qwen4 requests on an M5 Max. We saw 28%. Muse gained 21.5% on one coding request and 5.2% on four. Qwen3.6 led the single-request test at 196 tokens/s on dev1 and finished four of seven tasks successfully.

| Workload | 0.8.9 | 0.8.10.dev1 | Change |
|---|---:|---:|---:|
| Qwen4 · four requests | 240.43 | 307.42 | +27.9% |
| Muse Glimmer 1.5 · four requests | 164.44 | 172.98 | +5.2% |
| Inkling 2 Mini · four requests | 145.32 | 140.23 | −3.5% |
| Qwen3.6 · one request | 202.18 | 196.06 | −3.0% |
| Qwen4 · one request | 141.89 | 134.48 | −5.2% |
| Muse Glimmer 1.5 · one request | 62.86 | 76.35 | +21.5% |
| Inkling 2 Mini · one request | 76.21 | 63.59 | −16.6% |
| NemoChonk Nano · one request | 27.38 | 33.30 | +21.6% |
| Gemma 4 · one request | 27.14 | 27.53 | +1.4% |

### Long prompts

Each pair reads **0.8.9 → 0.8.10.dev1**. Prefill measures how fast the model processes the input. Decode measures how fast it writes after the first token. Both rates use tokens per second.

| Model | Input tokens | Prefill | First token (s) | Decode |
|---|---:|---:|---:|---:|
| Qwen4 | 32,744 | 5,635 → 6,160 | 5.81 → 5.32 | 87.2 → 127.1 |
| Muse Glimmer 1.5 | 16,474 | 1,091 → 1,076 | 15.10 → 15.31 | 54.7 → 77.2 |
| NemoChonk Nano | 16,587 | 1,157 → 775 | 14.34 → 21.40 | 28.3 → 34.2 |
| Qwen3.6 | 4,082 | 6,581 → 6,725 | 0.62 → 0.61 | 179.3 → 195.5 |
| Gemma 4 | 24,535 | 751 → 752 | 32.67 → 32.63 | 17.2 → 23.7 |

Muse’s 41% decode gain matched the M5 Max figure in the release. The wait for its first token stayed around 15 seconds. Gemma gained 38% after a 24K prompt. Nano generated faster once it started, but the wait for its first token grew by seven seconds. The release’s 16.6K Nano result used the Full Speed long-prompt setting. We kept the server defaults for long prompts.

## What we measured

The [oMLX release notes](https://github.com/jundot/omlx/releases/tag/v0.8.10.dev1) include several Macs and workloads. The M5 Max numbers are the closest comparison. Our scripts used different prompts and measured elapsed time at the client. The release used fixed output for Qwen4. We let the models write code. Even at temperature zero the two Qwen4 versions produced different responses.

### Coding tasks

We used OpenCode 2.6.7 and the [v2 task runner and graders](https://github.com/gAmUssA/agent-bench/blob/627dca7f784ab95945525948238e1b5713ee030c/agent-bench/tools/matrix_v2.py) for the seven [repository tasks](https://github.com/gAmUssA/agent-bench/tree/627dca7f784ab95945525948238e1b5713ee030c/agent-bench/tasks). We ran each model once per task with a fresh workspace and OpenCode home. Inkling used medium reasoning effort, following the [Kafka retest](inkling-opencode). The other models used their defaults.

Each attempt had 300 seconds, 80 steps, a 65,536-token context and up to 16,384 output tokens per response. The clock includes OpenCode and its tools. It excludes loading, warm-up and final grading. A pass required a changed solution, intact protected files and every expected test passing. All attempts count, including timeouts. The [40-task comparison](opencode-matrix) has a different protocol and a longer budget.

The time comparison is most useful on tasks both versions passed. A failed attempt can be short because the agent stopped before editing a file. One run per task cannot establish a small quality difference or a reliable win rate.

### Speed probes

We used a dedicated loopback server, four request slots, a 40 GB memory guard and one model at a time. We sent non-streaming requests to `/v1/chat/completions` with `X-oMLX-Cache: off`. We excluded warm-ups, then took the median of three batches per workload. The downloadable speed file includes each batch. Each model ran on the same weights and draft settings across versions.

The short prompt asked for a Python interval tree. Four simultaneous requests added a Java LRU cache, TypeScript CSV parser and Go migration runner. Each response could generate up to 256 tokens. Each batch rate divides the sum of output tokens by the time until the last request finished. This includes prompt processing, reasoning tokens and local HTTP overhead. The long-prompt table uses oMLX’s separate prompt and generation counters.

Long prompts prepend repetitions of ` data` to the Python request. They measure processing speed on a synthetic input. They do not test retrieval or comprehension. Qwen4 and Qwen3.6 had a 64-token output cap for the prefill probes. The other long requests allowed 256 tokens. Muse used temperature 1, top-p 0.95 and top-k 64. The other speed probes used temperature zero.

### Weights and memory

| Model | Checkpoint and acceleration |
|---|---|
| Inkling 2 Mini | [oQ4e](https://huggingface.co/mlx-community/Inkling-2-Mini-oQ4e-mtp/tree/3eea042751cd296b7266628a8342c1749242e1fe), bundled DSpark |
| Qwen4 | [35B A3B oQ4e](https://huggingface.co/mlx-community/Qwen4-35B-A3B-oQ4e-mtp/tree/1818a053e7a73515b84be7661dd628c4db7e375f), [DFlash2](https://huggingface.co/RadixArk/Qwen4-35B-A3B-Dflash2/tree/cb9d9b21871526620506c9a6fb4d3f5ffff1bdc7), PLE on SSD |
| Muse Glimmer 1.5 | [30B oQ4e](https://huggingface.co/mlx-community/Muse-Glimmer-1.5-30B-oQ4e/tree/a1db109ecb5c61a0d95db69aa093311d5c7a0165), [Meta assistant](https://huggingface.co/meta-models/Muse-Glimmer-1.5-30B-assistant/tree/f8417c127ef82fd30337acd210ea2a89c9f9f65c) |
| Qwen3.6 | [35B A3B oQ4e](https://huggingface.co/Jundot/Qwen3.6-35B-A3B-oQ4e-mtp/tree/1238597fa6806fa0d9e957d716104fea8b5808c9), bundled MTP |
| Gemma 4 | [31B IT 4-bit](https://huggingface.co/mlx-community/gemma-4-31b-it-4bit/tree/696d436c404745a59f30e4939a658162b0a9e57f) |
| NemoChonk Nano | [95B A7B Preview oQ3e](https://huggingface.co/mlx-community/NemoChonk-Nano-95B-A7B-Preview-oQ3e-mtp/tree/f5391b326877e7b399250bf833d3970eb7352d98), 50% resident experts with MTP off |

We skipped the larger Flash models. Even the [2-bit Hy4.1](https://huggingface.co/mlx-community/Hy4.1-flash-OptiQ-2bit/tree/b98321f452db1adfc3e73307e40374314d0a0f52) download was about 93 GB. [DeepSeek V4.1 Flash](https://huggingface.co/mlx-community/DeepSeek-V4.1-Flash-1214-oQ4e-ngram-mtp/tree/8dcf1c38117b3cdcc7acbe2602848a732f1af33e) and [NemoChonk Flash](https://huggingface.co/mlx-community/NemoChonk-Flash-422B-A24B-Preview-oQ4e-mtp/tree/c01ffa8780a21de45346f751bc9891bbb5cd7842) would require substantially more offload. We did not test them on this 64 GB machine.

Stable rejected Nano’s first warm-up because it does not allow Lightning MTP with expert offload. We disabled MTP for Nano on both builds before taking measurements. The benchmark used a separate server. The daily oMLX service remained available and reloaded its pinned Inkling model during the first Muse round. Both services shared the Mac’s memory. The new models used a shared external SSD. Downloads overlapped some of the early speed probes and finished before the coding tasks.
