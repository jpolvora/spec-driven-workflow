---
id: "600"
slug: 00600-us-600-feat-sdw-rules-adopt-missing-kar
title: "feat(sdw-rules): adopt missing Karpathy guidelines (reproduce-first, impossible-scenario handling, refactor baseline)"
source: github
sourceIssue: 600
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/600
type: feature
priority: high
status: implemented
specDate: 2027-01-02
---
# feat(sdw-rules): adopt missing Karpathy guidelines (reproduce-first, impossible-scenario handling, refactor baseline)

Goal: Fold the genuine remaining gaps from Andrej Karpathy's coding guidelines (MIT, multica-ai/andrej-karpathy-skills) into `sdw-rules` itself — compressing Directive 4 & 6 in `skills/sdw-rules/SKILL.md` (net-zero, ≤ 80 lines) and adding detailed anti-pattern entries and `step -> verify: <check>` task-prompt templates in `skills/sdw-rules/references/anti_patterns.md`.
Why: `sdw-rules` already covers planning, simplicity, surgical changes, and goal-driven checks, but lacks explicit clauses for (1) no error handling for contract-excluded impossible scenarios, (2) reproduce-first bugfixes (gated on `enableTestingFeatures: true`), (3) green refactor baselines before/after, (4) task-to-goal phrasing templates, and (5) caution-over-speed with trivial-task judgment.
User-visible change: Agents loading `sdw-rules` follow the tightened Directives 4 and 6 and can consult `references/anti_patterns.md` for impossible-scenario vs. boundary rules, fix-without-reproduction anti-patterns, and `step -> verify:` prompt templates, with MIT attribution retained.
Scope: `skills/sdw-rules/SKILL.md`, `skills/sdw-rules/references/anti_patterns.md`, and nested `await t.test(...)` regression subtests in `tests/sdw_rules.test.cjs`.
Out of scope: Creating a standalone `karpathy-guidelines` skill, altering the 20-skill catalog, weakening existing Directives 1–12, or changing `sdw-run` pipeline gates.
Human-owned decisions: Settled via grilling on 2027-01-02 — (1) compress Directive 4 & 6 in `SKILL.md` (net-zero, stay ≤ 80 lines) + place details in `references/anti_patterns.md`, (2) reproduce-first applies only when `enableTestingFeatures: true` (manual/CLI verify otherwise) and new failing reproduction tests are allowed under Directive 8 (only existing assertions stay immutable), (3) place `step -> verify: <check>` task-prompt templates in `skills/sdw-rules/references/anti_patterns.md`.

## Implementation Plan

### Design Intent

Tighten Directives 4 and 6 inside `skills/sdw-rules/SKILL.md` without exceeding the 80-line budget or weakening Directives 1–12, placing detailed anti-pattern guidance, boundary distinctions, and `step -> verify:` prompt templates in `skills/sdw-rules/references/anti_patterns.md`.

### Prior Work Sweep

`skills/sdw-rules/SKILL.md` is currently 79 lines (hard budget ≤ 80 lines enforced by `sdw-rules doctor`). `skills/sdw-rules/references/anti_patterns.md` holds anti-pattern entries matching symptom/why/directive shape.

### Steps

1. In `skills/sdw-rules/SKILL.md`, compress Directive 4 to add the no-impossible-scenario-error-handling clause (pointing to `references/anti_patterns.md` for boundary rules) and compress Directive 6 to add reproduce-first (when `enableTestingFeatures: true`; manual/CLI verify otherwise; new failing repro test allowed under Directive 8), green refactor baseline before/after, and caution-over-speed with trivial-task judgment — staying net-zero at ≤ 80 lines total.
   Done when: `wc -l skills/sdw-rules/SKILL.md` is ≤ 80 and `sdw-rules doctor` exits `0`.
2. In `skills/sdw-rules/references/anti_patterns.md`, add entries matching existing structure for (a) impossible-scenario defensive handling vs. genuine boundary validation, (b) fix-without-reproduction (noting `enableTestingFeatures: true` gating and Directive 8 compatibility for new failing repro tests), (c) missing green refactor baseline, (d) caution-over-speed / trivial-task judgment, and (e) `step -> verify: <check>` task-to-goal prompt templates with MIT attribution to Andrej Karpathy's coding guidelines.
   Done when: Every settled gap and template is documented cleanly with MIT attribution.
