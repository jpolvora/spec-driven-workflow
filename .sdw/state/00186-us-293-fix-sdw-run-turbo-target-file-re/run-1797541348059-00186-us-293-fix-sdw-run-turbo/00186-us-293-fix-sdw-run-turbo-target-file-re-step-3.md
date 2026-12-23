# Step 3 Artifact: DAG Plan

- **Specification Slug:** 00186-us-293-fix-sdw-run-turbo-target-file-re
- **Run ID:** run-1797541348059-00186-us-293-fix-sdw-run-turbo
- **Step:** 3 (DAG Generation)
- **Status:** completed
- **Exec Mode:** sequential
- **Fallback Reason:** no-worktrees
- **Generated At:** 2026-12-17T21:02:37.486Z

## Complexity Analysis

- **Level:** low
- **Acceptance Criteria Count:** 4
- **Detected Touchpoints:** cli, state, vcs, pr, ui

## Task Decomposition

| Task ID | Title | Dependencies | Covered ACs | Target Files |
|---|---|---|---|---|
| task-1-test | Author Tests for 00186-us-293-fix-sdw-run-turbo-target-file-re | none | AC1, AC2, AC3, AC4 | `tests/sdw_run_turbo.test.cjs`<br>`tests/sdw_run_runtime.test.cjs` |
| task-1-impl | Implement 00186-us-293-fix-sdw-run-turbo-target-file-re | task-1-test | AC1, AC2, AC3, AC4 | `.sdw/config.json`<br>`skills/sdw-run/scripts/dag_planner.cjs`<br>`skills/sdw-run/scripts/sdw_run.cjs`<br>`skills/sdw-run/references/orchestrator_protocol.md`<br>`skills/sdw-spec/scripts/validate_spec.cjs` |

## Exact Files Coverage

n/a: no Exact files declared

## Ordered-step Coverage

| Step | Covering Task | Reason |
|---|---|---|
| 1 | task-1-impl | - |
| 2 | task-1-impl | - |

## Task Context Prompts

### Context Prompt: `00186-task-1-test` — Author Tests for 00186-us-293-fix-sdw-run-turbo-target-file-re

```markdown
You are authoring tests for the feature "00186-us-293-fix-sdw-run-turbo-target-file-re". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: When a turbo specification declares files in its Exact files and symbols list, the system shall include every declared file in the synthetic task `targetFiles` write set.
- AC2: When turbo evidence changes only files inside the corrected write set, the system shall accept the task finish without any host correction of run state.
- AC3: When a turbo specification declares no Exact files, the system shall resolve target files exactly as it does today.
- AC4: When batch preflight counts declared targets for a specification, the system shall report the same count Step 3 records for the turbo guardrail.

Architectural Approach:
A turbo task shall treat every file its specification declares under Exact files and symbols as a declared target, so the task write set and the turbo guardrail count match the files the specification actually names.

Test Plan:
Specification declares Exact files but the worker edits an undeclared production file: expect the existing write-set rejection naming that file.
```

### Context Prompt: `00186-task-1-impl` — Implement 00186-us-293-fix-sdw-run-turbo-target-file-re

```markdown
You are implementing the feature "00186-us-293-fix-sdw-run-turbo-target-file-re". Satisfy the existing test suite for the following acceptance criteria without modifying test files:
- AC1: When a turbo specification declares files in its Exact files and symbols list, the system shall include every declared file in the synthetic task `targetFiles` write set.
- AC2: When turbo evidence changes only files inside the corrected write set, the system shall accept the task finish without any host correction of run state.
- AC3: When a turbo specification declares no Exact files, the system shall resolve target files exactly as it does today.
- AC4: When batch preflight counts declared targets for a specification, the system shall report the same count Step 3 records for the turbo guardrail.

Architectural Approach:
A turbo task shall treat every file its specification declares under Exact files and symbols as a declared target, so the task write set and the turbo guardrail count match the files the specification actually names.

Test Plan:
Specification declares Exact files but the worker edits an undeclared production file: expect the existing write-set rejection naming that file.
```

