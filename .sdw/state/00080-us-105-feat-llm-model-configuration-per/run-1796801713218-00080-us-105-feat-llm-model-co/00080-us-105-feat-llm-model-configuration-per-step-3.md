# Step 3 Artifact: DAG Plan

- **Specification Slug:** 00080-us-105-feat-llm-model-configuration-per
- **Run ID:** run-1796801713218-00080-us-105-feat-llm-model-co
- **Step:** 3 (DAG Generation)
- **Status:** completed
- **Generated At:** 2026-12-09T07:35:13.242Z

## Complexity Analysis

- **Level:** complex
- **Acceptance Criteria Count:** 9
- **Detected Touchpoints:** cli, state, vcs, pr, ui

## Task Decomposition

| Task ID | Title | Dependencies | Covered ACs | Target Files |
|---|---|---|---|---|
| task-1-test | 00080-us-105-feat-llm-model-configuration-per — Test Authoring (Core Logic & Foundation) | none | AC1, AC2, AC3, AC4, AC5 | inferred |
| task-1-impl | 00080-us-105-feat-llm-model-configuration-per — Core Logic & Foundation | task-1-test | AC1, AC2, AC3, AC4, AC5 | `.sdw/config.json`<br>`skills/sdw-run/scripts/harness_adapters.cjs`<br>`skills/sdw-run/scripts/score_evaluator.cjs`<br>`skills/sdw-run/scripts/review_evaluator.cjs`<br>`.sdw/config.schema.json` |
| task-2-test | 00080-us-105-feat-llm-model-configuration-per — Test Authoring (Workflows & Integration) | task-1-impl | AC6, AC7, AC8, AC9 | inferred |
| task-2-impl | 00080-us-105-feat-llm-model-configuration-per — Workflows, Verification & PR Integration | task-2-test | AC6, AC7, AC8, AC9 | `.sdw/config.json`<br>`skills/sdw-run/scripts/harness_adapters.cjs`<br>`skills/sdw-run/scripts/score_evaluator.cjs`<br>`skills/sdw-run/scripts/review_evaluator.cjs`<br>`.sdw/config.schema.json` |

## Task Context Prompts

### Context Prompt: `task-1-test` — 00080-us-105-feat-llm-model-configuration-per — Test Authoring (Core Logic & Foundation)

```markdown
You are authoring tests for Task 1 (Core Logic) of "00080-us-105-feat-llm-model-configuration-per". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: The system shall support an `llmConfig` section with keys `orch`, `implement`, `test`, `judge`, `reviewer`, `fixer`, `ship`, `retro`, and `refine` where absent, null, or `"current"` inherits the harness model and unknown keys fail validation.
- AC2: The system shall resolve each role as the explicit `llmConfig` value first, then the legacy per-section knob, then `"current"` while documenting legacy knobs as supported overrides.
- AC3: The system shall carry the resolved model and effort in every subagent dispatch envelope for `implement`, `test`, `judge`, `reviewer`, and `fixer` across all harness adapters.
- AC4: While a role executes in `command` or `host` mode, the system shall record the resolved model key without changing harness dispatch behaviour.
- AC5: The system shall fail `sdw-doctor check` on invalid `llmConfig` keys or values and report the effective model, effort, and source per role in `sdw-config check`.

Architectural Approach:
Establish deterministic architectural standards, test criteria, and automated verification boundaries for feat: llm model configuration per agent role (llmConfig).

Test Plan:
Unknown `llmConfig` key rejected: `sdw-doctor check` fails with a descriptive unknown-key error.
```

### Context Prompt: `task-1-impl` — 00080-us-105-feat-llm-model-configuration-per — Core Logic & Foundation

```markdown
You are implementing Task 1 (Core Logic) for "00080-us-105-feat-llm-model-configuration-per". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC1: The system shall support an `llmConfig` section with keys `orch`, `implement`, `test`, `judge`, `reviewer`, `fixer`, `ship`, `retro`, and `refine` where absent, null, or `"current"` inherits the harness model and unknown keys fail validation.
- AC2: The system shall resolve each role as the explicit `llmConfig` value first, then the legacy per-section knob, then `"current"` while documenting legacy knobs as supported overrides.
- AC3: The system shall carry the resolved model and effort in every subagent dispatch envelope for `implement`, `test`, `judge`, `reviewer`, and `fixer` across all harness adapters.
- AC4: While a role executes in `command` or `host` mode, the system shall record the resolved model key without changing harness dispatch behaviour.
- AC5: The system shall fail `sdw-doctor check` on invalid `llmConfig` keys or values and report the effective model, effort, and source per role in `sdw-config check`.

Architectural Approach:
Establish deterministic architectural standards, test criteria, and automated verification boundaries for feat: llm model configuration per agent role (llmConfig).
```

### Context Prompt: `task-2-test` — 00080-us-105-feat-llm-model-configuration-per — Test Authoring (Workflows & Integration)

```markdown
You are authoring tests for Task 2 (Workflows & Integration) of "00080-us-105-feat-llm-model-configuration-per". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC6: The system shall publish a migration note mapping scattered legacy knobs to the unified table with recipes for strong implement models and cheap judge and reviewer models.
- AC7: While `llmConfig` is absent, the system shall preserve existing resolution behaviour for every role.
- AC8: While a configured model is unavailable in the active harness, the system shall fall back to `current` and log the role, the requested model, and the fallback source without failing the run.
- AC9: The system shall instruct every skill dispatch prompt for `sdw-run`, `sdw-batch`, `ship`, `review`, `fixer`, `retro`, and `refine` to honor the resolved model passed in the envelope or default to `current` in a harness-agnostic way.

Test Plan:
Unknown `llmConfig` key rejected: `sdw-doctor check` fails with a descriptive unknown-key error.
```

### Context Prompt: `task-2-impl` — 00080-us-105-feat-llm-model-configuration-per — Workflows, Verification & PR Integration

```markdown
You are implementing Task 2 (Workflows & Integration) for "00080-us-105-feat-llm-model-configuration-per". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC6: The system shall publish a migration note mapping scattered legacy knobs to the unified table with recipes for strong implement models and cheap judge and reviewer models.
- AC7: While `llmConfig` is absent, the system shall preserve existing resolution behaviour for every role.
- AC8: While a configured model is unavailable in the active harness, the system shall fall back to `current` and log the role, the requested model, and the fallback source without failing the run.
- AC9: The system shall instruct every skill dispatch prompt for `sdw-run`, `sdw-batch`, `ship`, `review`, `fixer`, `retro`, and `refine` to honor the resolved model passed in the envelope or default to `current` in a harness-agnostic way.

Test Plan:
Unknown `llmConfig` key rejected: `sdw-doctor check` fails with a descriptive unknown-key error.
```

