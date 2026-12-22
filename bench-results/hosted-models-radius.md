# Hosted open-weight models on Radius, same coding-agent suite: one run each (2026-12-12)

For the December 22 subscription run, see [OpenCode Go on four coding tasks](opencode-go). It covers 21 complete suites and one extra Ledger attempt.

## TL;DR

Pi now has a hosted option, Radius, so I pointed my benchmark at it. Seven models ran the suite from the local-models page: four small agent tasks and four build-from-scratch contests, once each, through the same agent (pi). Six of the seven finished every contest. Flint did not build the weather app and hit the 45-minute round limit on the three web contests.

GLM-5.3 Flash was the quickest and cheapest. It passed every hidden test and every contest, in 69 s (Benford page), 79 s (Flappy Bird), 146 s (Benford with Rust) and 233 s (weather app). The four contests cost $0.06 at list price.

The two Kimi models passed everything in one round, 179 to 378 s per contest, for about $1 across the four. One run each could not separate K3 from K3.1 Pro.

DeepSeek V4.1 Flash also passed everything, for $0.20 in total. It took far more turns than the Kimi models (60 on Flappy Bird against 6 or 7) and was slower there, at 495 s.

GLM-5.3 and Mistral Large 4 cost more and were slower, with no better results. Mistral needed two rounds on the Benford page (1,236 s) and took 917 s on Flappy Bird. GLM-5.3 took 864 s on Flappy Bird.

Flint, which is free, passed the four small agent tasks and missed one hidden ledger test. The app tasks went badly. The weather build failed because the gateway rejects image input and Flint tried to read a screenshot. On Flappy Bird and both Benford tasks the app passed the check, but the agent never finished and was stopped at the 2,700 s round limit.

## What to run

| If you want | Use | Why |
|---|---|---|
| A hosted default for everyday agent work | GLM-5.3 Flash | Fastest or near-fastest everywhere, all hidden tests passed, $0.06 for four app builds |
| A bigger model for harder work, with steady times | Kimi K3.1 Pro | Passed everything in one round, 179 to 368 s per contest, and priced below Kimi K3 for the same results |
| The lowest cost among models that took more turns | DeepSeek V4.1 Flash | $0.20 for four builds, with more turns and a slower Flappy Bird |
| Free, for small bounded fixes | Flint | Passed the four agent tasks (163 to 807 s); do not use it for tasks that build and test an app |
| GLM-5.3 or Mistral Large 4 | Not needed here | The cheaper models matched them, in less time |

This is one run per model. Gaps of a few tens of seconds, and the order of models that finished close together, are inside the run-to-run spread I saw on the local page. The large gaps are the ones to rely on: GLM-5.3 Flash against Mistral Large 4, and the paid models against Flint on app tasks.

Three models in the Radius price table are not on my plan and were not tested: MiniMax M3, MiniMax M3.1 Flash and GLM-5.4. The gateway answers them with `402 plan_model_not_included`.

## Three.js horse on Radius, December 18

Six hosted models got the same two-line prompt to build an interactive 3D horse. Five produced a horse you could orbit and zoom. GLM-5.3 Flash finished first. Kimi K3.1 Pro made the most convincing horse to my eye. The DeepSeek page drew a canvas but never got past the loading screen.

| Model and demo | Seconds | Orbit and zoom | What appeared |
|---|---:|---|---|
| [GLM-5.3 Flash](../demos/horse/glm-5.3-flash/) | 255 | Yes | A small blocky horse among pine trees |
| [Kimi K3](../demos/horse/kimi-k3/) | 673 | Yes | An angular horse with coat and gait controls |
| [GLM-5.3](../demos/horse/glm-5.3/) | 747 | Yes | A ranch with a day and night slider |
| [Kimi K3.1 Pro](../demos/horse/kimi-k3.1-pro/) | 945 | Yes | A rounded horse with a coat picker |
| [Mistral Large 4](../demos/horse/mistral-large-4/) | 2,687 | Yes | A park with fences, keyboard riding and camera controls |
| [DeepSeek V4.1 Flash](../demos/horse/deepseek-v4.1-flash/) | 2,712 | No | Loading screen at timeout |

