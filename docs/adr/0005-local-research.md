# 0005. Separate public search planning from private research

Accepted on 2027-01-01.

## Context

The local research assistant combines personal notes and public search excerpts. A cloud coordinator with ordinary agent permissions could send private material to external providers. A later page change could also invalidate source references.

## Decision

The CLI keeps versioned SQLite snapshots outside the repository by default. It uses lexical search and passes only selected passages to Inkling over loopback. It checks that each finding quotes a passage from a matching source ID.

The optional OpenCode Go planner receives only an explicit public topic with no tool access. The CLI limits the planner to a Go subscription model, requires confirmation of disabled overage and checks usage limits. Tavily receives public queries. Imported results never travel back to the planner. Saved Tavily search JSON can enter the same archive without another network request.

## Consequences

Operators can search notes, follow cross-links and inspect prior snapshots without running a model. Local inference is required for synthesis. Changed documents accumulate private plaintext history. The source IDs preserve evidence but cannot guarantee the accuracy of an inference. The cloud planner cannot refine a query using private notes, and the operator must manage account billing controls.
