# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00149-us-225-feat-sdw-spec-sdw-run-sdw-projec
- **Run ID:** run-1797318735113-00149-us-225-feat-sdw-spec-sdw
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-15T07:12:15.130Z

## Decision Gaps & Resolutions

| Dimension | Question | Resolution | Source |
|---|---|---|---|
| state_persistence | Where should session state be persisted across runs? | (Recommended) Persist to .sdw/state/{runId}.state.json | Recommended default |

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 3
- **Gaps Resolved:** 1

## Technical Blueprint

- **Architectural Approach:** Two readers, two altitudes, one file. Area 1 is optimized for a human decision in minutes; Area 2 carries the full executor brief so planning happens once, at spec time, by the frontier authoring model. Format detection stays deterministic (pinned headings), legacy specs keep validating unchanged, and the constitution fold consumes each area once for the layer it was written for, with no second normative statement that can drift.
- **Test Plan:** Dual-layer spec with Area 2 missing, areas out of order, or Area 1 empty of required content: expect authoring validation to fail closed.
- **Target Files:**
  - `skills/sdw-spec/references/spec_standard.md`
  - `skills/sdw-project/scripts/sdw_project.cjs`
  - `skills/sdw-spec/scripts/spec_creator.cjs`
  - `skills/sdw-project/SKILL.md`
  - `references/constitution_format.md`
  - `.sdw/directory-structure.md`
  - `docs/index.html`
  - `scripts/build-site.cjs`
  - `skills/sdw-spec/scripts/validate_spec.cjs`
  - `skills/sdw-run/references/orchestrator_protocol.md`
  - `skills/sdw-memory/scripts/sdw_memory.cjs`
  - `.sdw/specs/constitution/area-general.md`

## Refined Spec Snapshot

```markdown
---
id: "225"
slug: 00149-us-225-feat-sdw-spec-sdw-run-sdw-projec
title: "feat(sdw-spec, sdw-run, sdw-project): two-area spec, human prose on top and executor-grade agent instructions below, with enhanced constitution detailing"
source: github
sourceIssue: 225
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/225
type: feature
status: draft
specDate: 2026-12-15
---
# Specification — feat(sdw-spec, sdw-run, sdw-project): two-area spec, human prose on top and executor-grade agent instructions below, with enhanced constitution detailing

## Description

Split one specification file into two clearly delimited areas, top to bottom: Area 1 is plain human prose for the reviewer (goal, why, user-visible change, scope and out of scope, decisions needing a human call), and Area 2 is an executor-grade brief for the implementing agent (ordered steps with `Done when:` gates, exact files and symbols, EARS acceptance criteria, invariants and edge cases, negative scenarios, exact validation commands). The smart `refine` authoring model does the thinking once at spec time; a cheaper executor model can then implement from Area 2 without re-planning. One file keeps goal, context, and execution instructions together. Existing single-layer specifications stay valid and are rewritten to dual-layer only on explicit user request. The format also feeds `sdw-project` constitution generation with richer, purpose-built sources for current-state prose and reconstructive detail.

## Evidence

- The current hierarchy (`skills/sdw-spec/references/spec_standard.md` section 3) is one hierarchy serving two opposite readers: the human reviewer needs a short plain-language read, while the implementing agent needs exact steps, files, criteria, and validation commands with nothing left implicit. Authors today write at a middle altitude that serves neither well.
- `validate_spec.cjs` and `sdw-run` dispatch prompts locate current sections by pinned headings; neither area delimiter exists yet, so format detection cannot be deterministic until headings are pinned.
- The constitution fold today is deliberately shallow (`skills/sdw-project/scripts/sdw_project.cjs`): `summaryLead` keeps only the newest spec's Summary lead for unmarked Current state prose and never copies Description paragraphs, while reconstructive detail folds only from structured bullets under whitelisted headings (spec 00134). A dual-layer spec gives that fold two richer sources.
- Spec 00135 (`reverse-specs`) converts the constitution bundle back into specs under an experiment fence; richer folded detail would carry into its output automatically, but its own output format is not decided here.

## Impact

Every spec taxes human review with EARS and readiness detail, and every executor model re-derives intent, architecture, and sequencing the author already knew. Constitution generation likewise stays thin: summary-lead-only prose and bullet-only detail, with missing-section warnings that better source structure could shrink.

## Proposed fix

1. Two-area hierarchy in `skills/sdw-spec/references/spec_standard.md`: pinned area headings (exact names parked below), area order, the mapping below, single-source rule (normative criteria live once, in Area 2; Area 1 paraphrases and introduces no second normative statement), and precedence (proposal: Area 2 normative for execution, conflicts surfaced as spec defects). Current sections map as follows:

   | Current section | Proposed home |
   |---|---|
   | `## Description`, `### Design Intent` | Area 1 (plain rewrite); technical context duplicated in Area 2 only as execution-relevant constraints |
   | `## Acceptance Criteria` (EARS) | Area 2, normative and single-sourced |
   | `## Invariants & Edge Cases` | Area 2, mandatory content per topic or explicit `n/a because ...` |
   | `## Notes` | Split: human constraints to Area 1, signatures/schemas to Area 2 |
   | `## Out of Scope` | Area 1 (plain), restated as an execution prohibition in Area 2 steps if needed |
   | `## Assumptions & Open Questions
| state_persistence | Persist to .sdw/state/{runId}.state.json | Grilling decision confirmed | y |
` | Area 1 for human-confirmed items; chosen defaults execution depends on also pinned in Area 2 |
   | `## Definition of Ready (DoR)` | Area 2 (execution gate), summarized in Area 1 |
   | `## Validation & Observation Notes` | Area 2; observable signals summarized in Area 1 |

