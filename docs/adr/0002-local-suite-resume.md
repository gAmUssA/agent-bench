# 0002. Bind local suite results to the engine configuration

## Status

Accepted

## Date

2026-12-20

## Context

Empty completion markers survived upgrades and failed commands. Archived results could be reused for a different decoder. Historical reports also assumed that every checkpoint with MTP weights enabled them.

## Decision

The three local stages share one runner. Group default runs by installed oMLX version, check the running server, and record the setup, version and saved decoder flags in versioned markers. Validate the results before resuming. Separate prefix-cache bypass measurements from default measurements. Keep the existing decoder summary and chart array format.

## Consequences

An old marker alone cannot skip work. Explicit run roots support separate experiments. The report can read old tables, but absent measurements stay unknown. A valid low score remains part of the sample. The [run contract](../../agent-bench/tools/suite-runs.md) describes the files and retry rules.
