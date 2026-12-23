# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00213-sdw-run-task-finish-error-surface
- **Run ID:** run-1798028727629-00213-sdw-run-task-finish-erro
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-23T12:25:36.534Z

## Decision Gaps & Resolutions

| Dimension | Question | Resolution | Source |
|---|---|---|---|
| state_persistence | Where should session state be persisted across runs? | (Recommended) Persist to .sdw/state/{runId}.state.json | Recommended default |

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 3
- **Gaps Resolved:** 1

## Technical Blueprint

- **Architectural Approach:** `sdw-run task finish` reports `Failed to checkpoint task "...": git commit -m task(...): ... failed (exit 128)` without the git error text when the checkpoint commit fails. The common cause is a missing git author/committer identity (`Author identity unknown`, `empty ident name`), because `stageAndCommitOnly()` invokes `git()` with `stdio: 'ignore'`, discarding stderr before the `git()` helper can include it in its error. `implementation_runner.integrateTaskWorktree()` likewise runs `git commit` and `git cherry-pick` with `stdio: 'ignore'` and throws generic messages that hide the underlying stderr.
- **Test Plan:** If a missing git identity still produces only `failed (exit 128)` with no git error text, then AC1 verification fails.
- **Target Files:**
  - `skills/sdw-run/scripts/sdw_run.cjs`
  - `skills/sdw-run/scripts/implementation_runner.cjs`
  - `tests/sdw_run_task_finish_error_surface.test.cjs`
  - `tests/sdw_run_implementation.test.cjs`
  - `tests/sdw_00161_parallel_dag_worktree_cleanup.test.cjs`
  - `skills/sdw-spec/scripts/validate_spec.cjs`

## Refined Spec Snapshot

```markdown
---
id: null
slug: 00213-sdw-run-task-finish-error-surface
title: "fix(sdw-run): surface git commit stderr in task finish checkpoint failures"
source: local
type: bugfix
status: draft
specDate: 2026-12-23
---

# fix(sdw-run): surface git commit stderr in task finish checkpoint failures

## Description

`sdw-run task finish` reports `Failed to checkpoint task "...": git commit -m task(...): ... failed (exit 128)` without the git error text when the checkpoint commit fails. The common cause is a missing git author/committer identity (`Author identity unknown`, `empty ident name`), because `stageAndCommitOnly()` invokes `git()` with `stdio: 'ignore'`, discarding stderr before the `git()` helper can include it in its error. `implementation_runner.integrateTaskWorktree()` likewise runs `git commit` and `git cherry-pick` with `stdio: 'ignore'` and throws generic messages that hide the underlying stderr.

## Goal

Include captured git stderr in every task checkpoint or worktree commit/cherry-pick failure surfaced by `sdw-run`, so an exit-128 failure names the real cause (for example a missing git identity) instead of hiding it. Keep git identity configuration operator-owned.

## Why

The current diagnostic forces debugging of evidence, task state, and stage when the actual failure is a one-line git configuration issue. Operators need the actionable message on the first attempt so they can set a repo-local identity and retry.

## User-visible change

On a failed checkpoint commit, `task finish` exits non-zero and prints the captured git stderr (for example `Author identity unknown...`) along with the task failure context. Worktree commit/cherry-pick failures include their captured stderr too. Successful commits and checkpoint behavior are unchanged.

## Scope

`skills/sdw-run/scripts/sdw_run.cjs` (`git()`, `stageAndCommitOnly()`, `checkpointTask()` error propagation), `skills/sdw-run/scripts/implementation_runner.cjs` (`integrateTaskWorktree()` commit/cherry-pick capture), and a focused regression test.

## Out of scope

Auto-creating git identities, changing checkpoint commit messages, changing tag behavior, or altering successful task acceptance semantics.

## Human-owned decisions

No git author identity is manufactured by the code; surfacing stderr is the fix, and setting `user.name`/`user.email` stays with the operator.

## Implementation Plan

### Design Intent

Capture git stderr on mutation calls that can fail with actionable diagnostics, carry it into the thrown error, and preserve all existing ordering: the task stays dispatched with no accepted record or checkpoint tag when the commit fails.

### Prior Work Sweep

- `skills/sdw-run/scripts/sdw_run.cjs` `git()` throws `stderr || \`git ${args.join(' ')} failed (exit ${status})\`` only when stderr was captured; `stageAndCommitOnly()` passes `{ stdio: 'ignore' }` to `git(targetRoot, ['commit', '-m', message], ...)`, so `result.stderr` is unavailable and the exit-128 message omits `Author identity unknown`.
- `checkpointTask()` calls `stageAndCommitOnly()` and bubbles the generic error; `cmdTaskFinish` prints `Error: Failed to checkpoint task "${taskId}": ${cpErr.message}` and returns `1` without saving completion.
- `skills/sdw-run/scripts/implementation_runner.cjs` `integrateTaskWorktree()` calls `spawnSync('git', ['commit', ...], { stdio: 'ignore' })` and throws `Failed to commit changes for task ...` without stderr; cherry-pick uses `stdio: 'ignore'` too.
- Vault trap `task-finish-git-identity-required` records the exact exit-128 incident and asks for an actionable identity error.

