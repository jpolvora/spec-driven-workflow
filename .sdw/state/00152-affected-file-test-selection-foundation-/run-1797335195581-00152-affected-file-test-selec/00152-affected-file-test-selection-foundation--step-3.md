# Step 3 Artifact: DAG Plan

- **Specification Slug:** 00152-affected-file-test-selection-foundation-
- **Run ID:** run-1797335195581-00152-affected-file-test-selec
- **Step:** 3 (DAG Generation)
- **Status:** completed
- **Generated At:** 2026-12-15T11:46:36.544Z

## Complexity Analysis

- **Level:** standard
- **Acceptance Criteria Count:** 5
- **Detected Touchpoints:** cli, state, vcs, pr, ui

## Task Decomposition

| Task ID | Title | Dependencies | Covered ACs | Target Files |
|---|---|---|---|---|
| task-1-test | 00152-affected-file-test-selection-foundation- — Test Authoring (Core Logic & Foundation) | none | AC1, AC2, AC3 | `tests/sdw_refinement_gates.test.cjs`<br>`tests/sdw_enable_testing_features.test.cjs` |
| task-1-impl | 00152-affected-file-test-selection-foundation- — Core Logic & Foundation | task-1-test | AC1, AC2, AC3 | `skills/sdw-config/scripts/sdw_config.cjs`<br>`skills/sdw-config/references/config_spec.md`<br>`.sdw/config.json`<br>`skills/sdw-run/scripts/sdw_run.cjs`<br>`skills/sdw-run/scripts/test_selection.cjs`<br>`skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs`<br>`skills/sdw-run/scripts/sandbox.cjs`<br>`skills/sdw-run/templates/test-discipline.md`<br>`skills/sdw-config/references/config.schema.json`<br>`.sdw/config.schema.json`<br>`skills/sdw-spec/scripts/validate_spec.cjs`<br>`.sdw/specs/00152-affected-file-test-selection-foundation-.md`<br>`skills/sdw-rules/scripts/sdw_rules.cjs` |
| task-2-test | 00152-affected-file-test-selection-foundation- — Test Authoring (Workflows & Integration) | task-1-impl | AC4, AC5 | `tests/sdw_refinement_gates.test.cjs`<br>`tests/sdw_enable_testing_features.test.cjs` |
| task-2-impl | 00152-affected-file-test-selection-foundation- — Workflows & Integration | task-2-test | AC4, AC5 | `skills/sdw-config/scripts/sdw_config.cjs`<br>`skills/sdw-config/references/config_spec.md`<br>`.sdw/config.json`<br>`skills/sdw-run/scripts/sdw_run.cjs`<br>`skills/sdw-run/scripts/test_selection.cjs`<br>`skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs`<br>`skills/sdw-run/scripts/sandbox.cjs`<br>`skills/sdw-run/templates/test-discipline.md`<br>`skills/sdw-config/references/config.schema.json`<br>`.sdw/config.schema.json`<br>`skills/sdw-spec/scripts/validate_spec.cjs`<br>`.sdw/specs/00152-affected-file-test-selection-foundation-.md`<br>`skills/sdw-rules/scripts/sdw_rules.cjs` |

## Task Context Prompts

### Context Prompt: `00152-task-1-test` — 00152-affected-file-test-selection-foundation- — Test Authoring (Core Logic & Foundation)

```markdown
You are authoring tests for Task 1 of "00152-affected-file-test-selection-foundation-". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: While `verification.testScope` resolves to `affected` and `runAllTests` is true, the system shall execute only the selected tests at every during-run gate wired by this foundation (Step 4, review-fix verification, sandbox promote) and shall record the selection manifest with per-test reasons, selected/total counts, and selector and execution durations.
- AC2: When the verification delta touches shared infrastructure, when the selection is empty while production files changed, when selection covers most of the suite, or when selection fails, the system shall run the full suite and record the named fallback reason.
- AC3: While `verification.testScope` resolves to `affected` and `affectedTestCommand` is unset, the system shall run the full suite at during-run gates with fallback reason `no-affected-command`, and `sdw-config check` shall additionally fail when `runAllTests` is true in that combination, naming the missing key.

Architectural Approach:
Lay the foundation for affected-file test selection so that during-run gates test only what the run changed, while the Step 8 ship gate still runs the full suite once. This split (00151-a) covers the deterministic selector module, the two config keys, and the gate wiring that consumes them.

Test Plan:
`testScope: "turbo"` in config: expect `sdw-config check` to exit non-zero naming `verification.testScope` and the allowed values, and no gate to run.
```

