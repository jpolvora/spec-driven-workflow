---
id: "281"
slug: 00181-us-281-fix-sdw-spec-emit-the-invariants
title: "fix(sdw-spec): emit the Invariants & Edge Cases scaffold exactly once on import"
source: github
sourceIssue: 281
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/281
type: feature
status: implemented
specDate: 2026-12-17
---
# fix(sdw-spec): emit the Invariants & Edge Cases scaffold exactly once on import

### Goal

Spec import/scaffolding shall emit exactly one `## Invariants & Edge Cases` section, so imported specifications pass authoring validation without a duplicate-heading defect.

### Why

Review of batch item 6 (spec 00166, finding CR-005) found the scaffold emitted twice: `skills/sdw-spec/scripts/spec_creator.cjs` writes the `## Invariants & Edge Cases` section at two code sites (around lines 263 and 287), producing a duplicated heading in generated/imported specs. Duplicate scaffolds break the canonical single-section contract and force manual cleanup on every affected import.

### User-visible change

- Imported/scaffolded specs contain exactly one `## Invariants & Edge Cases` section.

### Scope

Removing the duplicate scaffold emission in spec_creator.cjs and pinning single emission with a regression test.

### Out of scope

Changing scaffold prompt content, invariants-scaffold validation semantics, or import hint lifting.

### Human-owned decisions

No open human-owned decision.

## Implementation Plan

### Prior Work Sweep

Reviewed `skills/sdw-spec/scripts/spec_creator.cjs` scaffold emission sites (around lines 263 and 287), canonical spec structure in `skills/sdw-spec/references/spec_standard.md`, and import-path consumers (`sdw_spec.cjs import`). No tracker item covers the duplicate emission (searched `duplicate Invariants`).

### Evidence (verified in this repository, 2026-12-16)

- `spec_creator.cjs` emits the `## Invariants & Edge Cases` scaffold from two sites (approx. lines 263 and 287), observed as duplicate heading by review finding CR-005 during spec 00166 delivery.
- Canonical specs (for example 00177) carry exactly one such section.

### Ordered steps

1. **Remove the duplicate scaffold emission.** Keep a single emission site in `spec_creator.cjs` producing the section once, preserving scaffold prompt content flagged by `invariants-scaffold` validation until replaced.
   Done when: an imported fixture spec contains exactly one `## Invariants & Edge Cases` heading.

2. **Pin with a regression test.** Add/extend an import/scaffold test asserting exactly one occurrence of the heading in generated output.
   Done when: the new test fails on the old double emission and passes after the fix.

### Exact files and symbols

`skills/sdw-spec/scripts/spec_creator.cjs` (scaffold emission sites), `tests/sdw_spec.test.cjs`, `tests/sdw_spec_import_no_duplicate_ac.test.cjs` (neighboring import pins).

### Acceptance Criteria

- AC1: When a specification is imported or scaffolded, the system shall emit exactly one `## Invariants & Edge Cases` section.
- AC2: The system shall preserve the existing `invariants-scaffold` authoring-validation behavior for the single emitted section.

## Invariants & Edge Cases

- Producers: `spec_creator.cjs` scaffold rendering produces the section; import lifts `invariantsTouched`/`knownConsumers` hints into it.
- Consumers: authoring validator (`invariants-scaffold` check), refine authors replacing scaffold prompts.
- Ordering keys: n/a because scaffold rendering is a single-pass template emission with no ordering keys; one emission site writes the section at its fixed template position, and lifted `invariantsTouched`/`knownConsumers` hints keep their given order inside that single section.
- Legacy data: specifications already imported with a duplicated section keep their on-disk shape until re-imported; the fix changes emission for new imports only, and re-import/update must not append a second section to an existing file.
- Multi-attempt and failure-after-success sequences: a retried import after a partial write still yields exactly one section; a re-import/update after a successful import appends no second section; a failed import that wrote no file leaves nothing to duplicate.

### Negative scenarios

- Import with retro candidate hints: expect hints lifted into the single section once, not duplicated.
- Re-import/update of an existing spec: expect no second section appended.

### Validation

- `node --test tests/sdw_spec.test.cjs tests/sdw_spec_import_no_duplicate_ac.test.cjs` passes under Node 22.
- `npm test` passes with 0 failures.
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/<issue-slug>.md` exits 0 and prints `PASS` for the imported specification.

## Memory Reconciliation

- Consulted: `memo bootstrap` returned 4 active decisions (for example `dual-layer-spec-legacy-compat`, retired by spec 00166, and `refine-model-subq-savant-adequate`) and 0 active traps; `sdw_memory.cjs query "00181 invariants scaffold duplicate spec_creator"` returned the `single-use-abstractions` trap, the sdw-spec product constitution (`area-sdw-spec.md`), and history entries for a prior sdw-spec import duplicate fix (00139) and run 00105. None cover the duplicate `## Invariants & Edge Cases` emission.
- Fixed by this spec: n/a because no consulted trap describes the duplicate scaffold emission in `spec_creator.cjs`.
- Not fixed: n/a because no consulted trap applies.
