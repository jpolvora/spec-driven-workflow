# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00163-us-241-feat-sdw-batch-queue-table-shows
- **Run ID:** run-1797386041101-00163-us-241-feat-sdw-batch-qu
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-16T01:54:01.993Z

## Harness Reload

- **Previous Slug:** 00171-turbo-guardrail-snapshot-docs-split-00159-b
- **Changed Files:**
  - `skills/sdw-batch/SKILL.md`
  - `skills/sdw-batch/references/batch_protocol.md`
  - `skills/sdw-batch/scripts/batch_queue.cjs`
  - `skills/sdw-run/SKILL.md`
  - `skills/sdw-run/references/orchestrator_protocol.md`
  - `skills/sdw-run/scripts/sdw_run.cjs`
- **At Head:** f0f3b1b4d1328ef31d33bc1480dffb444cd01987

## Decision Gaps & Resolutions

Clean check: all decision dimensions covered. No gaps required resolution.

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 4
- **Gaps Resolved:** 0

## Technical Blueprint

- **Architectural Approach:** The `sdw-batch status` queue table reports timing for the whole queue and for every item: when it started, when it ended (or that it is still running), and how long it has been running, in human-readable durations.
- **Test Plan:** Item delegated, batch paused for hours, then `status`: the unresolved item shows `running` with multi-hour elapsed and the queue header elapsed matches; the pause does not reset either.
- **Target Files:**
  - `skills/sdw-batch/scripts/batch_queue.cjs`
  - `skills/sdw-batch/SKILL.md`
  - `skills/sdw-batch/references/batch_protocol.md`
  - `.sdw/state/batch-1797324397187.json`
  - `.sdw/state/batch-1797292672465.json`
  - `tests/sdw_batch.test.cjs`
  - `skills/sdw-batch/scripts/sdw_batch.cjs`
  - `scripts/build-site.cjs`
  - `skills/sdw-rules/scripts/sdw_rules.cjs`
  - `docs/index.html`
  - `skills/sdw-spec/scripts/validate_spec.cjs`
  - `.sdw/specs/00163-us-241-feat-sdw-batch-queue-table-shows.md`
  - `tests/sdw_site.test.cjs`
  - `tests/sdw_site_interactions.test.cjs`
  - `skills/sdw-memory/scripts/sdw_memory.cjs`
  - `.sdw/specs/constitution/area-general.md`

## Refined Spec Snapshot

