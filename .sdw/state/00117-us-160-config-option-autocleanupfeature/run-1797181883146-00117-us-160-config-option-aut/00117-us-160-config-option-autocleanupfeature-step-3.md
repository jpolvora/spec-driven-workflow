# Step 3 Artifact: DAG Plan

- **Specification Slug:** 00117-us-160-config-option-autocleanupfeature
- **Run ID:** run-1797181883146-00117-us-160-config-option-aut
- **Step:** 3 (DAG Generation)
- **Status:** completed
- **Generated At:** 2026-12-13T17:11:24.008Z

## Complexity Analysis

- **Level:** standard
- **Acceptance Criteria Count:** 6
- **Detected Touchpoints:** cli, state, vcs, pr, ui

## Task Decomposition

| Task ID | Title | Dependencies | Covered ACs | Target Files |
|---|---|---|---|---|
| task-1-test | 00117-us-160-config-option-autocleanupfeature — Test Authoring (Core Logic & Foundation) | none | AC1, AC2, AC3 | inferred |
| task-1-impl | 00117-us-160-config-option-autocleanupfeature — Core Logic & Foundation | task-1-test | AC1, AC2, AC3 | `skills/sdw-spec/scripts/providers/github.cjs`<br>`.sdw/config.json`<br>`.sdw/config.schema.json`<br>`skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs`<br>`skills/sdw-batch/scripts/batch_queue.cjs` |
| task-2-test | 00117-us-160-config-option-autocleanupfeature — Test Authoring (Workflows & Integration) | task-1-impl | AC4, AC5, AC6 | inferred |
| task-2-impl | 00117-us-160-config-option-autocleanupfeature — Workflows & Integration | task-2-test | AC4, AC5, AC6 | `skills/sdw-spec/scripts/providers/github.cjs`<br>`.sdw/config.json`<br>`.sdw/config.schema.json`<br>`skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs`<br>`skills/sdw-batch/scripts/batch_queue.cjs` |

## Task Context Prompts

### Context Prompt: `task-1-test` — 00117-us-160-config-option-autocleanupfeature — Test Authoring (Core Logic & Foundation)

```markdown
You are authoring tests for Task 1 of "00117-us-160-config-option-autocleanupfeature". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: The system shall seed and schema-validate `autoCleanUpFeatureBranchesAfterMergedPR` defaulting to `false` in `sdw-config` defaults, `.sdw/config.json`, and `.sdw/config.schema.json`, with doctor/config sync checks passing.
- AC2: The system shall keep post-merge behavior byte-identical to today with no branch deletion attempted when the option is `false` or absent.
- AC3: The system shall delete the remote and local PR head feature branches and record the outcome when the option is `true`, after observed `MERGED` plus successful branch sync.

Architectural Approach:
Establish deterministic architectural standards, test criteria, and automated verification boundaries for Config option autoCleanUpFeatureBranchesAfterMergedPR: delete feature branches after merged PR + sync, never protected branches.

Test Plan:
Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
```

### Context Prompt: `task-1-impl` — 00117-us-160-config-option-autocleanupfeature — Core Logic & Foundation

```markdown
You are implementing Task 1 for "00117-us-160-config-option-autocleanupfeature". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC1: The system shall seed and schema-validate `autoCleanUpFeatureBranchesAfterMergedPR` defaulting to `false` in `sdw-config` defaults, `.sdw/config.json`, and `.sdw/config.schema.json`, with doctor/config sync checks passing.
- AC2: The system shall keep post-merge behavior byte-identical to today with no branch deletion attempted when the option is `false` or absent.
- AC3: The system shall delete the remote and local PR head feature branches and record the outcome when the option is `true`, after observed `MERGED` plus successful branch sync.

Architectural Approach:
Establish deterministic architectural standards, test criteria, and automated verification boundaries for Config option autoCleanUpFeatureBranchesAfterMergedPR: delete feature branches after merged PR + sync, never protected branches.

Test Plan:
Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
```

### Context Prompt: `task-2-test` — 00117-us-160-config-option-autocleanupfeature — Test Authoring (Workflows & Integration)

```markdown
You are authoring tests for Task 2 of "00117-us-160-config-option-autocleanupfeature". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC4: The system shall never delete protected refs (`develop`, `main`, `master`, `staging`, configured work/integration branches, default branch, `release/*`, `hotfix/*`) under any configuration, proven by tests per protected name.
- AC5: The system shall not run cleanup when the PR is open, closed-unmerged, still `awaiting_merge`, or branch sync failed/blocked, and shall warn without failing delivery when cleanup after merge fails.
- AC6: The system shall delete nothing in dry-run and report intended deletions, and shall pass the full test suite (`npm test` on Node 22).

Architectural Approach:
Establish deterministic architectural standards, test criteria, and automated verification boundaries for Config option autoCleanUpFeatureBranchesAfterMergedPR: delete feature branches after merged PR + sync, never protected branches.

Test Plan:
Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
```

### Context Prompt: `task-2-impl` — 00117-us-160-config-option-autocleanupfeature — Workflows & Integration

```markdown
You are implementing Task 2 for "00117-us-160-config-option-autocleanupfeature". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC4: The system shall never delete protected refs (`develop`, `main`, `master`, `staging`, configured work/integration branches, default branch, `release/*`, `hotfix/*`) under any configuration, proven by tests per protected name.
- AC5: The system shall not run cleanup when the PR is open, closed-unmerged, still `awaiting_merge`, or branch sync failed/blocked, and shall warn without failing delivery when cleanup after merge fails.
- AC6: The system shall delete nothing in dry-run and report intended deletions, and shall pass the full test suite (`npm test` on Node 22).

Architectural Approach:
Establish deterministic architectural standards, test criteria, and automated verification boundaries for Config option autoCleanUpFeatureBranchesAfterMergedPR: delete feature branches after merged PR + sync, never protected branches.

Test Plan:
Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
```

