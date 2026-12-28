# Area — sdw-batch
<!-- sdw-constitution:managed area:sdw-batch -->
<!-- sdw-constitution:agent-state area:sdw-batch -->
<!-- synthesized-through: 248 -->
## Current state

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
- `status` and the run/resume transition renders show wall-clock timing: a queue
  Started/Ended/Elapsed header and per-item Start/End/Elapsed columns
  (`YYYY-MM-DD HH:MMZ`, human durations such as `12m20s` or `1h05m`), with `running`
  for in-flight items and `-` for pending or legacy items; legacy manifests fall back
  to the recorded `durationMs` with no migration (00163).
- Status/progress reporting is read-only and dual-table (00501): in an active
  `sdw-batch` session the Batch Queue Table renders first, followed by the `sdw-run`
  Run Progress & Model Table (`skills/sdw-run/references/status_table.md`); standalone
  or no active batch renders the run table alone. Batch item statuses render verbatim
  from `manifest.queue[].status` (`pending`, `in_progress`, `awaiting_implementation`,
  `awaiting_judgment`, `awaiting_merge`, `completed`, `already_implemented`, `failed`)
  and are never remapped.
- After an item completes, the retro follow-up stage reads its `state.retro` report
  under `retro.followUp` (default `queue`): `critical` and `high` candidates become
  draft specifications appended after the remaining items, `record` writes one follow-up
  report, and `none` reads no report.
- Follow-up items carry `followUpDepth: 1`, so their own candidates are summarized but
  never queued again; the stage never prompts, and a creation failure is recorded on the
  item without halting the queue.
- `sdw-batch` only coordinates the queue; implementation, scoring, delivery,
  review, and shipping stay entirely in `sdw-run` and its delegates.
- An item is settled only after its delegated run's pull-request convergence and merge
  complete; the next queued spec never starts on an unsettled delivery.
- `resume` reconciles a paused item's run before applying the already-implemented
  registry skip, so a paused run is never stranded behind a completed registry row.
- When a completed item changes harness files, the batch records a harness-change
  notice and reload record before delegating the next item, so the next run starts
  from the reloaded harness.
- In `--loop` mode, after discovery imports new issues at an iteration boundary,
  only the pending queue tail is stably reordered by specification `priority`
  (`urgent` > `high` > `mid` > `low`, absent as `mid`, ties keep prior order);
  completed, in-progress, failed, and other non-pending items stay in place,
  item indexes and `manifest.currentIndex` are reset to the reordered pending
  tail, and the manifest is checkpointed before the next delegation. The
  orchestrator may override a pending item's judged priority through the loop
  dependency seam, so urgent/high issues filed by the companion
  `sdw-watch-verify` feed move ahead of pending `mid`/`low` items; a failed
  discovery, import, validation, or commit pauses with `loopError` and leaves
  the queue order unchanged.

## Requirements

- `skills/sdw-batch/scripts/sdw_batch.cjs`: follow-up stage after an item completes, manifest fields, queued-item creation, summary output.
- `skills/sdw-batch/SKILL.md` and `skills/sdw-batch/references/batch_protocol.md`: policy, manifest fields, depth bound.
- `skills/sdw-retro/references/retro_protocol.md`: cross-reference the consumer of the candidate list.
- `skills/sdw-config/references/config_spec.md`, `.sdw/config.json`, `.sdw/config.schema.json`: `retro.followUp`.
- Tests: `tests/sdw_batch_retro.test.cjs`.

## Acceptance criteria