```markdown
---
id: "241"
slug: 00163-us-241-feat-sdw-batch-queue-table-shows
title: "feat(sdw-batch): queue table shows start/end/elapsed timing per item and whole queue"
source: github
sourceIssue: 241
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/241
type: feature
status: draft
specDate: 2026-12-15
---

# Specification — feat(sdw-batch): queue table shows start/end/elapsed timing per item and whole queue

## Part 1 — For humans

### Goal

The `sdw-batch status` queue table reports timing for the whole queue and for every item: when it started, when it ended (or that it is still running), and how long it has been running, in human-readable durations.

### Why

Today the table has one `Duration` column fed by `item.durationMs`, which only accumulates the batch process's own delegation segments (`executeQueue` in `skills/sdw-batch/scripts/batch_queue.cjs`, line 1365). Host and subagent time between `resume` calls is excluded, so a completed item that took many minutes of wall-clock work across pauses displays implausible values like `11.5s`. The live manifest `batch-1797324397187` shows nine completed items at 10.6s to 15.9s each despite multi-minute runs. Items carry no start or end timestamps, and the queue has `createdAt` but no end. An operator asking "how long has item 7 been running?" cannot get the answer from the table today.

### User-visible change

- Queue timing lines above the table, after the `Status:` line:
  - Active queue: `Started: 2026-12-15 08:46Z   Elapsed: 7h58m   (queue running)`
  - Paused or halted queue: the same shape with `(queue paused)` or `(queue halted)`; elapsed keeps counting from the queue start.
  - Terminal queue: `Started: 2026-12-15 08:46Z   Ended: 2026-12-15 16:44Z   Elapsed: 7h58m`
- Per-item columns replace `Duration` with `Start`, `End`, and `Elapsed`:
  - Completed or failed item: start timestamp, end timestamp, elapsed between them (for example `12m20s`).
  - Unresolved item with a start stamp (executing, awaiting implementation, awaiting judgment, awaiting merge): start timestamp, `running`, and live elapsed computed at render time as `now - startedAt`.
  - Pending item (no delegation yet): `-` in all three columns.
- Timestamps render as `YYYY-MM-DD HH:MMZ` in UTC, zero-padded and sortable. Durations render `Ns` under a minute, `NmNNs` under an hour, and `NhNNm` from an hour up (for example `42s`, `12m20s`, `1h05m`), replacing raw second strings like `4541.0s`.
- Legacy manifests (written before the new fields) keep rendering from what exists: item elapsed falls back to the recorded `durationMs`, start and end show `-`, and no migration is required. A resumed legacy item stamps its start on its first delegation after the upgrade.

### Scope

In scope: manifest fields for queue start/end and per-item start/end; stamping at delegation and terminal transitions; `formatStatus` timing lines and columns; the human duration formatter; `sdw-batch status` output tests; and docs (`skills/sdw-batch/SKILL.md`, `skills/sdw-batch/references/batch_protocol.md`, `FEATURES.md`, plus the generated site island when skill copy changes).

### Out of scope

| Feature | Reason |
|---------|--------|
| Watch or live-refresh mode for `status` | Each invocation recomputes from stored timestamps; no ticker is added. |
| ETA prediction for remaining items | This records timing facts only; no forecasting model is introduced. |
| Changing `durationMs` accumulation semantics | It stays the internal active-segment metric; display derives wall-clock elapsed from timestamps when present. |
| Per-task timing inside a single run | Run state already carries step timestamps; this is queue and item level only. |
| Reconstructing pre-upgrade elapsed from run state | The first delegation after upgrade starts the clock; earlier host time is not recovered in v1. |

### Human-owned decisions

- Wall-clock elapsed, including pauses between resumes, is the displayed item and queue time. Confirmed direction, 2026-12-15.
- Terminal queue set is locked to `completed` and `completed_with_errors`: both refuse resume in `resumeBatch`, so both stamp `endedAt`. `halted` and `paused` stay running with elapsed-so-far because both are resumable. This resolves the source issue's "only on completed" shorthand for the adjacent `completed_with_errors` status.
- Timestamp format is locked to `YYYY-MM-DD HH:MMZ` (UTC, minute precision) for queue and item cells.
- Duration format is locked to `Ns` below 60s, `NmNNs` below one hour, and `NhNNm` at or above one hour; values floor to the unit and negative elapsed clamps to `0s`.
- A failed item re-delegated on resume keeps its original start and clears its end until the next terminal transition, so a retry shows `running` instead of a stale end.

## Part 2 — For the implementing agent

### Evidence (verified in this repository, 2026-12-15)

- `skills/sdw-batch/scripts/batch_queue.cjs` `createManifest` (line 192) computes `now` at line 201, creates items with `durationMs: null` at line 216 and no timing fields, and writes manifest `createdAt`/`updatedAt` at lines 222-223 with status `in_progress` at line 224.
- `executeQueue` records `const started = Date.now()` at line 1312, accumulates `item.durationMs = (item.durationMs || 0) + (Date.now() - started)` at line 1365, and prints `completed in Xs` from it at line 1493. Host time between invocations is excluded by construction.
- `formatDurationMs` (lines 1608-1611) renders raw seconds (`12.3s`); `formatStatus` (lines 1613-1716) builds the `# | Spec | Status | Mode | PR | Duration` table at lines 1685-1692, fills the Duration cell from `item.durationMs` at line 1670, derives widths at lines 1673-1680, and appends the state sentence at line 1714.
- Live manifest `.sdw/state/batch-1797324397187.json`: status `completed`, `createdAt: 2026-12-15T08:46:37.187Z`, no `startedAt`/`endedAt`, nine completed items with `durationMs` 10626-15877 (about 10.6s-15.9s). Paused manifest `.sdw/state/batch-1797292672465.json`: `createdAt: 2026-12-14T23:57:52.465Z`, no timing fields, item 4 at `durationMs: 2893497` (about 48m13s) beside item 2 at `913` (about 0.9s), showing how mixed the active-segment metric is.
- Terminal transitions: the completion branch sets `item.status = 'completed'` at line 1480; `finishFailure` sets `failed` at line 1147 and manifest `halted` at line 1151; the `already_implemented` skip is at line 1294; the terminal manifest status is set at line 1516. `resumeBatch` refuses `completed`/`completed_with_errors` at lines 1584-1588 and otherwise sets `in_progress` at line 1590. Pause paths set `manifest.status = 'paused'` at lines 1455, 1500, and elsewhere.
- Renderer purity precedent: spec 00146 built the shared `formatStatus` table and pinned its exact output in `tests/sdw_batch.test.cjs` (AC12 required "no new persisted state", AC14 required `-` for a missing `durationMs`, AC16 required unit coverage per manifest state). This specification deliberately revises that AC12 boundary by adding persisted timing fields, and keeps the renderer pure by injecting `now` through an options parameter defaulting to `Date.now()`.
- `--json` status prints the raw manifest at `skills/sdw-batch/scripts/sdw_batch.cjs` line 98, so new persisted fields surface there automatically with no shape change beyond the fields.
- Current header pins that must change deliberately: `tests/sdw_batch.test.cjs` lines 117, 669, 780, 1300, 1470, and 1482 assert the `Duration` column or its `-` fallback.
- Docs that describe the current table: `skills/sdw-batch/SKILL.md` line 24, `skills/sdw-batch/references/batch_protocol.md` line 140 (and the manifest example at lines 40-84), and the queue manifest bullet in `FEATURES.md`.

