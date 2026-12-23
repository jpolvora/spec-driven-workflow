# Step 3 Artifact: DAG Plan

- **Specification Slug:** 00088-llm-model-canonical-validation
- **Run ID:** run-1796853002285-00088-llm-model-canonical-vali
- **Step:** 3 (DAG Generation)
- **Status:** completed
- **Generated At:** 2026-12-09T21:50:03.087Z

## Complexity Analysis

- **Level:** complex
- **Acceptance Criteria Count:** 12
- **Detected Touchpoints:** cli, state, vcs, pr, ui

## Task Decomposition

| Task ID | Title | Dependencies | Covered ACs | Target Files |
|---|---|---|---|---|
| task-1-test | 00088-llm-model-canonical-validation — Test Authoring (Core Logic & Foundation) | none | AC1, AC2, AC3, AC4, AC5, AC6 | `tests/sdw_config_models.test.cjs`<br>`tests/sdw_config_defaults.test.cjs`<br>`tests/fixtures/models.txt` |
| task-1-impl | 00088-llm-model-canonical-validation — Core Logic & Foundation | task-1-test | AC1, AC2, AC3, AC4, AC5, AC6 | `.sdw/config.json`<br>`.sdw/config.schema.json`<br>`skills/sdw-config/SKILL.md`<br>`skills/sdw-rules/SKILL.md`<br>`skills/sdw-config/references/config_spec.md`<br>`skills/sdw-config/scripts/config_defaults.cjs`<br>`skills/sdw-rules/references/product_guarantees.md`<br>`skills/sdw-config/scripts/sdw_config.cjs`<br>`skills/sdw-config/scripts/llm_config.cjs`<br>`scripts/sdw_config.cjs`<br>`scripts/llm_config.cjs` |
| task-2-test | 00088-llm-model-canonical-validation — Test Authoring (Workflows & Integration) | task-1-impl | AC7, AC8, AC9, AC10, AC11, AC12 | `tests/sdw_config_models.test.cjs`<br>`tests/sdw_config_defaults.test.cjs`<br>`tests/fixtures/models.txt` |
| task-2-impl | 00088-llm-model-canonical-validation — Workflows, Verification & PR Integration | task-2-test | AC7, AC8, AC9, AC10, AC11, AC12 | `.sdw/config.json`<br>`.sdw/config.schema.json`<br>`skills/sdw-config/SKILL.md`<br>`skills/sdw-rules/SKILL.md`<br>`skills/sdw-config/references/config_spec.md`<br>`skills/sdw-config/scripts/config_defaults.cjs`<br>`skills/sdw-rules/references/product_guarantees.md`<br>`skills/sdw-config/scripts/sdw_config.cjs`<br>`skills/sdw-config/scripts/llm_config.cjs`<br>`scripts/sdw_config.cjs`<br>`scripts/llm_config.cjs` |

## Task Context Prompts

### Context Prompt: `task-1-test` — 00088-llm-model-canonical-validation — Test Authoring (Core Logic & Foundation)

```markdown
You are authoring tests for Task 1 (Core Logic) of "00088-llm-model-canonical-validation". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: When `sdw-config check` validates an `llmConfig` role whose model is neither `current` nor present in the resolved model catalog, the system shall exit non-zero and name the role, the offending model, and the catalog source.
- AC2: The system shall accept `current` as a valid model for every `llmConfig` role without a catalog lookup.
- AC3: When `sdw-config check` validates a legacy model key, the system shall apply the same canonical-name check that it applies to `llmConfig` roles.
- AC4: Where `--models <path>` is passed to `sdw-config check`, the system shall read the catalog from that file instead of invoking the host command.
- AC5: Where `.sdw/config.json` declares `availableModels`, the system shall use that array as the model catalog when `--models` is absent.
- AC6: When no catalog is available, the system shall report a skipped catalog check as a warning and shall not change the command's exit code because of that skip.

Architectural Approach:
Fail at configuration time, not at dispatch time. Keep the check deterministic for tests and CI by accepting an explicit catalog, shelling out only when that input is absent, and downgrading an unavailable catalog to a warning instead of a hard failure. Never invent model aliases: report the offending value and the catalog source so the operator can pick a real ID.

Test Plan:
`llmConfig.test = "deepseek 41"` fails with the role and value named.
```

