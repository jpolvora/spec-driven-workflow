# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00166-us-246-spec-template-full-title-on-top
- **Run ID:** run-1797436441571-00166-us-246-spec-template-ful
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-16T15:54:16.510Z

## Harness Reload

- **Previous Slug:** 00161-us-234-feat-sdw-run-parallel-dag-dispat
- **Changed Files:**
  - `skills/sdw-config/references/config.schema.json`
  - `skills/sdw-config/references/config_spec.md`
  - `skills/sdw-config/scripts/sdw_config.cjs`
  - `skills/sdw-run/SKILL.md`
  - `skills/sdw-run/references/orchestrator_protocol.md`
  - `skills/sdw-run/scripts/artifact_writer.cjs`
  - `skills/sdw-run/scripts/dag_planner.cjs`
  - `skills/sdw-run/scripts/sdw_run.cjs`
  - `skills/sdw-run/scripts/state_manager.cjs`
- **At Head:** 5b360f038251d74c793e3bdb595c36a4f5a707fc

## Decision Gaps & Resolutions

Clean check: all decision dimensions covered. No gaps required resolution.

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 4
- **Gaps Resolved:** 0

## Technical Blueprint

- **Architectural Approach:** Replace the current dual-layer specification template's reader-named headings with one canonical format whose structure is implicit. The full human-readable title becomes the H1 with no SDW character limit, plain human prose follows it directly, and the implementing agent area is named `## Implementation Plan`. Remove every legacy single-layer fallback, old-heading parser, near-miss marker, and mechanical migration path so the validator recognizes exactly one format. Make the Product Constitution independent of the specification body shape: the agent reads each specification as one artifact and writes the constitution area from its own understanding, while the script keeps only bookkeeping, layout, markers, ledger, and drift checks. Reverse-specs emits the canonical specification shape and is validator-gated before it swaps its output.
- **Test Plan:** A pre-change spec with `## Part 1 — For humans` and `## Part 2 — For the implementing agent` fails with `area-legacy-heading` and names the rewrite instruction; it never passes as a legacy format.
- **Target Files:**
  - `tests/sdw_project_reverse_specs.test.cjs`
  - `skills/sdw-spec/references/spec_standard.md`
  - `skills/sdw-project/SKILL.md`
  - `skills/sdw-project/references/constitution_format.md`
  - `sdw-spec/SKILL.md`
  - `skills/sdw-spec/scripts/validate_spec.cjs`
  - `skills/sdw-spec/scripts/spec_creator.cjs`
  - `skills/sdw-spec/scripts/sdw_spec.cjs`
  - `skills/sdw-run/scripts/spec_derivation.cjs`
  - `skills/sdw-run/scripts/spec_grilling.cjs`
  - `skills/sdw-project/scripts/sdw_project.cjs`
  - `.sdw/config.json`
  - `skills/sdw-spec/SKILL.md`
  - `references/spec_standard.md`
  - `tests/sdw_spec_dual_layer_reverse_scaffold.test.cjs`
  - `docs/index.html`
  - `scripts/build-site.cjs`
  - `tests/sdw_site.test.cjs`
  - `tests/sdw_site_interactions.test.cjs`
  - `tests/sdw_spec_dual_layer_areas.test.cjs`
  - `tests/sdw_spec_dual_layer_consumers.test.cjs`
  - `tests/sdw_spec_dual_layer_workflows.test.cjs`
  - `tests/sdw_project_constitution_core.test.cjs`
  - `tests/sdw_project_constitution_workflows.test.cjs`
  - `tests/sdw_project_constitution_area_inference.test.cjs`
  - `tests/sdw_project_constitution_reconstructive_core.test.cjs`
  - `tests/sdw_project_constitution_reconstructive_gate_safety.test.cjs`
  - `tests/sdw_project_constitution_reconstructive_workflows.test.cjs`
  - `skills/sdw-rules/scripts/sdw_rules.cjs`
  - `skills/sdw-run/scripts/sdw_run.cjs`
  - `skills/sdw-memory/scripts/sdw_memory.cjs`
  - `.sdw/specs/constitution/area-general.md`

## Refined Spec Snapshot

```markdown
---
id: "246"
slug: 00166-us-246-spec-template-full-title-on-top
title: "Spec template: full title on top, human prose, and one Implementation Plan area; remove legacy format compatibility and make the constitution format-independent"
source: github
sourceIssue: 246
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/246
type: feature
status: ready-to-implement
specDate: 2026-12-15
---
# Specification — Spec template: full title on top, human prose, and one Implementation Plan area; remove legacy format compatibility and make the constitution format-independent

## Part 1 — For humans

### Goal

Replace the current dual-layer specification template's reader-named headings with one canonical format whose structure is implicit. The full human-readable title becomes the H1 with no SDW character limit, plain human prose follows it directly, and the implementing agent area is named `## Implementation Plan`. Remove every legacy single-layer fallback, old-heading parser, near-miss marker, and mechanical migration path so the validator recognizes exactly one format. Make the Product Constitution independent of the specification body shape: the agent reads each specification as one artifact and writes the constitution area from its own understanding, while the script keeps only bookkeeping, layout, markers, ledger, and drift checks. Reverse-specs emits the canonical specification shape and is validator-gated before it swaps its output.

