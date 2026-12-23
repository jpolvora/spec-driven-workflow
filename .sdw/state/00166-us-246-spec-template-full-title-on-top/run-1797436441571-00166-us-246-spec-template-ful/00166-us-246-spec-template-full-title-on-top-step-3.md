# Step 3 Artifact: DAG Plan

- **Specification Slug:** 00166-us-246-spec-template-full-title-on-top
- **Run ID:** run-1797436441571-00166-us-246-spec-template-ful
- **Step:** 3 (DAG Generation)
- **Status:** completed
- **Exec Mode:** sequential
- **Generated At:** 2026-12-16T15:54:16.539Z

## Complexity Analysis

- **Level:** complex
- **Acceptance Criteria Count:** 25
- **Detected Touchpoints:** cli, state, vcs, pr, ui

## Task Decomposition

| Task ID | Title | Dependencies | Covered ACs | Target Files |
|---|---|---|---|---|
| task-1-test | 00166-us-246-spec-template-full-title-on-top — Test Authoring (Core Logic & Foundation) | none | AC1, AC2, AC3, AC4, AC5, AC6, AC7, AC8 | `tests/sdw_project_reverse_specs.test.cjs`<br>`tests/sdw_spec_dual_layer_reverse_scaffold.test.cjs`<br>`tests/sdw_site.test.cjs`<br>`tests/sdw_site_interactions.test.cjs`<br>`tests/sdw_spec_dual_layer_areas.test.cjs`<br>`tests/sdw_spec_dual_layer_consumers.test.cjs`<br>`tests/sdw_spec_dual_layer_workflows.test.cjs`<br>`tests/sdw_project_constitution_core.test.cjs`<br>`tests/sdw_project_constitution_workflows.test.cjs`<br>`tests/sdw_project_constitution_area_inference.test.cjs`<br>`tests/sdw_project_constitution_reconstructive_core.test.cjs`<br>`tests/sdw_project_constitution_reconstructive_gate_safety.test.cjs`<br>`tests/sdw_project_constitution_reconstructive_workflows.test.cjs` |
| task-1-impl | 00166-us-246-spec-template-full-title-on-top — Core Logic & Foundation | task-1-test | AC1, AC2, AC3, AC4, AC5, AC6, AC7, AC8 | `skills/sdw-spec/references/spec_standard.md`<br>`skills/sdw-project/SKILL.md`<br>`skills/sdw-project/references/constitution_format.md`<br>`sdw-spec/SKILL.md`<br>`skills/sdw-spec/scripts/validate_spec.cjs` |
| task-2-test | 00166-us-246-spec-template-full-title-on-top — Test Authoring (Workflows & Integration) | task-1-impl | AC9, AC10, AC11, AC12, AC13, AC14, AC15, AC16 | `tests/sdw_project_reverse_specs.test.cjs`<br>`tests/sdw_spec_dual_layer_reverse_scaffold.test.cjs`<br>`tests/sdw_site.test.cjs`<br>`tests/sdw_site_interactions.test.cjs`<br>`tests/sdw_spec_dual_layer_areas.test.cjs`<br>`tests/sdw_spec_dual_layer_consumers.test.cjs`<br>`tests/sdw_spec_dual_layer_workflows.test.cjs`<br>`tests/sdw_project_constitution_core.test.cjs`<br>`tests/sdw_project_constitution_workflows.test.cjs`<br>`tests/sdw_project_constitution_area_inference.test.cjs`<br>`tests/sdw_project_constitution_reconstructive_core.test.cjs`<br>`tests/sdw_project_constitution_reconstructive_gate_safety.test.cjs`<br>`tests/sdw_project_constitution_reconstructive_workflows.test.cjs` |
| task-2-impl | 00166-us-246-spec-template-full-title-on-top — Workflows & Integration | task-2-test | AC9, AC10, AC11, AC12, AC13, AC14, AC15, AC16 | `skills/sdw-spec/scripts/spec_creator.cjs`<br>`skills/sdw-spec/scripts/sdw_spec.cjs`<br>`skills/sdw-run/scripts/spec_derivation.cjs`<br>`skills/sdw-run/scripts/spec_grilling.cjs`<br>`skills/sdw-project/scripts/sdw_project.cjs` |
| task-3-test | 00166-us-246-spec-template-full-title-on-top — Test Authoring (Task 3) | task-2-impl | AC17, AC18, AC19, AC20, AC21, AC22, AC23, AC24 | `tests/sdw_project_reverse_specs.test.cjs`<br>`tests/sdw_spec_dual_layer_reverse_scaffold.test.cjs`<br>`tests/sdw_site.test.cjs`<br>`tests/sdw_site_interactions.test.cjs`<br>`tests/sdw_spec_dual_layer_areas.test.cjs`<br>`tests/sdw_spec_dual_layer_consumers.test.cjs`<br>`tests/sdw_spec_dual_layer_workflows.test.cjs`<br>`tests/sdw_project_constitution_core.test.cjs`<br>`tests/sdw_project_constitution_workflows.test.cjs`<br>`tests/sdw_project_constitution_area_inference.test.cjs`<br>`tests/sdw_project_constitution_reconstructive_core.test.cjs`<br>`tests/sdw_project_constitution_reconstructive_gate_safety.test.cjs`<br>`tests/sdw_project_constitution_reconstructive_workflows.test.cjs` |
| task-3-impl | 00166-us-246-spec-template-full-title-on-top — Task 3 | task-3-test | AC17, AC18, AC19, AC20, AC21, AC22, AC23, AC24 | `.sdw/config.json`<br>`skills/sdw-spec/SKILL.md`<br>`references/spec_standard.md`<br>`docs/index.html`<br>`scripts/build-site.cjs` |
| task-4-test | 00166-us-246-spec-template-full-title-on-top — Test Authoring (Task 4) | task-3-impl | AC25 | `tests/sdw_project_reverse_specs.test.cjs`<br>`tests/sdw_spec_dual_layer_reverse_scaffold.test.cjs`<br>`tests/sdw_site.test.cjs`<br>`tests/sdw_site_interactions.test.cjs`<br>`tests/sdw_spec_dual_layer_areas.test.cjs`<br>`tests/sdw_spec_dual_layer_consumers.test.cjs`<br>`tests/sdw_spec_dual_layer_workflows.test.cjs`<br>`tests/sdw_project_constitution_core.test.cjs`<br>`tests/sdw_project_constitution_workflows.test.cjs`<br>`tests/sdw_project_constitution_area_inference.test.cjs`<br>`tests/sdw_project_constitution_reconstructive_core.test.cjs`<br>`tests/sdw_project_constitution_reconstructive_gate_safety.test.cjs`<br>`tests/sdw_project_constitution_reconstructive_workflows.test.cjs` |
| task-4-impl | 00166-us-246-spec-template-full-title-on-top — Task 4 | task-4-test | AC25 | `skills/sdw-rules/scripts/sdw_rules.cjs`<br>`skills/sdw-run/scripts/sdw_run.cjs`<br>`skills/sdw-memory/scripts/sdw_memory.cjs`<br>`.sdw/specs/constitution/area-general.md`<br>`GLOSSARY.md` |

