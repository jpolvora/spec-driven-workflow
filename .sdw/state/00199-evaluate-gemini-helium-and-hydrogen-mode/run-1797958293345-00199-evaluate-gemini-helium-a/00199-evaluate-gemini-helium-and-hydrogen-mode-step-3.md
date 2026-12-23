# Step 3 Artifact: DAG Plan

- **Specification Slug:** 00199-evaluate-gemini-helium-and-hydrogen-mode
- **Run ID:** run-1797958293345-00199-evaluate-gemini-helium-a
- **Step:** 3 (DAG Generation)
- **Status:** completed
- **Exec Mode:** sequential
- **Fallback Reason:** no-worktrees
- **Generated At:** 2026-12-22T16:51:46.028Z

## Complexity Analysis

- **Level:** complex
- **Acceptance Criteria Count:** 15
- **Detected Touchpoints:** cli, state, vcs, pr, ui

## Task Decomposition

| Task ID | Title | Dependencies | Covered ACs | Target Files |
|---|---|---|---|---|
| task-1-test | 00199-evaluate-gemini-helium-and-hydrogen-mode — Test Authoring (Core Logic & Foundation) | none | AC1, AC2, AC3, AC4, AC5 | `tests/sdw_harness_adapters.test.cjs`<br>`tests/sdw_config_models.test.cjs` |
| task-1-impl | 00199-evaluate-gemini-helium-and-hydrogen-mode — Core Logic & Foundation | task-1-test | AC1, AC2, AC3, AC4, AC5 | `skills/sdw-run/scripts/harness_adapters.cjs`<br>`.sdw/config.json`<br>`skills/sdw-config/scripts/sdw_config.cjs`<br>`skills/sdw-config/references/llm_config_migration.md`<br>`skills/sdw-run/references/orchestrator_protocol.md` |
| task-2-test | 00199-evaluate-gemini-helium-and-hydrogen-mode — Test Authoring (Workflows & Integration) | task-1-impl | AC6, AC7, AC8, AC9, AC10 | `tests/sdw_harness_adapters.test.cjs`<br>`tests/sdw_config_models.test.cjs` |
| task-2-impl | 00199-evaluate-gemini-helium-and-hydrogen-mode — Workflows & Integration | task-2-test | AC6, AC7, AC8, AC9, AC10 | `skills/sdw-retro/scripts/find_session_transcript.cjs`<br>`skills/sdw-rules/scripts/sdw_rules.cjs`<br>`skills/sdw-spec/scripts/validate_spec.cjs`<br>`console.log(JSON.stringify(require('./skills/sdw-run/scripts/harness_adapters.cjs').diagnoseHarness(process.env`<br>`AGENTS.md` |
| task-3-test | 00199-evaluate-gemini-helium-and-hydrogen-mode — Test Authoring (Task 3) | task-2-impl | AC11, AC12, AC13, AC14, AC15 | `tests/sdw_harness_adapters.test.cjs`<br>`tests/sdw_config_models.test.cjs` |
| task-3-impl | 00199-evaluate-gemini-helium-and-hydrogen-mode — Task 3 | task-3-test | AC11, AC12, AC13, AC14, AC15 | `README.md` |
| task-4-impl | 00199-evaluate-gemini-helium-and-hydrogen-mode — Ordered Step 4 | task-3-impl | all | `skills/sdw-config/references/llm_config_migration.md`<br>`skills/sdw-run/references/orchestrator_protocol.md`<br>`FEATURES.md`<br>`tests/sdw_harness_adapters.test.cjs`<br>`.sdw/config.json` |

## Exact Files Coverage

| Path | Assigning Tasks | Status | Waiver Reason |
|---|---|---|---|
| `skills/sdw-run/scripts/harness_adapters.cjs` | task-1-impl | assigned | - |
| `skills/sdw-config/scripts/sdw_config.cjs` | task-1-impl | assigned | - |
| `skills/sdw-config/references/llm_config_migration.md` | task-1-impl, task-4-impl | assigned | - |
| `skills/sdw-run/references/orchestrator_protocol.md` | task-1-impl, task-4-impl | assigned | - |
| `FEATURES.md` | task-4-impl | assigned | - |
| `tests/sdw_harness_adapters.test.cjs` | task-1-test, task-2-test, task-3-test, task-4-impl | assigned | - |
| `tests/sdw_config_models.test.cjs` | task-1-test, task-2-test, task-3-test | assigned | - |

## Ordered-step Coverage

