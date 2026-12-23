# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00139-us-209-fix-sdw-spec-import-stop-duplica
- **Run ID:** run-1797299439445-00139-us-209-fix-sdw-spec-impo
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-15T01:50:40.574Z

## Harness Reload

- **Previous Slug:** 00143-us-217-fix-sdw-batch-sdw-run-re-delegat
- **Changed Files:**
  - `skills/sdw-batch/references/batch_protocol.md`
  - `skills/sdw-batch/scripts/batch_queue.cjs`
  - `skills/sdw-run/SKILL.md`
  - `skills/sdw-run/references/orchestrator_protocol.md`
  - `skills/sdw-run/scripts/sdw_run.cjs`
- **At Head:** 165d70ed865f284c0b89965c9482b7caacaff82f

## Decision Gaps & Resolutions

| Dimension | Question | Resolution | Source |
|---|---|---|---|
| state_persistence | Where should session state be persisted across runs? | (Recommended) Persist to .sdw/state/{runId}.state.json | Recommended default |

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 3
- **Gaps Resolved:** 1

## Technical Blueprint

- **Architectural Approach:** Preparation stays deterministic plumbing (00131); this spec removes the last duplication seam between tracker body and scaffold. Detection reuses the parser's section recognition so import and validation cannot disagree about what an acceptance-criteria section is.
- **Test Plan:** Issue body with its own `## Acceptance criteria` list: expect one canonical copy in the prepared file.
- **Target Files:**
  - `skills/sdw-spec/scripts/spec_creator.cjs`
  - `.sdw/specs/constitution/area-sdw-spec.md`

## Refined Spec Snapshot

```markdown
---
id: "209"
slug: 00139-us-209-fix-sdw-spec-import-stop-duplica
title: "fix(sdw-spec import): stop duplicating body AC section and fix closed-lexicon noun classification"
source: github
sourceIssue: 209
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/209
type: bugfix
status: draft
specDate: 2026-12-14
---

# Specification — fix(sdw-spec import): stop duplicating body AC section and fix closed-lexicon noun classification

## Description

Stop `sdw-spec import` from duplicating a tracker body's acceptance-criteria section, and ensure no preparation path fabricates EARS criteria from checklist text.

## Evidence

- Spec 00131 (completed) removed deterministic AC synthesis (`toEarsCriterion` and the `SHALL_RESPONSE_OPENERS` classifier no longer exist in `skills/sdw-spec/scripts/spec_creator.cjs`); preparation now preserves checklist items verbatim in an Acceptance sketch.
- Verified 2026-12-14 by importing issue #209 itself: the scaffold embeds the full issue body, including its `## Acceptance criteria` list, under `## Description`, and repeats the same items in `## Acceptance sketch`, leaving an empty canonical `## Acceptance Criteria`. One source list occupies two sections before refine authoring starts.
- Vault trap `sdw-spec-import-duplicate-ac-section` (active) records the duplication defect; trap `spec-import-closed-lexicon-absence-as-noun-proof` (active) records the older classifier defect whose code path 00131 removed.

## Impact

Imported drafts start with the same criteria in two places, so refine authoring must hand-remove a duplicate block and reviewers cannot tell which copy is canonical; the obsolete classifier trap also misleads readers into expecting ensure-wrapped rewrites that must never return.

## Proposed fix

1. Preparation recognizes a tracker body's own acceptance-criteria section (reusing the spec parser's section recognition, not an ad-hoc scan) and places its items in exactly one canonical location: the Acceptance sketch, stripped from the embedded Description body.
2. Guard the no-synthesis property with regression tests: no ensure-wrap, no shall-splicing of sketch items, and unknown heads (including `-eed` base verbs, unlisted heads, and bare negation such as "Not applicable") stay verbatim or scaffold-flagged, never rewritten.
3. Keep refine authoring (00131 split) as the only place EARS criteria are written.

### Design Intent

Preparation stays deterministic plumbing (00131); this spec removes the last duplication seam between tracker body and scaffold. Detection reuses the parser's section recognition so import and validation cannot disagree about what an acceptance-criteria section is.

### Prior Work Sweep

Spec 00131 (`00131-us-194-sdw-spec-import-synthesized-acce`, implemented) split preparation from refine authoring and removed `toEarsCriterion`. Current `spec_creator.cjs` template embeds the fetched body as the Description and lists checklist items in the Acceptance sketch. Import tests live under `tests/sdw_spec_import*.test.cjs`. Constitution current state in `.sdw/specs/constitution/area-sdw-spec.md` (synthesized-through 101): `import` enters through the unified SCM provider contract and `validate` enforces frontmatter, section hierarchy, and EARS syntax.

## Acceptance Criteria

