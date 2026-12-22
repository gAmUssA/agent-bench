# Qwen4 and Inkling on oMLX 0.8.7

21 December 2026 · Mac Studio M5 Max · 64 GiB · pi 1.10.0

**Follow-up** · [pi 1.11.0 vs OpenCode 2.6.6](pi-vs-opencode) runs both models through both harnesses. The measurements below use pi 1.10.0.

**I’d use Inkling 2 Mini for everyday coding.** It passed every hidden check and had the lower median time on three of four tasks. Qwen4 finished Shop nine seconds sooner at the median, with a missed discount in one of the five attempts. On the separate Three.js horse prompt, Qwen4 finished first. See both horses below.

The models worked on the same four Python packages through pi. Ledger covers a small bug fix, Shop adds discounts, Planner schedules jobs with dependencies, and Monorepo hides a small fix among similar modules. The [task fixtures and hidden tests](https://github.com/gAmUssA/agent-bench/tree/7cc163373d4ff283ebd93e45a53689b9c39710f8/agent-bench/tasks) are public. The models see only the regular tests.

## Matched four-task runs

Each time is the sum of Ledger, Shop, Planner and Monorepo within one repetition. This comparison uses the first three repetitions and excludes both extra Shop trials. Times in seconds exclude warmup, model switching and grading.

| Model | Archive times | New times | Median change | Hidden checks, archive → new |
|---|---|---|---|---|
| Qwen4 35B A3B | 176, 135, 140 | 218, 506, 187 | 140 → 218 (+56%) | 66/72 → 70/72 |
| Inkling 2 Mini | 213, 199, 220 | 192, 153, 198 | 213 → 192 (−10%) | 72/72 → 72/72 |

Qwen4’s 345-second Planner solution used 36,526 output tokens. Its other two attempts used 10,997 and 10,242. All three passed. The range matters when choosing a model for interactive work.

## Every scored trial

Times are median seconds with the minimum and maximum in parentheses. The last two columns show medians. The archive used three runs per task.

| Model | Task | Archive time | New time | Perfect hidden scores | Output tokens | Tool calls |
|---|---|---:|---:|---:|---:|---:|
| Qwen4 | Ledger | 23 (13–30) | 22 (21–54) | 3/3 | 2,082 | 10 |
| Inkling | Ledger | 25 (21–26) | 20 (18–21) | 3/3 | 1,999 | 4 |
| Qwen4 | Shop | 27 (23–30) | 50 (35–114) | 4/5 | 5,234 | 12 |
| Inkling | Shop | 61 (60–70) | 59 (54–70) | 5/5 | 5,573 | 5 |
| Qwen4 | Planner | 65 (55–113) | 108 (100–345) | 3/3 | 10,997 | 14 |
| Inkling | Planner | 96 (90–120) | 78 (60–98) | 3/3 | 7,489 | 6 |
| Qwen4 | Monorepo | 25 (20–27) | 38 (31–55) | 3/3 | 3,882 | 13 |
| Inkling | Monorepo | 21 (19–23) | 22 (18–30) | 3/3 | 1,891 | 6 |

All 28 attempts finished. Both models passed 109/109 visible checks and left the tests untouched. Inkling passed 84/84 hidden checks, Qwen4 82/84. These counts include repetitions of the same checks.

On Qwen4’s third Shop trial, the rules used product IDs without matching the cart’s canonical case. Replaying the hidden tests on the saved code reproduced both errors. The buy-one-get-one cart cost 900 instead of 450 cents and the mixed-case bundle cost 5,648 instead of 5,199 cents.

| Model | Total scored time | Output tokens | Calls | Failed calls | Malformed calls | Recorded compactions |
|---|---:|---:|---:|---:|---:|---:|
| Qwen4 | 1,064 s | 109,838 | 170 | 4 | 0 | 0 |
| Inkling | 664 s | 62,731 | 78 | 4 | 0 | 0 |

The [December 12 comparison](local-engines-suite) used oMLX 0.8.5 and pi 1.6.0. Earlier decoder settings were not fully recorded. This is a comparison of two setups with small samples. It cannot isolate the effect of upgrading oMLX. The new runs used one server with automatic model eviction, Qwen4 PLE memory mapping and Inkling’s bundled DSpark drafter. The task fixtures were unchanged.

## Fixed-prompt decode

The harness used temperature zero, one untimed warmup, then five timed generations of 400 tokens for each condition. Rates measure generated tokens after the first token, including reasoning. The first-token column measures time to the first streamed content or reasoning token on a warm model.

| Model | Prefix cache | Median tokens/s (range) | Median first token | Median prefix reused | Median reasoning tokens |
|---|---|---:|---:|---:|---:|
| Qwen4 | Default | 121.0 (116.2–122.3) | 54 ms | 51/55 | 394 |
| Qwen4 | Bypass | 125.9 (124.6–126.7) | 80 ms | 0/55 | 400 |
| Inkling | Default | 115.6 (113.7–116.2) | 71 ms | 51/52 | 398 |
| Inkling | Bypass | 114.3 (114.1–116.5) | 208 ms | 0/52 | 398 |

Archived medians were 120.2 tokens/s for Qwen4 and 117.5 for Inkling. The updated default medians are within 2% of those values. Keep prefix caching enabled for interactive use. On this repeated short prompt, both models returned the first token sooner with the cache. All ten bypass samples reported zero cached tokens. Almost the entire generation budget went to reasoning, so this test says little about useful code delivered per second.

macOS reported approximately 26.4 GiB of allocated swap. The machine recorded 1,243 swap-ins (about 19.4 MiB at 16 KiB per page) and zero swap-outs across these agent and decode tests. These are system-wide counters.

## The Three.js horse

Each model received the same prompt once, with no correction round.

> Create a realistic interactive 3D horse with Three.js.
> Make no mistakes.

| Model | December 18 | December 21 | Output tokens, earlier → new | Context compactions, earlier → new |
|---|---:|---:|---:|---:|
| Qwen4 | 43m 53s | 6m 45s | 167,187 → 33,322 | 11 → 0 |
| Inkling | 35m 37s | 12m 01s | 132,895 → 59,163 | 0 → 0 |

Both scenes loaded in Chrome without errors. Dragging rotated the camera, scrolling zoomed and the gait controls worked. The render check looks for a canvas with enough colour variation. I judged the proportions separately. Both horses looked like toys.

### Qwen4

![Qwen4’s brown horse with a segmented torso and thin legs on a grass field](images/horse/omlx-087-qwen4.png)

Qwen4 offered four gaits, a speed slider and coat controls. The body has visible seams. The scene loads Three.js from a CDN.

### Inkling

![Inkling’s horse with a long muzzle standing in a clearing among pine trees](images/horse/omlx-087-inkling.png)

Inkling put the horse in a clearing and let me click it to change gait. The mane and hooves are easier to see, but the muzzle is too long and the legs look mechanical. All assets loaded locally.

The [December 18 horse comparison](fireship-horse) used the same wording without the final period. Both new attempts generated far fewer tokens. Qwen4 also avoided eleven context compactions. The token counts come from pi’s assistant messages and exclude separate compaction work. A single attempt per model cannot establish a general speedup.
