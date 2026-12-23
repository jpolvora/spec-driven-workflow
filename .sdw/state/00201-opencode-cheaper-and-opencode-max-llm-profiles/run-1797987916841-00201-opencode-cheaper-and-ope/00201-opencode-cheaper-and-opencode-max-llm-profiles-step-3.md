# Step 3 Artifact: DAG Plan

- **Specification Slug:** 00201-opencode-cheaper-and-opencode-max-llm-profiles
- **Run ID:** run-1797987916841-00201-opencode-cheaper-and-ope
- **Step:** 3 (DAG Generation)
- **Status:** completed
- **Exec Mode:** sequential
- **Fallback Reason:** no-worktrees
- **Generated At:** 2026-12-23T01:05:33.737Z

## Complexity Analysis

- **Level:** complex
- **Acceptance Criteria Count:** 10
- **Detected Touchpoints:** cli, state, vcs, pr, ui

## Task Decomposition

| Task ID | Title | Dependencies | Covered ACs | Target Files |
|---|---|---|---|---|
| task-1-test | 00201-opencode-cheaper-and-opencode-max-llm-profiles — Test Authoring (Core Logic & Foundation) | none | AC1, AC2, AC3, AC4 | `tests/sdw_llm_profiles.test.cjs` |
| task-1-impl | 00201-opencode-cheaper-and-opencode-max-llm-profiles — Core Logic & Foundation | task-1-test | AC1, AC2, AC3, AC4 | `skills/sdw-config/scripts/llm_config.cjs`<br>`opencode-go/muse-ember-1.1`<br>`.sdw/config.schema.json`<br>`skills/sdw-config/references/config.schema.json` |
| task-2-test | 00201-opencode-cheaper-and-opencode-max-llm-profiles — Test Authoring (Workflows & Integration) | task-1-impl | AC5, AC6, AC7 | inferred |
| task-2-impl | 00201-opencode-cheaper-and-opencode-max-llm-profiles — Workflows & Integration | task-2-test | AC5, AC6, AC7 | `skills/sdw-config/scripts/sdw_config.cjs`<br>`skills/sdw-config/SKILL.md`<br>`skills/sdw-config/references/config_spec.md`<br>`skills/sdw-config/references/llm_config_migration.md` |
| task-3-test | 00201-opencode-cheaper-and-opencode-max-llm-profiles — Test Authoring (Task 3) | task-2-impl | AC8, AC9, AC10 | inferred |
| task-3-impl | 00201-opencode-cheaper-and-opencode-max-llm-profiles — Task 3 | task-3-test | AC8, AC9, AC10 | `docs/index.html`<br>`.sdw/config.json`<br>`FEATURES.md`<br>`GLOSSARY.md` |
| task-4-impl | 00201-opencode-cheaper-and-opencode-max-llm-profiles — Exact Files Overflow | task-3-impl | all | `README.md` |

## Exact Files Coverage

| Path | Assigning Tasks | Status | Waiver Reason |
|---|---|---|---|
| `skills/sdw-config/scripts/llm_config.cjs` | task-1-impl | assigned | - |
| `skills/sdw-config/scripts/sdw_config.cjs` | task-2-impl | assigned | - |
| `.sdw/config.schema.json` | task-1-impl | assigned | - |
| `skills/sdw-config/references/config.schema.json` | task-1-impl | assigned | - |
| `.sdw/config.json` | task-3-impl | assigned | - |
| `tests/sdw_llm_profiles.test.cjs` | task-1-test | assigned | - |
| `skills/sdw-config/SKILL.md` | task-2-impl | assigned | - |
| `skills/sdw-config/references/config_spec.md` | task-2-impl | assigned | - |
| `skills/sdw-config/references/llm_config_migration.md` | task-2-impl | assigned | - |
| `FEATURES.md` | task-3-impl | assigned | - |
| `GLOSSARY.md` | task-3-impl | assigned | - |
| `README.md` | task-4-impl | assigned | - |
| `docs/index.html` | task-3-impl | assigned | - |

