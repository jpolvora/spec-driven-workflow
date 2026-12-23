# Step 3 Artifact: DAG Plan

- **Specification Slug:** 00164-us-242-fix-sdw-run-test-selection-dynam
- **Run ID:** run-1797369860402-00164-us-242-fix-sdw-run-test-
- **Step:** 3 (DAG Generation)
- **Status:** completed
- **Generated At:** 2026-12-15T21:24:21.359Z

## Complexity Analysis

- **Level:** low
- **Acceptance Criteria Count:** 4
- **Detected Touchpoints:** cli, state, vcs, pr, ui

## Task Decomposition

| Task ID | Title | Dependencies | Covered ACs | Target Files |
|---|---|---|---|---|
| task-1-test | Author Tests for 00164-us-242-fix-sdw-run-test-selection-dynam | none | AC1, AC2, AC3, AC4 | `tests/sdw_config.test.cjs`<br>`tests/sdw_refinement_gates.test.cjs`<br>`tests/sdw_00152_review_fix_round1.test.cjs`<br>`tests/sdw_00152_review_fix_round2.test.cjs`<br>`tests/sdw_00152_step8_thread_fix.test.cjs`<br>`tests/sdw_00153_review_fix_round1.test.cjs`<br>`tests/sdw_00153_review_fix_round2.test.cjs`<br>`tests/sdw_run.test.cjs`<br>`tests/sdw_enable_testing_features.test.cjs` |
| task-1-impl | Implement 00164-us-242-fix-sdw-run-test-selection-dynam | task-1-test | AC1, AC2, AC3, AC4 | `skills/sdw-run/scripts/test_selection.cjs`<br>`skills/sdw-config/scripts/sdw_config.cjs`<br>`.sdw/config.json`<br>`src/alpha.cjs`<br>`src/beta.cjs`<br>`src/gamma.cjs`<br>`src/lonely.cjs`<br>`skills/sdw-run/scripts/sdw_run.cjs`<br>`skills/sdw-spec/scripts/validate_spec.cjs`<br>`.sdw/specs/00164-us-242-fix-sdw-run-test-selection-dynam.md`<br>`s=require('./skills/sdw-run/scripts/test_selection.cjs`<br>`skills/sdw-memory/scripts/sdw_memory.cjs`<br>`.sdw/specs/constitution/area-general.md` |

## Task Context Prompts

### Context Prompt: `00164-task-1-test` — Author Tests for 00164-us-242-fix-sdw-run-test-selection-dynam

```markdown
You are authoring tests for the feature "00164-us-242-fix-sdw-run-test-selection-dynam". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: When a changed test file contains `require(` only inside string literals (including escaped-quote forms such as `require(\'fs\')`), the system shall select that test file with `mode: "affected"`, `fallbackReason: null`, and the file present in `selected`.
- AC2: When a fixture contains a genuine dynamic specifier in code (`require(variable)` or dynamic `import(variable)`), the system shall widen to the full suite with `fallbackReason: "shared-delta"`.
- AC3: While the existing affected-selection fixtures (direct, transitive, shared-delta, empty-selection, selection-too-broad, selector-error) are exercised, the system shall keep their recorded `fallbackReason` values.
- AC4: When the targeted 00152/00153 test files and the full `npm test` suite run on Node 22, the system shall report no test failures.

Architectural Approach:
Make affected test selection usable for test-only changes: a changed test file that merely embeds `require('...')` inside a string literal or comment must select itself instead of widening to the full suite.

Test Plan:
A fixture file with `require(variable)` in code: expect `mode: "full"` and `fallbackReason: "shared-delta"`, not affected selection.
```

### Context Prompt: `00164-task-1-impl` — Implement 00164-us-242-fix-sdw-run-test-selection-dynam

```markdown
You are implementing the feature "00164-us-242-fix-sdw-run-test-selection-dynam". Satisfy the existing test suite for the following acceptance criteria without modifying test files:
- AC1: When a changed test file contains `require(` only inside string literals (including escaped-quote forms such as `require(\'fs\')`), the system shall select that test file with `mode: "affected"`, `fallbackReason: null`, and the file present in `selected`.
- AC2: When a fixture contains a genuine dynamic specifier in code (`require(variable)` or dynamic `import(variable)`), the system shall widen to the full suite with `fallbackReason: "shared-delta"`.
- AC3: While the existing affected-selection fixtures (direct, transitive, shared-delta, empty-selection, selection-too-broad, selector-error) are exercised, the system shall keep their recorded `fallbackReason` values.
- AC4: When the targeted 00152/00153 test files and the full `npm test` suite run on Node 22, the system shall report no test failures.

Architectural Approach:
Make affected test selection usable for test-only changes: a changed test file that merely embeds `require('...')` inside a string literal or comment must select itself instead of widening to the full suite.

Test Plan:
A fixture file with `require(variable)` in code: expect `mode: "full"` and `fallbackReason: "shared-delta"`, not affected selection.
```

