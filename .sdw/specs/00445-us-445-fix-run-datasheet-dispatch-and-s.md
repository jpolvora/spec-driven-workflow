---
id: "445"
slug: 00445-us-445-fix-run-datasheet-dispatch-and-s
title: "Fix Run datasheet dispatch and step durations from persisted state timestamps"
source: github
sourceIssue: 445
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/445
type: feature
status: implemented
specDate: 2026-12-27
---
# Fix Run datasheet dispatch and step durations from persisted state timestamps

**Goal:** Persist start timestamps for Step 4 implementation dispatch and skipped step transitions, and make `buildRunDatasheetLines` derive missing step start and duration values from persisted run-state timing evidence (task `dispatchedAt`/`completedAt`, gate `durationMs`, preceding step completion, and state-file `createdAt`/`updatedAt`/mtime or artifact timestamps) so the Run datasheet table reports accurate workflow step durations instead of `n/a` and `-`.

**Why:** The PR #444 Run datasheet for run `run-1798350254310-00433-us-433-remove-stale-open` renders:
- Step 3 `dag_generation`: `skipped`, duration `n/a`, started `-`, completed `2026-12-27T05:44:31.934Z`, skip reason `turbo`.
- Step 4 `implementation`: `completed`, duration `n/a`, started `-`, completed `2026-12-27T05:47:05.773Z`.
- Step 5 `scoring`: `skipped`, duration `n/a`, started `-`, completed `2026-12-27T05:47:30.235Z`, skip reason `turbo`.
- Step 7 `code_review`: `skipped`, duration `n/a`, started `-`, completed `2026-12-27T05:47:30.627Z`, skip reason `turbo`.

A read-only Node probe loading `.sdw/state/run-1798350254310-00433-us-433-remove-stale-open.state.json` reproduced those rows. The same state file holds `steps[4].tasks["task-turbo"].dispatchedAt = 2026-12-27T05:44:31.959Z`, `.completedAt = 2026-12-27T05:47:02.326Z`, `steps[3].completedAt = 2026-12-27T05:44:31.934Z`, and Step 4 test gate `durationMs = 2291`, so the implementation span is about 2m33.8s. Root cause: `sdw_run.cjs` does not call `updateStepState(..., 4, 'in_progress')` before `dispatchNextTask`, and `updateStepState` in `state_manager.cjs` sets `startedAt` only for `in_progress`; turbo skip transitions for Steps 3, 5, and 7 call `updateStepState(..., 'skipped', ...)` directly. `buildRunDatasheetLines` in `sdw_ship_pr.cjs` requires both `step.startedAt` and `step.completedAt || step.timestamp` and ignores task, gate, and adjacent-step timing evidence. The state file has `createdAt: 2026-12-27T05:44:18.791Z`, `updatedAt: 2026-12-27T05:47:31.607Z`, file mtime `2026-12-27T05:47:31Z`, and per-step artifacts with creation and last-updated timestamps; these persisted timestamps are currently unused as fallback evidence for missing step starts.

**User-visible change:** Reviewers see real start timestamps and durations for the Step 4 implementation dispatch and for completed or skipped workflow steps in the Run datasheet, derived from persisted state timestamps; `n/a` remains only where no reliable timing evidence exists.

**Scope:** Step timing capture in `skills/sdw-run/scripts/sdw_run.cjs` and `skills/sdw-run/scripts/state_manager.cjs`; step row timing and fallback derivation in `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs` (`buildRunDatasheetLines`); focused regression tests in `tests/sdw_ship_pr_run_datasheet.test.cjs` and `tests/sdw_run_implementation.test.cjs`.

**Out of scope:** Step 8 completion status and total-duration persistence tracked by issue #436, `formatDatasheetDuration` minute/second rounding tracked by issue #437, datasheet allowlist/roles/config rendering, and gate or dispatch decision logic.

**Human-owned decisions:** None - record explicit start timestamps going forward and deterministically derive legacy missing starts from persisted state evidence in priority order; keep `n/a` when no timing evidence exists.

## Implementation Plan

### Prior Work Sweep

Inspected `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs` (`buildRunDatasheetLines`, step row rendering), `skills/sdw-run/scripts/sdw_run.cjs` (Step 4 dispatch and Steps 3/5/7 skip transitions), `skills/sdw-run/scripts/state_manager.cjs` (`updateStepState`), the delivered state file for PR #444, and `tests/sdw_ship_pr_run_datasheet.test.cjs`. Ran the focused datasheet suite (pass) and an isolated read-only Node probe against the `00433` state file; confirmed Step 4 renders `n/a` and `-` while task and gate timestamps exist. Queried memory through SDW memory: no conflicting spec or trap.

### Ordered Steps

1. Start Step 4 with `updateStepState(targetRoot, state.runId, 4, 'in_progress')` before the first implementation dispatch, and preserve a non-null start timestamp for skip transitions in Steps 3, 5, 7, and 8 by recording the skip decision start or an explicit start timestamp without changing skip semantics.
   - Done when: new and resumed runs persist non-null `startedAt` for Step 4 and every skipped step transition.

