# Implementation Task Prompt: task-2-impl (00086-skill-evals)

## Task Context
- **Task ID:** task-2-impl
- **Task Title:** 00086-skill-evals — Workflows, Verification & PR Integration
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00086-skill-evals.md
- **Specification Slug:** 00086-skill-evals
- **Run ID:** run-1796829048892-00086-skill-evals
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00086-skill-evals/run-1796829048892-00086-skill-evals/task-task-2-impl.evidence.json`

## Description
Implement downstream workflow loops, reviews, and integrations to satisfy test suite without modifying test files.

## Assigned Acceptance Criteria
- AC8: If an eval file is missing, unreadable, or violates the contract, then the system shall exit non-zero and name the file and the failing field.
- AC9: When `node scripts/verify_skills.cjs verify` executes, the system shall run eval validation and fail packaging on any eval violation.
- AC10: When `node scripts/validate_evals.cjs --json` executes, the system shall emit structured JSON with `ok`, `files`, `skills`, and `errors`.
- AC11: The system shall keep eval prompts and assertions harness-neutral, without hardcoded product versions, model names, or absolute consumer paths.
- AC12: The system shall document the eval location, contract, and authoring rules in `skills/sdw-doctor/references/evals.md` and link that document from `skills/sdw-doctor/SKILL.md`.
- AC13: The system shall not provide a bulk eval generator that rewrites hand-authored eval cases.

## Remaining Acceptance Criteria (do not regress)
Other tasks own these criteria. Do not claim them and do not break them:
- AC1
- AC2
- AC3
- AC4
- AC5
- AC6
- AC7

## Target Files
- `scripts/validate_evals.cjs`
- `scripts/verify_skills.cjs`
- `skills/sdw-doctor/references/evals.md`
- `skills/sdw-doctor/SKILL.md`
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

## Scope Fence
- **Permitted:** only production code files (the target files above, plus new production files required by the assigned criteria). All test files are explicitly excluded.
- **Forbidden:** modifying test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*). Test file modifications are strictly prohibited.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00086-skill-evals.md`); report a needed spec change instead.

## Dependency Context
Previously accepted tasks this task builds on:
- task-2-test: Appended 16 node:test cases to tests/sdw_evals.test.cjs asserting AC8-AC13 without touching AC1-AC7 cases: CLI non-zero exit plus file/field naming for missing, unreadable, contract-violating and multi-file fixtures (AC8); verify_skills eval reporting and packaging failure on missing and malformed evals (AC9); --json shape ok/files/skills/errors on live and violating fixtures (AC10); harness-neutral eval text without host paths, model names, or versions (AC11); sdw-doctor evals.md documentation plus SKILL.md link (AC12); absence of bulk eval generators in scripts, skill scripts, package.json, and validator exports (AC13). AC9 and AC12 are red by design pending implementation; no production code was modified. — files: tests/sdw_evals.test.cjs

## Architectural Guidance
You are implementing Task 2 (Workflows & Integration) for "00086-skill-evals". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC8: If an eval file is missing, unreadable, or violates the contract, then the system shall exit non-zero and name the file and the failing field.
- AC9: When `node scripts/verify_skills.cjs verify` executes, the system shall run eval validation and fail packaging on any eval violation.
- AC10: When `node scripts/validate_evals.cjs --json` executes, the system shall emit structured JSON with `ok`, `files`, `skills`, and `errors`.
- AC11: The system shall keep eval prompts and assertions harness-neutral, without hardcoded product versions, model names, or absolute consumer paths.
- AC12: The system shall document the eval location, contract, and authoring rules in `skills/sdw-doctor/references/evals.md` and link that document from `skills/sdw-doctor/SKILL.md`.
- AC13: The system shall not provide a bulk eval generator that rewrites hand-authored eval cases.

Test Plan:
Missing `skills/sdw-run/evals/evals.json` fails with `missing eval file`.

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

## Evidence Schema (`.sdw/state/00086-skill-evals/run-1796829048892-00086-skill-evals/task-task-2-impl.evidence.json`)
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
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1796829048892-00086-skill-evals --task task-2-impl --evidence .sdw/state/00086-skill-evals/run-1796829048892-00086-skill-evals/task-task-2-impl.evidence.json
```
