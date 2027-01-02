---
id: "595"
slug: 00595-us-595-fix-sdw-ship-pr-sdw-project-auto
title: "fix(sdw-ship-pr,sdw-project): automate or surface stale constitution area prose before Step 8 push"
source: github
sourceIssue: 595
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/595
type: feature
status: implemented
specDate: 2027-01-02
---
# fix(sdw-ship-pr,sdw-project): automate or surface stale constitution area prose before Step 8 push

Goal: Surface stale constitution area prose immediately when `sdw-project update` folds a specification into an area whose `synthesized-through` marker falls behind the highest ledger order, so callers learn the exact area file and marker before Step 8 push fails.
Why: During `batch-1798848272047`, Step 8 (`sdw-ship-pr`) failed the constitution gate four times (`00580`, `00582`, `00584`, `00586`) with `drift: stale area prose: <area>` only after implementation and commit were finished.
User-visible change: `sdw-project update` emits an actionable remediation line naming each stale area file, its current `synthesized-through` value, and the target ledger order whenever updating leaves an area behind, without silently rewriting agent-authored prose.
Scope: `skills/sdw-project/scripts/sdw_project.cjs` `cmdUpdate()` stale-prose reporting and regression tests as nested `await t.test(...)` subtests in `tests/sdw_project_constitution_core.test.cjs`.
Out of scope: Automatically synthesizing or rewriting human prose inside `agent-state` blocks, relaxing the `sdw-project check` drift rule, or bypassing the `sdw-ship-pr` constitution gate.
Human-owned decisions: Keep `sdw-project update` non-destructive for agent prose while surfacing actionable remediation hints immediately at update time.

## Implementation Plan

### Prior Work Sweep

Inspected `skills/sdw-project/scripts/sdw_project.cjs`: `cmdUpdate()` (lines 1006–1060+) already detects `missingAreas` (`current-state-missing: <area>`) and `cmdCheck()` (lines 1967–1985) already computes `highestOrderByArea` and flags `stale area prose: ${area}` when `through < highest`. `cmdUpdate()` currently emits no hint when a target area's `synthesized-through` marker lags behind the folded ledger order.

### Steps

1. Inspect `cmdUpdate()` and the existing `highestOrderByArea` / `synthesizedThrough()` helpers in `skills/sdw-project/scripts/sdw_project.cjs` to reuse the same stale-detection logic without duplicating parsing rules.
   Done when: A shared helper or direct reuse computes stale areas (`area`, relative file path, `through`, `highest`) for `cmdUpdate()` when `options.spec` is set and when updating all implemented specs.
2. Emit an actionable one-line remediation hint per stale area in `cmdUpdate()` output (and include `staleAreas` in JSON output when supported) naming the exact area file path, current `synthesized-through` value, and new highest ledger order. Do not overwrite or auto-bump the marker or prose inside `agent-state` blocks.
   Done when: Running `sdw-project update --spec <slug>` against a fixture whose target area has `synthesized-through` below the new ledger order prints the remediation hint with the exact file path, current marker, and highest order, and leaves the `agent-state` block byte-identical.
3. Add nested `await t.test(...)` regression subtests inside the existing `sdw-project` test file under `tests/` (never creating a new top-level file or `tests/conformance/` file) covering stale marker hint emission, missing-marker non-emission, and up-to-date marker non-emission.
   Done when: The existing `sdw-project` test suite passes with all new nested subtests green and top-level `tests/` stays at or below the 1,938 `test()` ceiling.

Exact files and symbols: `skills/sdw-project/scripts/sdw_project.cjs` (`cmdUpdate`, `synthesizedThrough`), `tests/sdw_project_constitution_core.test.cjs`.

## Acceptance Criteria

