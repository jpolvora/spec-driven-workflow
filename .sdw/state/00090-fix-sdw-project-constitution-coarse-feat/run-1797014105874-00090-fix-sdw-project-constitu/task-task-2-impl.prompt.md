# Implementation Task Prompt: task-2-impl (00090-fix-sdw-project-constitution-coarse-feat)

## Task Context
- **Task ID:** task-2-impl
- **Task Title:** 00090-fix-sdw-project-constitution-coarse-feat — Workflows, Verification & PR Integration
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00090-fix-sdw-project-constitution-coarse-feat.md
- **Specification Slug:** 00090-fix-sdw-project-constitution-coarse-feat
- **Run ID:** run-1797014105874-00090-fix-sdw-project-constitu
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00090-fix-sdw-project-constitution-coarse-feat/run-1797014105874-00090-fix-sdw-project-constitu/task-task-2-impl.evidence.json`

## Description
Implement downstream workflow loops, reviews, and integrations to satisfy test suite without modifying test files.

## Assigned Acceptance Criteria
- AC8: When `check` runs and an area's `synthesized-through` marker is lower than the highest ledger order folded into that area, the system shall report `stale area prose: <area>` and exit `1`; a missing marker or unmarked draft prose shall not be flagged.
- AC9: When `update --spec <slug>` runs unattended during delivery, the system shall fold the specification into its assigned or detected coarse area, alter no other area's prose, and delete no area file.
- AC10: While `constitution.enabled` is false, the system shall make `update`, `bootstrap`, and `check` exit `0` writing nothing, and writes while enabled shall remain atomic using only the Node.js standard library.
- AC11: The `sdw-project` skill shall instruct the host agent to fold specifications one by one in registry order, merge or reassign areas through the ledger, synthesize each area's current state inside agent-state markers with a `synthesized-through` line, and verify with `check`; the format reference shall document the v2 templates and precedence rules.
- AC12: When bootstrap runs in this repository after this fix, the system shall produce at most 16 area subfiles for the 58 currently implemented specifications, prune the superseded one-file-per-spec area files, and pass `check` with exit `0`.
- AC13: The `sdw_project` test suites shall cover coarse grouping, agent prose preservation, `--force` reset, ledger reassignment, and stale-prose drift, and the full `npm test` suite shall pass.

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
- task-2-test: Appended 00090 AC8-AC13 workflow/integration tests to tests/sdw_project_constitution_workflows.test.cjs only: stale synthesized-through drift (split and inline, boundary, missing marker and unmarked draft never flagged), unattended update --spec folding into hinted/detected coarse areas without altering or deleting other areas, disabled no-op plus atomic standard-library writes, faithful Gravar-to-Armazenar incremental-supersession assertions on SKILL.md and constitution_format.md, this-repository regeneration asserting at most 16 area subfiles with pruning and a clean check, and an AC13 coverage meta-test over both sdw_project suites. No production code changed. — files: tests/sdw_project_constitution_workflows.test.cjs

## Architectural Guidance
You are implementing Task 2 (Workflows & Integration) for "00090-fix-sdw-project-constitution-coarse-feat". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC8: When `check` runs and an area's `synthesized-through` marker is lower than the highest ledger order folded into that area, the system shall report `stale area prose: <area>` and exit `1`; a missing marker or unmarked draft prose shall not be flagged.
- AC9: When `update --spec <slug>` runs unattended during delivery, the system shall fold the specification into its assigned or detected coarse area, alter no other area's prose, and delete no area file.
- AC10: While `constitution.enabled` is false, the system shall make `update`, `bootstrap`, and `check` exit `0` writing nothing, and writes while enabled shall remain atomic using only the Node.js standard library.
- AC11: The `sdw-project` skill shall instruct the host agent to fold specifications one by one in registry order, merge or reassign areas through the ledger, synthesize each area's current state inside agent-state markers with a `synthesized-through` line, and verify with `check`; the format reference shall document the v2 templates and precedence rules.
- AC12: When bootstrap runs in this repository after this fix, the system shall produce at most 16 area subfiles for the 58 currently implemented specifications, prune the superseded one-file-per-spec area files, and pass `check` with exit `0`.
- AC13: The `sdw_project` test suites shall cover coarse grouping, agent prose preservation, `--force` reset, ledger reassignment, and stale-prose drift, and the full `npm test` suite shall pass.

Test Plan:
Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.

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

## Evidence Schema (`.sdw/state/00090-fix-sdw-project-constitution-coarse-feat/run-1797014105874-00090-fix-sdw-project-constitu/task-task-2-impl.evidence.json`)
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
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1797014105874-00090-fix-sdw-project-constitu --task task-2-impl --evidence .sdw/state/00090-fix-sdw-project-constitution-coarse-feat/run-1797014105874-00090-fix-sdw-project-constitu/task-task-2-impl.evidence.json
```
