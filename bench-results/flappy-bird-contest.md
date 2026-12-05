# Flappy Bird contest: nine setups (2026-11-24, Qwen4 added 2026-12-05)

Each setup is asked to build a Flappy Bird game for phones as one `index.html`, from the same prompt, by itself, with
nothing else running. Flint, MTPLX and inferd serve Inkling 2 Mini locally and run in pi, as in the
[weather contest](weather-app-contest). Sonnet 5.5 (Claude Code, `claude -p`), Ember-1 and DeepSeek V4.1 Flash (both on the Fireworks API, in pi) are cloud reference
points: different models, so read them as yardsticks, not as engine results.
One run each on one machine; see the disclaimer on the [home page](../).

## The task and the gate

The prompt ([`prompt.txt`](https://github.com/gAmUssA/agent-bench/blob/main/agent-bench/flappy/prompt.txt)) asks for a
self-contained page that fills a portrait phone screen, flaps on any tap, has ready, playing and game-over screens, and
exposes `window.game` (state, score, bird, pipes) for the checker.

The supervisor keeps going until the gate passes (12 rounds or 3 hours at most). The gate opens the page in Chrome with a
390x844 touch viewport and requires: no external requests, no JavaScript errors, no scrolling, a tap that starts play, an
animating frame, game over when left alone, a tap that restarts, and a simple bot that passes at least one pipe.

## Results

| | Flint | MTPLX | inferd | Qwen4 4-bit | Qwen4 oQ4e (oMLX) | Qwen4 nvfp4 (Ollama) | Sonnet 5.5 | Ember-1 | DeepSeek V4.1 Flash |
|---|---|---|---|---|---|---|---|---|---|
| Model and harness | Inkling 2 Mini, pi | Inkling 2 Mini, pi | Inkling 2 Mini, pi | Qwen4-35B-A3B 4-bit, pi | Qwen4-35B-A3B oQ4e-mtp, pi | Qwen4-35B-A3B nvfp4, pi | Sonnet 5.5, Claude Code | Ember-1, pi | DeepSeek V4.1 Flash, pi |
| Where it runs | Local (Flint) | Local (MTPLX) | Local (inferd) | Local (oMLX) | Local (oMLX) | Local (Ollama) | Cloud (Anthropic API) | Cloud (Fireworks API) | Cloud (Fireworks API) |
| Gate | passed | passed | passed | passed | passed | passed | passed | passed | passed |
| Rounds needed | 1 | 1 | 1 | 2 | 1 | 2 | 1 | 1 | 1 |
| Wall time | 255 s (4 min) | 458 s (8 min) | 783 s (13 min) | 2492 s (42 min) | 1665 s (28 min) | 370 s (6 min) | 106 s | 77 s | 312 s (5 min) |
| Model turns | 14 | 16 | 20 | 49 | 66 | 15 | 6 | 5 | 20 |
| Tool calls | 14 | 15 | 19 | 47 | 67 | 13 | 2 | 4 | 19 |
| Output tokens | 26,529 | 23,896 | 24,709 | 245,585 | 71,110 | 25,081 | 19,088 | 6,192 | 49,923 |
| index.html | 408 lines | 504 lines | 697 lines | 652 lines | 776 lines | 488 lines | 348 lines | 489 lines | 697 lines |
| **Cost of the run** | **$0** (local) | **$0** (local) | **$0** (local) | **$0** (local) | **$0** (local) | **$0** (local) | **$0.18** | **$0.13** | **$0.09** |

Qwen4 nvfp4 on Ollama also needed two rounds: its bot never passed a pipe in round 1, and the gate asked it to check the gaps, the tap and the `window.game` state. Qwen4 4-bit needed two rounds too: its first page drew no bird where `window.game.bird` said it was, and the gate's message sent it back to fix that.
Turns and tool calls are counted from each harness's own session log, so they are comparable in size, not exactly in meaning.
These are Flint's second run. Its first run (2 rounds, 605 s) passed an earlier gate while drawing only sky and clouds, so the gate was tightened to require a visible bird and Flint was rerun. The first run's page is kept in the repository history, not hosted.

## Cost

Local runs cost nothing in API fees; electricity is not counted. Sonnet 5.5's figure is Claude Code's session total. The Fireworks figures are pi's accounting from each model's listed per-token price. One run each, so an order of magnitude.

## Play them

The nine games, exactly as each model wrote them, with no edits. Open them on a phone:
[Flint](../demos/flappy/flint/), [MTPLX](../demos/flappy/mtplx/), [inferd](../demos/flappy/inferd/),
[Qwen4 4-bit](../demos/flappy/qwen4-4bit/), [Qwen4 oQ4e](../demos/flappy/qwen4-oq4e/), [Qwen4 nvfp4 on Ollama](../demos/flappy/qwen4-ollama/), [Sonnet 5.5](../demos/flappy/sonnet/), [Ember-1](../demos/flappy/ember/) and [DeepSeek V4.1 Flash](../demos/flappy/deepseek/).

## What each one built

Each strip shows the ready screen, a frame during play and the game-over screen, captured by the gate.

**Flint** (second run):

![Flint's game: ready screen with bird, a pipe during play, game-over screen with restart prompt](../assets/flappy/flint.png)

**MTPLX**:

![MTPLX's game: ready screen with title and bird, a pipe during play, a game-over screen with score and best](../assets/flappy/mtplx.png)

**inferd**:

![inferd's game: title with bird on the ready screen, a pipe during play, a game-over card with score and best](../assets/flappy/inferd.png)

**Qwen4 4-bit** (ready screen, the frame after the bot's run ended at a score of 24, restart state):

![Qwen4 4-bit's game: title and bird on the ready screen, pipes with caps and a game-over card showing a new best of 24, a restart state](../assets/flappy/qwen4-4bit.png)

**Qwen4 oQ4e (oMLX)** (ready screen, a frame mid-run at score 25, game-over card):

![Qwen4 oQ4e's game: yellow title and bird on the ready screen, pipes with caps and a score of 25 during play, a game-over card](../assets/flappy/qwen4-oq4e.png)

**Qwen4 nvfp4 (Ollama)** (ready screen, the frame after the bot's run ended at a score of 7, restart state):

![Qwen4 nvfp4's game: title and bird on the ready screen, pipes and a game-over card with a new best of 7, a restart state](../assets/flappy/qwen4-ollama.png)

**Sonnet 5.5**:

![Sonnet's game: ready screen with title and bird, pipes during play, a game-over card with score and best](../assets/flappy/sonnet.png)

**Ember-1**:

![Ember-1's game: title and bird on the ready screen, a pipe during play, a game-over card with score and best](../assets/flappy/ember.png)

**DeepSeek V4.1 Flash**:

![DeepSeek's game: large title, bird and best score on the ready screen, a pipe during play, a game-over panel](../assets/flappy/deepseek.png)

My reading of the screenshots:

- **Flint:** complete and readable: clouds, bird, pipes with caps, ground, a score and a restart prompt. The ready-screen prompt overlaps the bird slightly, and the game-over screen lacks a score card, so it is the plainest of the three.
- **MTPLX:** clean and complete: sun, clouds, bird, pipe with caps, ground, readable overlays.
- **inferd:** complete and close to MTPLX in look: sun, clouds, pipes with caps, striped ground, a title and a game-over card. The ready-screen bird sits on the title and the card is semi-transparent, so a pipe shows through it.
- **Ember-1:** complete and tidy, with a sun, clouds, a game-over card and a restart prompt. The card overlaps a pipe, and the ground and bird are plain.
- **DeepSeek V4.1 Flash:** the most designed of the cloud runs: a big title, a glassy score panel and a sun glow. The panel is semi-transparent and a pipe shows through it.
- **Qwen4 4-bit:** complete and clean: sun, clouds, bird, shaded pipes with caps, striped ground, a titled ready screen and a score card with a new-best marker. The overlay text is faint on the dark game-over tint.
- **Qwen4 oQ4e:** the most complete of the three Qwen4 games: a yellow title, bird, shaded pipes with caps, a big score and a card. The overlay text is faint on the card.
- **Qwen4 nvfp4 (Ollama):** plain but working: pale ground, bird, pipes and a cream game-over card; the "Tap to start" text sits on top of the bird's cloud.
- **Sonnet 5.5:** the most polished (hills, striped ground, score card). One flaw: a pipe's cap sits offset from its body.

None of the nine was played by a person; the games were judged from gate screenshots and the bot.

## Other contest

The same setups also built a native macOS app in the [weather-app contest](weather-app-contest).

## Caveats

- Qwen4 is a different model from the Inkling rows, served by oMLX 0.8.5. Qwen4 3-bit failed this contest at output caps of 16k and 32k (12 rounds each; the last gate failure was a canvas that did not fill the phone screen) and is not in the table. It used 245,585 output tokens in 42 minutes, the most of any setup here.

- One run per setup. Three or more runs are needed before ranking anyone.
- The gate is a floor, not a grade. It now checks that the bird is drawn where the hook says, but it cannot judge looks or feel. MTPLX and Sonnet were rechecked against the tightened gate and still pass.
- inferd ran after the other setups, with its own settings (2 agents, 64k context, DFlash2 drafter); I did not compare swap use with the earlier runs, so its slower time against MTPLX is not a clean engine comparison.
- The machine had heavy swap in use during these runs, which can lengthen local wall times.
- Re-run it: `TASK=flappy bash agent-bench/weather/contest.sh flint mtplx inferd sonnet`.
