# Mistral 5 on a 64 GB Mac

**Nano matched Inkling on all 84 hidden coding checks.** Inkling finished the typical run almost two minutes sooner. Flash loaded from an external SSD and timed out before it made a single tool call.

Mac Studio M5 Max · December 21, 2026 · Local inference

[Play Aurora Post](../demos/flappy/mistral-5-nano/) · [Explore the 3D horse](../demos/horse/mistral-5-nano/) · [Try the Benford visualizer](../demos/benford/mistral-5-nano/)

## WeatherApp

**Berlin loaded. City search failed.** Nano built a SwiftUI app that showed 5°C, overcast skies, wind at 8 km/h and seven days of forecasts. Open-Meteo reported 4.8°C at the comparison check. Select a screenshot to open it at full size.

<div class="app-samples">
<figure><a href="images/mistral-5/weather.png"><img src="images/mistral-5/weather.png" alt="Nano’s Berlin forecast with a city field, a 5°C reading and seven daily rows"></a><figcaption><strong>Nano</strong> · Window export</figcaption></figure>
<figure><a href="images/suite/weather-inkling-oq4e.webp"><img src="images/suite/weather-inkling-oq4e.webp" alt="Inkling 2 Mini’s Berlin weather app"></a><figcaption><strong>Inkling</strong> · December 12</figcaption></figure>
<figure><a href="images/suite/weather-qwen4-oq4e.webp"><img src="images/suite/weather-qwen4-oq4e.webp" alt="Qwen4’s Berlin weather app"></a><figcaption><strong>Qwen4</strong> · December 12</figcaption></figure>
</div>

The first round took 23m 22s through the window check. The release build succeeded and opened a window, but macOS could not capture it. I stopped the retry and reproduced the capture failure on a clean build. **The timed check is inconclusive.** The earlier medians to a verified window were 11m 37s for Inkling and 4m 16s for Qwen4.

For the screenshot, I added a window export to a separate copy of the saved app. The benchmark’s text recognizer found all seven weekdays. A separate test of the app’s city lookup found that searching for Tokyo sent `format=simple`. Open-Meteo returned HTTP 400. The same query with `format=json` returned Tokyo. The screenshot shows the original Berlin view, with no search fix applied.

## Aurora Post

**[Play Aurora Post](../demos/flappy/mistral-5-nano/)** · Tap, click or press Space to fly between the lighthouse beacons. The best score stays in your browser.

<div class="app-samples portrait">
<figure><a href="../demos/flappy/mistral-5-nano/"><img src="images/mistral-5/flight-ready.webp" alt="Play Aurora Post, a folded paper glider carrying an envelope under a crescent moon"></a><figcaption><strong>Ready</strong> · Tap to start</figcaption></figure>
<figure><a href="../demos/flappy/mistral-5-nano/"><img src="images/mistral-5/flight-bot.webp" alt="The glider approaches a gap between two beacons with a score of 13"></a><figcaption><strong>In flight</strong> · The bot scored 13</figcaption></figure>
<figure><a href="../demos/flappy/mistral-5-nano/"><img src="images/mistral-5/flight-over.webp" alt="The glider rests at the waterline with a tap to restart prompt"></a><figcaption><strong>Game over</strong> · No-input test</figcaption></figure>
</div>

