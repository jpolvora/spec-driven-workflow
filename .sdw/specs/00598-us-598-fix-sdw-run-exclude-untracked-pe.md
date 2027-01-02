---
id: "598"
slug: 00598-us-598-fix-sdw-run-exclude-untracked-pe
title: "fix(sdw-run): exclude untracked pending rows from index.specs.md in Step 6 delivery commit"
source: github
sourceIssue: 598
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/598
type: bugfix
status: implemented
specDate: 2027-01-02
---
# fix(sdw-run): exclude untracked pending rows from index.specs.md in Step 6 delivery commit

Goal: Ensure Step 6 delivery commits in `sdw-run` never commit `index.specs.md` rows whose `.sdw/specs/<slug>.md` file is not present in the commit or git tree, while leaving untracked draft/pending spec files and the local working-tree registry intact.
Why: During `batch-1798848272047`, Step 6 committed the working-tree `index.specs.md` containing pending rows for other untracked specifications (`00581`–`00584`), causing CI `sdw-doctor check` to fail on PR #585 and PR #587 with `Registry row "..." has no specification file`.
User-visible change: Feature-branch delivery commits contain a self-consistent `index.specs.md` matching the spec files actually tracked in that branch, with zero unowned spec files deleted or modified on disk.
Scope: `skills/sdw-run/scripts/sdw_run.cjs` Step 6 delivery staging logic (`collectDeliveryFiles` / `stageAndCommitOnly` around lines 4760–4850) and nested `await t.test(...)` regression subtests in `tests/sdw_run_spec_sync.test.cjs`.
Out of scope: Deleting or modifying untracked `.sdw/specs/*.md` files in the working tree, changing `sdw-doctor` orphan-row detection, or altering non-git workspaces.
Human-owned decisions: Keep untracked specs in the working tree untouched while ensuring the committed `index.specs.md` blob only references spec files present in the commit/HEAD tree (plus the active spec being delivered).

## Implementation Plan

### Prior Work Sweep

Inspected `skills/sdw-run/scripts/sdw_run.cjs`:
- Lines 4760–4815 call `specIndex.updateSpecStatus(specSlug, 'completed', { root: targetRoot })` to update the active spec row in `index.specs.md`.
- `collectDeliveryFiles()` (lines 1088–1140) unconditionally adds `.sdw/specs/index.specs.md` (and configured `specsDir/index.specs.md`).
- When Step 6 commits `deliveryFiles` via `stageAndCommitOnly()`, any pending rows that already sat in the working-tree `index.specs.md` for untracked `.sdw/specs/*.md` files (e.g., authored ahead of time or queued in a batch) are swept into the commit blob even though their `.md` files are not staged or tracked.

### Steps

1. Inspect `stageAndCommitOnly()` and `collectDeliveryFiles()` in `skills/sdw-run/scripts/sdw_run.cjs` to understand how Step 6 stages `index.specs.md` alongside the active spec file and implementation files.
   Done when: The exact staging path and git commands used for Step 6 commits are confirmed.
2. When staging `index.specs.md` in Step 6 inside a git repo, filter the committed `index.specs.md` content so rows pointing to spec files neither tracked in `HEAD` nor included in `deliveryFiles` (i.e. untracked unowned specs) are omitted from the staged blob (e.g. via a temporary sanitized copy written via `git hash-object -w` + `git update-index --cacheinfo` or equivalent index-only staging, keeping the working-tree `index.specs.md` and untracked `.md` files completely untouched).
   Done when: `git show HEAD:.sdw/specs/index.specs.md` after the Step 6 commit contains the active spec's `completed` row and all tracked specs' rows, and omits rows for untracked specs not in `deliveryFiles`, while the local working-tree `index.specs.md` and untracked `.md` files remain intact on disk.
3. Add nested `await t.test(...)` regression subtests inside the existing `sdw-run` Step 6/delivery test file under `tests/` verifying: (a) an untracked pending spec row in working-tree `index.specs.md` is omitted from the committed `index.specs.md` blob, (b) the untracked `.md` file and local working-tree `index.specs.md` remain intact on disk, and (c) the active delivered spec row is present and marked `completed` in the committed blob.
   Done when: All new nested subtests pass and top-level `tests/` stays at or below the 1,938 `test()` ceiling.

