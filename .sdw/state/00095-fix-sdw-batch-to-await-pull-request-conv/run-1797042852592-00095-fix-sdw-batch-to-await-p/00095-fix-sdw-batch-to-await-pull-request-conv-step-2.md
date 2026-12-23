# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00095-fix-sdw-batch-to-await-pull-request-conv
- **Run ID:** run-1797042852592-00095-fix-sdw-batch-to-await-p
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-12T02:34:12.609Z

## Decision Gaps & Resolutions

| Dimension | Question | Resolution | Source |
|---|---|---|---|
| state_persistence | Where should session state be persisted across runs? | (Recommended) Persist to .sdw/state/{runId}.state.json | Recommended default |

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 3
- **Gaps Resolved:** 1

## Technical Blueprint

- **Architectural Approach:** One delivery contract everywhere: an item is not done because its run exited `0`, it is done when its pull request landed (or, with auto-merge disabled, when delivery is recorded for manual merging). The batch pauses on `awaiting_merge`, reconciles the observed pull-request state on resume exactly as it already reconciles completed runs and implemented specs, and only then syncs the work branch and delegates the next spec, so every feature branch starts from a base that already contains all previously queued work.
- **Test Plan:** Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
- **Target Files:**
  - `skills/sdw-batch/scripts/batch_queue.cjs`
  - `skills/sdw-batch/scripts/sdw_batch.cjs`
  - `skills/sdw-batch/SKILL.md`
  - `skills/sdw-batch/references/batch_protocol.md`
  - `skills/sdw-run/scripts/sdw_run.cjs`

## Refined Spec Snapshot

