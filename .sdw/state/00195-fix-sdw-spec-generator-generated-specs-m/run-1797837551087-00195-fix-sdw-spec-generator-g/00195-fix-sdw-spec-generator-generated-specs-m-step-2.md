# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00195-fix-sdw-spec-generator-generated-specs-m
- **Run ID:** run-1797837551087-00195-fix-sdw-spec-generator-g
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-21T07:19:26.662Z

## Decision Gaps & Resolutions

| Dimension | Question | Resolution | Source |
|---|---|---|---|
| state_persistence | Where should session state be persisted across runs? | (Recommended) Persist to .sdw/state/{runId}.state.json | Recommended default |

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 3
- **Gaps Resolved:** 1

## Technical Blueprint

- **Architectural Approach:** Make a generated specification correct at generation: both `synthesizeCanonicalSpec()` paths self-validate before returning, a refine-bound scaffold carries only the named pending-authoring findings, and a semantically consistent Area 1/Area 2 pair no longer trips `area-conflict`.
- **Test Plan:** Structured input with non-EARS criteria: refuses naming `ac-ears`, and the provider is never called.
- **Target Files:**
  - `skills/sdw-spec/scripts/spec_creator.cjs`
  - `skills/sdw-spec/scripts/validate_spec.cjs`
  - `skills/sdw-spec/references/spec_standard.md`
  - `tests/sdw_spec_dual_layer_areas.test.cjs`
  - `tests/sdw_spec_prepare_authoring_split.test.cjs`
  - `tests/sdw_spec_import_no_duplicate_ac.test.cjs`
  - `tests/sdw_00166_scaffold.test.cjs`
  - `tests/sdw_00166_fix_round1.test.cjs`
  - `tests/sdw_spec_dual_layer_workflows.test.cjs`
  - `tests/sdw_scm_provider.test.cjs`
  - `tests/sdw_00195_generator_authoring_clean.test.cjs`

## Refined Spec Snapshot

```markdown
---
id: null
slug: 00195-fix-sdw-spec-generator-generated-specs-m
title: "fix(sdw-spec generator): generated specs must be right at generation, not fail validation later"
source: local
type: bugfix
status: ready-to-implement
specDate: 2026-12-21
---
# fix(sdw-spec generator): generated specs must be right at generation, not fail validation later

### Goal

Make a generated specification correct at generation: both `synthesizeCanonicalSpec()` paths self-validate before returning, a refine-bound scaffold carries only the named pending-authoring findings, and a semantically consistent Area 1/Area 2 pair no longer trips `area-conflict`.

### Why

Generation is deterministic preparation; authoring is a separate refine step. Today the generator hands the author a document that fails authoring checks for reasons the author did not create.

- Verified on 2026-12-21 with Node 22 in this repository: a local `new` scaffold with a checklist fails authoring validation (exit 1) with `area2-acceptance-criteria` and `acceptance-criteria`; the same pair appears on the tracker path and with no checklist. Complete structured remote input validates clean.
- The sketch scaffold always emits an empty `## Acceptance Criteria` section. `sketchItems()` keeps the checklist as `- <item>` lines under `## Acceptance sketch` rather than as `- ACn: ... shall ...` rows, and `spec_standard.md` section 3 forbids preparation from fabricating criteria, so the generator knows its output cannot pass authoring validation and writes it anyway.
- On spec 00194 a semantically consistent Area 1 bullet was rejected by `area-conflict` against Step 1 and passed only after the bullet was reworded.

The fix therefore has two bounded parts: the generator must prove its own output carries no defect beyond the named pending set, and the overlap heuristic must stop counting generic document nouns as conflict evidence.

### User-visible change

- A `sdw-spec new` or `sdw-spec import` draft carries only `area2-acceptance-criteria` and `acceptance-criteria` (plus the tracker `invariants-scaffold` warning); if generation would produce any other finding it refuses before a file, registry row, or remote issue exists.
- The Acceptance sketch still carries every source checklist item verbatim, and the registry still records FAIL until refine authoring passes.
- A complete structured remote issue body still validates clean; an incomplete one still refuses before the provider call, naming the missing criteria.
- A refined specification whose Area 1 prohibition and Area 2 step share only generic document tokens no longer reports `area-conflict`, while a genuine contradiction still does.

### Scope

The change stays inside the sdw-spec preparation and validation surfaces: `synthesizeCanonicalSpec()` in `skills/sdw-spec/scripts/spec_creator.cjs`, its entry points `createNewSpec()` and `importRemoteSpec()`, the `createRemoteIssue()` validation gate, conflict-token precision in `skills/sdw-spec/scripts/validate_spec.cjs`, the section 3 contract in `skills/sdw-spec/references/spec_standard.md`, and the sdw-spec test suites that already cover those surfaces.

