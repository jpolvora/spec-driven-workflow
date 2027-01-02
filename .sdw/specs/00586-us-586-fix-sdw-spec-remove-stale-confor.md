---
id: "586"
slug: 00586-us-586-fix-sdw-spec-remove-stale-confor
title: "fix(sdw-spec): remove stale conformance validation command from spec 00580"
source: github
sourceIssue: 586
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/586
priority: low
type: feature
status: implemented
specDate: 2027-01-02
---
# fix(sdw-spec): remove stale conformance validation command from spec 00580

Goal: Correct the delivered specification 00580-us-580-fix-sdw-retro-check-antigravity so every validation command it lists resolves to an existing file.
Why: PR #585 (merge commit df48b0d48a29c239e6fc875f77663f248b8e2f74) delivered the Antigravity direct transcript probe with nested regression tests in tests/sdw_retro_discovery.test.cjs, but the spec Validation & Observation Notes still list a conformance test file that is absent from the delivered tree, so the spec's own first validation command fails after delivery.
User-visible change: Readers and verifiers running spec 00580 validation commands get passing commands instead of a file-not-found exit 1.
Scope: Edit only .sdw/specs/00580-us-580-fix-sdw-retro-check-antigravity.md: replace the stale conformance validation command with the delivered nested discovery tests, and reconcile the contradictory conformance notes (Prior Work Sweep and Out of Scope table) with Step 3.
Out of scope: Any change to skills/sdw-retro/scripts/find_session_transcript.cjs behavior; the delivered probe passed all adversarial probes in sdw-watch-verify.
Human-owned decisions: Confirm the nested discovery subtests in tests/sdw_retro_discovery.test.cjs are the intended durable home (Step 3 states this) before deleting the conformance references.
**Priority:** low

## Description

Evidence from sdw-watch-verify --auto on merged PR #585 (merge commit df48b0d48a29c239e6fc875f77663f248b8e2f74, merged 2027-01-02T00:36:02Z): spec line 75 lists `node --test tests/conformance/00580-us-580-fix-sdw-retro-check-antigravity/antigravity_direct_probe.test.cjs`, which exits 1 with Could not find in the merged tree. tests/conformance/ is absent at base a4b35bb0, at delivery commit a68937cf, and at the merge commit. Spec Step 3 (lines 41-42) instead requires nested subtests inside tests/sdw_retro_discovery.test.cjs and states tests/conformance/ stays empty, while line 33 and the exclusion table (line 85) claim the conformance test is used instead. The delivered nested tests pass (28 tests across sdw_retro_discovery and sdw_retro_opencode_transcript_roots), and validate_spec passes (5 ACs). PR #585 context shows only an automated review summary comment, so this finding is still-open. Product probes for AC1-AC5 passed (direct hit entriesScanned 0, missing/directory/binary fallback exit 0, traversal sessionId rejected, env -i determinism).

### Design Intent

Delivered specifications must remain executable documentation: every validation command they list must resolve after delivery, otherwise future sdw-verify and runner gates fail on a stale reference instead of real behavior.

## Implementation Plan

### Prior Work Sweep

Reviewed existing workspace implementations and tracker references prior to specification formulation.

### Steps

1. Replace the stale conformance validation command in spec 00580 Validation & Observation Notes with the delivered nested discovery test command.
   Done when: every validation command listed in spec 00580 resolves to an existing file in the delivered tree.
2. Reconcile the Prior Work Sweep note and Out of Scope table entry in spec 00580 with Step 3 so the spec states one test home.
   Done when: spec 00580 contains no reference to a non-existent tests/conformance/00580 test file.

Exact files and symbols: .sdw/specs/00580-us-580-fix-sdw-retro-check-antigravity.md

### Acceptance Criteria

- AC1: When spec 00580 validation commands are executed after delivery, the executed command shall resolve to an existing test file or script.
- AC2: When spec 00580 is read after delivery, the validation commands section shall match the test files delivered in PR #585.
- AC3: When the corrected specification is validated in authoring mode, the specification shall pass validate_spec.cjs with exit code 0.

## Invariants & Edge Cases

- Producers: sdw-spec authoring and sdw-run refinement produce Validation & Observation Notes; consumers are sdw-verify probes and future runners that execute listed validation commands.
- Ordering keys: validation commands keep listed order; replacing a stale entry keeps the remaining commands in place.
- Legacy data: already-delivered probe behavior in find_session_transcript.cjs is unchanged by this documentation correction.
- Multi-attempt and failure-after-success sequences: a failed listed command before the fix is a documentation defect only and does not invalidate the delivered AC1-AC5 evidence.

### Negative scenarios

- A listed validation command referencing a missing file exits 1 with Could not find instead of exercising the delivered tests (observed on the merged tree). (AC1)
- A corrected spec that still names the conformance path in prose while listing discovery tests leaves readers with contradictory instructions. (AC2)

### Validation commands

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00580-us-580-fix-sdw-retro-check-antigravity.md`
- `node --test tests/sdw_retro_discovery.test.cjs tests/sdw_retro_opencode_transcript_roots.test.cjs`
- `grep -n "tests/conformance/00580" .sdw/specs/00580-us-580-fix-sdw-retro-check-antigravity.md` returns no matches

## Out of Scope

| Feature | Reason |
|---------|--------|
| Any change to skills/sdw-retro/scripts/find_session_transcript.cjs behavior; the delivered probe passed all adversarial probes in sdw-watch-verify. | Scope is bounded to this issue |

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
- A corrected spec that still names the conformance path in prose while listing discovery tests leaves readers with contradictory instructions. (AC2)

## Memory Reconciliation

- Consulted: the existing dual-layer spec authoring standard in skills/sdw-spec/scripts/validate_spec.cjs.
- Fixed by this spec: n/a because this body is a newly authored SCM issue.
- Not fixed: n/a because no defect is asserted by this issue body.
