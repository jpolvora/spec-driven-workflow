---
id: "282"
slug: 00182-us-282-fix-sdw-run-ordered-step-tasks-w
title: "fix(sdw-run): ordered-step tasks with no ACs can finish evidence validation"
source: github
sourceIssue: 282
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/282
type: feature
status: implemented
specDate: 2026-12-17
---
# fix(sdw-run): ordered-step tasks with no ACs can finish evidence validation

### Goal

DAG ordered-step task units (created for deliverables no acceptance criterion covers) shall be able to finish with valid evidence, so runs containing uncovered ordered steps complete Step 4 without host state surgery.

### Why

Spec 00177 exposed a deadlock: the planner assigns `coveredAcs: []` to ordered-step units (`skills/sdw-run/scripts/dag_planner.cjs`, ordered unit creation ~line 905: `coveredAcs: []`), but evidence validation requires a non-empty `acIds` array whose entries all lie within the task's assigned criteria (`skills/sdw-run/scripts/evidence_validator.cjs` lines 166-176). With an empty assigned set, every possible evidence submission fails: empty `acIds` is rejected as empty, and any named AC is rejected as outside the assigned fence. All six ordered tasks in run `run-1797471815272` (00177) required host-side `coveredAcs` expansion in run state (AC8/AC9, AC2/AC3, AC1/AC2/AC3, AC4/AC5, AC6/AC7, AC9) before `task finish` accepted evidence.

### User-visible change

- Runs whose specifications contain ordered-step deliverables beyond AC coverage complete Step 4 dispatch/finish without manual state edits.
- Evidence for ordered tasks records the ordered step they satisfied instead of forcing a false AC claim.

### Scope

Evidence validation and task-finish assigned-criteria derivation for ordered-step units with no ACs, plus coverage accounting.

### Out of scope

Changing planner ordered-unit assignment policy (which deliverables become units) or AC coverage semantics for AC-assigned tasks.

### Human-owned decisions

No open human-owned decision; refinement may choose validator-side or planner-side recording of the ordered step.

## Implementation Plan

### Prior Work Sweep

Reviewed ordered-unit creation in `skills/sdw-run/scripts/dag_planner.cjs` (`orderedStepNumber`, `coveredAcs: []`), assigned-criteria derivation and evidence validation call in `skills/sdw-run/scripts/sdw_run.cjs` (`cmdTaskFinish`, `assignedAcIds`), and `skills/sdw-run/scripts/evidence_validator.cjs` `validateEvidence` AC fence (lines 149-178). Spec 00176 designed ordered units to own deliverables no AC covers; no tracker item covers the validation deadlock (searched `coveredAcs` evidence).

### Evidence (verified in this repository, 2026-12-17)

- Planner: ordered units are created with `coveredAcs: []` by design (deliverable not covered by any AC).
- Validator: `acIds` must be non-empty and every entry must be in the assigned set; assigned set derives from the task's `coveredAcs`.
- Spec 00177 run: tasks 4-9 (Ordered Steps 1-6) each required host expansion of `coveredAcs` in `state.dagTasks`, Step 3 output, and the Step 4 record before finish accepted evidence (including no-change ordered tasks).

### Ordered steps

1. **Let ordered-step evidence validate without AC claims.** In evidence validation / `cmdTaskFinish`, treat a task with `orderedStepNumber` set (or empty assigned ACs by design) as fence-valid with empty `acIds`, recording the ordered step number in evidence instead of requiring an AC id. Keep the non-empty `acIds` rule for AC-assigned tasks.
   Done when: an ordered-unit fixture with `acIds: []` finishes successfully and an AC-assigned task with empty `acIds` still fails closed.

2. **Keep coverage accounting truthful.** Step 3 `orderedStepCoverage` and Step 4 completion aggregation shall count ordered tasks by their ordered step, never by invented AC coverage.
   Done when: existing ordered-step suites (`tests/sdw_dag_ordered_steps.test.cjs`) plus a new finish-path regression test pass.

### Exact files and symbols

`skills/sdw-run/scripts/dag_planner.cjs` (ordered unit creation `coveredAcs`), `skills/sdw-run/scripts/evidence_validator.cjs` (`validateEvidence` AC fence), `skills/sdw-run/scripts/sdw_run.cjs` (`cmdTaskFinish` assigned criteria derivation), `tests/sdw_dag_ordered_steps.test.cjs`, `tests/sdw_00177_judge_review_slim.test.cjs` (neighboring evidence pins).

### Acceptance Criteria

- AC1: When an ordered-step task unit with no assigned acceptance criteria finishes, the system shall accept evidence with empty `acIds` and record its ordered step number.
- AC2: When an AC-assigned task unit finishes with empty `acIds`, the system shall reject the evidence (fail closed, unchanged).
- AC3: The system shall keep ordered-step coverage recording each ordered step mapped to its covering task or its `unmapped-ordered-step` notice (spec 00176 AC3).

## Invariants & Edge Cases

- Producers: planner creates ordered units with `coveredAcs: []` and `orderedStepNumber`; workers produce evidence; `cmdTaskFinish` validates.
- Consumers: Step 4 completion aggregation, Step 5 judge coverage record, retro fencing signals.
- Ordering keys: `orderedStepNumber` is the ordering key that maps each ordered unit to its ordered step and to its coverage record; Step 3 `orderedStepCoverage` and Step 4 completion aggregation key ordered tasks by that number, never by invented AC ids.
- Legacy data: run states written before this change may carry host-expanded `coveredAcs` on ordered tasks; validation accepts either shape.
- Multi-attempt and failure-after-success sequences: repeated `task finish` attempts on an ordered task after a legacy host-expanded `coveredAcs` state stay accepted, whether or not the retry carries the same ordered step number; a finish that fails for an AC-assigned task with empty `acIds` never becomes accepted on retry while it still claims AC coverage, but the same task re-submitted with `orderedStepNumber` recorded is judged as an ordered task; an ordered step is counted once in coverage even after several finish attempts, and a task that succeeds first with AC evidence and later re-attempts with empty `acIds` keeps its earlier recorded coverage.

### Negative scenarios

- Ordered task evidence claiming an AC outside its (empty) assignment: expect rejection or explicit ordered-step recording, never silent AC coverage inflation.
- AC-assigned task with empty evidence ACs after a no-change claim: expect the existing fail-closed validation.

### Validation

- `node --test tests/sdw_dag_ordered_steps.test.cjs tests/sdw_00177_judge_review_slim.test.cjs` passes under Node 22.
- `npm test` passes with 0 failures.
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/<issue-slug>.md` exits 0 and prints `PASS` for the imported specification.

## Memory Reconciliation

- Consulted: `sdw_memory.cjs query "00182 ordered-step evidence coveredAcs deadlock" --backend auto` returned 5 hints (0 trap hints, 3 constitution hints for `area-sdw-run` and `area-sdw-retro`, 2 execution-history Step 7 remediation prompts for specs 00084 and 00087); the named vault trap `ordered-task-evidence-deadlock-coveredacs-empty` was consulted directly and describes this exact deadlock (ordered units with `coveredAcs: []` rejected by `evidence_validator.cjs` / `cmdTaskFinish`).
- Fixed by this spec: the active vault trap `ordered-task-evidence-deadlock-coveredacs-empty`, which forbids inventing AC claims for ordered-task evidence and per-task run-state patching as the permanent fix.
- Not fixed: the constitution and history hints name unrelated DAG target-file and review-remediation work, so no other consulted record applies.