## Exact Files Coverage

n/a: no Exact files declared

## Task Context Prompts

### Context Prompt: `00166-task-1-test` — 00166-us-246-spec-template-full-title-on-top — Test Authoring (Core Logic & Foundation)

```markdown
You are authoring tests for Task 1 of "00166-us-246-spec-template-full-title-on-top". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: When `sdw-spec new` or `sdw-spec import` prepares a specification, the system shall write the full title as the first H1 after the frontmatter with no character limit.
- AC2: The system shall place the human prose area directly after the H1 title without a `## Part 1 — For humans` heading.
- AC3: The system shall use the exact heading `## Implementation Plan` for the agent area.
- AC4: If a specification lacks the H1 title or the `## Implementation Plan` heading, then the validator shall fail authoring validation with an actionable error and no single-layer or legacy fallback.
- AC5: If a specification carries the retired `## Part 1 — For humans` or `## Part 2 — For the implementing agent` heading, then the validator shall fail with an `area-legacy-heading` error that names `## Implementation Plan` and the rewrite instruction.
- AC6: When the H1 title text differs from the frontmatter `title` value, the validator shall fail with a `title-mismatch` error.
- AC7: When a specification title exceeds 200 characters, the system shall preserve the complete title in the frontmatter and the H1 without truncation.
- AC8: When `sdw-run` loads a specification that is not in the canonical format, the system shall stop before planning with an error naming the rewrite instruction.

