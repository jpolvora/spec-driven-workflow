---
id: "131"
slug: 00101-us-131-run-state-status-stays-failed-af
title: "Run state status stays failed after successful direct ship and merge"
source: github
sourceIssue: 131
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/131
type: feature
status: ready-to-implement
specDate: 2026-12-13
---
# Specification — Run state status stays failed after successful direct ship and merge

## Description

Retro candidate UPSTREAM-003 from sdw-run `run-1797121030365-00008-mvp-first-functional-wor` (also 00007).

**Observed:** After the direct sdw-ship-pr workaround (see ack-prepare forwarding issue) pushed, created the PR, and the PR merged, `sdw_run status` still reports run `Status: failed` even though all 8 steps show PASS/completed and score is 10/10. The first Step 8 gate error remains recorded and apparently pins the terminal status; state `retro` stays null so the auto-retro at completion never fires for such runs.

**Expected:** Successful redelivery should reconcile terminal run status (e.g. derive from step outputs / clear superseded recorded errors), so status, resume guards, and auto-retro reflect the delivered outcome.

**Evidence:** consumer run state header `"status": "failed"` with all steps completed; PR jpolvora/orchestrator#9 merged `8d3b33e`.


### Design Intent

Establish deterministic architectural standards, test criteria, and automated verification boundaries for Run state status stays failed after successful direct ship and merge.

### Prior Work Sweep

Reviewed existing workspace implementations and tracker references prior to specification formulation.

## Acceptance Criteria

- AC1: The system shall deliver requirements for remote work item #131: Run state status stays failed after successful direct ship and merge

## Notes

- Imported from github as item #131.
- All helper scripts and tooling anchors must use Node.js CommonJS (.cjs) using standard library modules only.
- Adhere strictly to the 3-Tier skill authoring standard and EARS acceptance criteria conventions.

## Out of Scope

| Feature | Reason |
|---------|--------|
| Unrelated architecture refactoring | Scope is strictly bounded to the requirements of 00101-us-131-run-state-status-stays-failed-af |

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
