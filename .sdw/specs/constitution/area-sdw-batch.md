# Area — sdw-batch
<!-- sdw-constitution:managed area:sdw-batch -->
## Current state

<!-- sdw-constitution:agent-state area:sdw-batch -->
<!-- synthesized-through: 84 -->
`sdw-batch` coordinates a queue of specifications by delegating each item to `sdw-run`
as an independent single-specification run; the batch only queues, waits, and records
outcomes.

- `run <specPath...>` validates every specification path before creating anything, then
  writes the queue manifest at `.sdw/state/batch-{batchId}.json` with one entry per
  specification.
- Exactly one delegated `sdw-run` executes at a time; the batch waits for its exit code
  before dispatching the next item, and no step logic is duplicated in the batch skill.
- Specifications already `completed` or `archived` in the registry are skipped as
  `already_implemented` before delegation, including on resume; the batch never refines,
  since refinement is an explicit `sdw-run` second pass.
- Exit `0` completes the item and advances the queue; exit `4` (dispatch) or `5`
  (judgment) pauses the queue with the item `runId` recorded for the host agent to
  drive.
- `resume` continues a paused queue from its first non-completed item through `sdw-run
  resume`, and a run that already completed is reconciled without re-execution.
- A failed item halts the queue unless `--continue-on-error` is supplied; `status`
  prints queue progress and per-item status from the manifest.
- After an item completes, the retro follow-up stage reads its `state.retro` report
  under `retro.followUp` (default `queue`): `critical` and `high` candidates become
  draft specifications appended after the remaining items, `record` writes one follow-up
  report, and `none` reads no report.
- Follow-up items carry `followUpDepth: 1`, so their own candidates are summarized but
  never queued again; the stage never prompts, and a creation failure is recorded on the
  item without halting the queue.
- `sdw-batch` never implements, reviews, or commits code itself; implementation,
  scoring, delivery, review, and shipping stay entirely in `sdw-run` and its delegates.
- An item is settled only after its delegated run's pull-request convergence and merge
  complete; the next queued spec never starts on an unsettled delivery.
- `resume` reconciles a paused item's run before applying the already-implemented
  registry skip, so a paused run is never stranded behind a completed registry row.
- When a completed item changes harness files, the batch records a harness-change
  notice and reload record before delegating the next item, so the next run starts
  from the reloaded harness.
<!-- /sdw-constitution:agent-state -->

## Delivered features

| Prefix | Feature |
|---|---|
| 00039 | SDW Batch Skill — Multi-Spec Queue Delegating to Single sdw-orch Runs |
| 00046 | Unattended Batch Retro Follow-Up — Queued Specs From Retrospective Candidates |
| 00095 | fix: sdw-batch shall await pull-request convergence and merge before starting the next queued spec |
| 00107 | Retro RETRO-001: sdw-batch resume must reconcile paused run before already-implemented registry skip |
| 00113 | sdw-batch: guarantee next run reloads harness changed by previous spec (harness-change notice + reload record) |
| 00143 | fix(sdw-batch, sdw-run): re-delegating a failed turbo run re-enters full DAG/judge path while mode stays locked turbo |
<!-- /sdw-constitution:managed -->