2. Update `buildRunDatasheetLines` in `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs` to derive a missing step start and duration from persisted evidence in priority order: Step 4 task `dispatchedAt`/`completedAt` and gate `durationMs`, the preceding step's `completedAt`, then state-file or artifact timestamps such as state-file `createdAt`/`updatedAt`/mtime; render `n/a` and `-` only when no timestamp evidence exists.
   - Done when: the `00433` state fixture renders a non-negative implementation duration and started timestamp, skipped steps render non-negative durations and started timestamps, and an untimestamped fixture still renders `n/a` and `-`.

3. Add focused regression tests in `tests/sdw_ship_pr_run_datasheet.test.cjs` for Step 4 task-dispatch timing with null `startedAt`, skipped-step timing with only `completedAt`, legacy state-file timestamp fallback, and untimestamped input; add state-transition coverage in `tests/sdw_run_implementation.test.cjs` for Step 4 start and skip timestamps.
   - Done when: the new tests fail before the fix and pass after it without changing unrelated suites.

4. Run the validation commands below.
   - Done when: every validation command exits `0`.

### Exact Files and Symbols

- `skills/sdw-run/scripts/sdw_run.cjs` (Step 4 dispatch boundary around `dispatchNextTask`; skip transitions for Steps 3, 5, 7, and 8)
- `skills/sdw-run/scripts/state_manager.cjs` (`updateStepState`)
- `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs` (`buildRunDatasheetLines`, `datasheetStep`, `datasheetStepSkipReason`)
- `tests/sdw_ship_pr_run_datasheet.test.cjs`
- `tests/sdw_run_implementation.test.cjs`

### Acceptance Criteria

- AC1: When Step 4 implementation begins, the system shall persist `steps[4].status` as `in_progress` with a non-null `startedAt` timestamp before dispatching the first implementation task.
- AC2: When Steps 3, 5, 7, or 8 are skipped through a skip transition, the system shall persist a non-null `startedAt` timestamp alongside `completedAt` so the Run datasheet renders a non-negative duration and a started time instead of `-` and `n/a`.
- AC3: When the Run datasheet renders a completed or skipped step whose `startedAt` is null, the system shall derive the missing start from persisted run-state evidence in priority order: Step 4 task `dispatchedAt`/`completedAt` and gate `durationMs`, the preceding step's `completedAt`, then state-file or artifact timestamps including state-file `createdAt`, `updatedAt`, and mtime.
- AC4: When no persisted timestamp evidence exists for a step, the system shall render `n/a` for duration and `-` for started without fabricating a timestamp.
- AC5: When `node --test tests/sdw_ship_pr_run_datasheet.test.cjs tests/sdw_run_implementation.test.cjs` is run, the system shall pass with regression coverage for Step 4 dispatch timing, skipped-step timing, legacy missing-start fallback, and untimestamped input.
- AC6: When `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>` and `node skills/sdw-rules/scripts/sdw_rules.cjs doctor` are run, the system shall pass with exit code `0`.

## Invariants & Edge Cases

- **Producers & consumers:** `sdw_run.cjs` and `state_manager.cjs` produce step and task timing fields in the run state; `buildRunDatasheetLines` consumes them to render the PR Run datasheet; reviewers read the table.
- **Ordering keys:** ISO-8601 timestamps and step numbers 1-8 remain in numeric order; fallback evidence is applied deterministically in the priority order named by AC3.
- **Legacy data:** State files created before this change with null `startedAt` derive durations when persisted timing evidence exists and keep `n/a` and `-` when no evidence exists (AC3, AC4).
- **Multi-attempt/failure-after-success sequences:** A resumed or retried Step 4 preserves its existing non-null `startedAt` and never overwrites an earlier start with a later timestamp (AC1).
- A resumed Step 4 keeps the earliest recorded start timestamp so a retry does not shorten the reported implementation duration (AC1).

### Negative scenarios

- NS1 (AC1): Step 4 must not enter dispatch with null `steps[4].startedAt`.
- NS2 (AC2): A turbo-skipped Step 3, 5, or 7 must not render started `-` and duration `n/a` after its skip transition records a start timestamp.
- NS3 (AC3): A completed Step 4 state with null `startedAt` but persisted task `dispatchedAt`/`completedAt` must not render duration `n/a`.
- NS4 (AC4): A state with no usable timing evidence must not render a fabricated duration or timestamp.
- NS5 (AC5): Focused datasheet or run state tests failing must block delivery.
- NS6 (AC6): Authoring validation or `sdw-rules doctor` failing must block delivery.

### Validation commands

- `node --test tests/sdw_ship_pr_run_datasheet.test.cjs tests/sdw_run_implementation.test.cjs`
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>`

## Memory Reconciliation

- Consulted: SDW memory query during watch-verify returned no conflicting records; evidence captured from the delivered `00433` state file and PR #444 Run datasheet at commit `03e02101`.
- Fixed by this spec: n/a (newly filed watch-verify follow-up issue).
- Not fixed: n/a.
