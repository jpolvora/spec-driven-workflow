# Step 3 Artifact: DAG Plan

- **Specification Slug:** 00167-us-247-fix-sdw-run-sdw-rules-gate-revie
- **Run ID:** run-1797373223403-00167-us-247-fix-sdw-run-sdw-r
- **Step:** 3 (DAG Generation)
- **Status:** completed
- **Generated At:** 2026-12-15T22:20:24.361Z

## Complexity Analysis

- **Level:** standard
- **Acceptance Criteria Count:** 5
- **Detected Touchpoints:** cli, state, vcs, pr, ui

## Task Decomposition

| Task ID | Title | Dependencies | Covered ACs | Target Files |
|---|---|---|---|---|
| task-1-test | 00167-us-247-fix-sdw-run-sdw-rules-gate-revie — Test Authoring (Core Logic & Foundation) | none | AC1, AC2, AC3 | `tests/sdw_site.test.cjs`<br>`tests/sdw_rules.test.cjs`<br>`tests/sdw_review_fix_fence_regression_tests.test.cjs`<br>`tests/sdw_fixer_brief_evidence_schema.test.cjs` |
| task-1-impl | 00167-us-247-fix-sdw-run-sdw-rules-gate-revie — Core Logic & Foundation | task-1-test | AC1, AC2, AC3 | `skills/sdw-project/SKILL.md`<br>`skills/sdw-run/scripts/sdw_run.cjs`<br>`skills/sdw-rules/scripts/sdw_rules.cjs`<br>`skills/sdw-run/templates/fixer-scope-fence.md`<br>`skills/sdw-run/templates/fixer-instructions.md`<br>`scripts/build-site.cjs`<br>`skills/sdw-run/references/orchestrator_protocol.md`<br>`skills/sdw-rules/SKILL.md`<br>`sdw-rules/SKILL.md`<br>`skills/sdw-run/scripts/review_evaluator.cjs`<br>`skills/sdw-run/templates/fixer-evidence-schema.md`<br>`skills/sdw-spec/scripts/validate_spec.cjs`<br>`.sdw/specs/00167-us-247-fix-sdw-run-sdw-rules-gate-revie.md`<br>`AGENTS.md`<br>`README.md`<br>`GLOSSARY.md`<br>`FEATURES.md` |
| task-2-test | 00167-us-247-fix-sdw-run-sdw-rules-gate-revie — Test Authoring (Workflows & Integration) | task-1-impl | AC4, AC5 | `tests/sdw_site.test.cjs`<br>`tests/sdw_rules.test.cjs`<br>`tests/sdw_review_fix_fence_regression_tests.test.cjs`<br>`tests/sdw_fixer_brief_evidence_schema.test.cjs` |
| task-2-impl | 00167-us-247-fix-sdw-run-sdw-rules-gate-revie — Workflows & Integration | task-2-test | AC4, AC5 | `skills/sdw-project/SKILL.md`<br>`skills/sdw-run/scripts/sdw_run.cjs`<br>`skills/sdw-rules/scripts/sdw_rules.cjs`<br>`skills/sdw-run/templates/fixer-scope-fence.md`<br>`skills/sdw-run/templates/fixer-instructions.md`<br>`scripts/build-site.cjs`<br>`skills/sdw-run/references/orchestrator_protocol.md`<br>`skills/sdw-rules/SKILL.md`<br>`sdw-rules/SKILL.md`<br>`skills/sdw-run/scripts/review_evaluator.cjs`<br>`skills/sdw-run/templates/fixer-evidence-schema.md`<br>`skills/sdw-spec/scripts/validate_spec.cjs`<br>`.sdw/specs/00167-us-247-fix-sdw-run-sdw-rules-gate-revie.md`<br>`AGENTS.md`<br>`README.md`<br>`GLOSSARY.md`<br>`FEATURES.md` |

## Task Context Prompts

### Context Prompt: `00167-task-1-test` — 00167-us-247-fix-sdw-run-sdw-rules-gate-revie — Test Authoring (Core Logic & Foundation)

