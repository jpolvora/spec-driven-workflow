---
id: "00014"
slug: "00014-sdw-batch"
title: "sdw-batch reverse specification"
source: "local"
status: "draft"
specDate: "2026-12-18"
type: "feature"
---
# sdw-batch reverse specification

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

Goal: `sdw-batch` coordinates a queue of specifications by delegating each item to `sdw-run`

Why: The Product Constitution records the current behavior of sdw-batch.

User-visible change: `sdw-batch` coordinates a queue of specifications by delegating each item to `sdw-run`

Scope: Current-state behavior recorded in the Product Constitution for sdw-batch.

Out of scope: Superseded behavior, history, and implementation details not recorded in the Product Constitution.

Human-owned decisions: The Product Constitution for sdw-batch is the current-state source of truth.

## Implementation Plan

Provenance: experimentally generated from the Product Constitution.

### Design Intent

Establish a self-contained current-state specification for sdw-batch that a builder can use without the original material.

### Steps

1. Preserve the current-state behavior recorded in this specification as the acceptance target for a builder.
   Done when: the delivered behavior matches the current-state description and acceptance criteria.
2. Have a builder produce the recorded behavior as a separate deliverable, keeping this specification's acceptance criteria satisfied.
   Done when: the acceptance criteria and negative scenarios pass.
3. Keep the generated specification authoring-valid through validation.
   Done when: `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>` reports PASS.

Exact files and symbols:
- `skills/sdw-spec/scripts/validate_spec.cjs`

### Requirements

- `skills/sdw-batch/scripts/sdw_batch.cjs`: follow-up stage after an item completes, manifest fields, queued-item creation, summary output.
- `skills/sdw-batch/SKILL.md` and `skills/sdw-batch/references/batch_protocol.md`: policy, manifest fields, depth bound.
- `skills/sdw-retro/references/retro_protocol.md`: cross-reference the consumer of the candidate list.
- `skills/sdw-config/references/config_spec.md`, `.sdw/config.json`, `.sdw/config.schema.json`: `retro.followUp`.
- Tests: `tests/sdw_batch_retro.test.cjs`.

### Acceptance criteria

