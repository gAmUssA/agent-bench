---
title: Home
---

<section class="hero">
<h1>Coding agents, graded on real tasks</h1>
<p class="lead">Local and hosted models, each given the same coding jobs through one agent (pi) and graded by running the result. Small Python fixes are judged by hidden tests the model never sees. Weather app, Flappy Bird and Benford's law pages are built from nothing and checked by a bot. A pass means the code worked.</p>
<div class="btns"><a class="btn" href="#recommendations">What to run</a><a class="btn ghost" href="https://github.com/gAmUssA/agent-bench">View on GitHub</a></div>
</section>

<aside class="notice">
<strong>Your mileage may vary.</strong> Everything here ran on one Mac Studio (M5 Max, 64 GB). The local setups ran three times each, the hosted models once. Other chips, software versions or tasks will give different results, and run-to-run spread is large, so treat small gaps as ties. If you think a result is wrong, <a href="https://github.com/gAmUssA/agent-bench/issues/new?template=result-looks-wrong.yml">open an issue</a>.
</aside>

<section class="card" id="recommendations">
<h2>What to run</h2>
<ul class="recs">
<li><strong>Local, default: Inkling 2 Mini on oMLX.</strong> Passed all 12 contest runs and every hidden test. oMLX is a Mac app with an OpenAI-compatible server, the simplest install. MTPLX gave the same results; the difference between them was smaller than run-to-run spread.</li>
<li><strong>Local, shortest wait: Qwen4-35B-A3B on oMLX.</strong> Quickest to a working app, but it missed 2 of 6 hidden shop tests in every run. Read its diff.</li>
<li><strong>Local, Flint 1.1 on rec:</strong> decodes about twice as fast as the others and still finishes app builds last (weather app 1,840 s against 256 s for Qwen4). Use it for small bounded fixes.</li>
<li><strong>Hosted, default: GLM-5.3 Flash on Radius.</strong> Passed everything; four app builds in 69–233 s each for $0.06 at list price.</li>
<li><strong>Hosted, bigger model: Kimi K3.1 Pro.</strong> Passed everything in one round, 179–368 s per contest, about $1 for the four.</li>
<li><strong>Flint, free on Radius:</strong> fine for small fixes; it failed the weather build and ran into the round limit on the web tasks.</li>
</ul>
</section>

## Local models on a 64 GB Mac

Median seconds to a passing app, three runs each. Detail, every run and screenshots: [Local coding agents](bench-results/local-engines-suite).

| Setup | Weather app | Flappy Bird | Benford page | Benford + Rust | Hidden tests, harder tasks |
|---|---|---|---|---|---|
| Qwen4-35B-A3B, oMLX | 256 | 177 | 142 | 1,770 | shop 4/6 every run |
| Inkling 2 Mini, oMLX | 697 | 299 | 170 | 380 | all passed |
| Inkling 2 Mini, MTPLX | 264 | 684 | 227 | 514 | all passed |
| Flint 1.1, rec | 1,840 | 2,171 | 535 | 2,226 | all passed |

## Hosted models on Radius

Seconds to a passing app, one run each, and the list-price cost of the four builds. Times include network and provider queueing. Detail and screenshots: [Hosted models on Radius](bench-results/hosted-models-radius).

| Model | Weather app | Flappy Bird | Benford page | Benford + Rust | Cost of the four |
|---|---|---|---|---|---|
| GLM-5.3 Flash | 233 | 79 | 69 | 146 | $0.06 |
| DeepSeek V4.1 Flash | 270 | 495 | 170 | 221 | $0.20 |
| Kimi K3.1 Pro | 368 | 273 | 179 | 242 | $0.97 |
| Kimi K3 | 378 | 222 | 199 | 273 | $1.08 |
| Mistral Large 4 | 604 | 917 | 1,236 | 580 | $0.95 |
| GLM-5.3 | 233 | 864 | 284 | 399 | $1.42 |
| Flint (free) | failed | 2,710* | 2,704* | 2,705* | free |

\* stopped at the 2,700 s round limit; the app passed the check but the agent never finished.

<section class="card" id="machine">
<h2>Test machine</h2>
<table>
<tbody>
<tr><td>Computer</td><td>Mac Studio (Mac17,14)</td></tr>
<tr><td>Chip</td><td>Apple M5 Max · 18 CPU cores (6 Super + 12 Performance) · 40 GPU cores</td></tr>
<tr><td>Memory</td><td>64 GB unified</td></tr>
<tr><td>OS</td><td>macOS 27.0.1</td></tr>
<tr><td>Harness</td><td>pi 1.10.0</td></tr>
<tr><td>Memory pressure</td><td>Swap sat at 6–9 GB in normal runs; runs that ended above 12 GB were set aside and repeated. See the local results page.</td></tr>
</tbody>
</table>
</section>

<h2 id="results">All results</h2>
<ul class="grid">
<li><a href="bench-results/hosted-models-radius"><strong>Hosted models on Radius</strong><span>Seven models, including free Flint, on the same suite: speed, cost, what they built</span></a></li>
<li><a href="bench-results/local-engines-suite"><strong>Local coding agents, four setups</strong><span>Eight tasks, three runs each: Qwen4, Inkling 2 Mini, Flint 1.1</span></a></li>
<li><a href="bench-results/inkling-2-mini-m5-max-studio"><strong>Inkling 2 Mini, five ways to run it</strong><span>Earlier engine comparison: MTPLX, oMLX, rec, llama.cpp</span></a></li>
<li><a href="bench-results/qwen4-vs-inkling"><strong>Qwen4 vs Inkling 2 Mini</strong><span>Two models, two engines, three runs each</span></a></li>
<li><a href="bench-results/flappy-bird-contest"><strong>Flappy Bird contest</strong><span>Nine setups build a mobile game</span></a></li>
<li><a href="bench-results/weather-app-contest"><strong>Weather-app contest</strong><span>Nine setups build a native macOS app</span></a></li>
<li><a href="bench-results/unsloth-vs-ollama-inkling"><strong>Unsloth vs Ollama</strong><span>Earlier decode comparison and first agent runs</span></a></li>
<li><a href="bench-results/agent-m5-max-64gb"><strong>Agent runs, M5 Max 64 GB</strong><span>pi, OpenCode and Claude Code harnesses</span></a></li>
<li><a href="bench-results/agent-m1-max-64gb"><strong>Agent runs, M1 Max 64 GB</strong><span>The same tasks on older silicon</span></a></li>
<li><a href="bench-results/m5-max-64gb"><strong>Coding benchmark, M5 Max 64 GB</strong><span>One-shot compile-and-run grading</span></a></li>
<li><a href="bench-results/m5-max-36gb"><strong>Coding benchmark, M5 Max 36 GB</strong><span>Per-machine record</span></a></li>
<li><a href="bench-results/m1-max-64gb"><strong>Coding benchmark, M1 Max 64 GB</strong><span>Per-machine record</span></a></li>
<li><a href="bench-results/m3-pro-36gb"><strong>Coding benchmark, M3 Pro 36 GB</strong><span>Per-machine record</span></a></li>
<li><a href="bench-results/m2-pro-32gb"><strong>Coding benchmark, M2 Pro 32 GB</strong><span>Per-machine record</span></a></li>
<li><a href="bench-results/"><strong>Method</strong><span>How records are made and what is pinned</span></a></li>
</ul>
