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