This specification file is itself authored in the current dual-layer format (`## Part 1` / `## Part 2`). The issue proposes the future template, but the maintainer order is to import the issue into the current format; implementation later changes the template, validator, and constitution coupling as the issue describes.

### Why

The headings `## Part 1 — For humans` and `## Part 2 — For the implementing agent` describe who should read each area instead of what each area contains. They add prose noise, force a second heading before the human prose, and make the title secondary even though the title is the artifact a reviewer identifies first. The current implementation also carries a single-layer fallback, near-miss legacy markers, a mechanical `--to-dual-layer` migration, and consumer fallbacks in `sdw-run` and `sdw-project`. Those paths preserve an obsolete format and let invalid specs pass silently. This repository's current phase favors breaking changes: one format, one parser, fail closed, and let an LLM rewrite old specs on explicit user request.

The constitution carries the same coupling in a worse place. `sdw-project` pins the two retired headings in `dualLayerBounds()`, and also reads the older `## Summary`, `## Description`, and `## Acceptance Criteria` sections. Under the new format both paths go dark: the area current state becomes empty and the reconstructive detail vanishes, so the product's reading surface silently degrades whenever the specification format moves. A heading classifier also pushes specification authors to shape prose for the extractor instead of for the reader. The constitution's truth comes from understanding delivered specifications, which is reasoning work: the agent reads the specification as-is, as one artifact, and writes today's truth. Reverse-specs is the opposite direction and must emit whatever `sdw-spec` accepts, so its output is checked by the real validator instead of a parallel copy of the format rules.

### User-visible change

- A new specification starts with the full title and human prose, then `## Implementation Plan`. The title is the ticket, task, or issue title and is stored without truncation.
- Old specs that still carry the retired headings fail validation and `sdw-run` until the user orders `rewrite the spec using the dual-layer spec format`; the LLM then reads the whole specification and rewrites it in the canonical format, preserving intent.
- After `sdw-project update`, each area states what the agent understood from the delivered specification. An area the agent has not written reports `current-state-missing: <area>` instead of a machine summary, and `check` reports specification validation health without gating the fold.
- `reverse-specs` writes specifications that open with the full title, carry `## Implementation Plan`, and pass authoring validation; a generated file that fails validation aborts the command and leaves the previous directory intact.

### Scope

In scope: the canonical template shape in `synthesizeCanonicalSpec()`, the validator in `validate_spec.cjs`, the `sdw-spec` scaffold and revision helpers, the `sdw-spec` rewrite flow, format detection in `sdw-run` derivation and grilling, the retired `--to-dual-layer` option and `migrateLegacyToDualLayer()` path, the specification-body reader in `sdw-project` and its constitution folding, the reverse-specs generator and its validation gate, the four dual-layer test files, the constitution test files plus `tests/sdw_project_reverse_specs.test.cjs`, `skills/sdw-spec/references/spec_standard.md`, `skills/sdw-project/SKILL.md`, `skills/sdw-project/references/constitution_format.md`, `GLOSSARY.md`, and the `sdw-spec/SKILL.md` rewrite step. The specification that delivers this change is rewritten into the new format as its first reference conversion.

### Out of scope

| Feature | Reason |
|---------|--------|
| Automatic bulk rewrite of pre-change specifications | The user orders an LLM rewrite per specification; a script migration preserves old structure instead of rethinking content |
| Compatibility with the retired single-layer or old dual-layer format | Deliberate breaking change; pre-change specs fail closed until rewritten |
| Provider-side issue title limits | GitHub and Azure DevOps limits are external; SDW stores the provider title without truncation |
| A `.github/ISSUE_TEMPLATE` file | The `synthesizeCanonicalSpec()` scaffold is the only template |
| Changes to EARS syntax, frontmatter keys, spec statuses, or registry lifecycle | Adjacent formats stay unchanged |
| Rewriting pre-change spec prose before an explicit order | Pre-change files stay untouched until their rewrite is ordered |
| Historical run artifacts under `.sdw/state` | Not parsed as specifications |
| Constitution config keys, area-assignment precedence, split layout, ledger semantics, marker syntax, or the reverse-specs output fence | Adjacent constitution contracts stay unchanged |
| A deterministic specification-body extractor kept as a fallback | The constitution body becomes agent-authored; the script keeps bookkeeping only |
| Reverse-specs reading original specifications, `index.specs.md`, or product code | The existing bundle-only input contract stays |

### Human-owned decisions

- The heading name is `## Implementation Plan`; the human area has no heading and is identified by the H1 title; SDW imposes no title character limit; no compatibility path survives; conversion is an LLM rewrite ordered explicitly by the user, not an automatic script migration.
- The constitution body is agent-authored from whole-specification reading, and the script keeps bookkeeping, layout, markers, ledger, and drift checks only.
- Reverse-specs conforms to the canonical specification format and is gated by `validate_spec.cjs` rather than by duplicated format constants.
- This file stays in the current dual-layer format. Implementation changes the template, the validator, and the constitution coupling per the issue; it does not retroactively restructure the imported specification into the proposed format.
- Pinned as working defaults, still open for maintainer confirmation: `bootstrap` wraps existing area bodies verbatim; reverse-specs validates every generated file in staging before the swap; `spec-validation: <slug> FAIL` is advisory and does not gate folding.

## Part 2 — For the implementing agent

### Evidence (verified in this repository, 2026-12-15)