Architectural Approach:
Replace the current dual-layer specification template's reader-named headings with one canonical format whose structure is implicit. The full human-readable title becomes the H1 with no SDW character limit, plain human prose follows it directly, and the implementing agent area is named `## Implementation Plan`. Remove every legacy single-layer fallback, old-heading parser, near-miss marker, and mechanical migration path so the validator recognizes exactly one format. Make the Product Constitution independent of the specification body shape: the agent reads each specification as one artifact and writes the constitution area from its own understanding, while the script keeps only bookkeeping, layout, markers, ledger, and drift checks. Reverse-specs emits the canonical specification shape and is validator-gated before it swaps its output.

Test Plan:
A pre-change spec with `## Part 1 — For humans` and `## Part 2 — For the implementing agent` fails with `area-legacy-heading` and names the rewrite instruction; it never passes as a legacy format.
```

### Context Prompt: `00166-task-1-impl` — 00166-us-246-spec-template-full-title-on-top — Core Logic & Foundation

```markdown
You are implementing Task 1 for "00166-us-246-spec-template-full-title-on-top". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC1: When `sdw-spec new` or `sdw-spec import` prepares a specification, the system shall write the full title as the first H1 after the frontmatter with no character limit.
- AC2: The system shall place the human prose area directly after the H1 title without a `## Part 1 — For humans` heading.
- AC3: The system shall use the exact heading `## Implementation Plan` for the agent area.
- AC4: If a specification lacks the H1 title or the `## Implementation Plan` heading, then the validator shall fail authoring validation with an actionable error and no single-layer or legacy fallback.
- AC5: If a specification carries the retired `## Part 1 — For humans` or `## Part 2 — For the implementing agent` heading, then the validator shall fail with an `area-legacy-heading` error that names `## Implementation Plan` and the rewrite instruction.
- AC6: When the H1 title text differs from the frontmatter `title` value, the validator shall fail with a `title-mismatch` error.
- AC7: When a specification title exceeds 200 characters, the system shall preserve the complete title in the frontmatter and the H1 without truncation.
- AC8: When `sdw-run` loads a specification that is not in the canonical format, the system shall stop before planning with an error naming the rewrite instruction.

Architectural Approach:
Replace the current dual-layer specification template's reader-named headings with one canonical format whose structure is implicit. The full human-readable title becomes the H1 with no SDW character limit, plain human prose follows it directly, and the implementing agent area is named `## Implementation Plan`. Remove every legacy single-layer fallback, old-heading parser, near-miss marker, and mechanical migration path so the validator recognizes exactly one format. Make the Product Constitution independent of the specification body shape: the agent reads each specification as one artifact and writes the constitution area from its own understanding, while the script keeps only bookkeeping, layout, markers, ledger, and drift checks. Reverse-specs emits the canonical specification shape and is validator-gated before it swaps its output.

