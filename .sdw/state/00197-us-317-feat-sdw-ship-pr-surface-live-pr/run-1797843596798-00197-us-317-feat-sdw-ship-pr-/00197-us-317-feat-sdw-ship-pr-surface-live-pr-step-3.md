# Step 3 Artifact: DAG Plan

- **Specification Slug:** 00197-us-317-feat-sdw-ship-pr-surface-live-pr
- **Run ID:** run-1797843596798-00197-us-317-feat-sdw-ship-pr-
- **Step:** 3 (DAG Generation)
- **Status:** completed
- **Exec Mode:** sequential
- **Fallback Reason:** no-worktrees
- **Generated At:** 2026-12-21T09:00:14.468Z

## Complexity Analysis

- **Level:** complex
- **Acceptance Criteria Count:** 11
- **Detected Touchpoints:** cli, state, vcs, pr, ui

## Task Decomposition

| Task ID | Title | Dependencies | Covered ACs | Target Files |
|---|---|---|---|---|
| task-1-test | 00197-us-317-feat-sdw-ship-pr-surface-live-pr — Test Authoring (Core Logic & Foundation) | none | AC1, AC2, AC3, AC4 | `tests/sdw_ship_pr_wait_progress.test.cjs`<br>`tests/sdw_ship_pr.test.cjs`<br>`tests/sdw_ship_pr_convergence_checks.test.cjs`<br>`tests/sdw_run_ack_prepare.test.cjs`<br>`tests/sdw_run_resume_review_pending.test.cjs`<br>`tests/sdw_00197_ship_pr_live_progress.test.cjs`<br>`tests/sdw_ship_pr_merge_settle.test.cjs` |
| task-1-impl | 00197-us-317-feat-sdw-ship-pr-surface-live-pr — Core Logic & Foundation | task-1-test | AC1, AC2, AC3, AC4 | `skills/sdw-run/scripts/sdw_run.cjs`<br>`skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs`<br>`skills/sdw-ship-pr/references/ship_protocol.md`<br>`skills/sdw-run/references/orchestrator_protocol.md`<br>`skills/sdw-code-review/scripts/sdw_code_review.cjs` |
| task-2-test | 00197-us-317-feat-sdw-ship-pr-surface-live-pr — Test Authoring (Workflows & Integration) | task-1-impl | AC5, AC6, AC7, AC8 | `tests/sdw_ship_pr_wait_progress.test.cjs`<br>`tests/sdw_ship_pr.test.cjs`<br>`tests/sdw_ship_pr_convergence_checks.test.cjs`<br>`tests/sdw_run_ack_prepare.test.cjs`<br>`tests/sdw_run_resume_review_pending.test.cjs`<br>`tests/sdw_00197_ship_pr_live_progress.test.cjs`<br>`tests/sdw_ship_pr_merge_settle.test.cjs` |
| task-2-impl | 00197-us-317-feat-sdw-ship-pr-surface-live-pr — Workflows & Integration | task-2-test | AC5, AC6, AC7, AC8 | `skills/sdw-fixer/scripts/sdw_fixer.cjs`<br>`skills/sdw-run/scripts/review_evaluator.cjs`<br>`skills/sdw-batch/scripts/batch_queue.cjs`<br>`skills/sdw-run/scripts/state_manager.cjs` |
| task-3-test | 00197-us-317-feat-sdw-ship-pr-surface-live-pr — Test Authoring (Task 3) | task-2-impl | AC9, AC10, AC11 | `tests/sdw_ship_pr_wait_progress.test.cjs`<br>`tests/sdw_ship_pr.test.cjs`<br>`tests/sdw_ship_pr_convergence_checks.test.cjs`<br>`tests/sdw_run_ack_prepare.test.cjs`<br>`tests/sdw_run_resume_review_pending.test.cjs`<br>`tests/sdw_00197_ship_pr_live_progress.test.cjs`<br>`tests/sdw_ship_pr_merge_settle.test.cjs` |
| task-3-impl | 00197-us-317-feat-sdw-ship-pr-surface-live-pr — Task 3 | task-3-test | AC9, AC10, AC11 | `skills/sdw-spec/scripts/validate_spec.cjs` |

## Exact Files Coverage

