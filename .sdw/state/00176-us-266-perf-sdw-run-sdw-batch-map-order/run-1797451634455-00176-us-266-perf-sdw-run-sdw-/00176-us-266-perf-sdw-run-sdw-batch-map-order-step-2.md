# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00176-us-266-perf-sdw-run-sdw-batch-map-order
- **Run ID:** run-1797451634455-00176-us-266-perf-sdw-run-sdw-
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-16T20:07:31.619Z

## Harness Reload

- **Previous Slug:** 00166-us-246-spec-template-full-title-on-top
- **Changed Files:**
  - `skills/sdw-batch/SKILL.md`
  - `skills/sdw-batch/references/batch_protocol.md`
  - `skills/sdw-batch/scripts/batch_queue.cjs`
  - `skills/sdw-batch/scripts/sdw_batch.cjs`
  - `skills/sdw-doctor/scripts/sdw_doctor.cjs`
  - `skills/sdw-project/SKILL.md`
  - `skills/sdw-project/references/constitution_format.md`
  - `skills/sdw-project/scripts/sdw_project.cjs`
  - `skills/sdw-router/references/routing_table.md`
  - `skills/sdw-run/scripts/sdw_run.cjs`
  - `skills/sdw-run/scripts/spec_derivation.cjs`
  - `skills/sdw-run/scripts/spec_grilling.cjs`
  - `skills/sdw-ship-pr/references/ship_protocol.md`
  - `skills/sdw-spec/SKILL.md`
  - `skills/sdw-spec/references/scm_contract.md`
  - `skills/sdw-spec/references/spec_standard.md`
  - `skills/sdw-spec/scripts/sdw_spec.cjs`
  - `skills/sdw-spec/scripts/spec_creator.cjs`
  - `skills/sdw-spec/scripts/validate_spec.cjs`
- **At Head:** 5a699a3f1fac29bd2d23eaeb5fb53e2e6f09eff0

## Decision Gaps & Resolutions

| Dimension | Question | Resolution | Source |
|---|---|---|---|
| state_persistence | Where should session state be persisted across runs? | (Recommended) Persist to .sdw/state/{runId}.state.json | Recommended default |

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 3
- **Gaps Resolved:** 1

## Technical Blueprint

- **Architectural Approach:** Make the `sdw-run` Step 3 DAG planner account for ordered-step deliverables and make the `sdw-batch` turbo auto decision count only declared target files. Ordered-step deliverables that name concrete target files (docs, references, generated assets) become a DAG task unit when no acceptance criterion covers them, or Step 3 stops with an explicit `unmapped-ordered-step` decomposition notice. Turbo auto counts only the files the specification declares as targets, so a one-script-plus-one-test change fits under the default target-file guardrail while over-limit multi-subsystem specifications still take the full path.
- **Test Plan:** Ordered step names documentation files but no acceptance criterion mentions them: expect a task unit covering those files and a coverage entry, never a silent drop.
- **Target Files:**
  - `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs`
  - `docs/index.html`
  - `skills/sdw-batch/scripts/batch_queue.cjs`
  - `.sdw/config.json`
  - `skills/sdw-run/scripts/dag_planner.cjs`
  - `skills/sdw-run/scripts/sdw_run.cjs`
  - `skills/sdw-batch/references/batch_protocol.md`
  - `skills/sdw-run/references/orchestrator_protocol.md`
  - `skills/sdw-config/references/config_spec.md`
  - `skills/sdw-batch/SKILL.md`
  - `skills/sdw-run/SKILL.md`
  - `skills/sdw-config/scripts/sdw_config.cjs`
  - `tests/sdw_dag_spec_named_target_files.test.cjs`
  - `tests/sdw_dag_target_files.test.cjs`
  - `tests/sdw_batch_turbo.test.cjs`
  - `tests/sdw_run_turbo.test.cjs`
  - `.sdw/specs/00175-us-265-feat-sdw-ship-pr-include-a-spec.md`
  - `scripts/build-site.cjs`
  - `tests/sdw_dag_ordered_steps.test.cjs`
  - `skills/sdw-run/scripts/spec_grilling.cjs`
  - `skills/sdw-rules/scripts/sdw_rules.cjs`
  - `skills/sdw-spec/scripts/validate_spec.cjs`
  - `.sdw/specs/00176-us-266-perf-sdw-run-sdw-batch-map-order.md`
  - `tests/sdw_site.test.cjs`
  - `tests/sdw_site_interactions.test.cjs`