| Step | Covering Task | Reason |
|---|---|---|
| 1 | task-1-impl | - |
| 2 | task-1-impl | - |
| 3 | task-1-impl | - |
| 4 | task-4-impl | - |
| 5 | task-1-impl | - |

## Task Context Prompts

### Context Prompt: `00199-task-1-test` — 00199-evaluate-gemini-helium-and-hydrogen-mode — Test Authoring (Core Logic & Foundation)

```markdown
You are authoring tests for Task 1 of "00199-evaluate-gemini-helium-and-hydrogen-mode". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: When the environment carries `ANTIGRAVITY_CONVERSATION_ID`, `ANTIGRAVITY_ROOT_CONVERSATION_ID`, `ANTIGRAVITY_TRAJECTORY_ID`, or `ANTIGRAVITY_AGENT`, the system shall classify the `antigravity` match as session evidence in `isSessionEvidence()`.
- AC2: When both `ANTIGRAVITY_CONVERSATION_ID` and `OPENCODE_SESSION_ID` are present in the environment, the system shall detect `antigravity` ahead of `opencode` in `detectHarness()`.
- AC3: When only the `~/.gemini/antigravity` filesystem marker is present alongside `OPENCODE_SESSION_ID`, the system shall detect `opencode` ahead of `antigravity`.
- AC4: When `formatDispatch()` targets `antigravity` and the resolved effort is `default` or not in `none|low|medium|high|xhigh|max`, the system shall omit `--effort` from the emitted CLI command.
- AC5: When `formatDispatch()` targets `antigravity` with an unsuffixed or omitted model and an effective effort in `none|low|medium|high|xhigh|max`, the system shall emit `--effort <value>` in the CLI command.

Architectural Approach:
Evaluate Google Gemini Helium and Gemini Hydrogen models for Spec-Driven Workflow (SDW) compatibility on the Google Antigravity (`agy`) harness, fix concrete `agy` CLI dispatch and session auto-detection defects verified against `agy` v1.5.27, support `agy models` as a model-catalog fallback in `sdw-config check`, and document low-cost, high-benefit `llmConfig` and `harness.effortVariants` profiles for Gemini models under `agy`.

Test Plan:
`ANTIGRAVITY_CONVERSATION_ID` unset and only `~/.gemini/antigravity` present alongside `OPENCODE_SESSION_ID`: expect `opencode` to win (install marker never beats foreign session evidence).
```

### Context Prompt: `00199-task-1-impl` — 00199-evaluate-gemini-helium-and-hydrogen-mode — Core Logic & Foundation

```markdown
You are implementing Task 1 for "00199-evaluate-gemini-helium-and-hydrogen-mode". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC1: When the environment carries `ANTIGRAVITY_CONVERSATION_ID`, `ANTIGRAVITY_ROOT_CONVERSATION_ID`, `ANTIGRAVITY_TRAJECTORY_ID`, or `ANTIGRAVITY_AGENT`, the system shall classify the `antigravity` match as session evidence in `isSessionEvidence()`.
- AC2: When both `ANTIGRAVITY_CONVERSATION_ID` and `OPENCODE_SESSION_ID` are present in the environment, the system shall detect `antigravity` ahead of `opencode` in `detectHarness()`.
- AC3: When only the `~/.gemini/antigravity` filesystem marker is present alongside `OPENCODE_SESSION_ID`, the system shall detect `opencode` ahead of `antigravity`.
- AC4: When `formatDispatch()` targets `antigravity` and the resolved effort is `default` or not in `none|low|medium|high|xhigh|max`, the system shall omit `--effort` from the emitted CLI command.
- AC5: When `formatDispatch()` targets `antigravity` with an unsuffixed or omitted model and an effective effort in `none|low|medium|high|xhigh|max`, the system shall emit `--effort <value>` in the CLI command.

Architectural Approach:
Evaluate Google Gemini Helium and Gemini Hydrogen models for Spec-Driven Workflow (SDW) compatibility on the Google Antigravity (`agy`) harness, fix concrete `agy` CLI dispatch and session auto-detection defects verified against `agy` v1.5.27, support `agy models` as a model-catalog fallback in `sdw-config check`, and document low-cost, high-benefit `llmConfig` and `harness.effortVariants` profiles for Gemini models under `agy`.

Test Plan:
`ANTIGRAVITY_CONVERSATION_ID` unset and only `~/.gemini/antigravity` present alongside `OPENCODE_SESSION_ID`: expect `opencode` to win (install marker never beats foreign session evidence).
```

