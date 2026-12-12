# Qwen4 vs Inkling 2 Mini: three repetitions, two engines (2026-12-05)

Qwen4-35B-A3B and Inkling 2 Mini, each on Ollama and on oMLX, run three times through the same checks as the rest of this site: the three agent tasks (ledger, shop, planner), the weather app and Flappy Bird contests, and a Java/Kotlin/Swift code test. The run was unattended overnight (about 5 hours). Cells show the median, then the range across the 3 runs.

One machine, one night, three runs per cell; see the disclaimer on the [home page](../). Qwen4 contest run 1 is the earlier daytime run, not a fresh one.

## Result

Every one of the 24 contest runs passed its gate, and every code test compiled and ran. The differences are in the hidden shop tests and in speed.

Qwen4 got to a passing app faster, mostly on Ollama. The median weather app took 255 s for Qwen4 against 1,279 s for Inkling on Ollama (5x), and 346 s against 394 s on oMLX (1.1x). Flappy Bird medians were 271 s against 862 s on Ollama and 161 s against 320 s on oMLX. Qwen4 on oMLX had one slow run in each contest (685 s weather, 1,665 s Flappy Bird), so its range is wide.

Inkling was more reliable on hidden tests. It passed all 6 hidden shop tests in 6 of 6 runs, while Qwen4 missed one or two of them in 4 of 6 runs.

The engine mattered more for Inkling than for Qwen4. Inkling on Ollama was the slowest setup in both contests, and on oMLX it was about 3x quicker on weather. Qwen4 was fast on both.

## Agent tasks (ledger, shop, planner)

Visible tests are 8 per task and always passed. Hidden tests total 18 (5 + 6 + 7). Time is the sum of the three tasks.

| Setup | Total time (s) | Hidden shop tests (3 runs) | Hidden total (3 runs) | Turns (3 tasks) | Malformed calls |
|---|---|---|---|---|---|
| Qwen4 nvfp4, Ollama | 118 (113–131) | 4/6, 4/6, 6/6 | 16/18, 16/18, 18/18 | 24 (20–25) | 0 |
| Qwen4 oQ4e, oMLX | 132 (116–137) | 5/6, 6/6, 4/6 | 17/18, 18/18, 16/18 | 26 (22–28) | 0 |
| Inkling 2 Mini, Ollama | 251 (212–294) | 6/6, 6/6, 6/6 | 18/18, 18/18, 18/18 | 27 (26–34) | 0 |
| Inkling 2 Mini oQ4e, oMLX | 179 (130–201) | 6/6, 6/6, 6/6 | 18/18, 18/18, 18/18 | 20 (18–23) | 0 |

## Weather app (macOS, SwiftUI)

| Setup | Passed | Rounds | Time (s) | Turns | Output tokens | Lines |
|---|---|---|---|---|---|---|
| Qwen4 nvfp4, Ollama | 3/3 | 1, 1, 1 | 255 (154–448) | 27 (14–29) | 14,197 (11,254–16,017) | 626 (555–655) |
| Qwen4 oQ4e, oMLX | 3/3 | 1, 1, 1 | 346 (320–685) | 38 (34–88) | 20,857 (18,696–35,691) | 695 (641–807) |
| Inkling 2 Mini, Ollama | 3/3 | 2, 1, 1 | 1,279 (1,031–2,716) | 56 (49–96) | 65,842 (62,646–77,166) | 880 (795–897) |
| Inkling 2 Mini oQ4e, oMLX | 3/3 | 1, 1, 1 | 394 (378–766) | 39 (37–77) | 27,775 (24,216–46,010) | 655 (641–734) |

## Flappy Bird (one HTML file)

| Setup | Passed | Rounds | Time (s) | Turns | Output tokens | Lines |
|---|---|---|---|---|---|---|
| Qwen4 nvfp4, Ollama | 3/3 | 2, 1, 1 | 271 (140–370) | 15 (5–17) | 23,186 (8,031–25,081) | 510 (489–562) |
| Qwen4 oQ4e, oMLX | 3/3 | 1, 1, 1 | 161 (157–1,665) | 6 (3–66) | 9,797 (8,501–71,110) | 523 (521–777) |
| Inkling 2 Mini, Ollama | 3/3 | 1, 1, 1 | 862 (766–2,042) | 27 (23–70) | 55,840 (53,504–101,220) | 673 (599–682) |
| Inkling 2 Mini oQ4e, oMLX | 3/3 | 1, 1, 1 | 320 (278–2,746) | 24 (11–38) | 25,702 (20,956–33,083) | 578 (529–591) |

## Java, Kotlin and Swift

A single prompt per language through Ollama, graded by compiling and running the output. All 18 runs (2 models x 3 languages x 3 runs) compiled and printed the expected output.

| Model | Tokens generated per language (Java / Kotlin / Swift) | Decode speed |
|---|---|---|
| Qwen4 nvfp4 | 174–177 / 204 / 184 | 59–104 tok/s |
| Inkling 2 Mini | 921–1,115 / 822–1,153 / 1,069–1,385 | 48–118 tok/s |

Qwen4 wrote working answers in about a fifth of the tokens Inkling used, so at similar tok/s it finishes sooner.

## Caveats

- Each model ran at its configured output cap: 16k for Inkling, 32k for Qwen4. That favours Qwen4 on long outputs.
- Different quantisations and runtimes: Qwen4 nvfp4 on Ollama and oQ4e on oMLX; Inkling oQ4e on oMLX and the Ollama build `inkling-2-mini-ctx64k`.
- The Java/Kotlin/Swift test runs on Ollama only, so oMLX has no code-test column.
- Qwen4 contest run 1 is the daytime run from the [weather](weather-app-contest) and [Flappy Bird](flappy-bird-contest) pages; Inkling ran all 3 overnight. Qwen4 3-bit failed earlier and is not repeated here.
- Wall time includes model load. The Ollama Inkling spread (1,031–2,716 s on weather) is wide enough that I would not trust a single run.
- Screenshots were spot-checked for two of the fastest runs (Qwen4 oQ4e Flappy run 3 and Qwen4 Ollama weather run 2); both render correctly.
