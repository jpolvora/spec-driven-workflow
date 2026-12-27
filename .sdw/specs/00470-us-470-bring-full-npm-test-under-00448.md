---
id: "470"
slug: 00470-us-470-bring-full-npm-test-under-00448
title: "Bring full npm test under 00448 runtime ceiling and sync documented timing"
source: github
sourceIssue: 470
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/470
type: feature
status: implemented
specDate: 2026-12-27
---
# Bring full npm test under 00448 runtime ceiling and sync documented timing

**Goal:** Reduce the top-level product test suite wall time so `npm test` completes in at most 140527 ms (at least 40% below the 234212 ms baseline), and update the measured full-suite runtime in `README.md` and `FEATURES.md` to match an actual Node 22 run.

**Why:** Post-merge watch-verify probing of PR #469 (spec `00448`, merge `094998ff`) confirmed AC3 fails in an isolated `/tmp` archive initialized as a git repository with Node `v22.23.5`. Two consecutive `npm test` runs passed with wall times `158277 ms` (runner duration `157685 ms`) and `162674 ms` (runner duration `162103 ms`), both above the spec's maximum `140527 ms`; both reported 2,132 tests, 2,131 pass, 0 fail, 1 skipped. Spec AC3 requires `npm test` wall time at least 40% below 234212 ms (at most 140527 ms). Spec AC5 also requires documented wall time consistent with runner output, but `README.md` line 639 and `FEATURES.md` line 210 claim a latest measured wall time of `123188 ms` (about 123 seconds), which did not reproduce against the merged commit and is inconsistent with the measured runner durations.

**User-visible change:** Contributors get a full product suite that meets the agreed runtime ceiling, and the README/FEATURES timing claims reflect a measured run that passes AC3.

**Scope:** Test-suite performance work needed to bring `npm test` at or below 140527 ms wall time while preserving security, gate-record, schema, packaging, site, and conformance coverage, plus measured runtime updates in `README.md` and `FEATURES.md`.

**Out of scope:** Raising the 140527 ms or 100-file/1938-test-call ceilings, or changing the Node.js 22.20+ requirement.

**Human-owned decisions:** None - meet the existing runtime ceiling without losing durable coverage, then record the measured result.

## Implementation Plan

### Prior Work Sweep

Inspected merged tree `094998ff`: spec validation PASS (6 ACs), `audit --check` exit `0` with 86 files / 1,920 audit test calls / 0 retire, focused tests 324 pass, site tests 118 pass + 1 skipped, doctor and config check pass. Timed two full `npm test` runs in `/tmp/sdw-verify-00448-VfqDmL` with Node `v22.23.5`: 158277 ms wall and 162674 ms wall, both over the 140527 ms AC3 ceiling. Read the timing claims in `README.md` line 639 and `FEATURES.md` line 210. Queried SDW memory: no conflicting spec or trap.

### Ordered Steps

1. Profile the slowest top-level product test files and reduce full-suite wall time below the 140527 ms ceiling while preserving coverage for security, gate-record, schema, packaging, site, and conformance behavior.
   - Done when: two consecutive timed `npm test` runs in an isolated git-initialized archive with Node 22 pass below 140527 ms.
2. Update the measured full `npm test` wall time and passed/skipped counts in `README.md` and `FEATURES.md` to match the verified run, keeping the 86-file / 1,920-test-call audit counts and 53 keep / 0 retire candidate totals consistent.
   - Done when: both docs report the measured runtime and counts and contain no stale timing claim.
3. Run the validation commands below.
   - Done when: every command exits `0`.

### Exact Files and Symbols

- `tests/*.test.cjs` (slow suites to optimize/consolidate without losing coverage)
- `README.md` (line 639 measured runtime and counts)
- `FEATURES.md` (line 210 Fast Execution measured runtime and counts)

### Acceptance Criteria

- AC1: When `npm test` runs on the merged repository with Node 22.20+, the system shall pass with wall time at most 140527 ms and the same preserved coverage areas.
- AC2: When `README.md` and `FEATURES.md` are read, the documented full `npm test` wall time and pass/skip counts shall match a verified measured run.
- AC3: When `node skills/sdw-run/scripts/conformance_tests.cjs audit --check` runs, the system shall still exit `0` with at most 100 top-level files, at most 1938 test calls, and zero `retire`-classified files.
- AC4: When `node --test tests/sdw_config.test.cjs tests/sdw_conformance_tests.test.cjs tests/sdw_ship_pr.test.cjs`, the site tests, `sdw_rules doctor`, and `validate_spec --mode=authoring <spec>` run, the system shall pass with exit code `0`.

## Invariants & Edge Cases

- **Producers & consumers:** `npm test` runs top-level `tests/*.test.cjs`; the corpus audit classifies that corpus; README and FEATURES report measured counts and runtime.
- **Ordering keys:** Optimizations keep deterministic test ordering and audit counts unchanged or lower within ceilings.
- **Legacy data:** Removed or consolidated tests keep equivalent durable coverage; historical specs and run artifacts remain untouched.
- **Multi-attempt/failure-after-success sequences:** Repeated timed runs stay under the ceiling without flakiness, and a failed test still fails the suite and gate.

### Negative scenarios

- NS1 (AC1): A full test run exceeding 140527 ms wall time must fail AC3 verification.
- NS2 (AC2): A documented runtime that does not match a measured run must fail docs review.
- NS3 (AC3): Exceeding the 100-file or 1938-test-call ceiling or leaving a retire file must fail `audit --check`.
- NS4 (AC4): Focused tests, site tests, doctor, or authoring validation failing must block delivery.

### Validation commands

- `npm test`
- `node skills/sdw-run/scripts/conformance_tests.cjs audit --check`
- `node --test tests/sdw_config.test.cjs tests/sdw_conformance_tests.test.cjs tests/sdw_ship_pr.test.cjs`
- `node --test tests/sdw_site.test.cjs tests/sdw_site_interactions.test.cjs`
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>`

## Memory Reconciliation

- Consulted: SDW memory query during watch-verify returned no conflicting records; evidence captured from merged tree `094998ff` and two isolated timed full-suite runs.
- Fixed by this spec: n/a (newly filed watch-verify follow-up issue).
- Not fixed: n/a.
