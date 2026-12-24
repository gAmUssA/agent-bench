# Inkling 2 Mini with OpenCode on oMLX

December 24, 2026 · Mac Studio M5 Max · 64 GB · OpenCode 2.6.7 · oMLX 0.8.9

**For Kafka Consumer, set Inkling’s reasoning effort to medium.** OpenCode solved none of the three default attempts and all three medium attempts. Low was faster, but one submission mishandled a callback after a partition changed owners.

| Kafka effort | Run 1 | Run 2 | Run 3 | Median | Solved | Hidden | Responses at limit |
|---|---:|---:|---:|---:|---:|---:|---:|
| Default | 570s | 548s | 1082s | 570s | 0/3 | 3/27 | 12 |
| Medium | 155s | 160s | 492s | 160s | 3/3 | 27/27 | 2 |
| Low | 71s | 91s | 82s | 82s | 2/3 | 26/27 | 0 |

[All 29 OpenCode trials (CSV)](../reports/inkling-opencode/trials.csv) · [Medium profile (JSON)](../reports/inkling-opencode/inkling.json)

## How OpenCode compared with pi

The table uses each harness’s original runs with Inkling 2 Mini and DSpark. I tested medium and low only on Kafka. The hard suite includes Production Incident, Double Booking and Kafka Consumer.

| Suite | Harness | Solved | Hidden | Round times (s) | Median |
|---|---|---:|---:|---|---:|
| Python | OpenCode | 14/14 | 84/84 | 300, 345, 287 | 300s |
| Python | pi | 14/14 | 84/84 | 238, 196, 205 | 205s |
| Hard | OpenCode | 6/9 | 48/72 | 860, 820, 1387 | 860s |
| Hard | pi | 8/9 | 71/72 | 287, 300, 340 | 300s |

OpenCode took 5m 00s on the median Python round, 1m 35s longer than pi. Both solved Production Incident and Double Booking in every round. OpenCode’s hard-suite times include all three failed Kafka attempts.

## What changed on Kafka

I changed one option on the local Inkling model in OpenCode, `reasoning_effort`. The model’s chat template uses high effort when the request leaves it out. I kept the prompt, tools, tests, 262,144-token context, 16,384-token response cap and 20-minute task timeout fixed.

All three default runs ended with `output-limit`. In each run, Inkling spent 16,382 of 16,384 tokens on reasoning in the final response and both continuations. In the third run, earlier interruptions led to more tool calls and a total of six capped responses. The Java code stayed unchanged in all three attempts. The starting code passes one visible and one hidden check, which explains the three hidden passes.

At **medium** effort, two attempts finished without reaching the cap. The third hit it twice, then recovered and passed in 8m 12s. At **low** effort every attempt finished in under 100 seconds, but one missed `test_stale_callbacks`. That test checks whether the consumer ignores a completion from a previous partition assignment.

## Try the medium profile

[Download inkling.json](../reports/inkling-opencode/inkling.json) and save it in Downloads. With the keyless oMLX proxy running on `127.0.0.1:18000`, start OpenCode in your project with this command.

```sh
OPENCODE_CONFIG="$HOME/Downloads/inkling.json" opencode --standalone
```

The profile selects local Inkling for the main and small model in this process. It contains no credentials. Launch OpenCode normally to return to your usual settings. I checked the profile with a local request from both OpenCode 2.5.1 and 2.6.7. All scored runs used 2.6.7 in a separate home directory with only oMLX enabled. They used no OpenCode Go quota.

## How I checked the results

I ran the [seven tasks](https://github.com/gAmUssA/agent-bench/tree/552e8503344191d512e84f561f5b59282909c818/agent-bench/tasks) in fresh sandboxes for three rounds, then added two extra Shop trials. The extra attempts count toward accuracy and the Shop median. Suite times sum the tasks within each complete round before taking the median. They include tool calls and exclude warm-up and grading.

After the first two default rounds, I ran Kafka three times on medium and three times on low, then resumed the default runs. I kept those six retests separate. I checked the provider and model in the OpenCode session records and replayed every submission against fresh tests. The Kafka exercise uses an offline Java driver. The Mac recorded zero new swap-outs across the 29 trials.

The [pi Python runs](omlx-0-8-9) and [pi hard tasks](agentic-hard) ran earlier on the same Mac with the same Inkling checkpoint and DSpark. The harnesses used different prompts and tools. These timings compare the observed runs. Three attempts per effort level on one task leave uncertainty about how often the cap will recur elsewhere.
