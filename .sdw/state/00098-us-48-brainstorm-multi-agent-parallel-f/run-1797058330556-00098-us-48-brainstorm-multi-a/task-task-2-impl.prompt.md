# Implementation Task Prompt: task-2-impl (00098-us-48-brainstorm-multi-agent-parallel-f)

## Task Context
- **Task ID:** task-2-impl
- **Task Title:** 00098-us-48-brainstorm-multi-agent-parallel-f — Workflows & Integration
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00098-us-48-brainstorm-multi-agent-parallel-f.md
- **Specification Slug:** 00098-us-48-brainstorm-multi-agent-parallel-f
- **Run ID:** run-1797058330556-00098-us-48-brainstorm-multi-a
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00098-us-48-brainstorm-multi-agent-parallel-f/run-1797058330556-00098-us-48-brainstorm-multi-a/task-task-2-impl.evidence.json`

## Description
Execute implementation to satisfy the test suite for assigned acceptance criteria without modifying test files.

## Assigned Acceptance Criteria
- AC4: When multi-promote runs with --dry-run, the system shall print the promotion plan for every given run and merge nothing.
- AC5: When a multi-promote finishes or stops, the system shall report each run outcome with its feature branch and promotion status.

## Remaining Acceptance Criteria (do not regress)
Other tasks own these criteria. Do not claim them and do not break them:
- AC1
- AC2
- AC3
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
- task-2-test: Appended 6 spec-00098 tests to tests/sdw_sandbox.test.cjs using the existing multi-promote fixtures: AC4 repeated --run-id and --run-ids --dry-run plan completeness/order with no merges, no branch creation, and no real-workspace, clone, metadata, or gate/judge/review mutation (both already pass against task-1-impl), and AC5 per-run outcome lines (run id + feature branch + promotion status on one line) for finished promote (already passes via the ship-ready promotion messages), dry-run finish, stop-on-refusal, and stop-on-failed-post-merge-evaluation. The last three fail red only where reporting is actually absent (no dry-run outcome line, refused run not named with its feature branch, unattempted later runs unreported) while their already-reported parts pass, so this test-authoring task is complete pending the AC5 summary implementation. — files: tests/sdw_sandbox.test.cjs

## Architectural Guidance
You are implementing Task 2 for "00098-us-48-brainstorm-multi-agent-parallel-f". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC4: When multi-promote runs with --dry-run, the system shall print the promotion plan for every given run and merge nothing.
- AC5: When a multi-promote finishes or stops, the system shall report each run outcome with its feature branch and promotion status.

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

## Evidence Schema (`.sdw/state/00098-us-48-brainstorm-multi-agent-parallel-f/run-1797058330556-00098-us-48-brainstorm-multi-a/task-task-2-impl.evidence.json`)
Write this file when the work is done. Fill every field honestly; no field is pre-filled:
```json
{
  "taskId": "task-2-impl",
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
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1797058330556-00098-us-48-brainstorm-multi-a --task task-2-impl --evidence .sdw/state/00098-us-48-brainstorm-multi-agent-parallel-f/run-1797058330556-00098-us-48-brainstorm-multi-a/task-task-2-impl.evidence.json
```
