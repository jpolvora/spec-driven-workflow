# Step 3 Artifact: DAG Plan

- **Specification Slug:** 00188-us-299-fix-sdw-project-reverse-specs-ge
- **Run ID:** run-1797574158966-00188-us-299-fix-sdw-project-r
- **Step:** 3 (DAG Generation)
- **Status:** completed
- **Exec Mode:** sequential
- **Fallback Reason:** no-worktrees
- **Generated At:** 2026-12-18T06:09:30.262Z

## Complexity Analysis

- **Level:** standard
- **Acceptance Criteria Count:** 6
- **Detected Touchpoints:** cli, state, vcs, pr, ui

## Task Decomposition

| Task ID | Title | Dependencies | Covered ACs | Target Files |
|---|---|---|---|---|
| task-1-test | 00188-us-299-fix-sdw-project-reverse-specs-ge — Test Authoring (Core Logic & Foundation) | none | AC1, AC2, AC3 | `tests/sdw_project_reverse_specs.test.cjs`<br>`tests/sdw_00166_reverse_specs.test.cjs`<br>`tests/sdw_spec_dual_layer_reverse_scaffold.test.cjs`<br>`tests/sdw_spec_dual_layer_areas.test.cjs`<br>`tests/sdw_00166_validator.test.cjs` |
| task-1-impl | 00188-us-299-fix-sdw-project-reverse-specs-ge — Core Logic & Foundation | task-1-test | AC1, AC2, AC3 | `skills/sdw-project/scripts/sdw_project.cjs`<br>`skills/sdw-project/SKILL.md`<br>`skills/sdw-project/references/constitution_format.md`<br>`skills/sdw-spec/scripts/validate_spec.cjs` |
| task-2-test | 00188-us-299-fix-sdw-project-reverse-specs-ge — Test Authoring (Workflows & Integration) | task-1-impl | AC4, AC5, AC6 | `tests/sdw_project_reverse_specs.test.cjs`<br>`tests/sdw_00166_reverse_specs.test.cjs`<br>`tests/sdw_spec_dual_layer_reverse_scaffold.test.cjs`<br>`tests/sdw_spec_dual_layer_areas.test.cjs`<br>`tests/sdw_00166_validator.test.cjs` |
| task-2-impl | 00188-us-299-fix-sdw-project-reverse-specs-ge — Workflows & Integration | task-2-test | AC4, AC5, AC6 | `skills/sdw-project/scripts/sdw_project.cjs`<br>`skills/sdw-project/SKILL.md`<br>`skills/sdw-project/references/constitution_format.md`<br>`skills/sdw-spec/scripts/validate_spec.cjs` |

## Exact Files Coverage

| Path | Assigning Tasks | Status | Waiver Reason |
|---|---|---|---|
| `skills/sdw-project/scripts/sdw_project.cjs` | task-1-impl, task-2-impl | assigned | - |
| `skills/sdw-spec/scripts/validate_spec.cjs` | task-1-impl, task-2-impl | assigned | - |
| `tests/sdw_project_reverse_specs.test.cjs` | task-1-test, task-2-test | assigned | - |
| `tests/sdw_00166_reverse_specs.test.cjs` | task-1-test, task-2-test | assigned | - |
| `tests/sdw_spec_dual_layer_areas.test.cjs` | task-1-test, task-2-test | assigned | - |
| `skills/sdw-project/SKILL.md` | task-1-impl, task-2-impl | assigned | - |
| `skills/sdw-project/references/constitution_format.md` | task-1-impl, task-2-impl | assigned | - |

## Ordered-step Coverage

| Step | Covering Task | Reason |
|---|---|---|
| 1 | task-1-impl | - |
| 2 | task-1-impl | - |
| 3 | task-1-impl | - |
| 4 | task-1-impl | - |
| 5 | task-1-impl | - |

## Task Context Prompts

### Context Prompt: `00188-task-1-test` — 00188-us-299-fix-sdw-project-reverse-specs-ge — Test Authoring (Core Logic & Foundation)

