---
id: "453"
slug: 00453-us-453-preserve-step-8-startedat-and-fi
title: "Preserve Step 8 startedAt and final datasheet timing across persistShipState"
source: github
sourceIssue: 453
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/453
type: feature
status: implemented
specDate: 2026-12-27
---
# Preserve Step 8 startedAt and final datasheet timing across persistShipState

**Goal:** Preserve the existing Step 8 `startedAt` when `persistShipState` records completed or failed Step 8 state, and ensure the refreshed PR datasheet matches the final persisted run-state timestamps after the run finishes, so Step 8 shows a real started time and duration instead of `-` and `n/a`, and total duration matches the final state.

**Why:** Post-merge watch-verify probing of PR #452 (spec `00436`, merge `ff6dd814`) confirmed two timing gaps in the delivered run `run-1798353588428-00436-us-436-keep-run-datashee`:
- PR #452's Run datasheet renders Step 8 `pr_preparation` as `completed`, duration `n/a`, started `-`, completed `2026-12-27T06:55:53.037Z`, and final run state has `steps.8.startedAt: null`, `timestamp: 2026-12-27T06:55:53.037Z`, `completedAt: 2026-12-27T06:55:54.775Z`. `sdw_run.cjs` calls `updateStepState(..., 8, 'in_progress')` before delegating to `sdw-ship-pr`, which records `startedAt`; `persistShipState` in `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs` then replaces `stateData.steps[8]` with a new object containing only `step`, `name`, `status`, `timestamp`, `completedAt`, `artifact`, and `output`, erasing `startedAt` before `refreshRunDatasheetAfterPersist` renders the row.
- Final run state has `createdAt: 2026-12-27T06:39:52.636Z` and `updatedAt: 2026-12-27T06:55:55.074Z` (16m 2s), while PR #452's datasheet reports `Total duration: 16m 0s`. The body refresh runs right after `persistShipState`'s write at 06:55:53.037Z, then `sdw_run.cjs` calls `updateStepState(..., 8, 'completed')` at 06:55:54.775Z and updates `updatedAt` at 06:55:55.074Z without another body refresh.
- The focused tests assert completed status, `completedAt`, and refreshed `updatedAt`, while omitting assertions on `persisted.steps[8].startedAt` and on final body total matching final persisted timing.
- Step 4 and skipped-step timestamp capture is tracked separately in issue #445; this issue covers the Step 8 persistence overwrite and post-refresh final-state ordering.

**User-visible change:** Reviewers see Step 8 completed with its real started timestamp and duration, and total duration in the PR datasheet matches the final persisted run state.

**Scope:** `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs` (`persistShipState`, `refreshRunDatasheetAfterPersist`), `skills/sdw-run/scripts/sdw_run.cjs` Step 8 finalization ordering, focused regression tests, and any related `skills/sdw-ship-pr/references/ship_protocol.md` wording.

**Out of scope:** None - no unrelated product functionality outside this timing fix.

**Human-owned decisions:** None - preserve existing Step 8 `startedAt` when persisting, and ensure the final datasheet refresh reflects the last persisted `updatedAt` and Step 8 timestamps.

## Implementation Plan

### Prior Work Sweep

Inspected merge `ff6dd814` (`persistShipState`, `refreshRunDatasheetAfterPersist` in `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs`; Step 8 in_progress/completed updates in `skills/sdw-run/scripts/sdw_run.cjs`), PR #452 body, final state `run-1798353588428-00436-us-436-keep-run-datashee.state.json`, and `tests/sdw_ship_pr_run_datasheet.test.cjs`. Ran spec validation (5 ACs pass), focused ship-pr datasheet suites (145 pass), `sdw-rules doctor` (18 skills, 0 violations), and compared rendered PR body rows/total against final state timestamps. Queried memory through SDW memory: no conflicting spec or trap.

### Ordered Steps

1. Update `persistShipState` in `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs` to carry forward `existingStep8.startedAt` (and preserve an existing timestamp when present) in the replaced `steps[8]` object instead of dropping it.
   - Done when: a completed ship state keeps a non-null `steps[8].startedAt`, and datasheet rendering shows a non-negative Step 8 duration with a started timestamp.

