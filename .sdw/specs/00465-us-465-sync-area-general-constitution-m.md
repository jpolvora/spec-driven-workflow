---
id: "465"
slug: 00465-us-465-sync-area-general-constitution-m
title: "Sync area-general constitution marker and prose so sdw_project check clears general drift"
source: github
sourceIssue: 465
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/465
type: feature
status: implemented
specDate: 2026-12-27
---
# Sync area-general constitution marker and prose so sdw_project check clears general drift

**Goal:** Advance `.sdw/specs/constitution/area-general.md` `synthesized-through` marker and current-state prose to cover the newest folded general-area specifications (currently through ledger order 225, spec `00449`) so `node skills/sdw-project/scripts/sdw_project.cjs check --root .` no longer reports `drift: stale area prose: general`.

**Why:** Post-merge watch-verify probing of PR #460 (spec `00449`, merge `a016ede2`) found that `node skills/sdw-project/scripts/sdw_project.cjs check --root .` exits `1` with `drift: stale area prose: general` (and a separate `drift: stale area prose: sdw-batch` tracked by issue #451). `.sdw/specs/constitution.md` ledger order 225 folds spec `00449` into area `general` (and orders 221-224 also belong to general), but `.sdw/specs/constitution/area-general.md` still has `<!-- synthesized-through: 219 -->`. The drift check computes the highest ledger order for the area and flags the area when the marker is lower, so the general-area marker/prose is stale.

**User-visible change:** Maintainers running the constitution check see no general-area drift after the companion `sdw-batch` drift fix (#451), and the general area's synthesized state matches the folded ledger.

**Scope:** `.sdw/specs/constitution/area-general.md` agent-state marker and any stale current-state prose it exposes, plus regenerated `docs/constitution.html` if its rendering changes.

**Out of scope:** The `sdw-batch` area drift tracked by #451, historical specification files, and domain behavior outside the constitution's general-area summary.

**Human-owned decisions:** None - set the marker to at least the highest folded ledger order for area `general` and keep generated site output in sync.

## Implementation Plan

### Prior Work Sweep

Inspected merged tree `a016ede2`: `.sdw/specs/constitution.md` rows 221-225 are area `general` (including new row 225 for `00449`), `.sdw/specs/constitution/area-general.md` has `<!-- synthesized-through: 219 -->`, and `node skills/sdw-project/scripts/sdw_project.cjs check --root .` reports `drift: stale area prose: general` and `drift: stale area prose: sdw-batch`. Read the drift logic in `skills/sdw-project/scripts/sdw_project.cjs` (lines 1917-1932). Queried SDW memory: no conflicting spec or trap.

### Ordered Steps

1. Update the `synthesized-through` marker in `.sdw/specs/constitution/area-general.md` from `219` to the highest ledger order folded into area `general` (currently `225`) and refresh any stale general-current-state prose reported by the check.
   - Done when: `sdw_project check --root .` output contains no `drift: stale area prose: general` finding.
2. If the generated site output changes, regenerate `docs/constitution.html` with `node scripts/build-site.cjs` and confirm the second run is idempotent.
   - Done when: site tests pass and the generated output is stable.

### Exact Files and Symbols

- `.sdw/specs/constitution/area-general.md` (`synthesized-through` marker, general current-state prose)
- `docs/constitution.html` (only if regenerated content changes)

### Acceptance Criteria

- AC1: When `node skills/sdw-project/scripts/sdw_project.cjs check --root .` runs, the system shall emit no `drift: stale area prose: general` finding.
- AC2: When the general-area agent-state block is read, the system shall record a `synthesized-through` marker at least as high as the highest ledger order folded into area `general` (currently 225).
- AC3: When `node --test tests/sdw_site.test.cjs tests/sdw_site_interactions.test.cjs` and `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>` run, the system shall pass with exit code `0` (full `sdw_project check` exit `0` also depends on issue #451 clearing `sdw-batch` drift).

## Invariants & Edge Cases

- **Producers & consumers:** `.sdw/specs/constitution.md` and area files are read by `sdw_project check`; `scripts/build-site.cjs` renders the constitution page from them.
- **Ordering keys:** The marker must be greater than or equal to the highest ledger order assigned to area `general` (currently 225 for `00449`).
- **Legacy data:** Other area markers and historical specification records remain unchanged except the separate `sdw-batch` fix (#451).
- **Multi-attempt/failure-after-success sequences:** Re-running `build-site.cjs` is idempotent and repeated `sdw_project check` reports no new drift.

### Negative scenarios

- NS1 (AC1): A general marker below the highest general ledger order must still produce `drift: stale area prose: general`.
- NS2 (AC2): Advancing the marker without keeping generated constitution output fresh must fail site freshness/site tests when rendering changes.
- NS3 (AC3): Site tests, authoring validation, or doctor failing must block delivery.

### Validation commands

- `node skills/sdw-project/scripts/sdw_project.cjs check --root .`
- `node scripts/build-site.cjs`
- `node --test tests/sdw_site.test.cjs tests/sdw_site_interactions.test.cjs`
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>`
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`

## Memory Reconciliation

- Consulted: SDW memory query during watch-verify returned no conflicting records; evidence captured from merged tree `a016ede2` and isolated `sdw_project check` probe.
- Fixed by this spec: n/a (newly filed watch-verify follow-up issue).
- Not fixed: n/a.