Nano passed in one round, **15m 32s**. I changed the [Flappy Bird prompt](https://github.com/gAmUssA/agent-bench/blob/main/agent-bench/flappy/prompt.txt) to ask for a paper glider delivering mail at dusk, original artwork and sound. I kept the same [mobile checks](https://github.com/gAmUssA/agent-bench/blob/main/agent-bench/flappy/gate.py). Chrome ran the single HTML file at 390 × 844, checked that a tap started play, let the glider fall, restarted and flew through the gaps. The last two frames show separate tests.

The earlier [phone game contest](flappy-bird-contest) includes playable entries from other models. With the original prompt, Inkling’s median was 4m 59s and Qwen4’s was 2m 57s.

## The Three.js horse

**[Open Nano’s horse studio](../demos/horse/mistral-5-nano/)** · Drag to orbit, scroll to zoom, or pause the walk to inspect the model.

[![Nano’s chestnut horse on a circular platform with gait and coat controls](images/mistral-5/horse.webp)](../demos/horse/mistral-5-nano/)

The prompt asked for a realistic interactive horse. Nano built a working scene in **6m 21s**. The controls offer four coat colors and a speed slider. The short neck, rounded muzzle and stiff legs give it the look of a toy. On a phone the controls cover part of the front legs. The render check measures whether a canvas draws a scene. It cannot judge anatomy.

<div class="app-samples">
<figure><a href="images/horse/omlx-087-inkling.png"><img src="images/horse/omlx-087-inkling.png" alt="Inkling’s long-muzzled horse in a forest clearing"></a><figcaption><strong>Inkling</strong> · 12m 01s</figcaption></figure>
<figure><a href="images/horse/omlx-087-qwen4.png"><img src="images/horse/omlx-087-qwen4.png" alt="Qwen4’s segmented horse on a grass field"></a><figcaption><strong>Qwen4</strong> · 6m 45s</figcaption></figure>
</div>

All three used the [same horse prompt](https://github.com/gAmUssA/agent-bench/blob/main/agent-bench/horse/prompt.txt). A local memory guard stopped Nano’s first attempt after 138 seconds, before it wrote a page. The time above covers the fresh attempt with no correction round. For static hosting I replaced Vite’s asset loading with relative paths and a pinned Three.js 0.177.0 import map. The hosted version loads Three.js and fonts over the network.

## Benford’s law

**[Try the browser visualizer](../demos/benford/mistral-5-nano/)** · Switch between the two samples and watch how often 1 appears as the first digit. Under Benford’s law, it should appear about 30% of the time.

Nano’s single-file version passed all six data checks in one round, **4m 55s**. The Rust version passed the same six checks and a million-number API test in **14m 56s**. The live demo calculates everything in your browser. The Rust server ran locally for the benchmark.

<div class="app-samples">
<figure><a href="images/mistral-5/benford.webp"><img src="images/mistral-5/benford.webp" alt="Blue bars meeting an orange curve for the 5,000-value Benford sample"></a><figcaption><strong>Nano</strong> · Browser calculations</figcaption></figure>
<figure><a href="images/mistral-5/benford-rust.webp"><img src="images/mistral-5/benford-rust.webp" alt="The Rust version displays the distribution, chi-square and mean absolute deviation"></a><figcaption><strong>Nano</strong> · Rust backend</figcaption></figure>
</div>

## Time to a working app

Times include the automated check. Each Nano time comes from a single successful run. Inkling and Qwen4 show the median of three earlier runs, except for the horse, where each time comes from one successful run.

| App | Nano | Inkling | Qwen4 |
|---|---:|---:|---:|
| WeatherApp | Inconclusive | 11m 37s | 4m 16s |
| Phone game¹ | 15m 32s | 4m 59s | 2m 57s |
| Three.js horse² | 6m 21s | 12m 01s | 6m 45s |
| Benford in the browser | 4m 55s | 2m 50s | 2m 22s |
| Benford with Rust | 14m 56s | 6m 20s | 29m 30s |

¹ Nano received the paper-glider variation. ² Nano’s time excludes the interrupted attempt. These small samples don’t establish a speed ranking.

## Coding results

Nano passed all 14 coding trials. Inkling did the same in fewer turns and finished the typical four-task run **1 minute 57 seconds sooner**. Qwen4 missed two Shop discount cases in one of its five attempts.

| Local model | Solved | Hidden checks | Median run | Tokens/s |
|---|---:|---:|---:|---:|
| Inkling 2 Mini | 14/14 | 84/84 | 3m 12s | 115.6 |
| Qwen4 35B | 13/14 | 82/84 | 3m 38s | 121.0 |
| Mistral 5 Nano | 14/14 | 84/84 | 5m 09s | 78.7 |

Each run included Ledger, Shop, Planner and Monorepo. Nano took 309, 335 and 307 seconds. Two extra Shop trials count toward accuracy and the Shop median. The 84 checks include repetitions. All three models passed 109/109 visible checks and left the tests intact. Nano made 185 tool calls, Qwen4 made 170 and Inkling made 78. None had malformed arguments.

### Median seconds per task

| Model | Ledger | Shop | Planner | Monorepo |
|---|---:|---:|---:|---:|
| Inkling | 20 | 59 | 78 | 22 |
| Qwen4 | 22 | 50 | 108 | 38 |
| Nano | 47 | 98 | 164 | 27 |

Planner accounts for the biggest gap between Nano and Inkling. On Monorepo, Nano finished 11 seconds ahead of Qwen4. The separate decode test used a fixed prompt, temperature zero, one warmup and five 400-token generations. Rates include reasoning and exclude time to first token.

## What happened with Flash

The [85.4 GiB Flash IQ1_S build](https://huggingface.co/Xylolabs/NemoChonk-Flash-422B-A24B-Preview-GGUF/tree/286c2b733d93934c195851ca93ffa0c390f78a6d/IQ1_S) exceeded this Mac’s 64 GiB of memory. I ran it on the CPU with memory-mapped weights on an external SSD. I stopped its one-word warmup after more than 940 generated tokens and kept the model loaded for Ledger.

Flash generated 2,942 tokens at about 2.8 tokens/s and made zero tool calls before the 20-minute cutoff. Its files matched the starter code, which already passed 4/8 visible and 1/5 hidden checks. I stopped after that attempt. There is no Flash app score. This tells us little about a higher-precision build running entirely in memory.

## How I ran it

- Mac Studio M5 Max, 64 GiB, pi 1.10.0. The Mistral runs used [llama.cpp b13584](https://github.com/ggml-org/llama.cpp/releases/tag/b13584), 65,536 tokens of context and a 32,768-token response limit. I selected high reasoning because the template rejected pi’s medium setting.
- Nano ran in isolated workspaces. The agent’s Swift builds used a separate module cache and SwiftPM’s native build system. The grader ran the standard release build independently. The sandbox also restricted package downloads and local servers, so I cached the horse project’s dependencies and tested the Rust server outside the agent’s sandbox.
- Nano’s 35.7 GiB build triggered a memory guard while loading. I used [Unsloth’s 24.9 GiB UD-IQ2_XXS build](https://huggingface.co/unsloth/NemoChonk-Nano-95B-A7B-Preview-GGUF/tree/230bd63684ec5070de38c6feecec8ce2767de429) with Metal for all scored Nano trials. System swap-outs rose by 436 MiB during the smaller build’s coding and decode runs.
- The [December 21 coding and horse results](omlx-0-8-7) used Qwen4 and Inkling on oMLX 0.8.7. The [earlier app results](local-engines-suite) used oMLX 0.8.5. A hosted benchmark shared the Mac during the Mistral tests. Quantization, backend and system load all affect these times.
