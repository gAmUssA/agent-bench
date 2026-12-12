---
title: Home
---

<section class="hero">
<p class="eyebrow">Coding-agent benchmarks · Mac Studio M5 Max · December 2026</p>
<h1>Coding agents, graded on real tasks</h1>
<p class="lead">Local and hosted models get the same coding jobs through one agent (pi), and the result is graded by running it. Small Python fixes are judged by hidden tests the model never sees. The weather app, Flappy Bird and Benford's law pages are built from nothing and checked by a bot. A pass means the code worked.</p>
<div class="btns"><a class="btn" href="#recommendations">What to run</a><a class="btn ghost" href="https://github.com/gAmUssA/agent-bench">View on GitHub</a></div>
<div class="stats"><div><b>8</b><span>tasks, 4 fixes and 4 builds</span></div><div><b>11</b><span>model and engine setups</span></div><div><b>3</b><span>runs per local setup</span></div><div><b>1</b><span>Mac Studio, 64 GB</span></div></div>
</section>

<aside class="notice">
<strong>Your mileage may vary.</strong> Everything here ran on one Mac Studio (M5 Max, 64 GB). The local setups ran three times each, the hosted models once. Other chips, software versions or tasks will give different results, and run-to-run spread is large, so treat small gaps as ties. If you think a result is wrong, <a href="https://github.com/gAmUssA/agent-bench/issues/new?template=result-looks-wrong.yml">open an issue</a>.
</aside>

<section class="card" id="recommendations">
<h2>What to run</h2>
<ul class="recs">
<li>For a local default, use Inkling 2 Mini on oMLX. It passed all 12 contest runs and every hidden test, and oMLX is a Mac app with an OpenAI-compatible server, so it is the simplest install. MTPLX gave the same results; the gap between them was smaller than the run-to-run spread.</li>
<li>For the shortest local wait, use Qwen4-35B-A3B on oMLX. It was quickest to a working app, but it missed 2 of 6 hidden shop tests in every run, so read its diff.</li>
<li>Flint 1.1 on rec decodes about twice as fast as the others and still finished app builds last (weather app 1,840 s against 256 s for Qwen4). Keep it for small bounded fixes.</li>
<li>For a hosted default, use GLM-5.3 Flash on Radius. It passed everything and built four apps in 69 to 233 s each, $0.06 at list price.</li>
<li>For a bigger hosted model, Kimi K3.1 Pro passed everything in one round, 179 to 368 s per contest, about $1 for the four.</li>
<li>Flint is free on Radius. It handled small fixes, failed the weather build and ran into the round limit on the web tasks.</li>
</ul>
</section>

<section class="card" id="chart">
<h2>Time to a working weather app</h2>
<p class="sub">Seconds from start until the app builds, opens and passes the check. Shorter is faster.</p>
<p class="chart-group"><i></i>Local, median of 3 runs</p>
<ul class="bars" aria-label="Local setups, seconds to a working weather app">
<li><div class="name">Qwen4-35B-A3B<small>oMLX</small></div><div class="track"><div class="bar" style="width:13.9%"></div><span class="val">256 s</span></div></li>
<li><div class="name">Inkling 2 Mini<small>MTPLX</small></div><div class="track"><div class="bar" style="width:14.3%"></div><span class="val">264 s</span></div></li>
<li><div class="name">Inkling 2 Mini<small>oMLX</small></div><div class="track"><div class="bar" style="width:37.9%"></div><span class="val">697 s</span></div></li>
<li><div class="name">Flint 1.1<small>rec</small></div><div class="track"><div class="bar" style="width:100%"></div><span class="val">1,840 s</span></div></li>
</ul>
<p class="chart-group alt"><i></i>Hosted on Radius, 1 run</p>
<ul class="bars" aria-label="Hosted models, seconds to a working weather app">
<li><div class="name">GLM-5.3 Flash</div><div class="track"><div class="bar alt" style="width:12.7%"></div><span class="val">233 s</span></div></li>
<li><div class="name">GLM-5.3</div><div class="track"><div class="bar alt" style="width:12.7%"></div><span class="val">233 s</span></div></li>
<li><div class="name">DeepSeek V4.1 Flash</div><div class="track"><div class="bar alt" style="width:14.7%"></div><span class="val">270 s</span></div></li>
<li><div class="name">Kimi K3.1 Pro</div><div class="track"><div class="bar alt" style="width:20%"></div><span class="val">368 s</span></div></li>
<li><div class="name">Kimi K3</div><div class="track"><div class="bar alt" style="width:20.5%"></div><span class="val">378 s</span></div></li>
<li><div class="name">Mistral Large 4</div><div class="track"><div class="bar alt" style="width:32.8%"></div><span class="val">604 s</span></div></li>
<li><div class="name">Flint<small>free</small></div><div class="track"><span class="fail">did not build</span></div></li>
</ul>
<p class="note">Local bars are the median of three runs, hosted bars a single run, so compare within a group before comparing across them. Hosted times include network and provider queueing. Bars start at zero.</p>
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

<h2 id="results" class="group">Current results</h2>
<ul class="grid current">
<li><a href="bench-results/local-engines-suite"><span class="badge now">Current</span><strong>Local coding agents, four setups</strong><span>Eight tasks, three runs each: Qwen4, Inkling 2 Mini and Flint 1.1 on oMLX, MTPLX and rec, with screenshots</span></a></li>
<li><a href="bench-results/hosted-models-radius"><span class="badge now">Current</span><strong>Hosted models on Radius</strong><span>Seven models, including free Flint, on the same suite: speed, cost and what they built</span></a></li>
</ul>

