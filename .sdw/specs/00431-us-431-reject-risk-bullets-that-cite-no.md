---
id: "431"
slug: 00431-us-431-reject-risk-bullets-that-cite-no
title: "Reject risk bullets that cite nonexistent acceptance-criteria ids"
source: github
sourceIssue: 431
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/431
type: feature
status: implemented
specDate: 2026-12-27
---
# Reject risk bullets that cite nonexistent acceptance-criteria ids

**Goal:** Validate that every `AC<n>` id referenced by a negative scenario or testable invariant bullet exists in the specification's declared acceptance criteria, failing authoring validation with a named error instead of silently detaching the risk obligation from tasks and evidence.

**Why:** Post-merge `sdw-watch-verify` probing of PR #428 (spec `00420`, merge `d1b781ad`) found that `parseRiskBullets`/`riskTraceabilityFindings` accept any syntactically valid `AC<n>` token without checking it against the spec's AC list. An isolated `/tmp` fixture with only `AC1` declared and negative scenario `- NS1 (AC99): risk tied to missing AC.` validated `ok: true`; `parseRiskObligations` then returned `NS1` with `acIds: ['AC99']`, while generated DAG tasks covered only `AC1` and carried no `riskObligations`, so task prompts and `task finish` riskEvidence never required NS1. In turbo runs where judge/review are skipped, a dangling-AC risk bullet can bypass the new risk gates entirely.

**User-visible change:** Spec authors get a fail-closed validation error naming the bullet and unknown AC id whenever a negative scenario or invariant cites an AC id that does not exist in the specification.

**Scope:** Add declared-AC resolution to risk traceability findings in `skills/sdw-spec/scripts/validate_spec.cjs`, document the rule in `skills/sdw-spec/references/spec_standard.md`, and add regression tests in `tests/sdw_spec_dual_layer_areas.test.cjs` plus task-obligation coverage where needed.

**Out of scope:** Workflow gates beyond authoring validation, task prompt layout, evidence schema, and judge/reviewer scoring changes.

**Human-owned decisions:** None — require every cited `AC<n>` id to resolve to a declared acceptance criterion; keep existing `negative-unmapped`/`invariant-unmapped` errors for bullets with no AC reference or waiver.

## Implementation Plan

### Prior Work Sweep

Inspected `skills/sdw-spec/scripts/validate_spec.cjs` (`parseRiskBullets`, `riskTraceabilityFindings`, `canonicalFindingsFromSplit`, `validate`), `skills/sdw-run/scripts/dag_planner.cjs` (`parseRiskObligations`, `risksForAcs`), and `tests/sdw_spec_dual_layer_areas.test.cjs` AC1/AC2 fixtures. Confirmed `riskTraceabilityFindings` checks only `risk.acIds.length === 0` and never compares `risk.acIds` with declared AC ids; `parseRiskObligations` and DAG task attachment then filter by AC overlap, dropping risks whose cited AC does not exist. Probed in an isolated `/tmp` archive at `d1b781ad`: validator accepted `NS1 (AC99)`, `parseRiskObligations` returned `acIds: ['AC99']`, and generated tasks for `AC1` had no `riskObligations`. Queried memory through `sdw-memory`: no conflicting spec or trap.

### Ordered Steps

1. Update `skills/sdw-spec/scripts/validate_spec.cjs` risk validation to compare each bullet's extracted `AC<n>` ids against the declared acceptance-criteria ids (`AC1..ACn` parsed from the spec); fail closed with a deterministic error naming the bullet and each unknown AC id, while preserving `negative-unmapped`/`invariant-unmapped` for bullets with no AC reference.
   - Done when: a draft tracker spec citing only an unknown AC id fails validation; valid AC-mapped bullets and waived bullets still pass.

2. Document the declared-AC resolution requirement in `skills/sdw-spec/references/spec_standard.md` and add tests in `tests/sdw_spec_dual_layer_areas.test.cjs` for unknown negative-scenario AC ids, unknown invariant AC ids, mixed valid+unknown ids, and valid mapped bullets.
   - Done when: `node --test tests/sdw_spec_dual_layer_areas.test.cjs` passes with the new regressions.

### Exact Files and Symbols

- `skills/sdw-spec/scripts/validate_spec.cjs` (`parseRiskBullets`, `riskTraceabilityFindings`, `validate`)
- `skills/sdw-spec/references/spec_standard.md`
- `tests/sdw_spec_dual_layer_areas.test.cjs`

### Acceptance Criteria

- AC1: When a negative scenario bullet cites an `AC<n>` id not declared in the specification's acceptance criteria, the authoring validator shall fail closed with an error naming the bullet and unknown AC id.
- AC2: When a testable invariant bullet cites an `AC<n>` id not declared in the specification's acceptance criteria, the authoring validator shall fail closed with an error naming the bullet and unknown AC id.
- AC3: When a bullet cites both declared and undeclared AC ids, the validator shall fail closed naming the undeclared id instead of accepting the bullet as mapped.
- AC4: The system shall keep bullets with at least one declared AC id, `waived because <reason>` bullets, and `n/a because <reason>` invariant sections valid.
- AC5: When `node --test tests/sdw_spec_dual_layer_areas.test.cjs` is run, the system shall pass with regression coverage for unknown and mixed AC references.

## Invariants & Edge Cases

- **Producers & consumers:** `validate_spec.cjs` produces declared-AC validation findings; spec authors, `sdw-run` Step 1, prompt/evidence risk-obligation mapping, and judge/reviewer risk lists consume only valid specs.
- **Ordering keys:** risk ids remain deterministic in document order; declared AC parsing follows acceptance-criteria order.
- **Legacy data:** frozen implemented/ready-to-implement/abandoned specs stay outside the hard draft gate; existing valid specs with AC-mapped/waived bullets remain valid.
- **Multi-attempt/failure-after-success sequences:** validation is stateless; correcting an unknown AC reference to a declared AC id makes the same spec pass without side effects.

### Negative scenarios

- NS1 (AC1): `- NS1 (AC99): risk` with only AC1 declared must fail validation and name AC99.
- NS2 (AC2): an invariant bullet citing AC99 must fail validation and name AC99.
- NS3 (AC3): a bullet citing both AC1 and AC99 must fail instead of accepting AC1 as sufficient.
- NS4 (AC4): an AC1-mapped bullet and a waived-because bullet must continue to validate cleanly.
- NS5 (AC5): the focused dual-layer validation suite must pass with the new cases.

### Validation commands

- `node --test tests/sdw_spec_dual_layer_areas.test.cjs`
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>`
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`

## Memory Reconciliation

- Consulted: `sdw-memory.cjs query` during watch-verify returned no conflicting trap/spec; evidence captured from isolated `/tmp` validation and DAG planning at merge `d1b781ad`.
- Fixed by this spec: n/a (newly filed watch-verify follow-up issue).
- Not fixed: n/a.
