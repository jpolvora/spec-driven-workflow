# Step 3 Artifact: DAG Plan

- **Specification Slug:** 00125-us-182-ship-pr-resolution-llm-model-attribution
- **Run ID:** run-1797183962853-00125-us-182-ship-pr-resolutio
- **Step:** 3 (DAG Generation)
- **Status:** completed
- **Generated At:** 2026-12-13T17:46:03.697Z

## Complexity Analysis

- **Level:** low
- **Acceptance Criteria Count:** 4
- **Detected Touchpoints:** cli, state, vcs, pr, ui

## Task Decomposition

| Task ID | Title | Dependencies | Covered ACs | Target Files |
|---|---|---|---|---|
| task-1-test | Author Tests for 00125-us-182-ship-pr-resolution-llm-model-attribution | none | AC1, AC2, AC3, AC4 | `tests/sdw_ship_pr.test.cjs`<br>`tests/sdw_scm_provider.test.cjs` |
| task-1-impl | Implement 00125-us-182-ship-pr-resolution-llm-model-attribution | task-1-test | AC1, AC2, AC3, AC4 | `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs`<br>`skills/sdw-ship-pr/SKILL.md`<br>`skills/sdw-ship-pr/references/ship_protocol.md` |

## Task Context Prompts

### Context Prompt: `task-1-test` — Author Tests for 00125-us-182-ship-pr-resolution-llm-model-attribution

```markdown
You are authoring tests for the feature "00125-us-182-ship-pr-resolution-llm-model-attribution". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: The system shall post `LLM model: <canonical-id>` verbatim when `resolve-thread --model <canonical-id>` is supplied, for any provider shape, and the string `sdw-ship-pr` shall never appear as a model value.
- AC2: The system shall resolve the footer model for convergence and `cmdResolveThread` through the shared role resolution (`resolveLlmConfig`, ship/fixer roles) or the acting agent's dispatch envelope, introducing no hardcoded provider prefix or vendor-CLI probing in `sdw-ship-pr`.
- AC3: When no detection source yields a concrete canonical id, the system shall render exactly `LLM model: unknown - maybe <id> (detected in config.json)` with `<id>` the config-detected role value, and shall never omit the footer.
- AC4: The system shall pin the fix with regression tests: no `'sdw-ship-pr'` model sentinel remains in `sdw_ship_pr.cjs`, no hardcoded provider prefix appears in its resolution path, and existing provider rendering behavior (`LLM model: deepseek-chat` for caller-supplied models) still passes.

Architectural Approach:
Resolution comments must truthfully attribute the acting agent's model through the framework's existing role/envelope resolution, with an explicit unknown-marker fallback instead of fabricated attribution.

Test Plan:
Input rejection test case: resolution with unresolvable identity must post the `unknown - maybe <id> (detected in config.json)` footer, never `sdw-ship-pr` and never no footer.
```

### Context Prompt: `task-1-impl` — Implement 00125-us-182-ship-pr-resolution-llm-model-attribution

```markdown
You are implementing the feature "00125-us-182-ship-pr-resolution-llm-model-attribution". Satisfy the existing test suite for the following acceptance criteria without modifying test files:
- AC1: The system shall post `LLM model: <canonical-id>` verbatim when `resolve-thread --model <canonical-id>` is supplied, for any provider shape, and the string `sdw-ship-pr` shall never appear as a model value.
- AC2: The system shall resolve the footer model for convergence and `cmdResolveThread` through the shared role resolution (`resolveLlmConfig`, ship/fixer roles) or the acting agent's dispatch envelope, introducing no hardcoded provider prefix or vendor-CLI probing in `sdw-ship-pr`.
- AC3: When no detection source yields a concrete canonical id, the system shall render exactly `LLM model: unknown - maybe <id> (detected in config.json)` with `<id>` the config-detected role value, and shall never omit the footer.
- AC4: The system shall pin the fix with regression tests: no `'sdw-ship-pr'` model sentinel remains in `sdw_ship_pr.cjs`, no hardcoded provider prefix appears in its resolution path, and existing provider rendering behavior (`LLM model: deepseek-chat` for caller-supplied models) still passes.

Architectural Approach:
Resolution comments must truthfully attribute the acting agent's model through the framework's existing role/envelope resolution, with an explicit unknown-marker fallback instead of fabricated attribution.

Test Plan:
Input rejection test case: resolution with unresolvable identity must post the `unknown - maybe <id> (detected in config.json)` footer, never `sdw-ship-pr` and never no footer.
```