The [horse comparison](fireship-horse) includes the prompt, screenshots and local entries. Kimi K3’s time covers the first round only because a harness bug sent empty follow-ups. DeepSeek’s time includes the render check after the 45-minute limit. Flint did not enter this round. The four-app cost and time charts below exclude Horse.

## About this test

This page repeats the suite from [Local coding agents on a Mac Studio M5 Max](local-engines-suite) with hosted models. The tasks, prompts, agent (pi 1.10.0) and automated checks are the same, and the task descriptions on that page apply here. Ledger, shop, planner and monorepo are small Python fixes judged by hidden tests. The weather app, Flappy Bird, the Benford page and the Benford page with a Rust backend are built from nothing and judged by a check the model never sees.

The models are the open-weight ones in Radius's price table that my plan includes, plus Flint, which Radius offers free. I reached them through the gateway after `pi auth login radius`. Only the build and the check run on the Mac, so the times include network and the provider's queueing. They say nothing about how the same model would run on your own hardware.

Each model ran each task once, one model at a time, overnight (23:57 to 06:14). One run per model is a sample, not a measurement.

## Agent tasks

Hidden tests are the ones the agent never sees. Visible tests were 8 of 8 (7 of 7 on monorepo) in every run except Mistral Large 4 on ledger (a gateway error; see Method). Time is per task.

| Model | ledger: hidden, time (s) | shop: hidden, time (s) | planner: hidden, time (s) | monorepo: hidden, time (s) |
|---|---|---|---|---|
| Flint (recursive/flint) | 4/5; 163 | 6/6; 643 | 7/7; 807 | 6/6; 291 |
| DeepSeek V4.1 Flash | 5/5; 5 | 6/6; 17 | 7/7; 21 | 6/6; 8 |
| GLM-5.3 Flash | 5/5; 12 | 6/6; 27 | 7/7; 72 | 6/6; 13 |
| GLM-5.3 | 5/5; 13 | 6/6; 75 | 7/7; 130 | 6/6; 44 |
| Mistral Large 4 | 1/5; 500 | 6/6; 120 | 7/7; 146 | 6/6; 41 |
| Kimi K3 | 5/5; 17 | 6/6; 46 | 7/7; 54 | 6/6; 21 |
| Kimi K3.1 Pro | 5/5; 27 | 6/6; 61 | 7/7; 76 | 6/6; 20 |

## Weather app (macOS, SwiftUI)

| Model | Result | Rounds | Time (s) | Turns | Output tokens | Cost ($) |
|---|---|---|---|---|---|---|
| Flint (recursive/flint) | failed | 12 | 580 | 26 | 9,572 | free |
| DeepSeek V4.1 Flash | passed | 1 | 270 | 30 | 45,861 | 0.04 |
| GLM-5.3 Flash | passed | 1 | 233 | 31 | 16,697 | 0.03 |
| GLM-5.3 | passed | 1 | 233 | 15 | 20,686 | 0.19 |
| Mistral Large 4 | passed | 1 | 604 | 42 | 39,615 | 0.25 |
| Kimi K3 | passed | 1 | 378 | 26 | 21,647 | 0.42 |
| Kimi K3.1 Pro | passed | 1 | 368 | 22 | 19,671 | 0.33 |

## Flappy Bird (one HTML file)

| Model | Result | Rounds | Time (s) | Turns | Output tokens | Cost ($) |
|---|---|---|---|---|---|---|
| Flint (recursive/flint) | passed | 1 | 2,710 | 44 | 48,956 | free |
| DeepSeek V4.1 Flash | passed | 1 | 495 | 60 | 79,302 | 0.08 |
| GLM-5.3 Flash | passed | 1 | 79 | 3 | 6,156 | 0.00 |
| GLM-5.3 | passed | 1 | 864 | 14 | 85,415 | 0.67 |
| Mistral Large 4 | passed | 1 | 917 | 12 | 47,677 | 0.17 |
| Kimi K3 | passed | 1 | 222 | 7 | 12,420 | 0.17 |
| Kimi K3.1 Pro | passed | 1 | 273 | 6 | 14,939 | 0.19 |

## Benford's law visualizer (one HTML file)