```markdown
---
id: null
slug: 00095-fix-sdw-batch-to-await-pull-request-conv
title: "fix: sdw-batch shall await pull-request convergence and merge before starting the next queued spec"
source: local
type: bugfix
status: draft
specDate: 2026-12-12
---
# Specification — fix: sdw-batch shall await pull-request convergence and merge before starting the next queued spec

## Description

## Summary

`sdw-batch` currently treats a delegated `sdw-run` exit code `0` as item completion and immediately delegates the next queued spec (`skills/sdw-batch/scripts/batch_queue.cjs:628-651`). Inside that run, Step 8 shipping invokes `sdw-ship-pr --push --poll-pr --merge` (autonomous delivery from `automation.autoShip` / `automation.autoMerge`), but the merge step is explicitly fire-and-forget: a refused or premature merge attempt is logged and ignored, delivery still reports `delivered`, and the run exits `0` (`skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs:1877-1916`).

That split is observable and harmful in batch `batch-1797033867809` (specs 00094 then 00093, 2026-12-12):

- PR #122 completed every check (`test`, `review`) with state `CLEAN` and zero review threads, yet stayed unmerged: the Step 8 merge attempt ran before the asynchronous checks finished, was refused, and was ignored. Its run state recorded `branchingSync: skipped, pull request not observed as MERGED`, but the batch still advanced.
- PR #123 was delegated from `develop` at `e2fecd5` without the 00094 work, because the batch advanced on delivery rather than on merge. The agentic CI review then posted a blocking thread after local Step 8 convergence had already passed, so the batch had moved on while the PR was still converging. Updating the branch after the fact produced content conflicts in `sdw_run.cjs`, the spec index, and both constitution files, all of which a merged-and-synced sequence would have avoided.

The result is inconsistent behavior between a single `sdw-run` (where a maintainer watches one PR to merge) and `sdw-batch` (where the next spec silently starts from a stale base while the previous PR is unmerged or still converging). This specification makes the batch loop await convergence and merge, and start each next spec from a base branch already synced with the previous merge, whenever autonomous merging is enabled. It does not change single-spec `sdw-run` delivery semantics or exit codes.

### Design Intent

One delivery contract everywhere: an item is not done because its run exited `0`, it is done when its pull request landed (or, with auto-merge disabled, when delivery is recorded for manual merging). The batch pauses on `awaiting_merge`, reconciles the observed pull-request state on resume exactly as it already reconciles completed runs and implemented specs, and only then syncs the work branch and delegates the next spec, so every feature branch starts from a base that already contains all previously queued work.

### Prior Work Sweep

- Spec 00040: post-merge work-branch synchronization runs only after a pull request is observed `MERGED` (`sdw_ship_pr.cjs:1919-1950`); the batch never waits for that observation.
- Spec 00071: sdw-run ships, converges, and merges autonomously on success; the merge outcome is advisory inside a single run by design.
- `sdw-batch` resume already reconciles two external facts without re-execution: registry `already_implemented` and completed run state (`batch_queue.cjs:588-624`). Pull-request merge state is the missing third reconciliation.

## Acceptance Criteria

- AC1: When `automation.autoMerge` is enabled and a delegated run completes with an open pull request, the system shall record the queue item as `awaiting_merge`, pause the batch manifest, and shall not delegate the next queued spec.
- AC2: When `sdw-batch resume` runs, the system shall reconcile each `awaiting_merge` item against the observed pull-request state, and an observed `MERGED` state shall clear the item without re-executing its run.
- AC3: When the batch delegates the next spec after a merge, the system shall create its feature branch from the synchronized work-branch tip containing every previously merged queue item.
- AC4: If the awaited pull request has failing required checks, unresolved blocking review threads, or a refused merge, then the system shall keep the item in `awaiting_merge` (or halt the queue under the failure policy) naming the pull request and the blocking reason, and shall not advance silently.
- AC5: While `automation.autoMerge` is disabled, the system shall advance on run completion as today, recording the open pull request number and state on the queue item.
- AC6: The system shall record the Step 8 merge attempt outcome (requested, attempted, ok, reason) and the observed merged state in run state, so batch reconciliation reads recorded facts instead of re-deriving them.
- AC7: The batch summary and `sdw-batch status` shall show `awaiting_merge` items with their pull request number and observed state.
- AC8: The sdw-batch test suites shall cover the `awaiting_merge` pause, resume-after-merge advancement with a synced base for the next branch, halt on failed checks or refused merge, and autoMerge-disabled advancement, and the full `npm test` suite shall pass.

## Notes

- All helper scripts and tooling anchors must use Node.js CommonJS (.cjs) using standard library modules only.
- Adhere strictly to the 3-Tier skill authoring standard and EARS acceptance criteria conventions.
- Files in scope: `skills/sdw-batch/scripts/batch_queue.cjs`, `skills/sdw-batch/scripts/sdw_batch.cjs`, `skills/sdw-batch/SKILL.md`, `skills/sdw-batch/references/batch_protocol.md`, `skills/sdw-run/scripts/sdw_run.cjs` (Step 8 merge-outcome recording only), existing `tests/sdw_batch*.test.cjs` suites, and `FEATURES.md` sync where it describes batch completion.
- Reconciliation is resume-driven: the batch does not busy-wait inside one invocation. An operator or CI event merges (or the SCM merge queue does), then `sdw-batch resume` observes `MERGED` and advances. A bounded in-process poll may be added only if it reuses the existing Step 8 polling machinery.
- Single-spec `sdw-run` exit codes and the fire-and-forget merge contract inside one run are unchanged; only the outcome becomes recorded and only the batch loop waits on it.
- Branch creation for the next item must use the synced work-branch tip; if synchronization cannot fast-forward the work branch, AC4 halt naming the divergent branch applies instead of creating the feature branch from a stale base.

## Out of Scope

| Feature | Reason |
|---------|--------|
| Making single-spec `sdw-run` fail when its merge attempt is refused | One run is interactive and reviewable; the waiting contract belongs to the batch loop |
| Auto-fixing findings posted by asynchronous SCM review after Step 8 | Convergence fixes belong to the ship/fixer loops; the batch only observes and waits or halts |
| GitHub merge-queue or branch-protection administration | Provider configuration stays with the maintainer; the batch reads observed state only |
| Stacked branches (next spec branched from the previous feature branch) | Merged-and-synced sequencing replaces stacking; the queue order already expresses the dependency |
| Parallel delegation of independent specs | The batch remains sequential by contract; waiting for merge is the sequential semantics made honest |

## Assumptions & Open Questions
| state_persistence | Persist to .sdw/state/{runId}.state.json | Grilling decision confirmed | y |


| Assumption | Chosen default | Rationale | Confirmed |
|------------|----------------|-----------|-----------|
| Auto-merge intent | `automation.autoMerge: true` means queued specs land sequentially on the work branch | Matches autonomous Step 8 delivery and the maintainer direction for this fix | y |
| Waiting mechanism | Resume-driven reconciliation with an `awaiting_merge` manifest state, mirroring existing pause codes | No busy-wait; a merge by CI, the merge queue, or the operator is observed on the next resume | y |
| Next-branch base | Synced work branch containing all previous merges | Prevents the stale-base conflicts observed between PR #122 and PR #123 | y |
| Auto-merge disabled | Advance on delivered, record the open PR | Manual merging is then the operator's explicit act, as today | y |

## Definition of Ready (DoR)

| Readiness Item | Requirement | Verification Method |
|----------------|-------------|---------------------|
| Specification schema | YAML frontmatter and EARS acceptance criteria valid | Run validate_spec.cjs in authoring mode |
| Directory layout | Target workspace directories exist and are writable | File system check |
| Defect evidence | Advancing on delivered reproduced with both pull requests left open | Batch `batch-1797033867809` summary plus PR #122/#123 states, 2026-12-12 |

## Validation & Observation Notes

### Telemetry & Observable Signals

- Deterministic command execution logs and structured console progress reports.
- Non-zero exit codes returned upon validation or verification failures.
- Manifest item statuses `awaiting_merge` with pull request number and observed state; batch summary rows showing the same.

### Negative & Failing Test Scenarios

- Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
- A delegated run whose PR is `CLEAN` but unmerged must leave the item `awaiting_merge` and must not delegate the next spec (red before the fix).
- A PR with failing checks or an unresolved blocking thread must not be treated as merged on resume.
```
