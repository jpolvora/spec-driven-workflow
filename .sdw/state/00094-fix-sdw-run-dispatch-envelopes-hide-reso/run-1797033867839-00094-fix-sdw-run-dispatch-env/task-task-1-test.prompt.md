# Implementation Task Prompt: task-1-test (00094-fix-sdw-run-dispatch-envelopes-hide-reso)

## Task Context
- **Task ID:** task-1-test
- **Task Title:** 00094-fix-sdw-run-dispatch-envelopes-hide-reso — Test Authoring (Core Logic & Foundation)
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00094-fix-sdw-run-dispatch-envelopes-hide-reso.md
- **Specification Slug:** 00094-fix-sdw-run-dispatch-envelopes-hide-reso
- **Run ID:** run-1797033867839-00094-fix-sdw-run-dispatch-env
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00094-fix-sdw-run-dispatch-envelopes-hide-reso/run-1797033867839-00094-fix-sdw-run-dispatch-env/task-task-1-test.evidence.json`

## Description
Author failing tests strictly asserting core logic acceptance criteria without modifying production code.

## Assigned Acceptance Criteria
- AC1: When a task dispatch envelope is printed without `--json`, the system shall display the harness adapter name, the resolved model, the resolved effort, and the harness command or instruction for the dispatched task.
- AC2: When `dispatchNextTask` dispatches a task, the system shall persist the harness adapter name, resolved model, and resolved effort on the dispatched task record in the run state.
- AC3: The system shall include the resolved model in the `subagentBrief` for every task dispatch and resume redispatch, instructing the orchestrator to use that model for a concrete model value and to inherit the current host model when the resolved model is `current`.
- AC4: The system shall include the resolved effort in the `subagentBrief` and in the printed judge, reviewer, and fixer spawn instructions, so the orchestrator can apply it where the host harness supports an effort or variant parameter.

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
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00094-fix-sdw-run-dispatch-envelopes-hide-reso.md`); report a needed spec change instead.

## Architectural Guidance
You are authoring tests for Task 1 (Core Logic) of "00094-fix-sdw-run-dispatch-envelopes-hide-reso". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: When a task dispatch envelope is printed without `--json`, the system shall display the harness adapter name, the resolved model, the resolved effort, and the harness command or instruction for the dispatched task.
- AC2: When `dispatchNextTask` dispatches a task, the system shall persist the harness adapter name, resolved model, and resolved effort on the dispatched task record in the run state.
- AC3: The system shall include the resolved model in the `subagentBrief` for every task dispatch and resume redispatch, instructing the orchestrator to use that model for a concrete model value and to inherit the current host model when the resolved model is `current`.
- AC4: The system shall include the resolved effort in the `subagentBrief` and in the printed judge, reviewer, and fixer spawn instructions, so the orchestrator can apply it where the host harness supports an effort or variant parameter.

Architectural Approach:
Make every dispatch self-describing: the printed brief, the persisted run state, and every emitted follow-up command show the resolved harness, model, and effort and target the correct root, so `llmConfig` honoring is auditable from the run artifacts alone in any harness and in sandbox or normal mode.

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

## Evidence Schema (`.sdw/state/00094-fix-sdw-run-dispatch-envelopes-hide-reso/run-1797033867839-00094-fix-sdw-run-dispatch-env/task-task-1-test.evidence.json`)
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
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1797033867839-00094-fix-sdw-run-dispatch-env --task task-1-test --evidence .sdw/state/00094-fix-sdw-run-dispatch-envelopes-hide-reso/run-1797033867839-00094-fix-sdw-run-dispatch-env/task-task-1-test.evidence.json
```
