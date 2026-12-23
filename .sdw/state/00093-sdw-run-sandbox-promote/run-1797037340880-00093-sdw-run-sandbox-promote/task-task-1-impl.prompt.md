# Implementation Task Prompt: task-1-impl (00093-sdw-run-sandbox-promote)

## Task Context
- **Task ID:** task-1-impl
- **Task Title:** 00093-sdw-run-sandbox-promote — Core Logic & Foundation
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00093-sdw-run-sandbox-promote.md
- **Specification Slug:** 00093-sdw-run-sandbox-promote
- **Run ID:** run-1797037340880-00093-sdw-run-sandbox-promote
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00093-sdw-run-sandbox-promote/run-1797037340880-00093-sdw-run-sandbox-promote/task-task-1-impl.evidence.json`

## Description
Implement core modules, state management, and baseline logic to satisfy test suite without modifying test files.

## Assigned Acceptance Criteria
- AC1: The system shall provide a `sandbox promote --run-id <runId>` subcommand in the `sdw-run` CLI.
- AC2: When `sandbox promote` is invoked with `--dry-run`, the system shall print the promotion plan (exclusive fence root, feature branch to create or check out, fast-forward or merge mode, commits and changed files in `baseCommit..HEAD`, verification gates and judge and review evaluations that would run) and shall mutate nothing in the real workspace or the clone.
- AC3: If `sandbox promote` names an unknown run id, a missing clone, or a cleaned sandbox, then the system shall exit non-zero with a message naming the run id.
- AC4: If the sandbox run state is not `completed`, any Step 4 task is not accepted, or any Step 4 verification gate is not passed, then the system shall refuse promotion with a non-zero exit code naming the incomplete step, task, or gate.
- AC5: If the Step 5 conformance score is missing or below the run threshold, then the system shall refuse promotion with a non-zero exit code naming the score and threshold.
- AC6: If the Step 7 review is not completed or recorded more than zero blocking findings, then the system shall refuse promotion with a non-zero exit code naming the review state.
- AC7: If the commit range `baseCommit..HEAD` in the sandbox clone is empty, then the system shall refuse promotion with a non-zero exit code stating that there is nothing to promote.
- AC8: If the real workspace is dirty (tracked or untracked changes) or `HEAD` is detached, then the system shall refuse promotion with a non-zero exit code naming the dirty files or the detached state and shall mutate nothing.
- AC9: If `baseCommit` is not an ancestor of the feature branch tip (existing branch) or of the creation source tip (branch absent), then the system shall refuse promotion with a non-zero exit code naming the manual fetch rescue command from the sandbox report.
- AC10: If the sandbox commit range contains a path under `.sdw/state/`, `.sdw/sandbox/`, a `.sandbox-marker.json` file, or a `node_modules` entry, then the system shall refuse promotion with a non-zero exit code naming the excluded path.

## Remaining Acceptance Criteria (do not regress)
Other tasks own these criteria. Do not claim them and do not break them:
- AC11
- AC12
- AC13
- AC14
- AC15
- AC16
- AC17
- AC18
- AC19

## Target Files
- `skills/sdw-run/scripts/sandbox.cjs`
- `skills/sdw-run/scripts/sdw_run.cjs`
- `skills/sdw-run/SKILL.md`
- `skills/sdw-run/references/orchestrator_protocol.md`
- `.sdw/directory-structure.md`
- `skills/sdw-spec/scripts/sdw_spec.cjs`
- `.sdw/specs/00093-sdw-run-sandbox-promote.md`
- `.sdw/specs/index.specs.md`
- `.sdw/specs/00029-sdw-orch-sandboxed-execution.md`
- `skills/sdw-config/scripts/sdw_config.cjs`
- `skills/sdw-run/scripts/score_evaluator.cjs`
- `skills/sdw-run/scripts/review_evaluator.cjs`
- `.sdw/state/x.json`

## Scope Fence
- **Permitted:** only production code files (the target files above, plus new production files required by the assigned criteria). All test files are explicitly excluded.
- **Forbidden:** modifying test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*). Test file modifications are strictly prohibited.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00093-sdw-run-sandbox-promote.md`); report a needed spec change instead.

