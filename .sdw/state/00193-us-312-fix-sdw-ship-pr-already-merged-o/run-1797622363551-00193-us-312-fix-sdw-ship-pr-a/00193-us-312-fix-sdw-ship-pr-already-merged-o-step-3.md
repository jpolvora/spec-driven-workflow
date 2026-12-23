# Step 3 Artifact: DAG Plan

- **Specification Slug:** 00193-us-312-fix-sdw-ship-pr-already-merged-o
- **Run ID:** run-1797622363551-00193-us-312-fix-sdw-ship-pr-a
- **Step:** 3 (DAG Generation)
- **Status:** completed
- **Exec Mode:** sequential
- **Fallback Reason:** no-worktrees
- **Generated At:** 2026-12-18T19:32:50.279Z

## Complexity Analysis

- **Level:** standard
- **Acceptance Criteria Count:** 5
- **Detected Touchpoints:** cli, state, vcs, pr, ui

## Task Decomposition

| Task ID | Title | Dependencies | Covered ACs | Target Files |
|---|---|---|---|---|
| task-1-test | 00193-us-312-fix-sdw-ship-pr-already-merged-o — Test Authoring (Core Logic & Foundation) | none | AC1, AC2, AC3 | `tests/sdw_scm_provider.test.cjs`<br>`tests/sdw_ship_pr.test.cjs`<br>`tests/sdw_ship_pr_merge_settle.test.cjs` |
| task-1-impl | 00193-us-312-fix-sdw-ship-pr-already-merged-o — Core Logic & Foundation | task-1-test | AC1, AC2, AC3 | `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs`<br>`skills/sdw-spec/scripts/providers/github.cjs`<br>`skills/sdw-spec/scripts/providers/ado.cjs`<br>`skills/sdw-spec/scripts/validate_spec.cjs` |
| task-2-test | 00193-us-312-fix-sdw-ship-pr-already-merged-o — Test Authoring (Workflows & Integration) | task-1-impl | AC4, AC5 | `tests/sdw_scm_provider.test.cjs`<br>`tests/sdw_ship_pr.test.cjs`<br>`tests/sdw_ship_pr_merge_settle.test.cjs` |
| task-2-impl | 00193-us-312-fix-sdw-ship-pr-already-merged-o — Workflows & Integration | task-2-test | AC4, AC5 | `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs`<br>`skills/sdw-spec/scripts/providers/github.cjs`<br>`skills/sdw-spec/scripts/providers/ado.cjs`<br>`skills/sdw-spec/scripts/validate_spec.cjs` |

## Exact Files Coverage

n/a: no Exact files declared

## Task Context Prompts

### Context Prompt: `00193-task-1-test` — 00193-us-312-fix-sdw-ship-pr-already-merged-o — Test Authoring (Core Logic & Foundation)

```markdown
You are authoring tests for Task 1 of "00193-us-312-fix-sdw-ship-pr-already-merged-o". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: When an OPEN pull request and a MERGED pull request both exist for the same head and base, the system shall reuse and converge the OPEN pull request instead of reporting the MERGED pull request as delivered.
- AC2: When no OPEN pull request exists and the merged pull request head commit equals current HEAD, the system shall report the merged delivery and exit 0 without calling createPullRequest.
- AC3: When current HEAD differs from the merged pull request head commit, the system shall continue through the pre-PR gates and the create/reuse flow instead of reporting delivered.

Architectural Approach:
Re-running `sdw-ship-pr` for a head branch that carries both a historical merged pull request and a current open pull request into the same base converges the open pull request, so recurring lanes such as `develop` into `master` releases can be driven through the skill adapter end to end.

Test Plan:
Active-PR lookup throws: treated as no active observation and the existing catch fall-through sends the run through the gates, matching today failure posture.
```

### Context Prompt: `00193-task-1-impl` — 00193-us-312-fix-sdw-ship-pr-already-merged-o — Core Logic & Foundation

```markdown
You are implementing Task 1 for "00193-us-312-fix-sdw-ship-pr-already-merged-o". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC1: When an OPEN pull request and a MERGED pull request both exist for the same head and base, the system shall reuse and converge the OPEN pull request instead of reporting the MERGED pull request as delivered.
- AC2: When no OPEN pull request exists and the merged pull request head commit equals current HEAD, the system shall report the merged delivery and exit 0 without calling createPullRequest.
- AC3: When current HEAD differs from the merged pull request head commit, the system shall continue through the pre-PR gates and the create/reuse flow instead of reporting delivered.

Architectural Approach:
Re-running `sdw-ship-pr` for a head branch that carries both a historical merged pull request and a current open pull request into the same base converges the open pull request, so recurring lanes such as `develop` into `master` releases can be driven through the skill adapter end to end.

Test Plan:
Active-PR lookup throws: treated as no active observation and the existing catch fall-through sends the run through the gates, matching today failure posture.
```

### Context Prompt: `00193-task-2-test` — 00193-us-312-fix-sdw-ship-pr-already-merged-o — Test Authoring (Workflows & Integration)

```markdown
You are authoring tests for Task 2 of "00193-us-312-fix-sdw-ship-pr-already-merged-o". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC4: When multiple MERGED rows match the head and base, the GitHub adapter `findMergedPullRequest` shall return the row with the latest `mergedAt`, including its `headRefOid`.
- AC5: The full `npm test` suite shall pass on Node 22.

Architectural Approach:
Re-running `sdw-ship-pr` for a head branch that carries both a historical merged pull request and a current open pull request into the same base converges the open pull request, so recurring lanes such as `develop` into `master` releases can be driven through the skill adapter end to end.

Test Plan:
Active-PR lookup throws: treated as no active observation and the existing catch fall-through sends the run through the gates, matching today failure posture.
```

### Context Prompt: `00193-task-2-impl` — 00193-us-312-fix-sdw-ship-pr-already-merged-o — Workflows & Integration

```markdown
You are implementing Task 2 for "00193-us-312-fix-sdw-ship-pr-already-merged-o". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC4: When multiple MERGED rows match the head and base, the GitHub adapter `findMergedPullRequest` shall return the row with the latest `mergedAt`, including its `headRefOid`.
- AC5: The full `npm test` suite shall pass on Node 22.

Architectural Approach:
Re-running `sdw-ship-pr` for a head branch that carries both a historical merged pull request and a current open pull request into the same base converges the open pull request, so recurring lanes such as `develop` into `master` releases can be driven through the skill adapter end to end.

Test Plan:
Active-PR lookup throws: treated as no active observation and the existing catch fall-through sends the run through the gates, matching today failure posture.
```