- The system shall provide an `sdw-batch` skill whose `SKILL.md` references `sdw-rules`.
- The system shall provide `scripts/sdw_batch.cjs` with `run <specPath...>`, `resume [batchId]`, and `status [batchId]` subcommands, accepting `--root`, `--json`, `--batch-id`, `--continue-on-error`, and `--no-sync`.
- The system shall create `.sdw/state/batch-{batchId}.json` before executing the first specification, with queue entries `index`, `spec`, `slug`, `status`, `runId`, `deliveryCommit`, `durationMs`, and `error`.
- If any queued specification file is missing, then the system shall reject the batch before creating a manifest or executing anything.
- The system shall delegate each queue item to `sdw-orch` as one independent single-specification run with its own run state.
- When a delegated run exits `0`, the system shall mark the item `completed`, record its delivery commit and branch, and advance to the next item without prompting.
- When a delegated run exits `4` or `5`, the system shall record the item as `awaiting_implementation` or `awaiting_judgment` with its `runId`, set the manifest `paused`, and exit with the same code.
- When `resume` runs for a paused item, the system shall continue that exact run through `sdw-orch resume --run-id`, never starting a new run.
- When the recorded run state has already reached `completed`, the system shall reconcile the item without re-executing the specification.
- If a delegated run fails and `--continue-on-error` is omitted, then the system shall halt the queue and persist the failure in the manifest; with the flag it shall log the failure and advance.
- The system shall print a per-item summary report (slug, status, duration, delivery commit) after completion, halt, or pause.
- The system shall invoke `sdw-spec sync` after each completed item unless `--no-sync` is supplied.
- The system shall remove multi-spec execution from `sdw-orch`: `run` shall reject more than one specification path with an error naming `sdw-batch`, and `resume-batch`, batch manifests, and the batch queue module shall be removed.
- The system shall not duplicate `sdw-orch` step logic; `sdw-batch` only invokes it and records outcomes.
- The system shall cover pre-flight rejection, per-item delegation, pause/resume continuity, completed-run reconciliation, continue-on-error, and summary output with tests.
- The system shall register `sdw-batch` in `sdw-doctor` and route multi-spec requests to it from `sdw-router`.
- When a batch item completes and its run recorded `state.retro.reportJson`, the batch shall read the candidates and record `retroFollowUp` in the manifest with the candidate count, the severity breakdown, and the report path.
- When `retro.followUp` is `"queue"`, the batch shall create one draft specification for each candidate whose severity is `critical` or `high`, through the `sdw-spec` CLI, and append it to the manifest queue after the remaining items.
- If creating a follow-up specification fails, then the batch shall record the failure against that candidate, continue the queue, and list it in the summary.
- When `retro.followUp` is `"record"`, the batch shall write `.sdw/state/batch-{batchId}.followups.md` listing every candidate and shall create no specification.
- When `retro.followUp` is `"none"`, the batch shall not read the retro report and shall record `followUp: "skipped"`.
- When a queued follow-up item produces its own retrospective candidates, the batch shall record them and shall not queue further specifications from them.
- The batch follow-up stage shall never prompt the operator and shall not halt the queue; only the delegated run outcome halts or pauses it.
- The system shall document `retro.followUp` and the follow-up stage in the batch skill, the batch protocol, the retro protocol, and the config specification.
- When `automation.autoMerge` is enabled and a delegated run completes with an open pull request, the system shall record the queue item as `awaiting_merge`, pause the batch manifest, and shall not delegate the next queued spec.
- When `sdw-batch resume` runs, the system shall reconcile each `awaiting_merge` item against the observed pull-request state, and an observed `MERGED` state shall clear the item without re-executing its run.
- When the batch delegates the next spec after a merge, the system shall create its feature branch from the synchronized work-branch tip containing every previously merged queue item.
- If the awaited pull request has failing required checks, unresolved blocking review threads, or a refused merge, then the system shall keep the item in `awaiting_merge` (or halt the queue under the failure policy) naming the pull request and the blocking reason, and shall not advance silently.
- While `automation.autoMerge` is disabled, the system shall advance on run completion as today, recording the open pull request number and state on the queue item.
- The system shall record the Step 8 merge attempt outcome (requested, attempted, ok, reason) and the observed merged state in run state, so batch reconciliation reads recorded facts instead of re-deriving them.
- The batch summary and `sdw-batch status` shall show `awaiting_merge` items with their pull request number and observed state.
- The sdw-batch test suites shall cover the `awaiting_merge` pause, resume-after-merge advancement with a synced base for the next branch, halt on failed checks or refused merge, and autoMerge-disabled advancement, and the full `npm test` suite shall pass.
- The system shall deliver requirements for remote work item #145: Retro RETRO-001: sdw-batch resume must reconcile paused run before already-implemented registry skip
- The system shall record a harness digest per batch delegation in the manifest.
- The system shall detect harness-surface changes between a completed item and the next delegation and print a notice naming the previous slug and changed files.
- The system shall record `harnessReload` on the next item and in its run state/Step 2 artifact; the batch and orchestrator protocols shall state the host reload obligation in host-driven mode.
- The system shall emit no notice when the harness surface is unchanged between items.
- The system shall pass the full test suite (`npm test` on Node 22), with tests covering changed-harness notice/record, unchanged silence, and a harness-changing fake item followed by a normal item.
- When `sdw-batch resume` re-delegates a queue item whose recorded turbo run state is `failed` at Step 8, the system shall invoke `sdw-run resume --run-id <recordedId>` with the recorded turbo flags instead of a fresh `run` with the same runId, and the run shall resume at Step 8 under the turbo lock.
- When `sdw-run` re-enters an existing run state with `mode: turbo` (via `resume`, or `run --run-id <existingId>`), the system shall keep Steps 3, 5, and 7 skipped with reason `turbo` keyed on the locked mode, and shall not regenerate the DAG or dispatch tasks or a judge for already-resolved steps.
- While a run state has `mode: turbo`, the system shall never dispatch a judge envelope at Step 5, and the system shall keep `score submit` refusal consistent for that run so dispatch and refusal never co-fire.
- When a full-mode run is `failed`, the system shall preserve the existing re-delegation behaviour (delegated again with the recorded runId, never skipped as `already_implemented`), and shall keep the 00142 turbo guardrails for new runs unchanged.
- When the regression tests run, the system shall cover a failed turbo run resumed through the batch path re-driving Step 8 with Steps 3/5/7 skipped-turbo, and shall cover `sdw-run run --run-id <existing turbo run>` not regenerating the DAG or dispatching the judge.
- Producers: `sdw-run` creates the run state and locks `state.mode` at creation (turbo only via explicit `--turbo`, batch `--turbo-auto`/`--turbo-forced`, or batch `turboBatch` selection); `sdw-batch` records `modeDecision` in the manifest item and forwards the matching flags on every delegation (`invokeOrchestrator`); `sdw-run` step execution writes per-step status/output consumed by `score submit`/`review submit` refusals.
- Consumers: `sdw-batch` resume/reconciliation reads the recorded run state (`paused|in_progress|completed|failed`) to choose reconcile vs re-delegate; the host agent drives paused dispatch/judge steps; `sdw-ship-pr` reads the recorded Step 5/7 skips as turbo-satisfied at Step 8.
- Ordering keys: delegation choice keys on recorded run-state status first (completed reconciles without re-execution; paused/in_progress resume; failed re-delegates), then on the locked `state.mode`; step statuses are progress records within a mode, never mode selectors. Ties/stale values: a stale step status from a prior mode decision must not override the lock.
- Legacy data: run states written before this change (including the corrupted 00137 state shape: regenerated Step 3 `completed`, stale Step 6 `completed`, Step 5 `awaiting_judgment` under `mode: turbo`) remain readable; resumes of such states follow the lock (turbo skips win) instead of re-deriving a mode from step statuses.
- Multi-attempt and failure-after-success sequences: repeated batch resumes of a failed turbo item are idempotent (always `sdw-run resume` under the lock, never a fresh `run`); a turbo run that completed Step 8 successfully is a no-op on re-entry; failure after a successful checkpoint keeps checkpoint commits/tags intact because re-entry does not regenerate tasks.
- When `sdw-batch status` runs without an id against a paused batch, the system shall auto-select the newest manifest by mtime and print an aligned table with a `paused at item N/total` header and the exact resume command.
- When `sdw-batch status` runs and no batch manifest exists, the system shall print `No batch running` guidance with `sdw-batch run <specPath...>` and exit 0.
- If an explicit batch id names no manifest, then the system shall exit non-zero with an error naming that id.
- Where `--json` is passed to `sdw-batch status`, the system shall print the raw manifest unchanged, including the new timestamp fields.
- When `sdw-batch status` runs while a batch or run is in flight, the system shall not write the batch manifest or run state.
- When batch manifest creation completes during `run`, the system shall print the full queue table with every item pending to stdout immediately after creation, without a manual `status` call.
- When an item transitions to completed, failed, halted, awaiting_merge, awaiting_implementation, awaiting_judgment, or skip during `run` or `resume`, the system shall re-render the full table with updated statuses, counts, and header before advancing, pausing, or exiting.
- While a batch reaches completed, completed_with_errors, halted, or paused, the system shall print the final transition render as the closing table through the unified renderer shared with `printSummary`, leaving exactly one table format.
- Forced transition-render throw during a multi-item run: expect queue advancement and delegation outcome unchanged.
- Consumers: operators reading `sdw-batch status` stdout and `run`/`resume` stdout transition tables; `printSummary` callers, which consume the same unified renderer as the closing table; `--json` consumers, which parse the unchanged raw manifest from `status` and receive no human table renders during `run` or `resume`.
- When a transition renders during `run` or `resume`, the system shall render from the in-memory manifest without extra manifest reads or writes beyond existing queue saves.
- Where the human queue table is rendered, the system shall derive aligned `#`, Spec, Status, Mode, PR, and Duration columns from existing manifest item fields with no new persisted state.
- Where a slug exceeds the bounded Spec column width, the system shall truncate it with an ellipsis while `--json` retains exact data.
- Where PR text or `durationMs` is missing, the system shall render `-` in the PR or Duration column respectively.
- While rendering the header state sentence, the system shall derive paused, in-progress, halted-with-error, completed, and completed-with-errors wording from manifest status and the first non-completed item.
- The system shall cover default table formatting with `formatStatus` unit tests for none, paused, in_progress, halted-failed, awaiting_merge item, completed, and completed_with_errors manifests.
- The system shall document the queue table, the no-batch exit-0 behavior, and `--json` as the machine path in `skills/sdw-batch/SKILL.md` and `references/batch_protocol.md`.
- Producers: `sdw-batch run` and `sdw-batch resume` in `skills/sdw-batch/scripts/batch_queue.cjs` (`createManifest`, `executeQueue`, `resumeBatch`, existing `saveManifest` calls) produce and persist the batch manifest and per-item fields (status, `modeDecision`, PR number and state, `durationMs`, error); the `status` subcommand and transition renders are non-producers that only read or render the in-memory manifest.
- Ordering keys: without an id, `loadManifest` auto-selects the newest `batch-*.json` by mtime, unchanged by this spec, including its existing tie and stale-value handling; queue order is the manifest item order (`index`, `currentIndex`, `total`), and the header sentence keys on the first non-completed item in that order.
- Legacy data: manifests written before this change are read through the existing `loadManifest` path with no migration and no new persisted fields; items missing optional fields (`modeDecision`, PR number or state, `durationMs`, runId) render with the specified `-` placeholders or omitted mode text, and `--json` still returns the raw legacy manifest unchanged.
- Multi-attempt and failure-after-success sequences: repeated `run`/`resume` invocations and pause-then-resume cycles re-render from the current in-memory manifest after the saves the queue already performs, so each transition render reflects the latest item outcome; a render failure after an item outcome is determined leaves that outcome unchanged and never halts the queue (AC9); `status` while a batch or run is in flight is read-only and writes neither manifest nor run state (AC5).
- Long slug past the bounded Spec width: expect ellipsis truncation in the human table and exact slug data under `--json`.
- Items missing PR text, `modeDecision`, or `durationMs`: expect `-` placeholders in PR and Duration columns and aligned Mode cells.
- Halted batch with a failed item: expect the `halted: item N failed: <error>` header; completed-with-errors batch: expect the completed-with-errors closing header.
- `status` invoked while a batch is in flight: expect manifest and run state byte-identical before and after.
- While a batch item is executing, the system shall show its start timestamp and its running elapsed wall-clock time, computed at render time from the injected now, in `sdw-batch status`.
- When an item completes or fails, the system shall show its start timestamp, end timestamp, and total elapsed wall-clock time, and for a pending item the system shall show `-` in the start, end, and elapsed columns.
- The queue header shall show the batch start time and, for a non-terminal queue, the total elapsed time, or for a terminal queue, the end time plus the total elapsed time.
- The system shall render durations human-readably as `Ns` under a minute, `NmNNs` under an hour, and `NhNNm` from an hour upward instead of raw seconds.
- Where a manifest carries no timing fields, the system shall render elapsed from the recorded `durationMs` with `-` timestamps and shall not require a manifest migration.
- When an item is first delegated, the system shall stamp its start timestamp once and preserve it across pause and resume, and status rendering shall never write to the manifest.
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