### Ordered Steps

1. **Capture commit/add stderr in `stageAndCommitOnly`.** Run the `git commit` (and `git add` where failure is thrown) with piped stderr (`stdio: ['ignore', 'pipe', 'pipe']` or `encoding: 'utf8'` without ignoring stderr), and include the trimmed stderr in the thrown error message. Do not change the commit message, staging selection, or success return shape.
   Done when: a temp git repository with an unset author identity makes `stageAndCommitOnly`/`checkpointTask` throw a message containing `Author identity unknown` (or the exact `user.name`/`user.email` stderr), while a normal commit still succeeds with the same `{ committed, commitSha, files }` result.

2. **Capture worktree integration stderr.** In `integrateTaskWorktree()`, capture `git commit` stderr and include it in the thrown `Failed to commit changes...` error. For the cherry-pick failure, preserve the existing conflict message, `isConflict` flag, commit SHA, and preserved worktree; append captured stderr when present. Do not alter cleanup behavior.
   Done when: a fixture with an unset identity in worktree mode surfaces the identity text from `integrateTaskWorktree`; an induced cherry-pick conflict still carries `isConflict: true` and the existing recovery contract.

3. **Pin the end-to-end task-finish failure behavior.** Add `tests/sdw_run_task_finish_error_surface.test.cjs` that creates a temp repo/run state and dispatched task whose evidence passes validation, ensures the commit fails (unset local/global git identity via env/isolated config), invokes `task finish` or `checkpointTask`, and asserts: non-zero exit/error contains stderr; task remains dispatched/unaccepted; no checkpoint tag or completion commit exists. Also assert a retry after configuring a local identity succeeds with the same staged changes.
   Done when: the test fails on pre-change code because the stderr text is absent and passes after the change; existing task-finish/worktree tests remain green.

### Exact files and symbols

`skills/sdw-run/scripts/sdw_run.cjs` (`git`, `stageAndCommitOnly`, `checkpointTask` error propagation), `skills/sdw-run/scripts/implementation_runner.cjs` (`integrateTaskWorktree`), `tests/sdw_run_task_finish_error_surface.test.cjs` (new regression test).

### Acceptance Criteria

- AC1: When a checkpoint commit fails, the system shall surface the captured git stderr text with the non-zero task-finish error instead of only the exit code.
- AC2: When a worktree integration commit or cherry-pick fails, the system shall include captured git stderr in the thrown error while preserving conflict metadata.
- AC3: When a git commit succeeds, the system shall preserve the existing checkpoint commit message, tag behavior, and task acceptance result.
- AC4: If checkpoint commit failure leaves the task unaccepted, then the system shall not mark the task completed or create a checkpoint tag for that attempt.
- AC5: When the operator fixes the reported git identity and retries the same unchanged task evidence, the system shall accept the task without duplicate commit or tag artifacts.

### Invariants & Edge Cases

- Producers: `git()` and `stageAndCommitOnly()` in `sdw_run.cjs`; `integrateTaskWorktree()` in `implementation_runner.cjs`; git's own stderr emits identity/config failures.
- Consumers: `task finish` CLI output, operators diagnosing git failure, worktree integration callers, and run-state checkpoint records.
- Ordering keys: capture stderr before throwing; security gate and worktree integration ordering stay unchanged; tag creation occurs only after a successful commit/integration.
- Legacy data: existing checkpoint tags, commit messages, evidence fields, and run-state schema are unchanged; no git config is written by the code.
- Multi-attempt and failure-after-success sequences: before-commit failures are recoverable and leave the task dispatched; after fixing identity a retry on the same evidence accepts once; a failed tag remains a recorded warning per existing behavior; no partial commit is left after a failed first commit.

### Negative scenarios

