# Step 3 Artifact: DAG Plan

- **Specification Slug:** 00149-us-225-feat-sdw-spec-sdw-run-sdw-projec
- **Run ID:** run-1797318735113-00149-us-225-feat-sdw-spec-sdw
- **Step:** 3 (DAG Generation)
- **Status:** completed
- **Generated At:** 2026-12-15T07:12:15.152Z

## Complexity Analysis

- **Level:** complex
- **Acceptance Criteria Count:** 13
- **Detected Touchpoints:** cli, state, vcs, pr, ui

## Task Decomposition

| Task ID | Title | Dependencies | Covered ACs | Target Files |
|---|---|---|---|---|
| task-1-test | 00149-us-225-feat-sdw-spec-sdw-run-sdw-projec — Test Authoring (Core Logic & Foundation) | none | AC1, AC2, AC3, AC4 | inferred |
| task-1-impl | 00149-us-225-feat-sdw-spec-sdw-run-sdw-projec — Core Logic & Foundation | task-1-test | AC1, AC2, AC3, AC4 | `skills/sdw-spec/references/spec_standard.md`<br>`skills/sdw-project/scripts/sdw_project.cjs`<br>`skills/sdw-spec/scripts/spec_creator.cjs` |
| task-2-test | 00149-us-225-feat-sdw-spec-sdw-run-sdw-projec — Test Authoring (Workflows & Integration) | task-1-impl | AC5, AC6, AC7 | inferred |
| task-2-impl | 00149-us-225-feat-sdw-spec-sdw-run-sdw-projec — Workflows & Integration | task-2-test | AC5, AC6, AC7 | `skills/sdw-project/SKILL.md`<br>`references/constitution_format.md`<br>`.sdw/directory-structure.md` |
| task-3-test | 00149-us-225-feat-sdw-spec-sdw-run-sdw-projec — Test Authoring (Task 3) | task-2-impl | AC8, AC9, AC10 | inferred |
| task-3-impl | 00149-us-225-feat-sdw-spec-sdw-run-sdw-projec — Task 3 | task-3-test | AC8, AC9, AC10 | `docs/index.html`<br>`scripts/build-site.cjs`<br>`skills/sdw-spec/scripts/validate_spec.cjs` |
| task-4-test | 00149-us-225-feat-sdw-spec-sdw-run-sdw-projec — Test Authoring (Task 4) | task-3-impl | AC11, AC12, AC13 | inferred |
| task-4-impl | 00149-us-225-feat-sdw-spec-sdw-run-sdw-projec — Task 4 | task-4-test | AC11, AC12, AC13 | `skills/sdw-run/references/orchestrator_protocol.md`<br>`skills/sdw-memory/scripts/sdw_memory.cjs`<br>`.sdw/specs/constitution/area-general.md` |

## Task Context Prompts

### Context Prompt: `00149-task-1-test` — 00149-us-225-feat-sdw-spec-sdw-run-sdw-projec — Test Authoring (Core Logic & Foundation)

```markdown
You are authoring tests for Task 1 of "00149-us-225-feat-sdw-spec-sdw-run-sdw-projec". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: When a specification is newly drafted, imported, written, or updated in dual-layer format, the system shall place Area 1 at the top and Area 2 below it under pinned area headings in one file.
- AC2: The system shall keep Area 1 as plain human prose covering goal, why, user-visible change, scope, out of scope, and human-owned decisions without a duplicated normative EARS list.
- AC3: The system shall include in Area 2 ordered steps with `Done when:` gates, exact files and symbols, EARS acceptance criteria, invariants and edge cases, negative scenarios, and exact validation commands.
- AC4: The system shall keep normative acceptance criteria single-sourced in Area 2, shall treat Area 2 as normative on conflict, and shall surface an Area 1 and Area 2 conflict as a specification defect.

Architectural Approach:
Two readers, two altitudes, one file. Area 1 is optimized for a human decision in minutes; Area 2 carries the full executor brief so planning happens once, at spec time, by the frontier authoring model. Format detection stays deterministic (pinned headings), legacy specs keep validating unchanged, and the constitution fold consumes each area once for the layer it was written for, with no second normative statement that can drift.

Test Plan:
Dual-layer spec with Area 2 missing, areas out of order, or Area 1 empty of required content: expect authoring validation to fail closed.
```

### Context Prompt: `00149-task-1-impl` — 00149-us-225-feat-sdw-spec-sdw-run-sdw-projec — Core Logic & Foundation