## Dependency Context
Previously accepted tasks this task builds on:
- task-1-test: Added 17 black-box CLI tests in tests/sdw_sandbox.test.cjs strictly asserting 00093 AC1-AC10 for sandbox promote (existence/help, dry-run plan with no mutation, unknown/cleaned run id, Step 4 state/task/gate, Step 5 score, Step 7 review, empty range, dirty/detached real tree, non-ancestor base for existing and absent feature branch, excluded paths), with shallow-clone git fixtures mirroring the existing sandbox suite. No production code changed; the new tests are intentionally red until the promote implementation lands. — files: tests/sdw_sandbox.test.cjs

## Architectural Guidance
You are implementing Task 1 (Core Logic) for "00093-sdw-run-sandbox-promote". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC1: The system shall provide a `sandbox promote --run-id <runId>` subcommand in the `sdw-run` CLI.
- AC2: When `sandbox promote` is invoked with `--dry-run`, the system shall print the promotion plan (exclusive fence root, feature branch to create or check out, fast-forward or merge mode, commits and changed files in `baseCommit..HEAD`, verification gates and judge and review evaluations that would run) and shall mutate nothing in the real workspace or the clone.
- AC3: If `sandbox promote` names an unknown run id, a missing clone, or a cleaned sandbox, then the system shall exit non-zero with a message naming the run id.
- AC4: If the sandbox run state is not `completed`, any Step 4 task is not accepted, or any Step 4 verification gate is not passed, then the system shall refuse promotion with a non-zero exit code naming the incomplete step, task, or gate.
- AC5: If the Step 5 conformance score is missing or below the run threshold, then the system shall refuse promotion with a non-zero exit code naming the score and threshold.
- AC6: If the Step 7 review is not completed or recorded more than zero blocking findings, then the system shall refuse promotion with a non-zero exit code naming the review state.
- AC7: If the commit range `baseCommit..HEAD` in the sandbox clone is empty, then the system shall refuse promotion with a non-zero exit code stating that there is nothing to promote.
- AC8: If the real workspace is dirty (tracked or untracked changes) or `HEAD` is detached, then the system shall refuse promotion with a non-zero exit code naming the dirty files or the detached state and shall mutate nothing.
- AC9: If `baseCommit` is not an ancestor of the feature branch tip (existing branch) or of the creation source tip (branch absent), then the system shall refuse promotion with a non-zero exit code naming the manual fetch rescue command from the sandbox report.
- AC10: If the sandbox commit range contains a path under `.sdw/state/`, `.sdw/sandbox/`, a `.sandbox-marker.json` file, or a `node_modules` entry, then the system shall refuse promotion with a non-zero exit code naming the excluded path.

Architectural Approach:
Reuse the git object model instead of inventing a copy mechanism. The sandbox branch already contains the accepted task commits, checkpoint tags referenced by SHA, and the Step 6 delivery commit, all descending from `baseCommit`, which the real repository already has. Fetching and merging that branch therefore preserves provenance, keeps one history, and needs no new file-sync code that could leak the sandbox marker, linked `node_modules`, or clone `.sdw/state` into the real tree. The sandbox Step 5 and Step 7 verdicts gate entry (unapproved work never lands), but the landed verdict comes from re-evaluating the merged feature branch in the real workspace: the feature branch may pre-exist with its own commits, may have been created from a lane tip ahead of `baseCommit`, and always sits in the real environment whose gates can differ from the clone's. Only a machine-clean merge is evaluated this way; the moment a human edits the result to resolve a conflict, the landed diff is no longer the evaluated diff, so promotion must stop instead of blessing it. Fail-closed preflight (dirty tree, detached `HEAD`, rewritten history, excluded paths in the range, unknown run id) follows the zero-work-loss rule: promote never discards, cleans, resets, or checks out over operator work in the real workspace. The same zero-work-loss rule applies during the sandbox run itself: the clone root passed as `--root` and working directory is an exclusive fence, every sandbox-mode prompt is wrapped to say so before any task content, and evidence that records a change outside the fence is rejected instead of committed, so a fence escape can never become part of the promotable history.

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

## Evidence Schema (`.sdw/state/00093-sdw-run-sandbox-promote/run-1797037340880-00093-sdw-run-sandbox-promote/task-task-1-impl.evidence.json`)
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
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1797037340880-00093-sdw-run-sandbox-promote --task task-1-impl --evidence .sdw/state/00093-sdw-run-sandbox-promote/run-1797037340880-00093-sdw-run-sandbox-promote/task-task-1-impl.evidence.json
```
