# Implementation Task Prompt: task-2-impl (00094-fix-sdw-run-dispatch-envelopes-hide-reso)

## Task Context
- **Task ID:** task-2-impl
- **Task Title:** 00094-fix-sdw-run-dispatch-envelopes-hide-reso — Workflows, Verification & PR Integration
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00094-fix-sdw-run-dispatch-envelopes-hide-reso.md
- **Specification Slug:** 00094-fix-sdw-run-dispatch-envelopes-hide-reso
- **Run ID:** run-1797033867839-00094-fix-sdw-run-dispatch-env
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00094-fix-sdw-run-dispatch-envelopes-hide-reso/run-1797033867839-00094-fix-sdw-run-dispatch-env/task-task-2-impl.evidence.json`

## Description
Implement downstream workflow loops, reviews, and integrations to satisfy test suite without modifying test files.

## Assigned Acceptance Criteria
- AC5: While a run executes in a sandbox clone, the system shall include `--root "<clonePath>"` in every follow-up command emitted in envelopes and printed instructions, including `score submit`, `review submit`, and `review fix-finish`.
- AC6: While a run does not execute in a sandbox clone, the system shall omit `--root` from emitted follow-up commands.
- AC7: If the harness payload for a dispatch carries no resolved model or no command, then the system shall omit the corresponding printed line instead of printing an empty or fabricated value.
- AC8: The sdw-run test suites shall cover printed model/effort visibility, persisted dispatch fields, `subagentBrief` model instruction, and sandbox `--root` presence on judge, review, and fix commands with non-sandbox omission, and the full `npm test` suite shall pass.

## Remaining Acceptance Criteria (do not regress)
Other tasks own these criteria. Do not claim them and do not break them:
- AC1
- AC2
- AC3
- AC4

## Target Files
- `skills/sdw-run/scripts/sdw_run.cjs`
- `skills/sdw-run/scripts/score_evaluator.cjs`
- `skills/sdw-run/scripts/review_evaluator.cjs`
- `skills/sdw-run/scripts/harness_adapters.cjs`
- `skills/sdw-run/references/orchestrator_protocol.md`
- `.sdw/sandbox/run-00083-llm-sandbox1/report.md`

## Scope Fence
- **Permitted:** only production code files (the target files above, plus new production files required by the assigned criteria). All test files are explicitly excluded.
- **Forbidden:** modifying test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*). Test file modifications are strictly prohibited.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00094-fix-sdw-run-dispatch-envelopes-hide-reso.md`); report a needed spec change instead.

## Dependency Context
Previously accepted tasks this task builds on:
- task-2-test: Authored 15 tests in tests/sdw_run_dispatch_sandbox_root.test.cjs strictly asserting AC5-AC8: sandbox-marker clones put --root "<clonePath>" on judge score submit, reviewer review submit, and fixer review fix-finish in evaluator envelopes (submitCommand/finishCommand), printed follow-up instructions, and persisted envelopes, with --root omitted outside a sandbox; AC7 tests drive the real dispatch print with payloads lacking a model and/or command and assert the corresponding lines are omitted, never fabricated. The 6 AC5 tests fail red by design until the implementation task wires followUpRootFlag/sandbox-marker detection into the evaluator and printed commands; AC8 full-suite pass is deferred to that implementation. No production code modified. — files: tests/sdw_run_dispatch_sandbox_root.test.cjs

## Architectural Guidance
You are implementing Task 2 (Workflows & Integration) for "00094-fix-sdw-run-dispatch-envelopes-hide-reso". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC5: While a run executes in a sandbox clone, the system shall include `--root "<clonePath>"` in every follow-up command emitted in envelopes and printed instructions, including `score submit`, `review submit`, and `review fix-finish`.
- AC6: While a run does not execute in a sandbox clone, the system shall omit `--root` from emitted follow-up commands.
- AC7: If the harness payload for a dispatch carries no resolved model or no command, then the system shall omit the corresponding printed line instead of printing an empty or fabricated value.
- AC8: The sdw-run test suites shall cover printed model/effort visibility, persisted dispatch fields, `subagentBrief` model instruction, and sandbox `--root` presence on judge, review, and fix commands with non-sandbox omission, and the full `npm test` suite shall pass.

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

## Evidence Schema (`.sdw/state/00094-fix-sdw-run-dispatch-envelopes-hide-reso/run-1797033867839-00094-fix-sdw-run-dispatch-env/task-task-2-impl.evidence.json`)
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
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1797033867839-00094-fix-sdw-run-dispatch-env --task task-2-impl --evidence .sdw/state/00094-fix-sdw-run-dispatch-envelopes-hide-reso/run-1797033867839-00094-fix-sdw-run-dispatch-env/task-task-2-impl.evidence.json
```
