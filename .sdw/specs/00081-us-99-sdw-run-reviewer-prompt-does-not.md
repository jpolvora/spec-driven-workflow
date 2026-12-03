---
id: "99"
slug: 00081-us-99-sdw-run-reviewer-prompt-does-not
title: "sdw-run: reviewer prompt does not enumerate allowed finding severities; review submit rejects nitpick"
source: github
type: feature
status: ready-to-implement
specDate: 2026-11-30
---
# Specification — sdw-run: reviewer prompt does not enumerate allowed finding severities; review submit rejects nitpick

## Description

## Summary

The Step 7 reviewer prompt requires a `severity` per finding but never enumerates the allowed values. `review_evaluator.cjs` accepts only `critical|warning|info`; a reviewer emitted `nitpick` and `review submit` rejected the entire report, forcing an orchestrator edit and resubmission.

## Evidence

- Validator: `skills/sdw-run/scripts/review_evaluator.cjs` L10: `const SEVERITIES = ['critical', 'warning', 'info'];` and L261 rejection message.
- Reviewer prompt (generated artifact, wzp run run-1796010907324, step-7-review-round-1.prompt.md L2386/L2403): requires "severity" per finding and shows a `"severity": "critical"` example, but no enum or blocking semantics anywhere in the prompt.
- Observed: reviewer report with 4 info + 1 nitpick finding rejected on submit ("severity must be one of: critical, warning, info"); orchestrator changed nitpick -> info and resubmitted.

## Suggested fix

State the allowed severity enum and blocking semantics (critical/warning block; info does not) in the reviewer prompt template next to the finding schema, matching `review_evaluator.cjs` validation. Optionally accept and normalize common synonyms (e.g. nitpick -> info) instead of rejecting the whole report.

Found via sdw-retro; candidate RETRO-003 (medium).

### Design Intent

Establish deterministic architectural standards, test criteria, and automated verification boundaries for sdw-run: reviewer prompt does not enumerate allowed finding severities; review submit rejects nitpick.

### Prior Work Sweep

Reviewed existing workspace implementations and tracker references prior to specification formulation.

## Acceptance Criteria

- AC1: The system shall deliver requirements for remote work item #99: sdw-run: reviewer prompt does not enumerate allowed finding severities; review submit rejects nitpick

## Notes

- Imported from github as item #99.
- All helper scripts and tooling anchors must use Node.js CommonJS (.cjs) using standard library modules only.
- Adhere strictly to the 3-Tier skill authoring standard and EARS acceptance criteria conventions.

## Out of Scope

| Feature | Reason |
|---------|--------|
| Unrelated architecture refactoring | Scope is strictly bounded to the requirements of 00081-us-99-sdw-run-reviewer-prompt-does-not |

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
