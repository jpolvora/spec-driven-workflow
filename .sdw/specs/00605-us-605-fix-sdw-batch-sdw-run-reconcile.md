---
id: "605"
slug: 00605-us-605-fix-sdw-batch-sdw-run-reconcile
title: "fix(sdw-batch,sdw-run): reconcile run-state terminal status with batch item status (00598 divergence)"
source: github
sourceIssue: 605
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/605
type: bugfix
status: implemented
specDate: 2027-01-02
---
# fix(sdw-batch,sdw-run): reconcile run-state terminal status with batch item status (00598 divergence)

Goal: Keep run-state terminal status consistent with batch item status when a PR merges after a prior Step 8 convergence failure, and ensure `sdw-retro` still surfaces recorded Step 8 convergence failures in its retry/unresolved signals.
Why: In `batch-1798858874868`, `00598` PR #601 merged and the batch marked the item `completed`, while the run state remained `status: failed` at step 8 with `retries: 0` and empty unresolved counts.
User-visible change: Reconciling a merged item in `sdw-batch` also updates its run state to `completed` (preserving the historical Step 8 failure note), and `sdw-retro` reports recorded Step 8 convergence failures.
Scope: `skills/sdw-batch/scripts/batch_queue.cjs`, `skills/sdw-retro/scripts/retro.cjs`, and nested `await t.test(...)` regression subtests in `tests/sdw_batch.test.cjs` and `tests/sdw_retro.test.cjs`.
Out of scope: Re-litigating merged PR #601 or changing pull-request polling semantics.
Human-owned decisions: Preserve the historical Step 8 convergence failure message while setting terminal `status: completed` once the PR is observed `MERGED`.

## Implementation Plan

### Prior Work Sweep

Inspected `skills/sdw-batch/scripts/batch_queue.cjs` (`reconcileAwaitingMergeItem` / batch resume) and `skills/sdw-retro/scripts/retro.cjs` (retry/unresolved signal extraction). When a batch item is marked `completed` after an external merge following a Step 8 failure, the run state JSON is not reconciled.

### Steps

1. In `skills/sdw-batch/scripts/batch_queue.cjs`, when reconciling an item whose PR is observed `MERGED` (or explicitly completed), also load its referenced `.sdw/state/<runId>.state.json` (when present) and transition `state.status` from `failed`/`awaiting_merge` to `completed` while recording `state.steps[8].reconciledFrom = state.status` and preserving any prior `steps[8].output.error`.
   Done when: A run state whose PR merged after a Step 8 failure reconciles to `status: completed` with the prior error preserved.
2. In `skills/sdw-retro/scripts/retro.cjs`, when summarizing a run whose `steps[8].output.error` records a convergence failure (e.g. `Pull request did not converge: N failing check(s), M active thread(s) remain`), surface that failure count in the retro retry/unresolved signals instead of reporting zero.
   Done when: Retro over a `00598`-shaped run state reports the recorded Step 8 convergence failure and active thread count.
3. Add nested `await t.test(...)` regression subtests in `tests/sdw_batch.test.cjs` and `tests/sdw_retro.test.cjs` covering the `00598` converge-after-failure shape while staying within the 1,938 top-level `test()` ceiling.
   Done when: All new nested subtests pass and `conformance_tests.cjs audit --check` exits `0`.

Exact files and symbols: `skills/sdw-batch/scripts/batch_queue.cjs`, `skills/sdw-retro/scripts/retro.cjs`, `tests/sdw_batch.test.cjs`, `tests/sdw_retro.test.cjs`.

## Acceptance Criteria

- AC1: When `sdw-batch` reconciles a queue item whose pull request is observed `MERGED` while the linked run state is `failed` or `awaiting_merge`, the system shall update the run state terminal `status` to `completed` while preserving the prior Step 8 error message.
- AC2: When `sdw-retro` analyzes a run whose Step 8 output records a convergence failure (`failing check(s)` / `active thread(s)`), the system shall include that recorded failure in its retro retry/unresolved signals instead of reporting zero.
- AC3: If a run state file referenced by a batch item is missing or unreadable, then the system shall complete batch reconciliation without throwing and record a diagnostic note.

## Invariants & Edge Cases

- Producers: `sdw-run` Step 8 writes `run-*.state.json`; `sdw-batch` writes `batch-*.json` (AC1, AC3).
- Consumers: `sdw-retro`, `sdw-monitor`, and `sdw-cleanup` read terminal run-state status and batch item status (AC1, AC2).
- Ordering keys: Reconciliation runs only after observed `MERGED` PR state (AC1).
- Legacy data: Existing run states without `reconciledFrom` remain readable; prior Step 8 error strings are never deleted (AC1, AC2).
- Multi-attempt and failure-after-success sequences: Re-running reconciliation on an already-completed run state is a no-op (AC1).

## Notes

- Imported from github as item #605.
- Zero runtime npm dependencies; Node.js 22.20+ CommonJS (`.cjs`).

## Out of Scope

| Feature | Reason |
|---------|--------|
| Modifying closed/merged PRs | Historical PR state is immutable |
| New daemon or background watcher | Reconciliation happens inside existing `sdw-batch` flow |

## Assumptions & Open Questions

| Assumption | Chosen default | Rationale | Confirmed |
|------------|----------------|-----------|-----------|
| Historical error retention | Preserve prior Step 8 error beside `reconciledFrom` | Keeps retrospective evidence accurate after reconciliation | y |

## Definition of Ready (DoR)

| Readiness Item | Requirement | Verification Method |
|----------------|-------------|---------------------|
| Specification schema | YAML frontmatter and EARS criteria valid | Run `validate_spec.cjs --mode=authoring` |
| Regression coverage | Nested subtests in `tests/sdw_batch.test.cjs` and `tests/sdw_retro.test.cjs` | Run `node --test` on touched files |

## Validation & Observation Notes

### Telemetry & Observable Signals

- Reconciled run state shows `status: completed` and preserves `steps[8].output.error`.
- Retro signal output reports non-zero Step 8 failure / active-thread counts on convergence failure fixtures.

### Negative & Failing Test Scenarios

- A missing or unreadable run-state file during batch reconciliation does not throw (AC3).
- A run state already marked `completed` with no Step 8 error reports zero convergence failures (AC2).

### Validation commands

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00605-us-605-fix-sdw-batch-sdw-run-reconcile.md`
- `node --test tests/sdw_batch.test.cjs tests/sdw_retro.test.cjs`
- `node skills/sdw-run/scripts/conformance_tests.cjs audit --check`

## Memory Reconciliation

- Consulted: `sdw-memory` query returned no blocking trap for batch/run-state reconciliation.
- Fixed by this spec: n/a because no tracked trap matches `00598` status divergence.
- Not fixed: n/a because no related trap was left unaddressed.