Test Plan:
A pre-change spec with `## Part 1 — For humans` and `## Part 2 — For the implementing agent` fails with `area-legacy-heading` and names the rewrite instruction; it never passes as a legacy format.
```

### Context Prompt: `00166-task-2-test` — 00166-us-246-spec-template-full-title-on-top — Test Authoring (Workflows & Integration)

```markdown
You are authoring tests for Task 2 of "00166-us-246-spec-template-full-title-on-top". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC9: When the user requests `rewrite the spec using the dual-layer spec format`, the `sdw-spec` workflow shall dispatch an authoring pass that reads the entire specification and rewrites it in the canonical format while preserving intent.
- AC10: The system shall remove the `--to-dual-layer` option and the `migrateLegacyToDualLayer` conversion path.
- AC11: The system shall parse the human area as the content between the H1 title and `## Implementation Plan` and the agent area as the content after `## Implementation Plan` in `spec_derivation.cjs`, `spec_grilling.cjs`, and `sdw_run.cjs`.
- AC12: When `sdw-spec sync` validates a pre-change specification, the system shall report validation `FAIL` without rewriting the file.
- AC13: The system shall document the canonical format and the rewrite instruction in `spec_standard.md`, `GLOSSARY.md`, and `sdw-spec/SKILL.md`.
- AC14: If a near-miss heading such as `## Implementation plan` or `## Implementation Details` appears, then the validator shall fail closed with an `area-malformed` error.
- AC15: When a heading-like line appears inside a fenced code block, the system shall ignore it for format detection.
- AC16: The system shall restrict `sdw_project.cjs` specification reads to frontmatter metadata, slug, title, and area hints, and shall derive constitution body content only from agent-authored prose.

Architectural Approach:
Replace the current dual-layer specification template's reader-named headings with one canonical format whose structure is implicit. The full human-readable title becomes the H1 with no SDW character limit, plain human prose follows it directly, and the implementing agent area is named `## Implementation Plan`. Remove every legacy single-layer fallback, old-heading parser, near-miss marker, and mechanical migration path so the validator recognizes exactly one format. Make the Product Constitution independent of the specification body shape: the agent reads each specification as one artifact and writes the constitution area from its own understanding, while the script keeps only bookkeeping, layout, markers, ledger, and drift checks. Reverse-specs emits the canonical specification shape and is validator-gated before it swaps its output.

Test Plan:
A pre-change spec with `## Part 1 — For humans` and `## Part 2 — For the implementing agent` fails with `area-legacy-heading` and names the rewrite instruction; it never passes as a legacy format.
```

### Context Prompt: `00166-task-2-impl` — 00166-us-246-spec-template-full-title-on-top — Workflows & Integration

```markdown
You are implementing Task 2 for "00166-us-246-spec-template-full-title-on-top". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC9: When the user requests `rewrite the spec using the dual-layer spec format`, the `sdw-spec` workflow shall dispatch an authoring pass that reads the entire specification and rewrites it in the canonical format while preserving intent.
- AC10: The system shall remove the `--to-dual-layer` option and the `migrateLegacyToDualLayer` conversion path.
- AC11: The system shall parse the human area as the content between the H1 title and `## Implementation Plan` and the agent area as the content after `## Implementation Plan` in `spec_derivation.cjs`, `spec_grilling.cjs`, and `sdw_run.cjs`.
- AC12: When `sdw-spec sync` validates a pre-change specification, the system shall report validation `FAIL` without rewriting the file.
- AC13: The system shall document the canonical format and the rewrite instruction in `spec_standard.md`, `GLOSSARY.md`, and `sdw-spec/SKILL.md`.
- AC14: If a near-miss heading such as `## Implementation plan` or `## Implementation Details` appears, then the validator shall fail closed with an `area-malformed` error.
- AC15: When a heading-like line appears inside a fenced code block, the system shall ignore it for format detection.
- AC16: The system shall restrict `sdw_project.cjs` specification reads to frontmatter metadata, slug, title, and area hints, and shall derive constitution body content only from agent-authored prose.

Architectural Approach:
Replace the current dual-layer specification template's reader-named headings with one canonical format whose structure is implicit. The full human-readable title becomes the H1 with no SDW character limit, plain human prose follows it directly, and the implementing agent area is named `## Implementation Plan`. Remove every legacy single-layer fallback, old-heading parser, near-miss marker, and mechanical migration path so the validator recognizes exactly one format. Make the Product Constitution independent of the specification body shape: the agent reads each specification as one artifact and writes the constitution area from its own understanding, while the script keeps only bookkeeping, layout, markers, ledger, and drift checks. Reverse-specs emits the canonical specification shape and is validator-gated before it swaps its output.

