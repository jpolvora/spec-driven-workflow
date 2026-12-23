# Implementation Task Prompt: task-1-impl (00097-us-47-00030-sdw-complexity-gated-dag-pl)

## Task Context
- **Task ID:** task-1-impl
- **Task Title:** 00097-us-47-00030-sdw-complexity-gated-dag-pl — Core Logic & Foundation
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00097-us-47-00030-sdw-complexity-gated-dag-pl.md
- **Specification Slug:** 00097-us-47-00030-sdw-complexity-gated-dag-pl
- **Run ID:** run-1797054566805-00097-us-47-00030-sdw-complexi
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00097-us-47-00030-sdw-complexity-gated-dag-pl/run-1797054566805-00097-us-47-00030-sdw-complexi/task-task-1-impl.evidence.json`

## Description
Implement core modules, state management, and baseline logic to satisfy test suite without modifying test files.

## Assigned Acceptance Criteria
- AC1: The system shall classify every refined specification as low, standard, or complex complexity.
- AC2: When the classifier runs, the system shall consume declared acceptance criteria plus Step 2 blueprint target files.
- AC3: If the acceptance count is four or fewer, then the system shall assign low complexity.
- AC4: If the acceptance count is between five and ten, then the system shall assign standard complexity.
- AC5: If the acceptance count exceeds ten, then the system shall assign complex complexity.
- AC6: If touchpoints reach three while acceptance count reaches seven, then the system shall assign complex complexity.
- AC7: When complexity is low, the system shall emit exactly one execution unit for subagent dispatch (one task, or one test-author plus one implementation task when test segregation is enabled).
- AC8: When complexity is standard, the system shall emit exactly two execution units using the foundation-plus-integration split (each unit is one task, or one test-author plus one implementation task when test segregation is enabled).
- AC9: When complexity is complex, the system shall emit between three and five execution units.
- AC10: When complexity is complex, the system shall order acceptance criteria by declaration order with at most five per execution unit.
- AC11: When complexity is complex, the system shall slice production target files by blueprint order with at most three per execution unit, assigning any remainder to the last unit.
- AC12: The system shall assign every acceptance criterion to exactly one execution unit.
- AC13: If decomposition needs more than five execution units, then the system shall refuse the plan with a non-zero exit.

## Remaining Acceptance Criteria (do not regress)
Other tasks own these criteria. Do not claim them and do not break them:
- AC14
- AC15
- AC16
- AC17
- AC18
- AC19
- AC20
- AC21
- AC22
- AC23
- AC24
- AC25

## Target Files
- `skills/sdw-orch/scripts/dag_planner.cjs`
- `skills/sdw-orch/scripts/sdw_orch.cjs`
- `skills/sdw-orch/scripts/implementation_runner.cjs`
- `skills/sdw-config/scripts/sdw_config.cjs`
- `.sdw/config.schema.json`
- `skills/sdw-orch/SKILL.md`
- `references/orchestrator_protocol.md`
- `skills/sdw-config/references/config_spec.md`
- `.sdw/config.json`
- `skills/sdw-spec/scripts/sdw_spec.cjs`
- `skills/sdw-spec/scripts/validate_spec.cjs`
- `.sdw/specs/00030-sdw-micro-task-dag-planning.md`

## Scope Fence
- **Permitted:** only production code files (the target files above, plus new production files required by the assigned criteria). All test files are explicitly excluded.
- **Forbidden:** modifying test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*). Test file modifications are strictly prohibited.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00097-us-47-00030-sdw-complexity-gated-dag-pl.md`); report a needed spec change instead.

## Dependency Context
Previously accepted tasks this task builds on:
- task-1-test: Created tests/sdw_dag_micro.test.cjs with 13 tests strictly asserting AC1-AC13 through analyzeComplexity and generateDagPlan, counting execution units (segregated test-author plus implementation pairs) rather than raw tasks. No production code was modified; the new suite is intentionally red until the complexity-gated planner lands. — files: tests/sdw_dag_micro.test.cjs

## Architectural Guidance
You are implementing Task 1 (Core Logic) for "00097-us-47-00030-sdw-complexity-gated-dag-pl". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC1: The system shall classify every refined specification as low, standard, or complex complexity.
- AC2: When the classifier runs, the system shall consume declared acceptance criteria plus Step 2 blueprint target files.
- AC3: If the acceptance count is four or fewer, then the system shall assign low complexity.
- AC4: If the acceptance count is between five and ten, then the system shall assign standard complexity.
- AC5: If the acceptance count exceeds ten, then the system shall assign complex complexity.
- AC6: If touchpoints reach three while acceptance count reaches seven, then the system shall assign complex complexity.
- AC7: When complexity is low, the system shall emit exactly one execution unit for subagent dispatch (one task, or one test-author plus one implementation task when test segregation is enabled).
- AC8: When complexity is standard, the system shall emit exactly two execution units using the foundation-plus-integration split (each unit is one task, or one test-author plus one implementation task when test segregation is enabled).
- AC9: When complexity is complex, the system shall emit between three and five execution units.
- AC10: When complexity is complex, the system shall order acceptance criteria by declaration order with at most five per execution unit.
- AC11: When complexity is complex, the system shall slice production target files by blueprint order with at most three per execution unit, assigning any remainder to the last unit.
- AC12: The system shall assign every acceptance criterion to exactly one execution unit.
- AC13: If decomposition needs more than five execution units, then the system shall refuse the plan with a non-zero exit.

Architectural Approach:
Small tasks buy a smaller worker context per dispatch, evidence mapped to a narrow criterion set, and cheaper recovery through `task abandon`. They cost orchestrator turns. Gating task count on classified complexity keeps the fast path fast while making the fan-out path explicit and bounded. Capping at five bounds dispatch rounds; refusing beyond five enforces the one-feature-per-spec rule instead of recreating coarse tasks through merging. Recording parallelizability without executing in parallel keeps spec 00028 intact while leaving the dependency data a future parallel executor can consume. Grouping stays deterministic: acceptance criteria in declaration order, target files in blueprint order, so the same spec always yields the same DAG.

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

## Evidence Schema (`.sdw/state/00097-us-47-00030-sdw-complexity-gated-dag-pl/run-1797054566805-00097-us-47-00030-sdw-complexi/task-task-1-impl.evidence.json`)
Write this file when the work is done. Fill every field honestly; no field is pre-filled:
```json
{
  "taskId": "task-1-impl",
  "status": "",
  "acIds": [],
  "filesChanged": [],
  "tests": [
    {
      "name": "<short test name>",
      "status": "",
      "command": "<command you ran>",
      "result": "<exit code and summary>"
    }
  ],
  "summary": ""
}
```
- `status`: `success` when every assigned criterion is met; otherwise `partial`, `failed`, or `blocked`.
- `acIds`: the assigned criteria this task satisfies.
- `filesChanged`: project-relative paths you actually modified or created.
- `tests`: only commands you actually ran, with their real result; `[]` when nothing is testable. Each entry must be `{"name": "...", "status": "passed|failed|skipped", "command": "...", "result": "..."}` with a non-empty `name` and `status` one of `passed` | `failed` | `skipped`. Record TDD red runs and other failing runs honestly as `failed`; never omit a failing run or mark it `passed`.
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
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1797054566805-00097-us-47-00030-sdw-complexi --task task-1-impl --evidence .sdw/state/00097-us-47-00030-sdw-complexity-gated-dag-pl/run-1797054566805-00097-us-47-00030-sdw-complexi/task-task-1-impl.evidence.json
```
