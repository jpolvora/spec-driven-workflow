---
id: "512"
slug: 00512-us-512-fix-sdw-retro-deduplicate-repeat
title: "fix(sdw-retro): Deduplicate repeated same-round entries in Review Findings"
source: github
sourceIssue: 512
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/512
priority: low
type: feature
status: implemented
specDate: 2026-12-28
---
# fix(sdw-retro): Deduplicate repeated same-round entries in Review Findings

**Priority:** low

**Goal:** Deduplicate repeated review-round finding entries in `sdw-retro`'s `Review Findings` summary when a review round is retried or recorded more than once for the same `(round, id, file, line)` tuple.

**Why:** In `run-1798421686803-00504-us-504-feat-sdw-run-sdw-.retro.md` (lines 64–76), round 5 finding `CR-001` at `skills/sdw-run/scripts/sdw_run.cjs:626` was counted twice (`rounds[4]` and `rounds[5]`), inflating `Total` and `Blocking` from `6` unique findings to `7`.

**User-visible change:** `sdw-retro` reports deduplicated unique review findings (while preserving total recorded round count) and notes how many duplicate retry entries were collapsed when applicable.

**Scope:**
- `skills/sdw-retro/scripts/retro.cjs` (`Review Findings` collector / aggregator over `steps.7.output.codeReview.rounds`).
- Focused regression test in the existing `tests/sdw_retro*.test.cjs` suite covering duplicate same-round retry entries.

**Out of scope:**
- Changing how `sdw-run` stores `codeReview.rounds` history in run state.
- Dropping distinct findings that happen to share an `id` (`CR-001`) across *different* rounds or locations.

**Human-owned decisions:**
- Deduplicate only identical `(round, id, file, line)` tuples; keep distinct findings sharing `CR-001` across separate rounds as separate entries.

## Implementation Plan

### Prior Work Sweep
- `skills/sdw-retro/scripts/retro.cjs` lines 920–976 already aggregate `codeReview.rounds` into `signals.reviewFindings`, computing `total`, `open`, `bySeverity`, `blockingCount`, and `findings[]`.
- `tests/sdw_retro_review_rounds.test.cjs` owns durable regression tests for `codeReview.rounds` extraction (no new top-level test file needed).

### Files & Symbols
- `skills/sdw-retro/scripts/retro.cjs` (review-findings extraction logic, lines 920–976).
- `tests/sdw_retro_review_rounds.test.cjs` (add duplicate-round-entry regression case).

### Steps
1. **Locate review-findings aggregation in `skills/sdw-retro/scripts/retro.cjs`.**
   Inspect how `signals.reviewFindings` iterates `codeReview.rounds` and computes `total`, `open`, `blockingCount`, and `findings[]`.
   - Done when: exact aggregation site and output fields are identified.

2. **Deduplicate findings by `(round, id, file, line)`.**
   Collapse exact duplicate tuples (keeping the latest occurrence's status/metadata) so retried rounds do not double-count the same finding, and adjust `blockingCount` aggregation consistently when a duplicate round entry is collapsed.
   - Done when: duplicate tuples appear once in `findings[]` and `total`/`blockingCount` reflect unique findings.

3. **Add unit test in `tests/sdw_retro_review_rounds.test.cjs`.**
   Cover duplicate same-round retry (`round: 5, CR-001, sdw_run.cjs:626` twice -> counted once) and distinct rounds (`round: 1, CR-001` + `round: 2, CR-001` -> both kept).
   - Done when: `node --test tests/sdw_retro_review_rounds.test.cjs` passes.

### Acceptance Criteria (EARS)
- AC1: When two entries in `codeReview.rounds` carry the same `(round, id, file, line)` finding tuple, the system shall count and emit that finding once in `signals.reviewFindings`.
- AC2: When two entries carry the same finding `id` in different rounds or at different `file` or `line` locations, the system shall preserve both findings separately.

## Invariants & Edge Cases
- INV1: Producers and consumers — `sdw-run` remains the unchanged producer of `codeReview.rounds` (`signals.retries.reviewRounds` stays the raw recorded round count without rewriting history); `retro.cjs` is the read-only consumer emitting deduplicated `signals.reviewFindings` (AC1).
- INV2: Run state JSON files are never mutated by `sdw-retro` (AC1, AC2).
- INV3: Ordering keys — deduplication keys strictly on `(round, id, file, line)` in deterministic round order; null/missing `id`, `file`, or `line` values normalize without collapsing unrelated findings (AC2).
- INV4: Legacy data — legacy round entries lacking `round` fall back to `roundIndex + 1`, and entries lacking `blockingCount` keep existing fallback behavior (AC1, AC2).
- INV5: Multi-attempt/failure-after-success sequences — when the same `(round, id, file, line)` tuple is recorded across retry attempts within one round, the latest occurrence's status/metadata wins without inflating `total` or `blockingCount` (AC1).

### Negative scenarios
- NS1: Two findings with `CR-001` in round 1 (`a.cjs:10`) and round 2 (`a.cjs:10`) must remain counted as `2` (AC2).
- NS2: Two identical round 5 findings (`CR-001`, `sdw_run.cjs:626`) must be counted as `1` (AC1).

### Validation commands
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00512-us-512-fix-sdw-retro-deduplicate-repeat.md`
- `node --test tests/sdw_retro_review_rounds.test.cjs`

## Memory Reconciliation
- Consulted: `sdw-memory` query surfaced `constitution/area-general.md` and prior review-round history (`00162`, `00176`).
- Fixed by this spec: Eliminates double-counted retry entries in `sdw-retro` `Review Findings` totals observed in the `00504` retrospective.
- Not fixed: n/a because `sdw-run` storage of raw `codeReview.rounds` history is intentionally unchanged.
