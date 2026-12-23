---
id: "351"
slug: 00220-us-351-fix-sdw-run-prevent-duplicate-st
title: "fix(sdw-run): prevent duplicate Step 7 review round records and overwritten reports"
source: github
sourceIssue: 351
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/351
type: feature
status: draft
specDate: 2026-12-23
---

# fix(sdw-run): prevent duplicate Step 7 review round records and overwritten reports

Goal: Deliver fix(sdw-run): prevent duplicate Step 7 review round records and overwritten reports as described in this specification.
Why: fix(sdw-run): prevent duplicate Step 7 review round records and overwritten reports needs a clear specification that a reviewer can decide on quickly.
User-visible change: Reviewers read the human prose first; implementers follow the Implementation Plan below.
Scope: The work described in ## Description and the Implementation Plan steps below.
Out of scope: topics outside 00220-us-351-fix-sdw-run-prevent-duplicate-st.
Human-owned decisions: Confirm the scope boundaries and any open questions marked for a human decision below.

## Description

# fix(sdw-run): prevent duplicate Step 7 review round records and overwritten round reports

## Goal

Step 7 shall record at most one entry per local review round and shall not overwrite an earlier round's report artifact when a review round is retried or resumed.

## Evidence (run 00218)

- Run: `run-1798023891108-00218-feat-sdw-yolo-add-sdw-yo`, spec `00218-feat-sdw-yolo-add-sdw-yolo-workflow-skip`.
- In `.sdw/state/run-1798023891108-00218-feat-sdw-yolo-add-sdw-yo.state.json`, `steps.7.output.codeReview.rounds[4]` and `rounds[5]` both have `round: 5` and both reference the same `reportFile`: `.sdw/state/00218-feat-sdw-yolo-add-sdw-yolo-workflow-skip/run-1798023891108-00218-feat-sdw-yolo-add-sdw-yo/step-7-review-round-5.report.json`.
- The current report file contains only the second entry's finding (`option-propagation-dropped-test-isolation`); the first entry's findings (`ignored-scan-options` blocking, `incomplete-intent-negation-guard` info) survive only inside state JSON. The later round is `round: 6`, and `codeReview.round` is 6 while `rounds.length` is 7.
- Monitor timeline shows `run_failed` at `12:08:43Z` and `run_paused` at `12:34:54Z` during the Step 7 loop (after fix round 4 commit `ce282d8c`), so retry/resume is a likely trigger but root cause is not proven from available logs.

## Expected change

1. Enforce the invariant that each round number appears at most once in `codeReview.rounds`, or version retry artifacts separately instead of reusing the same report path.
2. Ensure review-fix round advancement and any resume/retry path cannot append a duplicate round entry or overwrite an existing round report.
3. Add regression coverage for interrupted/resumed/retried Step 7 review submissions and verify sandbox promotion and retro still read the latest report correctly.

Scope: `skills/sdw-run/scripts/sdw_run.cjs`, `skills/sdw-run/scripts/review_evaluator.cjs`, related review tests.


### Design Intent

Establish deterministic architectural standards, test criteria, and automated verification boundaries for fix(sdw-run): prevent duplicate Step 7 review round records and overwritten reports.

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

- Imported from github as item #351.
- All helper scripts and tooling anchors must use Node.js CommonJS (.cjs) using standard library modules only.
- Adhere strictly to the 3-Tier skill authoring standard and EARS acceptance criteria conventions.

## Out of Scope

| Feature | Reason |
|---------|--------|
| Unrelated architecture refactoring | Scope is strictly bounded to the requirements of 00220-us-351-fix-sdw-run-prevent-duplicate-st |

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
