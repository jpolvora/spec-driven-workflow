# Step 3 Artifact: DAG Plan

- **Specification Slug:** 00203-us-322-bin-review-dry-run-cjs-sync-loca
- **Run ID:** run-1797985187253-00203-us-322-bin-review-dry-ru
- **Step:** 3 (DAG Generation)
- **Status:** completed
- **Exec Mode:** sequential
- **Fallback Reason:** no-worktrees
- **Generated At:** 2026-12-23T00:20:07.292Z

## Complexity Analysis

- **Level:** complex
- **Acceptance Criteria Count:** 8
- **Detected Touchpoints:** cli, state, vcs, pr, ui

## Task Decomposition

| Task ID | Title | Dependencies | Covered ACs | Target Files |
|---|---|---|---|---|
| task-1-test | 00203-us-322-bin-review-dry-run-cjs-sync-loca — Test Authoring (Core Logic & Foundation) | none | AC1, AC2, AC3 | inferred |
| task-1-impl | 00203-us-322-bin-review-dry-run-cjs-sync-loca — Core Logic & Foundation | task-1-test | AC1, AC2, AC3 | `bin/review-dry-run.cjs` |
| task-2-test | 00203-us-322-bin-review-dry-run-cjs-sync-loca — Test Authoring (Workflows & Integration) | task-1-impl | AC4, AC5, AC6 | inferred |
| task-2-impl | 00203-us-322-bin-review-dry-run-cjs-sync-loca — Workflows & Integration | task-2-test | AC4, AC5, AC6 | `.github/workflows/agentic-code-review.yml`<br>`AGENTS.md` |
| task-3-test | 00203-us-322-bin-review-dry-run-cjs-sync-loca — Test Authoring (Task 3) | task-2-impl | AC7, AC8 | `tests/sdw_review_dry_run_parity.test.cjs` |
| task-3-impl | 00203-us-322-bin-review-dry-run-cjs-sync-loca — Task 3 | task-3-test | AC7, AC8 | inferred |
| task-4-impl | 00203-us-322-bin-review-dry-run-cjs-sync-loca — Exact Files Overflow | task-3-impl | all | `package.json`<br>`package-lock.json` |

## Exact Files Coverage

| Path | Assigning Tasks | Status | Waiver Reason |
|---|---|---|---|
| `bin/review-dry-run.cjs` | task-1-impl | assigned | - |
| `.github/workflows/agentic-code-review.yml` | task-2-impl | assigned | - |
| `AGENTS.md` | task-2-impl | assigned | - |
| `package.json` | task-4-impl | assigned | - |
| `package-lock.json` | task-4-impl | assigned | - |
| `tests/sdw_review_dry_run_parity.test.cjs` | task-3-test | assigned | - |

## Ordered-step Coverage

| Step | Covering Task | Reason |
|---|---|---|
| 1 | task-1-impl | - |
| 2 | task-1-impl | - |
| 3 | task-2-impl | - |
| 4 | task-1-impl | - |
| 5 | task-2-impl | - |

## Task Context Prompts

### Context Prompt: `00203-task-1-test` — 00203-us-322-bin-review-dry-run-cjs-sync-loca — Test Authoring (Core Logic & Foundation)

```markdown
You are authoring tests for Task 1 of "00203-us-322-bin-review-dry-run-cjs-sync-loca". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: When `AGENTIC_CODE_REVIEWERS_SOURCE_BRANCH` is set, the system shall pass its value as `--source-branch` in the dry-run invocation, taking precedence over git auto-detection including on detached HEAD.
- AC2: The system shall resolve the review timeout from `vars.SDW_CODE_REVIEW_TIMEOUT_MS` (default `180000`) in both the CI workflow and the local dry-run, with no hardcoded `1200000` override in the workflow.
- AC3: When a feature branch has an open pull request and no target-branch env override is set, the system shall default the dry-run target to that pull request's base branch.

Architectural Approach:
Bring the local dry-run review (`npm run review:dry`, `bin/review-dry-run.cjs`) and the PR review Action (`.github/workflows/agentic-code-review.yml`) back into invocation parity, so a local dry-run on a feature branch predicts the CI reviewer invocation for that branch (modulo `--dry-run`/posting).

Test Plan:
Detached HEAD with `AGENTIC_CODE_REVIEWERS_SOURCE_BRANCH` set → invocation uses the override, no auto-detection failure.
```

### Context Prompt: `00203-task-1-impl` — 00203-us-322-bin-review-dry-run-cjs-sync-loca — Core Logic & Foundation

```markdown
You are implementing Task 1 for "00203-us-322-bin-review-dry-run-cjs-sync-loca". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC1: When `AGENTIC_CODE_REVIEWERS_SOURCE_BRANCH` is set, the system shall pass its value as `--source-branch` in the dry-run invocation, taking precedence over git auto-detection including on detached HEAD.
- AC2: The system shall resolve the review timeout from `vars.SDW_CODE_REVIEW_TIMEOUT_MS` (default `180000`) in both the CI workflow and the local dry-run, with no hardcoded `1200000` override in the workflow.
- AC3: When a feature branch has an open pull request and no target-branch env override is set, the system shall default the dry-run target to that pull request's base branch.

Architectural Approach:
Bring the local dry-run review (`npm run review:dry`, `bin/review-dry-run.cjs`) and the PR review Action (`.github/workflows/agentic-code-review.yml`) back into invocation parity, so a local dry-run on a feature branch predicts the CI reviewer invocation for that branch (modulo `--dry-run`/posting).

Test Plan:
Detached HEAD with `AGENTIC_CODE_REVIEWERS_SOURCE_BRANCH` set → invocation uses the override, no auto-detection failure.
```

