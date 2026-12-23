# Step 3 Artifact: DAG Plan

- **Specification Slug:** 00176-us-266-perf-sdw-run-sdw-batch-map-order
- **Run ID:** run-1797451634455-00176-us-266-perf-sdw-run-sdw-
- **Step:** 3 (DAG Generation)
- **Status:** completed
- **Exec Mode:** sequential
- **Fallback Reason:** no-worktrees
- **Generated At:** 2026-12-16T20:07:31.640Z

## Complexity Analysis

- **Level:** complex
- **Acceptance Criteria Count:** 8
- **Detected Touchpoints:** cli, state, vcs, pr, ui

## Task Decomposition

| Task ID | Title | Dependencies | Covered ACs | Target Files |
|---|---|---|---|---|
| task-1-test | 00176-us-266-perf-sdw-run-sdw-batch-map-order — Test Authoring (Core Logic & Foundation) | none | AC1, AC2 | `tests/sdw_dag_spec_named_target_files.test.cjs`<br>`tests/sdw_dag_target_files.test.cjs`<br>`tests/sdw_batch_turbo.test.cjs`<br>`tests/sdw_run_turbo.test.cjs`<br>`tests/sdw_dag_ordered_steps.test.cjs`<br>`tests/sdw_site.test.cjs`<br>`tests/sdw_site_interactions.test.cjs` |
| task-1-impl | 00176-us-266-perf-sdw-run-sdw-batch-map-order — Core Logic & Foundation | task-1-test | AC1, AC2 | `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs`<br>`docs/index.html`<br>`skills/sdw-batch/scripts/batch_queue.cjs`<br>`.sdw/config.json`<br>`skills/sdw-run/scripts/dag_planner.cjs` |
| task-2-test | 00176-us-266-perf-sdw-run-sdw-batch-map-order — Test Authoring (Workflows & Integration) | task-1-impl | AC3, AC4 | `tests/sdw_dag_spec_named_target_files.test.cjs`<br>`tests/sdw_dag_target_files.test.cjs`<br>`tests/sdw_batch_turbo.test.cjs`<br>`tests/sdw_run_turbo.test.cjs`<br>`tests/sdw_dag_ordered_steps.test.cjs`<br>`tests/sdw_site.test.cjs`<br>`tests/sdw_site_interactions.test.cjs` |
| task-2-impl | 00176-us-266-perf-sdw-run-sdw-batch-map-order — Workflows & Integration | task-2-test | AC3, AC4 | `skills/sdw-run/scripts/sdw_run.cjs`<br>`skills/sdw-batch/references/batch_protocol.md`<br>`skills/sdw-run/references/orchestrator_protocol.md`<br>`skills/sdw-config/references/config_spec.md`<br>`skills/sdw-batch/SKILL.md` |
| task-3-test | 00176-us-266-perf-sdw-run-sdw-batch-map-order — Test Authoring (Task 3) | task-2-impl | AC5, AC6 | `tests/sdw_dag_spec_named_target_files.test.cjs`<br>`tests/sdw_dag_target_files.test.cjs`<br>`tests/sdw_batch_turbo.test.cjs`<br>`tests/sdw_run_turbo.test.cjs`<br>`tests/sdw_dag_ordered_steps.test.cjs`<br>`tests/sdw_site.test.cjs`<br>`tests/sdw_site_interactions.test.cjs` |
| task-3-impl | 00176-us-266-perf-sdw-run-sdw-batch-map-order — Task 3 | task-3-test | AC5, AC6 | `skills/sdw-run/SKILL.md`<br>`skills/sdw-config/scripts/sdw_config.cjs`<br>`.sdw/specs/00175-us-265-feat-sdw-ship-pr-include-a-spec.md`<br>`scripts/build-site.cjs`<br>`skills/sdw-run/scripts/spec_grilling.cjs` |
| task-4-test | 00176-us-266-perf-sdw-run-sdw-batch-map-order — Test Authoring (Task 4) | task-3-impl | AC7, AC8 | `tests/sdw_dag_spec_named_target_files.test.cjs`<br>`tests/sdw_dag_target_files.test.cjs`<br>`tests/sdw_batch_turbo.test.cjs`<br>`tests/sdw_run_turbo.test.cjs`<br>`tests/sdw_dag_ordered_steps.test.cjs`<br>`tests/sdw_site.test.cjs`<br>`tests/sdw_site_interactions.test.cjs` |
| task-4-impl | 00176-us-266-perf-sdw-run-sdw-batch-map-order — Task 4 | task-4-test | AC7, AC8 | `skills/sdw-rules/scripts/sdw_rules.cjs`<br>`skills/sdw-spec/scripts/validate_spec.cjs`<br>`.sdw/specs/00176-us-266-perf-sdw-run-sdw-batch-map-order.md` |