- `skills/sdw-spec/scripts/validate_spec.cjs` pins `AREA1_HEADING` and `AREA2_HEADING` (lines 25-26). `dualLayerFindings()` (line 513) detects the format from those exact lines, returns `single-layer` when neither is present (line 528), rejects near-miss markers through `AREA1_NEAR_MISS_RE` / `AREA2_NEAR_MISS_RE` and `nearMissAreaMarker()` (lines 35-38), and returns early in compat mode (line 546), so compat changes severity only. The single-source rule is at line 574 and the Area 2 validation-command check at line 605.
- `skills/sdw-spec/scripts/spec_creator.cjs` holds `synthesizeCanonicalSpec()` (line 109), `pinnedHeadingIndex()` (line 352), `replaceArea2Body()` (line 372), `replaceArea1Body()` (line 384), `migrateLegacyToDualLayer()` (line 416), and the `options.toDualLayer` branch (line 463).
- `skills/sdw-spec/scripts/sdw_spec.cjs` parses `--to-dual-layer` (lines 48-49) and documents it in help (line 114).
- `skills/sdw-run/scripts/spec_derivation.cjs` pins both headings (lines 10-11) and exposes `dualLayerArea2()` (line 15), `isAgentReadySpec()` (line 23), and `deriveAgentSpec()` (line 44). `skills/sdw-run/scripts/spec_grilling.cjs` pins the same headings (lines 134-135) and exposes `dualLayerAreas()` (line 137).
- `skills/sdw-project/scripts/sdw_project.cjs` has no `validate_spec` call. It reads specification bodies through `classifyDetailHeading()` (line 302), `dualLayerBounds()` (line 407), `extractDualArea1CurrentState()` (line 419), `parseSpecFile()` (line 900), `summaryLead()` (line 1094), `areaProse()` (line 1135), and `mergedAreaDetail()` (line 679), and it emits reverse specifications through `renderReverseSpec()` (line 1650) and `buildReverseSpecs()` (line 1772).
- `.sdw/config.json` sets `constitution.enabled` to true (line 32). `.sdw/specs/` holds 164 specification files; 40 still carry `## Part 1 — For humans`, so they are the pre-change corpus that will fail closed.
- `skills/sdw-spec/references/spec_standard.md` section 3 documents the pinned dual-layer headings, the single-layer hierarchy, the legacy-specs bullet, and the scaffolding note. The four `tests/sdw_spec_dual_layer_*.test.cjs` files, the six `tests/sdw_project_constitution_*.test.cjs` files, and `tests/sdw_project_reverse_specs.test.cjs` exist and encode the current coupling.

### Ordered steps

1. Replace format detection and validation in `skills/sdw-spec/scripts/validate_spec.cjs` with one canonical parser. Add a fence-aware `splitCanonical(text)` that skips fenced code blocks, finds the first H1 after frontmatter, requires it to equal the frontmatter `title` value (quotes stripped), and splits the remainder at the first `## Implementation Plan` heading. Require both the H1 and the plan heading in every mode. Remove the single-layer branch, `AREA1_HEADING`, `AREA2_HEADING`, `nearMissAreaMarker()`, and the legacy near-miss regexes. Add `title-missing`, `title-not-first`, `title-mismatch`, `plan-missing`, `area-legacy-heading`, and `area-malformed` findings. Keep the `area1-*` and `area2-*` content checks, EARS checks, and the tracker closure checks (`### Prior Work Sweep`, `## Invariants & Edge Cases`, `## Validation & Observation Notes`, `## Memory Reconciliation`), now resolved inside the plan area. `--mode compat` changes severity only, never format detection.
   Done when: a canonical fixture passes authoring validation, each missing or malformed marker fixture fails with its expected error code, no pre-change fixture passes, and a tracker draft with the plan-area closure sections passes.

2. Update `skills/sdw-spec/scripts/spec_creator.cjs`: `synthesizeCanonicalSpec()` emits `# ${title}` with the complete title, the human prose labels directly below it, and `## Implementation Plan` above the agent scaffold. Adapt `replaceArea1Body()` and `replaceArea2Body()` to replace the text between the H1 and the plan heading, and the text after the plan heading. Delete `migrateLegacyToDualLayer()`, the `toDualLayer` branch in `applyRevisionAreaOptions()`, and the legacy `pinnedHeadingIndex()` behavior. Keep the 40-character cap on `slugify()` because it only shapes the filename slug; do not cap or truncate `title`.
   Done when: scaffold fixtures contain no `Part 1` or `Part 2` heading, a 300-character title survives byte-for-byte in frontmatter and H1, and revision fixtures rewrite one area without touching the other.

3. Remove the mechanical conversion surface from `skills/sdw-spec/scripts/sdw_spec.cjs`: delete the `--to-dual-layer` parsing, the `toDualLayer` option, and its help line. Update `skills/sdw-spec/SKILL.md` with an explicit rewrite step: when the user says `rewrite the spec using the dual-layer spec format`, dispatch a fresh authoring subagent using the `refine` role, point it at the entire existing specification and `references/spec_standard.md`, and require it to read every section and rewrite the whole document in the canonical format while preserving intent, decisions, and acceptance criteria. The host writes the rewritten document through its normal file tools and runs `sdw-spec sync`; the validator is the pass/fail gate.
   Done when: `--to-dual-layer` is absent from the parser, option defaults, and help text, and `sdw-spec/SKILL.md` states the rewrite instruction and the full-document authoring requirement.