### Context Prompt: `task-1-impl` — 00088-llm-model-canonical-validation — Core Logic & Foundation

```markdown
You are implementing Task 1 (Core Logic) for "00088-llm-model-canonical-validation". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC1: When `sdw-config check` validates an `llmConfig` role whose model is neither `current` nor present in the resolved model catalog, the system shall exit non-zero and name the role, the offending model, and the catalog source.
- AC2: The system shall accept `current` as a valid model for every `llmConfig` role without a catalog lookup.
- AC3: When `sdw-config check` validates a legacy model key, the system shall apply the same canonical-name check that it applies to `llmConfig` roles.
- AC4: Where `--models <path>` is passed to `sdw-config check`, the system shall read the catalog from that file instead of invoking the host command.
- AC5: Where `.sdw/config.json` declares `availableModels`, the system shall use that array as the model catalog when `--models` is absent.
- AC6: When no catalog is available, the system shall report a skipped catalog check as a warning and shall not change the command's exit code because of that skip.

Architectural Approach:
Fail at configuration time, not at dispatch time. Keep the check deterministic for tests and CI by accepting an explicit catalog, shelling out only when that input is absent, and downgrading an unavailable catalog to a warning instead of a hard failure. Never invent model aliases: report the offending value and the catalog source so the operator can pick a real ID.
```

### Context Prompt: `task-2-test` — 00088-llm-model-canonical-validation — Test Authoring (Workflows & Integration)

```markdown
You are authoring tests for Task 2 (Workflows & Integration) of "00088-llm-model-canonical-validation". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC7: The system shall document the catalog sources, the `--models` option, and the `current` default in `skills/sdw-config/SKILL.md`.
- AC8: The system shall state in `skills/sdw-rules/SKILL.md` that an llmConfig or model change request validates canonical model names through `sdw-config` before applying, and that `current` is the valid default.
- AC9: When `sdw-config init` writes `.sdw/config.json`, the system shall populate every property that declares a `default` in `.sdw/config.schema.json`, recursively.
- AC10: When `sdw-config sync` executes, the system shall add every absent defaulted property and shall preserve every existing value.
- AC11: When `sdw-config check` finds an absent property that declares a schema default, the system shall report it as a warning and shall not write the file.
- AC12: The system shall derive configuration defaults from `.sdw/config.schema.json` at runtime instead of a hand-maintained default table in code.

Test Plan:
`llmConfig.test = "deepseek 41"` fails with the role and value named.
```

### Context Prompt: `task-2-impl` — 00088-llm-model-canonical-validation — Workflows, Verification & PR Integration

```markdown
You are implementing Task 2 (Workflows & Integration) for "00088-llm-model-canonical-validation". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC7: The system shall document the catalog sources, the `--models` option, and the `current` default in `skills/sdw-config/SKILL.md`.
- AC8: The system shall state in `skills/sdw-rules/SKILL.md` that an llmConfig or model change request validates canonical model names through `sdw-config` before applying, and that `current` is the valid default.
- AC9: When `sdw-config init` writes `.sdw/config.json`, the system shall populate every property that declares a `default` in `.sdw/config.schema.json`, recursively.
- AC10: When `sdw-config sync` executes, the system shall add every absent defaulted property and shall preserve every existing value.
- AC11: When `sdw-config check` finds an absent property that declares a schema default, the system shall report it as a warning and shall not write the file.
- AC12: The system shall derive configuration defaults from `.sdw/config.schema.json` at runtime instead of a hand-maintained default table in code.

Test Plan:
`llmConfig.test = "deepseek 41"` fails with the role and value named.
```

