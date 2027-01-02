---
id: "582"
slug: 00582-us-582-fix-sdw-ship-pr-skip-git-branch
title: "fix(sdw-ship-pr): skip git branch -D when local branch was already deleted by merge"
source: github
sourceIssue: 582
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/582
type: bugfix
status: implemented
specDate: 2027-01-02
---
# fix(sdw-ship-pr): skip git branch -D when local branch was already deleted by merge

Goal: Check whether `refs/heads/${head}` exists via `git show-ref --verify --quiet refs/heads/${head}` before running `git branch -D ${head}` during post-merge `[Branch Cleanup]` in `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs`.

Why: Running `git branch -D ${head}` unconditionally after merge logged a spurious `local branch deletion failed: error: branch '...' not found` error when the local feature branch had already been removed.

User-visible change: Post-merge branch cleanup treats an already-absent local feature branch as a clean no-op with no spurious error message, while still surfacing genuine deletion failures on existing branches.

Scope: Guard `git branch -D` in `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs` and add nested `await t.test(...)` regression tests inside `tests/sdw_ship_pr.test.cjs` (honoring the `00434` ceiling).

Out of scope: Changing remote branch deletion behavior, altering `syncWorkBranchAfterMerge`, or raising the corpus cap.

Human-owned decisions: Confirm the settled default in `## Assumptions & Open Questions` (`outcome.localDeleted = true` when the branch is already absent).

## Implementation Plan

### Prior Work Sweep

Reviewed `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs` around line 2306 (local branch cleanup after merge). Currently `executor(\`git branch -D ${head}\`)` runs unconditionally right after switching away from `head`, and any error is pushed to `reasons` as `local branch deletion failed: ...`.

Also checked `node skills/sdw-run/scripts/conformance_tests.cjs audit`: top-level `tests/` is at 87 files and 1,938 `test()` calls (at the 1,938 call ceiling). New change-scoped validation tests belong under `tests/conformance/00582-us-582-fix-sdw-ship-pr-skip-git-branch/`.

### Steps

1. In `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs` inside the local branch deletion `try` block (around line 2299–2310), check whether the local ref exists via `executor(\`git show-ref --verify --quiet refs/heads/${head}\`)` before executing `git branch -D ${head}`.
   Done when: if `git show-ref --verify --quiet refs/heads/${head}` throws (missing ref), `git branch -D` is skipped, `outcome.localDeleted` is set to `true`, and no `local branch deletion failed` entry is appended to `reasons`.
2. Preserve existing behavior when the local branch ref exists: execute `git branch -D ${head}`, set `outcome.localDeleted = true` on success, and append `local branch deletion failed: ${localErr.message}` to `reasons` on failure.
   Done when: real deletion errors on an existing local branch continue to be surfaced cleanly.
3. Add nested `await t.test(...)` regression tests inside an existing top-level test in `tests/sdw_ship_pr.test.cjs` (zero new top-level `test()` calls; honors the `00434` ceiling and keeps `tests/conformance/` empty) covering: already-absent local branch (no-op, `localDeleted: true`, no `skippedReason`), existing local branch deleted cleanly, and existing local branch where `git branch -D` fails (error still surfaced).
   Done when: `node --test tests/sdw_ship_pr.test.cjs` passes.

Exact files and symbols:
- `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs`: branch cleanup block around lines 2299–2312 (`executor('git show-ref --verify --quiet refs/heads/...')`, `executor('git branch -D ...')`, `outcome.localDeleted`, `reasons`)
- `tests/sdw_ship_pr.test.cjs`: nested durable regression subtests

## Acceptance Criteria

