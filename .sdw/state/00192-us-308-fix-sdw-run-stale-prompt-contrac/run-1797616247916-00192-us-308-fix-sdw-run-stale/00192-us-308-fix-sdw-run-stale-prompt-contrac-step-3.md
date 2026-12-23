# Step 3 Artifact: DAG Plan

- **Specification Slug:** 00192-us-308-fix-sdw-run-stale-prompt-contrac
- **Run ID:** run-1797616247916-00192-us-308-fix-sdw-run-stale
- **Step:** 3 (DAG Generation)
- **Status:** completed
- **Exec Mode:** sequential
- **Fallback Reason:** no-worktrees
- **Generated At:** 2026-12-18T17:50:56.378Z

## Complexity Analysis

- **Level:** standard
- **Acceptance Criteria Count:** 5
- **Detected Touchpoints:** cli, state, vcs, pr, ui

## Task Decomposition

| Task ID | Title | Dependencies | Covered ACs | Target Files |
|---|---|---|---|---|
| task-1-test | 00192-us-308-fix-sdw-run-stale-prompt-contrac — Test Authoring (Core Logic & Foundation) | none | AC1, AC2, AC3 | `tests/sdw_step_artifacts.test.cjs`<br>`tests/sdw_run_implementation.test.cjs` |
| task-1-impl | 00192-us-308-fix-sdw-run-stale-prompt-contrac — Core Logic & Foundation | task-1-test | AC1, AC2, AC3 | `skills/sdw-run/scripts/implementation_runner.cjs`<br>`skills/sdw-run/scripts/sdw_run.cjs`<br>`skills/sdw-spec/scripts/validate_spec.cjs` |
| task-2-test | 00192-us-308-fix-sdw-run-stale-prompt-contrac — Test Authoring (Workflows & Integration) | task-1-impl | AC4, AC5 | `tests/sdw_step_artifacts.test.cjs`<br>`tests/sdw_run_implementation.test.cjs` |
| task-2-impl | 00192-us-308-fix-sdw-run-stale-prompt-contrac — Workflows & Integration | task-2-test | AC4, AC5 | `skills/sdw-run/scripts/implementation_runner.cjs`<br>`skills/sdw-run/scripts/sdw_run.cjs`<br>`skills/sdw-spec/scripts/validate_spec.cjs` |

## Exact Files Coverage

n/a: no Exact files declared

## Task Context Prompts

### Context Prompt: `00192-task-1-test` — 00192-us-308-fix-sdw-run-stale-prompt-contrac — Test Authoring (Core Logic & Foundation)

```markdown
You are authoring tests for Task 1 of "00192-us-308-fix-sdw-run-stale-prompt-contrac". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: When the orchestrator dispatches a task, the system shall select candidate test files under `tests/` that reference by basename a non-test file changed since the run base commit, excluding files inside the dispatched task fence and files already changed since the base commit, sorted deterministically.
- AC2: When between 1 and 10 candidates are selected, the orchestrator shall run them with `node --test` before dispatch and record failures in the envelope `outOfFenceTestReferences` field naming the file and failing test names, without blocking dispatch.
- AC3: When more than 10 candidates are selected, the orchestrator shall record each candidate as skipped without running it at dispatch, and dispatch shall proceed.

Architectural Approach:
Before a task is dispatched, the orchestrator surfaces test files outside the task fence that already fail against earlier checkpoints on the branch, so stale assertions are reconciled by the host before a worker burns a round-trip discovering them.

Test Plan:
Probe child process crashes or times out: recorded as `probe-error` warning (AC4); dispatch proceeds and the worker still owns its in-fence verification.
```

### Context Prompt: `00192-task-1-impl` — 00192-us-308-fix-sdw-run-stale-prompt-contrac — Core Logic & Foundation

```markdown
You are implementing Task 1 for "00192-us-308-fix-sdw-run-stale-prompt-contrac". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC1: When the orchestrator dispatches a task, the system shall select candidate test files under `tests/` that reference by basename a non-test file changed since the run base commit, excluding files inside the dispatched task fence and files already changed since the base commit, sorted deterministically.
- AC2: When between 1 and 10 candidates are selected, the orchestrator shall run them with `node --test` before dispatch and record failures in the envelope `outOfFenceTestReferences` field naming the file and failing test names, without blocking dispatch.
- AC3: When more than 10 candidates are selected, the orchestrator shall record each candidate as skipped without running it at dispatch, and dispatch shall proceed.

Architectural Approach:
Before a task is dispatched, the orchestrator surfaces test files outside the task fence that already fail against earlier checkpoints on the branch, so stale assertions are reconciled by the host before a worker burns a round-trip discovering them.

Test Plan:
Probe child process crashes or times out: recorded as `probe-error` warning (AC4); dispatch proceeds and the worker still owns its in-fence verification.
```

### Context Prompt: `00192-task-2-test` — 00192-us-308-fix-sdw-run-stale-prompt-contrac — Test Authoring (Workflows & Integration)

```markdown
You are authoring tests for Task 2 of "00192-us-308-fix-sdw-run-stale-prompt-contrac". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC4: When no candidates are selected or the probe cannot run, the orchestrator shall proceed with dispatch unchanged, with probe errors recorded as warnings and never raised as dispatch failures.
- AC5: The full `npm test` suite shall pass on Node 22.

Architectural Approach:
Before a task is dispatched, the orchestrator surfaces test files outside the task fence that already fail against earlier checkpoints on the branch, so stale assertions are reconciled by the host before a worker burns a round-trip discovering them.

Test Plan:
Probe child process crashes or times out: recorded as `probe-error` warning (AC4); dispatch proceeds and the worker still owns its in-fence verification.
```

### Context Prompt: `00192-task-2-impl` — 00192-us-308-fix-sdw-run-stale-prompt-contrac — Workflows & Integration

```markdown
You are implementing Task 2 for "00192-us-308-fix-sdw-run-stale-prompt-contrac". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC4: When no candidates are selected or the probe cannot run, the orchestrator shall proceed with dispatch unchanged, with probe errors recorded as warnings and never raised as dispatch failures.
- AC5: The full `npm test` suite shall pass on Node 22.

Architectural Approach:
Before a task is dispatched, the orchestrator surfaces test files outside the task fence that already fail against earlier checkpoints on the branch, so stale assertions are reconciled by the host before a worker burns a round-trip discovering them.

Test Plan:
Probe child process crashes or times out: recorded as `probe-error` warning (AC4); dispatch proceeds and the worker still owns its in-fence verification.
```