## Refined Spec Snapshot

```markdown
---
id: "266"
slug: 00176-us-266-perf-sdw-run-sdw-batch-map-order
title: "perf(sdw-run,sdw-batch): map ordered-step deliverables into DAG tasks and stop non-target paths from inflating the turbo file count"
source: github
sourceIssue: 266
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/266
type: feature
status: ready-to-implement
specDate: 2026-12-16
---
# perf(sdw-run,sdw-batch): map ordered-step deliverables into DAG tasks and stop non-target paths from inflating the turbo file count

### Goal

Make the `sdw-run` Step 3 DAG planner account for ordered-step deliverables and make the `sdw-batch` turbo auto decision count only declared target files. Ordered-step deliverables that name concrete target files (docs, references, generated assets) become a DAG task unit when no acceptance criterion covers them, or Step 3 stops with an explicit `unmapped-ordered-step` decomposition notice. Turbo auto counts only the files the specification declares as targets, so a one-script-plus-one-test change fits under the default target-file guardrail while over-limit multi-subsystem specifications still take the full path.

### Why

Spec 00175 (6 ACs, one production file `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs`, one new test file) took about 50 minutes on the full path. Two interactions amplified the cost:

1. **Ordered-step deliverables vanished from the DAG.** Step 5 of spec 00175 required updating `ship_protocol.md`, `FEATURES.md`, `docs/index.html`, regenerating the skills-data island, and running site tests. The Step 3 planner creates units from acceptance criteria only, so no task owned step 5. The delivery passed judge 10/10 and then blocked in Step 7 review round 1 (CR-001), forcing a fix round and a second review round (~10 minutes extra).
2. **Turbo auto counted every existing path named anywhere in the specification.** `countNamedExistingTargetFiles` in `skills/sdw-batch/scripts/batch_queue.cjs` matched 9 files for spec 00175 (site tests named in validation commands, `build-site.cjs`, `sdw_rules.cjs`, the spec file itself, plus docs) against `turboGuardrailMaxTargetFiles: 6`. The declared production targets were one script plus one test file, so the item fell back to `full:config-auto` and paid the 4-task DAG, an 11-minute judge dispatch, and review rounds instead of the turbo short path.

With `dag.maxAcsPerUnit: 5`, the 6 ACs split into 2 units (4 cold agent dispatches for a one-file change), so the simple specification spent most of its hour on orchestration overhead. The local mitigation in `.sdw/config.json` (`dag { maxAcsPerUnit: 8, maxFilesPerUnit: 5 }` and `turboGuardrailMaxTargetFiles: 10`) is an operator override for the current batch, not a fix for the planning and counting defects.

### User-visible change

- A Step 3 DAG plan assigns ordered-step deliverables that name concrete target files to a task unit even when no acceptance criterion mentions those files.
- If an ordered-step deliverable cannot be assigned to a task unit, Step 3 stops before dispatch with an `unmapped-ordered-step` notice naming the step and deliverable; judge scoring and Step 7 review stop being the first detectors of a missing ordered step.
- The Step 3 plan output records ordered-step coverage for every ordered step.
- Turbo auto in `sdw-batch` and the Step 3 turbo guardrail in `sdw-run` count only declared target files, excluding validation-command arguments, regeneration script paths, and the specification file itself.
- A one-script-plus-one-test specification whose validation commands name site tests and scripts stays turbo-eligible under the default limit of 6 target files; multi-subsystem specifications whose declared targets exceed the limit still fall back to the full path.
- Regression tests pin the spec 00175 shape for both DAG coverage and turbo eligibility.

### Scope

In scope: ordered-step parsing and coverage in `skills/sdw-run/scripts/dag_planner.cjs`; the `unmapped-ordered-step` Step 3 refusal path and Step 3 output in `skills/sdw-run/scripts/sdw_run.cjs`; declared-target counting shared with `skills/sdw-batch/scripts/batch_queue.cjs` (`countNamedExistingTargetFiles` and `resolveBatchTurboDecision`); the Step 3 turbo guardrail target resolution in `sdw_run.cjs`; exact-file, target-file, and test coverage; and the protocol, skill, and configuration references that describe turbo target counts and Step 3 DAG behavior (`skills/sdw-batch/references/batch_protocol.md`, `skills/sdw-run/references/orchestrator_protocol.md`, `skills/sdw-config/references/config_spec.md`, `skills/sdw-batch/SKILL.md`, `skills/sdw-run/SKILL.md`, `FEATURES.md` when claims change, and the regenerated site island when skill or docs text changes).

### Out of scope

| Feature | Reason |
|---------|--------|
| Changing default turbo guardrail limits or the current `.sdw/config.json` overrides | Defaults stay 15 ACs and 6 target files; the local overrides remain operator settings |
| Changing judge scoring or Step 7 review logic | Coverage surfaces at Step 3; judge and review contracts stay as delivered |
| Changing `dag.maxAcsPerUnit`, `dag.maxUnits`, or complexity thresholds | The issue cites chunking as cost context, not as a requested threshold change |
| Rewriting specifications to add acceptance criteria for ordered steps | Planner mapping and counting defects are the fix; specification content stays read-only input |
| Parallel DAG, worktree, or dispatch behavior | Independent of ordered-step mapping and target-file counting |
| Automatic rewriting of older specifications | Pre-change specification rewrites stay governed by the specification format flow |

### Human-owned decisions

- Ordered-step mapping is fail-closed: an ordered-step deliverable not covered by an existing acceptance-criterion unit gets a task unit whose `targetFiles` include its concrete files, and a deliverable that cannot be assigned stops Step 3 with `unmapped-ordered-step` rather than continuing to judge and review.
- The coverage record is part of the Step 3 plan output, with one entry per ordered step mapping to its covering task or to the refusal reason; the exact field name is an implementation choice.
- Declared target files come from acceptance-criteria targets, ordered-step deliverables, declared new files, and exact-file declarations; validation-command arguments, regeneration scripts, and the specification file are excluded unless the specification declares them as targets.
- `sdw-batch` auto selection and the `sdw-run` Step 3 turbo guardrail consume the same declared target-file count so a preflight turbo decision does not fall back again at Step 3.
- Default guardrail limits stay 15 ACs and 6 target files; whether the spec 00175-shape fixtures live in new test files or extend the existing DAG, batch-turbo, and run-turbo suites is an implementation choice.

## Implementation Plan

### Prior Work Sweep

Reviewed `skills/sdw-run/scripts/dag_planner.cjs` (`generateDagPlan`, `parseAcceptanceCriteria`, `extractExactFiles`, `resolveDeclaredTargetFiles`), `skills/sdw-run/scripts/sdw_run.cjs` (Step 3 turbo guardrail slot, `refuseDagPlan`, Step 3 DAG generation), `skills/sdw-batch/scripts/batch_queue.cjs` (`countNamedExistingTargetFiles`, `resolveBatchTurboDecision`), `skills/sdw-config/scripts/sdw_config.cjs` (`resolveTurboGuardrailLimits`), existing DAG and turbo tests (`tests/sdw_dag_spec_named_target_files.test.cjs`, `tests/sdw_dag_target_files.test.cjs`, `tests/sdw_batch_turbo.test.cjs`, `tests/sdw_run_turbo.test.cjs`), and spec 00175 (`skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs`, six ACs, ordered step 5 documentation work). Searched the vault with `memo search "ordered step DAG orphaned"`; no records matched. No existing planner or batch helper parses ordered steps, records ordered-step coverage, or counts declared targets separately from arbitrary backticked paths, and no tracker item covers this defect pair.

### Dependency

None blocking. The work extends `skills/sdw-run/scripts/dag_planner.cjs`, `skills/sdw-run/scripts/sdw_run.cjs`, and `skills/sdw-batch/scripts/batch_queue.cjs`; it reads specification files under `{specsDir}` as read-only input and keeps the existing `skills/sdw-config/scripts/sdw_config.cjs` `resolveTurboGuardrailLimits()` contract unchanged. No new runtime dependency is required.

### Evidence (verified in this repository, 2026-12-16)

- `generateDagPlan` (`skills/sdw-run/scripts/dag_planner.cjs:308`) parses only acceptance criteria through `parseAcceptanceCriteria` (`dag_planner.cjs:202`, regex `^- (AC\d+):`) at line 314, then builds units from `acs` and `prodTargetFiles` at lines 420-471. No parser reads ordered steps (`### Ordered steps` or numbered step entries) anywhere in `dag_planner.cjs`, `sdw_run.cjs`, or `batch_queue.cjs`.
- Ordered-step deliverable coverage has no Step 3 check. `extractExactFiles` (`dag_planner.cjs:227`) reads only `Exact files and symbols:` lines, and uncovered exact files refuse at lines 674-717. Step 3 completes and dispatches Step 4 tasks; judge scoring is Step 5 and delegated code review is Step 7 (`skills/sdw-run/references/orchestrator_protocol.md:72-75`, `sdw_run.cjs:3431-3549`), which is why issue #266 observed judge 10/10 followed by review round 1 CR-001 for spec 00175 step 5.
- `countNamedExistingTargetFiles` (`skills/sdw-batch/scripts/batch_queue.cjs:145`) scans every backticked span in the whole specification (lines 163-166) and counts each candidate that exists on disk (`fs.statSync(...).isFile()` at line 160). It therefore counts validation-command arguments, regeneration script paths, and the specification file, and it omits declared new files that do not exist yet.
- `resolveBatchTurboDecision` (`batch_queue.cjs:173`) computes `targetFileCount = countNamedExistingTargetFiles(content, root)` at line 187 and compares `acCount <= limits.acLimit && targetFileCount <= limits.targetFileLimit` at line 193. Defaults are 15 ACs and 6 target files (`skills/sdw-config/scripts/sdw_config.cjs:539-540`), resolved by `resolveTurboGuardrailLimits` (`sdw_config.cjs:1354`, keys at lines 1367-1368).
- The `sdw-run` Step 3 turbo guardrail uses `turboGuardrailLimitsOf` (`sdw_run.cjs:804`), `turboRunGuardrailLimitsOf` (`sdw_run.cjs:820`), and `turboGuardrailVerdict` (`sdw_run.cjs:831`) at lines 2250-2268. It resolves `turboTargetFiles = dagPlanner.resolveDeclaredTargetFiles(effectiveSpecContent, ...)` at line 2252, falls a batch-auto item back to full at lines 2255-2260, and fails an unforced explicit turbo run at lines 2261-2268.
- `resolveDeclaredTargetFiles` (`dag_planner.cjs:177`) falls back to `specGrilling.extractTargetFiles(specContent)` at line 186, which scans every backticked span and fenced block (`skills/sdw-run/scripts/spec_grilling.cjs:66-88`), then unions acceptance-criterion named files (`extractSpecNamedTargetFiles`, `dag_planner.cjs:97-114`). Fixing only the batch count would leave Step 3 able to re-count non-target paths and fall an auto item back to full.
- `refuseDagPlan` (`sdw_run.cjs:1499-1541`) formats `missing-target-file`, `exact-files-uncovered`, and `cap-exceeded` refusals, writes the Step 3 artifact, records Step 3 `failed`, and returns 1; `unmapped-ordered-step` needs its own refusal detail so the notice reaches console, state, and artifact.
- Spec 00175 (`.sdw/specs/00175-us-265-feat-sdw-ship-pr-include-a-spec.md`) carries 6 ACs, one production script, one new test file, and ordered step 5 for protocol, `FEATURES.md`, and site documentation. Existing `tests/sdw_batch_turbo.test.cjs:98-99` pins whole-spec backtick counting using a free-text `Targets:` line, so that fixture must be expressed through declared targets under the new semantics.