### Context Prompt: `00199-task-2-test` — 00199-evaluate-gemini-helium-and-hydrogen-mode — Test Authoring (Workflows & Integration)

```markdown
You are authoring tests for Task 2 of "00199-evaluate-gemini-helium-and-hydrogen-mode". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC6: When `formatDispatch()` targets `antigravity` with a model ID ending in `-(none|low|medium|high|xhigh|max)`, the system shall omit `--effort` from the emitted CLI command.
- AC7: When `formatDispatch()` targets `antigravity`, the system shall include `--disable-slash-commands` in the emitted CLI command.
- AC8: When `formatDispatch()` targets `antigravity`, the system shall map read-only roles (`judge`, `reviewer`) to `--mode plan`.
- AC9: When `formatDispatch()` targets `antigravity`, the system shall map writer roles (`implement`, `test`, `fixer`) to `--mode accept-edits`.
- AC10: Where a positive numeric `timeoutMs` option is passed to `formatDispatch()` for `antigravity`, the system shall emit `--print-timeout <ceil(timeoutMs/1000)>s`.

Architectural Approach:
Evaluate Google Gemini Helium and Gemini Hydrogen models for Spec-Driven Workflow (SDW) compatibility on the Google Antigravity (`agy`) harness, fix concrete `agy` CLI dispatch and session auto-detection defects verified against `agy` v1.5.27, support `agy models` as a model-catalog fallback in `sdw-config check`, and document low-cost, high-benefit `llmConfig` and `harness.effortVariants` profiles for Gemini models under `agy`.

Test Plan:
`ANTIGRAVITY_CONVERSATION_ID` unset and only `~/.gemini/antigravity` present alongside `OPENCODE_SESSION_ID`: expect `opencode` to win (install marker never beats foreign session evidence).
```

### Context Prompt: `00199-task-2-impl` — 00199-evaluate-gemini-helium-and-hydrogen-mode — Workflows & Integration

```markdown
You are implementing Task 2 for "00199-evaluate-gemini-helium-and-hydrogen-mode". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC6: When `formatDispatch()` targets `antigravity` with a model ID ending in `-(none|low|medium|high|xhigh|max)`, the system shall omit `--effort` from the emitted CLI command.
- AC7: When `formatDispatch()` targets `antigravity`, the system shall include `--disable-slash-commands` in the emitted CLI command.
- AC8: When `formatDispatch()` targets `antigravity`, the system shall map read-only roles (`judge`, `reviewer`) to `--mode plan`.
- AC9: When `formatDispatch()` targets `antigravity`, the system shall map writer roles (`implement`, `test`, `fixer`) to `--mode accept-edits`.
- AC10: Where a positive numeric `timeoutMs` option is passed to `formatDispatch()` for `antigravity`, the system shall emit `--print-timeout <ceil(timeoutMs/1000)>s`.

Architectural Approach:
Evaluate Google Gemini Helium and Gemini Hydrogen models for Spec-Driven Workflow (SDW) compatibility on the Google Antigravity (`agy`) harness, fix concrete `agy` CLI dispatch and session auto-detection defects verified against `agy` v1.5.27, support `agy models` as a model-catalog fallback in `sdw-config check`, and document low-cost, high-benefit `llmConfig` and `harness.effortVariants` profiles for Gemini models under `agy`.

Test Plan:
`ANTIGRAVITY_CONVERSATION_ID` unset and only `~/.gemini/antigravity` present alongside `OPENCODE_SESSION_ID`: expect `opencode` to win (install marker never beats foreign session evidence).
```

### Context Prompt: `00199-task-3-test` — 00199-evaluate-gemini-helium-and-hydrogen-mode — Test Authoring (Task 3)

