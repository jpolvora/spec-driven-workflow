---
id: "350"
slug: 00219-us-350-fix-sdw-retro-aggregate-local-st
title: "fix(sdw-retro): aggregate local Step 7 code-review rounds and findings"
source: github
sourceIssue: 350
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/350
type: feature
status: draft
specDate: 2026-12-23
---

# fix(sdw-retro): aggregate local Step 7 code-review rounds and findings

Goal: Deliver fix(sdw-retro): aggregate local Step 7 code-review rounds and findings as described in this specification.
Why: fix(sdw-retro): aggregate local Step 7 code-review rounds and findings needs a clear specification that a reviewer can decide on quickly.
User-visible change: Reviewers read the human prose first; implementers follow the Implementation Plan below.
Scope: The work described in ## Description and the Implementation Plan steps below.
Out of scope: topics outside 00219-us-350-fix-sdw-retro-aggregate-local-st.
Human-owned decisions: Confirm the scope boundaries and any open questions marked for a human decision below.

## Description

# fix(sdw-retro): aggregate local Step 7 code-review rounds and findings

## Goal

`sdw-retro` shall report the local subagent code-review loop accurately from `steps.7.output.codeReview.rounds`, instead of reading only the final round's `steps.7.output.findings` and the CI convergence count.

## Evidence (run 00218)

- Run: `run-1798023891108-00218-feat-sdw-yolo-add-sdw-yo`, spec `00218-feat-sdw-yolo-add-sdw-yolo-workflow-skip`, completed, PR #347.
- Automatic retro report (`.sdw/state/00218-feat-sdw-yolo-add-sdw-yolo-workflow-skip/run-1798023891108-00218-feat-sdw-yolo-add-sdw-yo/run-1798023891108-00218-feat-sdw-yolo-add-sdw-yo.retro.md`) reports:
  - Review iterations: `0`
  - Review rounds: `2`
  - Review findings total: `0`, open: `0`
- Actual state `steps.7.output.codeReview.rounds` records 7 entries with round numbers `[1,2,3,4,5,5,6]`: 12 findings total (blocking counts 2,1,1,1,1,1,0), 5 fix commits (`2e8b6471`, `13feb8cd`, `e53aa005`, `ce282d8c`, `26872539`), final pass at round 6.
- `skills/sdw-retro/scripts/retro.cjs` derives `retries.reviewIterations` from `state.reviewIteration` (stays 0), `retries.reviewRounds` from `steps.8.output.reviewConvergence.rounds` (CI loop = 2), and `reviewFindings` only from `steps.7.output.findings` (final round is empty).

## Expected change

1. Aggregate local review rounds and findings from `steps.7.output.codeReview.rounds` into retro retry/review-finding signals.
2. Keep local code-review rounds distinct from CI `reviewConvergence.rounds`; do not conflate the counters.
3. Keep final pass/fail driven by the final review state; do not fabricate findings.
4. Add a multi-round fixture proving retro reports the local round count, findings, blocking counts, and fix history.

Scope: `skills/sdw-retro/scripts/retro.cjs`, `skills/sdw-retro/references/retro_protocol.md`, `tests/sdw_retro*.test.cjs`.


### Design Intent

Establish deterministic architectural standards, test criteria, and automated verification boundaries for fix(sdw-retro): aggregate local Step 7 code-review rounds and findings.

## Implementation Plan

### Prior Work Sweep

Reviewed existing workspace implementations and tracker references prior to specification formulation.

### Steps

1. Author the Area 1 prose and Area 2 brief from the Acceptance sketch below, keeping normative criteria only in Area 2.
   Done when: `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>` passes after refine authoring.
2. Replace the Acceptance sketch with EARS criteria under ## Acceptance Criteria.
   Done when: authoring validation passes with the authored criteria in place.

Exact files and symbols: skills/sdw-spec/scripts/validate_spec.cjs `validate()`, skills/sdw-spec/scripts/spec_creator.cjs `synthesizeCanonicalSpec()`, skills/sdw-spec/references/spec_standard.md section 3.

Invariants & Edge Cases: cover producers, consumers, ordering keys, legacy data, and multi-attempt sequences in the sections below, or state n/a because <reason> where a topic does not apply.
Negative scenarios: cover failing and rejected cases under ## Validation & Observation Notes below.
Validation commands:

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>`

## Acceptance sketch


## Acceptance Criteria

## Invariants & Edge Cases

<!-- sdw-spec-import-scaffold: replace each prompt below with filled facts, or state n/a because <reason> -->
- Producers: name every known producer of each touched field, symbol, or state file (including other skills), or state `n/a because ...` when none applies.
- Consumers: name every known consumer of each touched field, symbol, or state file (including other skills), or state `n/a because ...` when none applies.
- Ordering keys: name the ordering keys selection logic depends on (timestamps, mtimes, sequence fields) and how ties or stale values are handled, or state `n/a because ...`.
- Legacy data: describe legacy on-disk data written before this change and how it is read or handled, or state `n/a because ...`.
- Multi-attempt and failure-after-success sequences: describe multi-attempt sequences, failure after success/completion, and read-only inputs, or state `n/a because ...`.

## Notes

- Imported from github as item #350.
- All helper scripts and tooling anchors must use Node.js CommonJS (.cjs) using standard library modules only.
- Adhere strictly to the 3-Tier skill authoring standard and EARS acceptance criteria conventions.

## Out of Scope

| Feature | Reason |
|---------|--------|
| Unrelated architecture refactoring | Scope is strictly bounded to the requirements of 00219-us-350-fix-sdw-retro-aggregate-local-st |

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

## Memory Reconciliation

- Consulted: name the memory traps consulted while authoring this specification, or state `n/a because <reason>` when none applies.
- Fixed by this spec: name each consulted trap this specification fixes and will forget at delivery on run evidence, or state `n/a because <reason>` when none applies.
- Not fixed: name each consulted trap this specification does not fix, or state `n/a because <reason>` when none applies.