### Ordered steps

1. **Add ordered-step parsing and declared-target extraction in `skills/sdw-run/scripts/dag_planner.cjs`.** Parse numbered entries under `### Ordered steps`, extract each step's concrete project-relative target files (deliverables such as docs, references, generated assets, and declared new files) while excluding command arguments, regeneration script paths, and the specification file itself. Add a shared resolver that returns declared target files from acceptance criteria, ordered-step deliverables, declared new files, and exact-file declarations, deduplicated in declaration order.
   Done when: unit fixtures show an ordered step naming documentation files yields those files, a step whose validation command names site tests, `scripts/build-site.cjs`, `sdw_rules.cjs`, and the spec path adds none of them as targets, and a declared new file counts even before it exists.

2. **Map uncovered ordered-step deliverables in `generateDagPlan`.** Extend `generateDagPlan` to create a task unit for ordered-step target files not covered by any acceptance-criterion unit, carrying the step text in the task brief and target files in the task write set; steps whose files are already covered do not duplicate tasks. When an ordered-step deliverable cannot be assigned to a task unit, return a refusal with reason `unmapped-ordered-step`, the step number, and the deliverable.
   Done when: a six-AC specification with ordered documentation steps yields tasks whose target files cover those steps, a covered step adds no duplicate unit, and an unassignable deliverable returns `refused: true` with `reason: 'unmapped-ordered-step'`.

