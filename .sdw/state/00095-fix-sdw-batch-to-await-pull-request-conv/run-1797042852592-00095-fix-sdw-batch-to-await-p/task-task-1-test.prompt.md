# Implementation Task Prompt: task-1-test (00095-fix-sdw-batch-to-await-pull-request-conv)

## Task Context
- **Task ID:** task-1-test
- **Task Title:** 00095-fix-sdw-batch-to-await-pull-request-conv — Test Authoring (Core Logic & Foundation)
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00095-fix-sdw-batch-to-await-pull-request-conv.md
- **Specification Slug:** 00095-fix-sdw-batch-to-await-pull-request-conv
- **Run ID:** run-1797042852592-00095-fix-sdw-batch-to-await-p
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00095-fix-sdw-batch-to-await-pull-request-conv/run-1797042852592-00095-fix-sdw-batch-to-await-p/task-task-1-test.evidence.json`

## Description
Author failing tests strictly asserting core logic acceptance criteria without modifying production code.

## Assigned Acceptance Criteria
- AC1: When `automation.autoMerge` is enabled and a delegated run completes with an open pull request, the system shall record the queue item as `awaiting_merge`, pause the batch manifest, and shall not delegate the next queued spec.
- AC2: When `sdw-batch resume` runs, the system shall reconcile each `awaiting_merge` item against the observed pull-request state, and an observed `MERGED` state shall clear the item without re-executing its run.
- AC3: When the batch delegates the next spec after a merge, the system shall create its feature branch from the synchronized work-branch tip containing every previously merged queue item.
- AC4: If the awaited pull request has failing required checks, unresolved blocking review threads, or a refused merge, then the system shall keep the item in `awaiting_merge` (or halt the queue under the failure policy) naming the pull request and the blocking reason, and shall not advance silently.

## Remaining Acceptance Criteria (do not regress)
Other tasks own these criteria. Do not claim them and do not break them:
- AC5
- AC6
- AC7
- AC8

## Target Files
- Test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*).

## Scope Fence
- **Permitted:** only test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*).
- **Forbidden:** modifying production code files. All non-test files are strictly prohibited.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00095-fix-sdw-batch-to-await-pull-request-conv.md`); report a needed spec change instead.

## Architectural Guidance
You are authoring tests for Task 1 (Core Logic) of "00095-fix-sdw-batch-to-await-pull-request-conv". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: When `automation.autoMerge` is enabled and a delegated run completes with an open pull request, the system shall record the queue item as `awaiting_merge`, pause the batch manifest, and shall not delegate the next queued spec.
- AC2: When `sdw-batch resume` runs, the system shall reconcile each `awaiting_merge` item against the observed pull-request state, and an observed `MERGED` state shall clear the item without re-executing its run.
- AC3: When the batch delegates the next spec after a merge, the system shall create its feature branch from the synchronized work-branch tip containing every previously merged queue item.
- AC4: If the awaited pull request has failing required checks, unresolved blocking review threads, or a refused merge, then the system shall keep the item in `awaiting_merge` (or halt the queue under the failure policy) naming the pull request and the blocking reason, and shall not advance silently.

Architectural Approach:
One delivery contract everywhere: an item is not done because its run exited `0`, it is done when its pull request landed (or, with auto-merge disabled, when delivery is recorded for manual merging). The batch pauses on `awaiting_merge`, reconciles the observed pull-request state on resume exactly as it already reconciles completed runs and implemented specs, and only then syncs the work branch and delegates the next spec, so every feature branch starts from a base that already contains all previously queued work.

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

## Evidence Schema (`.sdw/state/00095-fix-sdw-batch-to-await-pull-request-conv/run-1797042852592-00095-fix-sdw-batch-to-await-p/task-task-1-test.evidence.json`)
Write this file when the work is done. Fill every field honestly; no field is pre-filled:
```json
{
  "taskId": "task-1-test",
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
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1797042852592-00095-fix-sdw-batch-to-await-p --task task-1-test --evidence .sdw/state/00095-fix-sdw-batch-to-await-pull-request-conv/run-1797042852592-00095-fix-sdw-batch-to-await-p/task-task-1-test.evidence.json
```