```markdown
You are implementing Task 1 for "00149-us-225-feat-sdw-spec-sdw-run-sdw-projec". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC1: When a specification is newly drafted, imported, written, or updated in dual-layer format, the system shall place Area 1 at the top and Area 2 below it under pinned area headings in one file.
- AC2: The system shall keep Area 1 as plain human prose covering goal, why, user-visible change, scope, out of scope, and human-owned decisions without a duplicated normative EARS list.
- AC3: The system shall include in Area 2 ordered steps with `Done when:` gates, exact files and symbols, EARS acceptance criteria, invariants and edge cases, negative scenarios, and exact validation commands.
- AC4: The system shall keep normative acceptance criteria single-sourced in Area 2, shall treat Area 2 as normative on conflict, and shall surface an Area 1 and Area 2 conflict as a specification defect.

Architectural Approach:
Two readers, two altitudes, one file. Area 1 is optimized for a human decision in minutes; Area 2 carries the full executor brief so planning happens once, at spec time, by the frontier authoring model. Format detection stays deterministic (pinned headings), legacy specs keep validating unchanged, and the constitution fold consumes each area once for the layer it was written for, with no second normative statement that can drift.

Test Plan:
Dual-layer spec with Area 2 missing, areas out of order, or Area 1 empty of required content: expect authoring validation to fail closed.
```

### Context Prompt: `00149-task-2-test` — 00149-us-225-feat-sdw-spec-sdw-run-sdw-projec — Test Authoring (Workflows & Integration)

```markdown
You are authoring tests for Task 2 of "00149-us-225-feat-sdw-spec-sdw-run-sdw-projec". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC5: If a dual-layer specification is missing an area, has its areas out of order, or has an area empty of required content, then the validator shall fail closed in authoring mode.
- AC6: While a legacy single-layer specification carries no area markers, the system shall validate it exactly as today in every mode, and partial or malformed area markers shall fail closed instead of being silently misread.
- AC7: When a dual-layer specification is updated or improved, the system shall rewrite the drifted area and leave the other area consistent, and on explicit user request shall rewrite a legacy specification into dual-layer format as a new revision leaving the original untouched.

Architectural Approach:
Two readers, two altitudes, one file. Area 1 is optimized for a human decision in minutes; Area 2 carries the full executor brief so planning happens once, at spec time, by the frontier authoring model. Format detection stays deterministic (pinned headings), legacy specs keep validating unchanged, and the constitution fold consumes each area once for the layer it was written for, with no second normative statement that can drift.

Test Plan:
Dual-layer spec with Area 2 missing, areas out of order, or Area 1 empty of required content: expect authoring validation to fail closed.
```

### Context Prompt: `00149-task-2-impl` — 00149-us-225-feat-sdw-spec-sdw-run-sdw-projec — Workflows & Integration

```markdown
You are implementing Task 2 for "00149-us-225-feat-sdw-spec-sdw-run-sdw-projec". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC5: If a dual-layer specification is missing an area, has its areas out of order, or has an area empty of required content, then the validator shall fail closed in authoring mode.
- AC6: While a legacy single-layer specification carries no area markers, the system shall validate it exactly as today in every mode, and partial or malformed area markers shall fail closed instead of being silently misread.
- AC7: When a dual-layer specification is updated or improved, the system shall rewrite the drifted area and leave the other area consistent, and on explicit user request shall rewrite a legacy specification into dual-layer format as a new revision leaving the original untouched.

Architectural Approach:
Two readers, two altitudes, one file. Area 1 is optimized for a human decision in minutes; Area 2 carries the full executor brief so planning happens once, at spec time, by the frontier authoring model. Format detection stays deterministic (pinned headings), legacy specs keep validating unchanged, and the constitution fold consumes each area once for the layer it was written for, with no second normative statement that can drift.

Test Plan:
Dual-layer spec with Area 2 missing, areas out of order, or Area 1 empty of required content: expect authoring validation to fail closed.
```

### Context Prompt: `00149-task-3-test` — 00149-us-225-feat-sdw-spec-sdw-run-sdw-projec — Test Authoring (Task 3)