| Model | Result | Rounds | Time (s) | Turns | Output tokens | Cost ($) |
|---|---|---|---|---|---|---|
| Flint (recursive/flint) | passed | 1 | 2,704 | 21 | 37,875 | free |
| DeepSeek V4.1 Flash | passed | 1 | 170 | 23 | 43,927 | 0.04 |
| GLM-5.3 Flash | passed | 1 | 69 | 5 | 8,082 | 0.01 |
| GLM-5.3 | passed | 1 | 284 | 8 | 37,214 | 0.26 |
| Mistral Large 4 | passed | 2 | 1,236 | 16 | 104,617 | 0.29 |
| Kimi K3 | passed | 1 | 199 | 8 | 15,598 | 0.21 |
| Kimi K3.1 Pro | passed | 1 | 179 | 10 | 13,624 | 0.20 |

## Benford's law visualizer with a Rust backend

| Model | Result | Rounds | Time (s) | Turns | Output tokens | Cost ($) |
|---|---|---|---|---|---|---|
| Flint (recursive/flint) | passed | 1 | 2,705 | 36 | 39,924 | free |
| DeepSeek V4.1 Flash | passed | 1 | 221 | 43 | 48,280 | 0.05 |
| GLM-5.3 Flash | passed | 1 | 146 | 14 | 14,362 | 0.02 |
| GLM-5.3 | passed | 1 | 399 | 11 | 42,049 | 0.30 |
| Mistral Large 4 | passed | 1 | 580 | 20 | 53,084 | 0.24 |
| Kimi K3 | passed | 1 | 273 | 11 | 20,038 | 0.28 |
| Kimi K3.1 Pro | passed | 1 | 242 | 16 | 16,630 | 0.25 |

## Cost

| Model | List price, $ per million tokens (in / out) | Cost of the four contests ($) |
|---|---|---|
| Flint (recursive/flint) | free | free |
| DeepSeek V4.1 Flash | 0.15 / 0.60 | 0.20 |
| GLM-5.3 Flash | 0.15 / 0.50 | 0.06 |
| GLM-5.3 | 1.40 / 4.40 | 1.42 |
| Mistral Large 4 | 0.70 / 2.10 | 0.95 |
| Kimi K3 | 3.00 / 15.00 | 1.08 |
| Kimi K3.1 Pro | 2.00 / 10.00 | 0.97 |

## What they built

Each image is what that model built from the same prompt, as the gate captured it. Flint's weather app never built, so it has no image.

### Weather app

<div style="display:flex;flex-wrap:wrap;gap:12px;align-items:flex-start"><figure style="margin:0;flex:1 1 200px;max-width:200px"><img src="images/radius/weather-deepseek-v4.1-flash.webp" alt="Weather app, DeepSeek V4.1 Flash" style="width:100%;height:auto"><figcaption style="font-size:0.85em">DeepSeek V4.1 Flash</figcaption></figure><figure style="margin:0;flex:1 1 200px;max-width:200px"><img src="images/radius/weather-glm-5.3-flash.webp" alt="Weather app, GLM-5.3 Flash" style="width:100%;height:auto"><figcaption style="font-size:0.85em">GLM-5.3 Flash</figcaption></figure><figure style="margin:0;flex:1 1 200px;max-width:200px"><img src="images/radius/weather-glm-5.3.webp" alt="Weather app, GLM-5.3" style="width:100%;height:auto"><figcaption style="font-size:0.85em">GLM-5.3</figcaption></figure><figure style="margin:0;flex:1 1 200px;max-width:200px"><img src="images/radius/weather-mistral-large-4.webp" alt="Weather app, Mistral Large 4" style="width:100%;height:auto"><figcaption style="font-size:0.85em">Mistral Large 4</figcaption></figure><figure style="margin:0;flex:1 1 200px;max-width:200px"><img src="images/radius/weather-kimi-k3.webp" alt="Weather app, Kimi K3" style="width:100%;height:auto"><figcaption style="font-size:0.85em">Kimi K3</figcaption></figure><figure style="margin:0;flex:1 1 200px;max-width:200px"><img src="images/radius/weather-kimi-k3.1-pro.webp" alt="Weather app, Kimi K3.1 Pro" style="width:100%;height:auto"><figcaption style="font-size:0.85em">Kimi K3.1 Pro</figcaption></figure></div>

