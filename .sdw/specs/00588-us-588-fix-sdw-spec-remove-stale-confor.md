---
id: "588"
slug: 00588-us-588-fix-sdw-spec-remove-stale-confor
title: "fix(sdw-spec): remove stale conformance validation command from spec 00581"
source: github
sourceIssue: 588
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/588
priority: low
type: feature
status: implemented
specDate: 2027-01-02
---
# fix(sdw-spec): remove stale conformance validation command from spec 00581

Goal: Correct the delivered specification 00581-us-581-fix-sdw-run-handle-missing-evide so every validation command it lists resolves to an existing file.
Why: PR #587 (merge commit b99639e61712d6d768ad3521da75c5368606a5fb) delivered stdout evidence recovery with nested regression tests in tests/sdw_run_dispatch.test.cjs, but the spec Validation & Observation Notes still list a conformance test file that is absent from the delivered tree, so the spec's own first validation command fails after delivery.
User-visible change: Readers and verifiers running spec 00581 validation commands get passing commands instead of a file-not-found exit 1.
Scope: Edit only .sdw/specs/00581-us-581-fix-sdw-run-handle-missing-evide.md: replace the stale conformance validation command with the delivered nested dispatch tests, and reconcile the contradictory conformance notes (Prior Work Sweep and exclusion table) with Step 4.
Out of scope: Any change to skills/sdw-run/scripts/sdw_runner.cjs recovery behavior; the delivered recovery passed all adversarial probes in sdw-watch-verify.
Human-owned decisions: Confirm the nested dispatch subtests in tests/sdw_run_dispatch.test.cjs are the intended durable home (Step 4 states this) before deleting the conformance references.
**Priority:** low

## Description

Evidence from sdw-watch-verify --auto on merged PR #587 (merge commit b99639e61712d6d768ad3521da75c5368606a5fb, merged 2027-01-02T00:58:42Z): spec line 80 lists node --test tests/conformance/00581-us-581-fix-sdw-run-handle-missing-evide/stdout_evidence_recovery.test.cjs, which exits 1 with Could not find in the merged tree. tests/conformance/ is absent at the merge parent and at the merge commit. Spec Step 4 (line 43) instead requires nested subtests inside tests/sdw_run_dispatch.test.cjs and states tests/conformance/ stays empty, while line 33 and the exclusion table (line 90) claim the conformance test is used instead. The delivered nested tests pass (full dispatch file 128/128), and validate_spec passes (5 ACs). PR #587 context shows automated review comments only, with 0 of 2 review comments mentioning conformance, so this finding is still-open. Product probes for AC1-AC5 passed (fenced judge recovery, balanced reviewer recovery, non-overwrite, schema and extraction rejection with no file, role and exit-code gates).

### Design Intent

Delivered specifications must remain executable documentation: every validation command they list must resolve after delivery, otherwise future sdw-verify and runner gates fail on a stale reference instead of real behavior.

## Implementation Plan

### Prior Work Sweep

Reviewed existing workspace implementations and tracker references prior to specification formulation.

### Steps

1. Replace the stale conformance validation command in spec 00581 Validation & Observation Notes with the delivered nested dispatch test command.
   Done when: every validation command listed in spec 00581 resolves to an existing file in the delivered tree.
2. Reconcile the Prior Work Sweep note and exclusion table entry in spec 00581 with Step 4 so the spec states one test home.
   Done when: spec 00581 contains no reference to a non-existent tests/conformance/00581 test file.

Exact files and symbols: .sdw/specs/00581-us-581-fix-sdw-run-handle-missing-evide.md

### Acceptance Criteria

- AC1: When spec 00581 validation commands are executed after delivery, the executed command shall resolve to an existing test file or script.
- AC2: When spec 00581 is read after delivery, the validation commands section shall match the test files delivered in PR #587.
- AC3: When the corrected specification is validated in authoring mode, the specification shall pass validate_spec.cjs with exit code 0.

## Invariants & Edge Cases

- Producers: sdw-spec authoring and sdw-run refinement produce Validation & Observation Notes; consumers are sdw-verify probes and future runners that execute listed validation commands.
- Ordering keys: validation commands keep listed order; replacing a stale entry keeps the remaining commands in place.
- Legacy data: already-delivered recovery behavior in sdw_runner.cjs is unchanged by this documentation correction.
- Multi-attempt and failure-after-success sequences: a failed listed command before the fix is a documentation defect only and does not invalidate the delivered AC1-AC5 evidence.

### Negative scenarios

- A listed validation command referencing a missing file exits 1 with Could not find instead of exercising the delivered tests (observed on the merged tree). (AC1)
- A corrected spec that still names the conformance path in prose while listing dispatch tests leaves readers with contradictory instructions. (AC2)

### Validation commands

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00581-us-581-fix-sdw-run-handle-missing-evide.md`
- `node --test tests/sdw_run_dispatch.test.cjs`
- `grep -n "tests/conformance/00581" .sdw/specs/00581-us-581-fix-sdw-run-handle-missing-evide.md` returns no matches

## Out of Scope

| Feature | Reason |
|---------|--------|
| Any change to skills/sdw-run/scripts/sdw_runner.cjs recovery behavior; the delivered recovery passed all adversarial probes in sdw-watch-verify. | Scope is bounded to this issue |

## Assumptions & Open Questions

| Assumption | Chosen default | Rationale | Confirmed |
|------------|----------------|-----------|-----------|
| Dual-layer reuse | Reuse the existing two-layer spec format | One shared format avoids rework after import | y |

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

- A listed validation command referencing a missing file exits 1 with Could not find instead of exercising the delivered tests (observed on the merged tree). (AC1)
- A corrected spec that still names the conformance path in prose while listing dispatch tests leaves readers with contradictory instructions. (AC2)

## Memory Reconciliation

- Consulted: the existing dual-layer spec authoring standard in skills/sdw-spec/scripts/validate_spec.cjs.
- Fixed by this spec: n/a because this body is a newly authored SCM issue.
- Not fixed: n/a because no defect is asserted by this issue body.
