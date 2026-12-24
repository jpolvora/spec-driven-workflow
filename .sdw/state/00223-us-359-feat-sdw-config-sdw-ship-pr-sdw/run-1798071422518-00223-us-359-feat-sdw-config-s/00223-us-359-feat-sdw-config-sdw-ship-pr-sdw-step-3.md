# Step 3 Artifact: DAG Plan

- **Specification Slug:** 00223-us-359-feat-sdw-config-sdw-ship-pr-sdw
- **Run ID:** run-1798071422518-00223-us-359-feat-sdw-config-s
- **Step:** 3 (DAG Generation)
- **Status:** completed
- **Exec Mode:** sequential
- **Fallback Reason:** no-worktrees
- **Generated At:** 2026-12-24T00:17:21.404Z

## Complexity Analysis

- **Level:** complex
- **Acceptance Criteria Count:** 14
- **Detected Touchpoints:** cli, state, vcs, pr, ui

## Task Decomposition

| Task ID | Title | Dependencies | Covered ACs | Target Files |
|---|---|---|---|---|
| task-1-test | 00223-us-359-feat-sdw-config-sdw-ship-pr-sdw — Test Authoring (Core Logic & Foundation) | none | AC1, AC2, AC3, AC4 | `tests/sdw_config_defaults.test.cjs`<br>`tests/sdw_ship_pr.test.cjs`<br>`tests/sdw_scoped_commit.test.cjs`<br>`tests/sdw_code_review.test.cjs`<br>`tests/sdw_include_state_artifacts.test.cjs` |
| task-1-impl | 00223-us-359-feat-sdw-config-sdw-ship-pr-sdw — Core Logic & Foundation | task-1-test | AC1, AC2, AC3, AC4 | `.sdw/config.json`<br>`.sdw/config.schema.json`<br>`skills/sdw-config/scripts/sdw_config.cjs`<br>`skills/sdw-config/references/config.schema.json`<br>`skills/sdw-config/references/config_spec.md` |
| task-2-test | 00223-us-359-feat-sdw-config-sdw-ship-pr-sdw — Test Authoring (Workflows & Integration) | task-1-impl | AC5, AC6, AC7, AC8 | `tests/sdw_config_defaults.test.cjs`<br>`tests/sdw_ship_pr.test.cjs`<br>`tests/sdw_scoped_commit.test.cjs`<br>`tests/sdw_code_review.test.cjs`<br>`tests/sdw_include_state_artifacts.test.cjs` |
| task-2-impl | 00223-us-359-feat-sdw-config-sdw-ship-pr-sdw — Workflows & Integration | task-2-test | AC5, AC6, AC7, AC8 | `skills/sdw-run/scripts/state_manager.cjs`<br>`skills/sdw-code-review/scripts/sdw_code_review.cjs`<br>`skills/sdw-run/scripts/sdw_run.cjs`<br>`skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs`<br>`.github/workflows/agentic-code-review.yml` |
| task-3-test | 00223-us-359-feat-sdw-config-sdw-ship-pr-sdw — Test Authoring (Task 3) | task-2-impl | AC9, AC10, AC11 | `tests/sdw_config_defaults.test.cjs`<br>`tests/sdw_ship_pr.test.cjs`<br>`tests/sdw_scoped_commit.test.cjs`<br>`tests/sdw_code_review.test.cjs`<br>`tests/sdw_include_state_artifacts.test.cjs` |
| task-3-impl | 00223-us-359-feat-sdw-config-sdw-ship-pr-sdw — Task 3 | task-3-test | AC9, AC10, AC11 | `bin/review-dry-run.cjs`<br>`.github/agentic-code-reviewers-prompt.md`<br>`skills/sdw-fixer/scripts/sdw_fixer.cjs`<br>`skills/sdw-run/scripts/score_evaluator.cjs`<br>`skills/sdw-ship-pr/references/ship_protocol.md` |
| task-4-test | 00223-us-359-feat-sdw-config-sdw-ship-pr-sdw — Test Authoring (Task 4) | task-3-impl | AC12, AC13, AC14 | `tests/sdw_config_defaults.test.cjs`<br>`tests/sdw_ship_pr.test.cjs`<br>`tests/sdw_scoped_commit.test.cjs`<br>`tests/sdw_code_review.test.cjs`<br>`tests/sdw_include_state_artifacts.test.cjs` |
| task-4-impl | 00223-us-359-feat-sdw-config-sdw-ship-pr-sdw — Task 4 | task-4-test | AC12, AC13, AC14 | `skills/sdw-ship-pr/SKILL.md`<br>`skills/sdw-run/references/orchestrator_protocol.md`<br>`.sdw/directory-structure.md`<br>`docs/index.html` |
| task-5-impl | 00223-us-359-feat-sdw-config-sdw-ship-pr-sdw — Ordered Step 6 | task-4-impl | all | `skills/sdw-ship-pr/references/ship_protocol.md`<br>`skills/sdw-ship-pr/SKILL.md`<br>`skills/sdw-run/references/orchestrator_protocol.md`<br>`skills/sdw-config/references/config_spec.md`<br>`.sdw/directory-structure.md`<br>`docs/index.html` |