### Prior Work Sweep

Spec 00146 (implemented) delivered the shared queue table and the `Duration` column from `durationMs` only; this specification extends that renderer with persisted wall-clock timing and replaces the single column with start, end, and elapsed. `tests/sdw_batch.test.cjs` holds the 00146 pins that this work updates deliberately. Spec 00152 is the dual-layer authoring exemplar followed here. No earlier specification addressed batch queue timing; the motivating evidence is the live manifests listed above.

### Ordered steps

1. **Manifest fields and stamping.** In `createManifest`, add manifest `startedAt` (ISO string equal to `now`) and `endedAt: null`, and add `startedAt: null` / `endedAt: null` to every queue item beside `durationMs`. In `executeQueue`, stamp `item.startedAt = new Date(started).toISOString()` only when it is null, before delegation, and persist it through the existing save path. On re-delegation of an item that already has `endedAt`, clear `endedAt` and keep `startedAt`. Stamp `item.endedAt` at the terminal transitions (`completed` in the completion branch, `failed` in `finishFailure`, `already_implemented` in the skip) only when `startedAt` exists, and keep an existing end for a terminal item that is not re-delegated. When the manifest status becomes `completed` or `completed_with_errors`, stamp manifest `endedAt` if null. `resumeBatch` sets `in_progress` without touching any timing field.
   Done when: a fixture batch persists a start on first delegation, preserves it across pause and resume, clears and restamps the end on a retry, stamps the queue end at both terminal statuses, and loads a legacy manifest unchanged.

2. **Renderer.** Change `formatStatus(manifest, options = {})` to accept an injectable `now` (`options.now ?? Date.now()`) and render the queue timing lines after `Status:` (start from `manifest.startedAt` or legacy `createdAt`; a terminal status shows `Ended:` plus elapsed from `endedAt` when present and `-` otherwise; a non-terminal status shows `Elapsed:` from `now` plus the queue status label) and the per-item `Start`, `End`, `Elapsed` cells (end is `endedAt`, else `running` when `startedAt` exists, else `-`; elapsed is `endedAt - startedAt`, else `now - startedAt`, else the `durationMs` legacy fallback) through one human duration formatter. Keep column widths derived from header and cell lengths as today.
   Done when: pinned fixtures cover paused, in-progress, halted, completed, completed-with-errors, retry, and legacy manifests; the unresolved item's elapsed grows when a later `now` is injected; a clock-skew `now` renders `0s`; and `status --json` still prints the raw manifest.

3. **Tests.** Extend `tests/sdw_batch.test.cjs`: update the pinned header and column expectations from `Duration` to the new columns deliberately, add `formatStatus` fixtures for every state above with a fixed injected `now`, assert the legacy fallback and `-` placeholders, assert that rendering leaves the manifest deep-equal, and assert the queue started/ended/elapsed lines.
   Done when: `node --test tests/sdw_batch.test.cjs` passes and no test outside the deliberately updated `formatStatus` pins changes.

4. **Docs sync.** Update the `status` description in `skills/sdw-batch/SKILL.md`, the status/summary section and manifest schema example in `skills/sdw-batch/references/batch_protocol.md`, and the queue manifest bullet in `FEATURES.md`; regenerate the site island with `node scripts/build-site.cjs` and run the site tests when skill copy changes.
   Done when: `node skills/sdw-rules/scripts/sdw_rules.cjs doctor` exits 0 and no doc still describes the Duration column as segment seconds.

Exact files and symbols: `skills/sdw-batch/scripts/batch_queue.cjs` (`createManifest`, `executeQueue`, `finishFailure`, `resumeBatch`, `saveManifest`, `formatStatus`, `formatDurationMs` or its human-duration replacement), `skills/sdw-batch/scripts/sdw_batch.cjs` (`main()` `status` case), `tests/sdw_batch.test.cjs`, `skills/sdw-batch/SKILL.md`, `skills/sdw-batch/references/batch_protocol.md`, `FEATURES.md`, `docs/index.html` (generated by `scripts/build-site.cjs`, edited only through it).

### Acceptance Criteria

