# Implementation Task Prompt: task-1-test (00124-us-179-llmconfig-xhigh-max-default-effort)

## Task Context
- **Task ID:** task-1-test
- **Task Title:** Author Tests for 00124-us-179-llmconfig-xhigh-max-default-effort
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00124-us-179-llmconfig-xhigh-max-default-effort.md
- **Specification Slug:** 00124-us-179-llmconfig-xhigh-max-default-effort
- **Run ID:** run-1797186987870-00124-us-179-llmconfig-xhigh-m
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00124-us-179-llmconfig-xhigh-max-default-effort/run-1797186987870-00124-us-179-llmconfig-xhigh-m/task-task-1-test.evidence.json`

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Description
Write failing tests strictly asserting assigned acceptance criteria without modifying production code.

## Assigned Acceptance Criteria
- AC1: The system shall accept `effort` values `low`, `medium`, `high`, `xhigh`, `max`, and `default` for every `llmConfig` role and for `harness.subagent.defaultEffort` in `sdw-config check`, and shall reject any other value.
- AC2: The system shall carry the configured effort verbatim into dispatch envelopes for judge, reviewer, fixer, implement, and test roles, with no clamping to `high` or silent translation, so `xhigh`/`max`/`default` reach the harness adapter unchanged.
- AC3: The system shall keep `skills/sdw-config/references/config.schema.json` byte-identical to `.sdw/config.schema.json`, and both shall enumerate the full effort set in sync with `sdw_config.cjs` validation and `config_spec.md`.
- AC4: The system shall leave legacy free-form effort keys (`scoring.judgeEffort`, `codeReview.effort`) behaving exactly as today.

## Target Files
- Test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*).

## Scope Fence
- **Permitted:** only test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*).
- **Forbidden:** modifying production code files. All non-test files are strictly prohibited.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00124-us-179-llmconfig-xhigh-max-default-effort.md`); report a needed spec change instead.

## Architectural Guidance
You are authoring tests for the feature "00124-us-179-llmconfig-xhigh-max-default-effort". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: The system shall accept `effort` values `low`, `medium`, `high`, `xhigh`, `max`, and `default` for every `llmConfig` role and for `harness.subagent.defaultEffort` in `sdw-config check`, and shall reject any other value.
- AC2: The system shall carry the configured effort verbatim into dispatch envelopes for judge, reviewer, fixer, implement, and test roles, with no clamping to `high` or silent translation, so `xhigh`/`max`/`default` reach the harness adapter unchanged.
- AC3: The system shall keep `skills/sdw-config/references/config.schema.json` byte-identical to `.sdw/config.schema.json`, and both shall enumerate the full effort set in sync with `sdw_config.cjs` validation and `config_spec.md`.
- AC4: The system shall leave legacy free-form effort keys (`scoring.judgeEffort`, `codeReview.effort`) behaving exactly as today.

Architectural Approach:
Let users select the full effort vocabulary their models actually expose, per role, without framework enums silently narrowing model capabilities.

Test Plan:
Input rejection test case: an unknown effort value (e.g. `ultra`) must fail `sdw-config check` with a descriptive error.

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

## Evidence Schema (`.sdw/state/00124-us-179-llmconfig-xhigh-max-default-effort/run-1797186987870-00124-us-179-llmconfig-xhigh-m/task-task-1-test.evidence.json`)
Write this file when the work is done. Fill every field honestly; no field is pre-filled:
```json
{
  "taskId": "task-1-test",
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
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1797186987870-00124-us-179-llmconfig-xhigh-m --task task-1-test --evidence .sdw/state/00124-us-179-llmconfig-xhigh-max-default-effort/run-1797186987870-00124-us-179-llmconfig-xhigh-m/task-task-1-test.evidence.json
```
