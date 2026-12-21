# Fireship's horse prompt, nine setups, one attempt each (2026-12-18)

[See the December 21 Qwen4 and Inkling rerun on oMLX 0.8.7](omlx-0-8-7) for both new horses and a comparison with the original times below.

## TL;DR

Fireship benchmarks models with a single prompt, so I ran it on my setups. The prompt, word for word and sent once with no retries and no feedback:

```text
Create a realistic interactive 3D horse with Three.js.
Make no mistakes
```

Eight of nine setups produced a page that renders a horse you can orbit and zoom. None of the horses is realistic. The two Kimi models made the best-looking pages, by a wide margin, and they also took the most design liberty: both built a full landing page around the horse. Of the local models, Inkling 2 Mini on oMLX made the best horse. Inkling on MTPLX made a usable one in 872 s, the shortest local time. DeepSeek V4.1 Flash hit the 45-minute limit and left a page stuck on a loading screen.

This is one attempt each on one Mac Studio. "Better looking" below is my own judgement from the screenshots; the computer check only tells me a page rendered.

## Results

| Setup | Where | Time | Renders | Orbit and zoom | What it made |
|---|---|---|---|---|---|
| [Kimi K3.1 Pro](../demos/horse/kimi-k3.1-pro/) | Radius | 945 s | yes | yes | Landing page with a coat picker, gait buttons and a smooth, rounded horse; fonts come from Google Fonts |
| [Kimi K3](../demos/horse/kimi-k3/) | Radius | 673 s (1) | yes | yes | Landing page with the same idea, a more angular horse; fonts from Google Fonts |
| [Inkling 2 Mini oQ4e](../demos/horse/inkling-oq4e/) | oMLX, local | 2,137 s | yes | yes | Bay mare on a dusk field, three gaits, white socks |
| [Mistral Large 4](../demos/horse/mistral-large-4/) | Radius | 2,687 s | yes | yes | Low-poly horse in a park with fences, grass, camera modes and keyboard riding |
| [GLM-5.3](../demos/horse/glm-5.3/) | Radius | 747 s | yes | yes | Horse in a ranch scene with a day/night slider; the horse is small in frame |
| [Inkling 2 Mini MTPLX](../demos/horse/inkling-mtplx/) | MTPLX, local | 872 s | yes | yes | Chunky horse among pine trees; the head is the weak part |
| [Qwen4-35B oQ4e](../demos/horse/qwen4-oq4e/) | oMLX, local | 2,633 s | yes | yes | Cylinder body and thin legs, with gait buttons and a coat picker |
| [GLM-5.3 Flash](../demos/horse/glm-5.3-flash/) | Radius | 255 s | yes | yes | Small blocky horse among low-poly pines; fastest of all, in one 689-line file |
| [DeepSeek V4.1 Flash](../demos/horse/deepseek-v4.1-flash/) | Radius | 2,712 s (2) | no | no | Stuck on a "Bringing Aurelia into the light" loading screen |

1. Kimi K3 ran 12 rounds because of a harness bug I fixed afterwards (below); its own first round took 673 s. The extra rounds sent an empty message and changed nothing.
2. The agent hit the 2,700 s round limit and was stopped.

Local models served by MTPLX and oMLX ran with the prompt and nothing else. The Radius models got the same.

## Try them

Every app is published as the model left it, so you can open it and orbit the horse yourself: click a name in the table above, or the link under a screenshot. They need WebGL. The DeepSeek one will sit on its loading screen, as it did in my run.

The only change I made is in the two Kimi apps: their build wrote absolute `/assets/` paths, and I changed them to `./assets/` so the apps work from a subfolder. Each folder holds just the files the page loads, with no source code or `node_modules`.

## Screenshots

Each pair is the page 7 seconds after load, then after a mouse drag to orbit.

### Kimi K3.1 Pro

[Open the app](../demos/horse/kimi-k3.1-pro/)

![Kimi K3.1 Pro after load](images/horse/radius-kimi-k3.1-pro-t3.webp)

![Kimi K3.1 Pro after dragging](images/horse/radius-kimi-k3.1-pro-drag.webp)

### Kimi K3

[Open the app](../demos/horse/kimi-k3/)

![Kimi K3 after load](images/horse/radius-kimi-k3-t3.webp)

![Kimi K3 after dragging](images/horse/radius-kimi-k3-drag.webp)

