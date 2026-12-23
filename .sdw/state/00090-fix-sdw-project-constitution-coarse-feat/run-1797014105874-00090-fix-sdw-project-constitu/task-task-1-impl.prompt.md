# Implementation Task Prompt: task-1-impl (00090-fix-sdw-project-constitution-coarse-feat)

## Task Context
- **Task ID:** task-1-impl
- **Task Title:** 00090-fix-sdw-project-constitution-coarse-feat — Core Logic & Foundation
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00090-fix-sdw-project-constitution-coarse-feat.md
- **Specification Slug:** 00090-fix-sdw-project-constitution-coarse-feat
- **Run ID:** run-1797014105874-00090-fix-sdw-project-constitu
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00090-fix-sdw-project-constitution-coarse-feat/run-1797014105874-00090-fix-sdw-project-constitu/task-task-1-impl.evidence.json`

## Description
Implement core modules, state management, and baseline logic to satisfy test suite without modifying test files.

## Assigned Acceptance Criteria
- AC1: The system shall assign each implemented specification to exactly one coarse area by precedence: existing ledger assignment, then `- Area:` hint, then subsystem directory, then `sdw-*` token alias resolution over slug and title, then ordered keyword families, then `general`; the slug suffix shall never be used as an area.
- AC2: When multiple implemented specifications share a detected subsystem, the system shall fold them into a single area section or subfile, so the number of area files is strictly smaller than the number of implemented specifications for token-sharing fixture sets.
- AC3: When an area file or inline router section contains an agent-state block, the system shall preserve that prose verbatim across `update` and non-force `bootstrap` regeneration, and shall regenerate unmarked draft prose from the newest specification in the area.
- AC4: When `bootstrap --force` runs, the system shall discard agent-state prose and ledger assignments and regenerate the purely mechanical draft constitution.
- AC5: When a ledger `Area` cell is edited to a different coarse area, the system shall honor that assignment on the next `update` or `bootstrap` without modifying the specification file.
- AC6: The system shall serialize each area as a *Current state* section followed by a *Delivered features* table of prefix and specification title, and the router area table shall show the specification count per area while the ledger retains prefix, slug, title, processing order, and area for every folded specification.
- AC7: When no agent-state block exists for an area, the system shall derive the fallback current state from the newest specification's Summary lead text only, without emitting its full Description section verbatim.

## Remaining Acceptance Criteria (do not regress)
Other tasks own these criteria. Do not claim them and do not break them:
- AC8
- AC9
- AC10
- AC11
- AC12
- AC13

## Target Files
- `skills/sdw-project/scripts/sdw_project.cjs`
- `skills/sdw-project/SKILL.md`
- `skills/sdw-project/references/constitution_format.md`
- `.sdw/specs/constitution.md`

## Scope Fence
- **Permitted:** only production code files (the target files above, plus new production files required by the assigned criteria). All test files are explicitly excluded.
- **Forbidden:** modifying test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*). Test file modifications are strictly prohibited.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00090-fix-sdw-project-constitution-coarse-feat.md`); report a needed spec change instead.

## Dependency Context
Previously accepted tasks this task builds on:
- task-1-test: Authored red tests for spec 00090 AC1-AC7 in the two constitution suites (coarse precedence and folding, v2 Current state/Delivered features serialization with router count and full ledger, Summary-only fallback, agent-state preservation across update and non-force bootstrap including the Gravar-to-Armazenar supersession scenario where superseded wording must not reappear in Current state, --force reset, and ledger reassignment on update/bootstrap) and updated the two retired-contract assertions (split deep-description dump and slug-in-area-file lookup); no production code was changed. Focused and full runs fail only on the new assertions pending the production tasks, and fixtures build the retired legacy token dynamically so the rename guard stays green. — files: tests/sdw_project_constitution_core.test.cjs, tests/sdw_project_constitution_workflows.test.cjs

## Architectural Guidance
You are implementing Task 1 (Core Logic) for "00090-fix-sdw-project-constitution-coarse-feat". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC1: The system shall assign each implemented specification to exactly one coarse area by precedence: existing ledger assignment, then `- Area:` hint, then subsystem directory, then `sdw-*` token alias resolution over slug and title, then ordered keyword families, then `general`; the slug suffix shall never be used as an area.
- AC2: When multiple implemented specifications share a detected subsystem, the system shall fold them into a single area section or subfile, so the number of area files is strictly smaller than the number of implemented specifications for token-sharing fixture sets.
- AC3: When an area file or inline router section contains an agent-state block, the system shall preserve that prose verbatim across `update` and non-force `bootstrap` regeneration, and shall regenerate unmarked draft prose from the newest specification in the area.
- AC4: When `bootstrap --force` runs, the system shall discard agent-state prose and ledger assignments and regenerate the purely mechanical draft constitution.
- AC5: When a ledger `Area` cell is edited to a different coarse area, the system shall honor that assignment on the next `update` or `bootstrap` without modifying the specification file.
- AC6: The system shall serialize each area as a *Current state* section followed by a *Delivered features* table of prefix and specification title, and the router area table shall show the specification count per area while the ledger retains prefix, slug, title, processing order, and area for every folded specification.
- AC7: When no agent-state block exists for an area, the system shall derive the fallback current state from the newest specification's Summary lead text only, without emitting its full Description section verbatim.

Architectural Approach:
Establish deterministic architectural standards, test criteria, and automated verification boundaries for fix: sdw-project constitution coarse feature areas and agent-synthesized current state (improvement of spec 00089).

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

## Evidence Schema (`.sdw/state/00090-fix-sdw-project-constitution-coarse-feat/run-1797014105874-00090-fix-sdw-project-constitu/task-task-1-impl.evidence.json`)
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
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1797014105874-00090-fix-sdw-project-constitu --task task-1-impl --evidence .sdw/state/00090-fix-sdw-project-constitution-coarse-feat/run-1797014105874-00090-fix-sdw-project-constitu/task-task-1-impl.evidence.json
```