4. Remove legacy fallbacks from the `sdw-run` consumers. In `skills/sdw-run/scripts/spec_derivation.cjs`, make `isAgentReadySpec()` require the canonical split and EARS criteria in the plan area, and delete the `deriveAgentSpec()` synthesis branch that builds a spec from human bullets, legacy `## Description`, or `## Definition of Ready`. In `skills/sdw-run/scripts/spec_grilling.cjs`, read only the canonical human and plan areas; delete the `## Description` and `### Design Intent` fallback extraction. Keep `sdw_run.cjs`'s existing authoring validation and make its failure message name the rewrite instruction.
   Done when: consumer fixtures built in the canonical format pass, old-format fixtures are rejected, and no consumer test asserts legacy fallback behavior.

5. Make the Product Constitution independent of the specification body in `skills/sdw-project/scripts/sdw_project.cjs`. Keep the script's bookkeeping: frontmatter metadata (`id`, `title`, `status`), area assignment (ledger, Notes `- Area:` hint, subsystem hint, slug/title tokens, keyword families), the ledger, split/inline layout, managed markers, agent-state preservation, atomic writes, and `check` drift. Delete every specification-body read: `dualLayerBounds()`, `extractDualArea1CurrentState()`, `extractSpecDetail()`, `classifyDetailHeading()`, `extractSectionText()`, `summaryLead()`, `areaSummary()`'s spec fallback, `areaProse()`'s spec fallback, `areaDetailLines()`, `projectArchitectureLines()`'s spec fold, `mergedAreaDetail()`, the bucket classifier with its supersession keys, and the mechanical Current-state fallback that lifts prose from a specification. The agent reads each implemented specification as one artifact and writes the area's agent-state block from its own understanding; `update --spec` records the ledger row and preserves that prose verbatim. The agent-state block spans the whole area body (Current state plus the reconstructive sections) between the managed frame and the script-written `Delivered features` table, so the script no longer regenerates sections the agent owns. `bootstrap` on a constitution written before this change wraps each existing area body text into the agent-state block verbatim, so unchanged areas keep their content without re-authoring. When no block exists, `update` records the row, writes no invented prose, and reports `current-state-missing: <area>`; `check` reports that as drift and keeps the reconstructive-section completeness gate as a warning that `--strict` fails. `check` also reports `spec-validation: <slug> FAIL` as an advisory warning by calling the `sdw-spec` validator; folding never calls the validator and never parses a body. Re-scope `specDiscrepancies()` to the constitution's own declared surfaces and named target files so the code-evidence check survives without a specification parse.
   Done when: `sdw_project.cjs` contains no specification-body heading regex or section classifier, a canonical spec and a pre-change spec fold to identical ledger rows, area assignments, and `Delivered features` rows, a missing agent block reports `current-state-missing` without fabricated prose, `bootstrap` preserves every existing area body's text verbatim, and `check --strict` passes on a fully authored bundle.

6. Make reverse-specs emit the canonical specification shape in `skills/sdw-project/scripts/sdw_project.cjs`. `renderReverseSpec()` writes the full title as the first H1, the current-state prose directly below it, and `## Implementation Plan` above the generated steps and criteria; the generated plan carries `### Steps` with a `Done when:` gate per step, the exact files the constitution names, EARS acceptance criteria, invariants, negative scenarios, and the `validate_spec.cjs --mode=authoring` command, so the output satisfies the same authoring checks as a hand-written specification. `buildReverseSpecs()` validates every generated file with `validateFile(..., { mode: 'authoring' })` inside the staging directory before the generate-then-swap; any failure exits `1` and leaves the previous output directory intact. Reverse-specs keeps reading only the constitution bundle and never reads original specifications, `index.specs.md`, or product code.
   Done when: every generated file opens with its full title and `## Implementation Plan`, passes authoring validation, a deliberately invalid generated file aborts the run without replacing the previous directory, and `tests/sdw_project_reverse_specs.test.cjs` plus `tests/sdw_spec_dual_layer_reverse_scaffold.test.cjs` pass.

7. Rewrite `skills/sdw-spec/references/spec_standard.md` section 3 into one canonical format: title rules, human prose, `## Implementation Plan`, area detection, precedence, single-source rule, error codes, and the explicit LLM rewrite flow. Delete the single-layer section hierarchy, the legacy-spec bullets, the old pinned headings, and the `--to-dual-layer` documentation. Rewrite `skills/sdw-project/SKILL.md` steps 1, 2, 3, 5 and the "Agent synthesis (Current state)" section for agent-authored area bodies, `current-state-missing`, format independence, and the reverse-specs validation gate. Rewrite `skills/sdw-project/references/constitution_format.md` so the agent-state block owns the area body, reconstructive sections are agent-written from whole-specification reading, and no folding rule names a specification section heading. Update `GLOSSARY.md` so `Dual-layer specification`, the human area entry, and the agent area entry use the title-led and `## Implementation Plan` vocabulary. Check `README.md` and `FEATURES.md`; update only if they state the old format or the deterministic constitution fold. If the site data island changes, update `docs/index.html` copy through `node scripts/build-site.cjs` and run `tests/sdw_site.test.cjs` plus `tests/sdw_site_interactions.test.cjs`.
   Done when: the documentation describes exactly one specification format, every code sample uses `## Implementation Plan`, no constitution document names a specification body heading as a folding input, and the site tests pass when the island changes.

