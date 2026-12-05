# Weather-app contest: nine setups (2026-11-24, Qwen4 added 2026-12-05)

The same model (Inkling 2 Mini), the same prompt and the same coding harness (pi), served by three engines: the two fastest
from the [setup comparison](inkling-2-mini-m5-max-studio) plus inferd, added afterwards. Each one is asked to build a native macOS weather app,
alone, with nothing else running. Three cloud models were added afterwards as reference points: Sonnet 5.5 in Claude Code (`claude -p`), and Ember-1 and DeepSeek V4.1 Flash on the Fireworks API, both in pi. They are different models, so they are yardsticks rather than engine results. Results are one run per setup on one machine; see the disclaimer on the [home page](../).

## The task

The prompt ([`prompt.txt`](https://github.com/gAmUssA/agent-bench/blob/main/agent-bench/weather/prompt.txt)) asks for a
SwiftUI app built with SwiftPM: Open-Meteo geocoding and forecast, Berlin in °C by default, a 7-day forecast with weekday
names, a city search field, error handling, and a polished look in light and dark.

The harness does not stop until the app works. A supervisor reruns `pi -p` (resuming the same session) until a
deterministic gate passes, up to 12 rounds or 3 hours. The gate builds the package, launches the executable, screenshots
its window, reads the text with Vision OCR and passes only when the window shows Berlin's live temperature
(within 1.5 °C of Open-Meteo) and at least 5 weekday names. When it fails, its message goes back to the model as the next prompt.

Runs were sequential: all other servers and harnesses were stopped before each engine started.

## Results

| | Flint | MTPLX | inferd | Qwen4 4-bit | Qwen4 oQ4e (oMLX) | Qwen4 nvfp4 (Ollama) | Sonnet 5.5 | Ember-1 | DeepSeek V4.1 Flash |
|---|---|---|---|---|---|---|---|---|---|
| Model and harness | Inkling 2 Mini, pi | Inkling 2 Mini, pi | Inkling 2 Mini, pi | Qwen4-35B-A3B 4-bit, pi | Qwen4-35B-A3B oQ4e-mtp, pi | Qwen4-35B-A3B nvfp4, pi | Sonnet 5.5, Claude Code | Ember-1, pi | DeepSeek V4.1 Flash, pi |
| Where it runs | Local (Flint) | Local (MTPLX) | Local (inferd) | Local (oMLX) | Local (oMLX) | Local (Ollama) | Cloud (Anthropic API) | Cloud (Fireworks API) | Cloud (Fireworks API) |
| Gate | passed | passed | passed | passed | passed | passed | passed | passed | passed |
| Rounds needed | 3 | 1 | 1 | 2 | 1 | 1 | 1 | 1 | 1 |
| Wall time | 2750 s (46 min) | 720 s (12 min) | 2007 s (33 min) | 652 s (11 min) | 685 s (11 min) | 448 s (7 min) | 75 s | 175 s (3 min) | 440 s (7 min) |
| Model turns | 165 | 71 | 107 | 16 | 88 | 29 | 10 | 26 | 57 |
| Tool calls | 183 | 70 | 107 | 16 | 94 | 32 | 6 | 27 | 68 |
| Output tokens | 96,846 | 41,220 | 63,030 | 61,597 | 35,691 | 14,197 | 8,694 | 8,499 | 35,784 |
| Swift code written | 532 lines, 4 files | 846 lines, 6 files | 652 lines | 521 lines, 3 files | 621 lines, 5 files | 535 lines, 5 files | 316 lines, 4 files | 555 lines | 859 lines |
| **Cost of the run** | **$0** (local) | **$0** (local) | **$0** (local) | **$0** (local) | **$0** (local) | **$0** (local) | **$0.12** | **$0.35** | **$0.08** |

Flint's first round ended with a window that showed one weekday name, its second with four. The gate's message named the
miss, and round 3 fixed it. Qwen4 4-bit's first round ended with no `Package.swift` in the project, and round 2 produced the package and passed. Every other setup passed on the first round.

## Cost

Local runs cost nothing in API fees; the electricity the Mac used is not counted. Sonnet 5.5's figure is the total Claude Code reported for the session. The Fireworks figures are pi's accounting from each model's listed per-token price at the time of the run. Both count one session of one run, so treat them as an order of magnitude.

## What each one built

<div class="shots">
<figure><img src="../assets/weather/flint.png" alt="Weather app built with Flint: search field, Berlin 3 degrees overcast, four stat tiles, seven forecast rows" loading="lazy"><figcaption>Flint: functional, plain, gray background.</figcaption></figure>
<figure><img src="../assets/weather/mtplx.png" alt="Weather app built with MTPLX: header, hero card with Berlin 3 degrees, three stat tiles, seven forecast rows with temperature range bars" loading="lazy"><figcaption>MTPLX: header, hero card, range bars.</figcaption></figure>
<figure><img src="../assets/weather/inferd.png" alt="Weather app built with inferd: search field, Berlin 5 degrees overcast on a blue hero card, three stat tiles, seven forecast rows with range bars" loading="lazy"><figcaption>inferd: blue hero card, range bars.</figcaption></figure>
<figure><img src="../assets/weather/qwen4-4bit.png" alt="Weather app built with Qwen4 4-bit: search field, Berlin minus 1 degrees overcast, wind and humidity, seven forecast rows with high and low temperatures and no range bars" loading="lazy"><figcaption>Qwen4 4-bit: plain, no range bars, weather icons missing in most rows.</figcaption></figure>
<figure><img src="../assets/weather/qwen4-oq4e.png" alt="Weather app built with Qwen4 oQ4e: search field, a card with Berlin minus 1 degrees overcast and wind, a seven-day list with snow, fog and rain and high and low temperatures" loading="lazy"><figcaption>Qwen4 oQ4e (oMLX): two cards, condition text per day.</figcaption></figure>
<figure><img src="../assets/weather/qwen4-ollama.png" alt="Weather app built with Qwen4 nvfp4 on Ollama: Berlin minus 1 degrees snow with a snow cloud icon, wind, a seven-day list with conditions" loading="lazy"><figcaption>Qwen4 nvfp4 (Ollama): snow icon, a Today row, condition text.</figcaption></figure>
<figure><img src="../assets/weather/sonnet.png" alt="Weather app built with Sonnet 5.5: search field, Berlin 3 degrees overcast on a glass card, seven forecast rows with conditions" loading="lazy"><figcaption>Sonnet 5.5: glass cards, conditions per day.</figcaption></figure>
<figure><img src="../assets/weather/ember.png" alt="Weather app built with Ember-1: Berlin 3 degrees overcast with a seven-day list and temperature range bars" loading="lazy"><figcaption>Ember-1: compact list with range bars.</figcaption></figure>
<figure><img src="../assets/weather/deepseek.png" alt="Weather app built with DeepSeek V4.1 Flash: header, hero card with Berlin 3 degrees, three stat tiles, seven-day forecast cards with conditions" loading="lazy"><figcaption>DeepSeek V4.1 Flash: hero card and day cards.</figcaption></figure>
</div>

Five show Berlin at 3 °C; inferd ran later the same day and shows 5 °C, and the three Qwen4 runs ran days later and show −1 °C. Each matched Open-Meteo at its own gate time. I did not exercise the city search in any of the apps:
driving it needs UI scripting, which was not enabled. The gate checks only the default view, so treat search as unverified.

## Supervisor log, Flint

```
06:10:35 round 1: pi -p (timeout 2700s)
06:43:45 round 1: pi exited 0
06:43:59 gate failed: the window shows 1 distinct weekday name; at least 5 required
06:43:59 round 2
06:49:07 round 2: pi exited 0
06:49:19 gate failed: the window shows 4 distinct weekday names; at least 5 required
06:49:19 round 3
06:56:12 round 3: pi exited 0
06:56:25 gate passed: 7 weekday names, live temperature near 2.7 C
06:56:25 result: passed after 3 rounds, 2750 s
```

## Next contest

The same setups (inferd included) also built a mobile [Flappy Bird game](flappy-bird-contest), with playable pages.

## Caveats

- Qwen4 (Qwen4-35B-A3B, 4-bit text build) is a different model from the Inkling rows, served by oMLX 0.8.5, so it is a model result, not an engine comparison. Its first weather attempt was thrown away: the oMLX server dropped out after round 1 and the other 11 rounds exited at once with no output. The row is the rerun.
- Qwen4 3-bit (24 GB) failed this contest twice, at output caps of 16k and 32k: 12 rounds each (2142 s and 8137 s) and the gate never found a `Package.swift`. It is not in the table. I did not establish whether the cause is the quantisation or oMLX's tool-call handling.
- The oMLX memory ceiling was raised for these runs (custom 44 GB). The `oQ4e-mtp` build needs `trust_remote_code`, which I enabled for that one model in oMLX; it executes the model's own Python code. The Ollama run used `qwen4:35b-a3b-nvfp4` with a 64k context (Ollama 0.40.21) and a single-run time, so its speed against oMLX is not a clean engine comparison: it is a different quantisation (nvfp4, 33 GB) on a different runtime.

- inferd ran after the others, with its own settings (2 agents, 64k context, DFlash2 drafter), and I did not compare swap use with the earlier runs, so its time against MTPLX is not a clean engine comparison.
- One run per engine. Model runs vary; three or more runs are needed before ranking anyone on this.
- The machine had about 17 to 26 GB of swap in use during the contest (see the [setup comparison](inkling-2-mini-m5-max-studio)), which can lengthen wall times.
- Look quality is my reading of two screenshots, not a measurement. Rounds, turns and tokens are counted.
- Re-run it yourself: [`agent-bench/weather/contest.sh`](https://github.com/gAmUssA/agent-bench/blob/main/agent-bench/weather/contest.sh).
