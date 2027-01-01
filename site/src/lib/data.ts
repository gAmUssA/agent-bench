// Headline numbers for the home page. The pages in bench-results/ hold every run; these are the same
// figures (median of the counted runs for local setups, one run for hosted models) copied for the chart.
export const TASKS = [
  { id: 'weather', label: 'Weather app' },
  { id: 'flappy', label: 'Flappy Bird' },
  { id: 'benford', label: 'Benford page' },
  { id: 'benford-rust', label: 'Benford + Rust' },
] as const
export type TaskId = (typeof TASKS)[number]['id']

export type Bar = { name: string; note?: string; seconds: Record<TaskId, number | null>; capped?: TaskId[]; cost?: string }

export const LOCAL: Bar[] = [
  { name: 'Qwen4-35B-A3B', note: 'oMLX', seconds: { weather: 256, flappy: 177, benford: 142, 'benford-rust': 1770 } },
  { name: 'Inkling 2 Mini', note: 'oMLX', seconds: { weather: 697, flappy: 299, benford: 170, 'benford-rust': 380 } },
  { name: 'Inkling 2 Mini', note: 'MTPLX', seconds: { weather: 264, flappy: 684, benford: 227, 'benford-rust': 514 } },
  { name: 'Flint 1.1', note: 'rec', seconds: { weather: 1840, flappy: 2171, benford: 535, 'benford-rust': 2226 } },
]

export const HOSTED: Bar[] = [
  { name: 'GLM-5.3 Flash', seconds: { weather: 233, flappy: 79, benford: 69, 'benford-rust': 146 }, cost: '$0.06' },
  { name: 'DeepSeek V4.1 Flash', seconds: { weather: 270, flappy: 495, benford: 170, 'benford-rust': 221 }, cost: '$0.20' },
  { name: 'Kimi K3.1 Pro', seconds: { weather: 368, flappy: 273, benford: 179, 'benford-rust': 242 }, cost: '$0.97' },
  { name: 'Kimi K3', seconds: { weather: 378, flappy: 222, benford: 199, 'benford-rust': 273 }, cost: '$1.08' },
  { name: 'Mistral Large 4', seconds: { weather: 604, flappy: 917, benford: 1236, 'benford-rust': 580 }, cost: '$0.95' },
  { name: 'GLM-5.3', seconds: { weather: 233, flappy: 864, benford: 284, 'benford-rust': 399 }, cost: '$1.42' },
  { name: 'Flint', note: 'free', seconds: { weather: null, flappy: 2710, benford: 2704, 'benford-rust': 2705 }, capped: ['flappy', 'benford', 'benford-rust'] },
]

export const RECS = [
  'For local Inkling in OpenCode, try medium reasoning effort on Kafka Consumer. All three retests passed. Low was faster and missed a stale callback once. The other six tasks ran at default effort.',
  'Keep the bundled DSpark draft for Inkling 2 Mini. With pi, the four Python tasks took 3m 25s at the median. DFlash2 took 3m 28s and adding LoopCD to DSpark took 3m 59s. All three scored 84/84.',
  'For Qwen4 with pi, enable DFlash2. The median fell from 6m 03s to 3m 27s. Both setups scored 83/84, missing one discount rule for lowercase SKUs.',
  'Flint 1.1 on rec decodes about twice as fast as the others and still finished app builds last (weather app 1,840 s against 256 s for Qwen4). Keep it for small bounded fixes.',
  'For a hosted default, use GLM-5.3 Flash on Radius. It passed everything and built four apps in 69 to 233 s each, $0.06 at list price.',
  'For a bigger hosted model, Kimi K3.1 Pro passed everything in one round, 179 to 368 s per contest, about $1 for the four.',
  'Flint is free on Radius. It handled small fixes, failed the weather build and ran into the round limit on the web tasks.',
]