## Ordered-step Coverage

| Step | Covering Task | Reason |
|---|---|---|
| 1 | task-1-impl | - |
| 2 | task-3-impl | - |
| 3 | task-2-impl | - |
| 4 | task-1-test | - |

## Task Context Prompts

### Context Prompt: `00201-task-1-test` — 00201-opencode-cheaper-and-opencode-max-llm-profiles — Test Authoring (Core Logic & Foundation)

```markdown
You are authoring tests for Task 1 of "00201-opencode-cheaper-and-opencode-max-llm-profiles". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: The system shall resolve any user-defined `profiles.<name>` object (9 valid roles), including a novel key such as `opencode-power`, through `activeProfile` selection with no code change, falling back to `current` for roles the custom profile omits.
- AC2: The system shall expose a builtin `opencode-cheaper` profile whose nine roles are cell-for-cell the former `opencode` builtin: `orch` `current`; `implement`, `test`, `reviewer`, `fixer`, `ship`, `retro` → `opencode-go/beam-contributor`/`high`; `judge` → `opencode-go/subq-savant-1.4-free`/`high`; `refine` → `opencode-go/subq-savant-1.4-free`/`default`.
- AC3: The system shall expose a builtin `opencode-max` profile cell-for-cell as: `orch` `current`; `implement` → `opencode-go/muse-ember-1.1`/`max`; `test` → `opencode-go/deepseek-v4.1-flash`/`max`; `judge` → `opencode-go/kimi-k3.1-pro-fast`/`high`; `reviewer` → `opencode-go/muse-ember-1.1`/`high`; `fixer` → `opencode-go/kimi-k3.1-pro-fast`/`high`; `ship` → `opencode-go/hy4-flash`/`high`; `retro` → `opencode-go/beam-contributor`/`high`; `refine` → `opencode-go/muse-ember-1.1`/`high`.
- AC4: When `sdw-config init` scaffolds a workspace, the system shall seed both `opencode-cheaper` and `opencode-max` under `profiles`; when `sync` runs on a config lacking a builtin, the system shall add it from the schema default without overwriting a present, customized value.

Architectural Approach:
Seed two OpenCode Go builtin LLM profiles, `opencode-cheaper` and `opencode-max`, alongside the existing `default` and `antigravity` builtins, so a user switches the whole 9-role `llmConfig` surface between a proven cheap recipe and a maximum-intelligence recipe with one `activeProfile` edit, and can keep defining their own profiles (for example `opencode-power`) in `.sdw/config.json` with no code change.

Test Plan:
`activeProfile: "opencode"` with no custom key → `check` fails naming the unknown profile (AC5).
```

### Context Prompt: `00201-task-1-impl` — 00201-opencode-cheaper-and-opencode-max-llm-profiles — Core Logic & Foundation

```markdown
You are implementing Task 1 for "00201-opencode-cheaper-and-opencode-max-llm-profiles". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC1: The system shall resolve any user-defined `profiles.<name>` object (9 valid roles), including a novel key such as `opencode-power`, through `activeProfile` selection with no code change, falling back to `current` for roles the custom profile omits.
- AC2: The system shall expose a builtin `opencode-cheaper` profile whose nine roles are cell-for-cell the former `opencode` builtin: `orch` `current`; `implement`, `test`, `reviewer`, `fixer`, `ship`, `retro` → `opencode-go/beam-contributor`/`high`; `judge` → `opencode-go/subq-savant-1.4-free`/`high`; `refine` → `opencode-go/subq-savant-1.4-free`/`default`.
- AC3: The system shall expose a builtin `opencode-max` profile cell-for-cell as: `orch` `current`; `implement` → `opencode-go/muse-ember-1.1`/`max`; `test` → `opencode-go/deepseek-v4.1-flash`/`max`; `judge` → `opencode-go/kimi-k3.1-pro-fast`/`high`; `reviewer` → `opencode-go/muse-ember-1.1`/`high`; `fixer` → `opencode-go/kimi-k3.1-pro-fast`/`high`; `ship` → `opencode-go/hy4-flash`/`high`; `retro` → `opencode-go/beam-contributor`/`high`; `refine` → `opencode-go/muse-ember-1.1`/`high`.
- AC4: When `sdw-config init` scaffolds a workspace, the system shall seed both `opencode-cheaper` and `opencode-max` under `profiles`; when `sync` runs on a config lacking a builtin, the system shall add it from the schema default without overwriting a present, customized value.

Architectural Approach:
Seed two OpenCode Go builtin LLM profiles, `opencode-cheaper` and `opencode-max`, alongside the existing `default` and `antigravity` builtins, so a user switches the whole 9-role `llmConfig` surface between a proven cheap recipe and a maximum-intelligence recipe with one `activeProfile` edit, and can keep defining their own profiles (for example `opencode-power`) in `.sdw/config.json` with no code change.

Test Plan:
`activeProfile: "opencode"` with no custom key → `check` fails naming the unknown profile (AC5).
```

