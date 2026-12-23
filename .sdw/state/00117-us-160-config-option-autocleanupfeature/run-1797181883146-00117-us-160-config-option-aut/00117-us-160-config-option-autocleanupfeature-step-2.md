# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00117-us-160-config-option-autocleanupfeature
- **Run ID:** run-1797181883146-00117-us-160-config-option-aut
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-13T17:11:23.990Z

## Harness Reload

- **Previous Slug:** 00123-us-174-retro-retro-105-allow-no-change
- **Changed Files:**
  - `skills/sdw-run/SKILL.md`
  - `skills/sdw-run/references/orchestrator_protocol.md`
  - `skills/sdw-run/scripts/evidence_validator.cjs`
  - `skills/sdw-run/scripts/implementation_runner.cjs`
  - `skills/sdw-run/scripts/sdw_run.cjs`
- **At Head:** 0974c133c9c29ddd3f05b5a0d76175fad747bba4

## Decision Gaps & Resolutions

Clean check: all decision dimensions covered. No gaps required resolution.

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 4
- **Gaps Resolved:** 0

## Technical Blueprint

- **Architectural Approach:** Establish deterministic architectural standards, test criteria, and automated verification boundaries for Config option autoCleanUpFeatureBranchesAfterMergedPR: delete feature branches after merged PR + sync, never protected branches.
- **Test Plan:** Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
- **Target Files:**
  - `skills/sdw-spec/scripts/providers/github.cjs`
  - `.sdw/config.json`
  - `.sdw/config.schema.json`
  - `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs`
  - `skills/sdw-batch/scripts/batch_queue.cjs`

## Refined Spec Snapshot

