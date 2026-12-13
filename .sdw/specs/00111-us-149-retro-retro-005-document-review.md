---
id: "149"
slug: 00111-us-149-retro-retro-005-document-review
title: "Retro RETRO-005: document review-loop exhaustion recovery (--review-max-iterations resume) in run/batch protocols"
source: github
sourceIssue: 149
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/149
type: feature
status: ready-to-implement
specDate: 2026-12-13
---
# Specification — Retro RETRO-005: document review-loop exhaustion recovery (--review-max-iterations resume) in run/batch protocols

## Description

Retro candidate RETRO-005 (severity: low, category: navigation-pointer) from sdw-retro run over `run-1797130362830-00101-us-131-run-state-status-`.

**Observed:** Spec 00101 reached `review_failed` at the default iteration ceiling (round 5/5, one blocking warning). The contract-correct recovery — submit the report (records `review_failed`), then `sdw-run resume --run-id <id> --review-max-iterations 7` to re-dispatch the same round under a raised ceiling and re-enter the fix loop — is implemented in CLI behavior but documented nowhere operators look: `orchestrator_protocol.md` states only that reaching maxIterations "records review_failed and halts execution", and batch protocol does not mention exhaustion recovery. The orchestrator had to read `sdw_run.cjs` Step 7 source (fresh-dispatch fallthrough for non-awaiting statuses, `maxIterations` overwrite at dispatch) to discover the path; a simpler recovery (manual fix + submit) does not exist because submit at ceiling halts before any fixer envelope.

**Evidence:** `.sdw/state/retro-session-run-1797130362830-00101-us-131-run-state-status-.md#L14`.

**Expected:** `orchestrator_protocol.md` Step 7 outcome section and `batch_protocol.md` failure/pause policy document the exhaustion-recovery sequence (submit → `review_failed` → resume with `--review-max-iterations <higher>` → fresh reviewer dispatch at the same round → fixer loop resumes), including when raising the ceiling is appropriate vs. treating residual findings as a waiver decision for the maintainer.

**Proposed change (spec route):** Author `.sdw/specs/00109-document-review-loop-exhaustion-recovery.md` (docs-only spec): add the recovery subsection to both protocols and a pointer line in sdw-run SKILL.md Step 7 text; no behavior change.


### Design Intent

Establish deterministic architectural standards, test criteria, and automated verification boundaries for Retro RETRO-005: document review-loop exhaustion recovery (--review-max-iterations resume) in run/batch protocols.

### Prior Work Sweep

Reviewed existing workspace implementations and tracker references prior to specification formulation.

## Acceptance Criteria

- AC1: The system shall deliver requirements for remote work item #149: Retro RETRO-005: document review-loop exhaustion recovery (--review-max-iterations resume) in run/batch protocols

## Notes

- Imported from github as item #149.
- All helper scripts and tooling anchors must use Node.js CommonJS (.cjs) using standard library modules only.
- Adhere strictly to the 3-Tier skill authoring standard and EARS acceptance criteria conventions.

## Out of Scope

| Feature | Reason |
|---------|--------|
| Unrelated architecture refactoring | Scope is strictly bounded to the requirements of 00111-us-149-retro-retro-005-document-review |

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
