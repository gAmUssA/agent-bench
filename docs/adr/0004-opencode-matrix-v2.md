# 0004. Separate OpenCode matrix protocols

Accepted on 2026-12-28.

## Context

The first eight trials exposed an ambiguous return type, two unchanged submissions and a background search that consumed the entire session budget. Changing instructions or permissions during the run would give some profiles different conditions. The original runner also fingerprints its own source.

## Decision

Freeze matrix.py and its records. Run matrix_v2.py in a fresh private directory against the same task plan and graders. Publish exercise interfaces in TASK.md and keep the grading files private. Restrict file discovery and record whether the submitted source differs from its initial state. Give every verified trial one outcome and one reporting group. Retain every failure in the end-to-end denominator.

## Consequences

Protocol 2 uses a separate record tree, schema and fingerprint. It shares the per-root execution lock with protocol 1. The reporter requires an explicit version selection for v2. Do not combine runs or convert v1 attempts into v2 measurements. Changes to the shared runner or the contract file require a fresh v2 run. See the [runbook](../../agent-bench/tools/matrix.md#protocol-v2) for the record format and checks.
