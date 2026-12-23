# Implementation Task Prompt: task-2-test (00117-us-160-config-option-autocleanupfeature)

## Task Context
- **Task ID:** task-2-test
- **Task Title:** 00117-us-160-config-option-autocleanupfeature — Test Authoring (Workflows & Integration)
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00117-us-160-config-option-autocleanupfeature.md
- **Specification Slug:** 00117-us-160-config-option-autocleanupfeature
- **Run ID:** run-1797181883146-00117-us-160-config-option-aut
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00117-us-160-config-option-autocleanupfeature/run-1797181883146-00117-us-160-config-option-aut/task-task-2-test.evidence.json`

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Description
Write failing tests strictly asserting assigned acceptance criteria without modifying production code.

## Assigned Acceptance Criteria
- AC4: The system shall never delete protected refs (`develop`, `main`, `master`, `staging`, configured work/integration branches, default branch, `release/*`, `hotfix/*`) under any configuration, proven by tests per protected name.
- AC5: The system shall not run cleanup when the PR is open, closed-unmerged, still `awaiting_merge`, or branch sync failed/blocked, and shall warn without failing delivery when cleanup after merge fails.
- AC6: The system shall delete nothing in dry-run and report intended deletions, and shall pass the full test suite (`npm test` on Node 22).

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
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00117-us-160-config-option-autocleanupfeature.md`); report a needed spec change instead.

## Dependency Context
Previously accepted tasks this task builds on:
- task-1-impl: Seeded autoCleanUpFeatureBranchesAfterMergedPR=false in .sdw/config.json, both byte-identical config.schema.json copies, sdw-config DEFAULT_CONFIG/DEFAULT_SCHEMA/validation and config_spec.md; rejected non-boolean values by name in sdw-config validation, ship-pr, and the GitHub/ADO merge providers; in sdw-ship-pr, when the option is true the merge carries the provider delete flag (never for protected refs: develop/main/master/staging, configured lanes, release/*, hotfix/* plus base) and, after observed MERGED plus successful branch sync (own git fetch origin when syncWorkBranchAfterMerge is disabled), the local head branch is deleted with git branch -D (switching off the head first if checked out) and branchCleanup {enabled, remoteDeleted, localDeleted, skippedReason} is recorded on the merge outcome without ever failing delivery; false/absent adds no flag, no deletion, and no branchCleanup field (AC2 byte-identical). Invariants considered: producers/consumers grepped repo-wide for autoCleanUpFeatureBranchesAfterMergedPR (none existed), deleteBranch/deleteSourceBranch (github/ado providers, sole product caller ship-pr), and mergePullRequest/syncWorkBranchAfterMerge/branchingSync; ordering keys are the observed-MERGED provider read and the sync fetch, which gate local deletion (remote deletion credited to the merge flag only after observedMerged); legacy configs without the key resolve to false via loadConfig defaults and direct-option configs. Sibling writers checked: sdw-batch batch_queue.cjs awaiting_merge reconciliation with its own syncWorkBranchAfterMerge (left untouched here; it reads state.merge, which now carries branchCleanup via the existing stateData.merge mirror, and batch-path cleanup gating belongs to the later AC5 task), sdw-run Step 8 state persistence (merge mirror unchanged), and the three schema surfaces (DEFAULT_SCHEMA, .sdw copy, references copy verified byte-identical). Differential/corpus check n/a because no inference, mapping, parsing, or classification logic changed; the full npm test suite is the corpus (0 failures). — files: .sdw/config.json, .sdw/config.schema.json, skills/sdw-config/references/config.schema.json, skills/sdw-config/references/config_spec.md, skills/sdw-config/scripts/sdw_config.cjs, skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs, skills/sdw-spec/scripts/providers/ado.cjs, skills/sdw-spec/scripts/providers/github.cjs

## Architectural Guidance
You are authoring tests for Task 2 of "00117-us-160-config-option-autocleanupfeature". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC4: The system shall never delete protected refs (`develop`, `main`, `master`, `staging`, configured work/integration branches, default branch, `release/*`, `hotfix/*`) under any configuration, proven by tests per protected name.
- AC5: The system shall not run cleanup when the PR is open, closed-unmerged, still `awaiting_merge`, or branch sync failed/blocked, and shall warn without failing delivery when cleanup after merge fails.
- AC6: The system shall delete nothing in dry-run and report intended deletions, and shall pass the full test suite (`npm test` on Node 22).

Architectural Approach:
Establish deterministic architectural standards, test criteria, and automated verification boundaries for Config option autoCleanUpFeatureBranchesAfterMergedPR: delete feature branches after merged PR + sync, never protected branches.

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

## Evidence Schema (`.sdw/state/00117-us-160-config-option-autocleanupfeature/run-1797181883146-00117-us-160-config-option-aut/task-task-2-test.evidence.json`)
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
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1797181883146-00117-us-160-config-option-aut --task task-2-test --evidence .sdw/state/00117-us-160-config-option-autocleanupfeature/run-1797181883146-00117-us-160-config-option-aut/task-task-2-test.evidence.json
```
