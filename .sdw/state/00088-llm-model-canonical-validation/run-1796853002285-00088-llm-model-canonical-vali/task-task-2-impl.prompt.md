# Implementation Task Prompt: task-2-impl (00088-llm-model-canonical-validation)

## Task Context
- **Task ID:** task-2-impl
- **Task Title:** 00088-llm-model-canonical-validation — Workflows, Verification & PR Integration
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00088-llm-model-canonical-validation.md
- **Specification Slug:** 00088-llm-model-canonical-validation
- **Run ID:** run-1796853002285-00088-llm-model-canonical-vali
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00088-llm-model-canonical-validation/run-1796853002285-00088-llm-model-canonical-vali/task-task-2-impl.evidence.json`

## Description
Implement downstream workflow loops, reviews, and integrations to satisfy test suite without modifying test files.

## Assigned Acceptance Criteria
- AC7: The system shall document the catalog sources, the `--models` option, and the `current` default in `skills/sdw-config/SKILL.md`.
- AC8: The system shall state in `skills/sdw-rules/SKILL.md` that an llmConfig or model change request validates canonical model names through `sdw-config` before applying, and that `current` is the valid default.
- AC9: When `sdw-config init` writes `.sdw/config.json`, the system shall populate every property that declares a `default` in `.sdw/config.schema.json`, recursively.
- AC10: When `sdw-config sync` executes, the system shall add every absent defaulted property and shall preserve every existing value.
- AC11: When `sdw-config check` finds an absent property that declares a schema default, the system shall report it as a warning and shall not write the file.
- AC12: The system shall derive configuration defaults from `.sdw/config.schema.json` at runtime instead of a hand-maintained default table in code.

## Remaining Acceptance Criteria (do not regress)
Other tasks own these criteria. Do not claim them and do not break them:
- AC1
- AC2
- AC3
- AC4
- AC5
- AC6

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
- task-2-test: Appended AC7/AC8 documentation tests to tests/sdw_config_models.test.cjs and created tests/sdw_config_defaults.test.cjs covering AC9-AC12 (recursive init default filling, add-only idempotent sync, read-only check warning, and schema-derived collectDefaults/fillDefaults including sync of an unknown schema key). All seven new cases fail against current production code by design while AC1-AC6 remain green; no production code was modified. — files: tests/sdw_config_models.test.cjs, tests/sdw_config_defaults.test.cjs

## Architectural Guidance
You are implementing Task 2 (Workflows & Integration) for "00088-llm-model-canonical-validation". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC7: The system shall document the catalog sources, the `--models` option, and the `current` default in `skills/sdw-config/SKILL.md`.
- AC8: The system shall state in `skills/sdw-rules/SKILL.md` that an llmConfig or model change request validates canonical model names through `sdw-config` before applying, and that `current` is the valid default.
- AC9: When `sdw-config init` writes `.sdw/config.json`, the system shall populate every property that declares a `default` in `.sdw/config.schema.json`, recursively.
- AC10: When `sdw-config sync` executes, the system shall add every absent defaulted property and shall preserve every existing value.
- AC11: When `sdw-config check` finds an absent property that declares a schema default, the system shall report it as a warning and shall not write the file.
- AC12: The system shall derive configuration defaults from `.sdw/config.schema.json` at runtime instead of a hand-maintained default table in code.

Test Plan:
`llmConfig.test = "deepseek 41"` fails with the role and value named.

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

## Evidence Schema (`.sdw/state/00088-llm-model-canonical-validation/run-1796853002285-00088-llm-model-canonical-vali/task-task-2-impl.evidence.json`)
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
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1796853002285-00088-llm-model-canonical-vali --task task-2-impl --evidence .sdw/state/00088-llm-model-canonical-validation/run-1796853002285-00088-llm-model-canonical-vali/task-task-2-impl.evidence.json
```
