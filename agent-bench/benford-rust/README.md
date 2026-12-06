# Benford's law visualizer with a Rust backend

Same supervisor and contest runner as the [weather contest](../weather/README.md): the same page, but a std-only Rust server (`backend/`, built `--offline`) does the parsing and statistics behind `POST /api/analyze` and serves the page.
Run it with `TASK=benford-rust bash agent-bench/weather/contest.sh <setup>`.

- `prompt.txt`, `nudge.txt`: what the model is asked, and the retry text that carries the gate's message.
- `gate.sh`: shared `../benford/gate.py`. Opens the page in installed Google Chrome (1280x800) and compares `window.benford`
  with an independent calculation on edge-case tokens, 1000 Fibonacci numbers (conforms), 5000 seeded uniform numbers (does not),
  no numbers, and what each sample button puts in `#data`; checks ids, chart size, console errors and that the chart redraws.
- `reference/`: a passing page plus backend. The gate also posts one million numbers and requires an answer within 8 s.

## Manual validation of the gate

The gate needs Chrome (and cargo for the Rust variant), so CI cannot run it (`rules/testing-standards.md`, platform-bound
carve-out). Run this after changing the gate:

1. Accept: `bash gate.sh reference /tmp/benford-rust-accept` exits 0 and prints `gate passed`.
2. Reject: `bash gate.sh /tmp/empty-dir /tmp/benford-rust-none` exits 1 and names no `index.html` or the missing hook.
3. Reject, wrong answer: a copy of the reference with the first-digit rule broken exits 1 naming the first wrong field.

A pass means exit codes 0, 1, 1 and a sensible message each time. Open the PNGs in the out directory to see what was checked.

## Gate history

The gate was corrected while the first repetition ran. Every change loosens or fixes a check, so a page that passed earlier still passes;
only round counts and times of the first repetition (`-s1`) are inflated for setups that hit a false failure.

1. Empty input: `#verdict` text (Rust variant) and `data-level` (both variants) are no longer required when nothing was counted. The prompt never said what to show.
2. Chart comparison: the chart is now captured with an element screenshot. The old fixed clip missed a chart below the fold, so two different charts looked identical.
3. A server that drops the connection now fails the gate with a message instead of a Python traceback.