3. **Record ordered-step coverage in the Step 3 plan and refusal surface.** Add the ordered-step coverage record to the plan returned by `generateDagPlan`, carry it through the Step 3 state output and artifact, and extend `refuseDagPlan` in `skills/sdw-run/scripts/sdw_run.cjs` to print and record the `unmapped-ordered-step` notice with the step number and deliverable before returning failure.
   Done when: Step 3 output and artifact list one coverage entry per ordered step with its covering task or refusal reason, and an `unmapped-ordered-step` run fails at Step 3 with no Step 4 dispatch, judge, or review.

4. **Replace the batch turbo target-file count with the shared declared-target count.** Update `skills/sdw-batch/scripts/batch_queue.cjs` (`countNamedExistingTargetFiles` or its replacement export and `resolveBatchTurboDecision`) to count declared target files from the shared resolver, including declared new files and documentation/asset deliverables, without counting validation-command arguments, regeneration script paths, or the specification file. Keep the snapshotted limits and the `modeDecision` count fields intact.
   Done when: a one-production-script-plus-one-test specification whose validation commands name site tests and scripts reports a declared target count within the default 6 and selects turbo under `turboBatch: auto`; a multi-subsystem specification whose declared targets exceed the limit selects full.

5. **Align the Step 3 turbo guardrail with the same declared-target count.** Update the Step 3 turbo slot in `skills/sdw-run/scripts/sdw_run.cjs` to compute `turboTargetFiles` from the shared declared-target resolver so batch auto and Step 3 agree for the same specification. Preserve batch-auto fallback to full, explicit turbo refusal, forced-turbo bypassed warnings, and snapshot limit precedence from `turboRunGuardrailLimitsOf`.
   Done when: `sdw_run_turbo` fixtures show validation-command and script paths do not inflate the Step 3 count, a declared count over the limit still falls back or refuses per mode, and batch preflight and Step 3 report the same count.

