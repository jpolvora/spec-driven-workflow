# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00102-us-132-review-fix-fence-rejects-regress
- **Run ID:** run-1797126580323-00102-us-132-review-fix-fence-
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-13T01:49:40.968Z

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

- **Architectural Approach:** Establish deterministic architectural standards, test criteria, and automated verification boundaries for Review-fix fence rejects regression test files omitted from fixer envelope.
- **Test Plan:** Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
- **Target Files:**
  - `test/web-dashboard.test.mjs`
  - `test/worker-pull.test.mjs`

## Refined Spec Snapshot

```markdown
---
id: "132"
slug: 00102-us-132-review-fix-fence-rejects-regress
title: "Review-fix fence rejects regression test files omitted from fixer envelope"
source: github
sourceIssue: 132
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/132
type: feature
status: ready-to-implement
specDate: 2026-12-13
---
# Specification — Review-fix fence rejects regression test files omitted from fixer envelope

## Description

Retro candidate UPSTREAM-004 from sdw-run `run-1797121030365-00008-mvp-first-functional-wor`, review fix round 1.

**Observed:** The fixer envelope `targetFiles` are derived from finding locations only (README, systemd units, loop/client/server, web). Regression tests the fixer added in `test/web-dashboard.test.mjs` and `test/worker-pull.test.mjs` were then rejected by `review fix-finish`: "Fixer modified files outside target scope fence". The orchestrator had to hand-edit local run state to unblock the commit.

**Expected:** Fixer fence should include the specification's test files (or allow `test/**` additions) so regression coverage for fixes does not fail scope validation.

**Evidence:** step-7-fix-round-1 prompt scope fence lists 7 files, no tests; fix-finish error reproduced in consumer run artifacts.


### Design Intent

Establish deterministic architectural standards, test criteria, and automated verification boundaries for Review-fix fence rejects regression test files omitted from fixer envelope.

### Prior Work Sweep

Reviewed existing workspace implementations and tracker references prior to specification formulation.

## Acceptance Criteria

- AC1: The system shall deliver requirements for remote work item #132: Review-fix fence rejects regression test files omitted from fixer envelope

## Notes

- Imported from github as item #132.
- All helper scripts and tooling anchors must use Node.js CommonJS (.cjs) using standard library modules only.
- Adhere strictly to the 3-Tier skill authoring standard and EARS acceptance criteria conventions.

## Out of Scope

| Feature | Reason |
|---------|--------|
| Unrelated architecture refactoring | Scope is strictly bounded to the requirements of 00102-us-132-review-fix-fence-rejects-regress |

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
