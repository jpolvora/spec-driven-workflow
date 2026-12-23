# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00109-us-147-retro-retro-003-close-verified-d
- **Run ID:** run-1797153432444-00109-us-147-retro-retro-003-c
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-13T09:17:13.305Z

## Decision Gaps & Resolutions

| Dimension | Question | Resolution | Source |
|---|---|---|---|
| concurrency_and_ordering | How should task execution ordering be scheduled? | (Recommended) Execute sequentially by default, parallelizing only independent DAG tasks | Recommended default |

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 3
- **Gaps Resolved:** 1

## Technical Blueprint

- **Architectural Approach:** Establish deterministic architectural standards, test criteria, and automated verification boundaries for Retro RETRO-003: close verified-delivered tracker issues on integration-branch merge.
- **Test Plan:** Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
- **Target Files:**
  - `.sdw/specs/00107-close-delivered-issues-on-integration-merge.md`

## Refined Spec Snapshot

```markdown
---
id: "147"
slug: 00109-us-147-retro-retro-003-close-verified-d
title: "Retro RETRO-003: close verified-delivered tracker issues on integration-branch merge"
source: github
sourceIssue: 147
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/147
type: feature
status: ready-to-implement
specDate: 2026-12-13
---
# Specification — Retro RETRO-003: close verified-delivered tracker issues on integration-branch merge

## Description

Retro candidate RETRO-003 (severity: medium, category: automated-check) from sdw-retro run over `run-1797130362830-00101-us-131-run-state-status-` (batch `batch-1797124825481`).

**Observed:** Specs imported from GitHub carry `sourceIssue`/`sourceRepo`, and sdw-ship-pr appends `Closes <repo>#<issue>` to feature PR bodies (assets in PRs #136–#140, #143). GitHub only auto-closes issues for closing keywords on merge to the *default* branch, so all six delivered issues (#129–#134) stayed OPEN after their PRs merged to `develop`, and even after the later `develop → master` promotion PR #144 (child PR bodies are not re-parsed). The operator closed all six manually with PR references at session end; an operator who skips that step leaves delivered work looking open indefinitely, corrupting backlog truth.

**Evidence:** `.sdw/state/retro-session-run-1797130362830-00101-us-131-run-state-status-.md#L27` (manual closure recorded); verified live: `gh issue view` showed #129–#134 OPEN after PR #144 merged.

**Expected:** Delivery reconciliation closes the source tracker item once its PR is observed MERGED (any target branch), or sdw-run/sdw-batch/ship completion records an explicit closure obligation that the promotion step discharges. At minimum the delivered run state should make the still-open source issue discoverable instead of relying on memory.

**Proposed change (spec route):** Author `.sdw/specs/00107-close-delivered-issues-on-integration-merge.md` and implement through sdw-run: after merge observation (ship-pr `isPullRequestMerged` / batch awaiting-merge reconciliation), close the spec's source issue via the SCM provider contract with a delivery reference comment; no-op for local/`null` source specs. Add provider-fake tests for close-on-merge and for already-closed/missing items.


### Design Intent

Establish deterministic architectural standards, test criteria, and automated verification boundaries for Retro RETRO-003: close verified-delivered tracker issues on integration-branch merge.

### Prior Work Sweep

Reviewed existing workspace implementations and tracker references prior to specification formulation.

## Acceptance Criteria

- AC1: The system shall deliver requirements for remote work item #147: Retro RETRO-003: close verified-delivered tracker issues on integration-branch merge

## Notes

- Imported from github as item #147.
- All helper scripts and tooling anchors must use Node.js CommonJS (.cjs) using standard library modules only.
- Adhere strictly to the 3-Tier skill authoring standard and EARS acceptance criteria conventions.

## Out of Scope

| Feature | Reason |
|---------|--------|
| Unrelated architecture refactoring | Scope is strictly bounded to the requirements of 00109-us-147-retro-retro-003-close-verified-d |

## Assumptions & Open Questions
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