6. **Pin the behaviour with regression tests.** Extend or add tests covering: `tests/sdw_dag_ordered_steps.test.cjs` for ordered-step mapping, coverage records, and `unmapped-ordered-step` refusal; `tests/sdw_batch_turbo.test.cjs` for the spec 00175 shape, validation-command exclusion, declared-new-file counting, and over-limit multi-subsystem full fallback; `tests/sdw_run_turbo.test.cjs` for the shared Step 3 count and unchanged refusal/fallback modes. Update the existing `Targets:` fixture to declare targets through acceptance criteria or exact files.
   Done when: the new and updated tests fail before the implementation steps, pass after them, and existing DAG and turbo suites stay green.

7. **Document the contracts and run the delivery checks.** Update `skills/sdw-batch/references/batch_protocol.md`, `skills/sdw-run/references/orchestrator_protocol.md`, `skills/sdw-config/references/config_spec.md`, `skills/sdw-batch/SKILL.md`, and `skills/sdw-run/SKILL.md` to describe ordered-step coverage, `unmapped-ordered-step`, and declared target-file counting; update `FEATURES.md` when a claim changes. If skill or docs text changes, update `docs/index.html` copy through `node scripts/build-site.cjs` and run the site tests.
   Done when: the protocol and config docs describe declared target counting and ordered-step coverage, `node scripts/build-site.cjs` succeeds when the island changes, and all validation commands below pass.

