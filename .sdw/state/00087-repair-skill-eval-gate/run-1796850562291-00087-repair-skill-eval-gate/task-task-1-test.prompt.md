# Implementation Task Prompt: task-1-test (00087-repair-skill-eval-gate)

## Task Context
- **Task ID:** task-1-test
- **Task Title:** 00087-repair-skill-eval-gate — Test Authoring (Core Logic & Foundation)
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00087-repair-skill-eval-gate.md
- **Specification Slug:** 00087-repair-skill-eval-gate
- **Run ID:** run-1796850562291-00087-repair-skill-eval-gate
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00087-repair-skill-eval-gate/run-1796850562291-00087-repair-skill-eval-gate/task-task-1-test.evidence.json`

## Description
Author failing tests strictly asserting core logic acceptance criteria without modifying production code.

## Assigned Acceptance Criteria
- AC1: When the `verifySkills()` function is called, the system shall validate the skill eval files and append every eval violation to the returned errors before returning.
- AC2: When `verifySkills()` returns, the system shall report the validated eval file count and skill count in its result.
- AC3: When `scripts/validate_evals.cjs` validates an eval case, the system shall require the case prompt to contain at least one entry from that skill's `invocation_names`.
- AC4: Where a skill dispatches subagents, the system shall require at least one eval assertion in that skill's eval file to name the resolved dispatch-envelope model or `current`.
- AC5: The system shall require every second eval case to carry assertions that its own prompt and expected output can trigger.

## Remaining Acceptance Criteria (do not regress)
Other tasks own these criteria. Do not claim them and do not break them:
- AC6
- AC7
- AC8
- AC9

## Target Files
- `tests/sdw_packaging.test.cjs`
- `tests/sdw_evals.test.cjs`
- `tests/sdw_run_judge_timeout.test.cjs`

## Scope Fence
- **Permitted:** only test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*).
- **Forbidden:** modifying production code files. All non-test files are strictly prohibited.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00087-repair-skill-eval-gate.md`); report a needed spec change instead.

## Architectural Guidance
You are authoring tests for Task 1 (Core Logic) of "00087-repair-skill-eval-gate". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: When the `verifySkills()` function is called, the system shall validate the skill eval files and append every eval violation to the returned errors before returning.
- AC2: When `verifySkills()` returns, the system shall report the validated eval file count and skill count in its result.
- AC3: When `scripts/validate_evals.cjs` validates an eval case, the system shall require the case prompt to contain at least one entry from that skill's `invocation_names`.
- AC4: Where a skill dispatches subagents, the system shall require at least one eval assertion in that skill's eval file to name the resolved dispatch-envelope model or `current`.
- AC5: The system shall require every second eval case to carry assertions that its own prompt and expected output can trigger.

Architectural Approach:
Keep one deterministic gate per rule. A rule that matters for packaging belongs in the exported verification API, not only in a CLI branch. A rule that matters for eval content belongs in the validator, so hand-authored content cannot drift again without a failing test. Judge freshness is a property of the verdict artifact, not of how long a provider throttled the subagent.

Test Plan:
A fixture root with a skill directory and no `evals/evals.json` makes `verifySkills()` return `ok: false`.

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

## Evidence Schema (`.sdw/state/00087-repair-skill-eval-gate/run-1796850562291-00087-repair-skill-eval-gate/task-task-1-test.evidence.json`)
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
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1796850562291-00087-repair-skill-eval-gate --task task-1-test --evidence .sdw/state/00087-repair-skill-eval-gate/run-1796850562291-00087-repair-skill-eval-gate/task-task-1-test.evidence.json
```