### Context Prompt: `00201-task-2-test` — 00201-opencode-cheaper-and-opencode-max-llm-profiles — Test Authoring (Workflows & Integration)

```markdown
You are authoring tests for Task 2 of "00201-opencode-cheaper-and-opencode-max-llm-profiles". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC5: If `activeProfile` names `opencode` and no custom `profiles.opencode` key exists, then the system shall fail `sdw-config check` validation naming the unknown profile and shall leave no `opencode` builtin in `BUILTIN_PROFILES` or any schema copy.
- AC6: While `opencode-cheaper` or `opencode-max` is the active profile, the system shall pass canonical validation in `sdw-config check` for every non-`current` model in it against the live `opencode models` catalog and `availableModels`.
- AC7: The system shall reject any profile effort outside the closed enum, and for models declared in `harness.effortVariants` (`deepseek-v4.1-flash`, `hy4-flash`, `muse-ember-1.1`) the builtin efforts shall be members of the declared variants.

Architectural Approach:
Seed two OpenCode Go builtin LLM profiles, `opencode-cheaper` and `opencode-max`, alongside the existing `default` and `antigravity` builtins, so a user switches the whole 9-role `llmConfig` surface between a proven cheap recipe and a maximum-intelligence recipe with one `activeProfile` edit, and can keep defining their own profiles (for example `opencode-power`) in `.sdw/config.json` with no code change.

Test Plan:
`activeProfile: "opencode"` with no custom key → `check` fails naming the unknown profile (AC5).
```

### Context Prompt: `00201-task-2-impl` — 00201-opencode-cheaper-and-opencode-max-llm-profiles — Workflows & Integration

```markdown
You are implementing Task 2 for "00201-opencode-cheaper-and-opencode-max-llm-profiles". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC5: If `activeProfile` names `opencode` and no custom `profiles.opencode` key exists, then the system shall fail `sdw-config check` validation naming the unknown profile and shall leave no `opencode` builtin in `BUILTIN_PROFILES` or any schema copy.
- AC6: While `opencode-cheaper` or `opencode-max` is the active profile, the system shall pass canonical validation in `sdw-config check` for every non-`current` model in it against the live `opencode models` catalog and `availableModels`.
- AC7: The system shall reject any profile effort outside the closed enum, and for models declared in `harness.effortVariants` (`deepseek-v4.1-flash`, `hy4-flash`, `muse-ember-1.1`) the builtin efforts shall be members of the declared variants.

Architectural Approach:
Seed two OpenCode Go builtin LLM profiles, `opencode-cheaper` and `opencode-max`, alongside the existing `default` and `antigravity` builtins, so a user switches the whole 9-role `llmConfig` surface between a proven cheap recipe and a maximum-intelligence recipe with one `activeProfile` edit, and can keep defining their own profiles (for example `opencode-power`) in `.sdw/config.json` with no code change.

Test Plan:
`activeProfile: "opencode"` with no custom key → `check` fails naming the unknown profile (AC5).
```