### Exact files and symbols

`skills/sdw-run/scripts/dag_planner.cjs` (`generateDagPlan`, `parseAcceptanceCriteria`, `extractExactFiles`, `extractSpecNamedTargetFiles`, `resolveDeclaredTargetFiles`, ordered-step parser and declared-target resolver), `skills/sdw-run/scripts/spec_grilling.cjs` (`extractTargetFiles`, `extractDeclaredNewFiles`), `skills/sdw-run/scripts/sdw_run.cjs` (`turboGuardrailLimitsOf`, `turboRunGuardrailLimitsOf`, `turboGuardrailVerdict`, `refuseDagPlan`, Step 3 turbo slot and DAG generation), `skills/sdw-batch/scripts/batch_queue.cjs` (`countNamedExistingTargetFiles`, `resolveBatchTurboDecision`), `skills/sdw-config/scripts/sdw_config.cjs` (`resolveTurboGuardrailLimits`, unchanged contract), `tests/sdw_dag_ordered_steps.test.cjs`, `tests/sdw_batch_turbo.test.cjs`, `tests/sdw_run_turbo.test.cjs`, `tests/sdw_dag_spec_named_target_files.test.cjs`, `tests/sdw_dag_target_files.test.cjs`, `skills/sdw-batch/references/batch_protocol.md`, `skills/sdw-run/references/orchestrator_protocol.md`, `skills/sdw-config/references/config_spec.md`, `skills/sdw-batch/SKILL.md`, `skills/sdw-run/SKILL.md`, `FEATURES.md`, `docs/index.html`.

### Acceptance Criteria

- AC1: When the Step 3 DAG planner reads a specification whose ordered steps name concrete target files not covered by any acceptance criterion, the system shall create a task unit assigning those files and the ordered-step deliverable before Step 4 dispatch.
- AC2: If an ordered-step deliverable cannot be assigned to a DAG task unit, then the system shall fail Step 3 with an explicit `unmapped-ordered-step` decomposition notice naming the step number and deliverable.
- AC3: The Step 3 plan output shall record ordered-step coverage mapping each ordered step to its covering task or its `unmapped-ordered-step` notice so judge scoring and Step 7 review are not the first detectors of an uncovered ordered step.
- AC4: When computing the turbo auto target-file count, the system shall count only declared target files required by acceptance criteria, ordered-step deliverables, declared new files, and exact-file declarations.
- AC5: The turbo auto target-file count shall exclude validation-command arguments, regeneration script paths, and the specification file itself unless they are declared target files.
- AC6: When the batch auto decision and the Step 3 turbo guardrail resolve target files for the same specification, the system shall use the same declared target-file count so a turbo-eligible item does not fall back to full at Step 3.
- AC7: If a multi-subsystem specification's declared target-file count exceeds `turboGuardrailMaxTargetFiles`, then the turbo auto decision shall keep the item on the full path.
- AC8: The test suite shall pin the spec 00175 shape with a six-criterion specification whose ordered documentation steps yield covering DAG tasks and a one-script-plus-one-test specification whose validation commands name site tests and scripts remains turbo-eligible under the default guardrail.