```markdown
You are authoring tests for Task 1 of "00167-us-247-fix-sdw-run-sdw-rules-gate-revie". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: When a review-fix commit is submitted, the system shall reject evidence that is not bound to the current run and round, execute the configured verification itself before committing, and refuse to commit when it fails, naming the failing tests.
- AC2: When the fix delta touches `skills/**`, templates, or island inputs, the system shall run the full test suite for review-fix verification instead of an affected selection (shared-delta widening applies).
- AC3: The `sdw-rules doctor` command shall report one violation naming the skill file and line when any `skills/*/SKILL.md` contains a root harness document token (`AGENTS.md`, `README.md`, `GLOSSARY.md`, or `FEATURES.md`).

Architectural Approach:
A `sdw-run` delivery should not reach Step 8 (ship) with a red full test suite caused by an earlier review-fix commit, and `sdw-rules doctor` should catch product-skill purity violations at authoring time instead of leaving them for the full suite at ship time.

Test Plan:
Mismatched evidence file from another run (00152 Step 7 round 2): evidence lists `tests/sdw_site.test.cjs` from spec 00114 while the real fixer files stay dirty and the listed file is unchanged. Expected: fix-finish refuses with a binding or membership error, prints no "Recorded fix commit", and the round stays at 2 (the incident advanced it and needed manual commit `db9dfe8`).
```

### Context Prompt: `00167-task-1-impl` — 00167-us-247-fix-sdw-run-sdw-rules-gate-revie — Core Logic & Foundation

```markdown
You are implementing Task 1 for "00167-us-247-fix-sdw-run-sdw-rules-gate-revie". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC1: When a review-fix commit is submitted, the system shall reject evidence that is not bound to the current run and round, execute the configured verification itself before committing, and refuse to commit when it fails, naming the failing tests.
- AC2: When the fix delta touches `skills/**`, templates, or island inputs, the system shall run the full test suite for review-fix verification instead of an affected selection (shared-delta widening applies).
- AC3: The `sdw-rules doctor` command shall report one violation naming the skill file and line when any `skills/*/SKILL.md` contains a root harness document token (`AGENTS.md`, `README.md`, `GLOSSARY.md`, or `FEATURES.md`).

Architectural Approach:
A `sdw-run` delivery should not reach Step 8 (ship) with a red full test suite caused by an earlier review-fix commit, and `sdw-rules doctor` should catch product-skill purity violations at authoring time instead of leaving them for the full suite at ship time.

Test Plan:
Mismatched evidence file from another run (00152 Step 7 round 2): evidence lists `tests/sdw_site.test.cjs` from spec 00114 while the real fixer files stay dirty and the listed file is unchanged. Expected: fix-finish refuses with a binding or membership error, prints no "Recorded fix commit", and the round stays at 2 (the incident advanced it and needed manual commit `db9dfe8`).
```

### Context Prompt: `00167-task-2-test` — 00167-us-247-fix-sdw-run-sdw-rules-gate-revie — Test Authoring (Workflows & Integration)

```markdown
You are authoring tests for Task 2 of "00167-us-247-fix-sdw-run-sdw-rules-gate-revie". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC4: The fixer prompt shall state that product skills carry no root harness document tokens, that SKILL.md changes regenerate the docs island in the same commit, and that evidence includes the purity and site test results when skill or docs text changes.
- AC5: When a clean fix delta is submitted, the system shall commit through fix-finish with the existing commit message format and advance the review round only after a commit that contains the listed modified files.

Architectural Approach:
A `sdw-run` delivery should not reach Step 8 (ship) with a red full test suite caused by an earlier review-fix commit, and `sdw-rules doctor` should catch product-skill purity violations at authoring time instead of leaving them for the full suite at ship time.

Test Plan:
Mismatched evidence file from another run (00152 Step 7 round 2): evidence lists `tests/sdw_site.test.cjs` from spec 00114 while the real fixer files stay dirty and the listed file is unchanged. Expected: fix-finish refuses with a binding or membership error, prints no "Recorded fix commit", and the round stays at 2 (the incident advanced it and needed manual commit `db9dfe8`).
```

### Context Prompt: `00167-task-2-impl` — 00167-us-247-fix-sdw-run-sdw-rules-gate-revie — Workflows & Integration

```markdown
You are implementing Task 2 for "00167-us-247-fix-sdw-run-sdw-rules-gate-revie". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC4: The fixer prompt shall state that product skills carry no root harness document tokens, that SKILL.md changes regenerate the docs island in the same commit, and that evidence includes the purity and site test results when skill or docs text changes.
- AC5: When a clean fix delta is submitted, the system shall commit through fix-finish with the existing commit message format and advance the review round only after a commit that contains the listed modified files.

Architectural Approach:
A `sdw-run` delivery should not reach Step 8 (ship) with a red full test suite caused by an earlier review-fix commit, and `sdw-rules doctor` should catch product-skill purity violations at authoring time instead of leaving them for the full suite at ship time.

Test Plan:
Mismatched evidence file from another run (00152 Step 7 round 2): evidence lists `tests/sdw_site.test.cjs` from spec 00114 while the real fixer files stay dirty and the listed file is unchanged. Expected: fix-finish refuses with a binding or membership error, prints no "Recorded fix commit", and the round stays at 2 (the incident advanced it and needed manual commit `db9dfe8`).
```

