---
id: "597"
slug: 00597-us-597-fix-sdw-spec-reduce-false-positi
title: "fix(sdw-spec): reduce false positives in validate_spec.cjs area-conflict heuristic"
source: github
sourceIssue: 597
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/597
type: bugfix
status: implemented
specDate: 2027-01-02
---
# fix(sdw-spec): reduce false positives in validate_spec.cjs area-conflict heuristic

Goal: Tighten the `area-conflict` detector in `skills/sdw-spec/scripts/validate_spec.cjs` so prohibition-compatible steps (such as non-trigger tests, reading or running existing files, or honoring a ceiling stated in both areas) stop triggering false-positive authoring errors while genuine Area 1/Area 2 contradictions still fail.
Why: During authoring refinement of `00580`–`00584` in `batch-1798848272047`, `areaConflictFindings()` rejected valid specs merely because an Area 2 step shared three tokens including a generic verb with an Area 1 `Out of scope:` sentence.
User-visible change: Valid dual-layer specs referencing prohibited topics in a compatible way pass `validate_spec.cjs --mode=authoring` cleanly, while contradictory Area 2 steps continue to fail with code `area-conflict`.
Scope: `skills/sdw-spec/scripts/validate_spec.cjs` (`areaConflictFindings`, `conflictTokens`, and negation/compatibility handling) plus nested `await t.test(...)` regression subtests in `tests/sdw_spec_dual_layer_areas.test.cjs`.
Out of scope: Disabling `area-conflict` validation entirely, removing `Out of scope:` checks, or altering any other validation rule code.
Human-owned decisions: Preserve fail-closed detection for real Area 1 prohibitions contradicted by affirmative Area 2 steps.

## Implementation Plan

### Prior Work Sweep

Inspected `skills/sdw-spec/scripts/validate_spec.cjs` lines 686–765:
- `areaConflictFindings(body1, body2)` filters Area 1 lines matching `/\b(?:out of scope|forbidden|must not|shall not|never|do not)\b/i` (excluding descriptive labels `goal`, `why`, `user-visible change`, `scope`).
- For each Area 2 numbered step line without `/\b(?:do not|must not|shall not|never|not)\b/i`, it computes `conflictTokens()` overlap and flags `area-conflict` whenever `overlap.length >= 3 && sharedAction`.
- It does not recognize prefix/adjective negations (`non-trigger`, `non-mutating`, `unrelated`, `unchanged`, `without`, `avoid`, `preserve`, `honor`) or read-only/verification verbs (`run`, `verify`, `assert`, `check`, `inspect`, `read`) when paired with a prohibition about mutating/modifying/altering/increasing.

### Steps

1. Inspect existing `area-conflict` tests in `tests/` to preserve every currently failing real-conflict test case.
   Done when: All existing positive-conflict test cases are identified before editing `validate_spec.cjs`.
2. Tighten `areaConflictFindings()` in `skills/sdw-spec/scripts/validate_spec.cjs` so an Area 2 step is treated as compatible (not a conflict) when it only asserts a negated/non-trigger form (e.g., `non-*`, `unrelated`, `unchanged`, `without`, `no`) or describes staying within/honoring a stated ceiling/cap rather than violating it, while keeping real affirmative contradictions failing with `area-conflict`.
   Done when: The four false-positive patterns from `00580`–`00584` pass `areaConflictFindings()` with zero findings and every existing real-conflict test continues to emit `area-conflict`.
3. Add nested `await t.test(...)` regression subtests inside the existing `sdw-spec` validation test file under `tests/` covering the false-positive compatibility patterns and confirming genuine contradictions still fail with `area-conflict`.
   Done when: All existing and new nested subtests pass and top-level `tests/` stays within the 1,938 `test()` ceiling.

Exact files and symbols: `skills/sdw-spec/scripts/validate_spec.cjs` (`areaConflictFindings`, `conflictTokens`, `ACTION_VERB_BASES`), `tests/sdw_spec_dual_layer_areas.test.cjs`.

## Acceptance Criteria