3. Add nested `await t.test(...)` regression subtests in `tests/sdw_rules.test.cjs` verifying the line budget, Directive 4 impossible-scenario clause, Directive 6 reproduce-first/refactor-baseline clauses, and `anti_patterns.md` entries.
   Done when: `node --test tests/sdw_rules.test.cjs` passes and `conformance_tests.cjs audit --check` exits `0`.

Exact files and symbols: `skills/sdw-rules/SKILL.md`, `skills/sdw-rules/references/anti_patterns.md`, `tests/sdw_rules.test.cjs`.

## Acceptance Criteria

- AC1: When `sdw-rules/SKILL.md` is audited, the system shall remain within the 80-line budget (`sdw-rules doctor` exits `0`) while Directive 4 forbids error handling for contract-excluded impossible scenarios and references the boundary distinction.
- AC2: When `sdw-rules/SKILL.md` is read, the system shall require in Directive 6 reproduce-first for bugfixes when `enableTestingFeatures: true` (allowing new failing reproduction tests while keeping existing assertions immutable under Directive 8, and using manual/CLI verification otherwise) plus a green baseline before/after for refactors.
- AC3: When `skills/sdw-rules/references/anti_patterns.md` is read, the system shall document impossible-scenario vs. boundary handling, fix-without-reproduction, refactor-baseline verification, caution-over-speed with trivial-task judgment, and `step -> verify: <check>` prompt templates with MIT attribution.

## Invariants & Edge Cases

- Producers: Maintainers author `skills/sdw-rules/SKILL.md` and `references/anti_patterns.md` (AC1, AC2, AC3).
- Consumers: All SDW skills and dispatched agents reference `sdw-rules` (AC1, AC2).
- Ordering keys: Existing Directive numbering 1–12 stays intact (AC1, AC2).
- Legacy data: Existing `anti_patterns.md` sections remain preserved (AC3).
- Multi-attempt and failure-after-success sequences: `sdw-rules doctor` remains pure and deterministic across repeated runs (AC1).

## Notes

- Imported from github as item #600; settled grilling decisions recorded on #600 on 2027-01-02.
- Zero runtime npm dependencies; prompt/doc change only.

## Out of Scope

| Feature | Reason |
|---------|--------|
| Standalone `karpathy-guidelines` skill | Duplicates Directives 1–6 and churns catalog |
| Weakening Directives 1–12 | Non-negotiable product rules |

## Assumptions & Open Questions

| Assumption | Chosen default | Rationale | Confirmed |
|------------|----------------|-----------|-----------|
| Placement | Compress `SKILL.md` (≤ 80) + detail in `anti_patterns.md` | Settled via grilling | y |
| `enableTestingFeatures: false` | Manual/CLI verify instead of mandatory test file | Settled via grilling | y |
| Template location | `sdw-rules/references/anti_patterns.md` | Settled via grilling | y |

## Definition of Ready (DoR)

| Readiness Item | Requirement | Verification Method |
|----------------|-------------|---------------------|
| Specification schema | YAML frontmatter and EARS criteria valid | Run `validate_spec.cjs --mode=authoring` |
| Budget & rules gate | `sdw-rules/SKILL.md` ≤ 80 lines | Run `sdw_rules.cjs doctor` |

## Validation & Observation Notes

### Telemetry & Observable Signals

- `sdw-rules doctor` exits `0` with `sdw-rules/SKILL.md` ≤ 80 lines.

### Negative & Failing Test Scenarios

- Any change pushing `skills/sdw-rules/SKILL.md` above 80 lines fails `sdw-rules doctor` (AC1).

### Validation commands

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00600-us-600-feat-sdw-rules-adopt-missing-kar.md`
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`
- `node --test tests/sdw_rules.test.cjs`
- `node skills/sdw-run/scripts/conformance_tests.cjs audit --check`

## Memory Reconciliation

- Consulted: `sdw-memory` checked; `sdw-rules/SKILL.md` is at 79/80 lines.
- Fixed by this spec: n/a because no tracked trap matches Karpathy guidelines adoption.
- Not fixed: n/a because no related trap was left unaddressed.
