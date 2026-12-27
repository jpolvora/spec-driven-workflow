---
id: "430"
slug: 00430-us-430-enforce-risk-traceability-valida
title: "Enforce risk traceability validation on unlabelled tracker draft specs"
source: github
sourceIssue: 430
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/430
type: feature
status: implemented
specDate: 2026-12-27
---
# Enforce risk traceability validation on unlabelled tracker draft specs

**Goal:** Remove the NS/INV-label precondition from `riskTraceabilityApplicable` in `skills/sdw-spec/scripts/validate_spec.cjs` so draft and awaiting-approval tracker specifications with unmapped negative scenarios or testable invariants fail authoring validation with `negative-unmapped`/`invariant-unmapped` even when no bullet carries an `NS<n>` or `INV<n>` prefix.

**Why:** Post-merge `sdw-watch-verify` probing of PR #428 (spec `00420`, merge `d1b781ad`) confirmed `validate_spec.cjs` only runs risk traceability when `riskTraceabilityApplicable(fm, risks)` sees at least one bullet containing `NS<n>`/`INV<n>`. A draft tracker fixture with only an unlabelled unmapped negative scenario and inert invariant topic bullets returns `ok: true` with zero findings. Copying existing spec `00418` and changing its status from `implemented` to `draft` also validates with `ok: true` despite its unmapped negative scenario bullets, bypassing AC1/AC2 of spec `00420`.

**User-visible change:** Any draft or awaiting-approval tracker spec with an unmapped negative scenario or testable invariant fails authoring validation regardless of whether the author remembered to add NS/INV prefix labels.

**Scope:** Update `riskTraceabilityApplicable` (and related comments) in `skills/sdw-spec/scripts/validate_spec.cjs` and add regression tests for unlabelled risks in `tests/sdw_spec_dual_layer_areas.test.cjs`.

**Out of scope:** Frozen ready-to-implement/implemented specs, task prompt rendering, evidence validation, and judge/reviewer behavior outside authoring validation.

**Human-owned decisions:** None — keep the existing draft/awaiting tracker scoping and frozen-spec exemption; remove only the NS/INV label precondition.

## Implementation Plan

### Prior Work Sweep

Inspected `skills/sdw-spec/scripts/validate_spec.cjs` (`parseRiskBullets`, `riskTraceabilityApplicable`, `riskTraceabilityFindings`, `validate`) and `tests/sdw_spec_dual_layer_areas.test.cjs` AC1/AC2 tests. Confirmed the current applicability check requires `risks.some((risk) => /\b(?:NS|INV)\d+\b/.test(risk.bullet))`; the AC1 unmapped-negative test only engages the gate because its invariant fixture includes `INV1`. Probed in an isolated `/tmp` archive at `d1b781ad`: an unlabelled draft fixture and a draft copy of spec `00418` both returned `ok: true` with no `negative-unmapped`/`invariant-unmapped` errors. Queried memory through `sdw-memory`: no conflicting spec or trap.

### Ordered Steps

1. Update `skills/sdw-spec/scripts/validate_spec.cjs` `riskTraceabilityApplicable` so any draft/awaiting tracker spec with parsed risk bullets (negative scenarios or testable invariants) engages `riskTraceabilityFindings` without requiring NS/INV bullet labels; keep implemented/ready-to-implement/abandoned specs frozen and keep invariant topic bullets exempt.
   - Done when: unlabelled unmapped negative scenarios and invariants fail validation, while topic-only/n-a-because/frozen specs keep existing behavior.

2. Extend `tests/sdw_spec_dual_layer_areas.test.cjs` with unlabelled-negative and unlabelled-invariant draft fixtures that have no NS/INV label anywhere, and retain the frozen-spec test.
   - Done when: `node --test tests/sdw_spec_dual_layer_areas.test.cjs` passes with the new regressions.

### Exact Files and Symbols

- `skills/sdw-spec/scripts/validate_spec.cjs` (`riskTraceabilityApplicable`, `riskTraceabilityFindings`, `parseRiskBullets`)
- `tests/sdw_spec_dual_layer_areas.test.cjs`

### Acceptance Criteria

- AC1: When a draft or awaiting-approval tracker specification contains an unlabelled negative scenario bullet with no `AC<n>` reference or `waived because <reason>` marker, the authoring validator shall fail with `negative-unmapped` naming the bullet.
- AC2: When a draft or awaiting-approval tracker specification contains an unlabelled testable invariant bullet with no `AC<n>` reference or `waived because <reason>` marker, the authoring validator shall fail with `invariant-unmapped` naming the bullet.
- AC3: The system shall keep `implemented`, `ready-to-implement`, and `abandoned` specs outside the new risk traceability gate and keep `n/a because <reason>` and waived bullets valid.
- AC4: When `node --test tests/sdw_spec_dual_layer_areas.test.cjs` is run, the system shall pass with regression coverage for unlabelled draft specs.

## Invariants & Edge Cases

- **Producers & consumers:** `riskTraceabilityApplicable` gates `riskTraceabilityFindings`; spec authors and `sdw-spec validate`/`sdw-run` Step 1 consume its errors.
- **Ordering keys:** risk ids remain NS1.../INV1... in document order; structural invariant topic bullets stay exempt.
- **Legacy data:** frozen implemented/ready-to-implement/abandoned specs remain valid in authoring mode; existing specs with no risks or `n/a because` sections are unaffected.
- **Multi-attempt/failure-after-success sequences:** validation is stateless and repeated runs report identical `negative-unmapped`/`invariant-unmapped` findings.

### Negative scenarios

- NS1 (AC1): A draft tracker spec with only unlabelled negative scenarios and no NS/INV labels must not pass silently.
- NS2 (AC2): A draft tracker spec with only unlabelled testable invariants and no NS/INV labels must not pass silently.
- NS3 (AC3): A ready-to-implement spec with unmapped risk bullets must still validate in authoring mode.
- NS4 (AC4): Existing AC-mapped and waived fixtures must keep validating without new findings.

### Validation commands

- `node --test tests/sdw_spec_dual_layer_areas.test.cjs`
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>`
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`

## Memory Reconciliation

- Consulted: `sdw-memory.cjs query` during watch-verify returned no conflicting trap/spec; evidence captured from isolated `/tmp` validation of merge `d1b781ad`.
- Fixed by this spec: n/a (newly filed watch-verify follow-up issue).
- Not fixed: n/a.
