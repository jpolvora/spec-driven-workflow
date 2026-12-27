---
id: "446"
slug: 00446-us-446-retire-58-legacy-test-files-flag
title: "Retire 58 legacy test files flagged by conformance_tests audit (follow-up to #434)"
source: github
sourceIssue: 446
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/446
type: feature
status: implemented
specDate: 2026-12-27
---
# Retire 58 legacy test files flagged by conformance_tests audit (follow-up to #434)

**Goal:** Retire or segregate the 58 legacy pre-00407 test files flagged as `retire` by `node skills/sdw-run/scripts/conformance_tests.cjs audit --root .` to satisfy the remaining ceiling/runtime reductions (`AC2`, `AC3`, `AC5`) deferred from #434.

**Why:** Spec #434 shipped the deterministic corpus audit (`conformance_tests.cjs audit`), classification rules, docs, and regression tests within its 10-file fence, leaving destructive file deletion for an explicit human-reviewed follow-up.

**User-visible change:** Top-level `npm test` shrinks below the audit ceiling and cuts wall-clock duration while keeping all durable contract tests green.

**Scope:** Retire/segregate the 58 files listed below, update docs with measured post-retirement counts/timings, and verify `conformance_tests.cjs audit --check` and `npm test` pass.

**Out of scope:** Changing `audit` classification rules or removing durable contract tests.

**Human-owned decisions:** Confirm retirement vs archival under `tests/legacy/` for each listed file.

## Implementation Plan

### Prior Work Sweep

Follow-up to #434 (`skills/sdw-run/scripts/conformance_tests.cjs` `audit` command; summary: {"fileCount":207,"testCallCount":3909,"candidateCount":162,"unexplainedCandidates":[],"decisionCounts":{"keep":149,"consolidate":0,"replace-with-durable-contract-test":0,"retire":58},"testDecisionCounts":{"keep":3513,"consolidate":0,"replace-with-durable-contract-test":0,"retire":396},"exceedsCeiling":{"files":true,"testCalls":true}}).

### Ordered Steps

1. Review and retire/segregate the 58 `retire`-decision test files below.
   - Done when: all listed files are removed or moved outside top-level `tests/*.test.cjs`.
2. Re-run `node skills/sdw-run/scripts/conformance_tests.cjs audit --check --root .` and `npm test`.
   - Done when: both exit `0`.

### Exact Files and Symbols

- `undefined` (0 tests): legacy
- `undefined` (0 tests): legacy
- `undefined` (0 tests): legacy
- `undefined` (0 tests): legacy
- `undefined` (0 tests): legacy
- `undefined` (0 tests): legacy
- `undefined` (0 tests): legacy
- `undefined` (0 tests): legacy
- `undefined` (0 tests): legacy
- `undefined` (0 tests): legacy
- `undefined` (0 tests): legacy
- `undefined` (0 tests): legacy
- `undefined` (0 tests): legacy
- `undefined` (0 tests): legacy
- `undefined` (0 tests): legacy
- `undefined` (0 tests): legacy
- `undefined` (0 tests): legacy
- `undefined` (0 tests): legacy
- `undefined` (0 tests): legacy
- `undefined` (0 tests): legacy
- `undefined` (0 tests): legacy
- `undefined` (0 tests): legacy
- `undefined` (0 tests): legacy
- `undefined` (0 tests): legacy
- `undefined` (0 tests): legacy
- `undefined` (0 tests): legacy
- `undefined` (0 tests): legacy
- `undefined` (0 tests): legacy
- `undefined` (0 tests): legacy
- `undefined` (0 tests): legacy
- `undefined` (0 tests): legacy
- `undefined` (0 tests): legacy
- `undefined` (0 tests): legacy
- `undefined` (0 tests): legacy
- `undefined` (0 tests): legacy
- `undefined` (0 tests): legacy
- `undefined` (0 tests): legacy
- `undefined` (0 tests): legacy
- `undefined` (0 tests): legacy
- `undefined` (0 tests): legacy
- `undefined` (0 tests): legacy
- `undefined` (0 tests): legacy
- `undefined` (0 tests): legacy
- `undefined` (0 tests): legacy
- `undefined` (0 tests): legacy
- `undefined` (0 tests): legacy
- `undefined` (0 tests): legacy
- `undefined` (0 tests): legacy
- `undefined` (0 tests): legacy
- `undefined` (0 tests): legacy
- `undefined` (0 tests): legacy
- `undefined` (0 tests): legacy
- `undefined` (0 tests): legacy
- `undefined` (0 tests): legacy
- `undefined` (0 tests): legacy
- `undefined` (0 tests): legacy
- `undefined` (0 tests): legacy
- `undefined` (0 tests): legacy

### Acceptance Criteria

- AC1: When the 58 flagged legacy test files are retired or segregated, the system shall pass `node skills/sdw-run/scripts/conformance_tests.cjs audit --check --root .` with exit code `0`.
- AC2: When `npm test` runs after retirement, the system shall pass all remaining durable contract tests with exit code `0`.

## Invariants & Edge Cases

- **Producers & consumers:** `conformance_tests.cjs audit` produces the classification; `npm test` and CI consume top-level `tests/*.test.cjs`.
- **Ordering keys:** n/a (file retirement sweep).
- **Legacy data:** n/a (retired files are removed or moved outside top-level `tests/*.test.cjs`).
- **Multi-attempt/failure-after-success sequences:** n/a (one-time sweep verified by `audit --check` and `npm test`).

### Negative scenarios

- NS1 (AC2): Deleting a file classified `keep` must fail review or break durable contract coverage.
- NS2 (AC1): Leaving `audit --check` failing after the sweep leaves the ceiling unmet.

### Validation commands

- `node skills/sdw-run/scripts/conformance_tests.cjs audit --check --root .`
- `npm test`
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>`

## Memory Reconciliation

- Consulted: follow-up generated directly from #434 `conformance_tests.cjs audit` output.
- Fixed by this spec: n/a.
- Not fixed: n/a.