Exact files and symbols: `skills/sdw-run/scripts/sdw_run.cjs` (`collectDeliveryFiles`, Step 6 delivery commit block around lines 4760–4850, `stageAndCommitOnly`), `tests/sdw_run_spec_sync.test.cjs`.

## Acceptance Criteria

- AC1: When Step 6 commits a delivery in a git repository, the committed `index.specs.md` blob shall contain only registry rows whose specification file exists in `HEAD` or in the staged `deliveryFiles` set.
- AC2: While omitting untracked pending rows from the committed `index.specs.md` blob, the system shall keep untracked specification `.md` files in the working tree untouched on disk.
- AC3: When Step 6 commits the active specification's delivery, the committed `index.specs.md` blob shall retain the active specification's updated `completed` row.
- AC4: Where a workspace is not a git repository or has no `index.specs.md`, the system shall continue Step 6 without failing.

## Invariants & Edge Cases

- Producers: `sdw-spec new`, `sdw-spec import`, `sdw-spec sync`, and `sdw-run` Step 6 write `.sdw/specs/index.specs.md` rows (AC1, AC3).
- Consumers: CI `sdw-doctor`, `sdw-spec list`/`sync`, and `sdw-ship-pr` read `index.specs.md` from the committed branch tree and working tree (AC1, AC2, AC3).
- Ordering keys: Existing row order and table structure inside `index.specs.md` are preserved verbatim for every retained row (AC1, AC3).
- Legacy data: Registry rows with missing `.md` files that were already present in `HEAD` are handled cleanly (only rows referencing files not in `HEAD` and not in `deliveryFiles` are filtered out from the working-tree copy) (AC1).
- Multi-attempt and failure-after-success sequences: If a subsequent `sdw-run` later delivers one of the untracked specs, that run includes its `.md` file in `deliveryFiles`, so its row is then included in that run's committed `index.specs.md` blob (AC1, AC3).

## Notes

- Imported from github as item #598.
- Zero runtime npm dependencies; Node.js 22.20+ CommonJS (`.cjs`).
- Keep top-level `tests/` at or below 100 files and 1,938 `test()` calls by adding nested `await t.test(...)` subtests.

## Out of Scope

| Feature | Reason |
|---------|--------|
| Removing untracked `.sdw/specs/*.md` files | Violates zero-unowned-work-loss guarantee |
| Changing `sdw-doctor` registry checks | CI check is correct to flag dangling registry rows |

## Assumptions & Open Questions

| Assumption | Chosen default | Rationale | Confirmed |
|------------|----------------|-----------|-----------|
| Preserve working-tree `index.specs.md` | Filter only the staged git index blob | Local working tree keeps pending rows for concurrent/queued specs without losing work | y |

## Definition of Ready (DoR)

| Readiness Item | Requirement | Verification Method |
|----------------|-------------|---------------------|
| Specification schema | YAML frontmatter and EARS acceptance criteria valid | Run `validate_spec.cjs --mode=authoring` |
| Regression coverage | Nested subtests in existing `sdw-run` test file | Run `node --test` on the touched test file |

## Validation & Observation Notes

### Telemetry & Observable Signals

- Step 6 commit diff shows only rows whose `.sdw/specs/<slug>.md` file exists in the commit tree.
- Working-tree `ls .sdw/specs/` still lists every untracked draft spec untouched.

### Negative & Failing Test Scenarios

- An untracked pending row in working-tree `index.specs.md` whose `.md` file is not staged or tracked is absent from `git show HEAD:.sdw/specs/index.specs.md` after Step 6 (AC1).
- The untracked `.md` file remains on disk after Step 6 completes (AC2).
- The active delivered spec row is present and marked `completed` in `git show HEAD:.sdw/specs/index.specs.md` (AC3).

### Validation commands

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00598-us-598-fix-sdw-run-exclude-untracked-pe.md`
- `node --test tests/sdw_run_delivery*.test.cjs`
- `node skills/sdw-run/scripts/conformance_tests.cjs audit --check`

## Memory Reconciliation

- Consulted: `sdw-memory` query returned no blocking trap for `sdw_run.cjs` Step 6 `index.specs.md` staging.
- Fixed by this spec: n/a because no tracked trap entry covers committing untracked pending rows in `index.specs.md`.
- Not fixed: n/a because no related trap was left unaddressed in this scope.
