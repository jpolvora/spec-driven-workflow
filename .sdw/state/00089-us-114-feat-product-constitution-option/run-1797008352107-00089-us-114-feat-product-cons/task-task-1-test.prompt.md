# Implementation Task Prompt: task-1-test (00089-us-114-feat-product-constitution-option)

## Task Context
- **Task ID:** task-1-test
- **Task Title:** 00089-us-114-feat-product-constitution-option — Test Authoring (Core Logic & Foundation)
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00089-us-114-feat-product-constitution-option.md
- **Specification Slug:** 00089-us-114-feat-product-constitution-option
- **Run ID:** run-1797008352107-00089-us-114-feat-product-cons
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00089-us-114-feat-product-constitution-option/run-1797008352107-00089-us-114-feat-product-cons/task-task-1-test.evidence.json`

## Description
Author failing tests strictly asserting core logic acceptance criteria without modifying production code.

## Assigned Acceptance Criteria
- AC1: The system shall resolve the constitution configuration from `.sdw/config.json` `constitution.enabled` (default `false`), `constitution.file` (default `{specsDir}/constitution.md`), `constitution.areasDir` (default `{fileDir}/constitution`) and `constitution.splitLines` (default `300`) when those keys are absent.
- AC2: While `constitution.enabled` is `false`, the system shall make `sdw-project update`, `sdw-project bootstrap` and the delivery hook exit `0` writing no constitution file.
- AC3: If `constitution.enabled` is not a boolean or `constitution.file` or `constitution.areasDir` resolves outside the project root, then the system shall fail validation in `sdw-config check` naming the invalid key.
- AC4: The system shall maintain the constitution router file with a managed header, a project summary, an area index linking each area subfile, and an implemented-spec ledger recording prefix, slug and processing order for every folded specification.
- AC5: Where the router file exceeds `constitution.splitLines` lines, the system shall move full area content into `{areasDir}/area-<area-slug>.md` subfiles and shall keep only summaries and links in the router file.
- AC6: When `sdw-project update --spec <slug>` runs for an implemented specification, the system shall fold that specification's delivered behavior into its area section and ledger entry without altering unrelated areas.
- AC7: When `sdw-project bootstrap` runs, the system shall process every implemented specification in registry order and shall produce the complete constitution from those specifications alone.
- AC8: The system shall derive constitution content only from implemented specification files and shall not describe any feature that no implemented specification delivered.

## Remaining Acceptance Criteria (do not regress)
Other tasks own these criteria. Do not claim them and do not break them:
- AC9
- AC10
- AC11
- AC12
- AC13
- AC14
- AC15

## Target Files
- Test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*).

## Scope Fence
- **Permitted:** only test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*).
- **Forbidden:** modifying production code files. All non-test files are strictly prohibited.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00089-us-114-feat-product-constitution-option.md`); report a needed spec change instead.

## Architectural Guidance
You are authoring tests for Task 1 (Core Logic) of "00089-us-114-feat-product-constitution-option". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: The system shall resolve the constitution configuration from `.sdw/config.json` `constitution.enabled` (default `false`), `constitution.file` (default `{specsDir}/constitution.md`), `constitution.areasDir` (default `{fileDir}/constitution`) and `constitution.splitLines` (default `300`) when those keys are absent.
- AC2: While `constitution.enabled` is `false`, the system shall make `sdw-project update`, `sdw-project bootstrap` and the delivery hook exit `0` writing no constitution file.
- AC3: If `constitution.enabled` is not a boolean or `constitution.file` or `constitution.areasDir` resolves outside the project root, then the system shall fail validation in `sdw-config check` naming the invalid key.
- AC4: The system shall maintain the constitution router file with a managed header, a project summary, an area index linking each area subfile, and an implemented-spec ledger recording prefix, slug and processing order for every folded specification.
- AC5: Where the router file exceeds `constitution.splitLines` lines, the system shall move full area content into `{areasDir}/area-<area-slug>.md` subfiles and shall keep only summaries and links in the router file.
- AC6: When `sdw-project update --spec <slug>` runs for an implemented specification, the system shall fold that specification's delivered behavior into its area section and ledger entry without altering unrelated areas.
- AC7: When `sdw-project bootstrap` runs, the system shall process every implemented specification in registry order and shall produce the complete constitution from those specifications alone.
- AC8: The system shall derive constitution content only from implemented specification files and shall not describe any feature that no implemented specification delivered.

Architectural Approach:
Establish deterministic architectural standards, test criteria, and automated verification boundaries for feat: product constitution — optional auto-maintained current-state document (sdw-project skill).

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

## Evidence Schema (`.sdw/state/00089-us-114-feat-product-constitution-option/run-1797008352107-00089-us-114-feat-product-cons/task-task-1-test.evidence.json`)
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
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1797008352107-00089-us-114-feat-product-cons --task task-1-test --evidence .sdw/state/00089-us-114-feat-product-constitution-option/run-1797008352107-00089-us-114-feat-product-cons/task-task-1-test.evidence.json
```