```markdown
---
id: "160"
slug: 00117-us-160-config-option-autocleanupfeature
title: "Config option autoCleanUpFeatureBranchesAfterMergedPR: delete feature branches after merged PR + sync, never protected branches"
source: github
sourceIssue: 160
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/160
type: feature
status: ready-to-implement
specDate: 2026-12-13
---
# Specification — Config option autoCleanUpFeatureBranchesAfterMergedPR: delete feature branches after merged PR + sync, never protected branches

## Description

## Summary

Add a boolean config option `autoCleanUpFeatureBranchesAfterMergedPR` (default `false`). When `true`, SDW automatically deletes the feature branch after its PR was accepted, observed merged, and the post-merge branch sync succeeded. When `false` (today's behavior), the branch is kept. Protected branches are never deleted under any setting.

## Current state (verified 2026-12-13)

- No such feature exists today. The GitHub provider already accepts a `deleteBranch` option on `mergePullRequest` (`skills/sdw-spec/scripts/providers/github.cjs`, default `false`, appends `--delete-branch`), and the ADO provider mirrors it with `--delete-source-branch`, but no caller passes it and no config key enables it.
- Post-merge branch sync only fast-forwards the work branch (`develop`); repo policy in `AGENTS.md` section 8 is explicitly "Keep the branch; let the configured post-merge sync fast-forward `develop`."
- The only branch deletion in product code is worktree-mode task branches after cherry-pick. Consequence visible today: stale `feature/*` branches from long-merged specs accumulate locally and remotely.

## Expected behavior

1. **Config:** new boolean key `autoCleanUpFeatureBranchesAfterMergedPR`, default `false`, added coherently everywhere a key must live: `.sdw/config.json`, `.sdw/config.schema.json`, `sdw-config` seeded defaults/schema fragment/help text, `config_spec.md` default table, and the owning protocol docs. Existing consumer configs without the key behave exactly as today (keep branches).
2. **Trigger (all required, in order):** PR state observed `MERGED` through the provider (never assumed from a merge command's exit alone), post-merge branch sync completed (work branch fast-forwarded to the integration tip), and only then cleanup runs. Applies to the `sdw-ship-pr` autonomous merge path and to batch `awaiting_merge` reconciliation when it observes `MERGED` and syncs.
3. **Actions when enabled:** delete the remote head branch (provider `deleteBranch` at merge time where the merge itself is ours to issue, or an explicit remote branch delete after observed merge where merge happened elsewhere) and delete the local feature branch. Local deletion must first ensure the branch is not checked out (switch to the work branch if needed, which branch sync already does); squash-merged tips are not ancestors of the base, so local deletion after observed-merge may require `-D` guarded by the observed `MERGED` state, never by ancestry alone.
4. **Hard protection, no overrides:** never delete `develop`, `main`, `master`, `staging`, the configured work/integration/base branches, the repository default branch, or `release/*` / `hotfix/*` refs, regardless of config or PR data. A PR whose head somehow names a protected ref is reported and skipped, never deleted. Pin the exact protected set in the spec and tests.
5. **Reporting:** record `branchCleanup: { enabled, remoteDeleted, localDeleted, skippedReason }` in the ship/run merge outcome. Cleanup failure (permissions, branch checked out elsewhere) is a warning in the report, never a delivery failure: the PR is already merged and synced.
6. **Dry-run:** `--dry-run` performs no deletion and reports what would be deleted.

## Acceptance criteria (draft for the imported spec)

- Criterion 1: The system shall seed and schema-validate `autoCleanUpFeatureBranchesAfterMergedPR` defaulting to `false` in `sdw-config` defaults, `.sdw/config.json`, and `.sdw/config.schema.json`, with doctor/config sync checks passing.
- Criterion 2: With the option `false` or absent, post-merge behavior shall be byte-identical to today (no branch deletion attempted).
- Criterion 3: With the option `true`, after observed `MERGED` plus successful branch sync, the system shall delete the remote and local PR head feature branches and record the outcome.
- Criterion 4: The system shall never delete protected refs (`develop`, `main`, `master`, `staging`, configured work/integration branches, default branch, `release/*`, `hotfix/*`) under any configuration, proven by tests per protected name.
- Criterion 5: Cleanup shall not run when the PR is open, closed-unmerged, still `awaiting_merge`, or branch sync failed/blocked; cleanup failure after merge shall warn without failing delivery.
- Criterion 6: Dry-run shall delete nothing and report intended deletions; full suite (`npm test` on Node 22) passes.

## Out of scope

- Deleting branches for closed-unmerged PRs, abandoned specs, or arbitrary stale-branch sweeps (`git branch --merged` housekeeping jobs).
- Force-push or any `--force`/`--admin` operations; deletion uses only the provider's sanctioned branch-delete path.
- Changing GitHub repository settings (auto-delete head branches on merge) — that remains a repo-admin choice; this option is the in-workflow equivalent for teams that cannot change repo settings.

## Notes

- Import later as its own spec. Implementation surface: `skills/sdw-spec/scripts/providers/github.cjs` + `ado.cjs` (existing options, likely no change), `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs` (post-merge cleanup step), `skills/sdw-batch/scripts/batch_queue.cjs` (awaiting-merge reconciliation path), config surfaces above, `ship_protocol.md`/`batch_protocol.md` docs, fake-provider regression tests.
- Related: batch awaiting-merge contract (spec 00095), settle-gated merge (spec 00108/#146, delivered), branch sync after merge (`branching.syncWorkBranchAfterMerge`).


### Design Intent

Establish deterministic architectural standards, test criteria, and automated verification boundaries for Config option autoCleanUpFeatureBranchesAfterMergedPR: delete feature branches after merged PR + sync, never protected branches.

### Prior Work Sweep

Reviewed existing workspace implementations and tracker references prior to specification formulation.

## Acceptance Criteria

- AC1: The system shall seed and schema-validate `autoCleanUpFeatureBranchesAfterMergedPR` defaulting to `false` in `sdw-config` defaults, `.sdw/config.json`, and `.sdw/config.schema.json`, with doctor/config sync checks passing.
- AC2: The system shall keep post-merge behavior byte-identical to today with no branch deletion attempted when the option is `false` or absent.
- AC3: The system shall delete the remote and local PR head feature branches and record the outcome when the option is `true`, after observed `MERGED` plus successful branch sync.
- AC4: The system shall never delete protected refs (`develop`, `main`, `master`, `staging`, configured work/integration branches, default branch, `release/*`, `hotfix/*`) under any configuration, proven by tests per protected name.
- AC5: The system shall not run cleanup when the PR is open, closed-unmerged, still `awaiting_merge`, or branch sync failed/blocked, and shall warn without failing delivery when cleanup after merge fails.
- AC6: The system shall delete nothing in dry-run and report intended deletions, and shall pass the full test suite (`npm test` on Node 22).

## Invariants & Edge Cases

<!-- sdw-spec-import-scaffold: replace each prompt below with filled facts, or state n/a because <reason> -->
- Producers: name every known producer of each touched field, symbol, or state file (including other skills), or state `n/a because ...` when none applies.
- Consumers: name every known consumer of each touched field, symbol, or state file (including other skills), or state `n/a because ...` when none applies.
- Ordering keys: name the ordering keys selection logic depends on (timestamps, mtimes, sequence fields) and how ties or stale values are handled, or state `n/a because ...`.
- Legacy data: describe legacy on-disk data written before this change and how it is read or handled, or state `n/a because ...`.
- Multi-attempt and failure-after-success sequences: describe multi-attempt sequences, failure after success/completion, and read-only inputs, or state `n/a because ...`.

## Notes

- Imported from github as item #160.
- All helper scripts and tooling anchors must use Node.js CommonJS (.cjs) using standard library modules only.
- Adhere strictly to the 3-Tier skill authoring standard and EARS acceptance criteria conventions.

## Out of Scope

| Feature | Reason |
|---------|--------|
| Unrelated architecture refactoring | Scope is strictly bounded to the requirements of 00117-us-160-config-option-autocleanupfeature |

## Assumptions & Open Questions

| Assumption | Chosen default | Rationale | Confirmed |
|------------|----------------|-----------|-----------|
| Workspace directory standards | Follow canonical .sdw workspace guidelines | Consistent developer ergonomics across projects | y |

## Definition of Ready (DoR)

| Readiness Item | Requirement | Verification Method |
|----------------|-------------|---------------------|
| Specification schema | YAML frontmatter and EARS acceptance criteria valid | Run validate_spec.cjs in authoring mode |
| Directory layout | Target workspace directories exist and are writable | File system check |

## Validation & Observation Notes

### Telemetry & Observable Signals

- Deterministic command execution logs and structured console progress reports.
- Non-zero exit codes returned upon validation or verification failures.

### Negative & Failing Test Scenarios

- Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
```
