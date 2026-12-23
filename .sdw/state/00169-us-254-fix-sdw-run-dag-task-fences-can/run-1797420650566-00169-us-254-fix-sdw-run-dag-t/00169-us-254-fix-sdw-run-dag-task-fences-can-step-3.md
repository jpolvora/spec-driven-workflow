# Step 3 Artifact: DAG Plan

- **Specification Slug:** 00169-us-254-fix-sdw-run-dag-task-fences-can
- **Run ID:** run-1797420650566-00169-us-254-fix-sdw-run-dag-t
- **Step:** 3 (DAG Generation)
- **Status:** completed
- **Generated At:** 2026-12-16T11:30:51.542Z

## Complexity Analysis

- **Level:** standard
- **Acceptance Criteria Count:** 5
- **Detected Touchpoints:** cli, state, vcs, pr, ui

## Task Decomposition

| Task ID | Title | Dependencies | Covered ACs | Target Files |
|---|---|---|---|---|
| task-1-test | 00169-us-254-fix-sdw-run-dag-task-fences-can — Test Authoring (Core Logic & Foundation) | none | AC1, AC2, AC3 | `tests/sdw_dag_target_files.test.cjs`<br>`tests/sdw_dag_spec_named_target_files.test.cjs`<br>`tests/sdw_dag_micro.test.cjs`<br>`tests/sdw_00162_dag_chunk_and_config_check.test.cjs`<br>`tests/sdw_review_fix_fence_regression_tests.test.cjs`<br>`tests/sdw_run_evidence_schema.test.cjs`<br>`tests/sdw_task2_gates.test.cjs`<br>`tests/sdw_00169_write_set_coverage.test.cjs`<br>`tests/sdw_00169_task_write_set.test.cjs` |
| task-1-impl | 00169-us-254-fix-sdw-run-dag-task-fences-can — Core Logic & Foundation | task-1-test | AC1, AC2, AC3 | `.sdw/config.json`<br>`skills/sdw-run/templates/fixer-scope-fence.md`<br>`skills/sdw-run/templates/implementation-rules.md`<br>`skills/sdw-run/templates/test-author-instructions.md`<br>`skills/sdw-run/scripts/implementation_runner.cjs`<br>`skills/sdw-run/scripts/review_evaluator.cjs`<br>`skills/sdw-run/scripts/dag_planner.cjs`<br>`skills/sdw-run/scripts/artifact_writer.cjs`<br>`skills/sdw-run/scripts/sdw_run.cjs`<br>`skills/sdw-run/scripts/evidence_validator.cjs`<br>`skills/sdw-run/references/orchestrator_protocol.md`<br>`.sdw/specs/00159-us-232-feat-config-make-turbo-size-guar.md`<br>`skills/sdw-rules/scripts/sdw_rules.cjs`<br>`skills/sdw-spec/scripts/validate_spec.cjs`<br>`.sdw/specs/00169-us-254-fix-sdw-run-dag-task-fences-can.md`<br>`skills/sdw-memory/scripts/sdw_memory.cjs`<br>`.sdw/specs/constitution/area-sdw-run.md`<br>`.sdw/specs/constitution/area-general.md` |
| task-2-test | 00169-us-254-fix-sdw-run-dag-task-fences-can — Test Authoring (Workflows & Integration) | task-1-impl | AC4, AC5 | `tests/sdw_dag_target_files.test.cjs`<br>`tests/sdw_dag_spec_named_target_files.test.cjs`<br>`tests/sdw_dag_micro.test.cjs`<br>`tests/sdw_00162_dag_chunk_and_config_check.test.cjs`<br>`tests/sdw_review_fix_fence_regression_tests.test.cjs`<br>`tests/sdw_run_evidence_schema.test.cjs`<br>`tests/sdw_task2_gates.test.cjs`<br>`tests/sdw_00169_write_set_coverage.test.cjs`<br>`tests/sdw_00169_task_write_set.test.cjs` |
| task-2-impl | 00169-us-254-fix-sdw-run-dag-task-fences-can — Workflows & Integration | task-2-test | AC4, AC5 | `.sdw/config.json`<br>`skills/sdw-run/templates/fixer-scope-fence.md`<br>`skills/sdw-run/templates/implementation-rules.md`<br>`skills/sdw-run/templates/test-author-instructions.md`<br>`skills/sdw-run/scripts/implementation_runner.cjs`<br>`skills/sdw-run/scripts/review_evaluator.cjs`<br>`skills/sdw-run/scripts/dag_planner.cjs`<br>`skills/sdw-run/scripts/artifact_writer.cjs`<br>`skills/sdw-run/scripts/sdw_run.cjs`<br>`skills/sdw-run/scripts/evidence_validator.cjs`<br>`skills/sdw-run/references/orchestrator_protocol.md`<br>`.sdw/specs/00159-us-232-feat-config-make-turbo-size-guar.md`<br>`skills/sdw-rules/scripts/sdw_rules.cjs`<br>`skills/sdw-spec/scripts/validate_spec.cjs`<br>`.sdw/specs/00169-us-254-fix-sdw-run-dag-task-fences-can.md`<br>`skills/sdw-memory/scripts/sdw_memory.cjs`<br>`.sdw/specs/constitution/area-sdw-run.md`<br>`.sdw/specs/constitution/area-general.md` |

