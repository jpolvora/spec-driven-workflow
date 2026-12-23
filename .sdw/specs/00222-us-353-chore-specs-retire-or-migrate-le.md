---
id: "353"
slug: 00222-us-353-chore-specs-retire-or-migrate-le
title: "chore(specs): retire or migrate legacy spec-invalid and spec-unregistered doctor findings"
source: github
sourceIssue: 353
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/353
type: feature
status: draft
specDate: 2026-12-23
---

# chore(specs): retire or migrate legacy spec-invalid and spec-unregistered doctor findings

Goal: Deliver chore(specs): retire or migrate legacy spec-invalid and spec-unregistered doctor findings as described in this specification.
Why: chore(specs): retire or migrate legacy spec-invalid and spec-unregistered doctor findings needs a clear specification that a reviewer can decide on quickly.
User-visible change: Reviewers read the human prose first; implementers follow the Implementation Plan below.
Scope: The work described in ## Description and the Implementation Plan steps below.
Out of scope: topics outside 00222-us-353-chore-specs-retire-or-migrate-le.
Human-owned decisions: Confirm the scope boundaries and any open questions marked for a human decision below.

## Description

# chore(specs): retire or migrate legacy spec-invalid and spec-unregistered doctor findings

## Goal

`sdw-doctor check` shall exit 0 on the canonical repository by resolving the legacy specification debt or applying an explicit, documented policy for historical specs.

## Evidence (run 00218)

- Run: `run-1798023891108-00218-feat-sdw-yolo-add-sdw-yolo-workflow-skip`; task-7 evidence and judge notes repeatedly had to explain `sdw-doctor check` exiting 1 for unrelated legacy findings.
- Current tree `node skills/sdw-doctor/scripts/sdw_doctor.cjs check --json` exits 1 with `spec-invalid: 163` (legacy specs in `00001-00175`) and `spec-unregistered: 6` (`00140-00148`); skills and workspace config are clean and there are 0 findings on new specs such as 00218.
- `tests/sdw_doctor.test.cjs` currently tolerates only pre-change `spec-invalid` errors as known debt.

## Expected change

1. Decide and document whether legacy specs are migrated/rewritten, archived out of active validation, or explicitly exempted with a bounded allowlist and dated rationale.
2. Make `sdw-doctor check` exit 0 on the repository's intended canonical state without weakening validation for current specs.
3. Update `.sdw/specs/index.specs.md` and doctor tests/spec references accordingly; do not rewrite delivered specification history silently.

Scope: `skills/sdw-doctor/scripts/sdw_doctor.cjs` (only if policy requires), specs/index/tests as appropriate.


### Design Intent

Establish deterministic architectural standards, test criteria, and automated verification boundaries for chore(specs): retire or migrate legacy spec-invalid and spec-unregistered doctor findings.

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

- Imported from github as item #353.
- All helper scripts and tooling anchors must use Node.js CommonJS (.cjs) using standard library modules only.
- Adhere strictly to the 3-Tier skill authoring standard and EARS acceptance criteria conventions.

## Out of Scope

| Feature | Reason |
|---------|--------|
| Unrelated architecture refactoring | Scope is strictly bounded to the requirements of 00222-us-353-chore-specs-retire-or-migrate-le |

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
