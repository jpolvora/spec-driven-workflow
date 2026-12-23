# Implementation Task Prompt: task-1-test (00126-us-185-task-prompt-spec-prefix-id)

## Task Context
- **Task ID:** task-1-test
- **Task Title:** 00126-us-185-task-prompt-spec-prefix-id — Test Authoring (Core Logic & Foundation)
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00126-us-185-task-prompt-spec-prefix-id.md
- **Specification Slug:** 00126-us-185-task-prompt-spec-prefix-id
- **Run ID:** run-1797190751036-00126-us-185-task-prompt-spec-
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00126-us-185-task-prompt-spec-prefix-id/run-1797190751036-00126-us-185-task-prompt-spec-/task-task-1-test.evidence.json`

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Description
Write failing tests strictly asserting assigned acceptance criteria without modifying production code.

## Assigned Acceptance Criteria
- AC1: When a task prompt is rendered for a task under a spec slug with a leading numeric segment, the system shall render the heading as `# Implementation Task Prompt: <specNumber>-<taskId> (<specSlug>)`, for example `00124-task-1-impl` for task `task-1-impl` under spec `00124-us-179-llmconfig-xhigh-max-default-effort`.
- AC2: When a test-author or implementation task prompt is rendered under a numerically-prefixed spec slug, the system shall render the Task Context line as `- **Task ID:** <specNumber>-<taskId>`, for example `00124-task-1-test`.
- AC3: If the spec slug has no leading numeric segment, then the system shall render the bare canonical task id in the heading and the Task ID field, with no malformed prefix and no error.

## Remaining Acceptance Criteria (do not regress)
Other tasks own these criteria. Do not claim them and do not break them:
- AC4
- AC5
- AC6

## Target Files
- `tests/sdw_step_artifacts.test.cjs`

## Scope Fence
- **Permitted:** only test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*).
- **Forbidden:** modifying production code files. All non-test files are strictly prohibited.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00126-us-185-task-prompt-spec-prefix-id.md`); report a needed spec change instead.

## Architectural Guidance
You are authoring tests for Task 1 of "00126-us-185-task-prompt-spec-prefix-id". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: When a task prompt is rendered for a task under a spec slug with a leading numeric segment, the system shall render the heading as `# Implementation Task Prompt: <specNumber>-<taskId> (<specSlug>)`, for example `00124-task-1-impl` for task `task-1-impl` under spec `00124-us-179-llmconfig-xhigh-max-default-effort`.
- AC2: When a test-author or implementation task prompt is rendered under a numerically-prefixed spec slug, the system shall render the Task Context line as `- **Task ID:** <specNumber>-<taskId>`, for example `00124-task-1-test`.
- AC3: If the spec slug has no leading numeric segment, then the system shall render the bare canonical task id in the heading and the Task ID field, with no malformed prefix and no error.

Architectural Approach:
A dispatched task prompt must identify its spec task at a glance from the heading alone, without renaming the canonical task identity that run state, CLI commands, evidence, and filenames key on.

Test Plan:
Slug without a leading numeric segment renders the bare task id in heading and Task ID field (no `undefined-`, no leading `-`, no crash).

## Test Authoring Instructions
Write failing tests strictly asserting assigned acceptance criteria without modifying production code.
- For stateful specs (persisted state or multi-step lifecycles), write adversarial sequence tests covering multi-attempt/repeated attempts with distinct errors, failure recorded after completion (failure-after-completion/failure-after-success), read-only inputs, and legacy records predating any new marker/tag.
- Derive at least one test from a named consumer/producer outside the spec's own files when the spec or the invariant sweep names one.
- Negative tests must pin the exact expected fallback value: assert the exact fallback, not only a notEqual inequality check against the wrong outcome.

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
- Modifying production code files is strictly prohibited. You may only create or modify test files.
- Do not write run state, prompt files, or the specification.
- Do not record a test you did not execute.
- Do not report `status: "success"` while any assigned criterion is unmet.

## Evidence Schema (`.sdw/state/00126-us-185-task-prompt-spec-prefix-id/run-1797190751036-00126-us-185-task-prompt-spec-/task-task-1-test.evidence.json`)
Write this file when the work is done. Fill every field honestly; no field is pre-filled:
```json
{
  "taskId": "task-1-test",
  "status": "",
  "acIds": [],
  "filesChanged": [],
  "tests": [
    {
      "name": "<short test name>",
      "status": "",
      "command": "<command you ran>",
      "result": "<exit code and summary>"
    }
  ],
  "summary": ""
}
```
- `status`: `success` when every assigned criterion is met; otherwise `partial`, `failed`, or `blocked`.
- `acIds`: the assigned criteria this task satisfies.
- `filesChanged`: project-relative paths you actually modified or created.
- `tests`: only commands you actually ran, with their real result; `[]` when nothing is testable. Each entry must be `{"name": "...", "status": "passed|failed|skipped", "command": "...", "result": "..."}` with a non-empty `name` and `status` one of `passed` | `failed` | `skipped`. Record TDD red runs and other failing runs honestly as `failed`; never omit a failing run or mark it `passed`.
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
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1797190751036-00126-us-185-task-prompt-spec- --task task-1-test --evidence .sdw/state/00126-us-185-task-prompt-spec-prefix-id/run-1797190751036-00126-us-185-task-prompt-spec-/task-task-1-test.evidence.json
```
