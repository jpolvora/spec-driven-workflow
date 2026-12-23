# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00143-us-217-fix-sdw-batch-sdw-run-re-delegat
- **Run ID:** run-1797298244052-00143-us-217-fix-sdw-batch-sdw
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-15T01:30:44.905Z

## Harness Reload

- **Previous Slug:** 00137-us-207-fix-pr-check-wait-job-must-termi
- **Changed Files:**
  - `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs`
  - `skills/sdw-spec/scripts/providers/github.cjs`
- **At Head:** 470f2d51fa7edfcdbfe165990aa5f67f4d1b49ee

## Decision Gaps & Resolutions

| Dimension | Question | Resolution | Source |
|---|---|---|---|
| state_persistence | Where should session state be persisted across runs? | (Recommended) Persist to .sdw/state/{runId}.state.json | Recommended default |

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 3
- **Gaps Resolved:** 1

## Technical Blueprint

- **Architectural Approach:** A run's locked mode (`state.mode`, set at creation per spec 00142) is the single authority for its turbo skips on every re-entry path — batch re-delegation, `sdw-run resume`, and `sdw-run run --run-id <existing>`. Step-status checks may short-circuit work already done, but they must never downgrade a turbo-locked run to the full path, because downstream gates (`score submit`, review submit) key on the same lock and would refuse the very artifacts the full path produces.
- **Test Plan:** Failed turbo run re-delegated via `sdw-batch resume`: expect `sdw-run resume` invocation, no DAG regeneration artifact, no judge dispatch, Step 8 re-driven.
- **Target Files:**
  - `skills/sdw-run/scripts/sdw_run.cjs`
  - `skills/sdw-batch/references/batch_protocol.md`
  - `skills/sdw-run/SKILL.md`
  - `skills/sdw-run/references/orchestrator_protocol.md`

## Refined Spec Snapshot

