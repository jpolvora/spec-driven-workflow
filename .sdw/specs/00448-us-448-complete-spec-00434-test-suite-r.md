---
id: "448"
slug: 00448-us-448-complete-spec-00434-test-suite-r
title: "Complete spec 00434 test-suite reduction and segregation so audit --check passes"
source: github
sourceIssue: 448
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/448
type: feature
status: implemented
specDate: 2026-12-27
---
# Complete spec 00434 test-suite reduction and segregation so audit --check passes

**Goal:** Execute the reduction and segregation required by spec 00434 so the top-level product suite has at most 100 files and at most 1,938 `test()` cases, no `retire`-classified legacy files remain under `tests/`, `node skills/sdw-run/scripts/conformance_tests.cjs audit --check` exits `0`, and full `npm test` wall time drops by at least 40% from the 234212 ms baseline (at most 140527 ms).

**Why:** Post-merge watch-verify probing of PR #447 (spec `00434`, merge `4477a366`) confirmed the delivery only added classification and audit code/tests (14 files changed, zero test files deleted) while the corpus stayed at full size:
- Top-level `tests/*.test.cjs` remains 207 files; `conformance_tests.cjs audit --check` exits `1` with `summary.exceedsCeiling = { files: true, testCalls: true }` and audit `testCallCount = 3909`.
- The Node test runner reports 3,235 tests in the same snapshot, still far above the 1,938 ceiling.
- The audit classifies 58 files (396 audit test cases) as `retire`, yet all 58 files still exist and execute under `npm test`.
- `FEATURES.md` and `README.md` record a measured 180192 ms full `npm test` wall time, only 23% below the 234212 ms baseline (required maximum 140527 ms for 40% reduction); an isolated timed `npm test` at the merged commit passed with 348296.5 ms duration (239657 ms in the archive snapshot before `.git` initialization fixed four git-dependent failures), both short of the target.
- The docs also describe "162 legacy candidates dispositioned (149 keep, 58 retire)"; 149 + 58 = 207 file decisions, while the audit's 162 candidate files split into 104 keep and 58 retire.
- The added `tests/sdw_config.test.cjs` assertion only checks zero unexplained candidates and does not assert that the live repository satisfies the file/test-call ceilings, so `npm test` passes while `audit --check` fails.

**User-visible change:** Contributors run a materially smaller, faster top-level product suite with legacy spec-scoped fragments removed after unique durable assertions are preserved, `audit --check` succeeds, and docs report accurate measured counts and runtime.

**Scope:** Deleting or consolidating top-level `tests/*.test.cjs` files and re-homing unique durable assertions into surviving suites; strengthening the ceiling regression assertions; updating measured corpus counts and runtime in `FEATURES.md` and `README.md`.

**Out of scope:** None - no product functionality changes outside this issue's scope.

**Human-owned decisions:** None - meet the agreed 100-file / 1,938-call ceiling and the 40% runtime reduction target, preserving durable coverage for security, gate-record, schema, packaging, site, and conformance behavior.

## Implementation Plan

### Prior Work Sweep

Inspected merge `4477a366` (`git diff --stat 4477a366^1..4477a366`), `skills/sdw-run/scripts/conformance_tests.cjs` (`buildTestCorpusAudit`, `CORPUS_CEILINGS`), `tests/sdw_config.test.cjs`, `tests/sdw_conformance_tests.test.cjs`, `tests/sdw_ship_pr.test.cjs`, `FEATURES.md`, `README.md`, and the live `tests/*.test.cjs` corpus. Ran `audit --check` (exit 1, both ceilings exceeded), counted 207 files and 58 retire-classified files still present, ran focused conformance/config/site tests (pass) and a timed full `npm test` in an isolated git-initialized `/tmp` snapshot (3235 tests, 3232 pass, 3 skipped, 348296.5 ms). Queried memory through SDW memory: no conflicting spec or trap.

### Ordered Steps

1. Work through the 58 `retire`-classified legacy test files and the remaining corpus in reviewable batches: verify unique durable assertions are represented in surviving suites, delete retired files, and consolidate duplicate assertion families until the audit reports at most 100 top-level files and at most 1,938 test cases, with zero top-level files classified `retire`.
   - Done when: `node skills/sdw-run/scripts/conformance_tests.cjs audit --check` exits `0` and no `retire`-classified file remains under top-level `tests/`.

2. Strengthen regression coverage in `tests/sdw_config.test.cjs`, `tests/sdw_conformance_tests.test.cjs`, and `tests/sdw_ship_pr.test.cjs` so the live repository corpus is asserted against both ceilings and `audit --check`; keep durable coverage for security, gate-record, schema, packaging, site, and conformance behavior intact.
   - Done when: focused suites pass and fail if the live corpus exceeds either ceiling.

