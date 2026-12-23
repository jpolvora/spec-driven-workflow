# Implementation Task Prompt: task-3-test (00098-us-48-brainstorm-multi-agent-parallel-f)

## Task Context
- **Task ID:** task-3-test
- **Task Title:** 00098-us-48-brainstorm-multi-agent-parallel-f — Test Authoring (Task 3)
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00098-us-48-brainstorm-multi-agent-parallel-f.md
- **Specification Slug:** 00098-us-48-brainstorm-multi-agent-parallel-f
- **Run ID:** run-1797058330556-00098-us-48-brainstorm-multi-a
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00098-us-48-brainstorm-multi-agent-parallel-f/run-1797058330556-00098-us-48-brainstorm-multi-a/task-task-3-test.evidence.json`

## Description
Write failing tests strictly asserting assigned acceptance criteria without modifying production code.

## Assigned Acceptance Criteria
- AC6: The system shall document the coordinator workflow (parallel sandbox sessions, sandbox list, multi-promote, then ship) in the sdw-run skill documentation.
- AC7: The system shall cover multi-promote ordering, stop-on-failure, and dry-run behavior with tests.

## Remaining Acceptance Criteria (do not regress)
Other tasks own these criteria. Do not claim them and do not break them:
- AC1
- AC2
- AC3
- AC4
- AC5

## Target Files
- Test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*).

## Scope Fence
- **Permitted:** only test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*).
- **Forbidden:** modifying production code files. All non-test files are strictly prohibited.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00098-us-48-brainstorm-multi-agent-parallel-f.md`); report a needed spec change instead.

## Dependency Context
Previously accepted tasks this task builds on:
- task-2-impl: AC4 already held (dry-run prints a plan per run and merges nothing) and is unchanged. For AC5, the sandbox promote CLI loop (skills/sdw-run/scripts/sdw_run.cjs) now prints one outcome line per run where reporting was absent: a dry-run outcome line (run id + result feature branch + dry-run) after each dry-run plan, a refused outcome line for the run that stops the sequence (pending-eval when the error reports pending evaluation), and a not-attempted outcome line for each later unattempted run. Feature branches for refused/not-attempted runs are derived from sandbox metadata the same way promoteSandbox does (promotedFeatureBranch/promotion feature branch, else resolved featurePrefix + metadata slug), falling back to unavailable when no metadata exists. Full success keeps the existing ship-ready line and promoteSandbox eligibility/evaluation semantics are untouched. — files: skills/sdw-run/scripts/sdw_run.cjs

## Architectural Guidance
You are authoring tests for Task 3 of "00098-us-48-brainstorm-multi-agent-parallel-f". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC6: The system shall document the coordinator workflow (parallel sandbox sessions, sandbox list, multi-promote, then ship) in the sdw-run skill documentation.
- AC7: The system shall cover multi-promote ordering, stop-on-failure, and dry-run behavior with tests.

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

## Evidence Schema (`.sdw/state/00098-us-48-brainstorm-multi-agent-parallel-f/run-1797058330556-00098-us-48-brainstorm-multi-a/task-task-3-test.evidence.json`)
Write this file when the work is done. Fill every field honestly; no field is pre-filled:
```json
{
  "taskId": "task-3-test",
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
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1797058330556-00098-us-48-brainstorm-multi-a --task task-3-test --evidence .sdw/state/00098-us-48-brainstorm-multi-agent-parallel-f/run-1797058330556-00098-us-48-brainstorm-multi-a/task-task-3-test.evidence.json
```
