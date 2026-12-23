# Step 3 Artifact: DAG Plan

- **Specification Slug:** 00132-us-197-sdw-ship-pr-convergence-waits-lo
- **Run ID:** run-1797233231836-00132-us-197-sdw-ship-pr-conve
- **Step:** 3 (DAG Generation)
- **Status:** completed
- **Generated At:** 2026-12-14T07:27:12.618Z

## Complexity Analysis

- **Level:** low
- **Acceptance Criteria Count:** 3
- **Detected Touchpoints:** cli, state, vcs, pr, ui

## Task Decomposition

| Task ID | Title | Dependencies | Covered ACs | Target Files |
|---|---|---|---|---|
| task-1-test | Author Tests for 00132-us-197-sdw-ship-pr-convergence-waits-lo | none | AC1, AC2, AC3 | inferred |
| task-1-impl | Implement 00132-us-197-sdw-ship-pr-convergence-waits-lo | task-1-test | AC1, AC2, AC3 | `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs` |

## Task Context Prompts

### Context Prompt: `00132-task-1-test` — Author Tests for 00132-us-197-sdw-ship-pr-convergence-waits-lo

```markdown
You are authoring tests for the feature "00132-us-197-sdw-ship-pr-convergence-waits-lo". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: When sdw-ship-pr waits in a native check watch or poll sleep beyond one poll interval, the system shall log periodic progress lines with elapsed time and the current check summary.
- AC2: When the pre-PR test gate starts, the system shall log that the gate is running before execution, so long gate waits are distinguishable from hangs.
- AC3: The system shall preserve all existing settle bounds (maximum rounds, confirmation settle, merge settle timeout) while adding progress logging.

Architectural Approach:
Establish deterministic architectural standards, test criteria, and automated verification boundaries for sdw-ship-pr: convergence waits log no progress, so healthy native-watch and poll waits look like hangs.

Test Plan:
Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
```

### Context Prompt: `00132-task-1-impl` — Implement 00132-us-197-sdw-ship-pr-convergence-waits-lo

```markdown
You are implementing the feature "00132-us-197-sdw-ship-pr-convergence-waits-lo". Satisfy the existing test suite for the following acceptance criteria without modifying test files:
- AC1: When sdw-ship-pr waits in a native check watch or poll sleep beyond one poll interval, the system shall log periodic progress lines with elapsed time and the current check summary.
- AC2: When the pre-PR test gate starts, the system shall log that the gate is running before execution, so long gate waits are distinguishable from hangs.
- AC3: The system shall preserve all existing settle bounds (maximum rounds, confirmation settle, merge settle timeout) while adding progress logging.

Architectural Approach:
Establish deterministic architectural standards, test criteria, and automated verification boundaries for sdw-ship-pr: convergence waits log no progress, so healthy native-watch and poll waits look like hangs.

Test Plan:
Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
```