2. Order Step 8 finalization so the PR body refresh uses the final persisted state: eliminate the post-refresh `updatedAt`/`completedAt` rewrite in `sdw_run.cjs` when `sdw-ship-pr` already persisted completed Step 8, or refresh the PR body after that final state write.
   - Done when: after a successful run, the PR datasheet total duration and Step 8 row match the final state `createdAt`/`updatedAt` and Step 8 timestamps.

3. Extend `tests/sdw_ship_pr_run_datasheet.test.cjs` (and related focused tests) to assert persisted Step 8 `startedAt` preservation, Step 8 row duration/start rendering, and final body total equality with final state timestamps.
   - Done when: the new assertions fail before the fix and pass after it.

4. Run the validation commands below.
   - Done when: every validation command exits `0`.

### Exact Files and Symbols

- `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs` (`persistShipState`, `refreshRunDatasheetAfterPersist`, `buildRunDatasheetLines`)
- `skills/sdw-run/scripts/sdw_run.cjs` (Step 8 completion update around `updateStepState(..., 8, 'completed')`)
- `tests/sdw_ship_pr_run_datasheet.test.cjs`
- `skills/sdw-ship-pr/references/ship_protocol.md` (§3.3 duration/refresh wording if clarified)

### Acceptance Criteria

- AC1: When `persistShipState` records completed or failed Step 8 state, the system shall preserve the existing `steps[8].startedAt` timestamp instead of overwriting it with null.
- AC2: When the PR datasheet is refreshed after Step 8 completes, the system shall render a non-negative Step 8 duration and a started timestamp from the persisted Step 8 start and completion times.
- AC3: When a run finishes successfully, the refreshed PR datasheet total duration and Step 8 row shall match the final persisted run-state `createdAt`/`updatedAt` and Step 8 timestamps without a later state update leaving the body stale.
- AC4: When `node --test tests/sdw_ship_pr_run_datasheet.test.cjs tests/sdw_ship_pr.test.cjs tests/sdw_ship_pr_delivery_summary.test.cjs tests/sdw_ship_pr_delivery_summary_integration.test.cjs` is run, the system shall pass with regression coverage for Step 8 `startedAt` preservation and final-state total consistency.
- AC5: When `node skills/sdw-rules/scripts/sdw_rules.cjs doctor` and `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>` are run, the system shall pass with exit code `0`.

## Invariants & Edge Cases

- **Producers & consumers:** `sdw_run.cjs` records Step 8 `in_progress`/`completed`; `persistShipState` writes final ship state; `refreshRunDatasheetAfterPersist` renders the PR datasheet from persisted state; reviewers read the table.
- **Ordering keys:** State persistence that sets `updatedAt`/`completedAt` must complete before the final datasheet refresh; step rows stay 1-8 numeric order.
- **Legacy data:** Existing retry fixtures without a prior `startedAt` keep rendering `n/a` rather than fabricating a start; explicit `--body` stays verbatim and refresh remains fail-open (AC2, AC4).
- **Multi-attempt/failure-after-success sequences:** A retry after failed Step 8 preserves the original start or records a new completed start and replaces the old failed row with one completed row whose total reflects final state (AC1, AC3).

### Negative scenarios

- NS1 (AC1): `persistShipState` writing a completed Step 8 must not replace an existing non-null `startedAt` with null.
- NS2 (AC2): A completed Step 8 row must not render duration `n/a` and started `-` when persisted start and completion timestamps exist.
- NS3 (AC3): A later `sdw_run.cjs` Step 8 state update must not leave the PR body total duration shorter than the final persisted total.
- NS4 (AC4): Focused tests passing without checking persisted `startedAt` or final-state total consistency must fail the regression gate.
- NS5 (AC5): Doctor or authoring validation failing must block delivery.

### Validation commands

- `node --test tests/sdw_ship_pr_run_datasheet.test.cjs tests/sdw_ship_pr.test.cjs tests/sdw_ship_pr_delivery_summary.test.cjs tests/sdw_ship_pr_delivery_summary_integration.test.cjs`
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>`

## Memory Reconciliation

- Consulted: SDW memory query during watch-verify returned no conflicting records; evidence captured from merged `ff6dd814` PR #452 body, final run state, and focused datasheet suite.
- Fixed by this spec: n/a (newly filed watch-verify follow-up issue).
- Not fixed: n/a.
