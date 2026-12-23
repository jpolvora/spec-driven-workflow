# Implementation Task Prompt: 00133-task-3-test (00133-us-201-harness-auto-detection-add-agy-d)

## Task Context
- **Task ID:** 00133-task-3-test
- **Task Title:** 00133-us-201-harness-auto-detection-add-agy-d — Test Authoring (Task 3)
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00133-us-201-harness-auto-detection-add-agy-d.md
- **Specification Slug:** 00133-us-201-harness-auto-detection-add-agy-d
- **Run ID:** run-1797239248247-00133-us-201-harness-auto-dete
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00133-us-201-harness-auto-detection-add-agy-d/run-1797239248247-00133-us-201-harness-auto-dete/task-task-3-test.evidence.json`

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Description
Write failing tests strictly asserting assigned acceptance criteria without modifying production code.

## Assigned Acceptance Criteria
- AC5: When harness diagnostics are requested for a task context, the system shall name the resolved adapter, the matched marker (or none), and the emitted dispatch command.
- AC6: The system shall drive `VALID_ADAPTERS` and the `harness.adapter` config schema enum from the one registry, so no adapter id or alias exists in one place but not another.

## Remaining Acceptance Criteria (do not regress)
Other tasks own these criteria. Do not claim them and do not break them:
- AC1
- AC2
- AC3
- AC4
- AC7

## Target Files
- `tests/sdw_harness_adapters.test.cjs`

## Scope Fence
- **Permitted:** only test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*).
- **Forbidden:** modifying production code files. All non-test files are strictly prohibited.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00133-us-201-harness-auto-detection-add-agy-d.md`); report a needed spec change instead.

## Dependency Context
Previously accepted tasks this task builds on:
- task-2-impl: Added diagnoseHarness(env, options) to skills/sdw-run/scripts/harness_adapters.cjs (the module owning the task-1 registry, in scope per orchestrator note) returning {adapter, matches, inspectedMarkers}: matches reuse collectHarnessMatches in registry precedence order (antigravity>dsh>claude-code>cursor-sdk>cursor>opencode>muse, CURSOR_SDK_* excluded from cursor), adapter is matches[0] or the exact generic fallback, and inspectedMarkers are derived from the registry env prefixes plus the special dsh/antigravity/muse env and fs markers detection inspects; detectHarness now delegates to diagnoseHarness so the winner cannot diverge, and no target-file config/schema/router changes were needed for AC3/AC4. Invariants considered: precedence is the documented total order with no ties, detection stays a pure function of passed env/homedir, legacy canonical ids and command shapes are untouched, and unmatched/near-miss envs keep the exact generic fallback with empty matches. Sibling writers/consumers checked by grep: sdw_run.cjs dispatchNextTask/formatDispatch auto consumers (envelope unchanged, collision consumer test passes), formatConfirmation, sdw_config harness.adapter enum and both config.schema.json copies (AC6-owned, untouched), and tests/sdw_harness_adapters.test.cjs as the only diagnoseHarness consumer; there are no sibling writers of persisted detection state because detection is read-only. Differential corpus diff count: 0 diffs / 12 cases. — files: skills/sdw-run/scripts/harness_adapters.cjs

## Architectural Guidance
You are authoring tests for Task 3 of "00133-us-201-harness-auto-detection-add-agy-d". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC5: When harness diagnostics are requested for a task context, the system shall name the resolved adapter, the matched marker (or none), and the emitted dispatch command.
- AC6: The system shall drive `VALID_ADAPTERS` and the `harness.adapter` config schema enum from the one registry, so no adapter id or alias exists in one place but not another.

Architectural Approach:
Establish deterministic architectural standards, test criteria, and automated verification boundaries for Harness auto-detection: add agy, dsh, muse, grok/Cursor SDK and refresh the adapter matrix.

Test Plan:
Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.

## Test Authoring Instructions
Write failing tests strictly asserting assigned acceptance criteria without modifying production code.
- For stateful specs (persisted state or multi-step lifecycles), write adversarial sequence tests covering multi-attempt/repeated attempts with distinct errors, failure recorded after completion (failure-after-completion/failure-after-success), read-only inputs, and legacy records predating any new marker/tag.
- Derive at least one test from a named consumer/producer outside the spec's own files when the spec or the invariant sweep names one.
- Negative tests must pin the exact expected fallback value: assert the exact fallback, not only a notEqual inequality check against the wrong outcome.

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

## Evidence Schema (`.sdw/state/00133-us-201-harness-auto-detection-add-agy-d/run-1797239248247-00133-us-201-harness-auto-dete/task-task-3-test.evidence.json`)
Write this file when the work is done. Fill every field honestly; no field is pre-filled:
```json
{
  "taskId": "task-3-test",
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
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1797239248247-00133-us-201-harness-auto-dete --task task-3-test --evidence .sdw/state/00133-us-201-harness-auto-detection-add-agy-d/run-1797239248247-00133-us-201-harness-auto-dete/task-task-3-test.evidence.json
```