```markdown
You are authoring tests for Task 1 of "00188-us-299-fix-sdw-project-reverse-specs-ge". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: When `sdw-project reverse-specs` runs on a constitution bundle containing an area whose prose carries a never-implements prohibition, the system shall generate that area's reverse-spec such that `validate_spec.cjs --mode=authoring` reports PASS for it.
- AC2: When `sdw-project reverse-specs` runs on the current HEAD constitution bundle with only constitution files present, the system shall exit 0 and write one reverse-spec per area plus the project architecture spec first, each passing authoring validation, with gaps reported rather than hidden.
- AC3: When a hand-authored specification contains a genuine Area 1 prohibition contradicted by an affirmative Area 2 step, the system shall still report the area-conflict defect and exit non-zero.

Architectural Approach:
`sdw-project reverse-specs` shall generate authoring-valid specifications from a constitution bundle whose area prose carries bars on a product carrying out its own specifications (for example an area whose product role is coordination only, with delivery handled by other skills), instead of exiting 1 and writing nothing.

Test Plan:
Genuine conflict fixture (forbidden batch rewrite in Area 1, affirmative batch-rewrite step in Area 2) still fails authoring validation.
```

### Context Prompt: `00188-task-1-impl` — 00188-us-299-fix-sdw-project-reverse-specs-ge — Core Logic & Foundation

```markdown
You are implementing Task 1 for "00188-us-299-fix-sdw-project-reverse-specs-ge". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC1: When `sdw-project reverse-specs` runs on a constitution bundle containing an area whose prose carries a never-implements prohibition, the system shall generate that area's reverse-spec such that `validate_spec.cjs --mode=authoring` reports PASS for it.
- AC2: When `sdw-project reverse-specs` runs on the current HEAD constitution bundle with only constitution files present, the system shall exit 0 and write one reverse-spec per area plus the project architecture spec first, each passing authoring validation, with gaps reported rather than hidden.
- AC3: When a hand-authored specification contains a genuine Area 1 prohibition contradicted by an affirmative Area 2 step, the system shall still report the area-conflict defect and exit non-zero.

Architectural Approach:
`sdw-project reverse-specs` shall generate authoring-valid specifications from a constitution bundle whose area prose carries bars on a product carrying out its own specifications (for example an area whose product role is coordination only, with delivery handled by other skills), instead of exiting 1 and writing nothing.

Test Plan:
Genuine conflict fixture (forbidden batch rewrite in Area 1, affirmative batch-rewrite step in Area 2) still fails authoring validation.
```

### Context Prompt: `00188-task-2-test` — 00188-us-299-fix-sdw-project-reverse-specs-ge — Test Authoring (Workflows & Integration)

```markdown
You are authoring tests for Task 2 of "00188-us-299-fix-sdw-project-reverse-specs-ge". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC4: The system shall generate reverse-specs containing no references to original specification files and carrying only neutral constitution provenance (spec 00135 AC4 retained).
- AC5: When generation or staging validation fails, the system shall exit 1 and leave any previous output directory intact (spec 00135 staging semantics retained).
- AC6: When regression tests run, the system shall cover the prohibition-bearing fixture end to end and pass `npm test` on Node 22.

Architectural Approach:
`sdw-project reverse-specs` shall generate authoring-valid specifications from a constitution bundle whose area prose carries bars on a product carrying out its own specifications (for example an area whose product role is coordination only, with delivery handled by other skills), instead of exiting 1 and writing nothing.

Test Plan:
Genuine conflict fixture (forbidden batch rewrite in Area 1, affirmative batch-rewrite step in Area 2) still fails authoring validation.
```

### Context Prompt: `00188-task-2-impl` — 00188-us-299-fix-sdw-project-reverse-specs-ge — Workflows & Integration

```markdown
You are implementing Task 2 for "00188-us-299-fix-sdw-project-reverse-specs-ge". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC4: The system shall generate reverse-specs containing no references to original specification files and carrying only neutral constitution provenance (spec 00135 AC4 retained).
- AC5: When generation or staging validation fails, the system shall exit 1 and leave any previous output directory intact (spec 00135 staging semantics retained).
- AC6: When regression tests run, the system shall cover the prohibition-bearing fixture end to end and pass `npm test` on Node 22.

Architectural Approach:
`sdw-project reverse-specs` shall generate authoring-valid specifications from a constitution bundle whose area prose carries bars on a product carrying out its own specifications (for example an area whose product role is coordination only, with delivery handled by other skills), instead of exiting 1 and writing nothing.

Test Plan:
Genuine conflict fixture (forbidden batch rewrite in Area 1, affirmative batch-rewrite step in Area 2) still fails authoring validation.
```