8. Rewrite the specification tests. In `tests/sdw_spec_dual_layer_areas.test.cjs`, `tests/sdw_spec_dual_layer_consumers.test.cjs`, `tests/sdw_spec_dual_layer_workflows.test.cjs`, and `tests/sdw_spec_dual_layer_reverse_scaffold.test.cjs`, replace fixtures with canonical specs. Delete tests that assert single-layer compatibility, old-heading detection, near-miss old markers, or `--to-dual-layer`. Add cases for the scaffold shape, a long title, title mismatch, missing plan, retired headings, near-miss plan headings, fenced heading-like lines, consumer splits, and the absence of the mechanical conversion surface. In `tests/sdw_project_constitution_core.test.cjs`, `tests/sdw_project_constitution_workflows.test.cjs`, `tests/sdw_project_constitution_area_inference.test.cjs`, `tests/sdw_project_constitution_reconstructive_core.test.cjs`, `tests/sdw_project_constitution_reconstructive_gate_safety.test.cjs`, `tests/sdw_project_constitution_reconstructive_workflows.test.cjs`, and `tests/sdw_project_reverse_specs.test.cjs`, delete assertions that a specification body heading drives folding or detail, add the format-independence pair (canonical and pre-change fixtures fold identically), the `current-state-missing` path, agent-block preservation across `bootstrap`, the `spec-validation` advisory warning, and the reverse-specs validator gate.
   Done when: `npm test` passes and the new negative fixtures fail with the expected error codes.

9. After the validator and tests pass, rewrite the imported specification for this issue in the canonical format using the flow from step 3. Remove the `## Part 1` and `## Part 2` headings, replace the H1 with the full issue title, keep every intent and acceptance criterion, and place the agent content under `## Implementation Plan`. This is the first reference conversion, ordered as part of this issue; every other pre-change spec stays untouched until the user orders its rewrite.
   Done when: `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <imported-spec>` prints `PASS` in the new format.

10. Run the delivery checks: `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`, `npm test`, `node skills/sdw-project/scripts/sdw_project.cjs bootstrap`, and `node skills/sdw-project/scripts/sdw_project.cjs check --strict` because `constitution.enabled` is true. Expect `sdw-spec sync` to report pre-change specs as `FAIL` and `check` to report each as a `spec-validation` warning; that is the deliberate consequence of removing compatibility, not a regression. Expect `current-state-missing` for any area the agent has not yet authored, and author those areas from their specifications before declaring the delivery complete. Retire the superseded memory decision `dual-layer-spec-legacy-compat` and correct the `--to-dual-layer` reference in `post-00149-dual-layer-batch-plan` with `memo upsert`, because this change removes the behavior they record.
    Done when: `sdw_rules doctor` exits `0`, `npm test` passes, the constitution is authored and `check --strict` exits `0`, the memory records are reconciled, and the only validation failures reported by `sync` are pre-change specs awaiting their explicit rewrite.

### Exact files and symbols

`skills/sdw-spec/scripts/validate_spec.cjs` (`splitCanonical`, `dualLayerFindings`, `validate`, `PLAN_HEADING`), `skills/sdw-spec/scripts/spec_creator.cjs` (`synthesizeCanonicalSpec`, `replaceArea1Body`, `replaceArea2Body`, `createSpecRevision`, `slugify`), `skills/sdw-spec/scripts/sdw_spec.cjs` (`parseArgs`, `showHelp`, `cmdUpdate`), `skills/sdw-spec/SKILL.md`, `skills/sdw-spec/references/spec_standard.md`, `skills/sdw-run/scripts/spec_derivation.cjs` (`dualLayerArea2`, `isAgentReadySpec`, `deriveAgentSpec`), `skills/sdw-run/scripts/spec_grilling.cjs` (`dualLayerAreas`, `extractArchitecturalApproach`, `extractTestPlan`), `skills/sdw-run/scripts/sdw_run.cjs` (authoring validation error path), `skills/sdw-project/scripts/sdw_project.cjs` (`dualLayerBounds`, `extractDualArea1CurrentState`, `extractSpecDetail`, `classifyDetailHeading`, `extractSectionText`, `summaryLead`, `areaSummary`, `areaProse`, `areaDetailLines`, `projectArchitectureLines`, `mergedAreaDetail`, `specDiscrepancies`, `cmdUpdate`, `cmdBootstrap`, `cmdCheck`, `renderReverseSpec`, `buildReverseSpecs`), `skills/sdw-project/SKILL.md`, `skills/sdw-project/references/constitution_format.md`, `GLOSSARY.md`, `tests/sdw_spec_dual_layer_areas.test.cjs`, `tests/sdw_spec_dual_layer_consumers.test.cjs`, `tests/sdw_spec_dual_layer_workflows.test.cjs`, `tests/sdw_spec_dual_layer_reverse_scaffold.test.cjs`, `tests/sdw_project_constitution_core.test.cjs`, `tests/sdw_project_constitution_workflows.test.cjs`, `tests/sdw_project_constitution_area_inference.test.cjs`, `tests/sdw_project_constitution_reconstructive_core.test.cjs`, `tests/sdw_project_constitution_reconstructive_gate_safety.test.cjs`, `tests/sdw_project_constitution_reconstructive_workflows.test.cjs`, `tests/sdw_project_reverse_specs.test.cjs`.

