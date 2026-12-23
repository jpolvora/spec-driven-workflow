# Implementation Task Prompt: task-1-impl (00098-us-48-brainstorm-multi-agent-parallel-f)

## Task Context
- **Task ID:** task-1-impl
- **Task Title:** 00098-us-48-brainstorm-multi-agent-parallel-f — Core Logic & Foundation
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00098-us-48-brainstorm-multi-agent-parallel-f.md
- **Specification Slug:** 00098-us-48-brainstorm-multi-agent-parallel-f
- **Run ID:** run-1797058330556-00098-us-48-brainstorm-multi-a
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00098-us-48-brainstorm-multi-agent-parallel-f/run-1797058330556-00098-us-48-brainstorm-multi-a/task-task-1-impl.evidence.json`

## Description
Execute implementation to satisfy the test suite for assigned acceptance criteria without modifying test files.

## Assigned Acceptance Criteria
- AC1: When sandbox promote receives multiple run ids (repeated --run-id flags or one --run-ids list), the system shall promote each eligible sandbox sequentially in the order given.
- AC2: If a promotion is refused, conflicts, or fails post-merge evaluation, then the system shall stop the sequence, leave earlier promotions in place, attempt no later promotion, and exit non-zero.
- AC3: The system shall reuse the single-sandbox promotion eligibility checks and post-merge evaluation for every run in a multi-promote, without duplicating promotion logic.

## Remaining Acceptance Criteria (do not regress)
Other tasks own these criteria. Do not claim them and do not break them:
- AC4
- AC5
- AC6
- AC7

## Target Files
- No explicit targets. Modify the minimum number of files required to satisfy the assigned criteria.

## Scope Fence
- **Permitted:** only production code files (the target files above, plus new production files required by the assigned criteria). All test files are explicitly excluded.
- **Forbidden:** modifying test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*). Test file modifications are strictly prohibited.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00098-us-48-brainstorm-multi-agent-parallel-f.md`); report a needed spec change instead.

## Dependency Context
Previously accepted tasks this task builds on:
- task-1-test: Appended six spec-00098 tests plus a multi-sandbox promotable fixture (distinct slugs/feature branches, marker-recording command gate/judge/review scripts) to tests/sdw_sandbox.test.cjs: AC1 repeated --run-id and comma-separated --run-ids promotion in given order, AC2 stop-on-refusal, stop-on-failed-post-merge-gate, and stop-on-conflict with earlier promotions intact, no later attempt, and non-zero exit, AC3 per-run single-promote eligibility (paused state, below-threshold score) and per-run post-merge gate/judge/review reuse. All six fail red against current code for the expected reason (only the last --run-id is kept; --run-ids is unsupported) while all pre-existing tests still pass, so this test-authoring task is complete pending implementation. — files: tests/sdw_sandbox.test.cjs

## Architectural Guidance
You are implementing Task 1 for "00098-us-48-brainstorm-multi-agent-parallel-f". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC1: When sandbox promote receives multiple run ids (repeated --run-id flags or one --run-ids list), the system shall promote each eligible sandbox sequentially in the order given.
- AC2: If a promotion is refused, conflicts, or fails post-merge evaluation, then the system shall stop the sequence, leave earlier promotions in place, attempt no later promotion, and exit non-zero.
- AC3: The system shall reuse the single-sandbox promotion eligibility checks and post-merge evaluation for every run in a multi-promote, without duplicating promotion logic.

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

## Evidence Schema (`.sdw/state/00098-us-48-brainstorm-multi-agent-parallel-f/run-1797058330556-00098-us-48-brainstorm-multi-a/task-task-1-impl.evidence.json`)
Write this file when the work is done. Fill every field honestly; no field is pre-filled:
```json
{
  "taskId": "task-1-impl",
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
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1797058330556-00098-us-48-brainstorm-multi-a --task task-1-impl --evidence .sdw/state/00098-us-48-brainstorm-multi-agent-parallel-f/run-1797058330556-00098-us-48-brainstorm-multi-a/task-task-1-impl.evidence.json
```