## Exact Files Coverage

| Path | Assigning Tasks | Status | Waiver Reason |
|---|---|---|---|
| `skills/sdw-config/scripts/sdw_config.cjs` | task-1-impl | assigned | - |
| `.sdw/config.schema.json` | task-1-impl | assigned | - |
| `skills/sdw-config/references/config.schema.json` | task-1-impl | assigned | - |
| `.sdw/config.json` | task-1-impl | assigned | - |
| `skills/sdw-config/references/config_spec.md` | task-1-impl, task-5-impl | assigned | - |
| `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs` | task-2-impl | assigned | - |
| `skills/sdw-ship-pr/references/ship_protocol.md` | task-3-impl, task-5-impl | assigned | - |
| `skills/sdw-ship-pr/SKILL.md` | task-4-impl, task-5-impl | assigned | - |
| `skills/sdw-run/scripts/state_manager.cjs` | task-2-impl | assigned | - |
| `skills/sdw-run/scripts/sdw_run.cjs` | task-2-impl | assigned | - |
| `skills/sdw-code-review/scripts/sdw_code_review.cjs` | task-2-impl | assigned | - |
| `skills/sdw-run/scripts/score_evaluator.cjs` | task-3-impl | assigned | - |
| `skills/sdw-fixer/scripts/sdw_fixer.cjs` | task-3-impl | assigned | - |
| `.github/agentic-code-reviewers-prompt.md` | task-3-impl | assigned | - |
| `.github/workflows/agentic-code-review.yml` | task-2-impl | assigned | - |
| `bin/review-dry-run.cjs` | task-3-impl | assigned | - |
| `skills/sdw-run/references/orchestrator_protocol.md` | task-4-impl, task-5-impl | assigned | - |
| `.sdw/directory-structure.md` | task-4-impl, task-5-impl | assigned | - |
| `tests/sdw_config_defaults.test.cjs` | task-1-test, task-2-test, task-3-test, task-4-test | assigned | - |
| `tests/sdw_ship_pr.test.cjs` | task-1-test, task-2-test, task-3-test, task-4-test | assigned | - |
| `tests/sdw_scoped_commit.test.cjs` | task-1-test, task-2-test, task-3-test, task-4-test | assigned | - |
| `tests/sdw_code_review.test.cjs` | task-1-test, task-2-test, task-3-test, task-4-test | assigned | - |
| `tests/sdw_include_state_artifacts.test.cjs` | task-1-test, task-2-test, task-3-test, task-4-test | assigned | - |

## Ordered-step Coverage

| Step | Covering Task | Reason |
|---|---|---|
| 1 | task-1-impl | - |
| 2 | task-2-impl | - |
| 3 | task-1-impl | - |
| 4 | task-2-impl | - |
| 5 | task-2-impl | - |
| 6 | task-5-impl | - |
| 7 | task-1-test | - |

## Task Context Prompts

### Context Prompt: `00223-task-1-test` — 00223-us-359-feat-sdw-config-sdw-ship-pr-sdw — Test Authoring (Core Logic & Foundation)