### Prior Work Sweep

- Spec 00149 introduced the dual-layer format and pinned `## Part 1 — For humans` and `## Part 2 — For the implementing agent`; its design table left the exact headings open at authoring time. The headings then hardened into validator constants, consumer parsers, scaffolds, and tests.
- Spec 00134 introduced the constitution's reconstructive detail and code evidence from structured specification sections; spec 00135 added reverse-specs; spec 00090 owns the Summary-lead fallback; spec 00141 added the Memory Reconciliation gate. All five specification files exist under `.sdw/specs/`.
- `memo search "dual-layer"` returns decision `dual-layer-spec-legacy-compat` (legacy specs stay valid and `sdw-run` accepts both formats), decision `issue-206-runs-after-225-dual-layer-adaptation` (post-format adaptation of memory enrichment surfaces), and plan `post-00149-dual-layer-batch-plan` (rewrite pending specs with `sdw-spec update --to-dual-layer`).
- `sdw-project` currently has no validator call: `parseSpecFile()` derives title, summary, detail, and Area 1 current state from specification body headings, and `renderReverseSpec()` emits the legacy `# Specification — <title>` plus `## Description` shape.
- The four `tests/sdw_spec_dual_layer_*.test.cjs` files and the constitution test files encode the current coupling. No prior specification covers a title-led human area, an `## Implementation Plan` marker, a format-independent constitution, or a validator-gated reverse-specs output.

### Acceptance Criteria

Mapping: the issue's own requirement list is AC1-AC25; the prepared Acceptance sketch flattened the same 25 items in the same order. Each issue requirement maps one-to-one, in order, to the criterion below with the same number. No requirement is merged, split, or dropped.

- AC1: When `sdw-spec new` or `sdw-spec import` prepares a specification, the system shall write the full title as the first H1 after the frontmatter with no character limit.
- AC2: The system shall place the human prose area directly after the H1 title without a `## Part 1 — For humans` heading.
- AC3: The system shall use the exact heading `## Implementation Plan` for the agent area.
- AC4: If a specification lacks the H1 title or the `## Implementation Plan` heading, then the validator shall fail authoring validation with an actionable error and no single-layer or legacy fallback.
- AC5: If a specification carries the retired `## Part 1 — For humans` or `## Part 2 — For the implementing agent` heading, then the validator shall fail with an `area-legacy-heading` error that names `## Implementation Plan` and the rewrite instruction.
- AC6: When the H1 title text differs from the frontmatter `title` value, the validator shall fail with a `title-mismatch` error.
- AC7: When a specification title exceeds 200 characters, the system shall preserve the complete title in the frontmatter and the H1 without truncation.
- AC8: When `sdw-run` loads a specification that is not in the canonical format, the system shall stop before planning with an error naming the rewrite instruction.
- AC9: When the user requests `rewrite the spec using the dual-layer spec format`, the `sdw-spec` workflow shall dispatch an authoring pass that reads the entire specification and rewrites it in the canonical format while preserving intent.
- AC10: The system shall remove the `--to-dual-layer` option and the `migrateLegacyToDualLayer` conversion path.
- AC11: The system shall parse the human area as the content between the H1 title and `## Implementation Plan` and the agent area as the content after `## Implementation Plan` in `spec_derivation.cjs`, `spec_grilling.cjs`, and `sdw_run.cjs`.
- AC12: When `sdw-spec sync` validates a pre-change specification, the system shall report validation `FAIL` without rewriting the file.
- AC13: The system shall document the canonical format and the rewrite instruction in `spec_standard.md`, `GLOSSARY.md`, and `sdw-spec/SKILL.md`.
- AC14: If a near-miss heading such as `## Implementation plan` or `## Implementation Details` appears, then the validator shall fail closed with an `area-malformed` error.
- AC15: When a heading-like line appears inside a fenced code block, the system shall ignore it for format detection.
- AC16: The system shall restrict `sdw_project.cjs` specification reads to frontmatter metadata, slug, title, and area hints, and shall derive constitution body content only from agent-authored prose.
- AC17: The system shall remove `dualLayerBounds`, `extractDualArea1CurrentState`, `extractSpecDetail`, `classifyDetailHeading`, `extractSectionText`, `summaryLead`, `areaDetailLines`, and the specification-body fallbacks in `areaSummary` and `areaProse` from `sdw_project.cjs`.
- AC18: When `sdw-project update --spec <slug>` runs and the target area carries no agent-state block, the system shall record the ledger row, write no derived prose, and report `current-state-missing: <area>`.
- AC19: When `sdw-project bootstrap` runs on a constitution written before this change, the system shall preserve each existing area body's text verbatim inside a new agent-state block.
- AC20: When `sdw-project check` runs, the system shall report a missing agent-state block as drift and a missing or placeholder reconstructive section as a warning that `--strict` fails.
- AC21: When `sdw-project check` runs, the system shall report `spec-validation: <slug> FAIL` for each implemented specification that fails authoring validation.
- AC22: The reverse-specs generator shall write each generated specification with the full title as the first H1, the human prose directly below it, and `## Implementation Plan` above the generated steps and criteria.
- AC23: If a generated reverse specification fails `validate_spec.cjs --mode=authoring`, then the `sdw-project reverse-specs` command shall exit `1` before swapping the output directory and leave the previous directory intact.
- AC24: The system shall verify constitution-declared concrete surfaces against the delivered code named in the constitution, and shall not require a specification body parse.
- AC25: When two implemented specifications carry different body heading shapes, the `sdw-project update` command shall record identical ledger rows, area assignments, and `Delivered features` rows for both.