| Path | Assigning Tasks | Status | Waiver Reason |
|---|---|---|---|
| `skills/sdw-run/scripts/sdw_run.cjs` | task-1-impl | assigned | - |
| `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs` | task-1-impl | assigned | - |
| `skills/sdw-ship-pr/references/ship_protocol.md` | task-1-impl | assigned | - |
| `skills/sdw-run/references/orchestrator_protocol.md` | task-1-impl | assigned | - |
| `tests/sdw_00197_ship_pr_live_progress.test.cjs` | task-1-test, task-2-test, task-3-test | assigned | - |
| `tests/sdw_ship_pr_wait_progress.test.cjs` | task-1-test, task-2-test, task-3-test | assigned | - |
| `tests/sdw_ship_pr.test.cjs` | task-1-test, task-2-test, task-3-test | assigned | - |
| `tests/sdw_ship_pr_convergence_checks.test.cjs` | task-1-test, task-2-test, task-3-test | assigned | - |
| `tests/sdw_ship_pr_merge_settle.test.cjs` | task-1-test, task-2-test, task-3-test | assigned | - |
| `tests/sdw_run_ack_prepare.test.cjs` | task-1-test, task-2-test, task-3-test | assigned | - |
| `tests/sdw_run_resume_review_pending.test.cjs` | task-1-test, task-2-test, task-3-test | assigned | - |

## Task Context Prompts

### Context Prompt: `00197-task-1-test` — 00197-us-317-feat-sdw-ship-pr-surface-live-pr — Test Authoring (Core Logic & Foundation)

```markdown
You are authoring tests for Task 1 of "00197-us-317-feat-sdw-ship-pr-surface-live-pr". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: When sdw-run Step 8 delegates delivery to sdw-ship-pr, the system shall stream the child process stderr progress lines to the operator terminal as they are produced.
- AC2: When a non-dry-run Step 8 delegation starts, the system shall announce the pollable ship-pr log path before the child process starts.
- AC3: When sdw-ship-pr runs with a run id or a spec slug and dry-run is off, the system shall append every log and warning line to the documented `ship-pr-<identity>.log` file under the resolved state directory.
- AC4: When the delegated sdw-ship-pr process exits, the system shall log an sdw-run Step 8 completion line carrying the elapsed time and the child exit status or signal.

Architectural Approach:
Make the Step 8 delivery wait observable: when `sdw-run` delegates to `sdw-ship-pr` with SCM review polling, the operator sees ship-pr progress live on the terminal and can poll the same lines from a documented log file, with start, elapsed, and completion evidence for every long wait and long-running command.

Test Plan:
Delegated ship-pr fails with empty stdout: stderr progress is already visible live, the completion line names the exit status, and Step 8 records the same failure state and return code as today.
```

### Context Prompt: `00197-task-1-impl` — 00197-us-317-feat-sdw-ship-pr-surface-live-pr — Core Logic & Foundation

```markdown
You are implementing Task 1 for "00197-us-317-feat-sdw-ship-pr-surface-live-pr". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC1: When sdw-run Step 8 delegates delivery to sdw-ship-pr, the system shall stream the child process stderr progress lines to the operator terminal as they are produced.
- AC2: When a non-dry-run Step 8 delegation starts, the system shall announce the pollable ship-pr log path before the child process starts.
- AC3: When sdw-ship-pr runs with a run id or a spec slug and dry-run is off, the system shall append every log and warning line to the documented `ship-pr-<identity>.log` file under the resolved state directory.
- AC4: When the delegated sdw-ship-pr process exits, the system shall log an sdw-run Step 8 completion line carrying the elapsed time and the child exit status or signal.

Architectural Approach:
Make the Step 8 delivery wait observable: when `sdw-run` delegates to `sdw-ship-pr` with SCM review polling, the operator sees ship-pr progress live on the terminal and can poll the same lines from a documented log file, with start, elapsed, and completion evidence for every long wait and long-running command.

Test Plan:
Delegated ship-pr fails with empty stdout: stderr progress is already visible live, the completion line names the exit status, and Step 8 records the same failure state and return code as today.
```

### Context Prompt: `00197-task-2-test` — 00197-us-317-feat-sdw-ship-pr-surface-live-pr — Test Authoring (Workflows & Integration)