export const CURRENT = [
  { slug: 'opencode-teams', title: 'OpenCode with and without two helpers', sub: 'Inkling passed 8/9 solo and 7/9 with two helpers. See where the time went in all 45 attempts, including Qwen4 and GPT-6 Luna.' },
  { slug: 'omlx-0-8-10-dev1', title: 'oMLX 0.8.10.dev1 on M5 Max', sub: 'Six models, seven coding tasks and 84 speed measurements. Compare Muse Glimmer with Inkling, Qwen4 and three other local models.' },
  { slug: 'opencode-matrix', title: 'OpenCode on Inkling, Qwen4 and Mistral NeMo', sub: 'First results from Grade School and Ledger. The full comparison covers 40 tasks, five attempts and two reasoning settings for Inkling.' },
  { slug: 'inkling-opencode', title: 'Inkling with OpenCode on oMLX', sub: 'Compare 23 trials with pi, see how six Kafka retests changed the result and download the medium-effort profile.' },
  { slug: 'agentic-hard', title: 'Production Incident, Double Booking and Kafka Consumer', sub: 'Inkling with pi solved 8 of 9 trials and passed 71/72 hidden checks. See the Kafka miss and SwiftUI Settings Lab reference app.' },
  { slug: 'omlx-0-8-9', title: 'Inkling and Qwen4 on oMLX 0.8.9', sub: 'Compare 70 coding trials. DFlash2 cut Qwen4’s median time by 43%. Inkling finished within three seconds of its DSpark baseline.' },
  { slug: 'opencode-go', title: 'OpenCode Go on four coding tasks', sub: '20 of 21 models that finished passed every hidden check. Compare timings and tool calls across 85 attempts.' },
  { slug: 'pi-vs-opencode', title: 'pi vs OpenCode on Inkling and Qwen4', sub: 'Explore all 56 local trials. Inkling finished sooner with pi, while Qwen4 was faster and more accurate with OpenCode.' },
  { slug: 'mistral-5', title: 'Mistral 5 on a 64 GB Mac', sub: 'Explore Nano’s apps and compare its 14 coding attempts with Inkling and Qwen4. See where Flash stalled.' },
  { slug: 'omlx-0-8-7', title: 'Qwen4 and Inkling on oMLX 0.8.7', sub: '28 coding trials, 20 decode measurements and two new Three.js horses. Inkling passed all 84 hidden checks.' },
  { slug: 'local-engines-suite', title: 'Local coding agents, four setups', sub: 'Eight tasks, three runs each: Qwen4, Inkling 2 Mini and Flint 1.1 on oMLX, MTPLX and rec, with screenshots.' },
  { slug: 'hosted-models-radius', title: 'Hosted models on Radius', sub: 'Seven models on the coding suite, plus six Three.js horse attempts with timings and visual checks.' },
  { slug: 'fireship-horse', title: 'Fireship\'s horse prompt', sub: 'One prompt, nine setups: local and hosted models build an interactive 3D horse with Three.js.' },
]

export const EARLIER = [
  { slug: 'weather-app-contest', title: 'Weather-app contest', sub: 'Nine setups build a native macOS app' },
  { slug: 'flappy-bird-contest', title: 'Flappy Bird contest', sub: 'Nine setups build a mobile game' },
  { slug: 'qwen4-vs-inkling', title: 'Qwen4 vs Inkling 2 Mini', sub: 'Two models, two engines, three runs each' },
  { slug: 'README', title: 'Method', sub: 'How records are made and what is pinned' },
]

export const ARCHIVE = [
  { slug: 'inkling-2-mini-m5-max-studio', title: 'Inkling 2 Mini, five ways to run it', sub: 'MTPLX, oMLX, rec and llama.cpp compared' },
  { slug: 'unsloth-vs-ollama-inkling', title: 'Unsloth vs Ollama', sub: 'Early decode comparison and first agent runs' },
  { slug: 'agent-m5-max-64gb', title: 'Agent runs, M5 Max 64 GB', sub: 'pi, OpenCode and Claude Code harnesses' },
  { slug: 'agent-m1-max-64gb', title: 'Agent runs, M1 Max 64 GB', sub: 'The same tasks on older silicon' },
  { slug: 'm5-max-64gb', title: 'One-shot benchmark, M5 Max 64 GB', sub: 'Per-machine record' },
  { slug: 'm5-max-36gb', title: 'One-shot benchmark, M5 Max 36 GB', sub: 'Per-machine record' },
  { slug: 'm1-max-64gb', title: 'One-shot benchmark, M1 Max 64 GB', sub: 'Per-machine record' },
  { slug: 'm3-pro-36gb', title: 'One-shot benchmark, M3 Pro 36 GB', sub: 'Per-machine record' },
  { slug: 'm2-pro-32gb', title: 'One-shot benchmark, M2 Pro 32 GB', sub: 'Per-machine record' },
]

export const MACHINES = [
  { chip: 'M1 Max', mem: '64 GB', when: 'Aug and Oct 2026' },
  { chip: 'M2 Pro', mem: '32 GB', when: 'Aug 2026' },
  { chip: 'M3 Pro', mem: '36 GB', when: 'Aug 2026' },
  { chip: 'M5 Max', mem: '36 GB', when: 'Aug 2026' },
  { chip: 'M5 Max', mem: '64 GB', when: 'Oct to Dec 2026' },
]
