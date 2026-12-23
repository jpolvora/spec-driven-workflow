# Step 3 Artifact: DAG Plan

- **Specification Slug:** 00124-us-179-llmconfig-xhigh-max-default-effort
- **Run ID:** run-1797186987870-00124-us-179-llmconfig-xhigh-m
- **Step:** 3 (DAG Generation)
- **Status:** completed
- **Generated At:** 2026-12-13T18:36:28.665Z

## Complexity Analysis

- **Level:** low
- **Acceptance Criteria Count:** 4
- **Detected Touchpoints:** cli, state, vcs, pr, ui

## Task Decomposition

| Task ID | Title | Dependencies | Covered ACs | Target Files |
|---|---|---|---|---|
| task-1-test | Author Tests for 00124-us-179-llmconfig-xhigh-max-default-effort | none | AC1, AC2, AC3, AC4 | inferred |
| task-1-impl | Implement 00124-us-179-llmconfig-xhigh-max-default-effort | task-1-test | AC1, AC2, AC3, AC4 | `skills/sdw-config/scripts/sdw_config.cjs`<br>`skills/sdw-config/references/config.schema.json`<br>`.sdw/config.schema.json`<br>`skills/sdw-config/references/config_spec.md`<br>`skills/sdw-run/scripts/sdw_run.cjs`<br>`skills/sdw-run/scripts/score_evaluator.cjs`<br>`skills/sdw-run/scripts/review_evaluator.cjs`<br>`skills/sdw-run/scripts/harness_adapters.cjs`<br>`.sdw/config.json` |

## Task Context Prompts

### Context Prompt: `task-1-test` — Author Tests for 00124-us-179-llmconfig-xhigh-max-default-effort

```markdown
You are authoring tests for the feature "00124-us-179-llmconfig-xhigh-max-default-effort". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: The system shall accept `effort` values `low`, `medium`, `high`, `xhigh`, `max`, and `default` for every `llmConfig` role and for `harness.subagent.defaultEffort` in `sdw-config check`, and shall reject any other value.
- AC2: The system shall carry the configured effort verbatim into dispatch envelopes for judge, reviewer, fixer, implement, and test roles, with no clamping to `high` or silent translation, so `xhigh`/`max`/`default` reach the harness adapter unchanged.
- AC3: The system shall keep `skills/sdw-config/references/config.schema.json` byte-identical to `.sdw/config.schema.json`, and both shall enumerate the full effort set in sync with `sdw_config.cjs` validation and `config_spec.md`.
- AC4: The system shall leave legacy free-form effort keys (`scoring.judgeEffort`, `codeReview.effort`) behaving exactly as today.

Architectural Approach:
Let users select the full effort vocabulary their models actually expose, per role, without framework enums silently narrowing model capabilities.

Test Plan:
Input rejection test case: an unknown effort value (e.g. `ultra`) must fail `sdw-config check` with a descriptive error.
```

### Context Prompt: `task-1-impl` — Implement 00124-us-179-llmconfig-xhigh-max-default-effort

```markdown
You are implementing the feature "00124-us-179-llmconfig-xhigh-max-default-effort". Satisfy the existing test suite for the following acceptance criteria without modifying test files:
- AC1: The system shall accept `effort` values `low`, `medium`, `high`, `xhigh`, `max`, and `default` for every `llmConfig` role and for `harness.subagent.defaultEffort` in `sdw-config check`, and shall reject any other value.
- AC2: The system shall carry the configured effort verbatim into dispatch envelopes for judge, reviewer, fixer, implement, and test roles, with no clamping to `high` or silent translation, so `xhigh`/`max`/`default` reach the harness adapter unchanged.
- AC3: The system shall keep `skills/sdw-config/references/config.schema.json` byte-identical to `.sdw/config.schema.json`, and both shall enumerate the full effort set in sync with `sdw_config.cjs` validation and `config_spec.md`.
- AC4: The system shall leave legacy free-form effort keys (`scoring.judgeEffort`, `codeReview.effort`) behaving exactly as today.

Architectural Approach:
Let users select the full effort vocabulary their models actually expose, per role, without framework enums silently narrowing model capabilities.

Test Plan:
Input rejection test case: an unknown effort value (e.g. `ultra`) must fail `sdw-config check` with a descriptive error.
```

