# Step 3 Artifact: DAG Plan

- **Specification Slug:** 00187-us-294-fix-sdw-run-harness-detection-pr
- **Run ID:** run-1797552714341-00187-us-294-fix-sdw-run-harne
- **Step:** 3 (DAG Generation)
- **Status:** completed
- **Exec Mode:** sequential
- **Fallback Reason:** no-worktrees
- **Generated At:** 2026-12-18T00:12:07.274Z

## Complexity Analysis

- **Level:** low
- **Acceptance Criteria Count:** 4
- **Detected Touchpoints:** cli, state, vcs, pr, ui

## Task Decomposition

| Task ID | Title | Dependencies | Covered ACs | Target Files |
|---|---|---|---|---|
| task-1-test | Author Tests for 00187-us-294-fix-sdw-run-harness-detection-pr | none | AC1, AC2, AC3, AC4 | `tests/sdw_harness_adapters.test.cjs` |
| task-1-impl | Implement 00187-us-294-fix-sdw-run-harness-detection-pr | task-1-test | AC1, AC2, AC3, AC4 | `skills/sdw-run/scripts/harness_adapters.cjs`<br>`.sdw/config.json`<br>`skills/sdw-spec/scripts/validate_spec.cjs` |

## Exact Files Coverage

| Path | Assigning Tasks | Status | Waiver Reason |
|---|---|---|---|
| `skills/sdw-run/scripts/harness_adapters.cjs` | task-1-impl | assigned | - |
| `tests/sdw_harness_adapters.test.cjs` | task-1-test | assigned | - |

## Ordered-step Coverage

| Step | Covering Task | Reason |
|---|---|---|
| 1 | task-1-impl | - |
| 2 | task-1-impl | - |

## Task Context Prompts

### Context Prompt: `00187-task-1-test` — Author Tests for 00187-us-294-fix-sdw-run-harness-detection-pr

```markdown
You are authoring tests for the feature "00187-us-294-fix-sdw-run-harness-detection-pr". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: When the environment carries OpenCode session markers and the homedir also carries another harness install marker, the system shall detect `opencode` as the active harness.
- AC2: When `harness.adapter` is `auto` in an OpenCode session, the system shall dispatch subagents with harness `opencode` in the envelope identity and command.
- AC3: When no session or install markers match, the system shall keep the existing `generic` fallback unchanged.
- AC4: When `harness.adapter` names an explicit adapter, the system shall keep honoring that configuration over detection exactly as today.

Architectural Approach:
Automatic harness detection shall identify the harness that is actually running the current session, and every subagent dispatch shall inherit that harness in its envelope identity and command.

Test Plan:
Environment carries only `OPENCODE_API_KEY` in a non-OpenCode shell: expect detection to follow the documented marker set for `opencode` rather than inventing new session requirements in this change.
```

### Context Prompt: `00187-task-1-impl` — Implement 00187-us-294-fix-sdw-run-harness-detection-pr

```markdown
You are implementing the feature "00187-us-294-fix-sdw-run-harness-detection-pr". Satisfy the existing test suite for the following acceptance criteria without modifying test files:
- AC1: When the environment carries OpenCode session markers and the homedir also carries another harness install marker, the system shall detect `opencode` as the active harness.
- AC2: When `harness.adapter` is `auto` in an OpenCode session, the system shall dispatch subagents with harness `opencode` in the envelope identity and command.
- AC3: When no session or install markers match, the system shall keep the existing `generic` fallback unchanged.
- AC4: When `harness.adapter` names an explicit adapter, the system shall keep honoring that configuration over detection exactly as today.

Architectural Approach:
Automatic harness detection shall identify the harness that is actually running the current session, and every subagent dispatch shall inherit that harness in its envelope identity and command.

Test Plan:
Environment carries only `OPENCODE_API_KEY` in a non-OpenCode shell: expect detection to follow the documented marker set for `opencode` rather than inventing new session requirements in this change.
```