3. Re-measure full `npm test` wall time and update `FEATURES.md` and `README.md` with the measured file count, test count, accurate candidate disposition totals, and runtime at or below 140527 ms.
   - Done when: docs match audit and runner output and show at least a 40% reduction from 234212 ms.

4. Run all validation commands below.
   - Done when: every validation command exits `0`.

### Exact Files and Symbols

- Top-level `tests/*.test.cjs` (retire, delete, consolidate; re-home unique assertions into surviving suites)
- `skills/sdw-run/scripts/conformance_tests.cjs` (`buildTestCorpusAudit`, `CORPUS_CEILINGS`, `CORPUS_BASELINE`)
- `tests/sdw_config.test.cjs`, `tests/sdw_conformance_tests.test.cjs`, `tests/sdw_ship_pr.test.cjs`
- `FEATURES.md`, `README.md`

### Acceptance Criteria

- AC1: When `node skills/sdw-run/scripts/conformance_tests.cjs audit --check` runs on the repository, the system shall exit `0` with at most 100 top-level `tests/*.test.cjs` files and at most 1,938 identified `test()` cases.
- AC2: When the top-level corpus is classified, the system shall have no file classified `retire` remaining under `tests/`, so the 58 retired legacy files are removed after unique durable assertions are re-homed.
- AC3: When `npm test` runs, the system shall pass with a wall time at least 40% below 234212 ms (at most 140527 ms) while preserving coverage for security, gate-record, schema, packaging, site, and conformance behavior.
- AC4: When `node --test tests/sdw_config.test.cjs tests/sdw_conformance_tests.test.cjs tests/sdw_ship_pr.test.cjs` runs, the system shall pass with regression assertions that the live repository corpus meets both ceilings and `audit --check` exits `0`.
- AC5: When `FEATURES.md` and `README.md` are read after reduction, the system shall report measured top-level file count, test count, candidate disposition totals whose keep and retire parts sum to the reported candidate total, and full `npm test` wall time consistent with audit and runner output, with no stale `~40 seconds` claim.
- AC6: When `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`, `node skills/sdw-config/scripts/sdw_config.cjs check --root .`, the site tests, and `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>` are run, the system shall pass with exit code `0`.

## Invariants & Edge Cases

- **Producers & consumers:** The top-level `tests/*.test.cjs` corpus produces the `npm test`, ship-gate, and CI suite; the corpus audit consumes it to classify files and test cases; `FEATURES.md` and `README.md` report the measured output.
- **Ordering keys:** Files are processed in deterministic path order; unique durable assertions are re-homed before any legacy file is deleted; the audit ordering remains sorted and idempotent.
- **Legacy data:** Historical specifications and run states stay untouched; 162 legacy candidates keep an explicit disposition, and removed tests keep equivalent surviving durable assertions or documented obsolete/duplicate rationale.
- **Multi-attempt/failure-after-success sequences:** Each reduction batch leaves `npm test` passing; rerunning the audit reports stable, idempotent counts and zero `retire` files at completion.

### Negative scenarios

- NS1 (AC1): Leaving 207 files or more than 1,938 test cases must make `audit --check` exit non-zero and fail the regression test.
- NS2 (AC2): A top-level file still classified `retire` must fail the corpus gate.
- NS3 (AC3): `npm test` exceeding 140527 ms or losing a security, schema, packaging, site, or conformance contract must fail delivery validation.
- NS4 (AC4): Tests that pass while the live corpus exceeds a ceiling must fail the focused suite.
- NS5 (AC5): Documentation claims whose keep and retire counts do not sum to the reported candidate total or that contradict measured runtime must fail docs review.
- NS6 (AC6): Doctor, config check, site tests, or authoring validation failing must block delivery.

### Validation commands

- `node skills/sdw-run/scripts/conformance_tests.cjs audit --check`
- `npm test`
- `node --test tests/sdw_config.test.cjs tests/sdw_conformance_tests.test.cjs tests/sdw_ship_pr.test.cjs`
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`
- `node skills/sdw-config/scripts/sdw_config.cjs check --root .`
- `node --test tests/sdw_site.test.cjs tests/sdw_site_interactions.test.cjs`
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>`

## Memory Reconciliation

- Consulted: SDW memory query during watch-verify returned no conflicting records; evidence captured from the merged `4477a366` tree, `audit --check`, timed `npm test`, and focused test runs.
- Fixed by this spec: n/a (newly filed watch-verify follow-up issue).
- Not fixed: n/a.
