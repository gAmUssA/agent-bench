# Local coding agents on a Mac Studio M5 Max: 3 repetitions, four setups (2026-12-12)

**December 28** · [OpenCode on Inkling, Qwen4 and Mistral NeMo](opencode-matrix) compares the same local coding tasks across four profiles.

**OpenCode retest** · [Inkling on oMLX with OpenCode](inkling-opencode) covers seven tasks, six extra Kafka attempts and a downloadable local profile.

**December 24 update** · [Inkling on three harder tasks](agentic-hard) covers a production incident, double booking and a Kafka consumer. [Inkling and Qwen4 on oMLX 0.8.9](omlx-0-8-9) compares five setups across 70 trials.

**Earlier comparisons** · [pi vs OpenCode](pi-vs-opencode) compares two coding agents across 56 local trials with Inkling and Qwen4. [Mistral 5 on the same Mac](mistral-5) covers Nano’s apps and coding results.

**December 21 update** · [Qwen4 and Inkling on oMLX 0.8.7](omlx-0-8-7) covers 28 new coding trials, cache measurements and two new horses. The charts and tables below cover the earlier four-setup comparison.

## TL;DR

I ran the same eight coding tasks through one agent (pi) on four local setups, on a Mac Studio M5 Max with 64 GB. Every setup ran every task three times. All four finished every contest task. They differ in how long they took, how often the agent had to be sent back, and whether the code held up on tests it never saw.

Qwen4-35B-A3B on oMLX got to a working app fastest: the weather app in 256 s, Flappy Bird in 177 s, the Benford page in 142 s. It also failed two of the six hidden shop tests in every run.

Inkling 2 Mini passed every hidden test. The harder agent tasks took it 21 to 96 s, and the Benford page with a Rust backend took 380 s on oMLX and 514 s on MTPLX. I could not separate oMLX from MTPLX: the spread inside each setup was larger than the gap between them.

Flint 1.1 on rec decodes at 225 tokens/s against 118 to 125 for the others, and it still finished the app tasks last. The weather app took 1,840 s (Qwen4: 256 s) and Flappy Bird 2,171 s (Qwen4: 177 s). It wrote about eight times as many output tokens and needed five or six rounds on Flappy Bird. Decode speed told me little about how long a working app takes.

Splash, the second engine I tried for Flint, is out of the suite. After two repetitions it had 45-minute round timeouts and up to seven rounds on Flappy Bird, and I judged it impractical.

## What to run

| If you want | Use | Why |
|---|---|---|
| A default agent you can leave alone | Inkling 2 Mini oQ4e on oMLX | 12 of 12 contest runs passed, all hidden tests passed on the harder agent tasks, never as slow as Flint |
| The shortest wait, and you will read the diff | Qwen4-35B-A3B oQ4e on oMLX | Fastest or tied on weather, Flappy Bird and Benford; its shop result was 4 of 6 hidden tests in all three runs, so check anything with business rules |
| Small bounded fixes | Flint 1.1 on rec | Fastest on ledger (16 s) and equal to the others on the monorepo bug; slow on anything that builds an app |
| A reason to switch engines for Inkling | None found | MTPLX decoded at 125 tokens/s against 118 on oMLX and finished tasks no more reliably; oMLX is the simpler install |
| Splash with Flint | Not recommended | Dropped after two repetitions as impractical |

Two practical notes. Check swap before a long run. It sat at 6 to 9 GB for most runs, but reached 16 to 25 GB during some Flint runs, and once because an engine process had been left running. I did not find out what caused the Flint spikes. I repeated those runs and the times barely moved (Flint weather median 1,967 s before, 1,840 s after; Flappy Bird 2,699 s and 2,171 s), so paging does not explain Flint being slow. Also, agents leave processes behind: the weather agents started probe programs that were still running hours later.

## About this test


