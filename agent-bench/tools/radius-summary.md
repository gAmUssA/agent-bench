## TL;DR

Seven models served by Radius (pi's hosted gateway) ran the same coding-agent suite as the local-model page: four small agent tasks and four build-from-scratch contests, once each, through the same agent (pi). Six of seven finished every contest. The seventh, Flint, did not build the weather app and ran into the 45-minute round limit on the three web contests.

- **GLM-5.3 Flash was the quickest and cheapest.** It passed every hidden test and every contest, in 69 s (Benford page), 79 s (Flappy Bird), 146 s (Benford with Rust) and 233 s (weather app), for $0.06 across the four contests.
- **Kimi K3.1 Pro and Kimi K3 were steady.** Both passed everything in one round, between 179 and 378 s per contest, for about $1 across the four contests. They were not distinguishable from each other in one run.
- **DeepSeek V4.1 Flash passed everything for $0.20**, but it took far more turns than the Kimi models (60 on Flappy Bird against 6–7) and was slower on that task (495 s).
- **GLM-5.3 and Mistral Large 4 were slower and dearer without being better.** Mistral needed two rounds on the Benford page (1,236 s) and 917 s for Flappy Bird; GLM-5.3 took 864 s on Flappy Bird.
- **Flint (free) handled the four small agent tasks**, with one hidden test missed on ledger, but not the app tasks. The weather app failed because the gateway rejects image input and Flint tried to read a screenshot. On Flappy Bird and both Benford tasks the app passed the check, but the agent never finished and was stopped at the 2,700 s round limit.

## What to run

| If you want | Use | Why |
|---|---|---|
| A hosted default for everyday agent work | GLM-5.3 Flash | Fastest or near-fastest everywhere, all hidden tests passed, $0.06 for four app builds |
| A bigger model for harder work, with steady times | Kimi K3.1 Pro | Passed everything in one round, 179–368 s per contest; priced below Kimi K3 for the same results |
| The lowest cost among models that took more turns | DeepSeek V4.1 Flash | $0.20 for four builds; expect more turns and a slower Flappy Bird |
| Free, for small bounded fixes | Flint | Passed the four agent tasks (163–807 s); do not use it for tasks that build and test an app |
| GLM-5.3 or Mistral Large 4 | Not needed here | No result the cheaper models did not match, with longer times |

This is one run per model. Differences of a few tens of seconds, and the order of models that finished close together, are inside the run-to-run spread seen on the local page. The large gaps (GLM-5.3 Flash against Mistral Large 4, the paid models against Flint on app tasks) are the findings to rely on.

Three models in the Radius price table are not on this plan and were not tested: MiniMax M3, MiniMax M3.1 Flash and GLM-5.4. The gateway answers them with `402 plan_model_not_included`.