<h2 class="group">Earlier comparisons</h2>
<p class="group-note">Still accurate for what they measured, but the current pages cover the same ground with more runs.</p>
<ul class="grid">
<li><a href="bench-results/weather-app-contest"><strong>Weather-app contest</strong><span>Nine setups build a native macOS app</span></a></li>
<li><a href="bench-results/flappy-bird-contest"><strong>Flappy Bird contest</strong><span>Nine setups build a mobile game</span></a></li>
<li><a href="bench-results/qwen4-vs-inkling"><strong>Qwen4 vs Inkling 2 Mini</strong><span>Two models, two engines, three runs each</span></a></li>
<li><a href="bench-results/"><strong>Method</strong><span>How records are made and what is pinned</span></a></li>
</ul>

<section class="archive" id="archive">
<svg class="banner" viewBox="0 0 880 210" role="img" aria-label="Five Apple Silicon machines recorded in November 2026: M1 Max 64 GB, M2 Pro 32 GB, M3 Pro 36 GB, M5 Max 36 GB, M5 Max 64 GB"><defs><pattern id="hatch" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="14" class="svg-hatch" stroke-width="1.2"/></pattern></defs><rect width="880" height="210" class="svg-bg"/><rect width="880" height="210" fill="url(#hatch)" opacity="0.55"/><text x="30" y="38" class="svg-t3">ARCHIVE · RECORDED 2026-11-24</text><line x1="30" y1="128" x2="850" y2="128" class="svg-line" stroke-width="1.5" stroke-dasharray="2 6" stroke-linecap="round"/><rect x="30" y="76" width="148" height="104" rx="12" class="svg-chip" stroke-width="1.2"/><circle cx="48" cy="128" r="4" class="svg-chip" stroke-width="1.5"/><text x="46" y="104" class="svg-t3">M1 MAX</text><text x="46" y="138" class="svg-t1" style="font-size:24px">64 GB</text><text x="46" y="162" class="svg-t2">one-shot and agent</text><rect x="196" y="76" width="148" height="104" rx="12" class="svg-chip" stroke-width="1.2"/><circle cx="214" cy="128" r="4" class="svg-chip" stroke-width="1.5"/><text x="212" y="104" class="svg-t3">M2 PRO</text><text x="212" y="138" class="svg-t1" style="font-size:24px">32 GB</text><text x="212" y="162" class="svg-t2">one-shot</text><rect x="362" y="76" width="148" height="104" rx="12" class="svg-chip" stroke-width="1.2"/><circle cx="380" cy="128" r="4" class="svg-chip" stroke-width="1.5"/><text x="378" y="104" class="svg-t3">M3 PRO</text><text x="378" y="138" class="svg-t1" style="font-size:24px">36 GB</text><text x="378" y="162" class="svg-t2">one-shot</text><rect x="528" y="76" width="148" height="104" rx="12" class="svg-chip" stroke-width="1.2"/><circle cx="546" cy="128" r="4" class="svg-chip" stroke-width="1.5"/><text x="544" y="104" class="svg-t3">M5 MAX</text><text x="544" y="138" class="svg-t1" style="font-size:24px">36 GB</text><text x="544" y="162" class="svg-t2">one-shot</text><rect x="694" y="76" width="148" height="104" rx="12" class="svg-chip" stroke-width="1.2"/><circle cx="712" cy="128" r="4" class="svg-chip" stroke-width="1.5"/><text x="710" y="104" class="svg-t3">M5 MAX</text><text x="710" y="138" class="svg-t1" style="font-size:24px">64 GB</text><text x="710" y="162" class="svg-t2">one-shot and agent</text></svg>
<div class="body">
<h2>Archive</h2>
<p class="group-note">One-shot and early agent runs from November 2026, on the Macs I had then. They are kept for the record and are not updated.</p>
<ul class="grid">
<li><a href="bench-results/inkling-2-mini-m5-max-studio"><strong>Inkling 2 Mini, five ways to run it</strong><span>MTPLX, oMLX, rec and llama.cpp compared</span></a></li>
<li><a href="bench-results/unsloth-vs-ollama-inkling"><strong>Unsloth vs Ollama</strong><span>Early decode comparison and first agent runs</span></a></li>
<li><a href="bench-results/agent-m5-max-64gb"><strong>Agent runs, M5 Max 64 GB</strong><span>pi, OpenCode and Claude Code harnesses</span></a></li>
<li><a href="bench-results/agent-m1-max-64gb"><strong>Agent runs, M1 Max 64 GB</strong><span>The same tasks on older silicon</span></a></li>
<li><a href="bench-results/m5-max-64gb"><strong>One-shot benchmark, M5 Max 64 GB</strong><span>Per-machine record</span></a></li>
<li><a href="bench-results/m5-max-36gb"><strong>One-shot benchmark, M5 Max 36 GB</strong><span>Per-machine record</span></a></li>
<li><a href="bench-results/m1-max-64gb"><strong>One-shot benchmark, M1 Max 64 GB</strong><span>Per-machine record</span></a></li>
<li><a href="bench-results/m3-pro-36gb"><strong>One-shot benchmark, M3 Pro 36 GB</strong><span>Per-machine record</span></a></li>
<li><a href="bench-results/m2-pro-32gb"><strong>One-shot benchmark, M2 Pro 32 GB</strong><span>Per-machine record</span></a></li>
</ul>
</div>
</section>