Test Plan:
A pre-change spec with `## Part 1 — For humans` and `## Part 2 — For the implementing agent` fails with `area-legacy-heading` and names the rewrite instruction; it never passes as a legacy format.
```

### Context Prompt: `00166-task-3-test` — 00166-us-246-spec-template-full-title-on-top — Test Authoring (Task 3)

```markdown
You are authoring tests for Task 3 of "00166-us-246-spec-template-full-title-on-top". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC17: The system shall remove `dualLayerBounds`, `extractDualArea1CurrentState`, `extractSpecDetail`, `classifyDetailHeading`, `extractSectionText`, `summaryLead`, `areaDetailLines`, and the specification-body fallbacks in `areaSummary` and `areaProse` from `sdw_project.cjs`.
- AC18: When `sdw-project update --spec <slug>` runs and the target area carries no agent-state block, the system shall record the ledger row, write no derived prose, and report `current-state-missing: <area>`.
- AC19: When `sdw-project bootstrap` runs on a constitution written before this change, the system shall preserve each existing area body's text verbatim inside a new agent-state block.
- AC20: When `sdw-project check` runs, the system shall report a missing agent-state block as drift and a missing or placeholder reconstructive section as a warning that `--strict` fails.
- AC21: When `sdw-project check` runs, the system shall report `spec-validation: <slug> FAIL` for each implemented specification that fails authoring validation.
- AC22: The reverse-specs generator shall write each generated specification with the full title as the first H1, the human prose directly below it, and `## Implementation Plan` above the generated steps and criteria.
- AC23: If a generated reverse specification fails `validate_spec.cjs --mode=authoring`, then the `sdw-project reverse-specs` command shall exit `1` before swapping the output directory and leave the previous directory intact.
- AC24: The system shall verify constitution-declared concrete surfaces against the delivered code named in the constitution, and shall not require a specification body parse.

Architectural Approach:
Replace the current dual-layer specification template's reader-named headings with one canonical format whose structure is implicit. The full human-readable title becomes the H1 with no SDW character limit, plain human prose follows it directly, and the implementing agent area is named `## Implementation Plan`. Remove every legacy single-layer fallback, old-heading parser, near-miss marker, and mechanical migration path so the validator recognizes exactly one format. Make the Product Constitution independent of the specification body shape: the agent reads each specification as one artifact and writes the constitution area from its own understanding, while the script keeps only bookkeeping, layout, markers, ledger, and drift checks. Reverse-specs emits the canonical specification shape and is validator-gated before it swaps its output.

Test Plan:
A pre-change spec with `## Part 1 — For humans` and `## Part 2 — For the implementing agent` fails with `area-legacy-heading` and names the rewrite instruction; it never passes as a legacy format.
```

### Context Prompt: `00166-task-3-impl` — 00166-us-246-spec-template-full-title-on-top — Task 3

```markdown
You are implementing Task 3 for "00166-us-246-spec-template-full-title-on-top". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC17: The system shall remove `dualLayerBounds`, `extractDualArea1CurrentState`, `extractSpecDetail`, `classifyDetailHeading`, `extractSectionText`, `summaryLead`, `areaDetailLines`, and the specification-body fallbacks in `areaSummary` and `areaProse` from `sdw_project.cjs`.
- AC18: When `sdw-project update --spec <slug>` runs and the target area carries no agent-state block, the system shall record the ledger row, write no derived prose, and report `current-state-missing: <area>`.
- AC19: When `sdw-project bootstrap` runs on a constitution written before this change, the system shall preserve each existing area body's text verbatim inside a new agent-state block.
- AC20: When `sdw-project check` runs, the system shall report a missing agent-state block as drift and a missing or placeholder reconstructive section as a warning that `--strict` fails.
- AC21: When `sdw-project check` runs, the system shall report `spec-validation: <slug> FAIL` for each implemented specification that fails authoring validation.
- AC22: The reverse-specs generator shall write each generated specification with the full title as the first H1, the human prose directly below it, and `## Implementation Plan` above the generated steps and criteria.
- AC23: If a generated reverse specification fails `validate_spec.cjs --mode=authoring`, then the `sdw-project reverse-specs` command shall exit `1` before swapping the output directory and leave the previous directory intact.
- AC24: The system shall verify constitution-declared concrete surfaces against the delivered code named in the constitution, and shall not require a specification body parse.

