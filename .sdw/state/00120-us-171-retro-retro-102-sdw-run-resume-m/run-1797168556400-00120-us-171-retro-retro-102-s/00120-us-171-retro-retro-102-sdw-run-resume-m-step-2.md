# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00120-us-171-retro-retro-102-sdw-run-resume-m
- **Run ID:** run-1797168556400-00120-us-171-retro-retro-102-s
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-13T13:29:17.181Z

## Harness Reload

- **Previous Slug:** 00118-us-162-review-loop-proactive-same-class
- **Changed Files:**
  - `skills/sdw-run/SKILL.md`
  - `skills/sdw-run/references/orchestrator_protocol.md`
  - `skills/sdw-run/scripts/review_evaluator.cjs`
  - `skills/sdw-ship-pr/SKILL.md`
  - `skills/sdw-ship-pr/references/ship_protocol.md`
- **At Head:** b81fab8fd6f6be0f22ac39f65b5ce9947e7ac6c2

## Decision Gaps & Resolutions

Clean check: all decision dimensions covered. No gaps required resolution.

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 4
- **Gaps Resolved:** 0

## Technical Blueprint

- **Architectural Approach:** Establish deterministic architectural standards, test criteria, and automated verification boundaries for Retro RETRO-102: sdw-run resume must re-drive ship convergence/merge for review_pending runs.
- **Test Plan:** Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
- **Target Files:**

## Refined Spec Snapshot

```markdown
---
id: "171"
slug: 00120-us-171-retro-retro-102-sdw-run-resume-m
title: "Retro RETRO-102: sdw-run resume must re-drive ship convergence/merge for review_pending runs"
source: github
sourceIssue: 171
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/171
type: bugfix
status: ready-to-implement
specDate: 2026-12-13
---
# Specification — Retro RETRO-102: sdw-run resume must re-drive ship convergence/merge for review_pending runs

## Description

Retro candidate RETRO-102 (severity: high, category: automated-check) from sdw-retro over batch `batch-1797144572858`.

**Observed:** When Step 8's first ship-pr invocation ends `review_pending` (CI not yet settled) with merge not attempted, the run is still recorded `status: completed`. Every later `sdw-run resume --run-id` short-circuits ("Workflow completed successfully") without re-invoking ship-pr convergence or merge, even after checks go green and threads resolve. On every delivered spec in this batch (PRs #152, #155, #159, #161, #163, #164, #165, #166, #167, #168, #169) the host had to invoke `sdw-ship-pr` directly with `--run-id … --push --poll-pr --merge` to actually converge and merge. The documented contract ("resume continues the paused run through Step 8") is silently false for this state shape.

**Evidence:** `.sdw/state/retro-session-batch-1797144572858.md#L8` (first occurrence, PR #155), `#L13` (recurrence on #159). Invariants touched: terminal `completed` vs `shipStatus: review_pending`, `steps[8]` merge observation. Known consumers: `sdw_run.cjs` resume, `sdw_ship_pr.cjs`, batch awaiting-merge reconciliation.

**Expected:** `resume` on a run whose steps are all resolved but `shipStatus` is `review_pending` (or merge requested and not observed) re-drives Step 8: re-invoke ship-pr convergence/merge for the existing PR instead of declaring workflow-completed. A run with `shipStatus: delivered` and observed merge remains a no-op.

**Proposed change (spec route):** Author the spec and implement through sdw-run: in resume's completed-state reconcile, treat `review_pending` (and requested-but-unobserved merge) as resumable Step 8 work; add regression tests (completed run + review_pending + green checks → resume invokes ship and merges; delivered run → no-op).


### Design Intent

Establish deterministic architectural standards, test criteria, and automated verification boundaries for Retro RETRO-102: sdw-run resume must re-drive ship convergence/merge for review_pending runs.

### Prior Work Sweep

Reviewed existing workspace implementations and tracker references prior to specification formulation.

## Acceptance Criteria

- AC1: The system shall deliver requirements for remote work item #171: Retro RETRO-102: sdw-run resume must re-drive ship convergence/merge for review_pending runs

## Invariants & Edge Cases

<!-- sdw-spec-import-scaffold: replace each prompt below with filled facts, or state n/a because <reason> -->
- Producers: name every known producer of each touched field, symbol, or state file (including other skills), or state `n/a because ...` when none applies.
- Consumers: name every known consumer of each touched field, symbol, or state file (including other skills), or state `n/a because ...` when none applies.
- Ordering keys: name the ordering keys selection logic depends on (timestamps, mtimes, sequence fields) and how ties or stale values are handled, or state `n/a because ...`.
- Legacy data: describe legacy on-disk data written before this change and how it is read or handled, or state `n/a because ...`.
- Multi-attempt and failure-after-success sequences: describe multi-attempt sequences, failure after success/completion, and read-only inputs, or state `n/a because ...`.

## Notes

- Imported from github as item #171.
- All helper scripts and tooling anchors must use Node.js CommonJS (.cjs) using standard library modules only.
- Adhere strictly to the 3-Tier skill authoring standard and EARS acceptance criteria conventions.

## Out of Scope

| Feature | Reason |
|---------|--------|
| Unrelated architecture refactoring | Scope is strictly bounded to the requirements of 00120-us-171-retro-retro-102-sdw-run-resume-m |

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