## Exact Files Coverage

n/a: no Exact files declared

## Task Context Prompts

### Context Prompt: `00176-task-1-test` — 00176-us-266-perf-sdw-run-sdw-batch-map-order — Test Authoring (Core Logic & Foundation)

```markdown
You are authoring tests for Task 1 of "00176-us-266-perf-sdw-run-sdw-batch-map-order". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: When the Step 3 DAG planner reads a specification whose ordered steps name concrete target files not covered by any acceptance criterion, the system shall create a task unit assigning those files and the ordered-step deliverable before Step 4 dispatch.
- AC2: If an ordered-step deliverable cannot be assigned to a DAG task unit, then the system shall fail Step 3 with an explicit `unmapped-ordered-step` decomposition notice naming the step number and deliverable.

Architectural Approach:
Make the `sdw-run` Step 3 DAG planner account for ordered-step deliverables and make the `sdw-batch` turbo auto decision count only declared target files. Ordered-step deliverables that name concrete target files (docs, references, generated assets) become a DAG task unit when no acceptance criterion covers them, or Step 3 stops with an explicit `unmapped-ordered-step` decomposition notice. Turbo auto counts only the files the specification declares as targets, so a one-script-plus-one-test change fits under the default target-file guardrail while over-limit multi-subsystem specifications still take the full path.

Test Plan:
Ordered step names documentation files but no acceptance criterion mentions them: expect a task unit covering those files and a coverage entry, never a silent drop.
```

### Context Prompt: `00176-task-1-impl` — 00176-us-266-perf-sdw-run-sdw-batch-map-order — Core Logic & Foundation

```markdown
You are implementing Task 1 for "00176-us-266-perf-sdw-run-sdw-batch-map-order". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC1: When the Step 3 DAG planner reads a specification whose ordered steps name concrete target files not covered by any acceptance criterion, the system shall create a task unit assigning those files and the ordered-step deliverable before Step 4 dispatch.
- AC2: If an ordered-step deliverable cannot be assigned to a DAG task unit, then the system shall fail Step 3 with an explicit `unmapped-ordered-step` decomposition notice naming the step number and deliverable.

Architectural Approach:
Make the `sdw-run` Step 3 DAG planner account for ordered-step deliverables and make the `sdw-batch` turbo auto decision count only declared target files. Ordered-step deliverables that name concrete target files (docs, references, generated assets) become a DAG task unit when no acceptance criterion covers them, or Step 3 stops with an explicit `unmapped-ordered-step` decomposition notice. Turbo auto counts only the files the specification declares as targets, so a one-script-plus-one-test change fits under the default target-file guardrail while over-limit multi-subsystem specifications still take the full path.

Test Plan:
Ordered step names documentation files but no acceptance criterion mentions them: expect a task unit covering those files and a coverage entry, never a silent drop.
```

### Context Prompt: `00176-task-2-test` — 00176-us-266-perf-sdw-run-sdw-batch-map-order — Test Authoring (Workflows & Integration)

