---
id: "505"
slug: 00505-us-505-fix-tests-replace-brittle-exact
title: "fix(tests): Replace brittle exact synthesized-through equality checks in sdw_site_interactions.test.cjs with monotonic lower-bound checks"
source: github
sourceIssue: 505
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/505
priority: high
type: feature
status: implemented
specDate: 2026-12-28
---
# fix(tests): Replace brittle exact synthesized-through equality checks in sdw_site_interactions.test.cjs with monotonic lower-bound checks

**Priority:** high

**Goal:** Replace the exact substring assertions `<!-- synthesized-through: 247 -->` and `<!-- synthesized-through: 248 -->` in `tests/sdw_site_interactions.test.cjs` with parsed monotonic lower-bound assertions (`>= 247` for `area-general.md` and `>= 248` for `area-sdw-batch.md`) so future constitution folds do not break `npm test`.

**Why:** Post-merge `sdw-watch-verify` probing of PR #503 (spec `00501`, merge `5eef302af1f3221f065c3f7833927f2cef9c8ac5`) reproduced a guaranteed future CI failure in `tests/sdw_site_interactions.test.cjs` lines 912 and 918 (introduced across PR #502 and PR #503). The test asserts `areaGeneralText.includes('<!-- synthesized-through: 247 -->')` and `areaBatchText.includes('<!-- synthesized-through: 248 -->')`. In an isolated `/tmp` copy of commit `5eef302af1f3221f065c3f7833927f2cef9c8ac5`, advancing those markers to `249` and `250` passes `node skills/sdw-project/scripts/sdw_project.cjs check --root .` cleanly (`constitution check passed`), yet `node --test tests/sdw_site_interactions.test.cjs` fails immediately with `AssertionError [ERR_ASSERTION]: CR-001: area-general synthesized-through must advance to 247`. The very next specification folded into either `general` or `sdw-batch` will advance those monotonic markers and break `npm test`.

**User-visible change:** `npm test` and `tests/sdw_site_interactions.test.cjs` remain green as subsequent specifications fold into `.sdw/specs/constitution/area-general.md` and `.sdw/specs/constitution/area-sdw-batch.md`, while still failing if a marker regresses below `247` / `248` or is missing.

**Scope:**
- `tests/sdw_site_interactions.test.cjs` (lines 910–919 inside test `00500 AC6/NS5: offline repo validators exit 0 and fail closed (exit 1) on invalid fixtures`, plus a focused unit/fixture assertion verifying markers `> 247` / `> 248` pass and `< 247` / `< 248` or missing markers fail).

**Out of scope:**
- Changing `.sdw/specs/constitution.md`, `.sdw/specs/constitution/area-general.md`, `.sdw/specs/constitution/area-sdw-batch.md`, or `skills/sdw-project/scripts/sdw_project.cjs`.
- Changing any other assertions in `tests/sdw_site_interactions.test.cjs`.

**Human-owned decisions:**
- None; preserve the CR-001 regression coverage as a monotonic lower bound (`>= 247` and `>= 248`) while keeping `sdw_project.cjs check --root .` as the authoritative drift check.

## Implementation Plan

### Prior Work Sweep

Inspected issue #505 (goal, reproduction in an isolated `/tmp` copy of `5eef302` advancing markers to `249`/`250`, scope limited to `tests/sdw_site_interactions.test.cjs`, AC1-AC3, INV1-INV2, NS1-NS2, validation commands); `tests/sdw_site_interactions.test.cjs` lines 900-925 (exact `includes('<!-- synthesized-through: 247 -->')` at line 912 and `includes('<!-- synthesized-through: 248 -->')` at line 918 inside test `00500 AC6/NS5`); `.sdw/specs/constitution/area-general.md` and `area-sdw-batch.md` markers; `skills/sdw-project/scripts/sdw_project.cjs` (`check --root .` passes with advanced markers). Queried SDW memory (`memo search "step7 adversarial probes constitution gate synthesized-through"`): no matching records. Confirmed the fix is test-only and must respect the 00434 corpus ceiling (no new top-level test file).

### Files & Symbols

- `tests/sdw_site_interactions.test.cjs` (test `00500 AC6/NS5: offline repo validators exit 0 and fail closed (exit 1) on invalid fixtures`, lines 900–925; add a small local helper `parseSynthesizedThrough(text)` or regex match `<!--\s*synthesized-through:\s*(\d+)\s*-->` and assert `Number(match[1]) >= 247` and `Number(match[1]) >= 248`).

### Steps