### Context Prompt: `00201-task-3-test` — 00201-opencode-cheaper-and-opencode-max-llm-profiles — Test Authoring (Task 3)

```markdown
You are authoring tests for Task 3 of "00201-opencode-cheaper-and-opencode-max-llm-profiles". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC8: The system shall carry `opencode-cheaper` and `opencode-max` in this repository's `.sdw/config.json`, keep the `opencode-go/*` subset of `availableModels` equal to the live catalog (no `hy4`), keep this repository's custom `profiles.opencode` object with its rebalanced values unchanged, and leave `activeProfile` at `opencode`.
- AC9: The system shall state the cheap/max/custom profile recipes consistently in `sdw-config` skill docs, `FEATURES.md`, `GLOSSARY.md`, and the regenerated site, with the site tests passing.
- AC10: While a profile is inactive, the system shall preserve 00200 behavior: schema shape validated for every profile, catalog membership checked only for the active profile plus explicit `llmConfig` overrides, and a mid-session `activeProfile` edit applying from the next dispatch; `npm test` shall pass.

Architectural Approach:
Seed two OpenCode Go builtin LLM profiles, `opencode-cheaper` and `opencode-max`, alongside the existing `default` and `antigravity` builtins, so a user switches the whole 9-role `llmConfig` surface between a proven cheap recipe and a maximum-intelligence recipe with one `activeProfile` edit, and can keep defining their own profiles (for example `opencode-power`) in `.sdw/config.json` with no code change.

Test Plan:
`activeProfile: "opencode"` with no custom key → `check` fails naming the unknown profile (AC5).
```

### Context Prompt: `00201-task-3-impl` — 00201-opencode-cheaper-and-opencode-max-llm-profiles — Task 3

```markdown
You are implementing Task 3 for "00201-opencode-cheaper-and-opencode-max-llm-profiles". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC8: The system shall carry `opencode-cheaper` and `opencode-max` in this repository's `.sdw/config.json`, keep the `opencode-go/*` subset of `availableModels` equal to the live catalog (no `hy4`), keep this repository's custom `profiles.opencode` object with its rebalanced values unchanged, and leave `activeProfile` at `opencode`.
- AC9: The system shall state the cheap/max/custom profile recipes consistently in `sdw-config` skill docs, `FEATURES.md`, `GLOSSARY.md`, and the regenerated site, with the site tests passing.
- AC10: While a profile is inactive, the system shall preserve 00200 behavior: schema shape validated for every profile, catalog membership checked only for the active profile plus explicit `llmConfig` overrides, and a mid-session `activeProfile` edit applying from the next dispatch; `npm test` shall pass.

Architectural Approach:
Seed two OpenCode Go builtin LLM profiles, `opencode-cheaper` and `opencode-max`, alongside the existing `default` and `antigravity` builtins, so a user switches the whole 9-role `llmConfig` surface between a proven cheap recipe and a maximum-intelligence recipe with one `activeProfile` edit, and can keep defining their own profiles (for example `opencode-power`) in `.sdw/config.json` with no code change.

Test Plan:
`activeProfile: "opencode"` with no custom key → `check` fails naming the unknown profile (AC5).
```

### Context Prompt: `00201-task-4-impl` — 00201-opencode-cheaper-and-opencode-max-llm-profiles — Exact Files Overflow

```markdown
You are implementing the declared Exact files assigned to the overflow task for "00201-opencode-cheaper-and-opencode-max-llm-profiles": README.md

Architectural Approach:
Seed two OpenCode Go builtin LLM profiles, `opencode-cheaper` and `opencode-max`, alongside the existing `default` and `antigravity` builtins, so a user switches the whole 9-role `llmConfig` surface between a proven cheap recipe and a maximum-intelligence recipe with one `activeProfile` edit, and can keep defining their own profiles (for example `opencode-power`) in `.sdw/config.json` with no code change.

Test Plan:
`activeProfile: "opencode"` with no custom key → `check` fails naming the unknown profile (AC5).
```