### Architecture & stack

- Current stack choice: Node.js >=22.20.0 <23; package dependencies: @opencode/cli; this current stack is replaceable by an equivalent stack.
- Binding observable contracts: CLI surface, configuration schema, interfaces, file formats, and exit codes must stay observable on a rebuild.

### Business rules

- A batch manifest is written before the first delegated spec and records each item's status, runId, timing, and merge outcome.
- Batch delegates each item to one `sdw-run` execution and preserves resume semantics on rerun.
- Batch stops advancing when an item pauses awaiting merge or fails, and resumes from the manifest.

### Features / behavior

- In scope: manifest fields for queue start/end and per-item start/end; stamping at delegation and terminal transitions; `formatStatus` timing lines and columns; the human duration formatter; `sdw-batch status` output tests; and docs (`skills/sdw-batch/SKILL.md`, `skills/sdw-batch/references/batch_protocol.md`, `FEATURES.md`, plus the generated site island when skill copy changes).

### Data & state

- Persists `.sdw/state/batch-<batchId>.json` manifest tracking queue items, start/end timestamps, runIds, statuses, merge outcomes, and retro follow-ups; resume reads the same manifest.

### Configuration

- The system shall document `retro.followUp` and the follow-up stage in the batch skill, the batch protocol, the retro protocol, and the config specification.
- When a batch item completes and its run recorded `state.retro.reportJson`, the batch shall read the candidates and record `retroFollowUp` in the manifest with the candidate count, the severity breakdown, and the report path.
- While `automation.autoMerge` is disabled, the system shall advance on run completion as today, recording the open pull request number and state on the queue item.
- Ordering keys: delegation choice keys on recorded run-state status first (completed reconciles without re-execution; paused/in_progress resume; failed re-delegates), then on the locked `state.mode`; step statuses are progress records within a mode, never mode selectors. Ties/stale values: a stale step status from a prior mode decision must not override the lock.
- Producers: `createManifest` writes manifest `startedAt`/`endedAt` and the null item fields; `executeQueue` delegation writes `item.startedAt` on the first stamp; terminal reconciliation writes `item.endedAt` in the completion branch, `finishFailure`, and the `already_implemented` skip; the terminal manifest write sets `manifest.endedAt` for `completed` and `completed_with_errors`. `resumeBatch` writes only the manifest status and preserves every timing field. No other skill writes the batch manifest; `sdw-run` writes only run state.