- AC1: While a batch item is executing, the system shall show its start timestamp and its running elapsed wall-clock time, computed at render time from the injected now, in `sdw-batch status`.
- AC2: When an item completes or fails, the system shall show its start timestamp, end timestamp, and total elapsed wall-clock time, and for a pending item the system shall show `-` in the start, end, and elapsed columns.
- AC3: The queue header shall show the batch start time and, for a non-terminal queue, the total elapsed time, or for a terminal queue, the end time plus the total elapsed time.
- AC4: The system shall render durations human-readably as `Ns` under a minute, `NmNNs` under an hour, and `NhNNm` from an hour upward instead of raw seconds.
- AC5: Where a manifest carries no timing fields, the system shall render elapsed from the recorded `durationMs` with `-` timestamps and shall not require a manifest migration.
- AC6: When an item is first delegated, the system shall stamp its start timestamp once and preserve it across pause and resume, and status rendering shall never write to the manifest.
- AC7: Where `--json` is passed to `sdw-batch status`, the system shall print the raw manifest unchanged, including the new timestamp fields.

### Invariants & Edge Cases

- Producers: `createManifest` writes manifest `startedAt`/`endedAt` and the null item fields; `executeQueue` delegation writes `item.startedAt` on the first stamp; terminal reconciliation writes `item.endedAt` in the completion branch, `finishFailure`, and the `already_implemented` skip; the terminal manifest write sets `manifest.endedAt` for `completed` and `completed_with_errors`. `resumeBatch` writes only the manifest status and preserves every timing field. No other skill writes the batch manifest; `sdw-run` writes only run state.
- Consumers: `formatStatus` (the `sdw-batch status` CLI, `renderQueueTable`, `printSummary`), the `--json` raw output path, `tests/sdw_batch.test.cjs`, and the retro follow-up and issue-closure reconciliation, which read the manifest but ignore timing fields. No consumer uses timing fields to select, order, or gate work.
- Ordering keys: queue order stays `index`, `currentIndex`, and `total`; manifest discovery stays newest `batch-*.json` by mtime; timestamps never reorder items or select a manifest, and `updatedAt` keeps its existing save-time meaning.
- Legacy data: manifests written before this change lack `startedAt`/`endedAt` at both levels. The queue header falls back to `createdAt` for start; an item with no timestamps shows `-` start/end and elapsed from `durationMs`; a terminal legacy manifest with no `endedAt` shows `-` end/elapsed rather than a growing `now - createdAt`. No migration runs, and pre-upgrade elapsed is not reconstructed from run state in v1. The first delegation after upgrade stamps the item start.
- Multi-attempt and failure-after-success: a failed item keeps its `startedAt`; re-delegation clears `endedAt` and the next terminal transition stamps a new one, so elapsed stays start-to-latest-end. A completed item is reconciled, not re-executed, so its `endedAt` stays. A render never changes an outcome.
- Paused and resumed segments: wall-clock elapsed spans every pause; `durationMs` remains the active-segment sum and is displayed only when timestamps are absent.
- Read-only status: `formatStatus` is a pure function of the manifest plus injected `now`; it writes nothing.
- Clock skew: when `now` precedes a start, elapsed clamps to `0s` and never renders negative.

### Negative scenarios

- Item delegated, batch paused for hours, then `status`: the unresolved item shows `running` with multi-hour elapsed and the queue header elapsed matches; the pause does not reset either.
- Legacy manifest with only `durationMs`: the table renders the fallback elapsed and `-` start/end without crashing.
- Legacy terminal manifest with no `endedAt`: the header shows `-` end and elapsed instead of `now - createdAt`.
- Clock skew (`now` before `startedAt`): elapsed renders `0s`.
- `formatStatus` called with no manifest: the existing `No batch running` guidance is unchanged.

### Validation

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00163-us-241-feat-sdw-batch-queue-table-shows.md` exits 0.
- `node --test tests/sdw_batch.test.cjs` passes with the updated pins and new fixtures.
- `npm test` passes.
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor` exits 0.
- After docs changes: `node scripts/build-site.cjs`, then `node --test tests/sdw_site.test.cjs tests/sdw_site_interactions.test.cjs`.
- Manual: `sdw-batch status` on a paused batch with an unresolved started item shows that item's start and a larger elapsed on the second call.

## Memory Reconciliation

- Consulted: `node skills/sdw-memory/scripts/sdw_memory.cjs query "241 batch queue timing table duration" --backend auto` on 2026-12-15 returned 5 hints (`memory-traps:1`, `memory-files:consult-skipped`, `spec-memo:0`, `constitution:2`, `history:2`): the trap `node22-pin-for-sdw-run-gates`, constitution hints from `.sdw/specs/constitution/area-general.md`, and history hints for a `sdw-batch` guarantee run state and the spec 00146 queue-table run evidence. No returned hint describes queue timing, duration undercounting, or the `Duration` column.
- Fixed by this spec: n/a because no consulted trap describes the segment-only duration defect this specification addresses.
- Not fixed: `node22-pin-for-sdw-run-gates` is an environment constraint already honored by the validation commands, not a defect this specification changes.
```