- AC1: When import prepares a specification from an issue whose body contains an acceptance criteria section, the prepared file shall contain that list in exactly one canonical location.
- AC2: When a checklist item begins with an `-eed` base verb such as proceed or succeed, the system shall preserve the item verbatim in the Acceptance sketch and shall emit no ensure-wrapped criterion from it.
- AC3: If a checklist response head is unlisted or unknown, then the system shall treat it as unknown scaffold content and shall not present absence from a verb lexicon as noun-phrase proof.
- AC4: If a checklist item is a bare negation such as `Not applicable`, then the system shall never splice the item into a `shall` sentence.
- AC5: When refine authoring completes for an imported specification, the file shall pass authoring validation without a human removing a duplicate acceptance block.
- AC6: When the import regression tests run, the tests shall cover the duplicate body section, `-eed` base verbs, an unlisted response head, and bare negation.

## Invariants & Edge Cases

- Producers: `spec_creator.cjs` preparation (tracker fetch, template, sketch) and the refine authoring model (canonical EARS criteria) are the only writers of imported files.
- Consumers: `validate_spec.cjs` authoring mode, `sdw-spec sync` registry PASS recording, and reviewers reading the draft.
- Ordering keys: sketch items keep tracker-body source order (00131 contract); section recognition decides canonical placement before sketch extraction.
- Legacy data: previously imported specs (for example 00131 and 00134) are unaffected; the de-duplication is forward-only for new preparations.
- Multi-attempt and failure-after-success sequences: re-preparation from identical source is deterministic; failure-after-success is n/a because preparation writes a new draft file and records no completion state.

## Notes

- Imported from github as item #209; rewritten 2026-12-14 to the current spec standard.
- Premise correction recorded at authoring: the closed-lexicon classifier named in the issue was already removed by spec 00131, so AC2-AC4 are regression guards on the no-synthesis property, and the still-live defect is the Description/sketch duplication verified on this import.
- All helper scripts and tooling anchors must use Node.js CommonJS (.cjs) using standard library modules only.
- Adhere strictly to the 3-Tier skill authoring standard and EARS acceptance criteria conventions.
- Zero new runtime dependencies (Node 22 standard library only); portable `/` paths.

## Out of Scope

| Feature | Reason |
|---------|--------|
| Restoring deterministic EARS synthesis in preparation | Spec 00131 settled that synthesis is language work for the refine model, not the script |
| Rewriting already-imported specifications | Forward-only preparation change; historical drafts stay valid history |

## Assumptions & Open Questions
| state_persistence | Persist to .sdw/state/{runId}.state.json | Grilling decision confirmed | y |


| Assumption | Chosen default | Rationale | Confirmed |
|------------|----------------|-----------|-----------|
| Workspace directory standards | Follow canonical .sdw workspace guidelines | Consistent developer ergonomics across projects | y |
| Canonical location | The Acceptance sketch holds the tracker list until refine authoring replaces it (00131 pattern) | One canonical home at every stage of the draft life |
| Classifier traps | `spec-import-closed-lexicon-absence-as-noun-proof` is treated as suspected-obsolete pending delivery-time proof, not forgotten at authoring | Forgetting requires evidence (no synthesis path remains plus green AC6 tests), per spec 00141 semantics | y |

## Definition of Ready (DoR)

| Readiness Item | Requirement | Verification Method |
|----------------|-------------|---------------------|
| Specification schema | YAML frontmatter and EARS acceptance criteria valid | Run validate_spec.cjs in authoring mode |
| Directory layout | Target workspace directories exist and are writable | File system check |
| No-synthesis guard | No ensure-wrap or shall-splice path remains reachable from preparation | Grep for synthesis seams plus AC6 fixture tests |

## Validation & Observation Notes

### Telemetry & Observable Signals

- Prepared drafts show the tracker criteria only in the Acceptance sketch; the embedded Description body contains no criteria list.
- Import test output names each covered shape: duplicate section, `-eed` verbs, unlisted head, bare negation.

### Negative & Failing Test Scenarios

- Issue body with its own `## Acceptance criteria` list: expect one canonical copy in the prepared file.
- Checklist items `shall proceed`, `Rerun failed tests`, and `Not applicable`: expect verbatim sketch preservation, no ensure-wrap, no shall-splice.
- Issue body without any criteria section: expect an empty sketch and no fabricated criteria.

## Memory Reconciliation

- Consulted: `sdw-spec-import-duplicate-ac-section` (active; re-verified live on the 2026-12-14 import of #209) and `spec-import-closed-lexicon-absence-as-noun-proof` (active; classifier removed by spec 00131), via `memo search "sdw-spec import acceptance"` and the per-spec `sdw-memory query "00139 sdw-spec import acceptance criteria"` consult on 2026-12-14; constitution `area-sdw-spec.md` read as current-state input.
- Fixed by this spec: `sdw-spec-import-duplicate-ac-section`, proven by AC1 and AC6 tests at delivery.
- Not fixed: `spec-import-closed-lexicon-absence-as-noun-proof` stays active at authoring; forget it at delivery only if AC6 verification confirms no synthesis path remains, otherwise keep it as a live warning.
```
