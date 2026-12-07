
If you leave a local model alone with a coding agent, does working software come out, how fast, and how often does it need to be sent back? This page answers that for four model and engine setups on one Mac Studio M5 Max (64 GB), using eight tasks that each stand in for a different kind of everyday coding work. Every run is judged by an automated check the model never sees, not by how the result looks to a reader. The agent is [pi](https://github.com/badlogic/pi-mono) throughout; Junie is covered separately because it is a different agent.

## What each task tells you in practice

| Task | What the agent is asked to do | The everyday job it stands in for | A pass means |
|---|---|---|---|
| **Ledger** | Fix three planted bugs and add one method in a small Python package | The Monday-morning bug fix | The model can read a small codebase, run its tests and change only what it should |
| **Shop, Planner** | Harder multi-file changes where the visible tests pass long before the work is right | A change that touches config, graph and scheduler at once | Behavior is right on hidden tests, not just the visible ones |
| **Monorepo** | The same kind of fix as shop, buried in about 120,000 tokens of look-alike modules that no context under test can hold | Fixing a bug in a codebase far larger than the model's context, where grep returns hundreds of plausible hits | The agent finds the live code from the tests instead of editing a decoy, and behavior is right on hidden tests |
| **Weather app** | Build a native macOS SwiftUI app from nothing against a live weather API | Starting a real app in a toolchain the model must drive itself (Swift build, frameworks, a window on screen) | The app builds, opens a window, shows seven weekday names and a live temperature |
| **Flappy Bird** | One self-contained HTML file for phones, with a test hook | Interactive front-end work: state machine, animation, touch input | A bot can play it and score, on a phone-sized screen, with no console errors |
| **Benford visualizer** | A single page that parses pasted numbers, counts first digits and charts them against Benford's law | Data handling with an exact numerical spec and awkward input (exponents, zeros, junk tokens) | Its numbers match an independent calculation on six inputs, and the chart redraws |
| **Benford with a Rust backend** | The same page, but a standard-library-only Rust server does the work behind a JSON API | A small full-stack feature: a backend, an API contract, a page that calls it, offline build, speed | The API is right on one million numbers inside 8 s and the page really uses it |

How to read the tables:

- **Passed** counts runs that reached the gate in the allowed rounds (12 rounds or 3 hours). A model saying "done" never counts; only the gate does.
- **Rounds** is how many times the model had to be sent back with the gate's complaint. 1 means it shipped on the first try, which is what you want from an unattended agent.
- **Time** is wall-clock seconds from start to a passing gate, including every retry. It is the number a developer waiting for the result feels.
- Cells show the median and, in brackets, the range over the repetitions. No cell is a best run.
