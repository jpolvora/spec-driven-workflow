# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00100-us-130-sdw-run-step-8-cannot-forward-ac
- **Run ID:** run-1797124825508-00100-us-130-sdw-run-step-8-ca
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-13T01:20:26.220Z

## Decision Gaps & Resolutions

| Dimension | Question | Resolution | Source |
|---|---|---|---|
| concurrency_and_ordering | How should task execution ordering be scheduled? | (Recommended) Execute sequentially by default, parallelizing only independent DAG tasks | Recommended default |
| state_persistence | Where should session state be persisted across runs? | (Recommended) Persist to .sdw/state/{runId}.state.json | Recommended default |

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 2
- **Gaps Resolved:** 2

## Technical Blueprint

- **Architectural Approach:** Establish deterministic architectural standards, test criteria, and automated verification boundaries for sdw-run Step 8 cannot forward --ack-prepare (prePrDiscovery=block uncompletable via sdw-run).
- **Test Plan:** Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
- **Target Files:**
  - `.sdw/config.json`

## Refined Spec Snapshot

```markdown
---
id: "130"
slug: 00100-us-130-sdw-run-step-8-cannot-forward-ac
title: "sdw-run Step 8 cannot forward --ack-prepare (prePrDiscovery=block uncompletable via sdw-run)"
source: github
sourceIssue: 130
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/130
type: feature
status: ready-to-implement
specDate: 2026-12-13
---
# Specification — sdw-run Step 8 cannot forward --ack-prepare (prePrDiscovery=block uncompletable via sdw-run)

## Description

Retro candidate UPSTREAM-002 from sdw-run `run-1797121030365-00008-mvp-first-functional-wor` (also reproduced on 00007 run `run-1797053986384-00007-worker-project-provision`).

**Observed:** With `.sdw/config.json` `prePrDiscovery: "block"`, sdw-run Step 8 autonomous delivery always fails at the prepare-discovery gate: sdw-run has no `--ack-prepare` option and does not forward one to the delegated sdw-ship-pr invocation (shipArgs built from push/poll/merge flags only). The gate message says "re-run with --ack-prepare", which is impossible through sdw-run; operators must bypass by invoking sdw-ship-pr directly, after which sdw-run state never completes Step 8 itself.

**Expected:** `sdw-run run/resume --ack-prepare "<note>"` accepted and forwarded to sdw-ship-pr, so block-mode prepare obligations are acknowledgeable inside the pipeline.

**Evidence:** run state `steps.8.output` error text; both consumer runs required the direct ship-pr workaround.


### Design Intent

Establish deterministic architectural standards, test criteria, and automated verification boundaries for sdw-run Step 8 cannot forward --ack-prepare (prePrDiscovery=block uncompletable via sdw-run).

### Prior Work Sweep

Reviewed existing workspace implementations and tracker references prior to specification formulation.

## Acceptance Criteria

- AC1: The system shall deliver requirements for remote work item #130: sdw-run Step 8 cannot forward --ack-prepare (prePrDiscovery=block uncompletable via sdw-run)

## Notes

- Imported from github as item #130.
- All helper scripts and tooling anchors must use Node.js CommonJS (.cjs) using standard library modules only.
- Adhere strictly to the 3-Tier skill authoring standard and EARS acceptance criteria conventions.

## Out of Scope

| Feature | Reason |
|---------|--------|
| Unrelated architecture refactoring | Scope is strictly bounded to the requirements of 00100-us-130-sdw-run-step-8-cannot-forward-ac |

## Assumptions & Open Questions
| state_persistence | Persist to .sdw/state/{runId}.state.json | Grilling decision confirmed | y |

| concurrency_and_ordering | Execute sequentially by default, parallelizing only independent DAG tasks | Grilling decision confirmed | y |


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