Architectural Approach:
Replace the current dual-layer specification template's reader-named headings with one canonical format whose structure is implicit. The full human-readable title becomes the H1 with no SDW character limit, plain human prose follows it directly, and the implementing agent area is named `## Implementation Plan`. Remove every legacy single-layer fallback, old-heading parser, near-miss marker, and mechanical migration path so the validator recognizes exactly one format. Make the Product Constitution independent of the specification body shape: the agent reads each specification as one artifact and writes the constitution area from its own understanding, while the script keeps only bookkeeping, layout, markers, ledger, and drift checks. Reverse-specs emits the canonical specification shape and is validator-gated before it swaps its output.

Test Plan:
A pre-change spec with `## Part 1 — For humans` and `## Part 2 — For the implementing agent` fails with `area-legacy-heading` and names the rewrite instruction; it never passes as a legacy format.
```

### Context Prompt: `00166-task-4-test` — 00166-us-246-spec-template-full-title-on-top — Test Authoring (Task 4)

```markdown
You are authoring tests for Task 4 of "00166-us-246-spec-template-full-title-on-top". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC25: When two implemented specifications carry different body heading shapes, the `sdw-project update` command shall record identical ledger rows, area assignments, and `Delivered features` rows for both.

Architectural Approach:
Replace the current dual-layer specification template's reader-named headings with one canonical format whose structure is implicit. The full human-readable title becomes the H1 with no SDW character limit, plain human prose follows it directly, and the implementing agent area is named `## Implementation Plan`. Remove every legacy single-layer fallback, old-heading parser, near-miss marker, and mechanical migration path so the validator recognizes exactly one format. Make the Product Constitution independent of the specification body shape: the agent reads each specification as one artifact and writes the constitution area from its own understanding, while the script keeps only bookkeeping, layout, markers, ledger, and drift checks. Reverse-specs emits the canonical specification shape and is validator-gated before it swaps its output.

Test Plan:
A pre-change spec with `## Part 1 — For humans` and `## Part 2 — For the implementing agent` fails with `area-legacy-heading` and names the rewrite instruction; it never passes as a legacy format.
```

### Context Prompt: `00166-task-4-impl` — 00166-us-246-spec-template-full-title-on-top — Task 4

```markdown
You are implementing Task 4 for "00166-us-246-spec-template-full-title-on-top". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC25: When two implemented specifications carry different body heading shapes, the `sdw-project update` command shall record identical ledger rows, area assignments, and `Delivered features` rows for both.

Architectural Approach:
Replace the current dual-layer specification template's reader-named headings with one canonical format whose structure is implicit. The full human-readable title becomes the H1 with no SDW character limit, plain human prose follows it directly, and the implementing agent area is named `## Implementation Plan`. Remove every legacy single-layer fallback, old-heading parser, near-miss marker, and mechanical migration path so the validator recognizes exactly one format. Make the Product Constitution independent of the specification body shape: the agent reads each specification as one artifact and writes the constitution area from its own understanding, while the script keeps only bookkeeping, layout, markers, ledger, and drift checks. Reverse-specs emits the canonical specification shape and is validator-gated before it swaps its output.

Test Plan:
A pre-change spec with `## Part 1 — For humans` and `## Part 2 — For the implementing agent` fails with `area-legacy-heading` and names the rewrite instruction; it never passes as a legacy format.
```