```markdown
You are authoring tests for Task 1 of "00223-us-359-feat-sdw-config-sdw-ship-pr-sdw". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: The system shall seed and schema-validate the top-level boolean `includeStateArtifacts` key with default `false` in `sdw-config` defaults and both `config.schema.json` copies.
- AC2: If `includeStateArtifacts` is present with a non-boolean value, then the system shall reject the configuration with an error naming the offending key.
- AC3: While `includeStateArtifacts` is `false` or absent, the system shall exclude every path under the resolved `stateDir` from delivery commits, ship dirty commits, and pull request branches.
- AC4: When `includeStateArtifacts` is `false` or absent and a state artifact appears in an approved dirty-file list or run files, the system shall leave the artifact uncommitted and report it as excluded.

Architectural Approach:
Goal: Add the boolean configuration key `includeStateArtifacts` (default `false`) to `.sdw/config.json` and its schema so SDW can optionally save the active delivery's workflow state artifacts under the configured `stateDir` (default `.sdw/state/**`) in a dedicated complement commit on the delivery pull request (or a local-only commit on the feature branch when there is no PR), while keeping every implementation commit unchanged.

Test Plan:
If a state artifact is listed in `--dirty-files` or `filesChanged` while `includeStateArtifacts` is false or absent and it still appears in a commit or PR, then the default-false filter must fail verification.
```

### Context Prompt: `00223-task-1-impl` — 00223-us-359-feat-sdw-config-sdw-ship-pr-sdw — Core Logic & Foundation

```markdown
You are implementing Task 1 for "00223-us-359-feat-sdw-config-sdw-ship-pr-sdw". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC1: The system shall seed and schema-validate the top-level boolean `includeStateArtifacts` key with default `false` in `sdw-config` defaults and both `config.schema.json` copies.
- AC2: If `includeStateArtifacts` is present with a non-boolean value, then the system shall reject the configuration with an error naming the offending key.
- AC3: While `includeStateArtifacts` is `false` or absent, the system shall exclude every path under the resolved `stateDir` from delivery commits, ship dirty commits, and pull request branches.
- AC4: When `includeStateArtifacts` is `false` or absent and a state artifact appears in an approved dirty-file list or run files, the system shall leave the artifact uncommitted and report it as excluded.

Architectural Approach:
Goal: Add the boolean configuration key `includeStateArtifacts` (default `false`) to `.sdw/config.json` and its schema so SDW can optionally save the active delivery's workflow state artifacts under the configured `stateDir` (default `.sdw/state/**`) in a dedicated complement commit on the delivery pull request (or a local-only commit on the feature branch when there is no PR), while keeping every implementation commit unchanged.

Test Plan:
If a state artifact is listed in `--dirty-files` or `filesChanged` while `includeStateArtifacts` is false or absent and it still appears in a commit or PR, then the default-false filter must fail verification.
```

### Context Prompt: `00223-task-2-test` — 00223-us-359-feat-sdw-config-sdw-ship-pr-sdw — Test Authoring (Workflows & Integration)

```markdown
You are authoring tests for Task 2 of "00223-us-359-feat-sdw-config-sdw-ship-pr-sdw". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC5: While `includeStateArtifacts` is `true`, the system shall exclude state artifacts from Step 4, Step 6, Step 7, and ship dirty-worktree implementation commits.
- AC6: When `includeStateArtifacts` is `true` and an open pull request exists, the system shall create a dedicated complement commit containing only active-delivery state artifacts and push it to the pull request head branch before review convergence.
- AC7: When `includeStateArtifacts` is `true` and no pull request exists in a real run, the system shall create the dedicated complement commit locally on the feature branch without pushing or creating a pull request.
- AC8: When `includeStateArtifacts` is `true` and state artifacts are ignored by `.gitignore`, the system shall force-add them into the complement commit without modifying `.gitignore`.

Architectural Approach:
Goal: Add the boolean configuration key `includeStateArtifacts` (default `false`) to `.sdw/config.json` and its schema so SDW can optionally save the active delivery's workflow state artifacts under the configured `stateDir` (default `.sdw/state/**`) in a dedicated complement commit on the delivery pull request (or a local-only commit on the feature branch when there is no PR), while keeping every implementation commit unchanged.

Test Plan:
If a state artifact is listed in `--dirty-files` or `filesChanged` while `includeStateArtifacts` is false or absent and it still appears in a commit or PR, then the default-false filter must fail verification.
```

### Context Prompt: `00223-task-2-impl` — 00223-us-359-feat-sdw-config-sdw-ship-pr-sdw — Workflows & Integration

```markdown
You are implementing Task 2 for "00223-us-359-feat-sdw-config-sdw-ship-pr-sdw". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC5: While `includeStateArtifacts` is `true`, the system shall exclude state artifacts from Step 4, Step 6, Step 7, and ship dirty-worktree implementation commits.
- AC6: When `includeStateArtifacts` is `true` and an open pull request exists, the system shall create a dedicated complement commit containing only active-delivery state artifacts and push it to the pull request head branch before review convergence.
- AC7: When `includeStateArtifacts` is `true` and no pull request exists in a real run, the system shall create the dedicated complement commit locally on the feature branch without pushing or creating a pull request.
- AC8: When `includeStateArtifacts` is `true` and state artifacts are ignored by `.gitignore`, the system shall force-add them into the complement commit without modifying `.gitignore`.

Architectural Approach:
Goal: Add the boolean configuration key `includeStateArtifacts` (default `false`) to `.sdw/config.json` and its schema so SDW can optionally save the active delivery's workflow state artifacts under the configured `stateDir` (default `.sdw/state/**`) in a dedicated complement commit on the delivery pull request (or a local-only commit on the feature branch when there is no PR), while keeping every implementation commit unchanged.

Test Plan:
If a state artifact is listed in `--dirty-files` or `filesChanged` while `includeStateArtifacts` is false or absent and it still appears in a commit or PR, then the default-false filter must fail verification.
```

### Context Prompt: `00223-task-3-test` — 00223-us-359-feat-sdw-config-sdw-ship-pr-sdw — Test Authoring (Task 3)

```markdown
You are authoring tests for Task 3 of "00223-us-359-feat-sdw-config-sdw-ship-pr-sdw". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC9: The system shall include only state artifacts belonging to the active run and specification and shall exclude transient files, unrelated historical state files, sandbox artifacts, and worktree files.
- AC10: When `includeStateArtifacts` is `true` and the run is dry-run, sandbox, already merged, or has no artifacts, the system shall skip the complement commit with a recorded reason and shall write nothing in dry-run.
- AC11: When `includeStateArtifacts` is `true` and the complement commit or push fails, the system shall record `artifactCommit.ok: false` and shall leave the delivery result unchanged.

Architectural Approach:
Goal: Add the boolean configuration key `includeStateArtifacts` (default `false`) to `.sdw/config.json` and its schema so SDW can optionally save the active delivery's workflow state artifacts under the configured `stateDir` (default `.sdw/state/**`) in a dedicated complement commit on the delivery pull request (or a local-only commit on the feature branch when there is no PR), while keeping every implementation commit unchanged.

Test Plan:
If a state artifact is listed in `--dirty-files` or `filesChanged` while `includeStateArtifacts` is false or absent and it still appears in a commit or PR, then the default-false filter must fail verification.
```

### Context Prompt: `00223-task-3-impl` — 00223-us-359-feat-sdw-config-sdw-ship-pr-sdw — Task 3

```markdown
You are implementing Task 3 for "00223-us-359-feat-sdw-config-sdw-ship-pr-sdw". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC9: The system shall include only state artifacts belonging to the active run and specification and shall exclude transient files, unrelated historical state files, sandbox artifacts, and worktree files.
- AC10: When `includeStateArtifacts` is `true` and the run is dry-run, sandbox, already merged, or has no artifacts, the system shall skip the complement commit with a recorded reason and shall write nothing in dry-run.
- AC11: When `includeStateArtifacts` is `true` and the complement commit or push fails, the system shall record `artifactCommit.ok: false` and shall leave the delivery result unchanged.

Architectural Approach:
Goal: Add the boolean configuration key `includeStateArtifacts` (default `false`) to `.sdw/config.json` and its schema so SDW can optionally save the active delivery's workflow state artifacts under the configured `stateDir` (default `.sdw/state/**`) in a dedicated complement commit on the delivery pull request (or a local-only commit on the feature branch when there is no PR), while keeping every implementation commit unchanged.

Test Plan:
If a state artifact is listed in `--dirty-files` or `filesChanged` while `includeStateArtifacts` is false or absent and it still appears in a commit or PR, then the default-false filter must fail verification.
```

### Context Prompt: `00223-task-4-test` — 00223-us-359-feat-sdw-config-sdw-ship-pr-sdw — Test Authoring (Task 4)

```markdown
You are authoring tests for Task 4 of "00223-us-359-feat-sdw-config-sdw-ship-pr-sdw". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC12: While reviewing a head containing the complement commit, the system shall exclude resolved `stateDir` paths from SDW-owned code-review, judge, and fixer diffs and shall mark them out of review scope in the pull request body.
- AC13: When a custom `stateDir` is configured, the system shall resolve collection, filtering, and review exclusion against the expanded configured path instead of the default `.sdw/state` literal.
- AC14: While `includeStateArtifacts` is absent, the system shall preserve existing delivery, ship, and commit behavior.

Architectural Approach:
Goal: Add the boolean configuration key `includeStateArtifacts` (default `false`) to `.sdw/config.json` and its schema so SDW can optionally save the active delivery's workflow state artifacts under the configured `stateDir` (default `.sdw/state/**`) in a dedicated complement commit on the delivery pull request (or a local-only commit on the feature branch when there is no PR), while keeping every implementation commit unchanged.

Test Plan:
If a state artifact is listed in `--dirty-files` or `filesChanged` while `includeStateArtifacts` is false or absent and it still appears in a commit or PR, then the default-false filter must fail verification.
```

### Context Prompt: `00223-task-4-impl` — 00223-us-359-feat-sdw-config-sdw-ship-pr-sdw — Task 4

```markdown
You are implementing Task 4 for "00223-us-359-feat-sdw-config-sdw-ship-pr-sdw". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC12: While reviewing a head containing the complement commit, the system shall exclude resolved `stateDir` paths from SDW-owned code-review, judge, and fixer diffs and shall mark them out of review scope in the pull request body.
- AC13: When a custom `stateDir` is configured, the system shall resolve collection, filtering, and review exclusion against the expanded configured path instead of the default `.sdw/state` literal.
- AC14: While `includeStateArtifacts` is absent, the system shall preserve existing delivery, ship, and commit behavior.

Architectural Approach:
Goal: Add the boolean configuration key `includeStateArtifacts` (default `false`) to `.sdw/config.json` and its schema so SDW can optionally save the active delivery's workflow state artifacts under the configured `stateDir` (default `.sdw/state/**`) in a dedicated complement commit on the delivery pull request (or a local-only commit on the feature branch when there is no PR), while keeping every implementation commit unchanged.

Test Plan:
If a state artifact is listed in `--dirty-files` or `filesChanged` while `includeStateArtifacts` is false or absent and it still appears in a commit or PR, then the default-false filter must fail verification.
```

### Context Prompt: `00223-task-5-impl` — 00223-us-359-feat-sdw-config-sdw-ship-pr-sdw — Ordered Step 6

```markdown
You are implementing ordered step 6 for "00223-us-359-feat-sdw-config-sdw-ship-pr-sdw". Satisfy the ordered-step deliverable without modifying test files:

Ordered-step deliverable (step 6): **Update protocols and skill documentation.** Do not change `.gitignore` or state formats while documenting `includeStateArtifacts`, its default, ship-pr-reads-config ownership, intermediate-commit exclusion, before-convergence complement timing, local-only no-PR fallback, ignored-file force-add, active-run scope, snapshot semantics, non-blocking failure recording, and review-scope exclusion in `skills/sdw-ship-pr/references/ship_protocol.md`, `skills/sdw-ship-pr/SKILL.md`, `skills/sdw-run/references/orchestrator_protocol.md`, `skills/sdw-config/references/config_spec.md`, and `.sdw/directory-structure.md`. Regenerate the site island with `node scripts/build-site.cjs` and update `docs/index.html` only if public claims change. Done when: docs name `includeStateArtifacts`, default `false`, both modes, the complement timing and fallback, review-scope exclusion for the configured `stateDir`, and always-excluded paths; `node skills/sdw-rules/scripts/sdw_rules.cjs doctor` passes.

Architectural Approach:
Goal: Add the boolean configuration key `includeStateArtifacts` (default `false`) to `.sdw/config.json` and its schema so SDW can optionally save the active delivery's workflow state artifacts under the configured `stateDir` (default `.sdw/state/**`) in a dedicated complement commit on the delivery pull request (or a local-only commit on the feature branch when there is no PR), while keeping every implementation commit unchanged.

Test Plan:
If a state artifact is listed in `--dirty-files` or `filesChanged` while `includeStateArtifacts` is false or absent and it still appears in a commit or PR, then the default-false filter must fail verification.
```