2. Authoring and scaffolding: `skills/sdw-spec/scripts/spec_creator.cjs` `new`/`import` scaffolds create both areas; `sdw-spec` draft/write/update/improve flows author new dual-layer specs through the refine-role subagent, rewrite only the drifted area of a dual-layer spec on update while re-checking the other for consistency, and on explicit user request rewrite a legacy spec into dual-layer format as a new revision (original untouched unless in-place overwrite was explicitly asked).
3. Validation: `validate_spec.cjs` detects format by the pinned area headings. Dual-layer specs get strict authoring checks (both areas present, correct order, per-area required content); legacy single-layer specs validate exactly as today in every mode; partial or malformed area markers fail closed instead of being silently misread.
4. `sdw-run` consumption: derivation, refinement, and dispatch prompts treat Area 2 as the primary execution brief and Area 1 as goal/context when the format is present, and read legacy sections exactly as today when it is not. Judge and reviewer stay fenced to the ACs in both formats. No format check blocks a run and no pipeline step is added for format handling.
5. Constitution fold in `skills/sdw-project/SKILL.md`, `references/constitution_format.md`, and `sdw_project.cjs` (`update`/`bootstrap`/`check`): Area 1 feeds the readable layer (each area's Current state prose and Business rules / Features / behavior detail, fuller than today's summary-lead-only draft, still standalone current-state prose). Area 2 feeds the reconstructive detail layer folded once: ordered steps and exact files/symbols to Target files and Architecture & stack, interface signatures to Interfaces, schema/data and ordering constraints to Data & state, config keys to Configuration, prohibitions to Constraints, and EARS ACs, invariants, edge cases, and negative scenarios to Requirements and Acceptance criteria (including failure cases). Existing standalone-bundle and incremental-supersession rules are unchanged, and the `sdw-rules` directive 11 delivery hook is untouched.
6. Reverse-specs inherit the richer folded detail automatically; whether their output itself adopts the dual-layer layout is parked below.
7. Naming and docs: `GLOSSARY.md` names the two areas; `.sdw/directory-structure.md`, `README.md`, `FEATURES.md`, and `docs/index.html` (plus `node scripts/build-site.cjs`, never hand-editing the island, and the site tests) change only if layout or claims change.