### Context Prompt: `00203-task-2-test` — 00203-us-322-bin-review-dry-run-cjs-sync-loca — Test Authoring (Workflows & Integration)

```markdown
You are authoring tests for Task 2 of "00203-us-322-bin-review-dry-run-cjs-sync-loca". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC4: The system shall resolve the latest `@opencode/cli` in the local dry-run, matching CI version resolution, and shall not force the former `2.5.1` pin.
- AC5: The system shall document in `AGENTS.md` §9 the latest-version parity policy (including accepted skew risk) and the local-only non-v2 runner patch divergence.
- AC6: While the v2 engine is used, the system shall keep the already-synced invocation parameters (engine/model/variant, patterns, score-min, stack, prompt asset, max rounds) identical between local dry-run and CI.

Architectural Approach:
Bring the local dry-run review (`npm run review:dry`, `bin/review-dry-run.cjs`) and the PR review Action (`.github/workflows/agentic-code-review.yml`) back into invocation parity, so a local dry-run on a feature branch predicts the CI reviewer invocation for that branch (modulo `--dry-run`/posting).

Test Plan:
Detached HEAD with `AGENTIC_CODE_REVIEWERS_SOURCE_BRANCH` set → invocation uses the override, no auto-detection failure.
```

### Context Prompt: `00203-task-2-impl` — 00203-us-322-bin-review-dry-run-cjs-sync-loca — Workflows & Integration

```markdown
You are implementing Task 2 for "00203-us-322-bin-review-dry-run-cjs-sync-loca". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC4: The system shall resolve the latest `@opencode/cli` in the local dry-run, matching CI version resolution, and shall not force the former `2.5.1` pin.
- AC5: The system shall document in `AGENTS.md` §9 the latest-version parity policy (including accepted skew risk) and the local-only non-v2 runner patch divergence.
- AC6: While the v2 engine is used, the system shall keep the already-synced invocation parameters (engine/model/variant, patterns, score-min, stack, prompt asset, max rounds) identical between local dry-run and CI.

Architectural Approach:
Bring the local dry-run review (`npm run review:dry`, `bin/review-dry-run.cjs`) and the PR review Action (`.github/workflows/agentic-code-review.yml`) back into invocation parity, so a local dry-run on a feature branch predicts the CI reviewer invocation for that branch (modulo `--dry-run`/posting).

Test Plan:
Detached HEAD with `AGENTIC_CODE_REVIEWERS_SOURCE_BRANCH` set → invocation uses the override, no auto-detection failure.
```

### Context Prompt: `00203-task-3-test` — 00203-us-322-bin-review-dry-run-cjs-sync-loca — Test Authoring (Task 3)

```markdown
You are authoring tests for Task 3 of "00203-us-322-bin-review-dry-run-cjs-sync-loca". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC7: The system shall default `AGENTIC_CODE_REVIEWERS_VERBOSE` to `true` when unset in the local dry-run env construction, matching the CI var-or-`true` rule.
- AC8: The system shall pass `tests/sdw_review_dry_run_parity.test.cjs` and `npm test` on Node 22 without network access to the review runner.

Architectural Approach:
Bring the local dry-run review (`npm run review:dry`, `bin/review-dry-run.cjs`) and the PR review Action (`.github/workflows/agentic-code-review.yml`) back into invocation parity, so a local dry-run on a feature branch predicts the CI reviewer invocation for that branch (modulo `--dry-run`/posting).

Test Plan:
Detached HEAD with `AGENTIC_CODE_REVIEWERS_SOURCE_BRANCH` set → invocation uses the override, no auto-detection failure.
```

### Context Prompt: `00203-task-3-impl` — 00203-us-322-bin-review-dry-run-cjs-sync-loca — Task 3

```markdown
You are implementing Task 3 for "00203-us-322-bin-review-dry-run-cjs-sync-loca". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC7: The system shall default `AGENTIC_CODE_REVIEWERS_VERBOSE` to `true` when unset in the local dry-run env construction, matching the CI var-or-`true` rule.
- AC8: The system shall pass `tests/sdw_review_dry_run_parity.test.cjs` and `npm test` on Node 22 without network access to the review runner.

Architectural Approach:
Bring the local dry-run review (`npm run review:dry`, `bin/review-dry-run.cjs`) and the PR review Action (`.github/workflows/agentic-code-review.yml`) back into invocation parity, so a local dry-run on a feature branch predicts the CI reviewer invocation for that branch (modulo `--dry-run`/posting).

Test Plan:
Detached HEAD with `AGENTIC_CODE_REVIEWERS_SOURCE_BRANCH` set → invocation uses the override, no auto-detection failure.
```

### Context Prompt: `00203-task-4-impl` — 00203-us-322-bin-review-dry-run-cjs-sync-loca — Exact Files Overflow

```markdown
You are implementing the declared Exact files assigned to the overflow task for "00203-us-322-bin-review-dry-run-cjs-sync-loca": package.json, package-lock.json

Architectural Approach:
Bring the local dry-run review (`npm run review:dry`, `bin/review-dry-run.cjs`) and the PR review Action (`.github/workflows/agentic-code-review.yml`) back into invocation parity, so a local dry-run on a feature branch predicts the CI reviewer invocation for that branch (modulo `--dry-run`/posting).

Test Plan:
Detached HEAD with `AGENTIC_CODE_REVIEWERS_SOURCE_BRANCH` set → invocation uses the override, no auto-detection failure.
```

