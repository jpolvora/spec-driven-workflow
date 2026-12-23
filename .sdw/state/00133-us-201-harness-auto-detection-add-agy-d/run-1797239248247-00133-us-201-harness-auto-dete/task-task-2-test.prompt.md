# Implementation Task Prompt: 00133-task-2-test (00133-us-201-harness-auto-detection-add-agy-d)

## Task Context
- **Task ID:** 00133-task-2-test
- **Task Title:** 00133-us-201-harness-auto-detection-add-agy-d — Test Authoring (Workflows & Integration)
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00133-us-201-harness-auto-detection-add-agy-d.md
- **Specification Slug:** 00133-us-201-harness-auto-detection-add-agy-d
- **Run ID:** run-1797239248247-00133-us-201-harness-auto-dete
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00133-us-201-harness-auto-detection-add-agy-d/run-1797239248247-00133-us-201-harness-auto-dete/task-task-2-test.evidence.json`

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Description
Write failing tests strictly asserting assigned acceptance criteria without modifying production code.

## Assigned Acceptance Criteria
- AC3: When markers of more than one adapter match, the system shall resolve the winner by the documented precedence order and diagnostics shall name every matching adapter and marker.
- AC4: When no adapter markers match, the system shall resolve to `generic` and diagnostics shall list the inspected markers.

## Remaining Acceptance Criteria (do not regress)
Other tasks own these criteria. Do not claim them and do not break them:
- AC1
- AC2
- AC5
- AC6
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
- task-1-impl: Replaced ad-hoc detection in harness_adapters.cjs with one declarative ADAPTER_REGISTRY in precedence order (antigravity>dsh>claude-code>cursor-sdk>cursor>opencode>muse>generic) driving VALID_ADAPTERS (auto+canonical+aliases), alias resolution (agy, deepseek-harness, claude, cursor-sdk-engine, cursor-cli, grok, opencode2, meta-muse, unknown), prefix/fs detection (incl. dsh DSH_HOME/~/.dsh/profiles and muse MUSE_*/$XDG_CONFIG_HOME/muse/~/.config/muse, with CURSOR_SDK_* excluded from cursor), and new muse (muse exec --model/--reasoning-effort, cli) and cursor-sdk (instruction-mode, generic envelope shape) emitters; unregistered names keep the exact warning-to-generic fallback, and orchestrator_protocol.md section 11 documents the same table. Invariants considered: legacy canonical ids and command shapes preserved (agy -p, dsh headless, claude -p, agent -p --trust --force, opencode run, generic instruction), detection stays a pure function of passed env/homedir with unchanged homedir resolution, and deliberate changes are limited to prefix markers, dsh DSH_HOME/fs markers, muse/cursor-sdk additions, and cursor-over-opencode precedence. Sibling writers/consumers checked by grep: sdw_run.cjs formatDispatch call sites (dispatchNextTask and resume, envelope shape unchanged for legacy adapters), sdw_config.cjs allowedAdapters enum and both config.schema.json copies (AC6-owned, left untouched), and .github/workflows/agentic-code-review.yml (already names cursor-sdk via SDW_CODE_REVIEW_ENGINE, unchanged); differential corpus diff count is 10 diffs / 28 cases, all intended, 18 agreements. — files: skills/sdw-run/scripts/harness_adapters.cjs, skills/sdw-run/references/orchestrator_protocol.md

## Architectural Guidance
You are authoring tests for Task 2 of "00133-us-201-harness-auto-detection-add-agy-d". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC3: When markers of more than one adapter match, the system shall resolve the winner by the documented precedence order and diagnostics shall name every matching adapter and marker.
- AC4: When no adapter markers match, the system shall resolve to `generic` and diagnostics shall list the inspected markers.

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

## Evidence Schema (`.sdw/state/00133-us-201-harness-auto-detection-add-agy-d/run-1797239248247-00133-us-201-harness-auto-dete/task-task-2-test.evidence.json`)
Write this file when the work is done. Fill every field honestly; no field is pre-filled:
```json
{
  "taskId": "task-2-test",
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
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1797239248247-00133-us-201-harness-auto-dete --task task-2-test --evidence .sdw/state/00133-us-201-harness-auto-detection-add-agy-d/run-1797239248247-00133-us-201-harness-auto-dete/task-task-2-test.evidence.json
```
