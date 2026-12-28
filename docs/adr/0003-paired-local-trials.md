# Compare local coding profiles on matched tasks

## Status

Accepted

## Date

2026-12-28

## Context

A single large test suite can dominate a score based on individual assertions. Repeated attempts on the same exercise share its difficulty. Treating those attempts as unrelated observations overstates the evidence.

## Decision

Score each independent agent session as a pass or a failure. Average five attempts per task, then give each task equal weight. Resample matched task differences for paired intervals. Keep the existing benchmark records intact and give the local matrix its own [record contract](../../agent-bench/tools/matrix.md).

## Consequences

A missing slot blocks the final report. A named two-task preview can ship separately. The private run directory supports resumption and audit. The public CSV omits transcripts and submissions. The 33 exercises account for most of the overall score, so the report also breaks out repository work.
