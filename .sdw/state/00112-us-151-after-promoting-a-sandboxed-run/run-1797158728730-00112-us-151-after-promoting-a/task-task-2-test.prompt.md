# Implementation Task Prompt: task-2-test (00112-us-151-after-promoting-a-sandboxed-run)

## Task Context
- **Task ID:** task-2-test
- **Task Title:** 00112-us-151-after-promoting-a-sandboxed-run — Test Authoring (Workflows & Integration)
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00112-us-151-after-promoting-a-sandboxed-run.md
- **Specification Slug:** 00112-us-151-after-promoting-a-sandboxed-run
- **Run ID:** run-1797158728730-00112-us-151-after-promoting-a
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00112-us-151-after-promoting-a-sandboxed-run/run-1797158728730-00112-us-151-after-promoting-a/task-task-2-test.evidence.json`

## Description
Write failing tests strictly asserting assigned acceptance criteria without modifying production code.

## Assigned Acceptance Criteria
- AC4: The system shall never offer removal after a refused, conflicted, or `pending-eval` promotion.
- AC5: The system shall pass the full test suite (`npm test` on Node 22), with tests covering prompt-confirm removal, prompt-decline retention, non-interactive skip, and no prompt on failed promote.

## Remaining Acceptance Criteria (do not regress)
Other tasks own these criteria. Do not claim them and do not break them:
- AC1
- AC2
- AC3

## Target Files
- Test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*).

## Scope Fence
- **Permitted:** only test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*).
- **Forbidden:** modifying production code files. All non-test files are strictly prohibited.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00112-us-151-after-promoting-a-sandboxed-run.md`); report a needed spec change instead.

## Dependency Context
Previously accepted tasks this task builds on:
- task-1-impl: On a ship-ready sandbox promote in sdw_run.cjs, prompt '[y/N] (default: no)' only when explicitly --interactive (or a TTY) and not --unattended, reading one stdin line byte-at-a-time; y/yes calls sandbox.cleanSandbox (equivalent to sandbox clean: clone deleted, metadata/report retained, status cleaned with promoteStatus ship-ready kept), any other/empty/invalid answer keeps the clone, and non-interactive runs never read stdin, keep the clone, and print the exact 'sandbox clean --run-id <runId>' follow-up. Invariants considered: ship-ready vs dry-run/pending-eval/refused paths (prompt only after a non-dry-run ship-ready result, never in the catch/refusal path), cleaned metadata retaining promoteStatus/promotedFeatureBranch, and sibling writers checked in sandbox.cjs (cleanSandbox, writeReport which sets promoted before cleanSandbox then sets cleaned, patchPromotionMetadata) plus CLI clean action and parseArgs interactive/unattended consumers (no pre-existing interactive consumer); no general inference/mapping change, so differential corpus is not applicable (0 applicable). — files: skills/sdw-run/scripts/sdw_run.cjs

## Architectural Guidance
You are authoring tests for Task 2 of "00112-us-151-after-promoting-a-sandboxed-run". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC4: The system shall never offer removal after a refused, conflicted, or `pending-eval` promotion.
- AC5: The system shall pass the full test suite (`npm test` on Node 22), with tests covering prompt-confirm removal, prompt-decline retention, non-interactive skip, and no prompt on failed promote.

Architectural Approach:
Establish deterministic architectural standards, test criteria, and automated verification boundaries for After promoting a sandboxed run, ask developer whether to remove the promoted sandbox files.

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

## Evidence Schema (`.sdw/state/00112-us-151-after-promoting-a-sandboxed-run/run-1797158728730-00112-us-151-after-promoting-a/task-task-2-test.evidence.json`)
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
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1797158728730-00112-us-151-after-promoting-a --task task-2-test --evidence .sdw/state/00112-us-151-after-promoting-a-sandboxed-run/run-1797158728730-00112-us-151-after-promoting-a/task-task-2-test.evidence.json
```