### Flappy Bird, mid-game

<div style="display:flex;flex-wrap:wrap;gap:12px;align-items:flex-start"><figure style="margin:0;flex:1 1 140px;max-width:140px"><img src="images/radius/flappy-flint.webp" alt="Flappy Bird, mid-game, Flint (recursive/flint)" style="width:100%;height:auto"><figcaption style="font-size:0.85em">Flint (recursive/flint)</figcaption></figure><figure style="margin:0;flex:1 1 140px;max-width:140px"><img src="images/radius/flappy-deepseek-v4.1-flash.webp" alt="Flappy Bird, mid-game, DeepSeek V4.1 Flash" style="width:100%;height:auto"><figcaption style="font-size:0.85em">DeepSeek V4.1 Flash</figcaption></figure><figure style="margin:0;flex:1 1 140px;max-width:140px"><img src="images/radius/flappy-glm-5.3-flash.webp" alt="Flappy Bird, mid-game, GLM-5.3 Flash" style="width:100%;height:auto"><figcaption style="font-size:0.85em">GLM-5.3 Flash</figcaption></figure><figure style="margin:0;flex:1 1 140px;max-width:140px"><img src="images/radius/flappy-glm-5.3.webp" alt="Flappy Bird, mid-game, GLM-5.3" style="width:100%;height:auto"><figcaption style="font-size:0.85em">GLM-5.3</figcaption></figure><figure style="margin:0;flex:1 1 140px;max-width:140px"><img src="images/radius/flappy-mistral-large-4.webp" alt="Flappy Bird, mid-game, Mistral Large 4" style="width:100%;height:auto"><figcaption style="font-size:0.85em">Mistral Large 4</figcaption></figure><figure style="margin:0;flex:1 1 140px;max-width:140px"><img src="images/radius/flappy-kimi-k3.webp" alt="Flappy Bird, mid-game, Kimi K3" style="width:100%;height:auto"><figcaption style="font-size:0.85em">Kimi K3</figcaption></figure><figure style="margin:0;flex:1 1 140px;max-width:140px"><img src="images/radius/flappy-kimi-k3.1-pro.webp" alt="Flappy Bird, mid-game, Kimi K3.1 Pro" style="width:100%;height:auto"><figcaption style="font-size:0.85em">Kimi K3.1 Pro</figcaption></figure></div>

### Benford visualizer, one HTML file

<div style="display:flex;flex-wrap:wrap;gap:12px;align-items:flex-start"><figure style="margin:0;flex:1 1 300px;max-width:300px"><img src="images/radius/benford-flint.webp" alt="Benford visualizer, one HTML file, Flint (recursive/flint)" style="width:100%;height:auto"><figcaption style="font-size:0.85em">Flint (recursive/flint)</figcaption></figure><figure style="margin:0;flex:1 1 300px;max-width:300px"><img src="images/radius/benford-deepseek-v4.1-flash.webp" alt="Benford visualizer, one HTML file, DeepSeek V4.1 Flash" style="width:100%;height:auto"><figcaption style="font-size:0.85em">DeepSeek V4.1 Flash</figcaption></figure><figure style="margin:0;flex:1 1 300px;max-width:300px"><img src="images/radius/benford-glm-5.3-flash.webp" alt="Benford visualizer, one HTML file, GLM-5.3 Flash" style="width:100%;height:auto"><figcaption style="font-size:0.85em">GLM-5.3 Flash</figcaption></figure><figure style="margin:0;flex:1 1 300px;max-width:300px"><img src="images/radius/benford-glm-5.3.webp" alt="Benford visualizer, one HTML file, GLM-5.3" style="width:100%;height:auto"><figcaption style="font-size:0.85em">GLM-5.3</figcaption></figure><figure style="margin:0;flex:1 1 300px;max-width:300px"><img src="images/radius/benford-mistral-large-4.webp" alt="Benford visualizer, one HTML file, Mistral Large 4" style="width:100%;height:auto"><figcaption style="font-size:0.85em">Mistral Large 4</figcaption></figure><figure style="margin:0;flex:1 1 300px;max-width:300px"><img src="images/radius/benford-kimi-k3.webp" alt="Benford visualizer, one HTML file, Kimi K3" style="width:100%;height:auto"><figcaption style="font-size:0.85em">Kimi K3</figcaption></figure><figure style="margin:0;flex:1 1 300px;max-width:300px"><img src="images/radius/benford-kimi-k3.1-pro.webp" alt="Benford visualizer, one HTML file, Kimi K3.1 Pro" style="width:100%;height:auto"><figcaption style="font-size:0.85em">Kimi K3.1 Pro</figcaption></figure></div>