```markdown
You are authoring tests for Task 2 of "00176-us-266-perf-sdw-run-sdw-batch-map-order". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC3: The Step 3 plan output shall record ordered-step coverage mapping each ordered step to its covering task or its `unmapped-ordered-step` notice so judge scoring and Step 7 review are not the first detectors of an uncovered ordered step.
- AC4: When computing the turbo auto target-file count, the system shall count only declared target files required by acceptance criteria, ordered-step deliverables, declared new files, and exact-file declarations.

Architectural Approach:
Make the `sdw-run` Step 3 DAG planner account for ordered-step deliverables and make the `sdw-batch` turbo auto decision count only declared target files. Ordered-step deliverables that name concrete target files (docs, references, generated assets) become a DAG task unit when no acceptance criterion covers them, or Step 3 stops with an explicit `unmapped-ordered-step` decomposition notice. Turbo auto counts only the files the specification declares as targets, so a one-script-plus-one-test change fits under the default target-file guardrail while over-limit multi-subsystem specifications still take the full path.

Test Plan:
Ordered step names documentation files but no acceptance criterion mentions them: expect a task unit covering those files and a coverage entry, never a silent drop.
```

### Context Prompt: `00176-task-2-impl` — 00176-us-266-perf-sdw-run-sdw-batch-map-order — Workflows & Integration

```markdown
You are implementing Task 2 for "00176-us-266-perf-sdw-run-sdw-batch-map-order". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC3: The Step 3 plan output shall record ordered-step coverage mapping each ordered step to its covering task or its `unmapped-ordered-step` notice so judge scoring and Step 7 review are not the first detectors of an uncovered ordered step.
- AC4: When computing the turbo auto target-file count, the system shall count only declared target files required by acceptance criteria, ordered-step deliverables, declared new files, and exact-file declarations.

Architectural Approach:
Make the `sdw-run` Step 3 DAG planner account for ordered-step deliverables and make the `sdw-batch` turbo auto decision count only declared target files. Ordered-step deliverables that name concrete target files (docs, references, generated assets) become a DAG task unit when no acceptance criterion covers them, or Step 3 stops with an explicit `unmapped-ordered-step` decomposition notice. Turbo auto counts only the files the specification declares as targets, so a one-script-plus-one-test change fits under the default target-file guardrail while over-limit multi-subsystem specifications still take the full path.

Test Plan:
Ordered step names documentation files but no acceptance criterion mentions them: expect a task unit covering those files and a coverage entry, never a silent drop.
```

### Context Prompt: `00176-task-3-test` — 00176-us-266-perf-sdw-run-sdw-batch-map-order — Test Authoring (Task 3)

```markdown
You are authoring tests for Task 3 of "00176-us-266-perf-sdw-run-sdw-batch-map-order". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC5: The turbo auto target-file count shall exclude validation-command arguments, regeneration script paths, and the specification file itself unless they are declared target files.
- AC6: When the batch auto decision and the Step 3 turbo guardrail resolve target files for the same specification, the system shall use the same declared target-file count so a turbo-eligible item does not fall back to full at Step 3.

Architectural Approach:
Make the `sdw-run` Step 3 DAG planner account for ordered-step deliverables and make the `sdw-batch` turbo auto decision count only declared target files. Ordered-step deliverables that name concrete target files (docs, references, generated assets) become a DAG task unit when no acceptance criterion covers them, or Step 3 stops with an explicit `unmapped-ordered-step` decomposition notice. Turbo auto counts only the files the specification declares as targets, so a one-script-plus-one-test change fits under the default target-file guardrail while over-limit multi-subsystem specifications still take the full path.

Test Plan:
Ordered step names documentation files but no acceptance criterion mentions them: expect a task unit covering those files and a coverage entry, never a silent drop.
```

### Context Prompt: `00176-task-3-impl` — 00176-us-266-perf-sdw-run-sdw-batch-map-order — Task 3

