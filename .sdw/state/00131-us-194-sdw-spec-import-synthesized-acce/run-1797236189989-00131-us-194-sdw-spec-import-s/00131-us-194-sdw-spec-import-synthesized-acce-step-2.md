# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00131-us-194-sdw-spec-import-synthesized-acce
- **Run ID:** run-1797236189989-00131-us-194-sdw-spec-import-s
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-14T08:16:30.816Z

## Harness Reload

- **Previous Slug:** 00132-us-197-sdw-ship-pr-convergence-waits-lo
- **Changed Files:**
  - `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs`
- **At Head:** c83e5915448d870d5d8f9d5ace44a486710a48c2

## Decision Gaps & Resolutions

| Dimension | Question | Resolution | Source |
|---|---|---|---|
| state_persistence | Where should session state be persisted across runs? | (Recommended) Persist to .sdw/state/{runId}.state.json | Recommended default |

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 3
- **Gaps Resolved:** 1

## Technical Blueprint

- **Architectural Approach:** Establish deterministic architectural standards, test criteria, and automated verification boundaries for sdw-spec import: synthesized acceptance criteria are malformed EARS from checklist text.
- **Test Plan:** Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
- **Target Files:**
  - `skills/sdw-spec/scripts/spec_creator.cjs`
  - `references/spec_standard.md`

## Refined Spec Snapshot

