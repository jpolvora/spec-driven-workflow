# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00188-us-299-fix-sdw-project-reverse-specs-ge
- **Run ID:** run-1797574158966-00188-us-299-fix-sdw-project-r
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-18T06:09:30.228Z

## Decision Gaps & Resolutions

| Dimension | Question | Resolution | Source |
|---|---|---|---|
| state_persistence | Where should session state be persisted across runs? | (Recommended) Persist to .sdw/state/{runId}.state.json | Recommended default |

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 3
- **Gaps Resolved:** 1

## Technical Blueprint

- **Architectural Approach:** `sdw-project reverse-specs` shall generate authoring-valid specifications from a constitution bundle whose area prose carries bars on a product carrying out its own specifications (for example an area whose product role is coordination only, with delivery handled by other skills), instead of exiting 1 and writing nothing.
- **Test Plan:** Genuine conflict fixture (forbidden batch rewrite in Area 1, affirmative batch-rewrite step in Area 2) still fails authoring validation.
- **Target Files:**
  - `tests/sdw_project_reverse_specs.test.cjs`
  - `tests/sdw_00166_reverse_specs.test.cjs`
  - `tests/sdw_spec_dual_layer_reverse_scaffold.test.cjs`
  - `tests/sdw_spec_dual_layer_areas.test.cjs`
  - `tests/sdw_00166_validator.test.cjs`
  - `skills/sdw-project/scripts/sdw_project.cjs`
  - `skills/sdw-project/SKILL.md`
  - `skills/sdw-project/references/constitution_format.md`
  - `skills/sdw-spec/scripts/validate_spec.cjs`

## Refined Spec Snapshot