### Out of scope

| Feature | Reason |
|---|---|
| Rewriting the refine authoring prompt, model, or effort | The refine role already owns EARS authoring (00131, 00166); this specification bounds what generation hands it |
| Weakening or removing the Area 1/Area 2 conflict detector | 00149 and 00188 protect hand-authored specifications; only generic-token precision changes, and genuine-conflict controls stay red |
| Deterministic checklist-to-EARS conversion at generation | Contradicts spec_standard section 3 no-fabrication and 00131's no-synthesis outcome; pending the maintainer decision |
| Migrating or rewriting already-generated drafts on disk | They are refine-bound drafts; new generation and authoring fix forward |
| LLM or API calls in the generator or validator | Deterministic Node 22 standard-library scripts only; no new runtime dependency |

### Human-owned decisions

- (a) Checklist-to-EARS conversion at generation: the preferred default is not in scope. Generation keeps the verbatim sketch and the empty EARS section, `area2-acceptance-criteria` plus `acceptance-criteria` are the only allowed pending findings, and refine authoring converts the checklist. Rationale: `spec_standard.md` section 3 says preparation "fabricates no acceptance criteria", and 00131 replaced string-synthesized EARS because checklist text produced malformed criteria. The alternative, deterministic conversion at generation, would make non-EARS checklist text normative without an author; the maintainer decides.
- (b) Validator precision: the preferred default is the bounded companion change in Step 3, because generator-only changes cannot make the 00194 fixture pass: the conflict is computed from the final Area 1 and Area 2 text after refine replaces the scaffold, and the overlap there is only generic document nouns. The minimal change excludes `file`, `spec`, `specification`, and `name` from overlap counting while the threshold, triggers, and negation skip stay unchanged. Rejecting this decision drops AC8 and Step 3, keeps AC9, and accepts the loop-back reword; the maintainer decides.
- Allowed pending set: exactly `area2-acceptance-criteria` and `acceptance-criteria`, plus the tracker `invariants-scaffold` warning. It may shrink but cannot grow without a new specification. A zero-tolerance variant requires (a) to choose conversion.
- The status stays `draft` until the maintainer confirms these defaults.

### Design Intent

Keep generation self-verifying and the conflict detector precise: a scaffold is returned only when its authoring findings are the named pending set, and generic document nouns are not conflict evidence.

## Implementation Plan

### Prior Work Sweep

- Prior specifications read: 00131 (`.sdw/specs/00131-us-194-sdw-spec-import-synthesized-acce.md`, verbatim sketch, no fabrication), 00139 (`.sdw/specs/00139-us-209-fix-sdw-spec-import-stop-duplica.md`, one canonical home for the tracker list), 00149 (`.sdw/specs/00149-us-225-feat-sdw-spec-sdw-run-sdw-projec.md`, conflict surfaced as a specification defect), 00166 (`.sdw/specs/00166-us-246-spec-template-full-title-on-top.md`, canonical title-led format), 00172 (`.sdw/specs/00172-scm-issue-create-two-layer-active-routing-split-00160-a.md`, structured remote body), and 00188 (`.sdw/specs/00188-us-299-fix-sdw-project-reverse-specs-ge.md`, generator-side avoidance of a prohibition collision with the detector kept).
- Code read: `skills/sdw-spec/scripts/spec_creator.cjs` (`sketchItems()` lines 48-68, `stripTrackerAcSection()` lines 84-99, `synthesizeCanonicalSpec()` lines 110-457 with the structured path 149-311 and the sketch path 318-457, `assertValidDualLayerIssueBody()` lines 761-780, `createRemoteIssue()` lines 954-1077, `importRemoteSpec()` lines 1107-1256); `skills/sdw-spec/scripts/validate_spec.cjs` (`conflictTokens()` lines 571-580, `areaConflictFindings()` lines 587-609, `canonicalFindingsFromSplit()` lines 611-680, `validate()` lines 687-805, `invariantsApplicable()` lines 431-437, `memoryReconciliationApplicable()` lines 468-472).
- Tests read: `tests/sdw_spec_dual_layer_areas.test.cjs` (area-conflict 179-217, structured scaffold 311-368), `tests/sdw_spec_prepare_authoring_split.test.cjs` (00131 sketch 406-421), `tests/sdw_spec_import_no_duplicate_ac.test.cjs`, `tests/sdw_00166_scaffold.test.cjs`, `tests/sdw_00166_fix_round1.test.cjs` (CR-002 scaffold 69-111), `tests/sdw_spec_dual_layer_workflows.test.cjs` (incomplete structured refusal 368-418), and `tests/sdw_scm_provider.test.cjs` (title-only refusal 1313-1333).
- Empirical probes on 2026-12-21 (Node 22): the 00194 conflict came from token overlap `{file, specification, reference, name, stay}` between the Area 1 bullet and Step 1, with no shared action; the current 00194 file validates clean. The scaffold probes and the structured refusal probes are listed in the Why and in the fixture matrix step.
- Tracker check: no tracker item applies (`source: local`); the registry rows for 00131, 00139, 00149, 00166, 00172, and 00188 were reviewed, and no open item covers generator self-validation.

