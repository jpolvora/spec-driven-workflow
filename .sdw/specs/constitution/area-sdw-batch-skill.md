# Area — sdw-batch-skill
<!-- sdw-constitution:managed area:sdw-batch-skill -->
## Current state

Move multi-specification coordination out of `sdw-orch`. `sdw-orch` keeps one job: execute one specification through the eight-step pipeline (implementation, scoring, delivery commit, code review, PR, convergence). A new `sdw-batch` skill owns the queue: it iterates the specification list, delegates each one to `sdw-orch` as an independent single run, waits for that run to finish, records the outcome, and only then dispatches the next specification.

### Design Intent

One orchestrator, one responsibility. Batch execution is a loop over single-spec runs, not a second state machine. Pauses stay pauses: when `sdw-orch` exits at a dispatch or judgment gate, `sdw-batch` records the paused run and returns the same code; `resume` continues that exact run. No step logic is duplicated, so fixing the single-spec pipeline automatically fixes batch execution.

## Delivered by

| Prefix | Slug |
|---|---|
| 00039 | 00039-sdw-batch-skill |
<!-- /sdw-constitution:managed -->