## Invariants & Edge Cases

- Producers: `synthesizeCanonicalSpec()` is the only scaffold producer for `new` and `import`; the `sdw-spec` rewrite step produces full-document rewrites; `replaceArea1Body()` and `replaceArea2Body()` produce targeted area replacements for revisions. On the constitution side the agent is the only producer of area body prose; the script produces the managed frame, ledger, layout, and `Delivered features` table.
- Consumers: `validate_spec.cjs` is the single format authority; `sdw-run` derivation, grilling, and dispatch consume the human and plan areas; `sdw-project` consumes frontmatter metadata and area hints only and folds agent-authored prose; `sdw-spec` sync and index health consume the validator result; tests and documentation consume the same vocabulary.
- Ordering keys: the H1 is the first non-empty line after frontmatter; `## Implementation Plan` is the first matching heading after the H1 outside fenced code blocks; the human area ends where the plan heading begins; the title comparison is exact after frontmatter quote stripping. Constitution ledger order still follows `index.specs.md` completed rows, then `specDate`, then prefix.
- Legacy data: every pre-change specification is invalid until rewritten. The validator has no single-layer branch, no old-heading detection, and no mechanical migration. `sdw-spec sync` records `FAIL`; `sdw-run` refuses to start; `sdw-project` folds any implemented spec by metadata and reports `spec-validation: <slug> FAIL` as an advisory warning. Historical run artifacts under `.sdw/state` are not parsed and are not rewritten.
- Constitution data: the agent-state block owns the area body between the managed frame and `Delivered features`. `update` and non-force `bootstrap` preserve it verbatim; `bootstrap --force` resets it to empty blocks and reports `current-state-missing` until the agent authors them. A block the agent never writes yields no prose; the script fills nothing.
- Code evidence: the constitution's own declared target files, config keys, interfaces, and exit codes are the evidence corpus. A surface the constitution does not declare is absent; code-only behavior never originates a constitution entry.
- Multi-attempt and failure-after-success sequences: a partial rewrite that leaves an old heading fails closed with `area-legacy-heading`; the LLM rewrite loops on validator failures until PASS; a rewrite that changes the frontmatter title without changing the H1 fails with `title-mismatch`; a second rewrite of an already canonical spec preserves the canonical structure; a failed reverse-specs validation leaves the previous output directory intact and a retry starts from the same bundle.
- Edge cases: titles longer than 200 characters keep every character; titles containing Markdown punctuation stay verbatim; a heading-like line inside a fence never starts or ends an area; an empty human area or empty plan area fails with the existing per-area content errors; an H1 inside a fence before the real title does not satisfy `title-missing`; a specification with no `## Summary`, `## Description`, or `## Acceptance Criteria` still folds because the constitution never reads those headings.

### Negative scenarios

- A pre-change spec with `## Part 1 — For humans` and `## Part 2 — For the implementing agent` fails with `area-legacy-heading` and names the rewrite instruction; it never passes as a legacy format.
- A spec with no H1 after frontmatter fails with `title-missing`; a spec with prose before the H1 fails with `title-not-first`.
- A spec with no `## Implementation Plan` heading fails with `plan-missing`; the validator does not fall back to `## Description` and `## Acceptance Criteria`.
- A canonical spec whose H1 says one title and whose frontmatter says another fails with `title-mismatch`.
- `## Implementation plan`, `## Implementation Details`, and `## Implementation-Plan` fail with `area-malformed`; they are not accepted as the plan heading.
- A code fence containing `## Implementation Plan` before the real heading does not create an early plan boundary.
- `sdw-spec update --to-dual-layer` has no parser entry, option default, or help line; no code path calls `migrateLegacyToDualLayer()`.
- `sdw-run` on an old spec stops before planning with an error that names `rewrite the spec using the dual-layer spec format`.
- A canonical spec and a pre-change spec with different body headings fold to identical ledger rows, area assignments, and `Delivered features` rows; neither body shape changes the fold.
- An area with no agent-state block reports `current-state-missing: <area>`, keeps its ledger row, and gains no invented summary.
- `sdw-project check` on a pre-change spec reports `spec-validation: <slug> FAIL` as a warning; folding still records the row.
- A reverse specification that omits `## Implementation Plan` fails the validator gate, exits `1`, and leaves the previous `reverse-specs` directory unchanged.
- A reverse specification that emits the retired `## Part 2 — For the implementing agent` heading fails the validator gate before the swap.

