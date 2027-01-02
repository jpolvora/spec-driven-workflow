---
id: "610"
slug: 00610-us-610-feat-sdw-retro-sdw-monitor-surfa
title: "feat(sdw-retro,sdw-monitor): surface missing monitor-event capture in batch retro"
source: github
sourceIssue: 610
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/610
type: feature
status: implemented
specDate: 2027-01-02
---
# feat(sdw-retro,sdw-monitor): surface missing monitor-event capture in batch retro

Goal: Make `sdw-retro` explicitly signal when no monitor-event capture was configured or provided for an analyzed run/batch, distinguishing "events captured, zero errors" from "no event capture configured/found".
Why: In `batch-1798858874868`, retro reported an empty `events` signal (0 groups, 0 warnings) with no indication that zero event files had been captured or passed, hiding the observability gap.
User-visible change: When `sdw-retro` analyzes a run with no `--events` files and no `retro.events` entries, its output includes an explicit `event_capture_missing` warning naming the expected config key (`retro.events` / `--events`).
Scope: `skills/sdw-retro/scripts/retro.cjs` and nested `await t.test(...)` regression subtests in `tests/sdw_retro_events.test.cjs`.
Out of scope: Auto-discovering unconfigured host log files outside declared paths or changing `sdw-monitor` event emission format.
Human-owned decisions: Keep explicit opt-in event capture while surfacing the missing-capture warning clearly in retro output.

## Implementation Plan

### Prior Work Sweep

`skills/sdw-retro/scripts/retro.cjs` currently produces an empty `events` summary (`groups: []`, `warnings: []`) both when captured ndjson contains zero error events and when no event source was configured or supplied.

### Steps

1. In `skills/sdw-retro/scripts/retro.cjs`, when neither `--events` nor `retro.events` supplies any readable event file, include an explicit warning (e.g. `no event capture configured or provided (set retro.events or pass --events <path>)`) in the retro `events.warnings` array and markdown report section, and mark `events.captureStatus: 'missing'` (vs `'captured'` when at least one readable event file was read).
   Done when: Retro JSON/markdown explicitly distinguishes `'missing'` from `'captured'` with zero errors.
2. Preserve existing event grouping and warning behavior byte-identically when one or more readable ndjson event files are supplied.
   Done when: All existing `tests/sdw_retro_events.test.cjs` assertions stay green.
3. Add nested `await t.test(...)` regression subtests in `tests/sdw_retro_events.test.cjs` covering missing-capture warning (`captureStatus: 'missing'`) and captured-empty-ndjson (`captureStatus: 'captured'`, no missing-capture warning).
   Done when: All new and existing tests pass and `conformance_tests.cjs audit --check` exits `0`.

Exact files and symbols: `skills/sdw-retro/scripts/retro.cjs`, `tests/sdw_retro_events.test.cjs`.

## Acceptance Criteria

- AC1: When `sdw-retro` runs with no `--events` flag and no readable `retro.events` file, the system shall record `events.captureStatus` as `'missing'` and emit an explicit warning naming `retro.events` and `--events`.
- AC2: When `sdw-retro` reads at least one valid ndjson event file that contains zero error events, the system shall record `events.captureStatus` as `'captured'` and emit no missing-capture warning.
- AC3: While reading one or more valid ndjson event files with error events, the system shall preserve existing event grouping behavior unchanged.

## Invariants & Edge Cases

- Producers: `sdw-monitor` `error_event_emitter.cjs` writes optional ndjson event logs; operators configure `retro.events` or `--events` (AC1, AC2, AC3).
- Consumers: `sdw-retro` JSON and markdown reports expose `events.captureStatus` and `events.warnings` (AC1, AC2).
- Ordering keys: Existing event grouping order is unchanged (AC3).
- Legacy data: Existing retro reports without `captureStatus` remain valid historical artifacts (AC1, AC2).
- Multi-attempt and failure-after-success sequences: Repeated retro runs over the same inputs are deterministic and read-only (AC1, AC2, AC3).

## Notes

- Imported from github as item #610.
- Zero runtime npm dependencies; Node.js 22.20+ CommonJS (`.cjs`).

## Out of Scope

| Feature | Reason |
|---------|--------|
| Auto-discovering unconfigured host logs | Preserves declared-path contract |
| Changing ndjson emitter format | Out of scope for retro warning |

## Assumptions & Open Questions

| Assumption | Chosen default | Rationale | Confirmed |
|------------|----------------|-----------|-----------|
| Opt-in capture preserved | Warn in retro rather than silently enabling auto-discovery | Minimal surgical fix respecting existing contract | y |

## Definition of Ready (DoR)

| Readiness Item | Requirement | Verification Method |
|----------------|-------------|---------------------|
| Specification schema | YAML frontmatter and EARS criteria valid | Run `validate_spec.cjs --mode=authoring` |
| Regression coverage | Nested subtests in `tests/sdw_retro_events.test.cjs` | Run `node --test` on touched file |

## Validation & Observation Notes

### Telemetry & Observable Signals

- Retro JSON exposes `events.captureStatus` (`'missing'` or `'captured'`) and warning text naming `retro.events` / `--events`.

### Negative & Failing Test Scenarios

- An empty valid ndjson file yields `captureStatus: 'captured'` and no missing-capture warning (AC2).
- No configured or supplied event files yields `captureStatus: 'missing'` with an explicit warning (AC1).

### Validation commands

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00610-us-610-feat-sdw-retro-sdw-monitor-surfa.md`
- `node --test tests/sdw_retro_events.test.cjs`
- `node skills/sdw-run/scripts/conformance_tests.cjs audit --check`

## Memory Reconciliation

- Consulted: `sdw-memory` query returned no blocking trap for `sdw-retro` event warnings.
- Fixed by this spec: n/a because no tracked trap matches missing event capture warnings.
- Not fixed: n/a because no related trap was left unaddressed.