This page asks whether a local model can finish everyday coding work on its own, how long that takes, and how often the agent has to be sent back. It covers four model and engine setups on one Mac Studio M5 Max (64 GB) and eight tasks, each standing in for a different kind of work. An automated check the model never sees judges every run, so how the result looks to a reader does not matter. The agent is [pi](https://github.com/badlogic/pi-mono) throughout. Junie is covered separately because it is a different agent.

## What each task tells you in practice

| Task | What the agent is asked to do | The everyday job it stands in for | A pass means |
|---|---|---|---|
| **Ledger** | Fix three planted bugs and add one method in a small Python package | The Monday-morning bug fix | The model can read a small codebase, run its tests and change only what it should |
| **Shop, Planner** | Harder multi-file changes where the visible tests pass long before the work is right | A change that touches config, graph and scheduler at once | Behavior is right on hidden tests, not just the visible ones |
| **Monorepo** | The same kind of fix as shop, buried in about 120,000 tokens of look-alike modules that no context under test can hold | Fixing a bug in a codebase far larger than the model's context, where grep returns hundreds of plausible hits | The agent finds the live code from the tests instead of editing a decoy, and behavior is right on hidden tests |
| **Weather app** | Build a native macOS SwiftUI app from nothing against a live weather API | Starting a real app in a toolchain the model must drive itself (Swift build, frameworks, a window on screen) | The app builds, opens a window, shows seven weekday names and a live temperature |
| **Flappy Bird** | One self-contained HTML file for phones, with a test hook | Interactive front-end work: state machine, animation, touch input | A bot can play it and score, on a phone-sized screen, with no console errors |
| **Benford visualizer** | A single page that parses pasted numbers, counts first digits and charts them against Benford's law | Data handling with an exact numerical spec and awkward input (exponents, zeros, junk tokens) | Its numbers match an independent calculation on six inputs, and the chart redraws |
| **Benford with a Rust backend** | The same page, but a standard-library-only Rust server does the work behind a JSON API | A small full-stack feature: a backend, an API contract, a page that calls it, offline build, speed | The API is right on one million numbers inside 8 s and the page really uses it |

Passed counts the runs that reached the gate within the allowed rounds (12 rounds or 3 hours). A model saying "done" never counts. Rounds is how many times the model was sent back with the gate's complaint, so 1 means it shipped on the first try. Time is wall-clock seconds from start to a passing gate, retries included. Cells show the median, with the range over the repetitions in brackets. No cell is a best run.

## Agent tasks

Visible tests are 8 per task and always passed. Hidden tests are the ones the agent never sees. Time is per task.

### Ledger (easy)

| Setup | ledger: hidden tests, time (s) |
|---|---|
| Qwen4-35B-A3B oQ4e, oMLX | 5/5, 5/5, 5/5; 23 (13-30) |
| Inkling 2 Mini oQ4e, oMLX | 5/5, 5/5, 5/5; 25 (21-26) |
| Inkling 2 Mini Bare Speed, MTPLX | 5/5, 5/5, 5/5; 23 (23-26) |
| Flint 1.1 int4, rec | 5/5, 5/5, 5/5; 16 (15-25) |
| Flint 1.1 Q4_K_XL, Splash, disqualified | 5/5, 5/5; 16 (15-16) |

### Shop, planner and monorepo (harder)

| Setup | shop: hidden tests, time (s) | planner: hidden tests, time (s) | monorepo: hidden tests, time (s) |
|---|---|---|---|
| Qwen4-35B-A3B oQ4e, oMLX | 4/6, 4/6, 4/6; 27 (23-30) | 7/7, 7/7, 7/7; 65 (55-113) | 6/6, 6/6, 6/6; 25 (20-27) |
| Inkling 2 Mini oQ4e, oMLX | 6/6, 6/6, 6/6; 61 (60-70) | 7/7, 7/7, 7/7; 96 (90-120) | 6/6, 6/6, 6/6; 21 (19-23) |
| Inkling 2 Mini Bare Speed, MTPLX | 6/6, 6/6, 6/6; 57 (48-81) | 7/7, 7/7, 7/7; 94 (89-103) | 6/6, 6/6, 6/6; 29 (25-29) |
| Flint 1.1 int4, rec | 6/6, 6/6, 6/6; 71 (55-85) | 7/7, 7/7, 7/7; 85 (76-120) | 6/6, 6/6, 6/6; 22 (20-27) |
| Flint 1.1 Q4_K_XL, Splash, disqualified | - | - | - |

## Weather app (macOS, SwiftUI)

| Setup | Passed | Rounds | Time (s) | Turns | Output tokens | Lines |
|---|---|---|---|---|---|---|
| Qwen4-35B-A3B oQ4e, oMLX | 3/3 | 1, 2, 1 | 256 (165-311) | 25 (20-29) | 11,247 (10,994-14,188) | 672 (592-788) |
| Inkling 2 Mini oQ4e, oMLX | 3/3 | 1, 1, 1 | 697 (235-769) | 58 (24-74) | 44,673 (15,498-50,647) | 699 (644-838) |
| Inkling 2 Mini Bare Speed, MTPLX | 3/3 | 1, 1, 1 | 264 (256-534) | 26 (19-35) | 21,584 (20,088-41,724) | 657 (648-820) |
| Flint 1.1 int4, rec | 3/3 | 1, 1, 1 | 1,840 (1,542-2,323) | 150 (134-240) | 91,468 (69,608-102,550) | 571 (551-612) |
| Flint 1.1 Q4_K_XL, Splash, disqualified | 2/2 | 1, 2 | 2,424 (1,313-3,534) | 144 (139-150) | 98,640 (88,778-108,502) | 542 (524-559) |

## Flappy Bird (one HTML file)

| Setup | Passed | Rounds | Time (s) | Turns | Output tokens | Lines |
|---|---|---|---|---|---|---|
| Qwen4-35B-A3B oQ4e, oMLX | 3/3 | 1, 1, 1 | 177 (164-220) | 4 (3-11) | 7,581 (6,701-15,808) | 557 (536-566) |
| Inkling 2 Mini oQ4e, oMLX | 3/3 | 1, 2, 1 | 299 (244-1,322) | 17 (10-59) | 22,641 (17,925-84,297) | 551 (534-551) |
| Inkling 2 Mini Bare Speed, MTPLX | 3/3 | 1, 1, 1 | 684 (272-755) | 37 (22-49) | 57,453 (26,016-63,855) | 631 (570-650) |
| Flint 1.1 int4, rec | 3/3 | 6, 5, 6 | 2,171 (1,811-2,699) | 82 (79-125) | 132,151 (130,015-143,358) | 465 (450-473) |
| Flint 1.1 Q4_K_XL, Splash, disqualified | 2/2 | 2, 7 | 1,158 (601-1,714) | 64 (37-91) | 93,814 (77,150-110,477) | 428 (418-437) |

## Benford's law visualizer (one HTML file)

| Setup | Passed | Rounds | Time (s) | Turns | Output tokens | Lines |
|---|---|---|---|---|---|---|
| Qwen4-35B-A3B oQ4e, oMLX | 3/3 | 1, 1, 1 | 142 (119-164) | 14 (12-16) | 11,100 (9,783-12,417) | 410 (397-423) |
| Inkling 2 Mini oQ4e, oMLX | 3/3 | 2, 1, 1 | 170 (158-181) | 14 (14-15) | 16,130 (15,276-16,984) | 426 (388-465) |
| Inkling 2 Mini Bare Speed, MTPLX | 3/3 | 2, 1, 1 | 227 (183-271) | 20 (15-24) | 23,982 (19,927-28,037) | 519 (517-521) |
| Flint 1.1 int4, rec | 3/3 | 2, 1, 1 | 535 (462-608) | 42 (42-42) | 58,108 (51,765-64,450) | 453 (445-461) |
| Flint 1.1 Q4_K_XL, Splash, disqualified | 2/2 | 1, 1 | 278 | 12 | 43,103 | 375 |

## Benford's law visualizer with a Rust backend

| Setup | Passed | Rounds | Time (s) | Turns | Output tokens | Lines |
|---|---|---|---|---|---|---|
| Qwen4-35B-A3B oQ4e, oMLX | 3/3 | 1, 3, 1 | 1,770 (835-2,705) | 36 (15-57) | 35,838 (15,791-55,884) | 714 (657-771) |
| Inkling 2 Mini oQ4e, oMLX | 3/3 | 3, 1, 1 | 380 (372-389) | 26 (23-28) | 26,130 (25,744-26,516) | 656 (631-682) |
| Inkling 2 Mini Bare Speed, MTPLX | 3/3 | 2, 1, 1 | 514 (419-609) | 47 (37-57) | 45,843 (40,757-50,929) | 681 (665-697) |
| Flint 1.1 int4, rec | 3/3 | 7, 2, 1 | 2,226 (1,044-3,409) | 102 (102-103) | 83,952 (82,227-85,676) | 830 (806-855) |
| Flint 1.1 Q4_K_XL, Splash, disqualified | 1/1 | 2 | 931 | 77 | 99,939 | 644 |

## What they built

Repetition 1 of each setup, as the gate captured it after the run passed. Each image is what that model built from the same prompt.

### Weather app

<div style="display:flex;flex-wrap:wrap;gap:12px;align-items:flex-start"><figure style="margin:0;flex:1 1 200px;max-width:200px"><img src="images/suite/weather-qwen4-oq4e.webp" alt="Weather app, Qwen4-35B-A3B oQ4e, oMLX" style="width:100%;height:auto"><figcaption style="font-size:0.85em">Qwen4-35B-A3B oQ4e, oMLX</figcaption></figure><figure style="margin:0;flex:1 1 200px;max-width:200px"><img src="images/suite/weather-inkling-oq4e.webp" alt="Weather app, Inkling 2 Mini oQ4e, oMLX" style="width:100%;height:auto"><figcaption style="font-size:0.85em">Inkling 2 Mini oQ4e, oMLX</figcaption></figure><figure style="margin:0;flex:1 1 200px;max-width:200px"><img src="images/suite/weather-mtplx.webp" alt="Weather app, Inkling 2 Mini Bare Speed, MTPLX" style="width:100%;height:auto"><figcaption style="font-size:0.85em">Inkling 2 Mini Bare Speed, MTPLX</figcaption></figure><figure style="margin:0;flex:1 1 200px;max-width:200px"><img src="images/suite/weather-flint11-rec.webp" alt="Weather app, Flint 1.1 int4, rec" style="width:100%;height:auto"><figcaption style="font-size:0.85em">Flint 1.1 int4, rec</figcaption></figure></div>

### Flappy Bird, mid-game

<div style="display:flex;flex-wrap:wrap;gap:12px;align-items:flex-start"><figure style="margin:0;flex:1 1 140px;max-width:140px"><img src="images/suite/flappy-qwen4-oq4e.webp" alt="Flappy Bird, mid-game, Qwen4-35B-A3B oQ4e, oMLX" style="width:100%;height:auto"><figcaption style="font-size:0.85em">Qwen4-35B-A3B oQ4e, oMLX</figcaption></figure><figure style="margin:0;flex:1 1 140px;max-width:140px"><img src="images/suite/flappy-inkling-oq4e.webp" alt="Flappy Bird, mid-game, Inkling 2 Mini oQ4e, oMLX" style="width:100%;height:auto"><figcaption style="font-size:0.85em">Inkling 2 Mini oQ4e, oMLX</figcaption></figure><figure style="margin:0;flex:1 1 140px;max-width:140px"><img src="images/suite/flappy-mtplx.webp" alt="Flappy Bird, mid-game, Inkling 2 Mini Bare Speed, MTPLX" style="width:100%;height:auto"><figcaption style="font-size:0.85em">Inkling 2 Mini Bare Speed, MTPLX</figcaption></figure><figure style="margin:0;flex:1 1 140px;max-width:140px"><img src="images/suite/flappy-flint11-rec.webp" alt="Flappy Bird, mid-game, Flint 1.1 int4, rec" style="width:100%;height:auto"><figcaption style="font-size:0.85em">Flint 1.1 int4, rec</figcaption></figure></div>

### Benford visualizer, one HTML file

<div style="display:flex;flex-wrap:wrap;gap:12px;align-items:flex-start"><figure style="margin:0;flex:1 1 300px;max-width:300px"><img src="images/suite/benford-qwen4-oq4e.webp" alt="Benford visualizer, one HTML file, Qwen4-35B-A3B oQ4e, oMLX" style="width:100%;height:auto"><figcaption style="font-size:0.85em">Qwen4-35B-A3B oQ4e, oMLX</figcaption></figure><figure style="margin:0;flex:1 1 300px;max-width:300px"><img src="images/suite/benford-inkling-oq4e.webp" alt="Benford visualizer, one HTML file, Inkling 2 Mini oQ4e, oMLX" style="width:100%;height:auto"><figcaption style="font-size:0.85em">Inkling 2 Mini oQ4e, oMLX</figcaption></figure><figure style="margin:0;flex:1 1 300px;max-width:300px"><img src="images/suite/benford-mtplx.webp" alt="Benford visualizer, one HTML file, Inkling 2 Mini Bare Speed, MTPLX" style="width:100%;height:auto"><figcaption style="font-size:0.85em">Inkling 2 Mini Bare Speed, MTPLX</figcaption></figure><figure style="margin:0;flex:1 1 300px;max-width:300px"><img src="images/suite/benford-flint11-rec.webp" alt="Benford visualizer, one HTML file, Flint 1.1 int4, rec" style="width:100%;height:auto"><figcaption style="font-size:0.85em">Flint 1.1 int4, rec</figcaption></figure></div>

### Benford visualizer with Rust backend

<div style="display:flex;flex-wrap:wrap;gap:12px;align-items:flex-start"><figure style="margin:0;flex:1 1 300px;max-width:300px"><img src="images/suite/benford-rust-qwen4-oq4e.webp" alt="Benford visualizer with Rust backend, Qwen4-35B-A3B oQ4e, oMLX" style="width:100%;height:auto"><figcaption style="font-size:0.85em">Qwen4-35B-A3B oQ4e, oMLX</figcaption></figure><figure style="margin:0;flex:1 1 300px;max-width:300px"><img src="images/suite/benford-rust-inkling-oq4e.webp" alt="Benford visualizer with Rust backend, Inkling 2 Mini oQ4e, oMLX" style="width:100%;height:auto"><figcaption style="font-size:0.85em">Inkling 2 Mini oQ4e, oMLX</figcaption></figure><figure style="margin:0;flex:1 1 300px;max-width:300px"><img src="images/suite/benford-rust-mtplx.webp" alt="Benford visualizer with Rust backend, Inkling 2 Mini Bare Speed, MTPLX" style="width:100%;height:auto"><figcaption style="font-size:0.85em">Inkling 2 Mini Bare Speed, MTPLX</figcaption></figure><figure style="margin:0;flex:1 1 300px;max-width:300px"><img src="images/suite/benford-rust-flint11-rec.webp" alt="Benford visualizer with Rust backend, Flint 1.1 int4, rec" style="width:100%;height:auto"><figcaption style="font-size:0.85em">Flint 1.1 int4, rec</figcaption></figure></div>


## Decode speed

Five generations of a fixed prompt per setup, one engine running at a time. Tokens per second, median (lowest-highest).

| Setup | Tokens/s |
|---|---|
| Qwen4-35B-A3B oQ4e, oMLX | 120 (117-121) |
| Inkling 2 Mini oQ4e, oMLX | 118 (109-118) |
| Flint 1.1 int4, rec | 225 (219-227) |

## Run health

Swap was sampled at the start and end of each contest (57 finished runs sampled). Normal use was 6-9 GB.
5 runs ended with more than 12 GB of swap in use, all of them Flint 1.1 on rec. A run that pages says little about the model, so those runs were set aside and repeated; the tables hold only the repeats.

Engine versions: oMLX 0.8.5; MTPLX 2.13.0; rec 0.1.3; Splash, disqualified 1.6.0; pi 1.6.0.

## JetBrains Junie Local (separate harness)


[JetBrains Junie](https://junie.jetbrains.com) ships its own local engine and model ("Junie Local": Qwen3.8/3.6 blend, 4-bit MLX). Both the agent and the model differ from the four setups above, so the numbers cannot be compared with them. Junie refuses headless runs on locally served models, so the harness drives its interactive terminal UI inside a Rex block with `--brave` (always allow). That means turn and tool counts are not available. It also means a run's time is inflated whenever the interface does not print its completion marker, because the harness then waits out the 45-minute round timeout before running the gate. The weather and Flappy Bird times below are mostly that wait, not the model's working time. I stopped the run after two repetitions because it took so long.

| Task | Run | Result | Time (s) |
|---|---|---|---|
| ledger | 1 | visible 8/8, hidden 5/5 | 186 |
| ledger | 2 | visible 8/8, hidden 5/5 | 1204 |
| weather | 1 | passed in 2 round(s) | 2,994 |
| weather | 2 | passed in 1 round(s) | 2,732 |
| flappy | 1 | passed in 1 round(s) | 2,750 |

## How it was run

The machine is a Mac Studio M5 Max with 64 GB. Only one engine holds the GPU at a time: the suite stops the previous engine, waits for it to exit and then starts the next. The Mac stayed awake under `caffeinate`.

The agent is pi in print mode, one session per run, resumed with the gate's complaint when a round fails. The limits are 12 rounds, 3 hours in total and 45 minutes per round.

The engines and models:

- oMLX 0.8.5 served Qwen4-35B-A3B oQ4e and Inkling 2 Mini oQ4e. Both checkpoints include MTP weights. These runs did not record whether the server enabled MTP.
- MTPLX runs Inkling 2 Mini Bare Speed, the baseline for Inkling's native MTP head.
- rec, Recursive's runtime, runs Flint 1.1 int4 with a 262,144-token context.
- Splash ran Flint 1.1 UD-Q4_K_XL (GGUF) with Flint's DFlash2 draft, also at 262,144 tokens. Splash 1.6.0 lacked Qwen4 support. [Splash 1.8.2 supports Qwen4 oQh v2](https://github.com/jundot/omlx/releases/tag/v0.8.7). This comparison used Splash only for Flint.

Ollama is not in this suite. It was the first setup I measured on this machine and I now treat it as a fallback, so I did not repeat it; [the earlier page](qwen4-vs-inkling) has it.

Every task has a gate (`agent-bench/<task>/gate.sh`) that opens the result in real Chrome, or builds and launches the app. The gates, prompts and references are in the repository.

## Caveats

### Gate history

I corrected the Benford gates while repetition 1 was running. Empty input no longer demands verdict text. The chart is captured with an element screenshot, because an earlier fixed clip missed a chart below the fold and called two different charts identical. A dropped connection now reports a message instead of a traceback. Each change only loosens a check, so a page that passed earlier still passes, but round counts and times in repetition 1 are inflated for setups that hit a false failure. That is why some setups show 2 or 3 rounds there, and why the Benford tables take time, turns, tokens and lines from repetition 2 onward when it exists.

### Discarded and rerun

MTPLX's first attempt at repetition 2 failed in seconds on every task, because a leftover engine process had starved its server of memory. Six Flint 1.1 (rec) runs had 12 to 25 GB of swap in use at the start or the end, against 6 to 9 GB elsewhere: weather and Flappy Bird in repetition 2, and weather, Flappy Bird, Benford and Benford with Rust in repetition 3. I set those aside and repeated them, so only the repeats are in the tables. Repetition 1 of Flint on rec has no swap record, because sampling started after it ran.

### The setups differ in more than one thing

Models, quantizations and engines change together, and the context window was 64k tokens for Qwen4 and 256k for Inkling and Flint. The page compares setups someone might actually run. The only single-factor comparison in it is Inkling on oMLX against MTPLX.

### Small samples and small tasks

Each cell has three repetitions at most, from one machine in one night. A median over three runs shows a pattern, not a ranking with error bars. The tasks are also small: they show whether an unattended local agent can finish bounded work, not how it behaves on a large codebase.

## Splash with Flint 1.1 was dropped

Flint 1.1 (Q4_K_XL GGUF with its DFlash2 draft) on Splash ran repetitions 1 and 2, and I then removed it from the suite as impractical. Weather took 1,313 to 3,534 s, Flappy Bird needed up to 7 rounds, and the repetition 2 Benford with Rust backend run hit a 45-minute round timeout and was stopped unfinished. I did not run it on the hard tasks or the decode-speed test, and I cancelled repetition 3. Its rows stay in the tables, labelled, for the record. Two runs per cell is too few to say how it compares with rec, and this page does not claim to.
