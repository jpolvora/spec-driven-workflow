# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00107-us-145-retro-retro-001-sdw-batch-resume
- **Run ID:** run-1797139260642-00107-us-145-retro-retro-001-s
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-13T05:21:01.452Z

## Decision Gaps & Resolutions

Clean check: all decision dimensions covered. No gaps required resolution.

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 4
- **Gaps Resolved:** 0

## Technical Blueprint

- **Architectural Approach:** Establish deterministic architectural standards, test criteria, and automated verification boundaries for Retro RETRO-001: sdw-batch resume must reconcile paused run before already-implemented registry skip.
- **Test Plan:** Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
- **Target Files:**
  - `.sdw/specs/00105-sdw-batch-resume-reconcile-paused-run-before-registry-skip.md`

## Refined Spec Snapshot

```markdown
---
id: "145"
slug: 00107-us-145-retro-retro-001-sdw-batch-resume
title: "Retro RETRO-001: sdw-batch resume must reconcile paused run before already-implemented registry skip"
source: github
sourceIssue: 145
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/145
type: bugfix
status: ready-to-implement
specDate: 2026-12-13
---
# Specification — Retro RETRO-001: sdw-batch resume must reconcile paused run before already-implemented registry skip

## Description

Retro candidate RETRO-001 (severity: high, category: automated-check) from sdw-retro run over `run-1797130362830-00101-us-131-run-state-status-` (batch `batch-1797124825481`, specs 00099–00104). Full batch trap also recorded in spec-memo as `batch-resume-skips-step8-after-step6-registry-sync`.

**Observed:** Step 6 delivery sync writes the spec registry row to `completed` in `index.specs.md` before Step 8 runs. On the next `sdw-batch resume`, the already-implemented skip (registry `completed`/`archived`) preempts delegation of the paused item's recorded run, so Step 8 (push/PR/convergence/merge) never executes. This hit all six batch items: each had to be finished by driving `sdw-run resume --run-id <id>` directly and merging its PR manually before the batch could advance cleanly. The batch manifest records every item as `already_implemented` even though none had shipped at skip time.

**Evidence:** `.sdw/state/batch-1797124825481.json#L16-L22` (item 1 `already_implemented` with paused `runId`); same pattern at manifest lines 30, 42, 54, 66, 78.

**Expected:** Batch resume reconciles a paused/in-progress recorded run *before* applying the already-implemented registry skip (per batch protocol §4 resume rules, which the current ordering violates in effect), or Step 6 must not mark the registry `completed` until delivery (Step 8) succeeds. A paused run must never be skipped past delivery.

**Proposed change (spec route):** Author `.sdw/specs/00105-sdw-batch-resume-reconcile-paused-run-before-registry-skip.md` and implement through sdw-run: reorder resume reconciliation (paused runId → delegate `sdw-run resume`; completed run state → reconcile; only then registry skip for items with no open run), plus a regression test reproducing the Step 6 → Step 7 pause → batch resume sequence asserting Step 8 still executes.


### Design Intent

Establish deterministic architectural standards, test criteria, and automated verification boundaries for Retro RETRO-001: sdw-batch resume must reconcile paused run before already-implemented registry skip.

### Prior Work Sweep

Reviewed existing workspace implementations and tracker references prior to specification formulation.

## Acceptance Criteria

- AC1: The system shall deliver requirements for remote work item #145: Retro RETRO-001: sdw-batch resume must reconcile paused run before already-implemented registry skip

## Notes

- Imported from github as item #145.
- All helper scripts and tooling anchors must use Node.js CommonJS (.cjs) using standard library modules only.
- Adhere strictly to the 3-Tier skill authoring standard and EARS acceptance criteria conventions.

## Out of Scope

| Feature | Reason |
|---------|--------|
| Unrelated architecture refactoring | Scope is strictly bounded to the requirements of 00107-us-145-retro-retro-001-sdw-batch-resume |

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
