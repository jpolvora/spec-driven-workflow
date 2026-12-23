# Implementation Task Prompt: task-2-impl (00087-repair-skill-eval-gate)

## Task Context
- **Task ID:** task-2-impl
- **Task Title:** 00087-repair-skill-eval-gate — Workflows, Verification & PR Integration
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00087-repair-skill-eval-gate.md
- **Specification Slug:** 00087-repair-skill-eval-gate
- **Run ID:** run-1796850562291-00087-repair-skill-eval-gate
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00087-repair-skill-eval-gate/run-1796850562291-00087-repair-skill-eval-gate/task-task-2-impl.evidence.json`

## Description
Implement downstream workflow loops, reviews, and integrations to satisfy test suite without modifying test files.

## Assigned Acceptance Criteria
- AC6: The system shall require eval case ids to be unique integers that start at 1 and run consecutively.
- AC7: When `score submit` receives a judge verdict file newer than the current judge dispatch, the system shall accept the verdict even when elapsed wall-clock time exceeds the judge timeout.
- AC8: If the judge verdict file is missing or older than the current judge dispatch, then the system shall fail closed and record the timeout reason.
- AC9: The system shall document the invocation-name rule, the consecutive-id rule, and the assertable-case rule in `skills/sdw-doctor/references/evals.md`.

## Remaining Acceptance Criteria (do not regress)
Other tasks own these criteria. Do not claim them and do not break them:
- AC1
- AC2
- AC3
- AC4
- AC5

## Target Files
- `scripts/validate_evals.cjs`
- `skills/sdw-doctor/references/evals.md`
- `scripts/verify_skills.cjs`
- `skills/sdw-run/scripts/sdw_run.cjs`
- `skills/sdw-batch/evals/evals.json`
- `skills/sdw-changelog/evals/evals.json`
- `skills/sdw-code-review/evals/evals.json`
- `skills/sdw-config/evals/evals.json`
- `skills/sdw-doctor/evals/evals.json`
- `skills/sdw-fixer/evals/evals.json`
- `skills/sdw-memory/evals/evals.json`
- `skills/sdw-retro/evals/evals.json`
- `skills/sdw-router/evals/evals.json`
- `skills/sdw-rules/evals/evals.json`
- `skills/sdw-run/evals/evals.json`
- `skills/sdw-security-checks/evals/evals.json`
- `skills/sdw-ship-pr/evals/evals.json`
- `skills/sdw-spec/evals/evals.json`
- `evals/evals.json`

## Scope Fence
- **Permitted:** only production code files (the target files above, plus new production files required by the assigned criteria). All test files are explicitly excluded.
- **Forbidden:** modifying test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*). Test file modifications are strictly prohibited.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00087-repair-skill-eval-gate.md`); report a needed spec change instead.

## Dependency Context
Previously accepted tasks this task builds on:
- task-2-test: Added AC6 consecutive-id negative and live cases to tests/sdw_evals.test.cjs plus a verifySkills packaging gate case, added the new tests/sdw_run_judge_timeout.test.cjs covering verdict freshness and fail-closed behavior, and added AC9 documentation assertions for skills/sdw-doctor/references/evals.md. The AC7, AC8 stale-verdict, and AC9 documentation cases fail against current production code, as intended for test-first authoring. — files: tests/sdw_evals.test.cjs, tests/sdw_packaging.test.cjs, tests/sdw_run_judge_timeout.test.cjs

## Architectural Guidance
You are implementing Task 2 (Workflows & Integration) for "00087-repair-skill-eval-gate". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC6: The system shall require eval case ids to be unique integers that start at 1 and run consecutively.
- AC7: When `score submit` receives a judge verdict file newer than the current judge dispatch, the system shall accept the verdict even when elapsed wall-clock time exceeds the judge timeout.
- AC8: If the judge verdict file is missing or older than the current judge dispatch, then the system shall fail closed and record the timeout reason.
- AC9: The system shall document the invocation-name rule, the consecutive-id rule, and the assertable-case rule in `skills/sdw-doctor/references/evals.md`.

Test Plan:
A fixture root with a skill directory and no `evals/evals.json` makes `verifySkills()` return `ok: false`.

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

## Evidence Schema (`.sdw/state/00087-repair-skill-eval-gate/run-1796850562291-00087-repair-skill-eval-gate/task-task-2-impl.evidence.json`)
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
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1796850562291-00087-repair-skill-eval-gate --task task-2-impl --evidence .sdw/state/00087-repair-skill-eval-gate/run-1796850562291-00087-repair-skill-eval-gate/task-task-2-impl.evidence.json
```
