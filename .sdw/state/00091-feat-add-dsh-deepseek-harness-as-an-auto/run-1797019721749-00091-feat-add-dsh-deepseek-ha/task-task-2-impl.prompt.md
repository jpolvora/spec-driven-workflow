# Implementation Task Prompt: task-2-impl (00091-feat-add-dsh-deepseek-harness-as-an-auto)

## Task Context
- **Task ID:** task-2-impl
- **Task Title:** 00091-feat-add-dsh-deepseek-harness-as-an-auto — Workflows, Verification & PR Integration
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00091-feat-add-dsh-deepseek-harness-as-an-auto.md
- **Specification Slug:** 00091-feat-add-dsh-deepseek-harness-as-an-auto
- **Run ID:** run-1797019721749-00091-feat-add-dsh-deepseek-ha
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00091-feat-add-dsh-deepseek-harness-as-an-auto/run-1797019721749-00091-feat-add-dsh-deepseek-ha/task-task-2-impl.evidence.json`

## Description
Implement downstream workflow loops, reviews, and integrations to satisfy test suite without modifying test files.

## Assigned Acceptance Criteria
- AC6: The system shall keep every existing adapter's detection behavior unchanged, including marker precedence for antigravity, claude-code, opencode and cursor, the `generic` fallthrough, and the warn-and-fall-back behavior for unrecognized adapter values.
- AC7: The harness confirmation/prompt modality for `dsh` shall resolve to the same default as `generic`.
- AC8: When `harness` is absent from `.sdw/config.json`, the system shall keep defaulting `adapter` to `auto` and `sdw-config check` shall pass the scaffolded default configuration.
- AC9: The system shall enumerate `dsh`, with its `DSH_USER_AGENT_SUFFIX` detection marker and headless dispatch, in user-facing adapter listings (the `FEATURES.md` harness-adapters description and any config reference table that lists adapter values).

## Remaining Acceptance Criteria (do not regress)
Other tasks own these criteria. Do not claim them and do not break them:
- AC1
- AC2
- AC3
- AC4
- AC5
- AC10
- AC11
- AC12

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
- task-2-test: Added failing 00091 AC6-AC12 tests (detection-only precedence invariance with dsh after antigravity, dsh readline confirmation modality, absent-harness auto default with scaffolded-config validation, FEATURES.md dsh/marker/refreshed-shape listings, opencode --variant and antigravity agy -p --effort refresh, claude -p and cursor agent -p --trust --force refresh, and shared prompt instruction embedding with shell-escaped quotes for every cli adapter) and updated the pre-existing antigravity, opencode, and claude-code dispatch tests to the refreshed contracts. No production code was modified and .sdw/config.json was not touched. — files: tests/sdw_harness_adapters.test.cjs

## Architectural Guidance
You are implementing Task 2 (Workflows & Integration) for "00091-feat-add-dsh-deepseek-harness-as-an-auto". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC6: The system shall keep every existing adapter's detection and dispatch behavior unchanged, including marker precedence for antigravity, claude-code, opencode and cursor, the `generic` fallthrough, and the warn-and-fall-back behavior for unrecognized adapter values.
- AC7: The harness confirmation/prompt modality for `dsh` shall resolve to the same default as `generic`.
- AC8: When `harness` is absent from `.sdw/config.json`, the system shall keep defaulting `adapter` to `auto` and `sdw-config check` shall pass the scaffolded default configuration.
- AC9: The system shall enumerate `dsh`, with its `DSH_USER_AGENT_SUFFIX` detection marker and headless dispatch, in user-facing adapter listings (the `FEATURES.md` harness-adapters description and any config reference table that lists adapter values).

Test Plan:
Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.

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

## Evidence Schema (`.sdw/state/00091-feat-add-dsh-deepseek-harness-as-an-auto/run-1797019721749-00091-feat-add-dsh-deepseek-ha/task-task-2-impl.evidence.json`)
Write this file when the work is done. Fill every field honestly; no field is pre-filled:
```json
{
  "taskId": "task-2-impl",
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
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1797019721749-00091-feat-add-dsh-deepseek-ha --task task-2-impl --evidence .sdw/state/00091-feat-add-dsh-deepseek-harness-as-an-auto/run-1797019721749-00091-feat-add-dsh-deepseek-ha/task-task-2-impl.evidence.json
```
