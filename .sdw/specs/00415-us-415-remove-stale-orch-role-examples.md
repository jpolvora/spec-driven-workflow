---
id: "415"
slug: 00415-us-415-remove-stale-orch-role-examples
title: "Remove stale orch role examples from sdw-config reference docs"
source: github
sourceIssue: 415
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/415
type: feature
status: implemented
specDate: 2026-12-27
---
# Remove stale orch role examples from sdw-config reference docs

**Goal:** Remove the remaining `"orch"` role entries from JSON examples and tables in `skills/sdw-config/references/config_spec.md` and `skills/sdw-config/references/llm_config_migration.md` so consumer copy-paste configs pass `sdw-config check` after spec `00410` removed `orch`.

**Why:** Isolated `/tmp` `sdw-verify` probing of PR #413 (spec `00410`, commit `ae3da9d3`) confirmed all runtime, schema, and `sdw-run` checks pass, but found 8 stale `"orch"` references remaining in `skills/sdw-config/references/config_spec.md` (lines 557, 568, 579, 590) and `skills/sdw-config/references/llm_config_migration.md` (lines 23, 54, 59, 150). Because `00410` removed `orch` from the schema without a compatibility shim, copying those examples now fails `sdw-config check`.

**User-visible change:** Every JSON recipe in `skills/sdw-config/references/` matches the active 8-role schema (`implement`, `test`, `judge`, `reviewer`, `fixer`, `ship`, `retro`, `refine`) and passes `sdw-config check` cleanly.

**Scope:** Update `skills/sdw-config/references/config_spec.md`, `skills/sdw-config/references/llm_config_migration.md`, and regenerate `docs/index.html` if affected via `node scripts/build-site.cjs`.

**Out of scope:** Changing `llm_config.cjs`, `sdw_config.cjs`, or config schemas (all verified passing in PR #413).

**Human-owned decisions:** None — mechanical doc-drift cleanup discovered by `sdw-watch-verify --auto` on PR #413.

## Implementation Plan

### Prior Work Sweep

Inspected `skills/sdw-config/references/config_spec.md` (generic config and profile example at lines 557-591) and `skills/sdw-config/references/llm_config_migration.md` (role mapping table, profile descriptions, and JSON examples at lines 23, 54, 59, and 150), plus the active 8-role schema in `skills/sdw-config/references/config.schema.json` and `skills/sdw-config/scripts/llm_config.cjs`. Confirmed spec `00410` removed `orch`, leaving 8 stale `"orch"` references in the two reference docs. Queried memory through `sdw-memory`: no existing trap or spec records a conflict with this cleanup.

### Ordered Steps

1. Remove the stale `"orch"` entries from `skills/sdw-config/references/config_spec.md` (lines 557, 568, 579, 590) and `skills/sdw-config/references/llm_config_migration.md` (lines 23, 54, 59, 150), ensuring all recipes reflect the 8 worker roles (`implement`, `test`, `judge`, `reviewer`, `fixer`, `ship`, `retro`, `refine`).
   - Done when: `grep -rn '"orch"' skills/sdw-config/references/` returns zero matches.

2. Run `node scripts/build-site.cjs`, `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`, and the site/config tests to verify zero regressions.
   - Done when: all validation commands exit `0`.

### Exact Files and Symbols

- `skills/sdw-config/references/config_spec.md`
- `skills/sdw-config/references/llm_config_migration.md`
- `docs/index.html` (via `node scripts/build-site.cjs`, if changed)

### Acceptance Criteria

- AC1: The system shall contain zero `"orch"` role entries in `skills/sdw-config/references/config_spec.md` and `skills/sdw-config/references/llm_config_migration.md`.
- AC2: When `node skills/sdw-rules/scripts/sdw_rules.cjs doctor` and `node --test tests/sdw_site.test.cjs tests/sdw_site_interactions.test.cjs` are run, the system shall pass with exit code `0`.

## Invariants & Edge Cases

- **Producers & consumers:** `skills/sdw-config/references/*.md` are consumer-facing reference guides whose JSON examples must conform to `skills/sdw-config/references/config.schema.json`.
- **Ordering keys:** n/a (documentation examples only).
- **Legacy data:** n/a (only active copy-paste recipes updated; historical migration notes may mention `orch` as removed in prose if needed, without invalid JSON keys).
- **Multi-attempt/failure-after-success sequences:** n/a.

### Negative scenarios

- Copy-pasting any JSON snippet from `skills/sdw-config/references/config_spec.md` or `llm_config_migration.md` must not fail `sdw-config check` with an unknown `orch` role error.

### Validation commands

- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`
- `node --test tests/sdw_site.test.cjs tests/sdw_site_interactions.test.cjs`
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>`

## Memory Reconciliation

- Consulted: n/a because this issue was filed automatically by `sdw-watch-verify --auto` from isolated `/tmp` verification of PR #413 (`ae3da9d3`).
- Fixed by this spec: n/a (newly filed doc-drift bugfix issue).
- Not fixed: n/a.
