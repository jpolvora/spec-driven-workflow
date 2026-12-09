---
id: "102"
slug: 00084-us-102-sdw-run-dag-target-files-omit-sp
title: "sdw-run: DAG target files omit spec-named production files and documentation files required by doc ACs"
source: github
type: feature
status: ready-to-implement
specDate: 2026-11-30
---
# Specification — sdw-run: DAG target files omit spec-named production files and documentation files required by doc ACs

## Description

## Summary

`dag_planner` derives task target files from touchpoint heuristics and omits files the specification explicitly names, plus documentation files required by documentation ACs. Orchestrators must hand-authorize those edits in dispatch briefs, and the scope fence wording ("target files plus new production files required") only loosely covers modifying an existing non-target production file.

## Evidence (wzp run run-1796016328433, spec 00023)

- Spec Requirements §A explicitly names `evolutionService.js` (new `fetchGroupParticipants` helper) and §C mandates `AGENTS.md` §10.C + `README.md` updates (AC9).
- Generated DAG (step-3 artifact) target files for both impl tasks: only `chatbots/responder.js`, `chatbots/prompt.js`, `chatbots/index.js` — no `evolutionService.js`, no docs.
- The orchestrator had to explicitly authorize the `evolutionService.js` edit and the doc updates in the worker briefs; the evidence validator only distinguishes test vs production files, so the fence is prompt-level guidance that contradicts the spec's named files.
- Same pattern in run run-1796010907324 (spec 00022): AC14 docs assigned to a task whose target list contained only `chatbots/*.js`.

## Suggested fix

When generating the DAG, union the heuristic targets with (a) file paths explicitly named in the spec requirements/ACs and (b) documentation files when an AC mandates documentation (repo doc-maintenance rules). Alternatively, make the scope fence explicitly permit "files named in the specification" so briefs and fence agree.

Found via sdw-retro; candidate RETRO-005 (low).

### Design Intent

Establish deterministic architectural standards, test criteria, and automated verification boundaries for sdw-run: DAG target files omit spec-named production files and documentation files required by doc ACs.

### Prior Work Sweep

Reviewed existing workspace implementations and tracker references prior to specification formulation.

## Acceptance Criteria

- AC1: The system shall deliver requirements for remote work item #102: sdw-run: DAG target files omit spec-named production files and documentation files required by doc ACs

## Notes

- Imported from github as item #102.
- All helper scripts and tooling anchors must use Node.js CommonJS (.cjs) using standard library modules only.
- Adhere strictly to the 3-Tier skill authoring standard and EARS acceptance criteria conventions.

## Out of Scope

| Feature | Reason |
|---------|--------|
| Unrelated architecture refactoring | Scope is strictly bounded to the requirements of 00084-us-102-sdw-run-dag-target-files-omit-sp |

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
