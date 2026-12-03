---
id: "101"
slug: 00083-us-101-sdw-run-task-prompt-evidence-sch
title: "sdw-run: task prompt Evidence Schema omits required tests[] entry shape (name/status), causing first-pass task finish rejections"
source: github
type: feature
status: ready-to-implement
specDate: 2026-11-30
---
# Specification — sdw-run: task prompt Evidence Schema omits required tests[] entry shape (name/status), causing first-pass task finish rejections

## Description

## Summary

The Step 4 dispatch prompt's `## Evidence Schema` section shows `tests: []` with no entry shape, but `evidence_validator.cjs` requires every tests[] entry to have a non-empty `name` and a `status` in `passed|failed|skipped`. Workers naturally write `{command, result}` entries and the first `task finish` submission is rejected, forcing orchestrator hand-normalization.

## Evidence

- Template: `skills/sdw-run/scripts/implementation_runner.cjs` L225-240 — schema block lists `tests: []` and the bullet "only commands you actually ran, with their real result" but never documents `name`/`status`.
- Validator: `skills/sdw-run/scripts/evidence_validator.cjs` L177-185 — rejects entries missing `name` or with status outside `passed|failed|skipped`.
- Observed in wzp run run-1796010907324 (spec 00022), task-1-test: first `task finish` rejected with 10 errors ("must contain a non-empty name", "invalid status undefined"); orchestrator rewrote the evidence tests[] entries to `{name, status, command, result}` before acceptance.

## Suggested fix

Document the exact tests[] entry shape in the prompt template, e.g.:

```json
"tests": [{ "name": "Focused core suite", "status": "passed", "command": "node tests/test_x.js", "result": "exit 0 - 42 passed" }]
```

with the allowed status enum and a note that TDD red runs are recorded honestly as `failed`.

Found via sdw-retro; candidate RETRO-002 (medium).

### Design Intent

Establish deterministic architectural standards, test criteria, and automated verification boundaries for sdw-run: task prompt Evidence Schema omits required tests[] entry shape (name/status), causing first-pass task finish rejections.

### Prior Work Sweep

Reviewed existing workspace implementations and tracker references prior to specification formulation.

## Acceptance Criteria

- AC1: The system shall deliver requirements for remote work item #101: sdw-run: task prompt Evidence Schema omits required tests[] entry shape (name/status), causing first-pass task finish rejections

## Notes

- Imported from github as item #101.
- All helper scripts and tooling anchors must use Node.js CommonJS (.cjs) using standard library modules only.
- Adhere strictly to the 3-Tier skill authoring standard and EARS acceptance criteria conventions.

## Out of Scope

| Feature | Reason |
|---------|--------|
| Unrelated architecture refactoring | Scope is strictly bounded to the requirements of 00083-us-101-sdw-run-task-prompt-evidence-sch |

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