### Design Intent

Two readers, two altitudes, one file. Area 1 is optimized for a human decision in minutes; Area 2 carries the full executor brief so planning happens once, at spec time, by the frontier authoring model. Format detection stays deterministic (pinned headings), legacy specs keep validating unchanged, and the constitution fold consumes each area once for the layer it was written for, with no second normative statement that can drift.

### Prior Work Sweep

Existing surfaces reviewed: `skills/sdw-spec/references/spec_standard.md` (section 3 hierarchy, section 4 EARS patterns), `skills/sdw-spec/scripts/validate_spec.cjs` and `spec_creator.cjs`, `sdw-spec` draft/write/update/improve flows, `skills/sdw-run/references/orchestrator_protocol.md` dispatch and judge/reviewer fencing, and `skills/sdw-project` constitution generation. Prior work: spec 00134 made the constitution reconstructive, folding detail only from structured bullets under whitelisted headings while unmarked Current state prose falls back to the newest spec's Summary lead (`summaryLead`), preserving agent-state prose with `synthesized-through` markers; spec 00135 added the fenced `reverse-specs` conversion reading only the constitution bundle. This spec consumes both surfaces and changes neither ownership nor fence.

## Acceptance Criteria

- AC1: When a specification is newly drafted, imported, written, or updated in dual-layer format, the system shall place Area 1 at the top and Area 2 below it under pinned area headings in one file.
- AC2: The system shall keep Area 1 as plain human prose covering goal, why, user-visible change, scope, out of scope, and human-owned decisions without a duplicated normative EARS list.
- AC3: The system shall include in Area 2 ordered steps with `Done when:` gates, exact files and symbols, EARS acceptance criteria, invariants and edge cases, negative scenarios, and exact validation commands.
- AC4: The system shall keep normative acceptance criteria single-sourced in Area 2, shall treat Area 2 as normative on conflict, and shall surface an Area 1 and Area 2 conflict as a specification defect.
- AC5: If a dual-layer specification is missing an area, has its areas out of order, or has an area empty of required content, then the validator shall fail closed in authoring mode.
- AC6: While a legacy single-layer specification carries no area markers, the system shall validate it exactly as today in every mode, and partial or malformed area markers shall fail closed instead of being silently misread.
- AC7: When a dual-layer specification is updated or improved, the system shall rewrite the drifted area and leave the other area consistent, and on explicit user request shall rewrite a legacy specification into dual-layer format as a new revision leaving the original untouched.
- AC8: When `sdw-run` consumes a specification, the system shall treat Area 2 as the primary execution brief with Area 1 as goal and context for dual-layer specs and shall read legacy sections as today for single-layer specs, with judge and reviewer fencing unchanged and no new pipeline step.
- AC9: When `sdw-project` folds an implemented dual-layer specification, the system shall detail Current state and business-rule and feature detail from Area 1 and the reconstructive sections from Area 2 once, with no duplicated folded entries and no references to original spec files.
- AC10: When `sdw-project check` runs over a dual-layer or mixed-format registry, the system shall report no spurious missing-section warnings for dual-layer detail, shall supersede by newest implemented specification across formats, and shall keep one Delivered features row per specification.
- AC11: When `reverse-specs` generates specifications from a constitution folded from dual-layer specs, the system shall carry the richer folded detail into its output under the existing experiment fence.
- AC12: The system shall keep every existing single-layer specification valid without forced migration, batch rewrite, or retroactive invalidation.
- AC13: When `sdw-spec new` or `import` scaffolds a specification, the system shall create both areas under the pinned headings ready for refine authoring.

## Invariants & Edge Cases