### Benford visualizer with Rust backend

<div style="display:flex;flex-wrap:wrap;gap:12px;align-items:flex-start"><figure style="margin:0;flex:1 1 300px;max-width:300px"><img src="images/radius/benford-rust-flint.webp" alt="Benford visualizer with Rust backend, Flint (recursive/flint)" style="width:100%;height:auto"><figcaption style="font-size:0.85em">Flint (recursive/flint)</figcaption></figure><figure style="margin:0;flex:1 1 300px;max-width:300px"><img src="images/radius/benford-rust-deepseek-v4.1-flash.webp" alt="Benford visualizer with Rust backend, DeepSeek V4.1 Flash" style="width:100%;height:auto"><figcaption style="font-size:0.85em">DeepSeek V4.1 Flash</figcaption></figure><figure style="margin:0;flex:1 1 300px;max-width:300px"><img src="images/radius/benford-rust-glm-5.3-flash.webp" alt="Benford visualizer with Rust backend, GLM-5.3 Flash" style="width:100%;height:auto"><figcaption style="font-size:0.85em">GLM-5.3 Flash</figcaption></figure><figure style="margin:0;flex:1 1 300px;max-width:300px"><img src="images/radius/benford-rust-glm-5.3.webp" alt="Benford visualizer with Rust backend, GLM-5.3" style="width:100%;height:auto"><figcaption style="font-size:0.85em">GLM-5.3</figcaption></figure><figure style="margin:0;flex:1 1 300px;max-width:300px"><img src="images/radius/benford-rust-mistral-large-4.webp" alt="Benford visualizer with Rust backend, Mistral Large 4" style="width:100%;height:auto"><figcaption style="font-size:0.85em">Mistral Large 4</figcaption></figure><figure style="margin:0;flex:1 1 300px;max-width:300px"><img src="images/radius/benford-rust-kimi-k3.webp" alt="Benford visualizer with Rust backend, Kimi K3" style="width:100%;height:auto"><figcaption style="font-size:0.85em">Kimi K3</figcaption></figure><figure style="margin:0;flex:1 1 300px;max-width:300px"><img src="images/radius/benford-rust-kimi-k3.1-pro.webp" alt="Benford visualizer with Rust backend, Kimi K3.1 Pro" style="width:100%;height:auto"><figcaption style="font-size:0.85em">Kimi K3.1 Pro</figcaption></figure></div>


## Method and caveats

I ran each model once. The local page used three repetitions, so repeat before relying on a ranking between close results.

The times include the provider. Network latency, queueing and rate limits are inside every number. Flint's three 2,700 s results are the round limit, not a time to finish: the agent was stopped while still working. On Flappy Bird its last steps were trying to run a downloaded headless Chrome that would not execute on macOS.

Flint's weather failure was `400 Bad Request: Model recursive/flint does not support image inputs`. The agent had read a screenshot, and every later round failed at once, so 12 rounds took 580 s. The same task passed for Flint on a local engine on the local page, where this limit does not apply.

On ledger, Mistral Large 4's first run got `Upstream idle timeout exceeded` from the gateway on every call, made no tool calls and scored 4/8 visible and 1/5 hidden after 500 s. That is a provider error, not a model result, so I ran the task once more: 8/8 visible, 5/5 hidden, 154 s. The table shows the first run. It is the only rerun I made for any model.

Cost is what pi computes from the list prices in the Radius table, for the four contests only. The agent tasks are not included, and I am on a plan, so this is not an invoice.

MiniMax M3, MiniMax M3.1 Flash and GLM-5.4 were not run because they are not on my plan.

The scripts are `agent-bench/suite-radius.sh` and `agent-bench/tools/radius-report.py`.
