---
id: "436"
slug: 00436-us-436-keep-run-datasheet-step-8-status
title: "Keep Run datasheet Step 8 status and total duration accurate across retries and PR reuse"
source: github
sourceIssue: 436
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/436
type: feature
status: implemented
specDate: 2026-12-27
---
# Keep Run datasheet Step 8 status and total duration accurate across retries and PR reuse

**Goal:** Make the generated `## Run datasheet` report the completed/final Step 8 state and a consistent total duration on retried, reused, and directly shipped runs, including after `persistShipState` writes the final delivery state.

**Why:** Post-merge `sdw-watch-verify` probing of PR #435 (spec `00427`, merge `c32a7367`) confirmed the delivered PR body itself reports `Step 8 pr_preparation: failed` with no completion timestamp and `Total duration: 13m 8s`, while the final run state records `steps.8.status: completed` at `2026-12-27T04:21:52.684Z`, `status: completed`, and `shipStatus: delivered`. Two code causes combine: (1) `buildPrBody` renders the datasheet before `persistShipState` writes the final Step 8 completion, so a reused PR carries the prior failed attempt's Step 8 row; (2) `persistShipState` never updates `stateData.updatedAt` (it stayed `2026-12-27T03:46:58.271Z`), and `buildRunDatasheetLines` computes `totalMs` solely from `createdAt` to `updatedAt` without considering later step timestamps. In an isolated probe, a state with `createdAt=00:00:00`, `updatedAt=00:01:00`, and Step 8 `startedAt=00:00:50`, `completedAt=00:10:00` renders `Total duration: 1m 0s` next to `Step 8 duration: 9m 10s`, and a stale prior failed Step 8 renders unchanged into a retried body.

**User-visible change:** Reviewers opening a delivered or amended PR see Step 8 as completed with its real duration/end timestamp and a total duration that is never shorter than the reported step durations; total run time reflects final persisted delivery timing.

**Scope:** `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs` datasheet total-duration computation, final state persistence/`updatedAt`, and PR body refresh after completion/reuse; focused regression tests; any clarifying datasheet duration wording in `skills/sdw-ship-pr/references/ship_protocol.md`.

**Out of scope:** Changing gate decisions, merge behavior, review convergence logic, unrelated PR body sections, or historical specifications.

**Human-owned decisions:** None — use the latest of `updatedAt` and recorded step completion timestamps for total duration, and ensure the delivered PR body reflects final persisted Step 8 state without duplicating the datasheet.

## Implementation Plan

### Prior Work Sweep

Inspected `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs` at merge `c32a7367` (`buildRunDatasheetLines`, `buildPrBody`, `persistShipState`, PR reuse/update path around `stripRunDatasheetSections`), PR #435 body and final run state `run-1798342426310-00427-us-427-add-a-technical-r`, and `tests/sdw_ship_pr_run_datasheet.test.cjs`. Ran the focused datasheet suite (pass), spec authoring validation (9 ACs pass), and isolated Node probes. Confirmed the delivered PR body shows Step 8 failed and total duration 13m 8s while final state has Step 8 completed at 04:21:52.684Z and stale `updatedAt` 03:46:58.271Z. Confirmed a synthetic 119999ms-style boundary and a stale-updatedAt fixture reproduce the inconsistent total/step duration output. Queried memory through SDW memory: no conflicting spec or trap.

### Ordered Steps

1. Update `buildRunDatasheetLines` in `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs` so `totalMs` uses the latest available end timestamp across `runState.updatedAt`, step `completedAt`/`timestamp`, and step start timestamps, falling back to `n/a` without fabricating values when no usable timestamps exist; update `persistShipState` to refresh `stateData.updatedAt` when recording final Step 8 completion.
   - Done when: total duration is never shorter than a reported step duration and reflects final persisted completion.

