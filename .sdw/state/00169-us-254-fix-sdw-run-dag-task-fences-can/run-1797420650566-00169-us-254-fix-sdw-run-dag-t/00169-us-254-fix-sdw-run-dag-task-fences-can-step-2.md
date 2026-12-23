# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00169-us-254-fix-sdw-run-dag-task-fences-can
- **Run ID:** run-1797420650566-00169-us-254-fix-sdw-run-dag-t
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-16T11:30:51.525Z

## Harness Reload

- **Previous Slug:** 00174-us-263-feat-sdw-run-give-every-dispatch
- **Changed Files:**
  - `skills/sdw-config/references/config.schema.json`
  - `skills/sdw-config/references/config_spec.md`
  - `skills/sdw-config/scripts/sdw_config.cjs`
  - `skills/sdw-run/SKILL.md`
  - `skills/sdw-run/references/orchestrator_protocol.md`
  - `skills/sdw-run/references/role_briefs.md`
  - `skills/sdw-run/scripts/harness_adapters.cjs`
  - `skills/sdw-run/scripts/implementation_runner.cjs`
  - `skills/sdw-run/scripts/prompt_templates.cjs`
  - `skills/sdw-run/scripts/review_evaluator.cjs`
  - `skills/sdw-run/scripts/sandbox.cjs`
  - `skills/sdw-run/scripts/score_evaluator.cjs`
  - `skills/sdw-run/scripts/sdw_run.cjs`
- **At Head:** bc5d0417836f8e8b0aa0a833c521278bb7f85586

## Decision Gaps & Resolutions

| Dimension | Question | Resolution | Source |
|---|---|---|---|
| state_persistence | Where should session state be persisted across runs? | (Recommended) Persist to .sdw/state/{runId}.state.json | Recommended default |

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 3
- **Gaps Resolved:** 1

## Technical Blueprint

- **Architectural Approach:** Make the DAG task fence a write fence, and make write-set coverage of the specification's Exact files an explicit Step 3 decision, so a spec-required file can no longer fall out of every task's fence and surface only as a Step 4 full-suite failure.
- **Test Plan:** A specification lists `.sdw/config.json` in Exact files, no task write set contains it, and no waiver exists: expect Step 3 to fail (or to record the blocking advisory) naming the path, and expect no Step 4 dispatch that silently omits it.
- **Target Files:**
  - `.sdw/config.json`
  - `skills/sdw-run/templates/fixer-scope-fence.md`
  - `skills/sdw-run/templates/implementation-rules.md`
  - `skills/sdw-run/templates/test-author-instructions.md`
  - `skills/sdw-run/scripts/implementation_runner.cjs`
  - `skills/sdw-run/scripts/review_evaluator.cjs`
  - `skills/sdw-run/scripts/dag_planner.cjs`
  - `skills/sdw-run/scripts/artifact_writer.cjs`
  - `skills/sdw-run/scripts/sdw_run.cjs`
  - `skills/sdw-run/scripts/evidence_validator.cjs`
  - `skills/sdw-run/references/orchestrator_protocol.md`
  - `.sdw/specs/00159-us-232-feat-config-make-turbo-size-guar.md`
  - `tests/sdw_dag_target_files.test.cjs`
  - `tests/sdw_dag_spec_named_target_files.test.cjs`
  - `tests/sdw_dag_micro.test.cjs`
  - `tests/sdw_00162_dag_chunk_and_config_check.test.cjs`
  - `tests/sdw_review_fix_fence_regression_tests.test.cjs`
  - `tests/sdw_run_evidence_schema.test.cjs`
  - `tests/sdw_task2_gates.test.cjs`
  - `skills/sdw-rules/scripts/sdw_rules.cjs`
  - `tests/sdw_00169_write_set_coverage.test.cjs`
  - `tests/sdw_00169_task_write_set.test.cjs`
  - `skills/sdw-spec/scripts/validate_spec.cjs`
  - `.sdw/specs/00169-us-254-fix-sdw-run-dag-task-fences-can.md`
  - `skills/sdw-memory/scripts/sdw_memory.cjs`
  - `.sdw/specs/constitution/area-sdw-run.md`
  - `.sdw/specs/constitution/area-general.md`