## Invariants & Edge Cases

- Producers: specification files under `{specsDir}` produce ordered steps and declared target-file declarations; `dag_planner.cjs` produces the DAG plan, the ordered-step coverage record, and the `unmapped-ordered-step` refusal; `sdw_run.cjs` Step 3 writes the plan or refusal into run state, the Step 3 artifact, and console output; `batch_queue.cjs` produces the snapshotted policy and per-item `modeDecision` counts from the shared declared-target resolver.
- Consumers: `sdw_run.cjs` Step 4 dispatch, Step 5 judge, Step 7 review, Step 3 artifacts, and `dag preview` consume the DAG plan and coverage; `sdw-batch` manifest, status, and resume consume `modeDecision`; `refuseDagPlan` consumes a refusal plan; existing DAG and turbo tests consume the exported planner and queue functions.
- Ordering keys: ordered step numbers and acceptance-criterion order define coverage and task ordering; ordered-step task units follow acceptance-criterion units in step order, inherit sequential dependencies, and are deduplicated by normalized project-relative path in declaration order; task ids and `coveredAcs` ids keep their existing ordering. No timestamps or mtimes decide coverage, and batch guardrail limits stay snapshotted in the manifest at creation so resume uses the snapshot.
- Legacy data: specifications without `### Ordered steps` produce empty ordered-step coverage and keep the existing DAG plan; existing run states without an ordered-step coverage field remain readable; legacy manifests without limit fields resume on the 15 ACs and 6 target files defaults; resumed manifests keep their recorded limits and post-run fallback counts without recomputing preflight decisions from live config.
- Multi-attempt and failure-after-success sequences: re-running Step 3 after a specification correction recomputes ordered-step coverage from the read-only specification; once Step 3 completes, resume reuses the recorded plan and coverage without re-planning; an `unmapped-ordered-step` refusal leaves the run failed at Step 3 with no dispatch, and a later new run or corrected-step resume can plan the deliverable; a run whose Step 3 turbo slot falls back to full keeps `auto-fallback` mode finalization and recorded limits; specification files remain read-only inputs throughout.

### Negative scenarios

- Ordered step names documentation files but no acceptance criterion mentions them: expect a task unit covering those files and a coverage entry, never a silent drop.
- Ordered-step deliverable has no assignable target file or cannot enter any task write set: expect Step 3 failed with `unmapped-ordered-step` naming the step and deliverable, exit code 1, and no Step 4 dispatch, judge, or review.
- Spec 00175 shape: validation commands name `scripts/build-site.cjs`, `skills/sdw-rules/scripts/sdw_rules.cjs`, site test files, and the spec path while only one production script plus one test are declared: expect the declared count to exclude those command and script paths and the item to remain turbo-eligible under the default guardrail.
- Multi-subsystem specification with declared targets over `turboGuardrailMaxTargetFiles`: expect `turboBatch: auto` to select full and the Step 3 guardrail to agree on the count.
- Existing `tests/sdw_batch_turbo.test.cjs` fixture carrying targets only in free-text `Targets:`: expect the fixture to be updated to declared targets or its count to become zero under the new rule; no validation-command backticks count toward targets.

### Validation

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00176-us-266-perf-sdw-run-sdw-batch-map-order.md` exits 0 and prints `PASS`.
- `node --test tests/sdw_dag_ordered_steps.test.cjs tests/sdw_dag_spec_named_target_files.test.cjs tests/sdw_dag_target_files.test.cjs` passes after step 6.
- `node --test tests/sdw_batch_turbo.test.cjs tests/sdw_run_turbo.test.cjs` passes after step 6.
- `node scripts/build-site.cjs` then `node --test tests/sdw_site.test.cjs tests/sdw_site_interactions.test.cjs` passes when skill or docs text changes.
- `npm test` passes.
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor` exits 0 with all skills valid and 0 violations.

