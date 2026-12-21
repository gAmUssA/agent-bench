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
