# Implementation Task Prompt: task-1-test (00086-skill-evals)

## Task Context
- **Task ID:** task-1-test
- **Task Title:** 00086-skill-evals — Test Authoring (Core Logic & Foundation)
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00086-skill-evals.md
- **Specification Slug:** 00086-skill-evals
- **Run ID:** run-1796828107174-00086-skill-evals
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00086-skill-evals/run-1796828107174-00086-skill-evals/task-task-1-test.evidence.json`

## Description
Author failing tests strictly asserting core logic acceptance criteria without modifying production code.

## Assigned Acceptance Criteria
- AC1: The system shall provide an eval file at `skills/<skill>/evals/evals.json` for every product skill directory under `skills/`.
- AC2: The system shall require each eval file to declare a `skill_name` equal to the skill folder name and a non-empty `evals` array.
- AC3: The system shall require each eval case to declare `id`, `prompt`, `expected_output`, and `assertions` with no additional keys.
- AC4: The system shall require at least two eval cases per skill.
- AC5: The system shall require at least three non-empty assertions per eval case.
- AC6: The system shall require unique integer `id` values starting at 1 within each eval file.
- AC7: When `node scripts/validate_evals.cjs` executes, the system shall validate every eval file and print the validated file count.

## Remaining Acceptance Criteria (do not regress)
Other tasks own these criteria. Do not claim them and do not break them:
- AC8
- AC9
- AC10
- AC11
- AC12
- AC13

## Target Files
- `tests/sdw_evals.test.cjs`

## Scope Fence
- **Permitted:** only test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*).
- **Forbidden:** modifying production code files. All non-test files are strictly prohibited.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00086-skill-evals.md`); report a needed spec change instead.

## Architectural Guidance
You are authoring tests for Task 1 (Core Logic) of "00086-skill-evals". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: The system shall provide an eval file at `skills/<skill>/evals/evals.json` for every product skill directory under `skills/`.
- AC2: The system shall require each eval file to declare a `skill_name` equal to the skill folder name and a non-empty `evals` array.
- AC3: The system shall require each eval case to declare `id`, `prompt`, `expected_output`, and `assertions` with no additional keys.
- AC4: The system shall require at least two eval cases per skill.
- AC5: The system shall require at least three non-empty assertions per eval case.
- AC6: The system shall require unique integer `id` values starting at 1 within each eval file.
- AC7: When `node scripts/validate_evals.cjs` executes, the system shall validate every eval file and print the validated file count.

Architectural Approach:
Keep eval coverage colocated with the skill it describes, so the skill owner edits the prompt contract and its evaluation cases in one place. Reuse the proven `workflow-skills` shape (`skill_name`, `evals[]` with `id`, `prompt`, `expected_output`, `assertions`) instead of inventing a new format. Reject a bulk generator on purpose: the `workflow-skills` memory note `2026-09-18-eval-regenerator-deletes-hand-evals` records 233 lines of hand-added cases lost when its generator was rerun, so SDW authors evals by hand and validates them mechanically.

Test Plan:
Missing `skills/sdw-run/evals/evals.json` fails with `missing eval file`.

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

## Evidence Schema (`.sdw/state/00086-skill-evals/run-1796828107174-00086-skill-evals/task-task-1-test.evidence.json`)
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
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1796828107174-00086-skill-evals --task task-1-test --evidence .sdw/state/00086-skill-evals/run-1796828107174-00086-skill-evals/task-task-1-test.evidence.json
```