### Steps

1. **Add the shared authoring-clean gate.** In `spec_creator.cjs`, add `assertAuthoringClean(content, { allowedCodes = [], allowedWarnings = [], context })`. It calls the already imported `validate(content, { mode: 'authoring' })`, compares error and warning codes against the allowed sets, and throws `Generated specification is not authoring-clean [<codes>]: <messages>` on any disallowed code. Define `SCAFFOLD_PENDING_AUTHORING_CODES = ['area2-acceptance-criteria', 'acceptance-criteria']` and `SCAFFOLD_ALLOWED_WARNINGS = ['invariants-scaffold']`. Route both `synthesizeCanonicalSpec()` return points through the gate: the sketch scaffold with the pending sets, the structured remote path with empty sets. The gate is pure and runs before any caller writes.
   Done when: direct-call tests show the local and tracker scaffolds (with and without a checklist) return with exactly those pending codes and no other error, complete structured input returns with zero errors and warnings, incomplete structured input throws naming `acceptance-criteria` or `ac-ears`, and `createNewSpec()`/`importRemoteSpec()` write no file while `createRemoteIssue()` makes no provider call when the gate throws.

2. **Reword the scaffold template and reconcile section 3.** Remove the prohibition predicate from the fixed Area 1 out-of-scope line in both paths (`Out of scope: Unrelated work outside <slug> is excluded.` becomes a plain topic statement that keeps the literal `Out of scope:` label the `area1-content` check requires), keep the Acceptance sketch lines byte-identical to the source items, and update `spec_standard.md` section 3 to state the generation guarantee: a prepared `new`/`import` scaffold carries only the named pending-authoring codes plus the tracker `invariants-scaffold` warning, any other finding is a generator defect refused before writing, and EARS authoring stays with the refine role.
   Done when: a generator test shows authoring validation reports no `area-conflict` for the fixed Area 1 lines paired with the fixed scaffold steps in both paths, the 00131/00139 sketch assertions stay green unchanged, and section 3 names the pending set.

3. **Tighten conflict-token precision (bounded companion, per human decision b).** In `validate_spec.cjs` `conflictTokens()`, drop the generic document tokens `file`, `spec`, `specification`, and `name` from the returned set through a named constant applied after stemming and the existing stop list. Keep the prohibition triggers, the negated-step skip, the `>= 3` threshold, and the early return unchanged.
   Done when: the 00194-pattern fixture validates with no `area-conflict`, the 00149/00188 genuine-conflict controls still fail with `area-conflict`, and a control whose overlap is only generic tokens passes while a control with three non-generic overlapping tokens fails.

4. **Pin the regression fixture matrix.** Add `tests/sdw_00195_generator_authoring_clean.test.cjs` covering local and tracker preparation through `createNewSpec()` and `importRemoteSpec()` with and without a source checklist, the structured remote path complete and incomplete, and the refusal-before-write and no-provider-call behavior; extend `tests/sdw_spec_dual_layer_areas.test.cjs` with the 00194 pattern and a genuine-conflict control.
   Done when: every case asserts exact codes (not only `ok === false`), the matrix runs green, and no existing assertion in the touched suites was weakened.

5. **Regression sweep.** Run the named suites and the full test suite.
   Done when: `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00195-fix-sdw-spec-generator-generated-specs-m.md` passes and `npm test` passes on Node 22.

Exact files and symbols:

- `skills/sdw-spec/scripts/spec_creator.cjs` (`synthesizeCanonicalSpec`, new `assertAuthoringClean`, `SCAFFOLD_PENDING_AUTHORING_CODES`, `createNewSpec`, `importRemoteSpec`, `createRemoteIssue`, `assertValidDualLayerIssueBody`)
- `skills/sdw-spec/scripts/validate_spec.cjs` (`conflictTokens`, `areaConflictFindings`, `canonicalFindingsFromSplit`; changed only under human decision b)
- `skills/sdw-spec/references/spec_standard.md` (section 3, "Preparation and refine authoring")
- `tests/sdw_00195_generator_authoring_clean.test.cjs` (new)
- Existing suites kept green: `tests/sdw_spec_dual_layer_areas.test.cjs`, `tests/sdw_spec_prepare_authoring_split.test.cjs`, `tests/sdw_spec_import_no_duplicate_ac.test.cjs`, `tests/sdw_00166_scaffold.test.cjs`, `tests/sdw_00166_fix_round1.test.cjs`, `tests/sdw_spec_dual_layer_workflows.test.cjs`, `tests/sdw_scm_provider.test.cjs`

### Acceptance Criteria

- AC1: When `sdw-spec new` or `sdw-spec import` prepares a specification, the system shall return a scaffold whose authoring-mode errors are limited to `area2-acceptance-criteria` and `acceptance-criteria` and whose warnings are limited to `invariants-scaffold` on tracker imports.
- AC2: If `synthesizeCanonicalSpec()` produces any authoring-mode error or warning outside the named allowed set, then the system shall throw before returning the string, naming every offending code.
- AC3: The system shall run the authoring-mode self-check on both the structured remote path and the sketch scaffold path before either string is returned.
- AC4: When the structured remote path receives complete structured content with EARS acceptance criteria, the system shall emit a body with zero authoring-mode errors and warnings.
- AC5: If the structured remote path lacks EARS acceptance criteria, then the system shall refuse with an error naming the missing-criteria code before any provider call.
- AC6: The system shall preserve each source checklist item verbatim in the Acceptance sketch and shall not convert checklist text into an EARS criterion during generation.
- AC7: When the self-check refuses, the system shall write no specification file, registry row, or remote issue and shall leave any existing file untouched.
- AC8: When the area-conflict detector counts token overlap, the system shall not count the generic document tokens `file`, `spec`, `specification`, or `name` toward the three-token threshold.
- AC9: If an Area 1 prohibition and an affirmative Area 2 step share at least three non-generic tokens, then the system shall report the `area-conflict` defect.
- AC10: The system shall pass the full `npm test` suite on Node 22.

## Invariants & Edge Cases

- Producers: `synthesizeCanonicalSpec()` produces every `new`/`import` scaffold and every structured remote issue body; `createNewSpec()` and `importRemoteSpec()` are the only writers of prepared files; `createRemoteIssue()` is the only publisher.
- Consumers: `validate_spec.cjs` in authoring mode consumes the scaffold both inside the gate and after refine authoring; the refine-role author consumes the Acceptance sketch; the registry consumes the FAIL/PASS state.
- Ordering keys: sketch items keep source order; AC numbering belongs to refine authoring; no new ordering key is introduced.
- Legacy data: drafts already on disk are not migrated or rewritten, and their pending findings remain until authored; the preserved dual-layer import path keeps its own PASS/FAIL logic.
- Multi-attempt and failure-after-success sequences: the gate throws before any write, so a retry after fixing the source produces exactly one file, and a failed attempt never truncates an existing file, including under `--force`.
- Empty checklist: an empty sketch is valid and still carries the pending pair; no criterion is invented.
- Source text injection: a tracker description carrying an AC-shaped line, an H1, or a `## Implementation Plan` heading makes the gate refuse instead of writing a structurally corrupted draft; no file is written.
- Structured path without criteria: the refusal names `acceptance-criteria`; the title-only create keeps its existing refusal.
- Warnings: `invariants-scaffold` is allowed only on the tracker scaffold, and no other warning is allowed.
- The gate stays pure: no file system access, no network, and no recursion into `synthesizeCanonicalSpec()`.
- The allowed pending set may shrink but cannot grow without a new specification.

### Negative Scenarios

- Structured input with non-EARS criteria: refuses naming `ac-ears`, and the provider is never called.
- Structured input with no criteria: refuses naming `acceptance-criteria`, and the provider is never called.
- A checklist item that looks like EARS: stays verbatim in the sketch and is not parsed as an AC row.
- A tracker body with an embedded `- AC1:` line: refused with the offending codes, with no file or registry row written.
- A tracker body with an embedded `## Implementation Plan`: refused, and no file is written.
- A genuine Area 1 prohibition contradicted by a step: still reports `area-conflict`.
- The 00194 pattern: reports no `area-conflict` under the preferred default.
- If the maintainer rejects the validator companion: the 00194 fixture is removed and AC8 is dropped, keeps AC9, and the detector stays unchanged rather than weakened silently.