### Context Prompt: `00152-task-1-impl` — 00152-affected-file-test-selection-foundation- — Core Logic & Foundation

```markdown
You are implementing Task 1 for "00152-affected-file-test-selection-foundation-". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC1: While `verification.testScope` resolves to `affected` and `runAllTests` is true, the system shall execute only the selected tests at every during-run gate wired by this foundation (Step 4, review-fix verification, sandbox promote) and shall record the selection manifest with per-test reasons, selected/total counts, and selector and execution durations.
- AC2: When the verification delta touches shared infrastructure, when the selection is empty while production files changed, when selection covers most of the suite, or when selection fails, the system shall run the full suite and record the named fallback reason.
- AC3: While `verification.testScope` resolves to `affected` and `affectedTestCommand` is unset, the system shall run the full suite at during-run gates with fallback reason `no-affected-command`, and `sdw-config check` shall additionally fail when `runAllTests` is true in that combination, naming the missing key.

Architectural Approach:
Lay the foundation for affected-file test selection so that during-run gates test only what the run changed, while the Step 8 ship gate still runs the full suite once. This split (00151-a) covers the deterministic selector module, the two config keys, and the gate wiring that consumes them.

Test Plan:
`testScope: "turbo"` in config: expect `sdw-config check` to exit non-zero naming `verification.testScope` and the allowed values, and no gate to run.
```

### Context Prompt: `00152-task-2-test` — 00152-affected-file-test-selection-foundation- — Test Authoring (Workflows & Integration)

```markdown
You are authoring tests for Task 2 of "00152-affected-file-test-selection-foundation-". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC4: The Step 8 ship gate shall run the full suite exactly once under `runAllTests`, in both the internal and delegated configurations, regardless of `verification.testScope`.
- AC5: When `verification.testScope` is invalid, `affectedTestCommand` holds a non-string non-null value, or `runAllTests` is true with `testScope` resolving to `affected` and no `affectedTestCommand`, the `sdw-config check` command shall fail naming the offending key.

Architectural Approach:
Lay the foundation for affected-file test selection so that during-run gates test only what the run changed, while the Step 8 ship gate still runs the full suite once. This split (00151-a) covers the deterministic selector module, the two config keys, and the gate wiring that consumes them.

Test Plan:
`testScope: "turbo"` in config: expect `sdw-config check` to exit non-zero naming `verification.testScope` and the allowed values, and no gate to run.
```

### Context Prompt: `00152-task-2-impl` — 00152-affected-file-test-selection-foundation- — Workflows & Integration

```markdown
You are implementing Task 2 for "00152-affected-file-test-selection-foundation-". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC4: The Step 8 ship gate shall run the full suite exactly once under `runAllTests`, in both the internal and delegated configurations, regardless of `verification.testScope`.
- AC5: When `verification.testScope` is invalid, `affectedTestCommand` holds a non-string non-null value, or `runAllTests` is true with `testScope` resolving to `affected` and no `affectedTestCommand`, the `sdw-config check` command shall fail naming the offending key.

Architectural Approach:
Lay the foundation for affected-file test selection so that during-run gates test only what the run changed, while the Step 8 ship gate still runs the full suite once. This split (00151-a) covers the deterministic selector module, the two config keys, and the gate wiring that consumes them.

Test Plan:
`testScope: "turbo"` in config: expect `sdw-config check` to exit non-zero naming `verification.testScope` and the allowed values, and no gate to run.
```

