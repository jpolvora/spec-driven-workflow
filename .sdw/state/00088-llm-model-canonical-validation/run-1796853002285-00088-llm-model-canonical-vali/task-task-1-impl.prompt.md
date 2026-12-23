# Implementation Task Prompt: task-1-impl (00088-llm-model-canonical-validation)

## Task Context
- **Task ID:** task-1-impl
- **Task Title:** 00088-llm-model-canonical-validation — Core Logic & Foundation
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00088-llm-model-canonical-validation.md
- **Specification Slug:** 00088-llm-model-canonical-validation
- **Run ID:** run-1796853002285-00088-llm-model-canonical-vali
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00088-llm-model-canonical-validation/run-1796853002285-00088-llm-model-canonical-vali/task-task-1-impl.evidence.json`

## Description
Implement core modules, state management, and baseline logic to satisfy test suite without modifying test files.

## Assigned Acceptance Criteria
- AC1: When `sdw-config check` validates an `llmConfig` role whose model is neither `current` nor present in the resolved model catalog, the system shall exit non-zero and name the role, the offending model, and the catalog source.
- AC2: The system shall accept `current` as a valid model for every `llmConfig` role without a catalog lookup.
- AC3: When `sdw-config check` validates a legacy model key, the system shall apply the same canonical-name check that it applies to `llmConfig` roles.
- AC4: Where `--models <path>` is passed to `sdw-config check`, the system shall read the catalog from that file instead of invoking the host command.
- AC5: Where `.sdw/config.json` declares `availableModels`, the system shall use that array as the model catalog when `--models` is absent.
- AC6: When no catalog is available, the system shall report a skipped catalog check as a warning and shall not change the command's exit code because of that skip.

## Remaining Acceptance Criteria (do not regress)
Other tasks own these criteria. Do not claim them and do not break them:
- AC7
- AC8
- AC9
- AC10
- AC11
- AC12

## Target Files
- `.sdw/config.json`
- `.sdw/config.schema.json`
- `skills/sdw-config/SKILL.md`
- `skills/sdw-rules/SKILL.md`
- `skills/sdw-config/references/config_spec.md`
- `skills/sdw-config/scripts/config_defaults.cjs`
- `skills/sdw-rules/references/product_guarantees.md`
- `skills/sdw-config/scripts/sdw_config.cjs`
- `skills/sdw-config/scripts/llm_config.cjs`
- `scripts/sdw_config.cjs`
- `scripts/llm_config.cjs`

## Scope Fence
- **Permitted:** only production code files (the target files above, plus new production files required by the assigned criteria). All test files are explicitly excluded.
- **Forbidden:** modifying test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*). Test file modifications are strictly prohibited.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00088-llm-model-canonical-validation.md`); report a needed spec change instead.

## Dependency Context
Previously accepted tasks this task builds on:
- task-1-test: Added red-phase tests for canonical LLM model validation: AC1/AC3 rejection messages with role, model, and catalog source, AC2 current acceptance, AC4 --models file catalog, AC5 availableModels catalog, and AC6 no-catalog warning that preserves exit 0. Added tests/fixtures/models.txt with comments, blank lines, and an indented ID. tests/sdw_config_defaults.test.cjs was not created because AC9-AC12 are owned by task-2-test. — files: tests/sdw_config_models.test.cjs, tests/fixtures/models.txt

## Architectural Guidance
You are implementing Task 1 (Core Logic) for "00088-llm-model-canonical-validation". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC1: When `sdw-config check` validates an `llmConfig` role whose model is neither `current` nor present in the resolved model catalog, the system shall exit non-zero and name the role, the offending model, and the catalog source.
- AC2: The system shall accept `current` as a valid model for every `llmConfig` role without a catalog lookup.
- AC3: When `sdw-config check` validates a legacy model key, the system shall apply the same canonical-name check that it applies to `llmConfig` roles.
- AC4: Where `--models <path>` is passed to `sdw-config check`, the system shall read the catalog from that file instead of invoking the host command.
- AC5: Where `.sdw/config.json` declares `availableModels`, the system shall use that array as the model catalog when `--models` is absent.
- AC6: When no catalog is available, the system shall report a skipped catalog check as a warning and shall not change the command's exit code because of that skip.

Architectural Approach:
Fail at configuration time, not at dispatch time. Keep the check deterministic for tests and CI by accepting an explicit catalog, shelling out only when that input is absent, and downgrading an unavailable catalog to a warning instead of a hard failure. Never invent model aliases: report the offending value and the catalog source so the operator can pick a real ID.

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

## Evidence Schema (`.sdw/state/00088-llm-model-canonical-validation/run-1796853002285-00088-llm-model-canonical-vali/task-task-1-impl.evidence.json`)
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
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1796853002285-00088-llm-model-canonical-vali --task task-1-impl --evidence .sdw/state/00088-llm-model-canonical-validation/run-1796853002285-00088-llm-model-canonical-vali/task-task-1-impl.evidence.json
```