1. **Replace exact-equality marker checks with monotonic lower-bound checks in `tests/sdw_site_interactions.test.cjs`.**
   Parse the integer from `<!-- synthesized-through: (\d+) -->` in `.sdw/specs/constitution/area-general.md` and `.sdw/specs/constitution/area-sdw-batch.md`, asserting a valid numeric marker exists and is `>= 247` for `area-general.md` and `>= 248` for `area-sdw-batch.md`.
   - Done when: `tests/sdw_site_interactions.test.cjs` no longer uses exact string equality `includes('<!-- synthesized-through: 247 -->')` or `includes('<!-- synthesized-through: 248 -->')`.

2. **Add boundary assertions for marker comparison.**
   Verify in `tests/sdw_site_interactions.test.cjs` (using pure helper checks or in-memory strings, without adding new test files under the 00434 corpus ceiling) that markers `249` / `250` satisfy the monotonic check while regressed markers (`246` / `247`) or missing markers fail.
   - Done when: both higher-marker acceptance and lower/missing-marker rejection are explicitly covered.

3. **Run validation suite.**
   Run `node --test tests/sdw_site_interactions.test.cjs`, `node skills/sdw-project/scripts/sdw_project.cjs check --root .`, and `npm test`.
   - Done when: all checks exit `0`.

### Acceptance Criteria

- AC1: WHEN `.sdw/specs/constitution/area-general.md` carries a `<!-- synthesized-through: N -->` marker with `N >= 247` and `.sdw/specs/constitution/area-sdw-batch.md` carries `N >= 248`, THE `00500 AC6/NS5` test in `tests/sdw_site_interactions.test.cjs` SHALL pass without requiring exact equality to `247` or `248`.
- AC2: WHEN a `synthesized-through` marker in `area-general.md` is missing, non-numeric, or `< 247`, OR in `area-sdw-batch.md` is missing, non-numeric, or `< 248`, THE marker check SHALL fail with a clear assertion message.
- AC3: WHEN `node --test tests/sdw_site_interactions.test.cjs` and `npm test` execute, THE suite SHALL pass with exit code `0` and respect the 00434 corpus ceiling.

## Invariants & Edge Cases

- INV1 (AC1, AC2): `constitution.md` ledger rows `247` (`00500`) and `248` (`00501`) remain immutable historical entries, whereas area `synthesized-through` comments advance monotonically whenever newer specs fold into those areas.
- INV2 (AC3): No new top-level test file is created; the fix stays surgical inside `tests/sdw_site_interactions.test.cjs`.
- **Producers & consumers:** `sdw-project` constitution folds produce the `synthesized-through` markers in `area-general.md` / `area-sdw-batch.md`; `tests/sdw_site_interactions.test.cjs` consumes them; `sdw_project.cjs check --root .` remains the authoritative drift consumer. (AC1, AC2)
- **Ordering keys:** lower bounds stay `>= 247` (general) and `>= 248` (sdw-batch) regardless of how far markers later advance; ledger order numbers `247`/`248` never change. (AC1)
- **Legacy data:** existing exact-equality assertions at lines 912/918 are replaced in place; no constitution files, ledger rows, or `sdw_project.cjs` behavior change. (AC3)
- **Multi-attempt and failure-after-success sequences:** markers `249`/`250` pass (NS1) while regressed `246`/`247` or missing markers fail closed (NS2) on every subsequent run. (AC1, AC2)

### Negative scenarios

- NS1 (AC1): Advancing `area-general.md` to `<!-- synthesized-through: 249 -->` and `area-sdw-batch.md` to `<!-- synthesized-through: 250 -->` MUST NOT fail `tests/sdw_site_interactions.test.cjs`.
- NS2 (AC2): Regressing `area-general.md` to `<!-- synthesized-through: 246 -->`, regressing `area-sdw-batch.md` to `<!-- synthesized-through: 247 -->`, or omitting the marker comment MUST fail the marker assertion.

### Validation

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>`
- `node --test tests/sdw_site_interactions.test.cjs`
- `node skills/sdw-project/scripts/sdw_project.cjs check --root .`
- `npm test`

## Memory Reconciliation

- Consulted: `memo search "step7 adversarial probes constitution gate synthesized-through"` returned no matching records; `memo bootstrap` showed no active traps for this area.
- Fixed by this spec: n/a because this is a newly imported bugfix issue (#505) replacing brittle exact marker checks with monotonic lower bounds.
- Not fixed: `.sdw/specs/constitution.md` ledger, area files, and `skills/sdw-project/scripts/sdw_project.cjs` remain unchanged by design.