### Interfaces

- Consumers: `formatStatus` (the `sdw-batch status` CLI, `renderQueueTable`, `printSummary`), the `--json` raw output path, `tests/sdw_batch.test.cjs`, and the retro follow-up and issue-closure reconciliation, which read the manifest but ignore timing fields. No consumer uses timing fields to select, order, or gate work.

### Constraints

- Node.js >=22.20.0 <23 with CommonJS `.cjs` modules and standard-library APIs only.
- Zero runtime npm dependencies and portable paths inside the project root.

### Vocabulary

- **sdw-batch**: product area documented in the Product Constitution.

### Acceptance Criteria

- AC1: The sdw-batch system shall `skills/sdw-batch/scripts/sdw_batch.cjs`: follow-up stage after an item completes, manifest fields, queued-item creation, summary output.
- AC2: The sdw-batch system shall `skills/sdw-batch/SKILL.md` and `skills/sdw-batch/references/batch_protocol.md`: policy, manifest fields, depth bound.
- AC3: The sdw-batch system shall `skills/sdw-retro/references/retro_protocol.md`: cross-reference the consumer of the candidate list.
- AC4: The sdw-batch system shall `skills/sdw-config/references/config_spec.md`, `.sdw/config.json`, `.sdw/config.schema.json`: `retro.followUp`.
- AC5: The sdw-batch system shall tests: `tests/sdw_batch_retro.test.cjs`.
- AC6: The system shall provide an `sdw-batch` skill whose `SKILL.md` references `sdw-rules`.
- AC7: The system shall provide `scripts/sdw_batch.cjs` with `run <specPath...>`, `resume [batchId]`, and `status [batchId]` subcommands, accepting `--root`, `--json`, `--batch-id`, `--continue-on-error`, and `--no-sync`.
- AC8: The system shall create `.sdw/state/batch-{batchId}.json` before executing the first specification, with queue entries `index`, `spec`, `slug`, `status`, `runId`, `deliveryCommit`, `durationMs`, and `error`.
- AC9: If any queued specification file is missing, then the system shall reject the batch before creating a manifest or executing anything.
- AC10: The system shall delegate each queue item to `sdw-orch` as one independent single-specification run with its own run state.
- AC11: When a delegated run exits `0`, the system shall mark the item `completed`, record its delivery commit and branch, and advance to the next item without prompting.
- AC12: When a delegated run exits `4` or `5`, the system shall record the item as `awaiting_implementation` or `awaiting_judgment` with its `runId`, set the manifest `paused`, and exit with the same code.
- AC13: When `resume` runs for a paused item, the system shall continue that exact run through `sdw-orch resume --run-id`, never starting a new run.
- AC14: When the recorded run state has already reached `completed`, the system shall reconcile the item without re-executing the specification.
- AC15: If a delegated run fails and `--continue-on-error` is omitted, then the system shall halt the queue and persist the failure in the manifest; with the flag it shall log the failure and advance.
- AC16: The system shall print a per-item summary report (slug, status, duration, delivery commit) after completion, halt, or pause.
- AC17: The system shall invoke `sdw-spec sync` after each completed item unless `--no-sync` is supplied.
- AC18: The system shall remove multi-spec execution from `sdw-orch`: `run` shall reject more than one specification path with an error naming `sdw-batch`, and `resume-batch`, batch manifests, and the batch queue module shall be removed.
- AC19: The system shall not duplicate `sdw-orch` step logic; `sdw-batch` only invokes it and records outcomes.
- AC20: The system shall cover pre-flight rejection, per-item delegation, pause/resume continuity, completed-run reconciliation, continue-on-error, and summary output with tests.
- AC21: The system shall register `sdw-batch` in `sdw-doctor` and route multi-spec requests to it from `sdw-router`.
- AC22: When a batch item completes and its run recorded `state.retro.reportJson`, the batch shall read the candidates and record `retroFollowUp` in the manifest with the candidate count, the severity breakdown, and the report path.
- AC23: When `retro.followUp` is `"queue"`, the batch shall create one draft specification for each candidate whose severity is `critical` or `high`, through the `sdw-spec` CLI, and append it to the manifest queue after the remaining items.
- AC24: If creating a follow-up specification fails, then the batch shall record the failure against that candidate, continue the queue, and list it in the summary.
- AC25: When `retro.followUp` is `"record"`, the batch shall write `.sdw/state/batch-{batchId}.followups.md` listing every candidate and shall create no specification.
- AC26: When `retro.followUp` is `"none"`, the batch shall not read the retro report and shall record `followUp: "skipped"`.
- AC27: When a queued follow-up item produces its own retrospective candidates, the batch shall record them and shall not queue further specifications from them.
- AC28: The batch follow-up stage shall never prompt the operator and shall not halt the queue; only the delegated run outcome halts or pauses it.
- AC29: The system shall document `retro.followUp` and the follow-up stage in the batch skill, the batch protocol, the retro protocol, and the config specification.
- AC30: When `automation.autoMerge` is enabled and a delegated run completes with an open pull request, the system shall record the queue item as `awaiting_merge`, pause the batch manifest, and shall not delegate the next queued spec.
- AC31: When `sdw-batch resume` runs, the system shall reconcile each `awaiting_merge` item against the observed pull-request state, and an observed `MERGED` state shall clear the item without re-executing its run.
- AC32: When the batch delegates the next spec after a merge, the system shall create its feature branch from the synchronized work-branch tip containing every previously merged queue item.
- AC33: If the awaited pull request has failing required checks, unresolved blocking review threads, or a refused merge, then the system shall keep the item in `awaiting_merge` (or halt the queue under the failure policy) naming the pull request and the blocking reason, and shall not advance silently.
- AC34: While `automation.autoMerge` is disabled, the system shall advance on run completion as today, recording the open pull request number and state on the queue item.
- AC35: The system shall record the Step 8 merge attempt outcome (requested, attempted, ok, reason) and the observed merged state in run state, so batch reconciliation reads recorded facts instead of re-deriving them.
- AC36: The batch summary and `sdw-batch status` shall show `awaiting_merge` items with their pull request number and observed state.
- AC37: The sdw-batch test suites shall cover the `awaiting_merge` pause, resume-after-merge advancement with a synced base for the next branch, halt on failed checks or refused merge, and autoMerge-disabled advancement, and the full `npm test` suite shall pass.
- AC38: The system shall deliver requirements for remote work item #145: Retro RETRO-001: sdw-batch resume must reconcile paused run before already-implemented registry skip.
- AC39: The system shall record a harness digest per batch delegation in the manifest.
- AC40: The system shall detect harness-surface changes between a completed item and the next delegation and print a notice naming the previous slug and changed files.
- AC41: The system shall record `harnessReload` on the next item and in its run state/Step 2 artifact; the batch and orchestrator protocols shall state the host reload obligation in host-driven mode.
- AC42: The system shall emit no notice when the harness surface is unchanged between items.
- AC43: The system shall pass the full test suite (`npm test` on Node 22), with tests covering changed-harness notice/record, unchanged silence, and a harness-changing fake item followed by a normal item.
- AC44: When `sdw-batch resume` re-delegates a queue item whose recorded turbo run state is `failed` at Step 8, the system shall invoke `sdw-run resume --run-id <recordedId>` with the recorded turbo flags instead of a fresh `run` with the same runId, and the run shall resume at Step 8 under the turbo lock.
- AC45: When `sdw-run` re-enters an existing run state with `mode: turbo` (via `resume`, or `run --run-id <existingId>`), the system shall keep Steps 3, 5, and 7 skipped with reason `turbo` keyed on the locked mode, and shall not regenerate the DAG or dispatch tasks or a judge for already-resolved steps.
- AC46: While a run state has `mode: turbo`, the system shall never dispatch a judge envelope at Step 5, and the system shall keep `score submit` refusal consistent for that run so dispatch and refusal never co-fire.
- AC47: When a full-mode run is `failed`, the system shall preserve the existing re-delegation behaviour (delegated again with the recorded runId, never skipped as `already_implemented`), and shall keep the 00142 turbo guardrails for new runs unchanged.
- AC48: When the regression tests run, the system shall cover a failed turbo run resumed through the batch path re-driving Step 8 with Steps 3/5/7 skipped-turbo, and shall cover `sdw-run run --run-id <existing turbo run>` not regenerating the DAG or dispatching the judge.
- AC49: The sdw-batch system shall producers: `sdw-run` creates the run state and locks `state.mode` at creation (turbo only via explicit `--turbo`, batch `--turbo-auto`/`--turbo-forced`, or batch `turboBatch` selection); `sdw-batch` records `modeDecision` in the manifest item and forwards the matching flags on every delegation (`invokeOrchestrator`); `sdw-run` step execution writes per-step status/output consumed by `score submit`/`review submit` refusals.
- AC50: The sdw-batch system shall consumers: `sdw-batch` resume/reconciliation reads the recorded run state (`paused|in_progress|completed|failed`) to choose reconcile vs re-delegate; the host agent drives paused dispatch/judge steps; `sdw-ship-pr` reads the recorded Step 5/7 skips as turbo-satisfied at Step 8.
- AC51: The sdw-batch system shall ordering keys: delegation choice keys on recorded run-state status first (completed reconciles without re-execution; paused/in_progress resume; failed re-delegates), then on the locked `state.mode`; step statuses are progress records within a mode, never mode selectors. Ties/stale values: a stale step status from a prior mode decision must not override the lock.
- AC52: The sdw-batch system shall legacy data: run states written before this change (including the corrupted 00137 state shape: regenerated Step 3 `completed`, stale Step 6 `completed`, Step 5 `awaiting_judgment` under `mode: turbo`) remain readable; resumes of such states follow the lock (turbo skips win) instead of re-deriving a mode from step statuses.
- AC53: The sdw-batch system shall multi-attempt and failure-after-success sequences: repeated batch resumes of a failed turbo item are idempotent (always `sdw-run resume` under the lock, never a fresh `run`); a turbo run that completed Step 8 successfully is a no-op on re-entry; failure after a successful checkpoint keeps checkpoint commits/tags intact because re-entry does not regenerate tasks.
- AC54: When `sdw-batch status` runs without an id against a paused batch, the system shall auto-select the newest manifest by mtime and print an aligned table with a `paused at item N/total` header and the exact resume command.
- AC55: When `sdw-batch status` runs and no batch manifest exists, the system shall print `No batch running` guidance with `sdw-batch run <specPath...>` and exit 0.
- AC56: If an explicit batch id names no manifest, then the system shall exit non-zero with an error naming that id.
- AC57: Where `--json` is passed to `sdw-batch status`, the system shall print the raw manifest unchanged, including the new timestamp fields.
- AC58: When `sdw-batch status` runs while a batch or run is in flight, the system shall not write the batch manifest or run state.
- AC59: When batch manifest creation completes during `run`, the system shall print the full queue table with every item pending to stdout immediately after creation, without a manual `status` call.
- AC60: When an item transitions to completed, failed, halted, awaiting_merge, awaiting_implementation, awaiting_judgment, or skip during `run` or `resume`, the system shall re-render the full table with updated statuses, counts, and header before advancing, pausing, or exiting.
- AC61: While a batch reaches completed, completed_with_errors, halted, or paused, the system shall print the final transition render as the closing table through the unified renderer shared with `printSummary`, leaving exactly one table format.
- AC62: The sdw-batch system shall forced transition-render throw during a multi-item run: expect queue advancement and delegation outcome unchanged.
- AC63: The sdw-batch system shall consumers: operators reading `sdw-batch status` stdout and `run`/`resume` stdout transition tables; `printSummary` callers, which consume the same unified renderer as the closing table; `--json` consumers, which parse the unchanged raw manifest from `status` and receive no human table renders during `run` or `resume`.
- AC64: When a transition renders during `run` or `resume`, the system shall render from the in-memory manifest without extra manifest reads or writes beyond existing queue saves.
- AC65: Where the human queue table is rendered, the system shall derive aligned `#`, Spec, Status, Mode, PR, and Duration columns from existing manifest item fields with no new persisted state.
- AC66: Where a slug exceeds the bounded Spec column width, the system shall truncate it with an ellipsis while `--json` retains exact data.
- AC67: Where PR text or `durationMs` is missing, the system shall render `-` in the PR or Duration column respectively.
- AC68: While rendering the header state sentence, the system shall derive paused, in-progress, halted-with-error, completed, and completed-with-errors wording from manifest status and the first non-completed item.
- AC69: The system shall cover default table formatting with `formatStatus` unit tests for none, paused, in_progress, halted-failed, awaiting_merge item, completed, and completed_with_errors manifests.
- AC70: The system shall document the queue table, the no-batch exit-0 behavior, and `--json` as the machine path in `skills/sdw-batch/SKILL.md` and `references/batch_protocol.md`.
- AC71: The sdw-batch system shall producers: `sdw-batch run` and `sdw-batch resume` in `skills/sdw-batch/scripts/batch_queue.cjs` (`createManifest`, `executeQueue`, `resumeBatch`, existing `saveManifest` calls) produce and persist the batch manifest and per-item fields (status, `modeDecision`, PR number and state, `durationMs`, error); the `status` subcommand and transition renders are non-producers that only read or render the in-memory manifest.
- AC72: The sdw-batch system shall ordering keys: without an id, `loadManifest` auto-selects the newest `batch-*.json` by mtime, unchanged by this spec, including its existing tie and stale-value handling; queue order is the manifest item order (`index`, `currentIndex`, `total`), and the header sentence keys on the first non-completed item in that order.
- AC73: The sdw-batch system shall legacy data: manifests written before this change are read through the existing `loadManifest` path with no migration and no new persisted fields; items missing optional fields (`modeDecision`, PR number or state, `durationMs`, runId) render with the specified `-` placeholders or omitted mode text, and `--json` still returns the raw legacy manifest unchanged.
- AC74: The sdw-batch system shall multi-attempt and failure-after-success sequences: repeated `run`/`resume` invocations and pause-then-resume cycles re-render from the current in-memory manifest after the saves the queue already performs, so each transition render reflects the latest item outcome; a render failure after an item outcome is determined leaves that outcome unchanged and never halts the queue (AC9); `status`.
- AC75: The sdw-batch system shall long slug past the bounded Spec width: expect ellipsis truncation in the human table and exact slug data under `--json`.
- AC76: The sdw-batch system shall items missing PR text, `modeDecision`, or `durationMs`: expect `-` placeholders in PR and Duration columns and aligned Mode cells.
- AC77: The sdw-batch system shall halted batch with a failed item: expect the `halted: item N failed: <error>` header; completed-with-errors batch: expect the completed-with-errors closing header.
- AC78: The sdw-batch system shall `status` invoked while a batch is in flight: expect manifest and run state byte-identical before and after.
- AC79: While a batch item is executing, the system shall show its start timestamp and its running elapsed wall-clock time, computed at render time from the injected now, in `sdw-batch status`.
- AC80: When an item completes or fails, the system shall show its start timestamp, end timestamp, and total elapsed wall-clock time, and for a pending item the system shall show `-` in the start, end, and elapsed columns.
- AC81: The queue header shall show the batch start time and, for a non-terminal queue, the total elapsed time, or for a terminal queue, the end time plus the total elapsed time.
- AC82: The system shall render durations human-readably as `Ns` under a minute, `NmNNs` under an hour, and `NhNNm` from an hour upward instead of raw seconds.
- AC83: Where a manifest carries no timing fields, the system shall render elapsed from the recorded `durationMs` with `-` timestamps and shall not require a manifest migration.
- AC84: When an item is first delegated, the system shall stamp its start timestamp once and preserve it across pause and resume, and status rendering shall never write to the manifest.
- AC85: The sdw-batch system shall producers: `createManifest` writes manifest `startedAt`/`endedAt` and the null item fields; `executeQueue` delegation writes `item.startedAt` on the first stamp; terminal reconciliation writes `item.endedAt` in the completion branch, `finishFailure`, and the `already_implemented` skip; the terminal manifest write sets `manifest.endedAt` for `completed` and `completed_with_errors`. `resumeBatch` writes only the manifest status and preserves every timing field..
- AC86: The sdw-batch system shall consumers: `formatStatus` (the `sdw-batch status` CLI, `renderQueueTable`, `printSummary`), the `--json` raw output path, `tests/sdw_batch.test.cjs`, and the retro follow-up and issue-closure reconciliation, which read the manifest but ignore timing fields. No consumer uses timing fields to select, order, or gate work.
- AC87: The sdw-batch system shall ordering keys: queue order stays `index`, `currentIndex`, and `total`; manifest discovery stays newest `batch-*.json` by mtime; timestamps never reorder items or select a manifest, and `updatedAt` keeps its existing save-time meaning.
- AC88: The sdw-batch system shall legacy terminal manifest with no `endedAt`: the header shows `-` end and elapsed instead of `now - createdAt`.
- AC89: The sdw-batch system shall multi-attempt and failure-after-success: a failed item keeps its `startedAt`; re-delegation clears `endedAt` and the next terminal transition stamps a new one, so elapsed stays start-to-latest-end. A completed item is reconciled, not re-executed, so its `endedAt` stays. A render never changes an outcome.
- AC90: The sdw-batch system shall paused and resumed segments: wall-clock elapsed spans every pause; `durationMs` remains the active-segment sum and is displayed only when timestamps are absent.
- AC91: The sdw-batch system shall read-only status: `formatStatus` is a pure function of the manifest plus injected `now`; it writes nothing.
- AC92: The sdw-batch system shall clock skew (`now` before `startedAt`): elapsed renders `0s`.
- AC93: The sdw-batch system shall item delegated, batch paused for hours, then `status`: the unresolved item shows `running` with multi-hour elapsed and the queue header elapsed matches; the pause does not reset either.
- AC94: The sdw-batch system shall legacy manifest with only `durationMs`: the table renders the fallback elapsed and `-` start/end without crashing.
- AC95: The sdw-batch system shall `formatStatus` called with no manifest: the existing `No batch running` guidance is unchanged.
- AC96: The sdw-batch system shall a batch manifest is written before the first delegated spec and records each item's status, runId, timing, and merge outcome.
- AC97: The sdw-batch system shall batch delegates each item to one `sdw-run` execution and preserves resume semantics on rerun.
- AC98: The sdw-batch system shall batch stops advancing when an item pauses awaiting merge or fails, and resumes from the manifest.
- AC99: The sdw-batch system shall in scope: manifest fields for queue start/end and per-item start/end; stamping at delegation and terminal transitions; `formatStatus` timing lines and columns; the human duration formatter; `sdw-batch status` output tests; and docs (`skills/sdw-batch/SKILL.md`, `skills/sdw-batch/references/batch_protocol.md`, `FEATURES.md`, plus the generated site island when skill copy changes).
- AC100: The sdw-batch system shall persists `.sdw/state/batch-<batchId>.json` manifest tracking queue items, start/end timestamps, runIds, statuses, merge outcomes, and retro follow-ups; resume reads the same manifest.
- AC101: The sdw-batch system shall node.js >=22.20.0 <23 with CommonJS `.cjs` modules and standard-library APIs only.
- AC102: The sdw-batch system shall zero runtime npm dependencies and portable paths inside the project root.
- AC103: The sdw-batch system shall sdw-batch: product area documented in the Product Constitution.
- AC104: The sdw-batch system shall current stack choice: Node.js >=22.20.0 <23; package dependencies: @opencode/cli; this current stack is replaceable by an equivalent stack.
- AC105: The sdw-batch system shall binding observable contracts: CLI surface, configuration schema, interfaces, file formats, and exit codes must stay observable on a rebuild.

### Invariants & Edge Cases

- Producers: the reverse-specs command generates this file from the Product Constitution bundle alone.
- Consumers: human experimenters reading the generated specifications.
- Ordering keys: router area order determines local numbering, with the project architecture specification first when present.
- Legacy data: summary-only constitution bundles still convert, with missing detail marked as gaps.
- Multi-attempt sequences: a repeated run without the force flag refuses untouched, and forced regeneration swaps only after successful generation.

### Negative scenarios

- A broken constitution link is reported as a gap and conversion continues from the readable remainder.
- A non-empty output directory without the force flag is refused untouched.
- A generated specification that fails authoring validation aborts before the output directory swap.

### Validation commands

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>`