```markdown
---
id: "217"
slug: 00143-us-217-fix-sdw-batch-sdw-run-re-delegat
title: "fix(sdw-batch, sdw-run): re-delegating a failed turbo run re-enters full DAG/judge path while mode stays locked turbo"
source: github
sourceIssue: 217
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/217
type: bugfix
status: draft
specDate: 2026-12-15
---

# Specification — fix(sdw-batch, sdw-run): re-delegating a failed turbo run re-enters full DAG/judge path while mode stays locked turbo

## Description

## Summary

Re-delegating a **failed turbo run** (the `sdw-batch` resume path for a failed item) re-enters the full DAG + judge path while the run state stays mode-locked to `turbo`, producing an uncompletable pause: Step 5 dispatches a judge, but `score submit` refuses the verdict because the run is turbo. The queue stalls on a step that can never be submitted through the documented command.

Found live during batch `batch-1797292672465`: spec 00138 (turbo) delivered cleanly; spec 00137 (turbo) failed at Step 8 shipping (separate legacy-`gh` fallback defect, fixed in its delivery by commit `847ffde`); `sdw-batch resume` then re-delegated the failed 00137 run and hit this gap.

## Evidence

`sdw-batch resume` output for the failed 00137 item:

- Printed the turbo decision (`config-auto`, ACs 5, target files 5) and delegated with `--turbo --turbo-auto`.
- `[sdw-run] ... active at step 1/8` (re-entry from Step 1, not Step 8).
- `[Step 3: DAG Generation] Complexity: standard. Generated 4 task(s).` — full DAG regenerated for a turbo run whose single synthetic task had already completed.
- `[Step 5: Conformance Scoring] Dispatched fresh-context judge subagent` and paused `awaiting_judgment` (exit 5).
- Judge returned 10/10, but submission was refused: `[sdw-run score submit] Refused: run "...00137..." is a turbo run; Step 5 (judge scoring) was skipped by explicit choice, so no verdict applies.`
- Run state afterwards: `mode: turbo`, Step 3 `completed` (regenerated), Step 4 `completed` (stale turbo task), Step 5 `awaiting_judgment`, Step 6 `completed` (stale), Step 8 `failed`, queue showing regenerated tasks remaining.

## Root cause pointers

- `skills/sdw-batch/scripts/batch_queue.cjs:1316` — `resumable` is only `paused | in_progress`; a `failed` prior run is re-delegated with `resume: false`, so `invokeOrchestrator` (lines 577-583) issues `sdw-run run <spec> --run-id <recordedId> --turbo --turbo-auto` instead of `sdw-run resume --run-id <recordedId>`.
- `skills/sdw-run/scripts/sdw_run.cjs` Step 3 slot (search `Turbo short path (spec 00142): the Step 3 slot`) — the turbo slot runs only when `state.steps[3].status` is neither `completed` nor `skipped`. A completed turbo run carries Step 3 `skipped`, so the slot is bypassed and the full DAG generator runs.
- Same file, Step 5 turbo skip (search `Turbo: judge scoring skipped`) — the skip requires Step 5 not already `completed`/`skipped`, so the judge dispatch path runs instead.
- Same file, `score submit` handler — refuses on `state.mode === 'turbo'`, closing the loop: dispatched but unsubmittable.

Net: turbo step-skips are keyed on transient step status rather than the locked `state.mode`, so any re-entry (`run` with an existing turbo runId, or a resume path that drops the mode lock) corrupts step state.

## Impact

- A batch queue halts (`awaiting_judgment` pause) on an item whose only completion path is a command that refuses to run.
- Step artifacts/state are overwritten mid-flight (regenerated DAG, stale Step 6 `completed`), weakening crash-safe resume guarantees for turbo runs (spec 00142).
- Workaround exists but is undocumented: direct `sdw-run resume --run-id <id> --turbo --turbo-auto` re-drives Step 8 under the turbo lock.

## Proposed fix

1. `sdw-batch`: treat a `failed` prior run as resumable — delegate `sdw-run resume --run-id <recordedId>` (with the recorded turbo flags) instead of a fresh `run` with the same runId. Keep the never-mask-failure semantics (failed items are never skipped as already-implemented).
2. `sdw-run` (defence in depth): key the Step 3 slot, Step 5 skip, and Step 7 skip on the locked `state.mode === 'turbo'` (inherited on resume/re-entry), not on step status alone, so `run --run-id <existing turbo run>` cannot silently downgrade to full while `score submit` still refuses.
3. Regression tests:
   - Failed turbo run resumed via `sdw-batch resume` re-drives Step 8 with Steps 3/5/7 recorded skipped-turbo; no DAG regeneration, no judge dispatch.
   - `sdw-run run` with an existing turbo runId does not regenerate the DAG or dispatch the judge.
   - `score submit` refusal and judge dispatch can never co-fire for the same run state.

## Related

- Spec 00142 (turbo short path, batch `turboBatch` selection) — this is a resume/re-entry edge of that contract.
- Spec 00137 (PR-check wait termination) — its Step 8 failure on legacy `gh` is what first produced a failed turbo run in this batch; fixed separately in delivery commit `847ffde`.
- `skills/sdw-batch/references/batch_protocol.md` section 4 (resume rules) and `skills/sdw-run/SKILL.md` Turbo Short Path should be updated with whichever behaviour lands.


### Design Intent

A run's locked mode (`state.mode`, set at creation per spec 00142) is the single authority for its turbo skips on every re-entry path — batch re-delegation, `sdw-run resume`, and `sdw-run run --run-id <existing>`. Step-status checks may short-circuit work already done, but they must never downgrade a turbo-locked run to the full path, because downstream gates (`score submit`, review submit) key on the same lock and would refuse the very artifacts the full path produces.

### Prior Work Sweep

Spec 00142 (`00142-feat-sdw-run-turbo-short-path-skips-dag-`, completed) introduced the turbo lock, batch `turboBatch` selection, and the Step 3 guardrail with batch auto-fallback. `skills/sdw-batch/references/batch_protocol.md` section 4 (resume rules: failed runs delegate again with the recorded runId, never masked as already-implemented) and `skills/sdw-run/references/orchestrator_protocol.md` own the delegation and step contracts. Live evidence is batch `batch-1797292672465` item 00137 (run `run-1797293650589-00137-us-207-fix-pr-check-wait`): a turbo run failed at Step 8, `sdw-batch resume` re-delegated it as a fresh `run`, the Step 3 slot and Step 5 skip were bypassed because their step statuses were already `skipped`, a full DAG and judge were dispatched, and `score submit` then refused the 10/10 verdict on the turbo lock. The documented workaround used to deliver 00137 was a direct `sdw-run resume --run-id <id> --turbo --turbo-auto`. Constitution current state: `area-sdw-run.md` / `area-sdw-batch.md` run-state and queue contracts.

## Acceptance Criteria

- AC1: When `sdw-batch resume` re-delegates a queue item whose recorded turbo run state is `failed` at Step 8, the system shall invoke `sdw-run resume --run-id <recordedId>` with the recorded turbo flags instead of a fresh `run` with the same runId, and the run shall resume at Step 8 under the turbo lock.
- AC2: When `sdw-run` re-enters an existing run state with `mode: turbo` (via `resume`, or `run --run-id <existingId>`), the system shall keep Steps 3, 5, and 7 skipped with reason `turbo` keyed on the locked mode, and shall not regenerate the DAG or dispatch tasks or a judge for already-resolved steps.
- AC3: While a run state has `mode: turbo`, the system shall never dispatch a judge envelope at Step 5, and the system shall keep `score submit` refusal consistent for that run so dispatch and refusal never co-fire.
- AC4: When a full-mode run is `failed`, the system shall preserve the existing re-delegation behaviour (delegated again with the recorded runId, never skipped as `already_implemented`), and shall keep the 00142 turbo guardrails for new runs unchanged.
- AC5: When the regression tests run, the system shall cover a failed turbo run resumed through the batch path re-driving Step 8 with Steps 3/5/7 skipped-turbo, and shall cover `sdw-run run --run-id <existing turbo run>` not regenerating the DAG or dispatching the judge.

## Invariants & Edge Cases

- Producers: `sdw-run` creates the run state and locks `state.mode` at creation (turbo only via explicit `--turbo`, batch `--turbo-auto`/`--turbo-forced`, or batch `turboBatch` selection); `sdw-batch` records `modeDecision` in the manifest item and forwards the matching flags on every delegation (`invokeOrchestrator`); `sdw-run` step execution writes per-step status/output consumed by `score submit`/`review submit` refusals.
- Consumers: `sdw-batch` resume/reconciliation reads the recorded run state (`paused|in_progress|completed|failed`) to choose reconcile vs re-delegate; the host agent drives paused dispatch/judge steps; `sdw-ship-pr` reads the recorded Step 5/7 skips as turbo-satisfied at Step 8.
- Ordering keys: delegation choice keys on recorded run-state status first (completed reconciles without re-execution; paused/in_progress resume; failed re-delegates), then on the locked `state.mode`; step statuses are progress records within a mode, never mode selectors. Ties/stale values: a stale step status from a prior mode decision must not override the lock.
- Legacy data: run states written before this change (including the corrupted 00137 state shape: regenerated Step 3 `completed`, stale Step 6 `completed`, Step 5 `awaiting_judgment` under `mode: turbo`) remain readable; resumes of such states follow the lock (turbo skips win) instead of re-deriving a mode from step statuses.
- Multi-attempt and failure-after-success sequences: repeated batch resumes of a failed turbo item are idempotent (always `sdw-run resume` under the lock, never a fresh `run`); a turbo run that completed Step 8 successfully is a no-op on re-entry; failure after a successful checkpoint keeps checkpoint commits/tags intact because re-entry does not regenerate tasks.

## Notes

- Imported from github as item #217; refined 2026-12-15 (EARS criteria, filled invariants, final Memory Reconciliation section) before queueing ahead of the remaining batch items at maintainer order.
- Workaround until this spec lands: direct `sdw-run resume --run-id <id> --turbo --turbo-auto` re-drives Step 8 under the turbo lock (used to deliver 00137, PR #216).
- All helper scripts and tooling anchors must use Node.js CommonJS (.cjs) using standard library modules only.
- Adhere strictly to the 3-Tier skill authoring standard and EARS acceptance criteria conventions.

## Out of Scope

| Feature | Reason |
|---------|--------|
| Changing turbo eligibility, guardrail sizes, or `turboBatch` selection | Spec 00142 settled selection; this spec fixes re-entry/resume of already-locked runs only |
| Legacy-`gh` check-rollup fallback defects | Owned and fixed by spec 00137 delivery (commits `847ffde` and successors) |
| Unrelated architecture refactoring | Scope is strictly bounded to the requirements of 00143-us-217-fix-sdw-batch-sdw-run-re-delegat |

## Assumptions & Open Questions
| state_persistence | Persist to .sdw/state/{runId}.state.json | Grilling decision confirmed | y |


| Assumption | Chosen default | Rationale | Confirmed |
|------------|----------------|-----------|-----------|
| Workspace directory standards | Follow canonical .sdw workspace guidelines | Consistent developer ergonomics across projects | y |
| Fix shape | Both layers: batch delegates failed runs via `resume`, and `sdw-run` keys turbo skips on the locked `state.mode` | Either layer alone leaves a re-entry path able to downgrade a locked run | y |
| Failed-run semantics | Keep never-mask-failure: failed items re-delegate with the recorded runId, never `already_implemented` | Batch protocol section 4 contract; only the delegation verb changes | y |

## Definition of Ready (DoR)

| Readiness Item | Requirement | Verification Method |
|----------------|-------------|---------------------|
| Specification schema | YAML frontmatter and EARS acceptance criteria valid | Run validate_spec.cjs in authoring mode |
| Directory layout | Target workspace directories exist and are writable | File system check |
| Turbo-lock regression | Failed turbo run resumes at Step 8 with no DAG/judge dispatch | Scripted batch/run fixtures beside existing `sdw_batch*` / turbo suites |

## Validation & Observation Notes

### Telemetry & Observable Signals

- Batch delegation line names the recorded turbo decision basis on every re-delegation, including failed-item resumes.
- Run logs show `Resuming from step 8/8` (not step 1/8) for a Step-8-failed turbo run, with Steps 3/5/7 recorded skipped-turbo and no judge envelope printed.

### Negative & Failing Test Scenarios

- Failed turbo run re-delegated via `sdw-batch resume`: expect `sdw-run resume` invocation, no DAG regeneration artifact, no judge dispatch, Step 8 re-driven.
- `sdw-run run --run-id <existing completed/failed turbo run>`: expect no regenerated tasks and no judge dispatch; mode lock wins over step statuses.
- Full-mode failed run at the same sites: expect unchanged resume behaviour (no steps newly skipped).

## Memory Reconciliation

- Consulted: live run evidence from batch `batch-1797292672465` (00137 turbo run state after the faulty re-delegation: `mode: turbo` with regenerated Step 3, Step 5 `awaiting_judgment`, stale Step 6) and the `score submit` refusal transcript, recorded in issue #217; trap `gh-statuscheckrollup-status-field-fallback-unknown` (created 2026-12-15 during 00137 delivery) consulted for the adjacent legacy-fallback defect class and not confused with this resume-mode defect.
- Fixed by this spec: n/a because no consulted trap records this resume-mode defect; the defect is proven by the live 00137 run state and is retired by AC1-AC3 behaviour plus AC5 tests at delivery.
- Not fixed: `gh-statuscheckrollup-status-field-fallback-unknown` describes the separate legacy-`gh` fallback mapping defect fixed by spec 00137 delivery commits (`847ffde` successors); it is retired by 00137 evidence, not by this spec.
```
