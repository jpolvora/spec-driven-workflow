# Step 3 Artifact: DAG Plan

- **Specification Slug:** 00137-us-207-fix-pr-check-wait-job-must-termi
- **Run ID:** run-1797293650589-00137-us-207-fix-pr-check-wait
- **Step:** 3 (DAG Generation)
- **Status:** completed
- **Generated At:** 2026-12-15T00:35:44.916Z

## Complexity Analysis

- **Level:** standard
- **Acceptance Criteria Count:** 5
- **Detected Touchpoints:** cli, state, vcs, pr, ui

## Task Decomposition

| Task ID | Title | Dependencies | Covered ACs | Target Files |
|---|---|---|---|---|
| task-1-test | 00137-us-207-fix-pr-check-wait-job-must-termi — Test Authoring (Core Logic & Foundation) | none | AC1, AC2, AC3 | `tests/sdw_ship_pr_wait_progress.test.cjs`<br>`tests/sdw_ship_pr_convergence_checks.test.cjs` |
| task-1-impl | 00137-us-207-fix-pr-check-wait-job-must-termi — Core Logic & Foundation | task-1-test | AC1, AC2, AC3 | `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs`<br>`skills/sdw-spec/scripts/providers/github.cjs`<br>`.sdw/specs/constitution/area-sdw-ship-pr.md` |
| task-2-test | 00137-us-207-fix-pr-check-wait-job-must-termi — Test Authoring (Workflows & Integration) | task-1-impl | AC4, AC5 | `tests/sdw_ship_pr_wait_progress.test.cjs`<br>`tests/sdw_ship_pr_convergence_checks.test.cjs` |
| task-2-impl | 00137-us-207-fix-pr-check-wait-job-must-termi — Workflows & Integration | task-2-test | AC4, AC5 | `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs`<br>`skills/sdw-spec/scripts/providers/github.cjs`<br>`.sdw/specs/constitution/area-sdw-ship-pr.md` |

## Task Context Prompts

### Context Prompt: `00137-task-1-test` — 00137-us-207-fix-pr-check-wait-job-must-termi — Test Authoring (Core Logic & Foundation)

```markdown
You are authoring tests for Task 1 of "00137-us-207-fix-pr-check-wait-job-must-termi". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: The system shall map the `gh pr checks --json` bucket values `pass`, `fail`, `pending`, `skipping`, and `cancel` explicitly in terminal-state detection.
- AC2: If a check rollup projection is empty or malformed, then the wait shall fail with a clear error after a bounded number of retries instead of waiting indefinitely.
- AC3: When a wait fails on an unparseable or empty rollup, the system shall attach the raw output without suppressing stderr.

Architectural Approach:
Bounded, loud failure on unparseable check data: empty means broken, not pending. Applies to every PR-check wait surface (`sdw-ship-pr` convergence wait and documented manual recipes), reusing the 00132 progress-logging contract rather than inventing a second wait shape.

Test Plan:
Empty JSON projection on every poll: expect bounded retries, then a loud error naming the empty rollup.
```

### Context Prompt: `00137-task-1-impl` — 00137-us-207-fix-pr-check-wait-job-must-termi — Core Logic & Foundation

```markdown
You are implementing Task 1 for "00137-us-207-fix-pr-check-wait-job-must-termi". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC1: The system shall map the `gh pr checks --json` bucket values `pass`, `fail`, `pending`, `skipping`, and `cancel` explicitly in terminal-state detection.
- AC2: If a check rollup projection is empty or malformed, then the wait shall fail with a clear error after a bounded number of retries instead of waiting indefinitely.
- AC3: When a wait fails on an unparseable or empty rollup, the system shall attach the raw output without suppressing stderr.

Architectural Approach:
Bounded, loud failure on unparseable check data: empty means broken, not pending. Applies to every PR-check wait surface (`sdw-ship-pr` convergence wait and documented manual recipes), reusing the 00132 progress-logging contract rather than inventing a second wait shape.

Test Plan:
Empty JSON projection on every poll: expect bounded retries, then a loud error naming the empty rollup.
```

### Context Prompt: `00137-task-2-test` — 00137-us-207-fix-pr-check-wait-job-must-termi — Test Authoring (Workflows & Integration)

```markdown
You are authoring tests for Task 2 of "00137-us-207-fix-pr-check-wait-job-must-termi". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC4: While waiting in native-watch or bounded-poll mode, the system shall bound attempts and timeout and shall emit segmented progress logging.
- AC5: When the regression test runs against an empty or bucket-missing rollup, the wait shall terminate with a clear error instead of looping.

Architectural Approach:
Bounded, loud failure on unparseable check data: empty means broken, not pending. Applies to every PR-check wait surface (`sdw-ship-pr` convergence wait and documented manual recipes), reusing the 00132 progress-logging contract rather than inventing a second wait shape.

Test Plan:
Empty JSON projection on every poll: expect bounded retries, then a loud error naming the empty rollup.
```

### Context Prompt: `00137-task-2-impl` — 00137-us-207-fix-pr-check-wait-job-must-termi — Workflows & Integration

```markdown
You are implementing Task 2 for "00137-us-207-fix-pr-check-wait-job-must-termi". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC4: While waiting in native-watch or bounded-poll mode, the system shall bound attempts and timeout and shall emit segmented progress logging.
- AC5: When the regression test runs against an empty or bucket-missing rollup, the wait shall terminate with a clear error instead of looping.

Architectural Approach:
Bounded, loud failure on unparseable check data: empty means broken, not pending. Applies to every PR-check wait surface (`sdw-ship-pr` convergence wait and documented manual recipes), reusing the 00132 progress-logging contract rather than inventing a second wait shape.

Test Plan:
Empty JSON projection on every poll: expect bounded retries, then a loud error naming the empty rollup.
```