- If a missing git identity still produces only `failed (exit 128)` with no git error text, then AC1 verification fails.
- If a failed checkpoint commit sets the task completed or creates a tag, then AC4 verification fails.
- If worktree cherry-pick conflict handling loses `isConflict` or the preserved worktree, then AC2 verification fails.
- If a normal successful task finish changes its commit message, tag, or evidence output, then AC3 verification fails.
- If a retry after fixing identity requires rewriting evidence or creates a duplicate checkpoint, then AC5 verification fails.

### Validation commands

- `node --test tests/sdw_run_task_finish_error_surface.test.cjs`
- `node --test tests/sdw_run_implementation.test.cjs tests/sdw_00161_parallel_dag_worktree_cleanup.test.cjs`
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00213-sdw-run-task-finish-error-surface.md`
- `npm test`

## Memory Reconciliation

- Consulted: `sdw-memory query "task finish git identity commit error stderr"` returned the `surgical-diff-hygiene` trap, the `sdw-run` constitution area, and history hints; `memo get --id task-finish-git-identity-required` confirmed the exit-128 identity incident. Code inspection confirmed `stageAndCommitOnly` and `integrateTaskWorktree` pass `stdio: 'ignore'` to commit calls.
- Fixed by this spec: trap `task-finish-git-identity-required` (issue #340 trap 25).
- Not fixed: no other consulted trap is changed; sandbox clone identity copying from commit 9f28b96d remains unchanged.

<!-- Decision Gate: [state_persistence] -> (Recommended) Persist to .sdw/state/{runId}.state.json -->
```

## Already-Satisfied Advisory

Non-blocking signals that this pending specification may already be satisfied by earlier work:

- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Current state sdw-run executes exactly one specification through an eight-step, state-backed pipeline, from ingestion and refinement through implementation, scoring, delivery, review, and pull-request shipping. Step 1 resolves the project root, creates isolated run state under .sdw/state/{runId}.state.json , activates
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Prefix Feature --- --- 00001 SDW Implement Orchestrator Skill 00004 Rename sdw-implement to sdw-orch (sdw-orchestrator) 00005 SDW Orchestrator Multi-Spec Batch Execution 00010 SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees 00013 SDW Orchestrator Refinement Step & Pre-
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-general.md] area:general: Current state general collects cross-cutting execution controls that no single sdw- skill token owns: branching, specification metadata, test discipline, quality evaluation, harness dispatch, and model configuration. Branching is configuration-driven: presets and lanes model trunk-based, Git Flow, and environment-lane
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-general.md] area:general: Prefix Feature --- --- 00027 LLM-Judge Conformance Scoring 00040 SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync 00041 Versioned spec files for creation, editing, and drift repair 00042 Reduce repeated full test suite runs during task implementation 00063 Orchestrator checkpoint commits
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-ship-pr.md] area:sdw-ship-pr: Current state sdw-ship-pr owns the delivery tail: pre-PR verification gates, branch publishing, pull-request creation or reuse, check polling, review-thread convergence, and merge handoff. It runs standalone or as the sdw-run Step 8 delegate, carrying the active run id and specification slug into its gates and evidence
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-ship-pr.md] area:sdw-ship-pr: Prefix Feature --- --- 00024 SDW Ship PR Skill — Standalone Delivery, SCM Submission, and Review Convergence 00050 sdw-ship-pr native pre-PR enforcement: gate shipping on run-state evidence and discovered consumer prepare obligations 00059 SDW Review Thread Fidelity — Full Thread Content in list-threads and the Fixer I
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-scm.md] area:scm: Current state scm is the explicit source-control surface: one configured provider drives GitHub or Azure DevOps operations, repository automation runs through GitHub Actions, and imported tracker items close through the delivering pull request. scmProvider in .sdw/config.json selects the active provider ( github or azu
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-scm.md] area:scm: Prefix Feature --- --- 00011 GitHub Actions Integration — CI, Agentic Code Review, and Skills Distribution 00012 SCM Provider Selection — Explicit GitHub/Azure DevOps Routing with Safe Disable 00051 issue linkage: imported SCM issues close automatically when the implementing pull request references the source item id 0
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: Current state sdw-spec owns the specification lifecycle: authoring, validation, registry synchronization, status transitions, import, archival, and drift repair. init bootstraps {specsDir}/index.specs.md ; list shows registered specifications with statuses and validation health; sync reconciles the registry against on-
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: Prefix Feature --- --- 00002 SDW Spec Management Skill 00038 SDW Spec Drift Repair 00077 Bugfix Specification Type and Router Intent Support 00082 sdw-spec: index.specs.md round-trip corrupts rows when a spec title contains a pipe (parse ignores escaped pipes) 00131 sdw-spec import: synthesized acceptance criteria are