```markdown
You are authoring tests for Task 3 of "00199-evaluate-gemini-helium-and-hydrogen-mode". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC11: When `--models` and `config.availableModels` are absent under an active `antigravity` harness, the system shall query `agy models` before `opencode models` in `resolveModelCatalog()`.
- AC12: While `--models` or a non-empty `config.availableModels` array is supplied, the system shall preserve catalog precedence without invoking `agy models`.
- AC13: The system shall preserve existing dispatch command shapes and confirmation modalities for all non-Antigravity adapters (`dsh`, `claude-code`, `cursor-sdk`, `cursor`, `opencode`, `muse`, `generic`).
- AC14: The system shall document Profiles A, B, and C using verified `agy models` IDs in `skills/sdw-config/references/llm_config_migration.md`.
- AC15: The system shall document the updated Antigravity session markers and `agy -p` dispatch contract in `skills/sdw-run/references/orchestrator_protocol.md`.

Architectural Approach:
Evaluate Google Gemini Helium and Gemini Hydrogen models for Spec-Driven Workflow (SDW) compatibility on the Google Antigravity (`agy`) harness, fix concrete `agy` CLI dispatch and session auto-detection defects verified against `agy` v1.5.27, support `agy models` as a model-catalog fallback in `sdw-config check`, and document low-cost, high-benefit `llmConfig` and `harness.effortVariants` profiles for Gemini models under `agy`.

Test Plan:
`ANTIGRAVITY_CONVERSATION_ID` unset and only `~/.gemini/antigravity` present alongside `OPENCODE_SESSION_ID`: expect `opencode` to win (install marker never beats foreign session evidence).
```

### Context Prompt: `00199-task-3-impl` — 00199-evaluate-gemini-helium-and-hydrogen-mode — Task 3

```markdown
You are implementing Task 3 for "00199-evaluate-gemini-helium-and-hydrogen-mode". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC11: When `--models` and `config.availableModels` are absent under an active `antigravity` harness, the system shall query `agy models` before `opencode models` in `resolveModelCatalog()`.
- AC12: While `--models` or a non-empty `config.availableModels` array is supplied, the system shall preserve catalog precedence without invoking `agy models`.
- AC13: The system shall preserve existing dispatch command shapes and confirmation modalities for all non-Antigravity adapters (`dsh`, `claude-code`, `cursor-sdk`, `cursor`, `opencode`, `muse`, `generic`).
- AC14: The system shall document Profiles A, B, and C using verified `agy models` IDs in `skills/sdw-config/references/llm_config_migration.md`.
- AC15: The system shall document the updated Antigravity session markers and `agy -p` dispatch contract in `skills/sdw-run/references/orchestrator_protocol.md`.

Architectural Approach:
Evaluate Google Gemini Helium and Gemini Hydrogen models for Spec-Driven Workflow (SDW) compatibility on the Google Antigravity (`agy`) harness, fix concrete `agy` CLI dispatch and session auto-detection defects verified against `agy` v1.5.27, support `agy models` as a model-catalog fallback in `sdw-config check`, and document low-cost, high-benefit `llmConfig` and `harness.effortVariants` profiles for Gemini models under `agy`.

Test Plan:
`ANTIGRAVITY_CONVERSATION_ID` unset and only `~/.gemini/antigravity` present alongside `OPENCODE_SESSION_ID`: expect `opencode` to win (install marker never beats foreign session evidence).
```

### Context Prompt: `00199-task-4-impl` — 00199-evaluate-gemini-helium-and-hydrogen-mode — Ordered Step 4

```markdown
You are implementing ordered step 4 for "00199-evaluate-gemini-helium-and-hydrogen-mode". Satisfy the ordered-step deliverable without modifying test files:

Ordered-step deliverable (step 4): **Document Gemini Helium/Hydrogen compatibility, profiles, and `agy` flags.** Update `skills/sdw-config/references/llm_config_migration.md` with Profiles A/B/C and the `harness.effortVariants` snippet plus the `agy models` validation caveat. Update `skills/sdw-run/references/orchestrator_protocol.md` section 11 with the Antigravity session markers, updated `agy -p` command shape, and optional `--output-format json` / `--json-schema` note (and never-default `--dangerously-skip-permissions`). Keep `FEATURES.md` aligned with the `agy -p --effort` contract assertions in `tests/sdw_harness_adapters.test.cjs`. Do not edit `.sdw/config.json`. Done when: both reference files and `FEATURES.md` match the implemented behavior and contain no absolute OS paths or unverified hard-coded version pins.

Architectural Approach:
Evaluate Google Gemini Helium and Gemini Hydrogen models for Spec-Driven Workflow (SDW) compatibility on the Google Antigravity (`agy`) harness, fix concrete `agy` CLI dispatch and session auto-detection defects verified against `agy` v1.5.27, support `agy models` as a model-catalog fallback in `sdw-config check`, and document low-cost, high-benefit `llmConfig` and `harness.effortVariants` profiles for Gemini models under `agy`.

Test Plan:
`ANTIGRAVITY_CONVERSATION_ID` unset and only `~/.gemini/antigravity` present alongside `OPENCODE_SESSION_ID`: expect `opencode` to win (install marker never beats foreign session evidence).
```

