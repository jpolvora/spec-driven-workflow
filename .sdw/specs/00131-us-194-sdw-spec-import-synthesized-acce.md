---
id: "194"
slug: 00131-us-194-sdw-spec-import-synthesized-acce
title: "sdw-spec import: synthesized acceptance criteria are malformed EARS from checklist text"
source: github
sourceIssue: 194
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/194
type: feature
status: awaiting-approval
specDate: 2026-12-13
---
# Specification — sdw-spec import: synthesized acceptance criteria are malformed EARS from checklist text

## Description

Retro candidate RETRO-003 (observed during spec 00127 import of issue #188, 2026-12-13; candidate validated with validate_candidates.cjs).

## Evidence
- `skills/sdw-spec/scripts/spec_creator.cjs` line 78: the imported-AC builder returns `` `The system shall ${cleanedAction}` `` from raw checklist text.
- Spec 00127's imported scaffold produced ACs such as "The system shall baseline table reproduced with a documented, rerunnable method..." and "The system shall candidate F gated by prototype or desk check: ..." — noun-phrase checklist items forced into EARS shall-form, requiring a full manual AC rewrite before authoring validation could pass on content grounds.

## Impact
Every tracker import starts with unusable ACs: maintainers must rewrite all of them by hand, and the broken grammar obscures which checklist items were actually accepted criteria. It also normalizes bypassing the scaffold instead of grilling it.

## Proposed fix
- Import should emit well-formed EARS ACs (detect verb-first criteria; wrap noun-phrase checklist items in a proper shall-clause) or explicitly flag synthesized ACs as scaffold requiring grilling, rather than presenting them as valid ACs.
- Add spec_creator/import tests with noun-phrase and verb-phrase checklist fixtures asserting validator-clean EARS output (or explicit scaffold flags).

## Acceptance sketch
- Imported spec for a checklist-style issue validates in authoring mode without manual AC grammar repair, or carries clearly flagged scaffold ACs that validation warns about.
- Existing import tests pass.

### Design Intent

Establish deterministic architectural standards, test criteria, and automated verification boundaries for sdw-spec import: synthesized acceptance criteria are malformed EARS from checklist text.

### Prior Work Sweep

Reviewed existing workspace implementations and tracker references prior to specification formulation.

## Acceptance Criteria

- AC1: When sdw-spec import synthesizes acceptance criteria from checklist text, the system shall ensure every emitted criterion opens with an operative verb or carries an explicit scaffold-grilling flag, and shall repair a verbless or noun-phrase response by inserting an operative verb.
- AC2: When a non-EARS checklist item is a noun phrase, or opens with a verb whose noun-phrase and imperative readings cannot be told apart, the system shall insert an operative verb before the item and flag ambiguous items as scaffold requiring grilling, never concatenating the raw item after the shall prefix.
- AC3: The system shall pass authoring validation for imported specifications whose issue bodies use acceptance-sketch checklists, emitting only criteria that match a documented EARS pattern.

## Invariants & Edge Cases

- Producers: acceptance-criteria synthesis in `skills/sdw-spec/scripts/spec_creator.cjs` (the shall-clause builder and the import fallback) produces imported AC text.
- Consumers: `validate_spec.cjs` EARS patterns gate the output; the grilling protocol consumes flagged scaffold ACs; `sdw-run` Step 5 judges per-criterion verdicts against the final AC ids.
- Ordering keys: acceptance criteria keep checklist order; no timestamp, mtime, or sequence-field selection changes.
- Legacy data: previously imported specs with manually rewritten ACs (00127, 00129-00132) are unaffected; the generator change is forward-only for new imports and new specifications.
- Multi-attempt and failure-after-success sequences: re-import and re-synthesis are deterministic for identical checklist input; failure-after-success is `n/a because` synthesis writes a new spec file and records no completion state.
- Invariants touched (retro hint): Imported acceptance criteria must validate in authoring mode or be explicitly flagged as scaffold
- Known consumers (retro hint): sdw_spec.cjs import and new synthesis paths
- Known consumers (retro hint): validate_spec.cjs EARS patterns

## Notes

- Imported from github as item #194.
- All helper scripts and tooling anchors must use Node.js CommonJS (.cjs) using standard library modules only.
- Adhere strictly to the 3-Tier skill authoring standard and EARS acceptance criteria conventions.
- Execution (maintainer order 2026-12-13): delivered through the sdw-batch queue over specs 00129-00132 in order; the version bump is included in the next release after the batch merges.

## Out of Scope

| Feature | Reason |
|---------|--------|
| Unrelated architecture refactoring | Scope is strictly bounded to the requirements of 00131-us-194-sdw-spec-import-synthesized-acce |

## Assumptions & Open Questions

| Assumption | Chosen default | Rationale | Confirmed |
|------------|----------------|-----------|-----------|
| Workspace directory standards | Follow canonical .sdw workspace guidelines | Consistent developer ergonomics across projects | y |

## Definition of Ready (DoR)

| Readiness Item | Requirement | Verification Method |
|----------------|-------------|---------------------|
| Specification schema | YAML frontmatter and EARS acceptance criteria valid | Run validate_spec.cjs in authoring mode |
| Directory layout | Target workspace directories exist and are writable | File system check |

## Validation & Observation Notes

### Telemetry & Observable Signals

- Deterministic command execution logs and structured console progress reports.
- Non-zero exit codes returned upon validation or verification failures.

### Negative & Failing Test Scenarios

- Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