- Producers: `sdw-spec` flows (`spec_creator.cjs` scaffolds, refine-role authoring subagent, update/improve on explicit request) produce dual-layer specs; `sdw-run` produces dispatch prompts consuming them; `sdw-project` produces the constitution bundle and `reverse-specs` output. Legacy single-layer specs on disk were produced before this change and remain valid inputs.
- Consumers: the human reviewer reads Area 1; the executor implementer reads Area 2 as primary brief; `validate_spec.cjs` detects format by pinned headings; `sdw-run` derivation, dispatch, judging, and review consume both formats; `sdw-project` fold, `check`, and `reverse-specs` consume Area 1 and Area 2 for their respective layers.
- Ordering keys: area order in the file (Area 1 before Area 2) is the format-detection key; constitution supersession follows registry and ledger order with the newest implemented specification winning current state across formats; revisions follow the `vNN` convention with the latest revision in the registry.
- Legacy data: pre-change single-layer specifications and constitutions folded from them (structured bullets plus summary-lead fallback) stay readable and validate exactly as today; a mixed legacy and dual-layer registry folds, bootstraps, updates, and checks cleanly with history kept in the ledger and Delivered features rows.
- Multi-attempt and failure-after-success sequences: rewriting a legacy spec on request creates a new revision and leaves the original untouched unless in-place overwrite was explicitly asked, so a failed or repeated rewrite never destroys the prior format; partial or malformed area markers fail closed rather than falling back silently; folding a dual-layer spec over a legacy one (or the reverse) supersedes by newest implemented spec, with superseded wording rewritten out and history kept only in the ledger.

## Notes

- Imported from github as item #225; rewritten 2026-12-15 to the current spec standard (EARS criteria, filled invariants, final Memory Reconciliation section).
- Compatibility is decided in the source issue: existing specs are not migrated, rewrite is on request, and both formats work with `sdw-run` and constitution generation. What remains open is listed in Assumptions & Open Questions.
- Tests when implemented: validator (dual-layer authoring pass and fail per area, legacy specs passing unchanged, partial markers failing), creator scaffolding of both areas, on-request rewrite to a new revision, `sdw-run` prompt rendering for both formats, and `sdw-project` fold/bootstrap/`check` over a mixed-format registry (detailing present, nothing double-folded, supersession across formats).
- All helper scripts and tooling anchors must use Node.js CommonJS (.cjs) using standard library modules only.
- Adhere strictly to the 3-Tier skill authoring standard and EARS acceptance criteria conventions.
- Zero new runtime dependencies (Node 22 standard library only); portable `/` paths.

## Out of Scope

| Feature | Reason |
|---------|--------|
| Forced migration, batch rewrite, or retroactive invalidation of existing specs | Compatibility decided in the source issue; rewrite is on explicit user request only |
| Two files or a generated second document | One specification file, two areas |
| Changing authorization semantics | A spec remains a document, not an implementation order (`GLOSSARY.md` rule unchanged) |
| Duplicating ACs into Area 1 as a second normative list | Single source of truth stays in Area 2 |
| New `sdw-run` pipeline steps for format handling | Both formats consume through existing steps unless grilling proves one necessary |
| Changing the constitution delivery hook or supersession/standalone rules | `sdw-rules` directive 11 and 00134 fold rules stay untouched; this spec only enriches fold sources |

## Assumptions & Open Questions

