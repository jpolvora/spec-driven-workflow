# Implementation Task Prompt: task-3-test (00116-us-157-fault-injection-gate-prove-tests)

## Task Context
- **Task ID:** task-3-test
- **Task Title:** 00116-us-157-fault-injection-gate-prove-tests — Test Authoring (Task 3)
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00116-us-157-fault-injection-gate-prove-tests.md
- **Specification Slug:** 00116-us-157-fault-injection-gate-prove-tests
- **Run ID:** run-1797147373721-00116-us-157-fault-injection-g
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00116-us-157-fault-injection-gate-prove-tests/run-1797147373721-00116-us-157-fault-injection-g/task-task-3-test.evidence.json`

## Description
Write failing tests strictly asserting assigned acceptance criteria without modifying production code.

## Assigned Acceptance Criteria
- AC7: The system shall `npm test` passes and `node skills/sdw-rules/scripts/sdw_rules.cjs doctor` passes.
- AC8: The system shall any new config key is synced across `.sdw/config.json`, `.sdw/config.schema.json`, the owning skill protocol, and `.sdw/directory-structure.md` in the same change.
- AC9: The system shall the implementing PR description explicitly lists what was **not** revived from spec 00018 (verifier agent, scratch-worktree lifecycle, `audit` command, ship-blocking verdicts) and why, so the lean scope decision is auditable.

## Remaining Acceptance Criteria (do not regress)
Other tasks own these criteria. Do not claim them and do not break them:
- AC1
- AC2
- AC3
- AC4
- AC5
- AC6

## Target Files
- Test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*).

## Scope Fence
- **Permitted:** only test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*).
- **Forbidden:** modifying production code files. All non-test files are strictly prohibited.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00116-us-157-fault-injection-gate-prove-tests.md`); report a needed spec change instead.

## Dependency Context
Previously accepted tasks this task builds on:
- task-2-impl: AC4/AC5 were already satisfied by the task-1 fault_injection CLI (verified by the focused test: absent/ambiguous anchors exit 2 invalid with no byte change; undetected faults exit 1 and name the requirement unverified in JSON and console); this task adds the AC6 dogfood catalog .sdw/faults.json with 4 faults (invert score gate in score_evaluator.cjs, disable AWS secret pattern in sdw_security_checks.cjs, accept out-of-range scoreMin in sdw_config.cjs, disable doctor 120-line budget in sdw_rules.cjs), each anchor verified exactly-once and each proven detected with named failing tests and restored=true, plus a faults.json entry in .sdw/directory-structure.md (no new config key, so no config/schema change). Invariants considered: faults.json producers/consumers (CLI default --faults path in skills/sdw-run/scripts/fault_injection.cjs, the workflows dogfood test, and the spec doc are the only references found by grep); sibling writers checked (no other writer of .sdw/faults.json exists; directory-structure.md is only asserted to mention worktrees/ by tests); anchor exactly-once for every fault (counted programmatically, all 1); nested-suite recursion guarded by SDW_FAULT_INJECTION_DOGFOOD in the test. No production logic changed (catalog is data applied only in isolated copies), so no differential/corpus check applies (diff count: n/a, 0 logic files touched). — files: .sdw/faults.json, .sdw/directory-structure.md

## Architectural Guidance
You are authoring tests for Task 3 of "00116-us-157-fault-injection-gate-prove-tests". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC7: The system shall `npm test` passes and `node skills/sdw-rules/scripts/sdw_rules.cjs doctor` passes.
- AC8: The system shall any new config key is synced across `.sdw/config.json`, `.sdw/config.schema.json`, the owning skill protocol, and `.sdw/directory-structure.md` in the same change.
- AC9: The system shall the implementing PR description explicitly lists what was **not** revived from spec 00018 (verifier agent, scratch-worktree lifecycle, `audit` command, ship-blocking verdicts) and why, so the lean scope decision is auditable.

Architectural Approach:
Establish deterministic architectural standards, test criteria, and automated verification boundaries for Fault injection gate: prove tests can fail for the right reason (lean successor to archived spec 00018).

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

## Evidence Schema (`.sdw/state/00116-us-157-fault-injection-gate-prove-tests/run-1797147373721-00116-us-157-fault-injection-g/task-task-3-test.evidence.json`)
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
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1797147373721-00116-us-157-fault-injection-g --task task-3-test --evidence .sdw/state/00116-us-157-fault-injection-gate-prove-tests/run-1797147373721-00116-us-157-fault-injection-g/task-task-3-test.evidence.json
```