```markdown
---
id: "299"
slug: 00188-us-299-fix-sdw-project-reverse-specs-ge
title: "fix(sdw-project): reverse-specs generation fails authoring validation on prohibition-bearing areas"
source: github
sourceIssue: 299
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/299
type: feature
status: draft
specDate: 2026-12-18
---

# fix(sdw-project): reverse-specs generation fails authoring validation on prohibition-bearing areas

### Goal

`sdw-project reverse-specs` shall generate authoring-valid specifications from a constitution bundle whose area prose carries bars on a product carrying out its own specifications (for example an area whose product role is coordination only, with delivery handled by other skills), instead of exiting 1 and writing nothing.

### Why

Verified on 2026-12-18 against the HEAD constitution bundle in an isolated root containing only the constitution files (no original specifications, no registry):

- The command exits 1 and writes nothing: generated `00014-sdw-batch.md` fails `validate_spec.cjs --mode=authoring` with an Area 1/Area 2 conflict: Area 2 step "Implement every requirement and acceptance criterion recorded for sdw-batch." contradicts the Area 1 bar that `sdw-batch` coordinates the queue and leaves implementing, reviewing, and committing code to other skills.
- Mechanism: the generator emits the same imperative step for every area (`skills/sdw-project/scripts/sdw_project.cjs:1474`) and copies area prose, including its bars, into Area 1 verbatim. The validator's conflict detector (`areaConflictFindings`, `skills/sdw-spec/scripts/validate_spec.cjs:587`; threshold at line 599) flags token overlap ≥ 3 between a barred line and any affirmative plan step. Here the overlap is exactly `{sdw, batch, implement}`: the two area-name tokens are present in every generated step by construction, plus the verb. Building the `sdw-batch` behavior (builder level, Area 2) does not contradict the product-level bar on `sdw-batch` carrying out specifications (product runtime level, Area 1), so in the generated-spec context this is a lexical false positive. The detector itself is intentional for hand-authored dual-layer specs (spec 00149) and has a passing unit test.
- Timeline: the bar entered the constitution in spec 00090 (f4e0052, 2026-12-11) and states correct product truth. Spec 00135 (2026-12-14) required generated specs to be authoring-valid (AC4) with a fixture round trip (AC8), but predates the conflict detector and contains no edge case for bar-bearing area prose. The detector landed in spec 00149 (787ff88, 2026-12-15). The generic "Implement every requirement…" step landed when 00166 rewrote generator output to the canonical dual-layer format (f07447b, 2026-12-16), without a bar-shaped fixture.
- Tests stay green while the feature fails on the real bundle: 45/45 tests pass across `tests/sdw_project_reverse_specs.test.cjs`, `tests/sdw_00166_reverse_specs.test.cjs`, `tests/sdw_spec_dual_layer_reverse_scaffold.test.cjs`, `tests/sdw_spec_dual_layer_areas.test.cjs`, and `tests/sdw_00166_validator.test.cjs`. Reverse-specs tests build `mkdtemp` fixture constitutions (`tests/sdw_project_reverse_specs.test.cjs:26`) with no bar on implementing in the area prose; the conflict unit fixture is synthetic (`tests/sdw_spec_dual_layer_areas.test.cjs:178`). The real bundle is the first true round trip that spec 00135's Problem section set out to prove, and it fails.
- A maintainer-local workaround exists only in an uncommitted working tree (one constitution sentence reworded positively, plus untracked generated output). HEAD still fails. Rewording constitution prose is not the fix proposed here: the prose is precise product truth, and any future bar-shaped area would re-block generation.
- Vault trap: `reverse-specs-fails-real-constitution-batch-prohibition`.

### User-visible change

- `sdw-project reverse-specs` exits 0 on the current constitution bundle and writes 17 specifications (project architecture plus 16 areas) under `{areasDir}/reverse-specs`, each passing authoring validation.
- Generated plan steps read as builder instructions scoped to the recorded behavior, with Area 1 prohibitions preserved in prose as acceptance targets rather than contradicted by step wording.
- Hand-authored specifications with a genuine Area 1/Area 2 conflict still fail authoring validation; detector protection is unchanged.

### Scope

- Generator step rendering in `skills/sdw-project/scripts/sdw_project.cjs` so generated steps no longer token-collide with Area 1 prohibition lines from the same area.
- Regression tests: a prohibition-bearing fixture constitution driven end to end through `reverse-specs` and authoring validation; the existing genuine-conflict validator test must stay green.
- Documentation sync in `skills/sdw-project/SKILL.md` step 4 and `skills/sdw-project/references/constitution_format.md` (reverse-specs section) if the generated-step contract wording changes.
- `skills/sdw-spec/scripts/validate_spec.cjs` changes only if refinement decides subject-token handling must change, with the detector's protective behavior preserved (see Human-owned decisions).

### Out of scope

| Feature | Reason |
|---|---|
| Rewording constitution prose as the fix | The sdw-batch prohibition is correct product truth; positive rewording is a maintainer-local workaround, kept or reverted separately |
| Weakening or removing the Area 1/Area 2 conflict detector | It protects hand-authored dual-layer specs (spec 00149); generated output must satisfy it, not bypass it |
| Promoting reverse-specs output into real specifications | Experiment fence from spec 00135 remains |
| Changing numbering, output fence, refusal, or staging semantics | Those behaviors are verified working and remain unchanged here |
| LLM or API synthesis in the generator | Spec 00135 keeps generation deterministic and script-owned |

### Human-owned decisions

- Fix side: preferred default is generator-side scoped step wording plus a prohibition-shaped regression fixture, validator unchanged. A validator change (for example excluding subject-name tokens from overlap) is acceptable only if refinement justifies it against spec 00149's protective intent and keeps the genuine-conflict unit test green.
- The maintainer-local constitution reword: keep or revert independently of this fix; this issue must pass on the HEAD bundle wording regardless.

## Implementation Plan

### Prior Work Sweep

Reviewed spec 00135 (reverse-specs AC1-AC9, round trip fixture AC8), spec 00149 (conflict detector and its unit test in `tests/sdw_spec_dual_layer_areas.test.cjs`), spec 00166 (generator rewrite to canonical dual-layer output), the `mkdtemp` fixtures in `tests/sdw_project_reverse_specs.test.cjs`, and vault trap `reverse-specs-fails-real-constitution-batch-prohibition`. No tracker item covers generation failing on prohibition-bearing areas.

### Evidence (verified in this repository, 2026-12-18)

- Isolated constitution-only run of `reverse-specs` exits 1, `written: []`, no output directory created, staging cleaned up: `00014-sdw-batch.md: Area 1/Area 2 conflict: Area 2 step "Implement every requirement and acceptance criterion recorded for sdw-batch." contradicts the Area 1 prohibition "- \`sdw-batch\` never implements, reviews, or commits code itself; implementation,"`.
- The same isolated bundle with only that one sentence reworded positively (copy only) exits 0, writes 17 specs, gaps empty; all 17 pass `validate_spec.cjs --mode=authoring` independently; a second run without `--force` refuses untouched. This proves the prohibition sentence is the sole blocker on the current bundle.
- Token analysis: `conflictTokens` (`validate_spec.cjs:571`) lowercases, strips trailing `s`, and drops stop words; prohibition-line tokens include `sdw`, `batch`, `never`, `implement`; step tokens include `implement`, `sdw`, `batch`; overlap = 3 meets the `>= 3` threshold at `validate_spec.cjs:599`. Negated steps are skipped by the detector (`validate_spec.cjs:598`).
- Relevant suites pass 45/45 on Node 22, so the defect is a coverage gap, not a red suite.

### Ordered steps

1. Reproduce red with a bar-bearing fixture: add a fixture constitution whose area prose carries a bar on implementing (sdw-batch shape: delegation-only role, with implementing, reviewing, and committing handled by other skills) and drive `reverse-specs` end to end.
   Done when: the new test fails on current code with the same area-conflict validation failure.
2. Fix generator step rendering in `skills/sdw-project/scripts/sdw_project.cjs` so generated steps are builder-scoped, tell a builder what outcome to produce for the recorded area behavior, and preserve Area 1 bars as acceptance targets; keep steps imperative and `Done when:`-gated.
   Done when: the reproduction fixture generates a spec that passes `validate_spec.cjs --mode=authoring`, and the step wording does not rely on silently weakening validation.
3. Pin both sides with regression tests: bar-bearing fixture passes generation plus authoring validation of every output; genuine hand-authored conflict still fails validation.
   Done when: new tests pass and the existing genuine-conflict unit test stays green unchanged in intent.
4. Verify on a real-bundle-shaped input: run `reverse-specs` against an isolated copy of the HEAD constitution bundle (constitution files only) in a temp root, validate every generated file, and confirm the repository bundle and originals are hash-identical afterward.
   Done when: exit 0, 17 written, gaps reported honestly, all outputs authoring PASS, no repository files changed by the verification run.
5. Sync documentation if generated-step wording contract changed (`skills/sdw-project/SKILL.md` step 4, `skills/sdw-project/references/constitution_format.md` reverse-specs section).
   Done when: docs match delivered behavior, or refinement confirms no contract text changed.

### Exact files and symbols

- `skills/sdw-project/scripts/sdw_project.cjs` (generated step rendering, around line 1474)
- `skills/sdw-spec/scripts/validate_spec.cjs` (`conflictTokens` line 571, `areaConflictFindings` line 587; change only per Human-owned decision)
- `tests/sdw_project_reverse_specs.test.cjs`
- `tests/sdw_00166_reverse_specs.test.cjs`
- `tests/sdw_spec_dual_layer_areas.test.cjs` (genuine-conflict regression must stay green)
- `skills/sdw-project/SKILL.md`
- `skills/sdw-project/references/constitution_format.md`

### Acceptance Criteria

- AC1: When `sdw-project reverse-specs` runs on a constitution bundle containing an area whose prose carries a never-implements prohibition, the system shall generate that area's reverse-spec such that `validate_spec.cjs --mode=authoring` reports PASS for it.
- AC2: When `sdw-project reverse-specs` runs on the current HEAD constitution bundle with only constitution files present, the system shall exit 0 and write one reverse-spec per area plus the project architecture spec first, each passing authoring validation, with gaps reported rather than hidden.
- AC3: When a hand-authored specification contains a genuine Area 1 prohibition contradicted by an affirmative Area 2 step, the system shall still report the area-conflict defect and exit non-zero.
- AC4: The system shall generate reverse-specs containing no references to original specification files and carrying only neutral constitution provenance (spec 00135 AC4 retained).
- AC5: When generation or staging validation fails, the system shall exit 1 and leave any previous output directory intact (spec 00135 staging semantics retained).
- AC6: When regression tests run, the system shall cover the prohibition-bearing fixture end to end and pass `npm test` on Node 22.

## Invariants & Edge Cases

- Producers: `sdw-project reverse-specs` is the only producer of `{areasDir}/reverse-specs/NNNNN-<slug>.md`; its input is the constitution bundle alone (spec 00135 invariants retained). Generator step rendering in `skills/sdw-project/scripts/sdw_project.cjs` (around line 1474) is the producer-side wording source for generated steps.
- Consumers: `validate_spec.cjs --mode=authoring` consumes each staged and generated specification as the pass/fail gate before output lands; the regression suites consume generated output end to end; human readers consume the generated specifications inside the spec 00135 experiment fence as a reconstructed behavior record.
- Ordering keys: the project architecture specification comes first, followed by one specification per area in constitution bundle order, with ascending numeric `NNNNN-` prefixes in that order (17 specifications on the current bundle).
- Legacy data: the HEAD constitution bundle wording, including the sdw-batch bar dating to spec 00090 (f4e0052), is legacy input handled as-is; the maintainer-local positively reworded working-tree copy is not the baseline and is kept or reverted separately; a pre-existing output directory from an earlier successful run is legacy on-disk data preserved on failure.
- Multi-attempt and failure-after-success sequences: a failed generation after a prior success exits 1 and leaves the previous `{areasDir}/reverse-specs` output intact; a retry after the wording fix with `--force` regenerates cleanly; a second run without `--force` on a non-empty output directory refuses untouched, so repeat attempts neither duplicate nor half-overwrite output.
- The semantic core is subject separation: generated steps instruct a builder; Area 1 prohibitions describe product runtime behavior. Generated wording must keep that separation legible to a human reader, not merely evade the detector.
- Prohibition variants to survive: `never`, `must not`, `shall not`, `do not` lines, including wrapped multi-line bullets mentioning the area's own name.
- Multi-token area labels (for example `sdw-batch` tokenizing to `sdw` + `batch`) reach the overlap threshold more easily than single-token labels (for example `packaging`); the fix must not be tuned only to the sdw-batch instance.
- Negated plan steps are skipped by the conflict detector; scoped wording may use negation where it is semantically the builder instruction, but must not depend on the skip as an unexplained trick.
- If no compliant wording exists for some future prohibition shape, generation shall fail closed (exit 1, previous output intact) instead of emitting an invalid spec or weakening validation silently.

### Negative scenarios

- Genuine conflict fixture (forbidden batch rewrite in Area 1, affirmative batch-rewrite step in Area 2) still fails authoring validation.
- Prohibition containing `must not commit` together with a generated step mentioning commit behavior must not pass by accident.
- Non-empty output directory without `--force` still refuses untouched; disabled constitution still exits 0 writing nothing (spec 00135 AC2/AC7 retained).

### Validation

```bash
node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00188-us-299-fix-sdw-project-reverse-specs-ge.md
node --test tests/sdw_project_reverse_specs.test.cjs tests/sdw_00166_reverse_specs.test.cjs tests/sdw_spec_dual_layer_reverse_scaffold.test.cjs tests/sdw_spec_dual_layer_areas.test.cjs tests/sdw_00166_validator.test.cjs
node skills/sdw-project/scripts/sdw_project.cjs reverse-specs --root <isolated-constitution-only-root> --json
node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <generated-spec>
npm test
```

## Memory Reconciliation

- Consulted: `memo get --kind trap --slug reverse-specs-fails-real-constitution-batch-prohibition --json` (vault trap `reverse-specs-fails-real-constitution-batch-prohibition`), the constitution `sdw-project` area prose in the HEAD bundle (the sdw-batch bar since spec 00090, f4e0052), and the prior-work specs 00135, 00149 (detector, 787ff88), and 00166 (generator step, f07447b).
- Fixed by this spec: vault trap `reverse-specs-fails-real-constitution-batch-prohibition`, upon implementation, by builder-scoped generator step wording plus a prohibition-bearing fixture, so `reverse-specs` generates authoring-valid specifications from the real HEAD bundle while genuine-conflict detector protection stays intact.
- Not fixed: prohibition shapes beyond the tested variants remain possible future blockers and retain fail-closed behavior; the maintainer-local constitution reword keep-or-revert decision is separate and outside this spec; validator subject-token handling stays unchanged under the preferred generator-side default unless refinement justifies a change per the Human-owned decisions.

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
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-project.md] area:sdw-project: Current state sdw-project maintains the optional Product Constitution: a mutable, always-current rollup of the product, generated from the implemented specifications alone and kept synchronized with every delivery. The constitution is off by default; while constitution.enabled is not true , update , bootstrap , and che
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-project.md] area:sdw-project: Prefix Feature --- --- 00089 feat: product constitution — optional auto-maintained current-state document (sdw-project skill) 00090 fix: sdw-project constitution coarse feature areas and agent-synthesized current state 00148 feat(sdw-project): init - LLM-guided new-project skeleton (config, skills, AGENTS.md, .sdw, con
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-scm.md] area:scm: Current state scm is the explicit source-control surface: one configured provider drives GitHub or Azure DevOps operations, repository automation runs through GitHub Actions, and imported tracker items close through the delivering pull request. scmProvider in .sdw/config.json selects the active provider ( github or azu
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-scm.md] area:scm: Prefix Feature --- --- 00011 GitHub Actions Integration — CI, Agentic Code Review, and Skills Distribution 00012 SCM Provider Selection — Explicit GitHub/Azure DevOps Routing with Safe Disable 00051 issue linkage: imported SCM issues close automatically when the implementing pull request references the source item id 0
