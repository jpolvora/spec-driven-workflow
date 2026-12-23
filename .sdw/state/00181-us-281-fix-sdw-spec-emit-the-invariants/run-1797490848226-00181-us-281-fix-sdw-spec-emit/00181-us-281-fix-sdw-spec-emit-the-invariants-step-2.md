# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00181-us-281-fix-sdw-spec-emit-the-invariants
- **Run ID:** run-1797490848226-00181-us-281-fix-sdw-spec-emit
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-17T07:00:58.175Z

## Harness Reload

- **Previous Slug:** 00182-us-282-fix-sdw-run-ordered-step-tasks-w
- **Changed Files:**
  - `skills/sdw-run/scripts/evidence_validator.cjs`
  - `skills/sdw-run/scripts/sdw_run.cjs`
- **At Head:** b4ec93fe681b91c61aa6d42df91f396bb14bf48f

## Decision Gaps & Resolutions

| Dimension | Question | Resolution | Source |
|---|---|---|---|
| state_persistence | Where should session state be persisted across runs? | (Recommended) Persist to .sdw/state/{runId}.state.json | Recommended default |

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 3
- **Gaps Resolved:** 1

## Technical Blueprint

- **Architectural Approach:** Spec import/scaffolding shall emit exactly one `## Invariants & Edge Cases` section, so imported specifications pass authoring validation without a duplicate-heading defect.
- **Test Plan:** Import with retro candidate hints: expect hints lifted into the single section once, not duplicated.
- **Target Files:**
  - `skills/sdw-spec/scripts/spec_creator.cjs`
  - `skills/sdw-spec/references/spec_standard.md`
  - `tests/sdw_spec.test.cjs`
  - `tests/sdw_spec_import_no_duplicate_ac.test.cjs`
  - `skills/sdw-spec/scripts/validate_spec.cjs`

## Refined Spec Snapshot

```markdown
---
id: "281"
slug: 00181-us-281-fix-sdw-spec-emit-the-invariants
title: "fix(sdw-spec): emit the Invariants & Edge Cases scaffold exactly once on import"
source: github
sourceIssue: 281
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/281
type: feature
status: draft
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

<!-- Decision Gate: [state_persistence] -> (Recommended) Persist to .sdw/state/{runId}.state.json -->
```

## Already-Satisfied Advisory

Non-blocking signals that this pending specification may already be satisfied by earlier work:

- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-general.md] area:general: Current state general collects cross-cutting execution controls that no single sdw- skill token owns: branching, specification metadata, test discipline, quality evaluation, harness dispatch, and model configuration. Branching is configuration-driven: presets and lanes model trunk-based, Git Flow, and environment-lane
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-general.md] area:general: Prefix Feature --- --- 00027 LLM-Judge Conformance Scoring 00040 SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync 00041 Versioned spec files for creation, editing, and drift repair 00042 Reduce repeated full test suite runs during task implementation 00063 Orchestrator checkpoint commits
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: Current state sdw-spec owns the specification lifecycle: authoring, validation, registry synchronization, status transitions, import, archival, and drift repair. init bootstraps {specsDir}/index.specs.md ; list shows registered specifications with statuses and validation health; sync reconciles the registry against on-
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: Prefix Feature --- --- 00002 SDW Spec Management Skill 00038 SDW Spec Drift Repair 00077 Bugfix Specification Type and Router Intent Support 00082 sdw-spec: index.specs.md round-trip corrupts rows when a spec title contains a pipe (parse ignores escaped pipes) 00131 sdw-spec import: synthesized acceptance criteria are
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Current state sdw-run executes exactly one specification through an eight-step, state-backed pipeline, from ingestion and refinement through implementation, scoring, delivery, review, and pull-request shipping. Step 1 resolves the project root, creates isolated run state under .sdw/state/{runId}.state.json , activates
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Prefix Feature --- --- 00001 SDW Implement Orchestrator Skill 00004 Rename sdw-implement to sdw-orch (sdw-orchestrator) 00005 SDW Orchestrator Multi-Spec Batch Execution 00010 SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees 00013 SDW Orchestrator Refinement Step & Pre-
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-scm.md] area:scm: Current state scm is the explicit source-control surface: one configured provider drives GitHub or Azure DevOps operations, repository automation runs through GitHub Actions, and imported tracker items close through the delivering pull request. scmProvider in .sdw/config.json selects the active provider ( github or azu
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-scm.md] area:scm: Prefix Feature --- --- 00011 GitHub Actions Integration — CI, Agentic Code Review, and Skills Distribution 00012 SCM Provider Selection — Explicit GitHub/Azure DevOps Routing with Safe Disable 00051 issue linkage: imported SCM issues close automatically when the implementing pull request references the source item id 0
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-project.md] area:sdw-project: Current state sdw-project maintains the optional Product Constitution: a mutable, always-current rollup of the product, generated from the implemented specifications alone and kept synchronized with every delivery. The constitution is off by default; while constitution.enabled is not true , update , bootstrap , and che
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-project.md] area:sdw-project: Prefix Feature --- --- 00089 feat: product constitution — optional auto-maintained current-state document (sdw-project skill) 00090 fix: sdw-project constitution coarse feature areas and agent-synthesized current state 00148 feat(sdw-project): init - LLM-guided new-project skeleton (config, skills, AGENTS.md, .sdw, con
