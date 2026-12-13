---
id: "133"
slug: 00103-us-133-fixer-brief-omits-verification-p
title: "Fixer brief omits verification.passed evidence schema required by fix-finish"
source: github
sourceIssue: 133
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/133
type: feature
status: ready-to-implement
specDate: 2026-12-13
---
# Specification — Fixer brief omits verification.passed evidence schema required by fix-finish

## Description

Retro candidate UPSTREAM-005 from sdw-run `run-1797121030365-00008-mvp-first-functional-wor`, review fix round 1.

**Observed:** `review fix-finish` refused an otherwise complete fixer evidence file with "evidence.verification.passed must be true". The fixer brief's Instructions only say "Write the evidence JSON with changed files, verification results, and remediation summary" — the exact required schema (`verification: {passed, commands[]}`, plus modifiedFiles/findingsFixed) is not stated anywhere in the brief.

**Expected:** Embed the exact fix-evidence schema in the fixer brief (or accept the documented generic shape: status + tests[] with passed entries).

**Evidence:** step-7-fix-round-1.prompt.md Instructions section; fix-finish error reproduced in consumer run.


### Design Intent

Establish deterministic architectural standards, test criteria, and automated verification boundaries for Fixer brief omits verification.passed evidence schema required by fix-finish.

### Prior Work Sweep

Reviewed existing workspace implementations and tracker references prior to specification formulation.

## Acceptance Criteria

- AC1: The system shall deliver requirements for remote work item #133: Fixer brief omits verification.passed evidence schema required by fix-finish

## Notes

- Imported from github as item #133.
- All helper scripts and tooling anchors must use Node.js CommonJS (.cjs) using standard library modules only.
- Adhere strictly to the 3-Tier skill authoring standard and EARS acceptance criteria conventions.

## Out of Scope

| Feature | Reason |
|---------|--------|
| Unrelated architecture refactoring | Scope is strictly bounded to the requirements of 00103-us-133-fixer-brief-omits-verification-p |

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