- AC1: When `sdw-project update --spec <slug>` folds a specification into an area whose `agent-state` block carries a `synthesized-through` marker strictly lower than the area's highest ledger order, the system shall emit an actionable remediation message naming the area slug, the area file path, the current `synthesized-through` value, and the target highest ledger order.
- AC2: While emitting a stale-prose remediation hint, the system shall preserve the existing `agent-state` block prose and its `synthesized-through` marker byte-identical.
- AC3: When an area has no `synthesized-through` marker or its marker is greater than or equal to the area's highest ledger order, the system shall emit no stale-prose hint for that area.
- AC4: Where `sdw-project update` runs without `--spec`, the system shall report remediation hints for every area whose `synthesized-through` marker falls below its highest ledger order.

## Invariants & Edge Cases

- Producers: `sdw-project` `cmdUpdate()` writes the ledger and area *Delivered features* tables and reads `synthesizedThrough()` from `agent-state` blocks (AC1, AC2, AC4).
- Consumers: `sdw-project check`, `sdw-run` Step 6/8, and `sdw-ship-pr` constitution gate consume the area files and `synthesized-through` markers without requiring format changes (AC1, AC2, AC3).
- Ordering keys: Area staleness compares the integer `synthesized-through` marker against the maximum finite ledger `order` folded into that area; missing markers never trigger (AC1, AC3, AC4).
- Legacy data: Pre-existing area files without a `synthesized-through` marker continue to pass with no stale hint emitted (AC3).
- Multi-attempt and failure-after-success sequences: Re-running `sdw-project update --spec <slug>` while the marker remains behind repeats the same deterministic hint without mutating the `agent-state` block; once the marker equals or exceeds the highest order, the hint disappears (AC1, AC2, AC3).

## Notes

- Imported from github as item #595.
- Zero runtime npm dependencies; Node.js 22.20+ CommonJS (`.cjs`).
- Keep top-level `tests/` at or below 100 files and 1,938 `test()` calls by adding nested `await t.test(...)` subtests.

## Out of Scope

| Feature | Reason |
|---------|--------|
| Auto-rewriting `agent-state` prose | Prose synthesis belongs to the authoring agent, not deterministic script code |
| Weakening `sdw-project check` | Drift detection must remain fail-closed until prose is refreshed |

## Assumptions & Open Questions

| Assumption | Chosen default | Rationale | Confirmed |
|------------|----------------|-----------|-----------|
| Hint vs auto-bump | Emit actionable hint only | Preserves `sdw-project` guarantee that scripts never fabricate or silently advance `synthesized-through` | y |

## Definition of Ready (DoR)

| Readiness Item | Requirement | Verification Method |
|----------------|-------------|---------------------|
| Specification schema | YAML frontmatter and EARS acceptance criteria valid | Run `validate_spec.cjs --mode=authoring` |
| Regression coverage | Nested subtests in existing `sdw-project` test file | Run `node --test` on the touched test file |

## Validation & Observation Notes

### Telemetry & Observable Signals

- Remediation line names the area slug, area file path, current `synthesized-through` integer, and target highest ledger order.
- JSON output (if requested) remains valid JSON with structured `staleAreas` metadata.

### Negative & Failing Test Scenarios

- Area with a `synthesized-through` marker equal to or greater than the highest ledger order emits no stale-prose hint (AC3).
- Area with no `synthesized-through` marker emits no stale-prose hint (AC3).
- Repeated `sdw-project update` runs never alter `agent-state` prose or bump `synthesized-through` automatically (AC2).

### Validation commands

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00595-us-595-fix-sdw-ship-pr-sdw-project-auto.md`
- `node --test tests/sdw_project*.test.cjs`
- `node skills/sdw-run/scripts/conformance_tests.cjs audit --check`

## Memory Reconciliation

- Consulted: `sdw-memory` query returned constitution area docs and `00090` history; no open trap conflicts with adding non-destructive stale-prose hints to `cmdUpdate()`.
- Fixed by this spec: n/a because no tracked trap entry was specific to `cmdUpdate()` stale-prose hint emission.
- Not fixed: n/a because no related trap was left unaddressed in this scope.
