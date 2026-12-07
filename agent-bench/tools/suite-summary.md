## TL;DR

Four local model setups ran the same eight coding tasks through the same agent (pi) on one Mac Studio M5 Max with 64 GB, three times each. All four finished every contest task. What differs is how long it took, how many times the agent had to be sent back, and whether the code was right on tests it never saw.

- **Qwen4-35B-A3B on oMLX is the quickest to a working result** (weather app in 256 s, Flappy Bird in 177 s, Benford page in 142 s), but it misses two of six hidden shop tests in every run.
- **Inkling 2 Mini passes every hidden test** and is fast enough: 21–96 s on the harder agent tasks, and on the Benford-with-Rust task 380 s (oMLX) and 514 s (MTPLX).
- **Flint 1.1 on rec decodes almost twice as fast as the others (225 vs 118–125 tokens/s) and still finishes the app tasks last.** The weather app took 1,840 s against 256 s for Qwen4, and Flappy Bird 2,171 s against 177 s. It wrote about 8 times the output tokens and needed 5–6 rounds on Flappy Bird. Tokens per second tells you little about time to a working result.
- **Inkling on oMLX and on MTPLX could not be told apart.** Run-to-run spread within one setup was larger than the gap between the two engines.
- **Splash was dropped.** After two repetitions of Flint 1.1 on it, with 45-minute round timeouts and up to 7 rounds on Flappy Bird, it was judged impractical and removed.

## What to run

| If you want | Use | Why |
|---|---|---|
| A default agent you can leave alone | Inkling 2 Mini oQ4e on oMLX | 12 of 12 contest runs passed, all hidden tests passed on the harder agent tasks, never as slow as Flint |
| The shortest wait, and you will read the diff | Qwen4-35B-A3B oQ4e on oMLX | Fastest or tied on weather, Flappy Bird and Benford; its shop result was 4 of 6 hidden tests in all three runs, so check anything with business rules |
| Small bounded fixes | Flint 1.1 on rec | Fastest on ledger (16 s) and equal to the others on the monorepo bug; slow on anything that builds an app |
| A reason to switch engines for Inkling | None found | MTPLX decoded at 125 tokens/s against 118 on oMLX and finished tasks no more reliably; oMLX is the simpler install |
| Splash with Flint | Not recommended | Dropped after two repetitions as impractical |

Two things about running these yourself. Check swap before a long run. It sat at 6–9 GB for most runs, but reached 16–25 GB during some Flint runs and once because an engine process had been left running; the cause of the Flint spikes was not established. Those runs were repeated and the times barely moved (Flint weather median 1,967 s before, 1,840 s after; Flappy Bird 2,699 s and 2,171 s), so Flint's slowness is not paging. And agents leave processes behind; the weather agents started probe programs that were still running hours later.
