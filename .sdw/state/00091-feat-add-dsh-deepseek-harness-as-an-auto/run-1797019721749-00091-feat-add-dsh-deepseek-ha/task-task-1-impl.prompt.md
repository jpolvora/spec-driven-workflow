# Implementation Task Prompt: task-1-impl (00091-feat-add-dsh-deepseek-harness-as-an-auto)

## Task Context
- **Task ID:** task-1-impl
- **Task Title:** 00091-feat-add-dsh-deepseek-harness-as-an-auto — Core Logic & Foundation
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00091-feat-add-dsh-deepseek-harness-as-an-auto.md
- **Specification Slug:** 00091-feat-add-dsh-deepseek-harness-as-an-auto
- **Run ID:** run-1797019721749-00091-feat-add-dsh-deepseek-ha
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00091-feat-add-dsh-deepseek-harness-as-an-auto/run-1797019721749-00091-feat-add-dsh-deepseek-ha/task-task-1-impl.evidence.json`

## Description
Implement core modules, state management, and baseline logic to satisfy test suite without modifying test files.

## Assigned Acceptance Criteria
- AC1: The system shall accept `dsh` as a `harness.adapter` value in config schema validation (`sdw-config check` passes with `adapter: "dsh"`), and both schema copies (`.sdw/config.schema.json`, `skills/sdw-config/references/config.schema.json`) shall list it in the enum.
- AC2: When `harness.adapter` is `auto` and the environment carries `DSH_USER_AGENT_SUFFIX` starting with `dsh-profile/`, the system shall detect the active harness as `dsh`.
- AC3: When `DSH_USER_AGENT_SUFFIX` is absent or lacks the `dsh-profile/` prefix, the system shall not detect `dsh`, regardless of any `~/.dsh` directory present on disk (no filesystem fallback).
- AC4: When dispatch formats a task for the `dsh` adapter, the system shall emit a `cli` envelope whose command starts with `dsh headless ` and carries the shared prompt instruction text (prompt-file instruction when a prompt file exists, otherwise the provided prompt content).
- AC5: The `dsh` dispatch envelope shall record the resolved model and effort, and shall not pass the resolved model as a CLI flag token in the command.

## Remaining Acceptance Criteria (do not regress)
Other tasks own these criteria. Do not claim them and do not break them:
- AC6
- AC7
- AC8
- AC9
- AC10
- AC11

## Target Files
- `.sdw/config.json`
- `.sdw/config.schema.json`
- `skills/sdw-config/references/config.schema.json`
- `skills/sdw-run/scripts/harness_adapters.cjs`

## Scope Fence
- **Permitted:** only production code files (the target files above, plus new production files required by the assigned criteria). All test files are explicitly excluded.
- **Forbidden:** modifying test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*). Test file modifications are strictly prohibited.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00091-feat-add-dsh-deepseek-harness-as-an-auto.md`); report a needed spec change instead.

## Dependency Context
Previously accepted tasks this task builds on:
- task-1-test: Added failing 00091 AC1-AC5 tests for the dsh adapter (schema validation and both schema copies, DSH_USER_AGENT_SUFFIX auto-detection, no ~/.dsh filesystem fallback, dsh headless cli envelope with shared prompt text, and model/effort recorded without a model CLI flag) and updated stale adapter-enum assertions in the same file to include dsh order-agnostically. No production code was modified. — files: tests/sdw_harness_adapters.test.cjs