2. Ensure the delivered or reused PR body carries final Step 8 state instead of a superseded prior failure. Refresh the PR body after final state persistence when a PR exists, or pass the current completion state into body generation, using the existing `stripRunDatasheetSections` idempotency path so the section is replaced rather than duplicated.
   - Done when: a retry after an earlier failed Step 8 produces a body with completed Step 8 and exactly one `## Run datasheet`; do not break fail-open behavior.

3. Add focused regression tests in `tests/sdw_ship_pr_run_datasheet.test.cjs` covering stale `updatedAt` earlier than a completed step, a prior failed Step 8 followed by success, final body refresh/reuse with one datasheet, and missing timestamps rendering `n/a`. Do not change unrelated PR body contracts.
   - Done when: the focused tests fail before the fix and pass after it.

### Exact Files and Symbols

- `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs` (`buildRunDatasheetLines`, `formatDatasheetDuration`, `persistShipState`, PR update/reuse path)
- `tests/sdw_ship_pr_run_datasheet.test.cjs`
- `skills/sdw-ship-pr/references/ship_protocol.md` (§3.3 duration wording if clarified)

### Acceptance Criteria

- AC1: When the Run datasheet renders total duration, the system shall use the maximum of `runState.updatedAt` and recorded step end timestamps so total duration is at least as long as the longest reported step span, and shall render `n/a` when no usable timestamps exist.
- AC2: When `persistShipState` records completed delivery, the system shall update `stateData.updatedAt` to the persisted completion time so downstream readers do not observe a stale run update timestamp.
- AC3: When a shipping retry reuses or updates a PR after an earlier failed Step 8 attempt, the system shall render the final completed Step 8 status/timing in the PR body rather than the superseded failed attempt, without duplicating the `## Run datasheet` section.
- AC4: When `node --test tests/sdw_ship_pr_run_datasheet.test.cjs tests/sdw_ship_pr.test.cjs tests/sdw_ship_pr_delivery_summary.test.cjs tests/sdw_ship_pr_delivery_summary_integration.test.cjs` is run, the system shall pass with regression coverage for stale timestamps and retry-after-failure bodies.
- AC5: When `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>` and `node skills/sdw-rules/scripts/sdw_rules.cjs doctor` are run, the system shall pass with exit code `0`.

## Invariants & Edge Cases

- **Producers & consumers:** `buildRunDatasheetLines` produces the datasheet from run state and config; `persistShipState` owns final state writes; PR creation/reuse and reviewers consume the rendered body.
- **Ordering keys:** step rows stay 1-8 numeric order; total duration must be computed after collecting all step timestamps; final body refresh must occur after final state persistence.
- **Legacy data:** explicit `--body` stays verbatim, standalone ships without a run id still omit the datasheet, and missing timestamps still render `n/a` without inventing durations.
- **Multi-attempt/failure-after-success sequences:** a failed prior Step 8 followed by a successful retry must converge to one datasheet with completed Step 8; repeated body updates remain idempotent.

### Negative scenarios

- NS1 (AC1): A fixture with `updatedAt` earlier than Step 8 `completedAt` must not render a total duration shorter than the Step 8 duration.
- NS2 (AC2): Persisting a completed ship must not leave `updatedAt` from an earlier failed attempt.
- NS3 (AC3): A reused PR body carrying an old failed Step 8 must not retain `pr_preparation` as `failed` after successful delivery, and must not contain two datasheets.
- NS4 (AC4): Missing step timestamps must keep rendering `n/a` without fabricating elapsed time.
- NS5 (AC5): Focused tests or doctor failing must block delivery.

### Validation commands

- `node --test tests/sdw_ship_pr_run_datasheet.test.cjs tests/sdw_ship_pr.test.cjs tests/sdw_ship_pr_delivery_summary.test.cjs tests/sdw_ship_pr_delivery_summary_integration.test.cjs`
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>`

## Memory Reconciliation

- Consulted: SDW memory query during watch-verify returned no conflicting records; evidence captured from PR #435 body, final run state, and isolated `/tmp` probes at merge `c32a7367`.
- Fixed by this spec: n/a (newly filed watch-verify follow-up issue).
- Not fixed: n/a.