## Memory Reconciliation

- Consulted: `memo search "ordered step DAG orphaned"` returned no matching records; `memo bootstrap` active decisions (`branch-deletion-never-touches-long-lived-branches`, `refine-model-subq-savant-adequate`, `affected-tests-enchances-runalltests`, `parallel-dag-small-work-threshold`) do not cover ordered-step DAG mapping or turbo target-file counting.
- Fixed by this spec: n/a because no consulted trap describes a defect in ordered-step DAG mapping or turbo target-file counting.
- Not fixed: n/a because no consulted trap applies.

<!-- Decision Gate: [state_persistence] -> (Recommended) Persist to .sdw/state/{runId}.state.json -->
```

## Already-Satisfied Advisory

Non-blocking signals that this pending specification may already be satisfied by earlier work:

- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Current state sdw-run executes exactly one specification through an eight-step, state-backed pipeline, from ingestion and refinement through implementation, scoring, delivery, review, and pull-request shipping. Step 1 resolves the project root, creates isolated run state under .sdw/state/{runId}.state.json , activates
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Prefix Feature --- --- 00001 SDW Implement Orchestrator Skill 00004 Rename sdw-implement to sdw-orch (sdw-orchestrator) 00005 SDW Orchestrator Multi-Spec Batch Execution 00010 SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees 00013 SDW Orchestrator Refinement Step & Pre-
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-general.md] area:general: Current state general collects cross-cutting execution controls that no single sdw- skill token owns: branching, specification metadata, test discipline, quality evaluation, harness dispatch, and model configuration. Branching is configuration-driven: presets and lanes model trunk-based, Git Flow, and environment-lane
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-general.md] area:general: Prefix Feature --- --- 00027 LLM-Judge Conformance Scoring 00040 SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync 00041 Versioned spec files for creation, editing, and drift repair 00042 Reduce repeated full test suite runs during task implementation 00063 Orchestrator checkpoint commits
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-batch.md] area:sdw-batch: Current state sdw-batch coordinates a queue of specifications by delegating each item to sdw-run as an independent single-specification run; the batch only queues, waits, and records outcomes. run <specPath...> validates every specification path before creating anything, then writes the queue manifest at .sdw/state/bat
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-batch.md] area:sdw-batch: Prefix Feature --- --- 00039 SDW Batch Skill — Multi-Spec Queue Delegating to Single sdw-orch Runs 00046 Unattended Batch Retro Follow-Up — Queued Specs From Retrospective Candidates 00095 fix: sdw-batch shall await pull-request convergence and merge before starting the next queued spec 00107 Retro RETRO-001: sdw-batch
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-scm.md] area:scm: Current state scm is the explicit source-control surface: one configured provider drives GitHub or Azure DevOps operations, repository automation runs through GitHub Actions, and imported tracker items close through the delivering pull request. scmProvider in .sdw/config.json selects the active provider ( github or azu
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-scm.md] area:scm: Prefix Feature --- --- 00011 GitHub Actions Integration — CI, Agentic Code Review, and Skills Distribution 00012 SCM Provider Selection — Explicit GitHub/Azure DevOps Routing with Safe Disable 00051 issue linkage: imported SCM issues close automatically when the implementing pull request references the source item id 0
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: Current state sdw-spec owns the specification lifecycle: authoring, validation, registry synchronization, status transitions, import, archival, and drift repair. init bootstraps {specsDir}/index.specs.md ; list shows registered specifications with statuses and validation health; sync reconciles the registry against on-
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: Prefix Feature --- --- 00002 SDW Spec Management Skill 00038 SDW Spec Drift Repair 00077 Bugfix Specification Type and Router Intent Support 00082 sdw-spec: index.specs.md round-trip corrupts rows when a spec title contains a pipe (parse ignores escaped pipes) 00131 sdw-spec import: synthesized acceptance criteria are