```markdown
You are authoring tests for Task 3 of "00149-us-225-feat-sdw-spec-sdw-run-sdw-projec". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC8: When `sdw-run` consumes a specification, the system shall treat Area 2 as the primary execution brief with Area 1 as goal and context for dual-layer specs and shall read legacy sections as today for single-layer specs, with judge and reviewer fencing unchanged and no new pipeline step.
- AC9: When `sdw-project` folds an implemented dual-layer specification, the system shall detail Current state and business-rule and feature detail from Area 1 and the reconstructive sections from Area 2 once, with no duplicated folded entries and no references to original spec files.
- AC10: When `sdw-project check` runs over a dual-layer or mixed-format registry, the system shall report no spurious missing-section warnings for dual-layer detail, shall supersede by newest implemented specification across formats, and shall keep one Delivered features row per specification.

Architectural Approach:
Two readers, two altitudes, one file. Area 1 is optimized for a human decision in minutes; Area 2 carries the full executor brief so planning happens once, at spec time, by the frontier authoring model. Format detection stays deterministic (pinned headings), legacy specs keep validating unchanged, and the constitution fold consumes each area once for the layer it was written for, with no second normative statement that can drift.

Test Plan:
Dual-layer spec with Area 2 missing, areas out of order, or Area 1 empty of required content: expect authoring validation to fail closed.
```

### Context Prompt: `00149-task-3-impl` — 00149-us-225-feat-sdw-spec-sdw-run-sdw-projec — Task 3

```markdown
You are implementing Task 3 for "00149-us-225-feat-sdw-spec-sdw-run-sdw-projec". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC8: When `sdw-run` consumes a specification, the system shall treat Area 2 as the primary execution brief with Area 1 as goal and context for dual-layer specs and shall read legacy sections as today for single-layer specs, with judge and reviewer fencing unchanged and no new pipeline step.
- AC9: When `sdw-project` folds an implemented dual-layer specification, the system shall detail Current state and business-rule and feature detail from Area 1 and the reconstructive sections from Area 2 once, with no duplicated folded entries and no references to original spec files.
- AC10: When `sdw-project check` runs over a dual-layer or mixed-format registry, the system shall report no spurious missing-section warnings for dual-layer detail, shall supersede by newest implemented specification across formats, and shall keep one Delivered features row per specification.

Architectural Approach:
Two readers, two altitudes, one file. Area 1 is optimized for a human decision in minutes; Area 2 carries the full executor brief so planning happens once, at spec time, by the frontier authoring model. Format detection stays deterministic (pinned headings), legacy specs keep validating unchanged, and the constitution fold consumes each area once for the layer it was written for, with no second normative statement that can drift.

Test Plan:
Dual-layer spec with Area 2 missing, areas out of order, or Area 1 empty of required content: expect authoring validation to fail closed.
```

### Context Prompt: `00149-task-4-test` — 00149-us-225-feat-sdw-spec-sdw-run-sdw-projec — Test Authoring (Task 4)

```markdown
You are authoring tests for Task 4 of "00149-us-225-feat-sdw-spec-sdw-run-sdw-projec". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC11: When `reverse-specs` generates specifications from a constitution folded from dual-layer specs, the system shall carry the richer folded detail into its output under the existing experiment fence.
- AC12: The system shall keep every existing single-layer specification valid without forced migration, batch rewrite, or retroactive invalidation.
- AC13: When `sdw-spec new` or `import` scaffolds a specification, the system shall create both areas under the pinned headings ready for refine authoring.

Architectural Approach:
Two readers, two altitudes, one file. Area 1 is optimized for a human decision in minutes; Area 2 carries the full executor brief so planning happens once, at spec time, by the frontier authoring model. Format detection stays deterministic (pinned headings), legacy specs keep validating unchanged, and the constitution fold consumes each area once for the layer it was written for, with no second normative statement that can drift.

Test Plan:
Dual-layer spec with Area 2 missing, areas out of order, or Area 1 empty of required content: expect authoring validation to fail closed.
```

### Context Prompt: `00149-task-4-impl` — 00149-us-225-feat-sdw-spec-sdw-run-sdw-projec — Task 4

```markdown
You are implementing Task 4 for "00149-us-225-feat-sdw-spec-sdw-run-sdw-projec". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC11: When `reverse-specs` generates specifications from a constitution folded from dual-layer specs, the system shall carry the richer folded detail into its output under the existing experiment fence.
- AC12: The system shall keep every existing single-layer specification valid without forced migration, batch rewrite, or retroactive invalidation.
- AC13: When `sdw-spec new` or `import` scaffolds a specification, the system shall create both areas under the pinned headings ready for refine authoring.

Architectural Approach:
Two readers, two altitudes, one file. Area 1 is optimized for a human decision in minutes; Area 2 carries the full executor brief so planning happens once, at spec time, by the frontier authoring model. Format detection stays deterministic (pinned headings), legacy specs keep validating unchanged, and the constitution fold consumes each area once for the layer it was written for, with no second normative statement that can drift.

Test Plan:
Dual-layer spec with Area 2 missing, areas out of order, or Area 1 empty of required content: expect authoring validation to fail closed.
```

