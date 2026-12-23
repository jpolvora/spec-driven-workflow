# Step 3 Artifact: DAG Plan

- **Specification Slug:** 00165-us-243-fix-sdw-config-publish-retro-can
- **Run ID:** run-1797371351902-00165-us-243-fix-sdw-config-pu
- **Step:** 3 (DAG Generation)
- **Status:** completed
- **Generated At:** 2026-12-15T21:49:12.834Z

## Complexity Analysis

- **Level:** low
- **Acceptance Criteria Count:** 4
- **Detected Touchpoints:** cli, state, vcs, pr, ui

## Task Decomposition

| Task ID | Title | Dependencies | Covered ACs | Target Files |
|---|---|---|---|---|
| task-1-test | Author Tests for 00165-us-243-fix-sdw-config-publish-retro-can | none | AC1, AC2, AC3, AC4 | `tests/sdw_effort_xhigh_max_default.test.cjs`<br>`tests/sdw_fault_injection_governance.test.cjs`<br>`tests/sdw_config.test.cjs`<br>`tests/sdw_config_defaults.test.cjs`<br>`tests/sdw_retro_autonomous_candidates.test.cjs` |
| task-1-impl | Implement 00165-us-243-fix-sdw-config-publish-retro-can | task-1-test | AC1, AC2, AC3, AC4 | `skills/sdw-config/scripts/sdw_config.cjs`<br>`skills/sdw-retro/scripts/retro.cjs`<br>`.sdw/config.schema.json`<br>`skills/sdw-config/references/config.schema.json`<br>`.sdw/config.json`<br>`skills/sdw-spec/scripts/validate_spec.cjs`<br>`.sdw/specs/00165-us-243-fix-sdw-config-publish-retro-can.md`<br>`skills/sdw-memory/scripts/sdw_memory.cjs` |

## Task Context Prompts

### Context Prompt: `00165-task-1-test` — Author Tests for 00165-us-243-fix-sdw-config-publish-retro-can

```markdown
You are authoring tests for the feature "00165-us-243-fix-sdw-config-publish-retro-can". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: The sdw-config system shall define `retro.candidateMode` (string enum `subagent|command|none`, default `none`), `retro.candidateModel` (string or null, default null), and `retro.candidateEffort` (string or null, enum `low|medium|high|null`, default null) in both `.sdw/config.schema.json` and `skills/sdw-config/references/config.schema.json`, keeping the two copies byte-identical.
- AC2: When `retro.candidateMode` is set in `.sdw/config.json`, the `sdw-config check` command shall pass with no schema-validation error naming that key.
- AC3: When `sdw-config sync` runs against a workspace config that lacks the three candidate keys, the system shall add them with their schema defaults while preserving every existing configured value.
- AC4: When the test suite runs on Node 22, the system shall pass `tests/sdw_config_defaults.test.cjs`, `tests/sdw_retro_autonomous_candidates.test.cjs`, and the full `npm test` suite.

Architectural Approach:
Publish `retro.candidateMode`, `retro.candidateModel`, and `retro.candidateEffort` in both shipped `config.schema.json` copies exactly as the embedded `DEFAULT_SCHEMA` already declares them, so a workspace can materialize them through `sdw-config init`/`sync` and schema-aware validators stop rejecting a key that `sdw-retro` already reads.

Test Plan:
Only one schema copy is updated: expect the byte-identity tests (`tests/sdw_effort_xhigh_max_default.test.cjs` AC3, `tests/sdw_fault_injection_governance.test.cjs` 00116 AC8) to fail rather than shipping mismatched copies.
```

### Context Prompt: `00165-task-1-impl` — Implement 00165-us-243-fix-sdw-config-publish-retro-can

```markdown
You are implementing the feature "00165-us-243-fix-sdw-config-publish-retro-can". Satisfy the existing test suite for the following acceptance criteria without modifying test files:
- AC1: The sdw-config system shall define `retro.candidateMode` (string enum `subagent|command|none`, default `none`), `retro.candidateModel` (string or null, default null), and `retro.candidateEffort` (string or null, enum `low|medium|high|null`, default null) in both `.sdw/config.schema.json` and `skills/sdw-config/references/config.schema.json`, keeping the two copies byte-identical.
- AC2: When `retro.candidateMode` is set in `.sdw/config.json`, the `sdw-config check` command shall pass with no schema-validation error naming that key.
- AC3: When `sdw-config sync` runs against a workspace config that lacks the three candidate keys, the system shall add them with their schema defaults while preserving every existing configured value.
- AC4: When the test suite runs on Node 22, the system shall pass `tests/sdw_config_defaults.test.cjs`, `tests/sdw_retro_autonomous_candidates.test.cjs`, and the full `npm test` suite.

Architectural Approach:
Publish `retro.candidateMode`, `retro.candidateModel`, and `retro.candidateEffort` in both shipped `config.schema.json` copies exactly as the embedded `DEFAULT_SCHEMA` already declares them, so a workspace can materialize them through `sdw-config init`/`sync` and schema-aware validators stop rejecting a key that `sdw-retro` already reads.

Test Plan:
Only one schema copy is updated: expect the byte-identity tests (`tests/sdw_effort_xhigh_max_default.test.cjs` AC3, `tests/sdw_fault_injection_governance.test.cjs` 00116 AC8) to fail rather than shipping mismatched copies.
```

