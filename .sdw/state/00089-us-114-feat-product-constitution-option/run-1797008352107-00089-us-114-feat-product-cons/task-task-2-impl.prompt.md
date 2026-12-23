# Implementation Task Prompt: task-2-impl (00089-us-114-feat-product-constitution-option)

## Task Context
- **Task ID:** task-2-impl
- **Task Title:** 00089-us-114-feat-product-constitution-option — Workflows, Verification & PR Integration
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00089-us-114-feat-product-constitution-option.md
- **Specification Slug:** 00089-us-114-feat-product-constitution-option
- **Run ID:** run-1797008352107-00089-us-114-feat-product-cons
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00089-us-114-feat-product-constitution-option/run-1797008352107-00089-us-114-feat-product-cons/task-task-2-impl.evidence.json`

## Description
Implement downstream workflow loops, reviews, and integrations to satisfy test suite without modifying test files.

## Assigned Acceptance Criteria
- AC9: If an update or bootstrap produces content identical to the files on disk, then the system shall write nothing and report `skipped: unchanged`.
- AC10: When `sdw-ship-pr` prepares a delivery for a specification while the constitution is enabled, the system shall run `sdw-project update --spec <slug>` in the pre-PR gates and shall include the changed constitution files in the delivery commit before push.
- AC11: When `sdw-batch` delivers a specification through its delegated `sdw-run`, the system shall update the constitution through the same delivery hook with no batch-specific constitution logic.
- AC12: When `sdw-project check` runs while the constitution is enabled, the system shall report implemented specifications missing from the ledger, ledger entries without a specification file and stale areas, and shall exit `1` when any drift is found.
- AC13: The system shall provide the autoloaded `sdw-project` skill routed by `sdw-router` for constitution intents and shall record in `sdw-rules` the rule to update the constitution after delivering a specification when the constitution is enabled.
- AC14: If the constitution update fails during delivery, then the system shall record the failure in the delivery report and shall continue the delivery so a later `sdw-project check` reports the drift.
- AC15: The system shall write constitution files atomically using only the Node.js standard library.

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

## Target Files
- `.sdw/config.json`
- `skills/sdw-config/references/config.schema.json`
- `.sdw/specs/constitution.md`
- `.sdw/specs/constitution/area-chatbots.md`
- `references/constitution_format.md`
- `scripts/sdw_project.cjs`

## Scope Fence
- **Permitted:** only production code files (the target files above, plus new production files required by the assigned criteria). All test files are explicitly excluded.
- **Forbidden:** modifying test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*). Test file modifications are strictly prohibited.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00089-us-114-feat-product-constitution-option.md`); report a needed spec change instead.

## Dependency Context
Previously accepted tasks this task builds on:
- task-2-test: Authored 17 black-box tests in tests/sdw_project_constitution_workflows.test.cjs strictly asserting AC9-AC15 (unchanged-skip reporting with mtime proof, ship-pr update hook and delivery-commit inclusion before push, batch delegation with no batch-specific constitution logic, check drift reporting for missing/orphan/stale entries plus invalid-input rejection, router discovery/routing/docs and sdw-rules directive wiring, non-blocking recorded failure with later check drift, atomic stdlib-only writes) without modifying any production code. 11 tests pass against behavior Task 1 already shipped; the 6 reds each fail solely because the Task-2 wiring does not exist yet, which is the intended red state for the implementation task. — files: tests/sdw_project_constitution_workflows.test.cjs

## Architectural Guidance
You are implementing Task 2 (Workflows & Integration) for "00089-us-114-feat-product-constitution-option". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC9: If an update or bootstrap produces content identical to the files on disk, then the system shall write nothing and report `skipped: unchanged`.
- AC10: When `sdw-ship-pr` prepares a delivery for a specification while the constitution is enabled, the system shall run `sdw-project update --spec <slug>` in the pre-PR gates and shall include the changed constitution files in the delivery commit before push.
- AC11: When `sdw-batch` delivers a specification through its delegated `sdw-run`, the system shall update the constitution through the same delivery hook with no batch-specific constitution logic.
- AC12: When `sdw-project check` runs while the constitution is enabled, the system shall report implemented specifications missing from the ledger, ledger entries without a specification file and stale areas, and shall exit `1` when any drift is found.
- AC13: The system shall provide the autoloaded `sdw-project` skill routed by `sdw-router` for constitution intents and shall record in `sdw-rules` the rule to update the constitution after delivering a specification when the constitution is enabled.
- AC14: If the constitution update fails during delivery, then the system shall record the failure in the delivery report and shall continue the delivery so a later `sdw-project check` reports the drift.
- AC15: The system shall write constitution files atomically using only the Node.js standard library.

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

## Evidence Schema (`.sdw/state/00089-us-114-feat-product-constitution-option/run-1797008352107-00089-us-114-feat-product-cons/task-task-2-impl.evidence.json`)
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
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1797008352107-00089-us-114-feat-product-cons --task task-2-impl --evidence .sdw/state/00089-us-114-feat-product-constitution-option/run-1797008352107-00089-us-114-feat-product-cons/task-task-2-impl.evidence.json
```
