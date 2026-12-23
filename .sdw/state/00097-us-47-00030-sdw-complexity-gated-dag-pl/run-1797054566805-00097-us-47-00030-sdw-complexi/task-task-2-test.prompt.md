# Implementation Task Prompt: task-2-test (00097-us-47-00030-sdw-complexity-gated-dag-pl)

## Task Context
- **Task ID:** task-2-test
- **Task Title:** 00097-us-47-00030-sdw-complexity-gated-dag-pl — Test Authoring (Workflows & Integration)
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00097-us-47-00030-sdw-complexity-gated-dag-pl.md
- **Specification Slug:** 00097-us-47-00030-sdw-complexity-gated-dag-pl
- **Run ID:** run-1797054566805-00097-us-47-00030-sdw-complexi
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00097-us-47-00030-sdw-complexity-gated-dag-pl/run-1797054566805-00097-us-47-00030-sdw-complexi/task-task-2-test.evidence.json`

## Description
Author failing tests strictly asserting downstream workflow and integration criteria without modifying production code.

## Assigned Acceptance Criteria
- AC14: When the cap refuses a plan, the system shall emit a split proposal naming two focused specifications.
- AC15: When decomposition completes, the system shall compute file disjointness across task pairs.
- AC16: The system shall record execMode with wave levels with parallelizable flags in the DAG plan.
- AC17: While parallelizable tasks exist, the system shall keep one-task-at-a-time dispatch.
- AC18: The system shall record complexity with task count with dependencies with execMode in run state.
- AC19: The system shall provide a dag preview subcommand printing the plan without side effects.
- AC20: When dag preview executes with json flag, the system shall emit task identifiers with dependencies with file lists.
- AC21: When a task is dispatched, the system shall limit its prompt to assigned acceptance criteria.
- AC22: When task finish receives out-of-scope acceptance evidence, the system shall reject the submission.
- AC23: While tasks remain incomplete, the system shall report remaining queue depth in status.
- AC24: The system shall document classifier thresholds with cap behavior in skill docs.
- AC25: The system shall cover classifier with grouping with cap using tests.

## Remaining Acceptance Criteria (do not regress)
Other tasks own these criteria. Do not claim them and do not break them:
- AC1
- AC2
- AC3
- AC4
- AC5
- AC6
- AC7
- AC8
- AC9
- AC10
- AC11
- AC12
- AC13

## Target Files
- `tests/sdw_dag_micro.test.cjs`

## Scope Fence
- **Permitted:** only test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*).
- **Forbidden:** modifying production code files. All non-test files are strictly prohibited.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00097-us-47-00030-sdw-complexity-gated-dag-pl.md`); report a needed spec change instead.

## Dependency Context
Previously accepted tasks this task builds on:
- task-1-impl: Three-tier complexity classifier (low/standard/complex) and complexity-gated unit decomposition in dag_planner.cjs: low emits one unit, standard two foundation-plus-integration units, complex chunks criteria by five and production files by three up to five units, refusing decompositions over the cap. — files: skills/sdw-run/scripts/dag_planner.cjs

## Architectural Guidance
You are authoring tests for Task 2 (Workflows & Integration) of "00097-us-47-00030-sdw-complexity-gated-dag-pl". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC14: When the cap refuses a plan, the system shall emit a split proposal naming two focused specifications.
- AC15: When decomposition completes, the system shall compute file disjointness across task pairs.
- AC16: The system shall record execMode with wave levels with parallelizable flags in the DAG plan.
- AC17: While parallelizable tasks exist, the system shall keep one-task-at-a-time dispatch.
- AC18: The system shall record complexity with task count with dependencies with execMode in run state.
- AC19: The system shall provide a dag preview subcommand printing the plan without side effects.
- AC20: When dag preview executes with json flag, the system shall emit task identifiers with dependencies with file lists.
- AC21: When a task is dispatched, the system shall limit its prompt to assigned acceptance criteria.
- AC22: When task finish receives out-of-scope acceptance evidence, the system shall reject the submission.
- AC23: While tasks remain incomplete, the system shall report remaining queue depth in status.
- AC24: The system shall document classifier thresholds with cap behavior in skill docs.
- AC25: The system shall cover classifier with grouping with cap using tests.

Test Plan:
Cap overflow: a specification needing six tasks at cap five exits non-zero, names the cap, and emits a two-spec split proposal; no plan is written.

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

## Evidence Schema (`.sdw/state/00097-us-47-00030-sdw-complexity-gated-dag-pl/run-1797054566805-00097-us-47-00030-sdw-complexi/task-task-2-test.evidence.json`)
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
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1797054566805-00097-us-47-00030-sdw-complexi --task task-2-test --evidence .sdw/state/00097-us-47-00030-sdw-complexity-gated-dag-pl/run-1797054566805-00097-us-47-00030-sdw-complexi/task-task-2-test.evidence.json
```
