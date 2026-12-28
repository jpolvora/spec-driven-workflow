---
id: "511"
slug: 00511-us-511-fix-sdw-run-stamp-startedat-and
title: "fix(sdw-run): Stamp startedAt and completedAt on Step 7 code_review state"
source: github
sourceIssue: 511
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/511
priority: mid
type: feature
status: implemented
specDate: 2026-12-28
---
# fix(sdw-run): Stamp startedAt and completedAt on Step 7 code_review state

**Priority:** mid

**Goal:** Ensure `sdw-run` stamps `startedAt` and `completedAt` UTC ISO timestamps on `state.steps[7]` (`code_review`) when Step 7 starts and transitions to `completed`, so status tables and `sdw-retro` reports never render `-` / `-` for Step 7 timings.

**Why:** Retro evidence from `run-1798421686803-00504-us-504-feat-sdw-run-sdw-` (`.retro.md` line 36) shows `| 7 | code_review | completed | - | - |` even though Step 7 executed 7 review/fix rounds across over an hour (`01:52:43Z` → `03:03:34Z`). Missing Step 7 timestamps degrade both the `Run Progress & Model Table` and post-delivery retrospective timing metrics.

**User-visible change:** `state.steps[7].startedAt` is set when Step 7 first enters review, preserved across subsequent fix/re-review rounds, and `state.steps[7].completedAt` is stamped when Step 7 reaches `completed` (or `skipped` in turbo mode).

**Scope:**
- `skills/sdw-run/scripts/sdw_run.cjs` (Step 7 review state transition paths where `steps[7].status` changes to `awaiting_review`, `in_progress`, `completed`, or `skipped`).
- Durable regression test in `tests/sdw_step7_review_round_integrity.test.cjs` asserting `startedAt` is preserved across rounds and `completedAt` is stamped on completion.

**Out of scope:**
- Changing timestamps for Steps 1–6 or Step 8.
- Modifying `sdw-retro` report formatting or status table columns.

**Human-owned decisions:**
- Preserve the first Step 7 `startedAt` timestamp across review/fix retries instead of overwriting it on each round.

## Implementation Plan

### Prior Work Sweep
- Step 4 already stamps `startedAt` at dispatch (`skills/sdw-run/scripts/sdw_run.cjs` line 6481, `00445 AC1`) and terminal steps stamp `completedAt` via `stateManager.updateStepState` or inline assignments (lines 3873, 5152, 7603).
- Step 7 subagent handlers (`skills/sdw-run/scripts/sdw_run.cjs` lines 4555–4640, 8544–8564, 8671–8673, 9050–9052) assign `state.steps[7].status` directly without stamping `startedAt` or `completedAt`.
- Durable Step 7 regression tests live in `tests/sdw_step7_review_round_integrity.test.cjs` (no new top-level test file needed).

### Files & Symbols
- `skills/sdw-run/scripts/sdw_run.cjs` (Step 7 handlers: `cmdReviewSubmit` around lines 8544–8564, `awaiting_review_fix` around line 8671, `awaiting_review` dispatch/re-entry around lines 4555–4640 and line 9050).
- `tests/sdw_step7_review_round_integrity.test.cjs` (add Step 7 timestamp assertions).

### Steps
1. **Locate all Step 7 status transitions in `skills/sdw-run/scripts/sdw_run.cjs`.**
   Identify every place `steps[7]` is initialized or mutated to `awaiting_review`, `awaiting_review_fix`, `in_progress`, or `completed`.
   - Done when: all Step 7 transition sites are covered by one helper or consistent timestamp guard.

2. **Stamp `startedAt` once and `completedAt` at terminal transition.**
   Set `steps[7].startedAt = steps[7].startedAt || nowIso` on Step 7 entry/active transitions; set `steps[7].completedAt = nowIso` (and backfill `startedAt` if still missing for legacy state) when transitioning to `completed`.
   - Done when: multi-round Step 7 runs keep the initial `startedAt` and record a valid `completedAt >= startedAt`.

3. **Add regression test in `tests/sdw_step7_review_round_integrity.test.cjs`.**
   Verify `startedAt` is populated on round 1, preserved on round 2, and `completedAt` is populated on passing submission with valid ISO UTC timestamps.
   - Done when: `node --test tests/sdw_step7_review_round_integrity.test.cjs` passes.

### Acceptance Criteria (EARS)
- AC1: When Step 7 begins review on round 1, the system shall stamp `state.steps[7].startedAt` with a UTC ISO-8601 timestamp.
- AC2: When Step 7 advances through subsequent fix and re-review rounds, the system shall preserve the original `state.steps[7].startedAt` value.
- AC3: When Step 7 transitions to `completed`, the system shall stamp `state.steps[7].completedAt` with a UTC ISO-8601 timestamp greater than or equal to `startedAt`, backfilling `startedAt` if absent on a legacy state file.

## Invariants & Edge Cases
- INV1: Legacy data — legacy run state files without `steps[7].startedAt` remain resumable and complete without crashing, backfilling `startedAt` on terminal completion (AC3).
- INV2: Producers and consumers — Step 7 state writers in `skills/sdw-run/scripts/sdw_run.cjs` are the sole producers of `steps[7].startedAt`/`completedAt`; `sdw-run status` table and `sdw-retro` read those UTC ISO strings without mutating them (AC1, AC2, AC3).
- INV3: Ordering keys — `state.steps[7].completedAt` is never earlier than `state.steps[7].startedAt` (AC2, AC3).
- INV4: Multi-attempt/failure-after-success sequences — non-terminal Step 7 statuses (`awaiting_review`, `awaiting_review_fix`) never set `completedAt`, and re-entering review after a failed or retried round preserves the initial `startedAt` (AC1, AC2).

### Negative scenarios
- NS1: Re-entering Step 7 for round 2 must not overwrite `steps[7].startedAt` (AC2).
- NS2: A failing or pending review submission must leave `steps[7].completedAt` unset (`null` or absent) (AC1, AC3).

### Validation commands
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00511-us-511-fix-sdw-run-stamp-startedat-and.md`
- `node --test tests/sdw_step7_review_round_integrity.test.cjs`

## Memory Reconciliation
- Consulted: `sdw-memory` query surfaced `constitution/area-sdw-run.md` and prior Step 7 round prompt history (`00162`, `00176`).
- Fixed by this spec: Closes the missing `startedAt`/`completedAt` stamps on `state.steps[7]` observed in `00504` retrospective timing metrics.
- Not fixed: n/a because Steps 1–6 and Step 8 timestamps are out of scope.
