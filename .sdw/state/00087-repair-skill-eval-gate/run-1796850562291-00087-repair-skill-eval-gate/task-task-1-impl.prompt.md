# Implementation Task Prompt: task-1-impl (00087-repair-skill-eval-gate)

## Task Context
- **Task ID:** task-1-impl
- **Task Title:** 00087-repair-skill-eval-gate — Core Logic & Foundation
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00087-repair-skill-eval-gate.md
- **Specification Slug:** 00087-repair-skill-eval-gate
- **Run ID:** run-1796850562291-00087-repair-skill-eval-gate
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00087-repair-skill-eval-gate/run-1796850562291-00087-repair-skill-eval-gate/task-task-1-impl.evidence.json`

## Description
Implement core modules, state management, and baseline logic to satisfy test suite without modifying test files.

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
- task-1-test: Authored failing tests for 00087 AC1-AC5: verifySkills() must gate on eval validation and report eval file/skill counts, and validate_evals.cjs must enforce invocation-name, dispatch-envelope, and assertable-second-case rules. Only test files were changed; the focused and full suites fail exclusively on the new assertions. — files: tests/sdw_evals.test.cjs, tests/sdw_packaging.test.cjs

## Architectural Guidance
You are implementing Task 1 (Core Logic) for "00087-repair-skill-eval-gate". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC1: When the `verifySkills()` function is called, the system shall validate the skill eval files and append every eval violation to the returned errors before returning.
- AC2: When `verifySkills()` returns, the system shall report the validated eval file count and skill count in its result.
- AC3: When `scripts/validate_evals.cjs` validates an eval case, the system shall require the case prompt to contain at least one entry from that skill's `invocation_names`.
- AC4: Where a skill dispatches subagents, the system shall require at least one eval assertion in that skill's eval file to name the resolved dispatch-envelope model or `current`.
- AC5: The system shall require every second eval case to carry assertions that its own prompt and expected output can trigger.

Architectural Approach:
Keep one deterministic gate per rule. A rule that matters for packaging belongs in the exported verification API, not only in a CLI branch. A rule that matters for eval content belongs in the validator, so hand-authored content cannot drift again without a failing test. Judge freshness is a property of the verdict artifact, not of how long a provider throttled the subagent.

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

## Evidence Schema (`.sdw/state/00087-repair-skill-eval-gate/run-1796850562291-00087-repair-skill-eval-gate/task-task-1-impl.evidence.json`)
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
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1796850562291-00087-repair-skill-eval-gate --task task-1-impl --evidence .sdw/state/00087-repair-skill-eval-gate/run-1796850562291-00087-repair-skill-eval-gate/task-task-1-impl.evidence.json
```