- AC1: When post-merge branch cleanup runs and `git show-ref --verify --quiet refs/heads/<head>` succeeds, the cleanup shall execute `git branch -D <head>` and set `outcome.localDeleted = true` when deletion succeeds.
- AC2: When post-merge branch cleanup runs and `git show-ref --verify --quiet refs/heads/<head>` indicates the local branch ref does not exist, the cleanup shall skip `git branch -D <head>`, set `outcome.localDeleted = true`, and record no `local branch deletion failed` message in `outcome.skippedReason`.
- AC3: If `git show-ref --verify --quiet refs/heads/<head>` succeeds and `git branch -D <head>` subsequently fails, then the cleanup shall keep `outcome.localDeleted` as `false` and append `local branch deletion failed: <message>` to `reasons`.
- AC4: While switching off the current branch when `current === head`, the cleanup shall still switch to `switchTarget` before checking and deleting the local branch ref.

## Invariants & Edge Cases

- INV1 (Producers, AC1, AC2): The local branch ref is created by `sdw-run` / git and may already be deleted by the merge flow or an earlier cleanup attempt before `sdw_ship_pr.cjs` reaches line 2306.
- INV2 (Consumers, AC2, AC3): Callers and logs inspect `outcome.localDeleted` and `outcome.skippedReason`; returning `localDeleted: true` with no error reason on an already-absent branch keeps cleanup idempotent.
- INV3 (Ordering keys, AC4): Switching off `head` (when `current === head`) must happen before `git branch -D`, unchanged from existing behavior.
- INV4 (Legacy data, AC1, AC2): Existing repos and mock executors in tests that handle `git show-ref` continue to work; only `git branch -D` is skipped when the local ref is missing.
- INV5 (Multi-attempt and failure-after-success, AC2, AC3): Re-running cleanup after the local branch has already been deleted produces the same clean `localDeleted: true` result without spurious errors; a genuine failure on an existing branch is still reported.

## Validation & Observation Notes

### Negative & Failing Test Scenarios

- NS1 (AC2): Local branch `feature/foo` was already deleted before cleanup -> `git show-ref` fails, `git branch -D` is NOT called, `outcome.localDeleted` is `true`, and `outcome.skippedReason` does not mention `local branch deletion failed`.
- NS2 (AC3): Local branch `feature/foo` exists (`git show-ref` succeeds) but `git branch -D` fails (e.g., checked out in another worktree) -> `outcome.localDeleted` remains `false` and `outcome.skippedReason` contains `local branch deletion failed`.

### Validation commands

- `node --test tests/conformance/00582-us-582-fix-sdw-ship-pr-skip-git-branch/branch_cleanup_idempotent.test.cjs`
- `node --test tests/sdw_ship_pr.test.cjs`
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00582-us-582-fix-sdw-ship-pr-skip-git-branch.md`

## Out of Scope

| Feature | Reason |
|---------|--------|
| Changing remote branch deletion behavior | Remote deletion already handles `options.mergeDeletedRemote` |
| Changing `syncWorkBranchAfterMerge` | Unrelated to local `git branch -D` error |
| Modifying top-level `tests/` count | Top-level suite is at the 1,938 `test()` ceiling; conformance test is used instead |

## Assumptions & Open Questions

| Assumption | Chosen default | Rationale | Confirmed |
|------------|----------------|-----------|-----------|
| `outcome.localDeleted` when branch is already absent | `true` | Postcondition "local branch no longer exists" is already satisfied | y |

## Definition of Ready (DoR)

| Readiness Item | Requirement | Verification Method |
|----------------|-------------|---------------------|
| Specification schema | YAML frontmatter and EARS acceptance criteria valid | `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00582-us-582-fix-sdw-ship-pr-skip-git-branch.md` |
| Target file exists | `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs` present around line 2306 | Verified during spec refinement |

## Memory Reconciliation

- Consulted: `sdw-memory` query returned `area-sdw-run.md` constitution and `single-use-abstractions` trap.
- Fixed by this spec: n/a because no consulted trap is directly resolved by this branch cleanup guard.
- Not fixed: `single-use-abstractions` remains respected by using a direct inline `git show-ref` check.
