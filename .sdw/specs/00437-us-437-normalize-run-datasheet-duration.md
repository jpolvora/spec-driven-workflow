---
id: "437"
slug: 00437-us-437-normalize-run-datasheet-duration
title: "Normalize Run datasheet duration rounding to avoid 1m 60s"
source: github
sourceIssue: 437
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/437
type: feature
status: implemented
specDate: 2026-12-27
---
# Normalize Run datasheet duration rounding to avoid 1m 60s

**Goal:** Make `formatDatasheetDuration` in `sdw-ship-pr` carry rounded seconds into minutes so durations near a minute boundary never render an invalid `60s` component such as `1m 60s`.

**Why:** Post-merge `sdw-watch-verify` probing of PR #435 (spec `00427`, merge `c32a7367`) confirmed that `formatDatasheetDuration` computes minutes with `Math.floor(ms / 60000)` and seconds with `Math.round((ms % 60000) / 1000)`. For a step duration of 119999 ms rendered in an isolated `/tmp` fixture, the Run datasheet row shows `| 4 | implementation | completed | 1m 60s | ...`. Any duration in the 119.5s-119.999s window and equivalent minute boundaries produces the malformed `N m 60s` output.

**User-visible change:** Reviewers see normalized, readable Run datasheet timings such as `2m 0s` or `1m 59.999s` instead of `1m 60s`.

**Scope:** `formatDatasheetDuration` in `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs` and boundary tests in `tests/sdw_ship_pr_run_datasheet.test.cjs`.

**Out of scope:** Changing datasheet content, fields, privacy allowlist, total-duration semantics from other issues, gate behavior, or unrelated PR body sections.

**Human-owned decisions:** None — carry rounded seconds into minutes (for example 119999 ms renders `2m 0s`) and keep existing formatting for sub-minute and exact-minute values.

## Implementation Plan

### Prior Work Sweep

Inspected `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs` at merge `c32a7367` (`formatDatasheetDuration` and its callers in `buildRunDatasheetLines`) and `tests/sdw_ship_pr_run_datasheet.test.cjs`. Ran the focused datasheet suite (pass), spec authoring validation (9 ACs pass), and an isolated Node probe with a 119999 ms step duration; confirmed output `1m 60s`. Queried memory through SDW memory: no conflicting spec or trap.

### Ordered Steps

1. Update `formatDatasheetDuration` in `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs` to round total seconds first or carry a 60-second remainder into minutes so no rendered duration contains `60s`.
   - Done when: boundary durations render valid normalized minute/second forms and existing simple cases stay unchanged.

2. Add focused boundary tests in `tests/sdw_ship_pr_run_datasheet.test.cjs` for `119499`, `119500`, `119999`, `60000`, `3599999`, and sub-minute values. Do not change unrelated datasheet formatting contracts.
   - Done when: the focused datasheet suite passes with the new boundary cases.

### Exact Files and Symbols

- `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs` (`formatDatasheetDuration`)
- `tests/sdw_ship_pr_run_datasheet.test.cjs`

### Acceptance Criteria

- AC1: When a duration in milliseconds rounds to 60 seconds in the remainder, the system shall carry it into the minute component so no rendered duration contains `60s` (for example 119999 ms shall render `2m 0s`).
- AC2: The system shall preserve existing formatting for durations under 60 seconds, exact minutes (`60000` ms renders `1m 0s`), and normal minute-plus-second values.
- AC3: When `node --test tests/sdw_ship_pr_run_datasheet.test.cjs` is run, the system shall pass with regression coverage for the boundary values.

## Invariants & Edge Cases

- **Producers & consumers:** `formatDatasheetDuration` produces display strings for step and total durations in the Run datasheet; reviewers consume the PR body.
- **Ordering keys:** n/a (pure duration formatting).
- **Legacy data:** Existing run states with normal timestamps keep readable formatting; missing or negative durations still render `n/a`.
- **Multi-attempt/failure-after-success sequences:** formatting is pure and deterministic; repeated rendering yields identical output.

### Negative scenarios

- NS1 (AC1): A 119999 ms duration must not render `1m 60s`.
- NS2 (AC2): Exact 60000 ms must still render `1m 0s`, and 500 ms must still render `500ms`.
- NS3 (AC3): A missing or negative duration must still render `n/a`, and the focused test suite must fail on a `60s` regression.

### Validation commands

- `node --test tests/sdw_ship_pr_run_datasheet.test.cjs`
- `node --test tests/sdw_ship_pr.test.cjs`
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>`

## Memory Reconciliation

- Consulted: SDW memory query during watch-verify returned no conflicting records; evidence captured from isolated probe of PR #435 at merge `c32a7367`.
- Fixed by this spec: n/a (newly filed watch-verify follow-up issue).
- Not fixed: n/a.