- AC1: The system shall provide an `sdw-batch` skill whose `SKILL.md` references `sdw-rules`.
- AC2: The system shall provide `scripts/sdw_batch.cjs` with `run <specPath...>`, `resume [batchId]`, and `status [batchId]` subcommands, accepting `--root`, `--json`, `--batch-id`, `--continue-on-error`, and `--no-sync`.
- AC3: The system shall create `.sdw/state/batch-{batchId}.json` before executing the first specification, with queue entries `index`, `spec`, `slug`, `status`, `runId`, `deliveryCommit`, `durationMs`, and `error`.
- AC4: If any queued specification file is missing, then the system shall reject the batch before creating a manifest or executing anything.
- AC5: The system shall delegate each queue item to `sdw-orch` as one independent single-specification run with its own run state.
- AC6: When a delegated run exits `0`, the system shall mark the item `completed`, record its delivery commit and branch, and advance to the next item without prompting.
- AC7: When a delegated run exits `4` or `5`, the system shall record the item as `awaiting_implementation` or `awaiting_judgment` with its `runId`, set the manifest `paused`, and exit with the same code.
- AC8: When `resume` runs for a paused item, the system shall continue that exact run through `sdw-orch resume --run-id`, never starting a new run.
- AC9: When the recorded run state has already reached `completed`, the system shall reconcile the item without re-executing the specification.
- AC10: If a delegated run fails and `--continue-on-error` is omitted, then the system shall halt the queue and persist the failure in the manifest; with the flag it shall log the failure and advance.
- AC11: The system shall print a per-item summary report (slug, status, duration, delivery commit) after completion, halt, or pause.
- AC12: The system shall invoke `sdw-spec sync` after each completed item unless `--no-sync` is supplied.
- AC13: The system shall remove multi-spec execution from `sdw-orch`: `run` shall reject more than one specification path with an error naming `sdw-batch`, and `resume-batch`, batch manifests, and the batch queue module shall be removed.
- AC14: The system shall not duplicate `sdw-orch` step logic; `sdw-batch` only invokes it and records outcomes.
- AC15: The system shall cover pre-flight rejection, per-item delegation, pause/resume continuity, completed-run reconciliation, continue-on-error, and summary output with tests.
- AC16: The system shall register `sdw-batch` in `sdw-doctor` and route multi-spec requests to it from `sdw-router`.
- AC1: When a batch item completes and its run recorded `state.retro.reportJson`, the batch shall read the candidates and record `retroFollowUp` in the manifest with the candidate count, the severity breakdown, and the report path.
- AC2: When `retro.followUp` is `"queue"`, the batch shall create one draft specification for each candidate whose severity is `critical` or `high`, through the `sdw-spec` CLI, and append it to the manifest queue after the remaining items.
- AC3: If creating a follow-up specification fails, then the batch shall record the failure against that candidate, continue the queue, and list it in the summary.
- AC4: When `retro.followUp` is `"record"`, the batch shall write `.sdw/state/batch-{batchId}.followups.md` listing every candidate and shall create no specification.
- AC5: When `retro.followUp` is `"none"`, the batch shall not read the retro report and shall record `followUp: "skipped"`.
- AC6: When a queued follow-up item produces its own retrospective candidates, the batch shall record them and shall not queue further specifications from them.
- AC7: The batch follow-up stage shall never prompt the operator and shall not halt the queue; only the delegated run outcome halts or pauses it.
- AC8: The system shall document `retro.followUp` and the follow-up stage in the batch skill, the batch protocol, the retro protocol, and the config specification.
- AC1: When `automation.autoMerge` is enabled and a delegated run completes with an open pull request, the system shall record the queue item as `awaiting_merge`, pause the batch manifest, and shall not delegate the next queued spec.
- AC2: When `sdw-batch resume` runs, the system shall reconcile each `awaiting_merge` item against the observed pull-request state, and an observed `MERGED` state shall clear the item without re-executing its run.
- AC3: When the batch delegates the next spec after a merge, the system shall create its feature branch from the synchronized work-branch tip containing every previously merged queue item.
- AC4: If the awaited pull request has failing required checks, unresolved blocking review threads, or a refused merge, then the system shall keep the item in `awaiting_merge` (or halt the queue under the failure policy) naming the pull request and the blocking reason, and shall not advance silently.
- AC5: While `automation.autoMerge` is disabled, the system shall advance on run completion as today, recording the open pull request number and state on the queue item.
- AC6: The system shall record the Step 8 merge attempt outcome (requested, attempted, ok, reason) and the observed merged state in run state, so batch reconciliation reads recorded facts instead of re-deriving them.
- AC7: The batch summary and `sdw-batch status` shall show `awaiting_merge` items with their pull request number and observed state.
- AC8: The sdw-batch test suites shall cover the `awaiting_merge` pause, resume-after-merge advancement with a synced base for the next branch, halt on failed checks or refused merge, and autoMerge-disabled advancement, and the full `npm test` suite shall pass.
- AC1: The system shall deliver requirements for remote work item #145: Retro RETRO-001: sdw-batch resume must reconcile paused run before already-implemented registry skip
- AC1: The system shall record a harness digest per batch delegation in the manifest.
- AC2: The system shall detect harness-surface changes between a completed item and the next delegation and print a notice naming the previous slug and changed files.
- AC3: The system shall record `harnessReload` on the next item and in its run state/Step 2 artifact; the batch and orchestrator protocols shall state the host reload obligation in host-driven mode.
- AC4: The system shall emit no notice when the harness surface is unchanged between items.
- AC5: The system shall pass the full test suite (`npm test` on Node 22.20+), with tests covering changed-harness notice/record, unchanged silence, and a harness-changing fake item followed by a normal item.
- AC1: When `sdw-batch resume` re-delegates a queue item whose recorded turbo run state is `failed` at Step 8, the system shall invoke `sdw-run resume --run-id <recordedId>` with the recorded turbo flags instead of a fresh `run` with the same runId, and the run shall resume at Step 8 under the turbo lock.
- AC2: When `sdw-run` re-enters an existing run state with `mode: turbo` (via `resume`, or `run --run-id <existingId>`), the system shall keep Steps 3, 5, and 7 skipped with reason `turbo` keyed on the locked mode, and shall not regenerate the DAG or dispatch tasks or a judge for already-resolved steps.
- AC3: While a run state has `mode: turbo`, the system shall never dispatch a judge envelope at Step 5, and the system shall keep `score submit` refusal consistent for that run so dispatch and refusal never co-fire.
- AC4: When a full-mode run is `failed`, the system shall preserve the existing re-delegation behaviour (delegated again with the recorded runId, never skipped as `already_implemented`), and shall keep the 00142 turbo guardrails for new runs unchanged.
- AC5: When the regression tests run, the system shall cover a failed turbo run resumed through the batch path re-driving Step 8 with Steps 3/5/7 skipped-turbo, and shall cover `sdw-run run --run-id <existing turbo run>` not regenerating the DAG or dispatching the judge.
- Producers: `sdw-run` creates the run state and locks `state.mode` at creation (turbo only via explicit `--turbo`, batch `--turbo-auto`/`--turbo-forced`, or batch `turboBatch` selection); `sdw-batch` records `modeDecision` in the manifest item and forwards the matching flags on every delegation (`invokeOrchestrator`); `sdw-run` step execution writes per-step status/output consumed by `score submit`/`review submit` refusals.
- Consumers: `sdw-batch` resume/reconciliation reads the recorded run state (`paused|in_progress|completed|failed`) to choose reconcile vs re-delegate; the host agent drives paused dispatch/judge steps; `sdw-ship-pr` reads the recorded Step 5/7 skips as turbo-satisfied at Step 8.
- Ordering keys: delegation choice keys on recorded run-state status first (completed reconciles without re-execution; paused/in_progress resume; failed re-delegates), then on the locked `state.mode`; step statuses are progress records within a mode, never mode selectors. Ties/stale values: a stale step status from a prior mode decision must not override the lock.
- Legacy data: run states written before this change (including the corrupted 00137 state shape: regenerated Step 3 `completed`, stale Step 6 `completed`, Step 5 `awaiting_judgment` under `mode: turbo`) remain readable; resumes of such states follow the lock (turbo skips win) instead of re-deriving a mode from step statuses.
- Multi-attempt and failure-after-success sequences: repeated batch resumes of a failed turbo item are idempotent (always `sdw-run resume` under the lock, never a fresh `run`); a turbo run that completed Step 8 successfully is a no-op on re-entry; failure after a successful checkpoint keeps checkpoint commits/tags intact because re-entry does not regenerate tasks.
- AC1: When `sdw-batch status` runs without an id against a paused batch, the system shall auto-select the newest manifest by mtime and print an aligned table with a `paused at item N/total` header and the exact resume command.
- AC2: When `sdw-batch status` runs and no batch manifest exists, the system shall print `No batch running` guidance with `sdw-batch run <specPath...>` and exit 0.
- AC3: If an explicit batch id names no manifest, then the system shall exit non-zero with an error naming that id.
- AC7: Where `--json` is passed to `sdw-batch status`, the system shall print the raw manifest unchanged, including the new timestamp fields.
- AC5: When `sdw-batch status` runs while a batch or run is in flight, the system shall not write the batch manifest or run state.
- AC6: When batch manifest creation completes during `run`, the system shall print the full queue table with every item pending to stdout immediately after creation, without a manual `status` call.
- AC7: When an item transitions to completed, failed, halted, awaiting_merge, awaiting_implementation, awaiting_judgment, or skip during `run` or `resume`, the system shall re-render the full table with updated statuses, counts, and header before advancing, pausing, or exiting.
- AC8: While a batch reaches completed, completed_with_errors, halted, or paused, the system shall print the final transition render as the closing table through the unified renderer shared with `printSummary`, leaving exactly one table format.
- Forced transition-render throw during a multi-item run: expect queue advancement and delegation outcome unchanged.
- Consumers: operators reading `sdw-batch status` stdout and `run`/`resume` stdout transition tables; `printSummary` callers, which consume the same unified renderer as the closing table; `--json` consumers, which parse the unchanged raw manifest from `status` and receive no human table renders during `run` or `resume`.
- AC11: When a transition renders during `run` or `resume`, the system shall render from the in-memory manifest without extra manifest reads or writes beyond existing queue saves.
- AC12: Where the human queue table is rendered, the system shall derive aligned `#`, Spec, Status, Mode, PR, and Duration columns from existing manifest item fields with no new persisted state.
- AC13: Where a slug exceeds the bounded Spec column width, the system shall truncate it with an ellipsis while `--json` retains exact data.
- AC14: Where PR text or `durationMs` is missing, the system shall render `-` in the PR or Duration column respectively.
- AC15: While rendering the header state sentence, the system shall derive paused, in-progress, halted-with-error, completed, and completed-with-errors wording from manifest status and the first non-completed item.
- AC16: The system shall cover default table formatting with `formatStatus` unit tests for none, paused, in_progress, halted-failed, awaiting_merge item, completed, and completed_with_errors manifests.
- AC17: The system shall document the queue table, the no-batch exit-0 behavior, and `--json` as the machine path in `skills/sdw-batch/SKILL.md` and `references/batch_protocol.md`.
- Producers: `sdw-batch run` and `sdw-batch resume` in `skills/sdw-batch/scripts/batch_queue.cjs` (`createManifest`, `executeQueue`, `resumeBatch`, existing `saveManifest` calls) produce and persist the batch manifest and per-item fields (status, `modeDecision`, PR number and state, `durationMs`, error); the `status` subcommand and transition renders are non-producers that only read or render the in-memory manifest.
- Ordering keys: without an id, `loadManifest` auto-selects the newest `batch-*.json` by mtime, unchanged by this spec, including its existing tie and stale-value handling; queue order is the manifest item order (`index`, `currentIndex`, `total`), and the header sentence keys on the first non-completed item in that order.
- Legacy data: manifests written before this change are read through the existing `loadManifest` path with no migration and no new persisted fields; items missing optional fields (`modeDecision`, PR number or state, `durationMs`, runId) render with the specified `-` placeholders or omitted mode text, and `--json` still returns the raw legacy manifest unchanged.
- Multi-attempt and failure-after-success sequences: repeated `run`/`resume` invocations and pause-then-resume cycles re-render from the current in-memory manifest after the saves the queue already performs, so each transition render reflects the latest item outcome; a render failure after an item outcome is determined leaves that outcome unchanged and never halts the queue (AC9); `status` while a batch or run is in flight is read-only and writes neither manifest nor run state (AC5).
- Long slug past the bounded Spec width: expect ellipsis truncation in the human table and exact slug data under `--json`.
- Items missing PR text, `modeDecision`, or `durationMs`: expect `-` placeholders in PR and Duration columns and aligned Mode cells.
- Halted batch with a failed item: expect the `halted: item N failed: <error>` header; completed-with-errors batch: expect the completed-with-errors closing header.
- `status` invoked while a batch is in flight: expect manifest and run state byte-identical before and after.
- AC1: While a batch item is executing, the system shall show its start timestamp and its running elapsed wall-clock time, computed at render time from the injected now, in `sdw-batch status`.
- AC2: When an item completes or fails, the system shall show its start timestamp, end timestamp, and total elapsed wall-clock time, and for a pending item the system shall show `-` in the start, end, and elapsed columns.
- AC3: The queue header shall show the batch start time and, for a non-terminal queue, the total elapsed time, or for a terminal queue, the end time plus the total elapsed time.
- AC4: The system shall render durations human-readably as `Ns` under a minute, `NmNNs` under an hour, and `NhNNm` from an hour upward instead of raw seconds.
- AC5: Where a manifest carries no timing fields, the system shall render elapsed from the recorded `durationMs` with `-` timestamps and shall not require a manifest migration.
- AC6: When an item is first delegated, the system shall stamp its start timestamp once and preserve it across pause and resume, and status rendering shall never write to the manifest.
- Producers: `createManifest` writes manifest `startedAt`/`endedAt` and the null item fields; `executeQueue` delegation writes `item.startedAt` on the first stamp; terminal reconciliation writes `item.endedAt` in the completion branch, `finishFailure`, and the `already_implemented` skip; the terminal manifest write sets `manifest.endedAt` for `completed` and `completed_with_errors`. `resumeBatch` writes only the manifest status and preserves every timing field. No other skill writes the batch manifest; `sdw-run` writes only run state.
- Consumers: `formatStatus` (the `sdw-batch status` CLI, `renderQueueTable`, `printSummary`), the `--json` raw output path, `tests/sdw_batch.test.cjs`, and the retro follow-up and issue-closure reconciliation, which read the manifest but ignore timing fields. No consumer uses timing fields to select, order, or gate work.
- Ordering keys: queue order stays `index`, `currentIndex`, and `total`; manifest discovery stays newest `batch-*.json` by mtime; timestamps never reorder items or select a manifest, and `updatedAt` keeps its existing save-time meaning.
- Legacy terminal manifest with no `endedAt`: the header shows `-` end and elapsed instead of `now - createdAt`.
- Multi-attempt and failure-after-success: a failed item keeps its `startedAt`; re-delegation clears `endedAt` and the next terminal transition stamps a new one, so elapsed stays start-to-latest-end. A completed item is reconciled, not re-executed, so its `endedAt` stays. A render never changes an outcome.
- Paused and resumed segments: wall-clock elapsed spans every pause; `durationMs` remains the active-segment sum and is displayed only when timestamps are absent.
- Read-only status: `formatStatus` is a pure function of the manifest plus injected `now`; it writes nothing.
- Clock skew (`now` before `startedAt`): elapsed renders `0s`.
- Item delegated, batch paused for hours, then `status`: the unresolved item shows `running` with multi-hour elapsed and the queue header elapsed matches; the pause does not reset either.
- Legacy manifest with only `durationMs`: the table renders the fallback elapsed and `-` start/end without crashing.
- `formatStatus` called with no manifest: the existing `No batch running` guidance is unchanged.

