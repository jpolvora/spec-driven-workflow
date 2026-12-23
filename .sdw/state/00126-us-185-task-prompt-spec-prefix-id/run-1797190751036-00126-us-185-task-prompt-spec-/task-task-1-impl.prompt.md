# Implementation Task Prompt: task-1-impl (00126-us-185-task-prompt-spec-prefix-id)

## Task Context
- **Task ID:** task-1-impl
- **Task Title:** 00126-us-185-task-prompt-spec-prefix-id — Core Logic & Foundation
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00126-us-185-task-prompt-spec-prefix-id.md
- **Specification Slug:** 00126-us-185-task-prompt-spec-prefix-id
- **Run ID:** run-1797190751036-00126-us-185-task-prompt-spec-
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00126-us-185-task-prompt-spec-prefix-id/run-1797190751036-00126-us-185-task-prompt-spec-/task-task-1-impl.evidence.json`

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Description
Execute implementation to satisfy the test suite for assigned acceptance criteria without modifying test files.

## Assigned Acceptance Criteria
- AC1: When a task prompt is rendered for a task under a spec slug with a leading numeric segment, the system shall render the heading as `# Implementation Task Prompt: <specNumber>-<taskId> (<specSlug>)`, for example `00124-task-1-impl` for task `task-1-impl` under spec `00124-us-179-llmconfig-xhigh-max-default-effort`.
- AC2: When a test-author or implementation task prompt is rendered under a numerically-prefixed spec slug, the system shall render the Task Context line as `- **Task ID:** <specNumber>-<taskId>`, for example `00124-task-1-test`.
- AC3: If the spec slug has no leading numeric segment, then the system shall render the bare canonical task id in the heading and the Task ID field, with no malformed prefix and no error.

## Remaining Acceptance Criteria (do not regress)
Other tasks own these criteria. Do not claim them and do not break them:
- AC4
- AC5
- AC6

## Target Files
- `skills/sdw-run/scripts/implementation_runner.cjs`
- `skills/sdw-run/scripts/artifact_writer.cjs`

## Scope Fence
- **Permitted:** only production code files (the target files above, plus new production files required by the assigned criteria). All test files are explicitly excluded.
- **Forbidden:** modifying test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*). Test file modifications are strictly prohibited.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00126-us-185-task-prompt-spec-prefix-id.md`); report a needed spec change instead.

## Dependency Context
Previously accepted tasks this task builds on:
- task-1-test: Added three tests to tests/sdw_step_artifacts.test.cjs asserting AC1 (spec-number-prefixed heading), AC2 (prefixed Task ID line), and AC3 (bare canonical id fallback for a slug without a leading numeric segment, exact values pinned). AC1 and AC2 fail against current production code as required for TDD red; AC3 passes. memo searched at session start: present, no matching prior records. — files: tests/sdw_step_artifacts.test.cjs

## Architectural Guidance
You are implementing Task 1 for "00126-us-185-task-prompt-spec-prefix-id". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC1: When a task prompt is rendered for a task under a spec slug with a leading numeric segment, the system shall render the heading as `# Implementation Task Prompt: <specNumber>-<taskId> (<specSlug>)`, for example `00124-task-1-impl` for task `task-1-impl` under spec `00124-us-179-llmconfig-xhigh-max-default-effort`.
- AC2: When a test-author or implementation task prompt is rendered under a numerically-prefixed spec slug, the system shall render the Task Context line as `- **Task ID:** <specNumber>-<taskId>`, for example `00124-task-1-test`.
- AC3: If the spec slug has no leading numeric segment, then the system shall render the bare canonical task id in the heading and the Task ID field, with no malformed prefix and no error.

Architectural Approach:
A dispatched task prompt must identify its spec task at a glance from the heading alone, without renaming the canonical task identity that run state, CLI commands, evidence, and filenames key on.

Test Plan:
Slug without a leading numeric segment renders the bare task id in heading and Task ID field (no `undefined-`, no leading `-`, no crash).

## Implementation Instructions
Satisfy the existing test suite. Modifying test files is strictly prohibited.

## Invariant Sweep (sdw-rules)
Before coding, run a mandatory invariant sweep: grep the repository (including other skills) for producers and consumers of every touched field/symbol, sibling writers of shared state files, and ordering metadata that selection logic depends on. Cover legacy-data handling when persisted formats change.
When the change alters general inference, mapping, parsing, or classification logic, run a differential/corpus check over in-repo fixtures/specs and report the diff count.
Your evidence `summary` must list invariants considered and sibling writers checked (and the differential diff count when applicable).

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

## Evidence Schema (`.sdw/state/00126-us-185-task-prompt-spec-prefix-id/run-1797190751036-00126-us-185-task-prompt-spec-/task-task-1-impl.evidence.json`)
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
- `summary`: one or two sentences describing what changed; the summary must also list invariants considered and sibling writers checked (and the differential diff count when applicable).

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
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1797190751036-00126-us-185-task-prompt-spec- --task task-1-impl --evidence .sdw/state/00126-us-185-task-prompt-spec-prefix-id/run-1797190751036-00126-us-185-task-prompt-spec-/task-task-1-impl.evidence.json
```