## Refined Spec Snapshot

```markdown
---
id: "254"
slug: 00169-us-254-fix-sdw-run-dag-task-fences-can
title: "fix(sdw-run): DAG task fences can exclude spec-required files, caught only at Step 4 gate (config template sync)"
source: github
sourceIssue: 254
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/254
type: bugfix
status: ready-to-implement
specDate: 2026-12-15
---
# Specification — fix(sdw-run): DAG task fences can exclude spec-required files, caught only at Step 4 gate (config template sync)

## Part 1 — For humans

### Goal

Make the DAG task fence a write fence, and make write-set coverage of the specification's Exact files an explicit Step 3 decision, so a spec-required file can no longer fall out of every task's fence and surface only as a Step 4 full-suite failure.

### Why

Spec 00162 (issue #237) required `dag` template values in `.sdw/config.json`, and its Exact files list included that file. The config-plumbing implementation task treated template values as outside its fence and shipped schemas, defaults, and validation without them. The pre-existing sync assertion (`00116 AC8: every .sdw/config.json key is synced in both config schemas`, `tests/sdw_fault_injection_governance.test.cjs:82`, exact pin at line 99) then failed at the Step 4 gate with `['dag']` present in the schemas but absent from the template config. One full-suite gate cycle (~3 minutes plus a recovery round) was spent on an omission that was knowable at Step 3.

The same shape threatens any specification whose Exact files include template, config, or docs sync surfaces that task generation assigns to nobody; 00159 turbo-guardrail config is next in the batch. The sync obligation itself is by design; the defect is assignment and coverage, not the sync test.

### User-visible change

- Task and fixer prompts state that the fence governs writes only: a worker may read any project file (the specification's Exact files first, as primary context) and may write only the files in its write set, with role segregation preserved (test-author writes tests, implementation writes production, fixer writes finding files plus regression tests).
- Step 3 records a coverage table for the specification's Exact files. A path assigned to no write set and not waived fails Step 3 closed, or records a blocking advisory that task dispatch shows.
- `task finish` rejects a `filesChanged` entry outside the task write set, and flags an Exact-files path inside the write set that the evidence neither changed nor waived.
- A regression fixture mirroring 00162 proves that `.sdw/config.json` lands in a task write set, and that the happy path still passes when coverage is complete.

### Scope

In scope: the write-fence wording in the task and fixer prompt surfaces (`skills/sdw-run/templates/fixer-scope-fence.md`, `skills/sdw-run/templates/implementation-rules.md`, `skills/sdw-run/templates/test-author-instructions.md`, the `## Target Files` / `## Scope Fence` block in `skills/sdw-run/scripts/implementation_runner.cjs`, and the fixer renderer `buildFixerPrompt` in `skills/sdw-run/scripts/review_evaluator.cjs`); Step 3 Exact-files coverage in `skills/sdw-run/scripts/dag_planner.cjs` and the Step 3 artifact in `skills/sdw-run/scripts/artifact_writer.cjs`; task-finish write-set enforcement in `skills/sdw-run/scripts/sdw_run.cjs` with a shared helper in `skills/sdw-run/scripts/evidence_validator.cjs`; regression fixtures under `tests/`; and the fence description in `skills/sdw-run/references/orchestrator_protocol.md`.

### Out of scope

