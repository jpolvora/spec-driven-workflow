# Step 3 Artifact: DAG Plan

- **Specification Slug:** 00126-us-185-task-prompt-spec-prefix-id
- **Run ID:** run-1797190751036-00126-us-185-task-prompt-spec-
- **Step:** 3 (DAG Generation)
- **Status:** completed
- **Generated At:** 2026-12-13T19:39:11.074Z

## Complexity Analysis

- **Level:** standard
- **Acceptance Criteria Count:** 6
- **Detected Touchpoints:** cli, state, vcs, pr, ui

## Task Decomposition

| Task ID | Title | Dependencies | Covered ACs | Target Files |
|---|---|---|---|---|
| task-1-test | 00126-us-185-task-prompt-spec-prefix-id — Test Authoring (Core Logic & Foundation) | none | AC1, AC2, AC3 | `tests/sdw_step_artifacts.test.cjs` |
| task-1-impl | 00126-us-185-task-prompt-spec-prefix-id — Core Logic & Foundation | task-1-test | AC1, AC2, AC3 | `skills/sdw-run/scripts/implementation_runner.cjs`<br>`skills/sdw-run/scripts/artifact_writer.cjs` |
| task-2-test | 00126-us-185-task-prompt-spec-prefix-id — Test Authoring (Workflows & Integration) | task-1-impl | AC4, AC5, AC6 | `tests/sdw_step_artifacts.test.cjs` |
| task-2-impl | 00126-us-185-task-prompt-spec-prefix-id — Workflows & Integration | task-2-test | AC4, AC5, AC6 | `skills/sdw-run/scripts/implementation_runner.cjs`<br>`skills/sdw-run/scripts/artifact_writer.cjs` |

## Task Context Prompts

### Context Prompt: `task-1-test` — 00126-us-185-task-prompt-spec-prefix-id — Test Authoring (Core Logic & Foundation)

```markdown
You are authoring tests for Task 1 of "00126-us-185-task-prompt-spec-prefix-id". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: When a task prompt is rendered for a task under a spec slug with a leading numeric segment, the system shall render the heading as `# Implementation Task Prompt: <specNumber>-<taskId> (<specSlug>)`, for example `00124-task-1-impl` for task `task-1-impl` under spec `00124-us-179-llmconfig-xhigh-max-default-effort`.
- AC2: When a test-author or implementation task prompt is rendered under a numerically-prefixed spec slug, the system shall render the Task Context line as `- **Task ID:** <specNumber>-<taskId>`, for example `00124-task-1-test`.
- AC3: If the spec slug has no leading numeric segment, then the system shall render the bare canonical task id in the heading and the Task ID field, with no malformed prefix and no error.

Architectural Approach:
A dispatched task prompt must identify its spec task at a glance from the heading alone, without renaming the canonical task identity that run state, CLI commands, evidence, and filenames key on.

Test Plan:
Slug without a leading numeric segment renders the bare task id in heading and Task ID field (no `undefined-`, no leading `-`, no crash).
```

### Context Prompt: `task-1-impl` — 00126-us-185-task-prompt-spec-prefix-id — Core Logic & Foundation

```markdown
You are implementing Task 1 for "00126-us-185-task-prompt-spec-prefix-id". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC1: When a task prompt is rendered for a task under a spec slug with a leading numeric segment, the system shall render the heading as `# Implementation Task Prompt: <specNumber>-<taskId> (<specSlug>)`, for example `00124-task-1-impl` for task `task-1-impl` under spec `00124-us-179-llmconfig-xhigh-max-default-effort`.
- AC2: When a test-author or implementation task prompt is rendered under a numerically-prefixed spec slug, the system shall render the Task Context line as `- **Task ID:** <specNumber>-<taskId>`, for example `00124-task-1-test`.
- AC3: If the spec slug has no leading numeric segment, then the system shall render the bare canonical task id in the heading and the Task ID field, with no malformed prefix and no error.

Architectural Approach:
A dispatched task prompt must identify its spec task at a glance from the heading alone, without renaming the canonical task identity that run state, CLI commands, evidence, and filenames key on.

Test Plan:
Slug without a leading numeric segment renders the bare task id in heading and Task ID field (no `undefined-`, no leading `-`, no crash).
```

### Context Prompt: `task-2-test` — 00126-us-185-task-prompt-spec-prefix-id — Test Authoring (Workflows & Integration)

```markdown
You are authoring tests for Task 2 of "00126-us-185-task-prompt-spec-prefix-id". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC4: While any canonical identity surface is rendered or consumed, the system shall keep the bare task id unchanged in run state keys, `--task` CLI values, evidence `taskId` fields, `SDW_TASK_ID`, and prompt/evidence filenames.
- AC5: When the Step 3 artifact renders a Context Prompt heading for a numerically-prefixed spec slug, the system shall use the same `<specNumber>-<taskId>` identifier as the dispatched prompt.
- AC6: The system shall pin the rendering with regression tests covering a numeric-prefixed slug, a slug without a numeric prefix, and unchanged canonical identity surfaces.

Architectural Approach:
A dispatched task prompt must identify its spec task at a glance from the heading alone, without renaming the canonical task identity that run state, CLI commands, evidence, and filenames key on.

Test Plan:
Slug without a leading numeric segment renders the bare task id in heading and Task ID field (no `undefined-`, no leading `-`, no crash).
```

### Context Prompt: `task-2-impl` — 00126-us-185-task-prompt-spec-prefix-id — Workflows & Integration

```markdown
You are implementing Task 2 for "00126-us-185-task-prompt-spec-prefix-id". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC4: While any canonical identity surface is rendered or consumed, the system shall keep the bare task id unchanged in run state keys, `--task` CLI values, evidence `taskId` fields, `SDW_TASK_ID`, and prompt/evidence filenames.
- AC5: When the Step 3 artifact renders a Context Prompt heading for a numerically-prefixed spec slug, the system shall use the same `<specNumber>-<taskId>` identifier as the dispatched prompt.
- AC6: The system shall pin the rendering with regression tests covering a numeric-prefixed slug, a slug without a numeric prefix, and unchanged canonical identity surfaces.

Architectural Approach:
A dispatched task prompt must identify its spec task at a glance from the heading alone, without renaming the canonical task identity that run state, CLI commands, evidence, and filenames key on.

Test Plan:
Slug without a leading numeric segment renders the bare task id in heading and Task ID field (no `undefined-`, no leading `-`, no crash).
```

