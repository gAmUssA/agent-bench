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