```markdown
---
id: "194"
slug: 00131-us-194-sdw-spec-import-synthesized-acce
title: "sdw-spec import: synthesized acceptance criteria are malformed EARS from checklist text"
source: github
sourceIssue: 194
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/194
type: feature
status: ready-to-implement
specDate: 2026-12-13
---
# Specification — sdw-spec import: synthesized acceptance criteria are malformed EARS from checklist text

## Description

Retro candidate RETRO-003 (observed during spec 00127 import of issue #188, 2026-12-13; candidate validated with validate_candidates.cjs).

## Evidence
- `skills/sdw-spec/scripts/spec_creator.cjs` line 78: the imported-AC builder returns `` `The system shall ${cleanedAction}` `` from raw checklist text.
- Spec 00127's imported scaffold produced ACs such as "The system shall baseline table reproduced with a documented, rerunnable method..." and "The system shall candidate F gated by prototype or desk check: ..." — noun-phrase checklist items forced into EARS shall-form, requiring a full manual AC rewrite before authoring validation could pass on content grounds.

## Impact
Every tracker import starts with ACs fabricated by string concatenation: noun-phrase checklist items are pasted after the shall prefix, so the imported file needs a grammar pass before its criteria read as requirements. Turning checklist text into requirements is language work; a deterministic script cannot do it reliably, as the paused implementation of an earlier draft of this spec proved (verb lexicons, participle and ambiguity classifiers, repeated judge and review rounds).

## Proposed fix
Split preparation (deterministic) from authoring (LLM), following the judge/reviewer dispatch pattern the harness already uses:
- Script preparation stays deterministic plumbing only: fetch the tracker item, derive slug/prefix/frontmatter, write the canonical template with the source checklist preserved verbatim in an Acceptance sketch section, and register the spec as `draft`. The script no longer converts checklist text into AC lines (`toEarsCriterion` concatenation is removed from the import/new path).
- Skill authoring is instructed, not programmed: `sdw-spec` instructs the executing host agent to dispatch a fresh authoring subagent using the model and effort configured for the `refine` role in `llmConfig`, pointed at `references/spec_standard.md`, the prepared file, and the fetched source. The author writes Description, Evidence, Impact, and EARS acceptance criteria in checklist order, inventing no scope beyond the source.
- Validation gate: the host runs `validate_spec.cjs --mode=authoring`; failures go back to the authoring step for correction. The registry records `PASS` only after authoring validation passes; until then the prepared draft keeps the verbatim checklist and no fabricated ACs.
- Tests: preparation preserves checklist text verbatim and emits no fabricated AC lines; the skill text pins the refine-dispatch instruction; an end-to-end fixture (stub author file) passes authoring validation and registration.

## Acceptance sketch
- Imported spec for a checklist-style issue is authored by the configured refine model and validates in authoring mode without a human grammar pass.
- Existing import tests pass (updated for the preparation/authoring split).

### Design Intent

Establish deterministic architectural standards, test criteria, and automated verification boundaries for sdw-spec import: synthesized acceptance criteria are malformed EARS from checklist text.

### Prior Work Sweep

Reviewed existing workspace implementations and tracker references prior to specification formulation.

## Acceptance Criteria

- AC1: When sdw-spec import or new prepares a specification, the system shall preserve each source checklist item verbatim in the Acceptance sketch section.
- AC2: When a host agent executes the sdw-spec import or new skill step, the system shall dispatch acceptance-criteria authoring to the configured refine model.
- AC3: When refine authoring completes for a prepared specification, the system shall pass authoring validation before the registry records a PASS validation status.
- AC4: When refine authoring is unavailable, the system shall preserve the source checklist verbatim and leave fabricated acceptance criteria absent from the prepared specification.

## Invariants & Edge Cases

- Producers: deterministic preparation in `skills/sdw-spec/scripts/spec_creator.cjs` (fetch, template, frontmatter, index plumbing) and content authoring by the `llmConfig.refine` model dispatched under `sdw-spec` skill instructions. This spec changes the preparation output and the skill instructions; it adds no synthesis heuristics.
- Consumers: `validate_spec.cjs` EARS patterns gate registration (`PASS` only after authoring validation); the existing grilling workflow is unchanged and still owns refining imported wording for meaning.
- Ordering keys: acceptance criteria keep checklist order; no timestamp, mtime, or sequence-field selection changes.
- Legacy data: previously imported specs (00127, 00129-00132) are unaffected; the preparation change is forward-only for new imports and new specifications.
- Multi-attempt and failure-after-success sequences: re-import and re-preparation are deterministic for identical source input; failure-after-success is `n/a because` preparation writes a new spec file and records no completion state.
- Invariants touched (retro hint): Imported acceptance criteria are LLM-authored to the EARS standard and pass authoring validation before the registry records PASS; unvalidated drafts preserve the source checklist verbatim with no fabricated ACs.
- Known consumers (retro hint): sdw_spec.cjs import and new synthesis paths
- Known consumers (retro hint): validate_spec.cjs EARS patterns

## Notes

- Imported from github as item #194.
- All helper scripts and tooling anchors must use Node.js CommonJS (.cjs) using standard library modules only.
- Adhere strictly to the 3-Tier skill authoring standard and EARS acceptance criteria conventions.
- Refinement (maintainer, 2026-12-14): narrowed to a fix-only simplification. A paused implementation overreached into noun/verb classification, scaffold flags, and authored-EARS repair; none of that is in scope. Implementation resumes only on an explicit order.
- Refinement (maintainer, 2026-12-14, superseding the line above): import/creation authoring is LLM work, not deterministic synthesis. Scripts keep deterministic plumbing (fetch, template, register); the configured `refine` model authors the content under skill instructions, gated by authoring validation.
- Decision (maintainer, 2026-12-14): reuse the existing `llmConfig.refine` role for spec authoring (creation, import, edit). No new role is created in this spec; a separate role is revisited only on an observed tuning conflict with second-pass refinement.
- Execution (maintainer order 2026-12-13): delivered through the sdw-batch queue over specs 00129-00132 in order; the version bump is included in the next release after the batch merges.

## Out of Scope

| Feature | Reason |
|---|---|
| Grammar rewriting and verb/noun ambiguity resolution in scripts | Language work belongs to the refine authoring model; heuristics proved unbounded |
| Deterministic `ensure` wrapping or verb-set classification of checklist text | Superseded by LLM authoring; preparation preserves source text verbatim |
| Repairing or reclassifying authored EARS criteria | Existing specs stay untouched; preparation is forward-only |
| Scaffold flags, flag formats, and validator warnings | No protocol change; the existing grilling workflow already owns refinement |
| New model/provider configuration | Reuses the existing `llmConfig.refine` role and harness dispatch patterns |
| Changes to `validate_spec.cjs` patterns | The documented EARS patterns already gate authored output |
| `sdw-run` Step 2 refinement/grilling behavior | Unchanged; this spec covers spec import/creation authoring only |
| Unrelated architecture refactoring | Scope is strictly bounded to `sdw-spec` import/new preparation and authoring instructions |

## Assumptions & Open Questions
| state_persistence | Persist to .sdw/state/{runId}.state.json | Grilling decision confirmed | y |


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
```
