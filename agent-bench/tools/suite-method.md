## How it was run

- **Machine:** Mac Studio M5 Max, 64 GB. One engine holds the GPU at a time; the suite stops the previous engine, waits for it to exit and then starts the next. The Mac stayed awake under `caffeinate`.
- **Agent:** pi in print mode, one session per run, resumed with the gate's complaint when a round fails. Limits: 12 rounds, 3 hours, 45 minutes per round.
- **Engines and models:** oMLX (Qwen4-35B-A3B oQ4e and Inkling 2 Mini oQ4e, both with their MTP heads), MTPLX (Inkling 2 Mini Bare Speed, the baseline for Inkling's native MTP head), rec (Flint 1.1 int4, Recursive's runtime, 262,144-token context) and Splash (Flint 1.1 UD-Q4_K_XL GGUF with Flint's DFlash2 draft, 262,144-token context). Splash supports Qwen3.x and Flint, not Qwen4 or Inkling, so Flint is the one model measured on two engines.
- **Not used:** Ollama. It was the first setup measured on this machine and is now treated as a fallback, so it is not repeated here; [the earlier page](qwen4-vs-inkling) has it.
- **Gates:** every task has a gate (`agent-bench/<task>/gate.sh`) that opens the result in real Chrome or builds and launches the app. The gates, prompts and references are in the repository.

## Caveats

- **Gate history.** The Benford gates were corrected while the first repetition ran: empty input no longer demands verdict text, the chart is captured with an element screenshot (an earlier fixed clip missed a chart below the fold and called two different charts identical), and a dropped connection reports a message instead of a traceback. Each change only loosens a check, so a page that passed earlier still passes, but round counts and times of repetition 1 are inflated for setups that hit a false failure. The Benford tables therefore take time, turns, tokens and lines from repetitions 2 onward when they exist.
- **Discarded and rerun.** MTPLX's first attempt at repetition 2 failed in seconds on every task because its server was starved of memory by a leftover engine process. Six Flint 1.1 (rec) runs (weather and Flappy Bird in repetition 2; weather, Flappy Bird, Benford and Benford with Rust in repetition 3) had 12-25 GB of swap in use at the start or the end, against 6-9 GB elsewhere, so they were set aside and repeated; only the repeats are in the tables. Repetition 1 of Flint on rec has no swap record, because sampling started after it ran.
- **The setups differ in more than one thing.** Models, quantizations and engines change together, and the context window was 64k tokens for Qwen4 and 256k for Inkling and Flint. The page compares setups someone might actually run; it does not isolate the effect of any one factor except Inkling on oMLX against MTPLX.
- **Round counts of the Benford tasks in repetition 1** were inflated by the gate problems above, which is why some setups show 2 or 3 rounds there.
- **Small samples.** Three repetitions per cell at most, one machine, one night. A median over three runs shows a pattern, not a ranking with error bars.
- **The tasks are small.** They show whether an unattended local agent can finish bounded work, not how it behaves on a large codebase.

## Splash with Flint 1.1 was dropped

Flint 1.1 (Q4_K_XL GGUF with its DFlash2 draft) on Splash ran repetitions 1 and 2 and was then removed from the suite as impractical: weather took 1,313-3,534 s, Flappy Bird needed up to 7 rounds, and the repetition 2 Benford with Rust backend run hit a 45-minute round timeout and was stopped unfinished. It was not run on the hard tasks or the decode-speed test, and its repetition 3 was cancelled. Its rows stay in the tables, labelled, for the record. Two runs per cell is too few to say how it compares with rec, and this page does not claim to.