```markdown
You are authoring tests for Task 2 of "00197-us-317-feat-sdw-ship-pr-surface-live-pr". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC5: When a long synchronous ship-pr command (test gate, review-fix command, sdw-fixer delegation, or review-fix test command) returns or throws, the system shall log a finished-after or failed-after line carrying its elapsed time.
- AC6: While sdw-ship-pr waits in the native check watch, the poll sleep, or the checks-start poll during a delegated run, the system shall show the existing elapsed progress lines on the operator terminal.
- AC7: The system shall keep sdw-ship-pr `--json` stdout strictly parseable as the single JSON report, with progress confined to stderr and the log file.
- AC8: The system shall preserve existing exit codes, convergence rounds, settle bounds, and the ship report shape.

Architectural Approach:
Make the Step 8 delivery wait observable: when `sdw-run` delegates to `sdw-ship-pr` with SCM review polling, the operator sees ship-pr progress live on the terminal and can poll the same lines from a documented log file, with start, elapsed, and completion evidence for every long wait and long-running command.

Test Plan:
Delegated ship-pr fails with empty stdout: stderr progress is already visible live, the completion line names the exit status, and Step 8 records the same failure state and return code as today.
```

### Context Prompt: `00197-task-2-impl` — 00197-us-317-feat-sdw-ship-pr-surface-live-pr — Workflows & Integration

```markdown
You are implementing Task 2 for "00197-us-317-feat-sdw-ship-pr-surface-live-pr". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC5: When a long synchronous ship-pr command (test gate, review-fix command, sdw-fixer delegation, or review-fix test command) returns or throws, the system shall log a finished-after or failed-after line carrying its elapsed time.
- AC6: While sdw-ship-pr waits in the native check watch, the poll sleep, or the checks-start poll during a delegated run, the system shall show the existing elapsed progress lines on the operator terminal.
- AC7: The system shall keep sdw-ship-pr `--json` stdout strictly parseable as the single JSON report, with progress confined to stderr and the log file.
- AC8: The system shall preserve existing exit codes, convergence rounds, settle bounds, and the ship report shape.

Architectural Approach:
Make the Step 8 delivery wait observable: when `sdw-run` delegates to `sdw-ship-pr` with SCM review polling, the operator sees ship-pr progress live on the terminal and can poll the same lines from a documented log file, with start, elapsed, and completion evidence for every long wait and long-running command.

Test Plan:
Delegated ship-pr fails with empty stdout: stderr progress is already visible live, the completion line names the exit status, and Step 8 records the same failure state and return code as today.
```

### Context Prompt: `00197-task-3-test` — 00197-us-317-feat-sdw-ship-pr-surface-live-pr — Test Authoring (Task 3)

```markdown
You are authoring tests for Task 3 of "00197-us-317-feat-sdw-ship-pr-surface-live-pr". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC9: If the ship-pr log file cannot be written, then the system shall continue the ship with console routing unchanged.
- AC10: While a ship-pr run is dry-run or carries no run id and no spec slug, the system shall write no log file.
- AC11: The system shall pass the full `npm test` suite on Node 22.

Architectural Approach:
Make the Step 8 delivery wait observable: when `sdw-run` delegates to `sdw-ship-pr` with SCM review polling, the operator sees ship-pr progress live on the terminal and can poll the same lines from a documented log file, with start, elapsed, and completion evidence for every long wait and long-running command.

Test Plan:
Delegated ship-pr fails with empty stdout: stderr progress is already visible live, the completion line names the exit status, and Step 8 records the same failure state and return code as today.
```

### Context Prompt: `00197-task-3-impl` — 00197-us-317-feat-sdw-ship-pr-surface-live-pr — Task 3

```markdown
You are implementing Task 3 for "00197-us-317-feat-sdw-ship-pr-surface-live-pr". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC9: If the ship-pr log file cannot be written, then the system shall continue the ship with console routing unchanged.
- AC10: While a ship-pr run is dry-run or carries no run id and no spec slug, the system shall write no log file.
- AC11: The system shall pass the full `npm test` suite on Node 22.

Architectural Approach:
Make the Step 8 delivery wait observable: when `sdw-run` delegates to `sdw-ship-pr` with SCM review polling, the operator sees ship-pr progress live on the terminal and can poll the same lines from a documented log file, with start, elapsed, and completion evidence for every long wait and long-running command.

Test Plan:
Delegated ship-pr fails with empty stdout: stderr progress is already visible live, the completion line names the exit status, and Step 8 records the same failure state and return code as today.
```