### Validation commands

```bash
node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00195-fix-sdw-spec-generator-generated-specs-m.md
node --test tests/sdw_00195_generator_authoring_clean.test.cjs tests/sdw_spec_dual_layer_areas.test.cjs tests/sdw_spec_prepare_authoring_split.test.cjs tests/sdw_spec_import_no_duplicate_ac.test.cjs tests/sdw_00166_scaffold.test.cjs tests/sdw_00166_fix_round1.test.cjs tests/sdw_spec_dual_layer_workflows.test.cjs tests/sdw_scm_provider.test.cjs
npm test
```

## Memory Reconciliation

- Consulted: `sdw-memory` query on 2026-12-21 for "spec generator synthesizeCanonicalSpec validation fails area-conflict scaffold" returned constitution/history hints and the trap `single-use-abstractions`; prior specifications 00131, 00139, 00149, 00166, 00172, and 00188 plus the code and tests named in the Prior Work Sweep were read.
- Fixed by this spec: n/a because no consulted trap describes the generator or validator defect; the constitution and history hints are applied through the generator-first design.
- Not fixed: the consulted trap `single-use-abstractions` stays a general design discipline. This specification honors it by adding one shared gate used by both paths instead of per-path helpers.

<!-- Decision Gate: [state_persistence] -> (Recommended) Persist to .sdw/state/{runId}.state.json -->
```

## Already-Satisfied Advisory

Non-blocking signals that this pending specification may already be satisfied by earlier work:

- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-general.md] area:general: Current state general collects cross-cutting execution controls that no single sdw- skill token owns: branching, specification metadata, test discipline, quality evaluation, harness dispatch, and model configuration. Branching is configuration-driven: presets and lanes model trunk-based, Git Flow, and environment-lane
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-general.md] area:general: Prefix Feature --- --- 00027 LLM-Judge Conformance Scoring 00040 SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync 00041 Versioned spec files for creation, editing, and drift repair 00042 Reduce repeated full test suite runs during task implementation 00063 Orchestrator checkpoint commits
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Current state sdw-run executes exactly one specification through an eight-step, state-backed pipeline, from ingestion and refinement through implementation, scoring, delivery, review, and pull-request shipping. Step 1 resolves the project root, creates isolated run state under .sdw/state/{runId}.state.json , activates
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Prefix Feature --- --- 00001 SDW Implement Orchestrator Skill 00004 Rename sdw-implement to sdw-orch (sdw-orchestrator) 00005 SDW Orchestrator Multi-Spec Batch Execution 00010 SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees 00013 SDW Orchestrator Refinement Step & Pre-
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: Current state sdw-spec owns the specification lifecycle: authoring, validation, registry synchronization, status transitions, import, archival, and drift repair. init bootstraps {specsDir}/index.specs.md ; list shows registered specifications with statuses and validation health; sync reconciles the registry against on-
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: Prefix Feature --- --- 00002 SDW Spec Management Skill 00038 SDW Spec Drift Repair 00077 Bugfix Specification Type and Router Intent Support 00082 sdw-spec: index.specs.md round-trip corrupts rows when a spec title contains a pipe (parse ignores escaped pipes) 00131 sdw-spec import: synthesized acceptance criteria are
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-scm.md] area:scm: Current state scm is the explicit source-control surface: one configured provider drives GitHub or Azure DevOps operations, repository automation runs through GitHub Actions, and imported tracker items close through the delivering pull request. scmProvider in .sdw/config.json selects the active provider ( github or azu
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-scm.md] area:scm: Prefix Feature --- --- 00011 GitHub Actions Integration — CI, Agentic Code Review, and Skills Distribution 00012 SCM Provider Selection — Explicit GitHub/Azure DevOps Routing with Safe Disable 00051 issue linkage: imported SCM issues close automatically when the implementing pull request references the source item id 0
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-ship-pr.md] area:sdw-ship-pr: Current state sdw-ship-pr owns the delivery tail: pre-PR verification gates, branch publishing, pull-request creation or reuse, check polling, review-thread convergence, and merge handoff. It runs standalone or as the sdw-run Step 8 delegate, carrying the active run id and specification slug into its gates and evidence
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-ship-pr.md] area:sdw-ship-pr: Prefix Feature --- --- 00024 SDW Ship PR Skill — Standalone Delivery, SCM Submission, and Review Convergence 00050 sdw-ship-pr native pre-PR enforcement: gate shipping on run-state evidence and discovered consumer prepare obligations 00059 SDW Review Thread Fidelity — Full Thread Content in list-threads and the Fixer I
