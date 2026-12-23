# Step 3 Artifact: DAG Plan

- **Specification Slug:** 00120-us-171-retro-retro-102-sdw-run-resume-m
- **Run ID:** run-1797168556400-00120-us-171-retro-retro-102-s
- **Step:** 3 (DAG Generation)
- **Status:** completed
- **Generated At:** 2026-12-13T13:29:17.191Z

## Complexity Analysis

- **Level:** low
- **Acceptance Criteria Count:** 1
- **Detected Touchpoints:** cli, state, vcs, pr, ui

## Task Decomposition

| Task ID | Title | Dependencies | Covered ACs | Target Files |
|---|---|---|---|---|
| task-1-test | Author Tests for 00120-us-171-retro-retro-102-sdw-run-resume-m | none | AC1 | inferred |
| task-1-impl | Implement 00120-us-171-retro-retro-102-sdw-run-resume-m | task-1-test | AC1 | `skills/sdw-run/scripts/sdw_run.cjs`<br>`skills/sdw-run/scripts/state_manager.cjs`<br>`skills/sdw-run/scripts/spec_derivation.cjs`<br>`skills/sdw-run/scripts/spec_grilling.cjs`<br>`skills/sdw-run/scripts/dag_planner.cjs`<br>`skills/sdw-run/scripts/score_evaluator.cjs`<br>`skills/sdw-code-review/scripts/sdw_code_review.cjs` |

## Task Context Prompts

### Context Prompt: `task-1-test` — Author Tests for 00120-us-171-retro-retro-102-sdw-run-resume-m

```markdown
You are authoring tests for the feature "00120-us-171-retro-retro-102-sdw-run-resume-m". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: The system shall deliver requirements for remote work item #171: Retro RETRO-102: sdw-run resume must re-drive ship convergence/merge for review_pending runs
```

### Context Prompt: `task-1-impl` — Implement 00120-us-171-retro-retro-102-sdw-run-resume-m

```markdown
You are implementing the feature "00120-us-171-retro-retro-102-sdw-run-resume-m". Satisfy the existing test suite for the following acceptance criteria without modifying test files:
- AC1: The system shall deliver requirements for remote work item #171: Retro RETRO-102: sdw-run resume must re-drive ship convergence/merge for review_pending runs
```