| Assumption | Chosen default | Rationale | Confirmed |
|------------|----------------|-----------|-----------|
| Workspace directory standards | Follow canonical .sdw workspace guidelines | Consistent developer ergonomics across projects | y |
| Existing specs are not migrated | Legacy single-layer specs keep working until the user asks `sdw-spec` to rewrite one, as a new `vNN` revision unless in-place overwrite is explicit | Resolved during source-issue authoring; no retroactive invalidation | y |
| Exact area headings and delimiter | Example proposal `## Part 1 — For humans` / `## Part 2 — For the implementing agent`; collapsible or fenced Area 2 undecided | Validator and `sdw-run` must locate both areas deterministically, but names are not yet pinned | n |
| Precedence on conflict between areas | Area 2 normative for execution and conflicts surfaced as spec defects | Proposal in the source issue; whether the validator must reject any detectable divergence is undecided | n |
| Area 2 granularity floor | File-level steps with `Done when:` gates mandatory | Proposal ensures an executor needs no unstated inference; whether the validator checks presence only is undecided | n |
| `llmConfig` guidance change | No guidance change assumed in this spec | Whether docs should recommend a weaker `implement` model once Area 2 exists is an open question from the source issue | n |
| Area 1 constitution feed mechanism | Undecided between mechanical pinned summary and business-rule extraction in `sdw_project.cjs` and the existing agent-synthesis (`synthesized-through` prose refresh) step | Both preserve standalone current-state prose and supersession; the source issue leaves the mechanism open | n |
| Reverse-specs output format | Keep today's single-layer generated format until decided; richer folded detail is inherited either way | The source issue lists dual-layer reverse-specs output as an open question under the 00135 fence | n |

## Definition of Ready (DoR)

| Readiness Item | Requirement | Verification Method |
|----------------|-------------|---------------------|
| Specification schema | YAML frontmatter and EARS acceptance criteria valid | Run validate_spec.cjs in authoring mode |
| Directory layout | Target workspace directories exist and are writable | File system check |
| Validator fixtures | Dual-layer pass/fail per area, legacy unchanged, partial markers fail closed | Validator fixture runs named in Notes |
| Mixed-registry fixture | Fold, bootstrap, and check over legacy plus dual-layer specs with no double-folding | `sdw-project` fixture runs named in Notes |
| `sdw-run` rendering | Dispatch prompts point at Area 2 for dual-layer and legacy sections for single-layer specs | Prompt-rendering tests named in Notes |
| Full suite | Compatibility covered by tests | `npm test` passes |

## Validation & Observation Notes

### Telemetry & Observable Signals

- `validate_spec.cjs --mode=authoring` output names the failing area condition (missing, out of order, empty, or malformed markers) for dual-layer specs and passes legacy specs unchanged.
- `sdw-run` dispatch prompts show the Area 2 execution brief for dual-layer specs and the legacy sections for single-layer specs.
- `sdw-project check` missing-section warnings shrink for areas folded from dual-layer specs, and the Delivered features table keeps one row per specification.

### Negative & Failing Test Scenarios

- Dual-layer spec with Area 2 missing, areas out of order, or Area 1 empty of required content: expect authoring validation to fail closed.
- Spec with partial or malformed area markers: expect authoring validation to fail closed instead of a silent legacy read.
- Mixed legacy and dual-layer registry folded twice: expect no duplicated constitution entries and newest-spec supersession across formats.
- On-request rewrite of a legacy spec: expect a new revision file with the original byte-identical afterwards.

## Memory Reconciliation

- Consulted: 2026-12-15 via `node skills/sdw-memory/scripts/sdw_memory.cjs query "00149 two-area spec human prose executor agent instructions constitution detailing reverse specs" --backend auto` (exit 0, 5 hints: `memory-traps:1`, `memory-files:consult-skipped`, `spec-memo:0`, `constitution:2`, `history:2`). The trap hint was `single-use-abstractions` (prohibit speculative class factories); constitution hints pointed at `.sdw/specs/constitution/area-general.md`; history hints pointed at the 00104 constitution-area-inference and 00131 spec-import fix-round prompts.
- Fixed by this spec: n/a because no returned hint records this gap; the defect is an absent spec format and fold source, not a recorded trap. Prior work accounted for directly instead: spec 00134 (structured-bullet fold, summary-lead fallback, `synthesized-through` agent prose) and spec 00135 (fenced `reverse-specs`) are recorded in Prior Work Sweep and consumed unchanged.
- Not fixed: the consulted hints remain active on their own backends and are retired, if at all, by their own fix work; `spec-memo:0` and the `memory-files` skip are recorded as consult outcomes, not gaps this spec closes.
```