## Architecture & stack

- Current stack choice: Node.js >=22.20.0; package dependencies: @opencode/cli; this current stack is replaceable by an equivalent stack.
- Binding observable contracts: CLI surface, configuration schema, interfaces, file formats, and exit codes must stay observable on a rebuild.

## Features / behavior

- In scope: manifest fields for queue start/end and per-item start/end; stamping at delegation and terminal transitions; `formatStatus` timing lines and columns; the human duration formatter; `sdw-batch status` output tests; and docs (`skills/sdw-batch/SKILL.md`, `skills/sdw-batch/references/batch_protocol.md`, `FEATURES.md`, plus the generated site island when skill copy changes).

## Configuration

- AC8: The system shall document `retro.followUp` and the follow-up stage in the batch skill, the batch protocol, the retro protocol, and the config specification.
- AC1: When a batch item completes and its run recorded `state.retro.reportJson`, the batch shall read the candidates and record `retroFollowUp` in the manifest with the candidate count, the severity breakdown, and the report path.
- AC5: While `automation.autoMerge` is disabled, the system shall advance on run completion as today, recording the open pull request number and state on the queue item.
- Ordering keys: delegation choice keys on recorded run-state status first (completed reconciles without re-execution; paused/in_progress resume; failed re-delegates), then on the locked `state.mode`; step statuses are progress records within a mode, never mode selectors. Ties/stale values: a stale step status from a prior mode decision must not override the lock.
- Producers: `createManifest` writes manifest `startedAt`/`endedAt` and the null item fields; `executeQueue` delegation writes `item.startedAt` on the first stamp; terminal reconciliation writes `item.endedAt` in the completion branch, `finishFailure`, and the `already_implemented` skip; the terminal manifest write sets `manifest.endedAt` for `completed` and `completed_with_errors`. `resumeBatch` writes only the manifest status and preserves every timing field. No other skill writes the batch manifest; `sdw-run` writes only run state.