## Architectural Guidance
You are implementing Task 1 (Core Logic) for "00091-feat-add-dsh-deepseek-harness-as-an-auto". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC1: The system shall accept `dsh` as a `harness.adapter` value in config schema validation (`sdw-config check` passes with `adapter: "dsh"`), and both schema copies (`.sdw/config.schema.json`, `skills/sdw-config/references/config.schema.json`) shall list it in the enum.
- AC2: When `harness.adapter` is `auto` and the environment carries `DSH_USER_AGENT_SUFFIX` starting with `dsh-profile/`, the system shall detect the active harness as `dsh`.
- AC3: When `DSH_USER_AGENT_SUFFIX` is absent or lacks the `dsh-profile/` prefix, the system shall not detect `dsh`, regardless of any `~/.dsh` directory present on disk (no filesystem fallback).
- AC4: When dispatch formats a task for the `dsh` adapter, the system shall emit a `cli` envelope whose command starts with `dsh headless ` and carries the shared prompt instruction text (prompt-file instruction when a prompt file exists, otherwise the provided prompt content).
- AC5: The `dsh` dispatch envelope shall record the resolved model and effort, and shall not pass the resolved model as a CLI flag token in the command.

Architectural Approach:
Establish deterministic architectural standards, test criteria, and automated verification boundaries for feat: add dsh (DeepSeek Harness) as an auto-detectable configurable harness adapter (extension of spec 00078 harness adapters).

## Implementation Instructions
Satisfy the existing test suite. Modifying test files is strictly prohibited.

## Implementation Rules (sdw-rules)
Load and follow the shared `sdw-rules` skill before acting (installed under `.agents/skills/sdw-rules/` or `skills/sdw-rules/`). It is the canonical source for the rules below.
- **Simplicity first:** write the minimum code that satisfies the assigned criteria; no speculative abstraction, layering, or configurability.
- **Surgical changes:** touch only the scope fence; no drive-by refactors, renames, or formatting churn.
- **No unrequested features:** implement exactly what the assigned criteria require.

## Test Discipline
- **While iterating:** run only the focused check for the files you touched, such as the single test file that covers them, one case, or `node --check` for syntax; do not re-run the full suite after every edit.
- **Full suite only when required:** the change touches a shared helper, an area shared by several tasks, or a gate failure outside this task's scope; record the run and the reason in `tests`.
- **Before reporting:** run the full suite once and record that run in `tests`.

## Prohibited Actions
- Do not run `git commit`, `git push`, `git branch`, `git checkout`, `git worktree`, or `git tag`. The orchestrator owns version control.
- Do not spawn subagents or delegate this task to another agent.
- Do not modify files outside the scope fence.
- Modifying test files is strictly prohibited. Test suite assertions must not be weakened or altered.
- Do not write run state, prompt files, or the specification.
- Do not record a test you did not execute.
- Do not report `status: "success"` while any assigned criterion is unmet.

## Evidence Schema (`.sdw/state/00091-feat-add-dsh-deepseek-harness-as-an-auto/run-1797019721749-00091-feat-add-dsh-deepseek-ha/task-task-1-impl.evidence.json`)
Write this file when the work is done. Fill every field honestly; no field is pre-filled:
```json
{
  "taskId": "task-1-impl",
  "status": "",
  "acIds": [],
  "filesChanged": [],
  "tests": [],
  "summary": ""
}
```
- `status`: `success` when every assigned criterion is met; otherwise `partial`, `failed`, or `blocked`.
- `acIds`: the assigned criteria this task satisfies.
- `filesChanged`: project-relative paths you actually modified or created.
- `tests`: only commands you actually ran, with their real result; `[]` when nothing is testable.
- `summary`: one or two sentences describing what changed.

## Report Contract
Reply to the parent agent with a compact report, not code and not logs:
1. `taskId` and `status` (`success`, `partial`, `failed`, or `blocked`).
2. The project-relative `filesChanged` list.
3. The acceptance criteria ids satisfied.
4. Each test command executed with its result.
5. Blockers, when any criterion could not be met.
When `status` is not `success`, do not write a success evidence file; the parent will abandon and re-dispatch.

## Finish Command
Run this once the evidence file exists:
```bash
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1797019721749-00091-feat-add-dsh-deepseek-ha --task task-1-impl --evidence .sdw/state/00091-feat-add-dsh-deepseek-harness-as-an-auto/run-1797019721749-00091-feat-add-dsh-deepseek-ha/task-task-1-impl.evidence.json
```
