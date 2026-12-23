# Implementation Task Prompt: 00133-task-4-test (00133-us-201-harness-auto-detection-add-agy-d)

## Task Context
- **Task ID:** 00133-task-4-test
- **Task Title:** 00133-us-201-harness-auto-detection-add-agy-d — Test Authoring (Task 4)
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00133-us-201-harness-auto-detection-add-agy-d.md
- **Specification Slug:** 00133-us-201-harness-auto-detection-add-agy-d
- **Run ID:** run-1797239248247-00133-us-201-harness-auto-dete
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00133-us-201-harness-auto-detection-add-agy-d/run-1797239248247-00133-us-201-harness-auto-dete/task-task-4-test.evidence.json`

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Description
Write failing tests strictly asserting assigned acceptance criteria without modifying production code.

## Assigned Acceptance Criteria
- AC7: The system shall pass `node skills/sdw-rules/scripts/sdw_rules.cjs doctor` and `npm test`.

## Remaining Acceptance Criteria (do not regress)
Other tasks own these criteria. Do not claim them and do not break them:
- AC1
- AC2
- AC3
- AC4
- AC5
- AC6

## Target Files
- `tests/sdw_harness_adapters.test.cjs`

## Scope Fence
- **Permitted:** only test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*).
- **Forbidden:** modifying production code files. All non-test files are strictly prohibited.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00133-us-201-harness-auto-detection-add-agy-d.md`); report a needed spec change instead.

## Dependency Context
Previously accepted tasks this task builds on:
- task-3-impl: Extended diagnoseHarness(env,{taskContext}) to report marker (winner first matched marker or null for generic) and dispatch (exact formatDispatch envelope for the resolved adapter and task context) while keeping the AC3/AC4 adapter/matches/inspectedMarkers shape; drove harness.adapter from the one registry by deriving HARNESS_ADAPTERS from harness_adapters.VALID_ADAPTERS in sdw_config.cjs for both DEFAULT_SCHEMA enum and validateConfigSchema, and updated both config.schema.json copies to the identical registry-ordered 18-value enum (auto + 8 canonical + 9 aliases), so unregistered adapters are rejected with one descriptive 'must be one of' error naming muse/cursor-sdk. Invariants considered: canonical ids and command shapes preserved, legacy values (auto/antigravity/claude-code/opencode/cursor/generic/dsh) remain accepted, generic fallback marker is null not a marker string, diagnose winner matches detectHarness (same collectHarnessMatches), detector remains a pure function of passed env/homedir; sibling writers checked via grep for VALID_ADAPTERS/allowedAdapters/harness.adapter enum producers and consumers (sdw_run dispatch, sandbox lazy require of sdw_config, sdw_config init writing DEFAULT_SCHEMA, config_defaults fillDefaults) found no other hand-kept adapter list in production code (only historical specs/tests); mapping differential: validation corpus is the focused suite, legacy 7 values still pass and the 11 newly registered names (cursor-sdk, muse and aliases) now pass, 0 regressions in the 45-test focused file and 0 failures in the 1462-test full suite. — files: skills/sdw-run/scripts/harness_adapters.cjs, skills/sdw-config/scripts/sdw_config.cjs, skills/sdw-config/references/config.schema.json, .sdw/config.schema.json

## Architectural Guidance
You are authoring tests for Task 4 of "00133-us-201-harness-auto-detection-add-agy-d". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC7: The system shall pass `node skills/sdw-rules/scripts/sdw_rules.cjs doctor` and `npm test`.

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

## Evidence Schema (`.sdw/state/00133-us-201-harness-auto-detection-add-agy-d/run-1797239248247-00133-us-201-harness-auto-dete/task-task-4-test.evidence.json`)
Write this file when the work is done. Fill every field honestly; no field is pre-filled:
```json
{
  "taskId": "task-4-test",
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
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1797239248247-00133-us-201-harness-auto-dete --task task-4-test --evidence .sdw/state/00133-us-201-harness-auto-detection-add-agy-d/run-1797239248247-00133-us-201-harness-auto-dete/task-task-4-test.evidence.json
```