### Inkling 2 Mini oQ4e

[Open the app](../demos/horse/inkling-oq4e/)

![Inkling 2 Mini oQ4e after load](images/horse/inkling-oq4e-t3.webp)

![Inkling 2 Mini oQ4e after dragging](images/horse/inkling-oq4e-drag.webp)

### Mistral Large 4

[Open the app](../demos/horse/mistral-large-4/)

![Mistral Large 4 after load](images/horse/radius-mistral-large-4-t3.webp)

![Mistral Large 4 after dragging](images/horse/radius-mistral-large-4-drag.webp)

### GLM-5.3

[Open the app](../demos/horse/glm-5.3/)

![GLM-5.3 after load](images/horse/radius-glm-5.3-t3.webp)

![GLM-5.3 after dragging](images/horse/radius-glm-5.3-drag.webp)

### Inkling 2 Mini MTPLX

[Open the app](../demos/horse/inkling-mtplx/)

![Inkling 2 Mini MTPLX after load](images/horse/mtplx-t3.webp)

![Inkling 2 Mini MTPLX after dragging](images/horse/mtplx-drag.webp)

### Qwen4-35B oQ4e

[Open the app](../demos/horse/qwen4-oq4e/)

![Qwen4-35B oQ4e after load](images/horse/qwen4-oq4e-t3.webp)

![Qwen4-35B oQ4e after dragging](images/horse/qwen4-oq4e-drag.webp)

### GLM-5.3 Flash

[Open the app](../demos/horse/glm-5.3-flash/)

![GLM-5.3 Flash after load](images/horse/radius-glm-5.3-flash-t3.webp)

![GLM-5.3 Flash after dragging](images/horse/radius-glm-5.3-flash-drag.webp)

### DeepSeek V4.1 Flash

[Open the app](../demos/horse/deepseek-v4.1-flash/)

![DeepSeek V4.1 Flash after load](images/horse/radius-deepseek-v4.1-flash-t3.webp)

![DeepSeek V4.1 Flash after dragging](images/horse/radius-deepseek-v4.1-flash-drag.webp)

## How it was run

- **Prompt:** `agent-bench/horse/prompt.txt`, byte for byte. The agent (pi) gets no other instructions, no file name and no feedback. A model decides for itself where the page lives and whether to use a build tool.
- **Setups:** the three local setups from the earlier local page (Qwen4 and Inkling oQ4e on oMLX, Inkling Bare Speed on MTPLX) and six Radius models from the hosted page. Flint is left out. Radius had credits left, which is why the hosted models are here.
- **Computer check:** `agent-bench/horse/gate.sh` finds the built page (`dist/`, `build/` or `index.html`), serves it locally, opens it in Chrome, and records screenshots after load, after 3 more seconds, after a drag and after a scroll. A page passes if it has a canvas that drew more than a flat colour. It does not judge the horse. The DeepSeek page passes this check on colours alone, so I count it as a failure after looking at it.
- **Limits:** 45 minutes per attempt, one attempt each.
- **Dependencies:** the models chose how to get `three` themselves. Qwen4 and MTPLX installed it into the project; Inkling oQ4e, Mistral and both Kimi models built a bundle with esbuild or Vite; GLM-5.3 and GLM-5.3 Flash load it from the jsdelivr CDN. DeepSeek downloaded the `Horse.glb` model that ships with the Three.js examples instead of modelling one. Kimi's pages also fetch Google Fonts.

## What went wrong in my harness

Two mistakes, both found while running, neither changes which pages rendered.

- The first version of the check looked at the project's source `index.html` before the built `dist/index.html`. For a Vite project the source page cannot resolve the bare `three` import, so it reported Kimi K3 as having no canvas. I fixed the lookup order and regraded every run; nothing else changed.
- The single-attempt setting (`MAX_ROUNDS=1`) did not reach the agent's terminal session, so a failed check led to more rounds. Only Kimi K3 hit that, for 11 empty rounds. I fixed the script. Editing it while the suite was still running made the last contest report a shell error after its result was already written; the result file is intact.

## What this does not show

One attempt each is a single sample, and a prompt with no spec leaves room for a model to take a different route. Kimi and DeepSeek built a whole page, Qwen4 and GLM-5.3 Flash built a toolbar and a field. That affects how a result looks as much as the horse does. I did not measure tokens or cost on this page.
