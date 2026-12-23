# Implementation Task Prompt: task-2-test (00080-us-105-feat-llm-model-configuration-per)

## Task Context
- **Task ID:** task-2-test
- **Task Title:** 00080-us-105-feat-llm-model-configuration-per — Test Authoring (Workflows & Integration)
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00080-us-105-feat-llm-model-configuration-per.md
- **Specification Slug:** 00080-us-105-feat-llm-model-configuration-per
- **Run ID:** run-1796801713218-00080-us-105-feat-llm-model-co
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00080-us-105-feat-llm-model-configuration-per/run-1796801713218-00080-us-105-feat-llm-model-co/task-task-2-test.evidence.json`

## Description
Author failing tests strictly asserting downstream workflow and integration criteria without modifying production code.

## Assigned Acceptance Criteria
- AC6: The system shall publish a migration note mapping scattered legacy knobs to the unified table with recipes for strong implement models and cheap judge and reviewer models.
- AC7: While `llmConfig` is absent, the system shall preserve existing resolution behaviour for every role.
- AC8: While a configured model is unavailable in the active harness, the system shall fall back to `current` and log the role, the requested model, and the fallback source without failing the run.
- AC9: The system shall instruct every skill dispatch prompt for `sdw-run`, `sdw-batch`, `ship`, `review`, `fixer`, `retro`, and `refine` to honor the resolved model passed in the envelope or default to `current` in a harness-agnostic way.

## Remaining Acceptance Criteria (do not regress)
Other tasks own these criteria. Do not claim them and do not break them:
- AC1
- AC2
- AC3
- AC4
- AC5

## Target Files
- Test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*).

## Scope Fence
- **Permitted:** only test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*).
- **Forbidden:** modifying production code files. All non-test files are strictly prohibited.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00080-us-105-feat-llm-model-configuration-per.md`); report a needed spec change instead.

## Dependency Context
Previously accepted tasks this task builds on:
- task-1-impl: Implemented central llmConfig resolver with explicit>legacy>current precedence, wired model+effort through judge/reviewer/fixer envelopes and all harness adapters, and added schema validation plus sdw-config check reporting. All 14 llmConfig tests pass. — files: skills/sdw-config/scripts/llm_config.cjs, skills/sdw-config/scripts/sdw_config.cjs, skills/sdw-run/scripts/harness_adapters.cjs, skills/sdw-run/scripts/score_evaluator.cjs, skills/sdw-run/scripts/review_evaluator.cjs, .sdw/config.schema.json

## Prior Partial Progress
A previous worker was abandoned for this task: test-authoring partial misreport: tests authored for AC6-AC9 as designed; re-dispatch to report success on authored coverage.
The working tree already carries modifications. Inspect them first and keep what is correct; do not revert blindly:
- `.sdw/specs/index.specs.md`
- `.sdw/specs/00080-us-105-feat-llm-model-configuration-per.md`
- `tests/sdw_llm_config_workflows.test.cjs`

## Architectural Guidance
You are authoring tests for Task 2 (Workflows & Integration) of "00080-us-105-feat-llm-model-configuration-per". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC6: The system shall publish a migration note mapping scattered legacy knobs to the unified table with recipes for strong implement models and cheap judge and reviewer models.
- AC7: While `llmConfig` is absent, the system shall preserve existing resolution behaviour for every role.
- AC8: While a configured model is unavailable in the active harness, the system shall fall back to `current` and log the role, the requested model, and the fallback source without failing the run.
- AC9: The system shall instruct every skill dispatch prompt for `sdw-run`, `sdw-batch`, `ship`, `review`, `fixer`, `retro`, and `refine` to honor the resolved model passed in the envelope or default to `current` in a harness-agnostic way.

Test Plan:
Unknown `llmConfig` key rejected: `sdw-doctor check` fails with a descriptive unknown-key error.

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

## Evidence Schema (`.sdw/state/00080-us-105-feat-llm-model-configuration-per/run-1796801713218-00080-us-105-feat-llm-model-co/task-task-2-test.evidence.json`)
Write this file when the work is done. Fill every field honestly; no field is pre-filled:
```json
{
  "taskId": "task-2-test",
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
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1796801713218-00080-us-105-feat-llm-model-co --task task-2-test --evidence .sdw/state/00080-us-105-feat-llm-model-configuration-per/run-1796801713218-00080-us-105-feat-llm-model-co/task-task-2-test.evidence.json
```
