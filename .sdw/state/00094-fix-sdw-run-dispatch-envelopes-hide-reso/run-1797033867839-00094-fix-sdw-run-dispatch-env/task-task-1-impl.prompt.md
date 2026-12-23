# Implementation Task Prompt: task-1-impl (00094-fix-sdw-run-dispatch-envelopes-hide-reso)

## Task Context
- **Task ID:** task-1-impl
- **Task Title:** 00094-fix-sdw-run-dispatch-envelopes-hide-reso — Core Logic & Foundation
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00094-fix-sdw-run-dispatch-envelopes-hide-reso.md
- **Specification Slug:** 00094-fix-sdw-run-dispatch-envelopes-hide-reso
- **Run ID:** run-1797033867839-00094-fix-sdw-run-dispatch-env
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00094-fix-sdw-run-dispatch-envelopes-hide-reso/run-1797033867839-00094-fix-sdw-run-dispatch-env/task-task-1-impl.evidence.json`

## Description
Implement core modules, state management, and baseline logic to satisfy test suite without modifying test files.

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
- `skills/sdw-run/scripts/sdw_run.cjs`
- `skills/sdw-run/scripts/score_evaluator.cjs`
- `skills/sdw-run/scripts/review_evaluator.cjs`
- `skills/sdw-run/scripts/harness_adapters.cjs`
- `skills/sdw-run/references/orchestrator_protocol.md`
- `.sdw/sandbox/run-00083-llm-sandbox1/report.md`

## Scope Fence
- **Permitted:** only production code files (the target files above, plus new production files required by the assigned criteria). All test files are explicitly excluded.
- **Forbidden:** modifying test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*). Test file modifications are strictly prohibited.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00094-fix-sdw-run-dispatch-envelopes-hide-reso.md`); report a needed spec change instead.

## Dependency Context
Previously accepted tasks this task builds on:
- task-1-test: Authored 8 failing tests in tests/sdw_run_dispatch_envelope_visibility.test.cjs strictly asserting AC1-AC4: non-JSON print shows adapter/model/effort/harness command, dispatchNextTask persists harnessAdapter/model/effort on the task record, subagentBrief (dispatch, current-sentinel inherit, and resume redispatch) states resolved model and effort, and printed judge/reviewer/fixer spawn instructions state resolved effort. No production code modified. — files: tests/sdw_run_dispatch_envelope_visibility.test.cjs

## Architectural Guidance
You are implementing Task 1 (Core Logic) for "00094-fix-sdw-run-dispatch-envelopes-hide-reso". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC1: When a task dispatch envelope is printed without `--json`, the system shall display the harness adapter name, the resolved model, the resolved effort, and the harness command or instruction for the dispatched task.
- AC2: When `dispatchNextTask` dispatches a task, the system shall persist the harness adapter name, resolved model, and resolved effort on the dispatched task record in the run state.
- AC3: The system shall include the resolved model in the `subagentBrief` for every task dispatch and resume redispatch, instructing the orchestrator to use that model for a concrete model value and to inherit the current host model when the resolved model is `current`.
- AC4: The system shall include the resolved effort in the `subagentBrief` and in the printed judge, reviewer, and fixer spawn instructions, so the orchestrator can apply it where the host harness supports an effort or variant parameter.

Architectural Approach:
Make every dispatch self-describing: the printed brief, the persisted run state, and every emitted follow-up command show the resolved harness, model, and effort and target the correct root, so `llmConfig` honoring is auditable from the run artifacts alone in any harness and in sandbox or normal mode.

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

## Evidence Schema (`.sdw/state/00094-fix-sdw-run-dispatch-envelopes-hide-reso/run-1797033867839-00094-fix-sdw-run-dispatch-env/task-task-1-impl.evidence.json`)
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
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1797033867839-00094-fix-sdw-run-dispatch-env --task task-1-impl --evidence .sdw/state/00094-fix-sdw-run-dispatch-envelopes-hide-reso/run-1797033867839-00094-fix-sdw-run-dispatch-env/task-task-1-impl.evidence.json
```