- AC1: When an Area 2 step references a prohibition-compatible assertion using negation markers such as `non-trigger`, `non-mutating`, `without`, or `unchanged` alongside words from an Area 1 `Out of scope:` line, the system shall not emit an `area-conflict` error.
- AC2: When an Area 2 step states staying within or honoring a ceiling or limit prohibited from increase in Area 1, the system shall not emit an `area-conflict` error.
- AC3: When an Area 2 step only runs or asserts against an existing test file without instructing modification of a file named in an Area 1 modification prohibition, the system shall not emit an `area-conflict` error.
- AC4: While an Area 2 step affirmatively instructs an action contradicted by an Area 1 prohibition (`out of scope`, `forbidden`, `must not`, `shall not`, `never`, `do not`), the system shall still emit an `area-conflict` validation error.

## Invariants & Edge Cases

- Producers: Human and `refine` authors produce canonical dual-layer spec markdown files consumed by `validate_spec.cjs` (AC1, AC2, AC3, AC4).
- Consumers: `sdw-spec validate`, `sdw-spec sync`, `sdw-batch --loop`, and CI doctor consume `area-conflict` findings from `validate_spec.cjs` (AC1, AC2, AC3, AC4).
- Ordering keys: n/a because `areaConflictFindings()` performs stateless line-pair checks in document order with no timestamp or sequence dependency.
- Legacy data: Pre-existing specs that pass authoring validation continue to pass; error code `area-conflict` and its message format stay unchanged (AC4).
- Multi-attempt and failure-after-success sequences: Repeated calls to `validate_spec.cjs --mode=authoring` are pure and deterministic (AC1, AC2, AC3, AC4).

## Notes

- Imported from github as item #597.
- Zero runtime npm dependencies; Node.js 22.20+ CommonJS (`.cjs`).
- Keep top-level `tests/` at or below 100 files and 1,938 `test()` calls by adding nested `await t.test(...)` subtests.

## Out of Scope

| Feature | Reason |
|---------|--------|
| Removing `area-conflict` | Real contradictions between Area 1 and Area 2 must continue to fail validation |
| Rewriting unrelated validation rules | Only `areaConflictFindings()` and its token/compatibility helper are in scope |

## Assumptions & Open Questions

| Assumption | Chosen default | Rationale | Confirmed |
|------------|----------------|-----------|-----------|
| Preserve error code | Keep `area-conflict` unchanged | Downstream tests and tools match on that exact code | y |

## Definition of Ready (DoR)

| Readiness Item | Requirement | Verification Method |
|----------------|-------------|---------------------|
| Specification schema | YAML frontmatter and EARS acceptance criteria valid | Run `validate_spec.cjs --mode=authoring` |
| Regression coverage | Nested subtests in existing `sdw-spec` test file | Run `node --test` on the touched test file |

## Validation & Observation Notes

### Telemetry & Observable Signals

- `validate_spec.cjs --mode=authoring` exits `0` (`PASS`) on valid specs using non-trigger/ceiling-compliance/read-only-test phrasing.
- Exits non-zero with `area-conflict` on genuinely contradictory Area 1 / Area 2 pairs.

### Negative & Failing Test Scenarios

- An Area 1 `Out of scope: modifying legacy parser files` paired with an affirmative Area 2 step `Modify legacy parser files to add fallback` still emits `area-conflict` (AC4).
- An Area 1 `Must not delete existing state records` paired with an affirmative Area 2 step `Delete existing state records before writing` still emits `area-conflict` (AC4).
- An Area 1 `Out of scope: increasing top-level tests/ beyond the 1,938 ceiling` paired with `Keep top-level tests/ at or below the 1,938 ceiling` emits no `area-conflict` (AC2).

### Validation commands

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00597-us-597-fix-sdw-spec-reduce-false-positi.md`
- `node --test tests/sdw_spec*.test.cjs`
- `node skills/sdw-run/scripts/conformance_tests.cjs audit --check`

## Memory Reconciliation

- Consulted: `sdw-memory` query returned no blocking trap for `validate_spec.cjs` `areaConflictFindings`.
- Fixed by this spec: n/a because no tracked trap entry covers `area-conflict` false positives.
- Not fixed: n/a because no related trap was left unaddressed in this scope.