```markdown
You are implementing Task 3 for "00176-us-266-perf-sdw-run-sdw-batch-map-order". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC5: The turbo auto target-file count shall exclude validation-command arguments, regeneration script paths, and the specification file itself unless they are declared target files.
- AC6: When the batch auto decision and the Step 3 turbo guardrail resolve target files for the same specification, the system shall use the same declared target-file count so a turbo-eligible item does not fall back to full at Step 3.

Architectural Approach:
Make the `sdw-run` Step 3 DAG planner account for ordered-step deliverables and make the `sdw-batch` turbo auto decision count only declared target files. Ordered-step deliverables that name concrete target files (docs, references, generated assets) become a DAG task unit when no acceptance criterion covers them, or Step 3 stops with an explicit `unmapped-ordered-step` decomposition notice. Turbo auto counts only the files the specification declares as targets, so a one-script-plus-one-test change fits under the default target-file guardrail while over-limit multi-subsystem specifications still take the full path.

Test Plan:
Ordered step names documentation files but no acceptance criterion mentions them: expect a task unit covering those files and a coverage entry, never a silent drop.
```

### Context Prompt: `00176-task-4-test` — 00176-us-266-perf-sdw-run-sdw-batch-map-order — Test Authoring (Task 4)

```markdown
You are authoring tests for Task 4 of "00176-us-266-perf-sdw-run-sdw-batch-map-order". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC7: If a multi-subsystem specification's declared target-file count exceeds `turboGuardrailMaxTargetFiles`, then the turbo auto decision shall keep the item on the full path.
- AC8: The test suite shall pin the spec 00175 shape with a six-criterion specification whose ordered documentation steps yield covering DAG tasks and a one-script-plus-one-test specification whose validation commands name site tests and scripts remains turbo-eligible under the default guardrail.

Architectural Approach:
Make the `sdw-run` Step 3 DAG planner account for ordered-step deliverables and make the `sdw-batch` turbo auto decision count only declared target files. Ordered-step deliverables that name concrete target files (docs, references, generated assets) become a DAG task unit when no acceptance criterion covers them, or Step 3 stops with an explicit `unmapped-ordered-step` decomposition notice. Turbo auto counts only the files the specification declares as targets, so a one-script-plus-one-test change fits under the default target-file guardrail while over-limit multi-subsystem specifications still take the full path.

Test Plan:
Ordered step names documentation files but no acceptance criterion mentions them: expect a task unit covering those files and a coverage entry, never a silent drop.
```

### Context Prompt: `00176-task-4-impl` — 00176-us-266-perf-sdw-run-sdw-batch-map-order — Task 4

```markdown
You are implementing Task 4 for "00176-us-266-perf-sdw-run-sdw-batch-map-order". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC7: If a multi-subsystem specification's declared target-file count exceeds `turboGuardrailMaxTargetFiles`, then the turbo auto decision shall keep the item on the full path.
- AC8: The test suite shall pin the spec 00175 shape with a six-criterion specification whose ordered documentation steps yield covering DAG tasks and a one-script-plus-one-test specification whose validation commands name site tests and scripts remains turbo-eligible under the default guardrail.

Architectural Approach:
Make the `sdw-run` Step 3 DAG planner account for ordered-step deliverables and make the `sdw-batch` turbo auto decision count only declared target files. Ordered-step deliverables that name concrete target files (docs, references, generated assets) become a DAG task unit when no acceptance criterion covers them, or Step 3 stops with an explicit `unmapped-ordered-step` decomposition notice. Turbo auto counts only the files the specification declares as targets, so a one-script-plus-one-test change fits under the default target-file guardrail while over-limit multi-subsystem specifications still take the full path.

Test Plan:
Ordered step names documentation files but no acceptance criterion mentions them: expect a task unit covering those files and a coverage entry, never a silent drop.
```

