# Step 3 Artifact: DAG Plan

- **Specification Slug:** 00091-feat-add-dsh-deepseek-harness-as-an-auto
- **Run ID:** run-1797019721749-00091-feat-add-dsh-deepseek-ha
- **Step:** 3 (DAG Generation)
- **Status:** completed
- **Generated At:** 2026-12-11T20:08:41.778Z

## Complexity Analysis

- **Level:** complex
- **Acceptance Criteria Count:** 9
- **Detected Touchpoints:** cli, state, pr, ui

## Task Decomposition

| Task ID | Title | Dependencies | Covered ACs | Target Files |
|---|---|---|---|---|
| task-1-test | 00091-feat-add-dsh-deepseek-harness-as-an-auto — Test Authoring (Core Logic & Foundation) | none | AC1, AC2, AC3, AC4, AC5 | `tests/sdw_harness_adapters.test.cjs` |
| task-1-impl | 00091-feat-add-dsh-deepseek-harness-as-an-auto — Core Logic & Foundation | task-1-test | AC1, AC2, AC3, AC4, AC5 | `.sdw/config.json`<br>`.sdw/config.schema.json`<br>`skills/sdw-config/references/config.schema.json`<br>`skills/sdw-run/scripts/harness_adapters.cjs` |
| task-2-test | 00091-feat-add-dsh-deepseek-harness-as-an-auto — Test Authoring (Workflows & Integration) | task-1-impl | AC6, AC7, AC8, AC9 | `tests/sdw_harness_adapters.test.cjs` |
| task-2-impl | 00091-feat-add-dsh-deepseek-harness-as-an-auto — Workflows, Verification & PR Integration | task-2-test | AC6, AC7, AC8, AC9 | `.sdw/config.json`<br>`.sdw/config.schema.json`<br>`skills/sdw-config/references/config.schema.json`<br>`skills/sdw-run/scripts/harness_adapters.cjs` |

## Task Context Prompts

### Context Prompt: `task-1-test` — 00091-feat-add-dsh-deepseek-harness-as-an-auto — Test Authoring (Core Logic & Foundation)

```markdown
You are authoring tests for Task 1 (Core Logic) of "00091-feat-add-dsh-deepseek-harness-as-an-auto". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: The system shall accept `dsh` as a `harness.adapter` value in config schema validation (`sdw-config check` passes with `adapter: "dsh"`), and both schema copies (`.sdw/config.schema.json`, `skills/sdw-config/references/config.schema.json`) shall list it in the enum.
- AC2: When `harness.adapter` is `auto` and the environment carries `DSH_USER_AGENT_SUFFIX` starting with `dsh-profile/`, the system shall detect the active harness as `dsh`.
- AC3: When `DSH_USER_AGENT_SUFFIX` is absent or lacks the `dsh-profile/` prefix, the system shall not detect `dsh`, regardless of any `~/.dsh` directory present on disk (no filesystem fallback).
- AC4: When dispatch formats a task for the `dsh` adapter, the system shall emit a `cli` envelope whose command starts with `dsh headless ` and carries the shared prompt instruction text (prompt-file instruction when a prompt file exists, otherwise the provided prompt content).
- AC5: The `dsh` dispatch envelope shall record the resolved model and effort, and shall not pass the resolved model as a CLI flag token in the command.

Architectural Approach:
Establish deterministic architectural standards, test criteria, and automated verification boundaries for feat: add dsh (DeepSeek Harness) as an auto-detectable configurable harness adapter (extension of spec 00078 harness adapters).

Test Plan:
Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
```

### Context Prompt: `task-1-impl` — 00091-feat-add-dsh-deepseek-harness-as-an-auto — Core Logic & Foundation

```markdown
You are implementing Task 1 (Core Logic) for "00091-feat-add-dsh-deepseek-harness-as-an-auto". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC1: The system shall accept `dsh` as a `harness.adapter` value in config schema validation (`sdw-config check` passes with `adapter: "dsh"`), and both schema copies (`.sdw/config.schema.json`, `skills/sdw-config/references/config.schema.json`) shall list it in the enum.
- AC2: When `harness.adapter` is `auto` and the environment carries `DSH_USER_AGENT_SUFFIX` starting with `dsh-profile/`, the system shall detect the active harness as `dsh`.
- AC3: When `DSH_USER_AGENT_SUFFIX` is absent or lacks the `dsh-profile/` prefix, the system shall not detect `dsh`, regardless of any `~/.dsh` directory present on disk (no filesystem fallback).
- AC4: When dispatch formats a task for the `dsh` adapter, the system shall emit a `cli` envelope whose command starts with `dsh headless ` and carries the shared prompt instruction text (prompt-file instruction when a prompt file exists, otherwise the provided prompt content).
- AC5: The `dsh` dispatch envelope shall record the resolved model and effort, and shall not pass the resolved model as a CLI flag token in the command.

Architectural Approach:
Establish deterministic architectural standards, test criteria, and automated verification boundaries for feat: add dsh (DeepSeek Harness) as an auto-detectable configurable harness adapter (extension of spec 00078 harness adapters).
```

### Context Prompt: `task-2-test` — 00091-feat-add-dsh-deepseek-harness-as-an-auto — Test Authoring (Workflows & Integration)

```markdown
You are authoring tests for Task 2 (Workflows & Integration) of "00091-feat-add-dsh-deepseek-harness-as-an-auto". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC6: The system shall keep every existing adapter's detection and dispatch behavior unchanged, including marker precedence for antigravity, claude-code, opencode and cursor, the `generic` fallthrough, and the warn-and-fall-back behavior for unrecognized adapter values.
- AC7: The harness confirmation/prompt modality for `dsh` shall resolve to the same default as `generic`.
- AC8: When `harness` is absent from `.sdw/config.json`, the system shall keep defaulting `adapter` to `auto` and `sdw-config check` shall pass the scaffolded default configuration.
- AC9: The system shall enumerate `dsh`, with its `DSH_USER_AGENT_SUFFIX` detection marker and headless dispatch, in user-facing adapter listings (the `FEATURES.md` harness-adapters description and any config reference table that lists adapter values).

Test Plan:
Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
```

### Context Prompt: `task-2-impl` — 00091-feat-add-dsh-deepseek-harness-as-an-auto — Workflows, Verification & PR Integration

```markdown
You are implementing Task 2 (Workflows & Integration) for "00091-feat-add-dsh-deepseek-harness-as-an-auto". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC6: The system shall keep every existing adapter's detection and dispatch behavior unchanged, including marker precedence for antigravity, claude-code, opencode and cursor, the `generic` fallthrough, and the warn-and-fall-back behavior for unrecognized adapter values.
- AC7: The harness confirmation/prompt modality for `dsh` shall resolve to the same default as `generic`.
- AC8: When `harness` is absent from `.sdw/config.json`, the system shall keep defaulting `adapter` to `auto` and `sdw-config check` shall pass the scaffolded default configuration.
- AC9: The system shall enumerate `dsh`, with its `DSH_USER_AGENT_SUFFIX` detection marker and headless dispatch, in user-facing adapter listings (the `FEATURES.md` harness-adapters description and any config reference table that lists adapter values).

Test Plan:
Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
```