### Validation

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <imported-spec>`
- `node --test tests/sdw_spec_dual_layer_areas.test.cjs tests/sdw_spec_dual_layer_consumers.test.cjs tests/sdw_spec_dual_layer_workflows.test.cjs tests/sdw_spec_dual_layer_reverse_scaffold.test.cjs`
- `node --test tests/sdw_project_constitution_core.test.cjs tests/sdw_project_constitution_workflows.test.cjs tests/sdw_project_constitution_area_inference.test.cjs tests/sdw_project_constitution_reconstructive_core.test.cjs tests/sdw_project_constitution_reconstructive_gate_safety.test.cjs tests/sdw_project_constitution_reconstructive_workflows.test.cjs tests/sdw_project_reverse_specs.test.cjs`
- `npm test`
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`
- `node skills/sdw-project/scripts/sdw_project.cjs bootstrap`
- `node skills/sdw-project/scripts/sdw_project.cjs check --strict`
- `node skills/sdw-project/scripts/sdw_project.cjs reverse-specs --force` followed by `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring` on every generated file
- `node scripts/build-site.cjs` followed by `node --test tests/sdw_site.test.cjs tests/sdw_site_interactions.test.cjs` when site data changes

## Memory Reconciliation

- Consulted: on 2026-12-15, `node skills/sdw-memory/scripts/sdw_memory.cjs query "246 spec template legacy format constitution" --backend auto` returned 5 hints: trap `single-use-abstractions`, constitution hint `.sdw/specs/constitution/area-general.md`, and history prompts from runs 00089 and 00090; no hint describes the pinned headings, the legacy fallback, or the constitution's specification-body coupling. A follow-up `memo search "dual-layer"` returned decision `dual-layer-spec-legacy-compat`, decision `issue-206-runs-after-225-dual-layer-adaptation`, and plan `post-00149-dual-layer-batch-plan`.
- Fixed by this spec: `dual-layer-spec-legacy-compat` is contradicted because legacy specs become invalid, `sdw-run` accepts one format only, and `--to-dual-layer` is removed; `post-00149-dual-layer-batch-plan` is contradicted because its `sdw-spec update --to-dual-layer` step no longer exists and the LLM rewrite replaces it. Both records are reconciled in delivery step 10.
- Not fixed: `issue-206-runs-after-225-dual-layer-adaptation` keeps sequencing the memory-enrichment adaptation after the format work; it describes a different subsystem and is not changed by this spec. The `single-use-abstractions` trap governs speculative class factories and is unrelated.
```

## Already-Satisfied Advisory

Non-blocking signals that this pending specification may already be satisfied by earlier work:

- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-general.md] area:general: general collects cross-cutting execution controls that no single sdw- skill token owns: branching, specification metadata, test discipline, quality evaluation, harness dispatch, and model configuration. Branching is configuration-driven: presets and lanes model trunk-based, Git Flow, and environment-lane repositories,
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-general.md] area:general: Prefix Feature --- --- 00027 LLM-Judge Conformance Scoring 00040 SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync 00041 Versioned spec files for creation, editing, and drift repair 00042 Reduce repeated full test suite runs during task implementation 00063 Orchestrator checkpoint commits
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: sdw-run executes exactly one specification through an eight-step, state-backed pipeline, from ingestion and refinement through implementation, scoring, delivery, review, and pull-request shipping. Step 1 resolves the project root, creates isolated run state under .sdw/state/{runId}.state.json , activates the configured
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Prefix Feature --- --- 00001 SDW Implement Orchestrator Skill 00004 Rename sdw-implement to sdw-orch (sdw-orchestrator) 00005 SDW Orchestrator Multi-Spec Batch Execution 00010 SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees 00013 SDW Orchestrator Refinement Step & Pre-
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: sdw-spec owns the specification lifecycle: authoring, validation, registry synchronization, status transitions, import, archival, and drift repair. init bootstraps {specsDir}/index.specs.md ; list shows registered specifications with statuses and validation health; sync reconciles the registry against on-disk specifica
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: Prefix Feature --- --- 00002 SDW Spec Management Skill 00038 SDW Spec Drift Repair 00077 Bugfix Specification Type and Router Intent Support 00082 sdw-spec: index.specs.md round-trip corrupts rows when a spec title contains a pipe (parse ignores escaped pipes) 00131 sdw-spec import: synthesized acceptance criteria are
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-scm.md] area:scm: scm is the explicit source-control surface: one configured provider drives GitHub or Azure DevOps operations, repository automation runs through GitHub Actions, and imported tracker items close through the delivering pull request. scmProvider in .sdw/config.json selects the active provider ( github or azure-devops ); n
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-scm.md] area:scm: Prefix Feature --- --- 00011 GitHub Actions Integration — CI, Agentic Code Review, and Skills Distribution 00012 SCM Provider Selection — Explicit GitHub/Azure DevOps Routing with Safe Disable 00051 issue linkage: imported SCM issues close automatically when the implementing pull request references the source item id 0
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-ship-pr.md] area:sdw-ship-pr: sdw-ship-pr owns the delivery tail: pre-PR verification gates, branch publishing, pull-request creation or reuse, check polling, review-thread convergence, and merge handoff. It runs standalone or as the sdw-run Step 8 delegate, carrying the active run id and specification slug into its gates and evidence. Pre-PR gates
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-ship-pr.md] area:sdw-ship-pr: Prefix Feature --- --- 00024 SDW Ship PR Skill — Standalone Delivery, SCM Submission, and Review Convergence 00050 sdw-ship-pr native pre-PR enforcement: gate shipping on run-state evidence and discovered consumer prepare obligations 00059 SDW Review Thread Fidelity — Full Thread Content in list-threads and the Fixer I
