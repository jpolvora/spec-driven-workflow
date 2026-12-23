# Implementation Task Prompt: task-2-test (00095-fix-sdw-batch-to-await-pull-request-conv)

## Task Context
- **Task ID:** task-2-test
- **Task Title:** 00095-fix-sdw-batch-to-await-pull-request-conv — Test Authoring (Workflows & Integration)
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00095-fix-sdw-batch-to-await-pull-request-conv.md
- **Specification Slug:** 00095-fix-sdw-batch-to-await-pull-request-conv
- **Run ID:** run-1797042852592-00095-fix-sdw-batch-to-await-p
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00095-fix-sdw-batch-to-await-pull-request-conv/run-1797042852592-00095-fix-sdw-batch-to-await-p/task-task-2-test.evidence.json`

## Description
Author failing tests strictly asserting downstream workflow and integration criteria without modifying production code.

## Assigned Acceptance Criteria
- AC5: While `automation.autoMerge` is disabled, the system shall advance on run completion as today, recording the open pull request number and state on the queue item.
- AC6: The system shall record the Step 8 merge attempt outcome (requested, attempted, ok, reason) and the observed merged state in run state, so batch reconciliation reads recorded facts instead of re-deriving them.
- AC7: The batch summary and `sdw-batch status` shall show `awaiting_merge` items with their pull request number and observed state.
- AC8: The sdw-batch test suites shall cover the `awaiting_merge` pause, resume-after-merge advancement with a synced base for the next branch, halt on failed checks or refused merge, and autoMerge-disabled advancement, and the full `npm test` suite shall pass.

## Remaining Acceptance Criteria (do not regress)
Other tasks own these criteria. Do not claim them and do not break them:
- AC1
- AC2
- AC3
- AC4

## Target Files
- Test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*).

## Scope Fence
- **Permitted:** only test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*).
- **Forbidden:** modifying production code files. All non-test files are strictly prohibited.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00095-fix-sdw-batch-to-await-pull-request-conv.md`); report a needed spec change instead.

## Dependency Context
Previously accepted tasks this task builds on:
- task-1-impl: With automation.autoMerge enabled, a completed run with an open pull request now records awaiting_merge, pauses the manifest with exit 1, and does not delegate the next spec; resume reconciles the observed pull-request state (MERGED clears without re-execution, then fast-forwards the work branch to the synchronized integration tip before delegating the next spec), while failing checks, blocking threads, a refused merge, a closed or unrecognized state, or a divergent work branch keep awaiting_merge naming the pull request and blocking reason. No test files or sdw_run.cjs were modified. — files: skills/sdw-batch/scripts/batch_queue.cjs, skills/sdw-batch/scripts/sdw_batch.cjs, skills/sdw-batch/SKILL.md, skills/sdw-batch/references/batch_protocol.md

## Architectural Guidance
You are authoring tests for Task 2 (Workflows & Integration) of "00095-fix-sdw-batch-to-await-pull-request-conv". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC5: While `automation.autoMerge` is disabled, the system shall advance on run completion as today, recording the open pull request number and state on the queue item.
- AC6: The system shall record the Step 8 merge attempt outcome (requested, attempted, ok, reason) and the observed merged state in run state, so batch reconciliation reads recorded facts instead of re-deriving them.
- AC7: The batch summary and `sdw-batch status` shall show `awaiting_merge` items with their pull request number and observed state.
- AC8: The sdw-batch test suites shall cover the `awaiting_merge` pause, resume-after-merge advancement with a synced base for the next branch, halt on failed checks or refused merge, and autoMerge-disabled advancement, and the full `npm test` suite shall pass.

Test Plan:
Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.

## Test Authoring Instructions
Write failing tests strictly asserting assigned acceptance criteria without modifying production code.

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

## Evidence Schema (`.sdw/state/00095-fix-sdw-batch-to-await-pull-request-conv/run-1797042852592-00095-fix-sdw-batch-to-await-p/task-task-2-test.evidence.json`)
Write this file when the work is done. Fill every field honestly; no field is pre-filled:
```json
{
  "taskId": "task-2-test",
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
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1797042852592-00095-fix-sdw-batch-to-await-p --task task-2-test --evidence .sdw/state/00095-fix-sdw-batch-to-await-pull-request-conv/run-1797042852592-00095-fix-sdw-batch-to-await-p/task-task-2-test.evidence.json
```