## Task Context Prompts

### Context Prompt: `00169-task-1-test` — 00169-us-254-fix-sdw-run-dag-task-fences-can — Test Authoring (Core Logic & Foundation)

```markdown
You are authoring tests for Task 1 of "00169-us-254-fix-sdw-run-dag-task-fences-can". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: The sdw-run task and fixer prompts shall state the write-fence rule (read any project file, write only files in the task write set) with role segregation preserved, and shall contain no language presenting the fence as a read or territory restriction.
- AC2: When Step 3 DAG generation finishes for a specification whose Exact files include a sync-owed template or config path, the system shall assign that path to at least one task write set, record it waived with a reason, or refuse Step 3 or record a blocking advisory surfaced at task dispatch.
- AC3: When an implementation task finishes, the system shall reject a filesChanged entry outside the task write set and shall flag each Exact-files path inside the write set that the evidence neither changed nor waived.

Architectural Approach:
Make the DAG task fence a write fence, and make write-set coverage of the specification's Exact files an explicit Step 3 decision, so a spec-required file can no longer fall out of every task's fence and surface only as a Step 4 full-suite failure.

Test Plan:
A specification lists `.sdw/config.json` in Exact files, no task write set contains it, and no waiver exists: expect Step 3 to fail (or to record the blocking advisory) naming the path, and expect no Step 4 dispatch that silently omits it.
```

### Context Prompt: `00169-task-1-impl` — 00169-us-254-fix-sdw-run-dag-task-fences-can — Core Logic & Foundation

```markdown
You are implementing Task 1 for "00169-us-254-fix-sdw-run-dag-task-fences-can". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC1: The sdw-run task and fixer prompts shall state the write-fence rule (read any project file, write only files in the task write set) with role segregation preserved, and shall contain no language presenting the fence as a read or territory restriction.
- AC2: When Step 3 DAG generation finishes for a specification whose Exact files include a sync-owed template or config path, the system shall assign that path to at least one task write set, record it waived with a reason, or refuse Step 3 or record a blocking advisory surfaced at task dispatch.
- AC3: When an implementation task finishes, the system shall reject a filesChanged entry outside the task write set and shall flag each Exact-files path inside the write set that the evidence neither changed nor waived.

Architectural Approach:
Make the DAG task fence a write fence, and make write-set coverage of the specification's Exact files an explicit Step 3 decision, so a spec-required file can no longer fall out of every task's fence and surface only as a Step 4 full-suite failure.

Test Plan:
A specification lists `.sdw/config.json` in Exact files, no task write set contains it, and no waiver exists: expect Step 3 to fail (or to record the blocking advisory) naming the path, and expect no Step 4 dispatch that silently omits it.
```

### Context Prompt: `00169-task-2-test` — 00169-us-254-fix-sdw-run-dag-task-fences-can — Test Authoring (Workflows & Integration)

```markdown
You are authoring tests for Task 2 of "00169-us-254-fix-sdw-run-dag-task-fences-can". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC4: When a fixture specification mirroring 00162 is planned, the system shall produce DAG tasks whose write sets cover `.sdw/config.json` and shall keep the complete-coverage happy path passing.
- AC5: The sdw-run system shall keep existing DAG and task-finish test expectations unchanged and pass the full npm test suite on Node 22.

Architectural Approach:
Make the DAG task fence a write fence, and make write-set coverage of the specification's Exact files an explicit Step 3 decision, so a spec-required file can no longer fall out of every task's fence and surface only as a Step 4 full-suite failure.

Test Plan:
A specification lists `.sdw/config.json` in Exact files, no task write set contains it, and no waiver exists: expect Step 3 to fail (or to record the blocking advisory) naming the path, and expect no Step 4 dispatch that silently omits it.
```

### Context Prompt: `00169-task-2-impl` — 00169-us-254-fix-sdw-run-dag-task-fences-can — Workflows & Integration

```markdown
You are implementing Task 2 for "00169-us-254-fix-sdw-run-dag-task-fences-can". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC4: When a fixture specification mirroring 00162 is planned, the system shall produce DAG tasks whose write sets cover `.sdw/config.json` and shall keep the complete-coverage happy path passing.
- AC5: The sdw-run system shall keep existing DAG and task-finish test expectations unchanged and pass the full npm test suite on Node 22.

Architectural Approach:
Make the DAG task fence a write fence, and make write-set coverage of the specification's Exact files an explicit Step 3 decision, so a spec-required file can no longer fall out of every task's fence and surface only as a Step 4 full-suite failure.

Test Plan:
A specification lists `.sdw/config.json` in Exact files, no task write set contains it, and no waiver exists: expect Step 3 to fail (or to record the blocking advisory) naming the path, and expect no Step 4 dispatch that silently omits it.
```