| Feature | Reason |
|---------|--------|
| No read restriction or read sandbox | The maintainer-approved direction makes the fence a write fence; reads stay unrestricted and no technical read enforcement is added (issue #254). |
| Changing the 00116 AC8 bidirectional schema/template sync obligation | The sync test is correct; the bug is that a required file was assigned to nobody. |
| Semantic completeness checking of specification prose beyond the pinned Exact files list | Coverage is bounded by the Exact files list the specification already declares. |
| Parallel-DAG dispatch, worktree, or scheduling changes beyond keying disjointness on write sets | Issue #234 owns parallel execution; this specification only pins the write-set key. |
| Optional targeted config-sync assertion at task finish | The issue marks it optional and the acceptance sketch omits it; the Step 4 shared-delta widening already runs the full suite when a schema copy changes. |

### Human-owned decisions

- Write-fence simplification: approved by the maintainer in the issue amendment. The fence governs writes only, reads are unrestricted, and role segregation is preserved.
- Coverage failure posture: the issue leaves fail-closed versus blocking advisory open. This specification accepts either outcome for AC2, recommends fail-closed for an unassigned, unwaived Exact path, and reserves the advisory form for paths waived with a recorded reason. The maintainer may pin one before implementation.
- Waiver authority: the waiver and its reason are recorded in the Step 3 artifact and run state by the orchestrator. A worker cannot waive its own fence.

### Prior Work Sweep

- 00084 (issue #102, implemented) already unions specification-named production and documentation files into DAG targets; `extractSpecNamedTargetFiles` (`dag_planner.cjs:97`) is that mechanism. This issue adds coverage verification, not another inference source.
- 00116 owns the bidirectional config/schema sync assertion that caught the 00162 omission.
- 00162 introduced the DAG thresholds and is the concrete instance; issue #234 owns parallel-DAG disjointness.
- No existing coverage check maps the `Exact files and symbols` line to task write sets: that line is authored prose with no parser anywhere under `skills/`.
- The run constitution (`/.sdw/specs/constitution/area-sdw-run.md` AC18) requires every task prompt to name both the permitted and the disallowed modification targets; the write-fence rewording keeps that pair.

## Part 2 — For the implementing agent

## Evidence (verified in this repository, 2026-12-15)

- Step 3 (`skills/sdw-run/scripts/sdw_run.cjs:1977`): the full path calls `dagPlanner.generateDagPlan` at lines 2094 and 2118, records `state.dagTasks = dagPlan.tasks` (line 2100), writes the artifact with `artifactWriter.writeStep3Artifact` (line 2102), and completes the step with `updateStepState(..., 3, 'completed', dagPlan, null, { artifact: step3Artifact })` (line 2109). The turbo short path resolves declared targets through `dagPlanner.resolveDeclaredTargetFiles` (line 2008).
- `dag_planner.resolveDeclaredTargetFiles` (`skills/sdw-run/scripts/dag_planner.cjs:177`, exported at line 562) unions blueprint, explicit, specification-named, and declared-new files. `extractSpecNamedTargetFiles` (line 97) scans only acceptance-criterion text for backticked paths; nothing parses the `Exact files and symbols` line. `generateDagPlan` starts at line 256, and task-level file disjointness keys on `targetFiles` at lines 532-542.
- Task prompt fence: `skills/sdw-run/scripts/implementation_runner.cjs:189` renders `## Target Files`, line 199 renders `## Scope Fence` (test-author at 200-202, implementation at 203-205, generic at 206-208, forbidden paths at 209-213). `skills/sdw-run/templates/implementation-rules.md:4` says "touch only the scope fence".
- Fixer fence: `review_evaluator.buildFixerPrompt` (`skills/sdw-run/scripts/review_evaluator.cjs:485`) renders the `fixer-scope-fence` template at line 510. `skills/sdw-run/templates/fixer-scope-fence.md:2` says "Your modifications are strictly enclosed by the scope fence below", and line 6 forbids files outside the target list except permitted regression tests. `validateFixScope` (line 574) allows test-pattern files outside the fixer envelope.
- Task finish: `cmdTaskFinish` (`sdw_run.cjs:4266`) validates the evidence file at line 4406 through `evidenceValidator.validateEvidenceFile`, and corroborates the claimed changes at line 4489 through `implementationRunner.checkTaskChanges`. The non-empty `filesChanged` rule lives in `skills/sdw-run/scripts/evidence_validator.cjs:172`. No check compares `filesChanged` with the task write set: `targetFiles` is consumed only to build prompts (`sdw_run.cjs:2268`, `:3989`) and fixer envelopes (`:5405`).
- Step 3 artifact: `artifact_writer.writeStep3Artifact` (`skills/sdw-run/scripts/artifact_writer.cjs:124`) writes the decomposition table with target files (lines 150-157) and context prompts, but no coverage section.
- Config sync assertion: `tests/sdw_fault_injection_governance.test.cjs:82` (`00116 AC8: every .sdw/config.json key is synced in both config schemas`), with exact-pin assertions at lines 99-100.
- Instance confirmed on disk: `.sdw/specs/00162-us-237-feat-config-sdw-run-configurable.md:90` lists `.sdw/config.json` in Exact files and line 78 requires the `dag` template values; the next same-shape candidate exists as `.sdw/specs/00159-us-232-feat-config-make-turbo-size-guar.md`.
- Contrast: `skills/sdw-batch/scripts/batch_queue.cjs:175` `implementedStatuses` reads the specification index for completed/archived rows. Batch bookkeeping is registry-driven and never inspects a task fence, so it cannot compensate for an unassigned file.
- Existing DAG and task-finish tests that must keep their expectations: `tests/sdw_dag_target_files.test.cjs`, `tests/sdw_dag_spec_named_target_files.test.cjs`, `tests/sdw_dag_micro.test.cjs`, `tests/sdw_00162_dag_chunk_and_config_check.test.cjs`, `tests/sdw_review_fix_fence_regression_tests.test.cjs`, `tests/sdw_run_evidence_schema.test.cjs`, `tests/sdw_task2_gates.test.cjs`.

## Ordered steps

1. **Write-fence wording.** Rewrite `skills/sdw-run/templates/fixer-scope-fence.md` and the `## Scope Fence` block in `implementation_runner.cjs` (lines 199-213), and align `implementation-rules.md:4` and `test-author-instructions.md`, so every prompt states: the worker may read any project file, with the specification's Exact files given first as primary context; the worker may write only the task write set (the `targetFiles` list plus the role's permitted surface); and role segregation is unchanged (test-author writes tests, implementation writes production, fixer writes finding files plus regression tests). Remove territory or read-restriction language while keeping the permitted/forbidden write pair the constitution requires.
   Done when: prompt snapshot tests assert the read-any/write-listed sentence in the task and fixer prompts, assert no read-territory wording, and `fixer-scope-fence` still names permitted targets and forbidden non-target writes.

2. **Step 3 coverage.** After `generateDagPlan` in Step 3 (`sdw_run.cjs:2094` and `:2118`), compute the specification's Exact files with a new parser (for example `dagPlanner.extractExactFiles`, reading the `Exact files and symbols:` line(s) and normalizing paths like `resolveDeclaredTargetFiles`), union every task write set (`targetFiles`), and compare. Record a coverage table (path, assigning task ids, waiver reason) in run state and in the Step 3 artifact through `artifact_writer.writeStep3Artifact`. An unassigned, unwaived path fails Step 3 through the existing refused-plan path, or records a blocking advisory that task dispatch prints. Waivers come only from the Step 3 artifact/state.
   Done when: a unit test with a specification whose Exact files list `.sdw/config.json` assigned to no task fails Step 3 (or records the blocking advisory), the artifact shows the coverage table, and a specification with complete coverage passes.

3. **Task-finish enforcement.** In `cmdTaskFinish`, derive the task write set from the dispatched task's `targetFiles` (`state.steps[4].tasks[taskId]`) and hard-check that `filesChanged` is a subset of it with a shared helper mirroring `reviewEvaluator.validateFixScope` (test-pattern files allowed only for roles that may write tests, never for an implementation task). Flag each Exact-files path inside the write set that the evidence neither lists nor waives with a recorded reason. Keep the existing refine and `noChange` empty-`filesChanged` allowances and leave `validateFixScope` fixer behavior untouched.
   Done when: task finish rejects an out-of-set file naming the path and leaves the task dispatched, accepts a waived in-set Exact path, and the fixer fence regression tests pass unchanged.

4. **Regression fixture.** Add a fixture specification mirroring 00162 (a schema key plus its template value for `dag`) and assert that the generated DAG write sets cover `.sdw/config.json`; assert that complete coverage still completes Step 3 and that the 00116 AC8 sync assertion passes once the template value is written.
   Done when: the fixture test is red against the pre-fix planner and green after the change.

5. **Docs and full suite.** Update the fence and coverage wording in `skills/sdw-run/references/orchestrator_protocol.md`, then run the complete suite on Node 22.
   Done when: `node skills/sdw-rules/scripts/sdw_rules.cjs doctor` exits 0 and `npm test` is green with unchanged existing expectations.

Exact files and symbols: `skills/sdw-run/templates/fixer-scope-fence.md`, `skills/sdw-run/templates/implementation-rules.md`, `skills/sdw-run/templates/test-author-instructions.md`, `skills/sdw-run/scripts/implementation_runner.cjs` (`buildTaskPrompt`, `## Target Files`, `## Scope Fence`), `skills/sdw-run/scripts/review_evaluator.cjs` (`buildFixerPrompt`; `validateFixScope` unchanged), `skills/sdw-run/scripts/dag_planner.cjs` (`extractExactFiles` new, `resolveDeclaredTargetFiles`, `generateDagPlan`), `skills/sdw-run/scripts/artifact_writer.cjs` (`writeStep3Artifact`), `skills/sdw-run/scripts/sdw_run.cjs` (Step 3, `cmdTaskFinish`), `skills/sdw-run/scripts/evidence_validator.cjs` (`validateWriteSet` new), `skills/sdw-run/references/orchestrator_protocol.md`, `tests/sdw_00169_write_set_coverage.test.cjs` (new), `tests/sdw_00169_task_write_set.test.cjs` (new).

## Acceptance Criteria

- AC1: The sdw-run task and fixer prompts shall state the write-fence rule (read any project file, write only files in the task write set) with role segregation preserved, and shall contain no language presenting the fence as a read or territory restriction.
- AC2: When Step 3 DAG generation finishes for a specification whose Exact files include a sync-owed template or config path, the system shall assign that path to at least one task write set, record it waived with a reason, or refuse Step 3 or record a blocking advisory surfaced at task dispatch.
- AC3: When an implementation task finishes, the system shall reject a filesChanged entry outside the task write set and shall flag each Exact-files path inside the write set that the evidence neither changed nor waived.
- AC4: When a fixture specification mirroring 00162 is planned, the system shall produce DAG tasks whose write sets cover `.sdw/config.json` and shall keep the complete-coverage happy path passing.
- AC5: The sdw-run system shall keep existing DAG and task-finish test expectations unchanged and pass the full npm test suite on Node 22.

## Invariants & Edge Cases

- Producers: `dagPlanner.generateDagPlan` produces each task write set (`targetFiles`); `sdw_run.cjs` Step 3 produces the coverage record in run state and the Step 3 artifact; `cmdTaskFinish` produces the write-set verdict; `buildFixerPrompt` renders the fixer fence.
- Consumers: `implementation_runner.cjs` consumes write sets to build task prompts; `review_evaluator.validateFixScope` consumes the fixer envelope; `artifact_writer.writeStep3Artifact` renders the coverage table; `sdw-batch` consumes only the specification registry status; sandbox and ship gates consume task evidence and commits.
- Ordering keys: coverage compares normalized project-relative paths (forward slashes, no leading `./`, case-sensitive) deduplicated in specification order; tasks order by `level` then id; advisory and waiver rows sort in specification order so the artifact is byte-stable across re-runs.
- Legacy data: run states written before this change carry `dagTasks` without coverage metadata; resuming an already-completed Step 3 does not re-run coverage and trusts the recorded tasks, with `targetFiles` read as the write set. A specification with no `Exact files and symbols` line records `n/a: no Exact files declared` instead of failing. Legacy evidence without waivers validates as today unless a path falls outside the write set.
- Multi-attempt and failure-after-success: a rejected task finish leaves the task dispatched, so a corrected retry is a new attempt against the same write set; a waiver recorded once in the Step 3 artifact applies to every later attempt and is never widened by a worker; a coverage failure is a failed Step 3, never a dispatched task, and resume re-evaluates coverage against the recorded plan rather than passing silently.
- Sandbox: sandbox-mode prompts keep the clone-root write fence. The write-set rule nests inside it (clone root is the outer write boundary, the task write set the inner one), and sandbox evidence paths resolve relative to the clone root as today.
- Parallel waves (issue #234): wave disjointness keys on write sets only. Two tasks that read the same file but write disjoint sets stay parallelizable, and a shared read never creates a dependency edge.
- Role segregation: test-author tasks write tests only; implementation tasks write production only and test files are rejected; fixer tasks write finding files plus regression tests exactly as `validateFixScope` does today.
- Read access: reads are not technically restricted. The prompt is the only read guidance, and the Exact files are passed first as primary context.

## Negative scenarios

- A specification lists `.sdw/config.json` in Exact files, no task write set contains it, and no waiver exists: expect Step 3 to fail (or to record the blocking advisory) naming the path, and expect no Step 4 dispatch that silently omits it.
- Evidence lists `filesChanged: ["README.md"]` for a task whose write set is `skills/sdw-run/scripts/dag_planner.cjs`: expect task finish to exit non-zero naming `README.md` and to leave the task dispatched.
- An Exact file inside the write set is neither changed nor waived: expect task finish to flag it and to require a waiver reason.
- A fixer modifies a non-finding production file outside its envelope: expect `validateFixScope` to reject exactly as today, with no relaxation from this change.
- A prompt contains "do not read" or territory language: expect the prompt snapshot test to fail.
- A legacy run state resumes at Step 4: expect no new coverage error, while write-set enforcement still applies to newly finished tasks.

## Validation

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00169-us-254-fix-sdw-run-dag-task-fences-can.md` exits 0.
- `npm test` on Node 22 passes the full suite with existing DAG and task-finish expectations unchanged.
- `node --test tests/sdw_00169_write_set_coverage.test.cjs tests/sdw_00169_task_write_set.test.cjs tests/sdw_dag_target_files.test.cjs tests/sdw_dag_spec_named_target_files.test.cjs tests/sdw_review_fix_fence_regression_tests.test.cjs tests/sdw_run_evidence_schema.test.cjs` passes for the touched surfaces.
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor` exits 0.

## Memory Reconciliation

- Consulted: `node skills/sdw-memory/scripts/sdw_memory.cjs query "254 DAG fence write set coverage Exact files" --backend auto` returned 5 hints: the constitution `.sdw/specs/constitution/area-sdw-run.md` (twice), the constitution `.sdw/specs/constitution/area-general.md`, and execution history for run `1797136676701-00084-us-102-sdw-run-dag-targe` (Step 7 fix prompt, round 2) from the implemented 00084 DAG target-files work. No trap records matched. Constitution AC18 (task prompt names permitted and forbidden modification targets) is honored by keeping that pair while dropping read-territory wording.
- Fixed by this spec: n/a because no consulted trap describes this defect; the 00084 history is prior art that already unions specification-named files, which this specification extends with coverage verification.
- Not fixed: n/a because no consulted trap is in scope.

<!-- Decision Gate: [state_persistence] -> (Recommended) Persist to .sdw/state/{runId}.state.json -->
```