## Interfaces

- Consumers: `formatStatus` (the `sdw-batch status` CLI, `renderQueueTable`, `printSummary`), the `--json` raw output path, `tests/sdw_batch.test.cjs`, and the retro follow-up and issue-closure reconciliation, which read the manifest but ignore timing fields. No consumer uses timing fields to select, order, or gate work.

## Business rules

- A batch manifest is written before the first delegated spec and records each item's status, runId, timing, and merge outcome.
- Batch delegates each item to one `sdw-run` execution and preserves resume semantics on rerun.
- Batch stops advancing when an item pauses awaiting merge or fails, and resumes from the manifest.

## Data & state

- Persists `.sdw/state/batch-<batchId>.json` manifest tracking queue items, start/end timestamps, runIds, statuses, merge outcomes, and retro follow-ups; resume reads the same manifest.

## Constraints

- Node.js >=22.20.0 with CommonJS `.cjs` modules and standard-library APIs only.
- Zero runtime npm dependencies and portable paths inside the project root.

## Vocabulary

- **sdw-batch**: product area documented in the Product Constitution.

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
| 00146 | feat(sdw-batch): status auto-shows a queue table with batch state (or clear no-batch/paused messaging) |
| 00163 | feat(sdw-batch): queue table shows start/end/elapsed timing per item and whole queue |
| 00432 | Add --loop flag to sdw-batch for continuous SCM issue import and enqueue |
| 00424 | Docs-only launch polish: highlight delivered batch features and add a top-10 home-page power list |
| 00451 | Fix stale sdw-batch constitution marker so sdw_project check passes |
| 00440 | Scope sdw-batch --loop import commits to the imported spec and index only |
| 00458 | Reorder pending sdw-batch --loop queue items by verification priority |
| 00501 | feat(sdw-batch,sdw-run,sdw-router): Dual status/progress tables for sdw-batch and sdw-run sessions |
<!-- /sdw-constitution:managed -->
