# Step 3 Artifact: DAG Plan

- **Specification Slug:** 00202-us-327-fix-sdw-run-dag-planner-extracts
- **Run ID:** run-1797970630352-00202-us-327-fix-sdw-run-dag-p
- **Step:** 3 (DAG Generation)
- **Status:** completed
- **Exec Mode:** sequential
- **Fallback Reason:** no-worktrees
- **Generated At:** 2026-12-22T20:17:50.109Z

## Complexity Analysis

- **Level:** standard
- **Acceptance Criteria Count:** 6
- **Detected Touchpoints:** cli, state, vcs, pr, ui

## Task Decomposition

| Task ID | Title | Dependencies | Covered ACs | Target Files |
|---|---|---|---|---|
| task-1-test | 00202-us-327-fix-sdw-run-dag-planner-extracts — Test Authoring (Core Logic & Foundation) | none | AC1, AC2, AC3 | `tests/sdw_dag_target_files.test.cjs`<br>`tests/sdw_dag_spec_named_target_files.test.cjs`<br>`tests/sdw_dag_ordered_steps.test.cjs`<br>`tests/sdw_dag_exact_files_coverage.test.cjs` |
| task-1-impl | 00202-us-327-fix-sdw-run-dag-planner-extracts — Core Logic & Foundation | task-1-test | AC1, AC2, AC3 | `skills/sdw-run/scripts/dag_planner.cjs`<br>`skills/sdw-run/scripts/harness_adapters.cjs`<br>`skills/sdw-run/scripts/sdw_run.cjs`<br>`skills/sdw-spec/scripts/validate_spec.cjs`<br>`GLOSSARY.md`<br>`README.md`<br>`FEATURES.md`<br>`AGENTS.md` |
| task-2-test | 00202-us-327-fix-sdw-run-dag-planner-extracts — Test Authoring (Workflows & Integration) | task-1-impl | AC4, AC5, AC6 | `tests/sdw_dag_target_files.test.cjs`<br>`tests/sdw_dag_spec_named_target_files.test.cjs`<br>`tests/sdw_dag_ordered_steps.test.cjs`<br>`tests/sdw_dag_exact_files_coverage.test.cjs` |
| task-2-impl | 00202-us-327-fix-sdw-run-dag-planner-extracts — Workflows & Integration | task-2-test | AC4, AC5, AC6 | `skills/sdw-run/scripts/dag_planner.cjs`<br>`skills/sdw-run/scripts/harness_adapters.cjs`<br>`skills/sdw-run/scripts/sdw_run.cjs`<br>`skills/sdw-spec/scripts/validate_spec.cjs`<br>`GLOSSARY.md`<br>`README.md`<br>`FEATURES.md`<br>`AGENTS.md` |
| task-3-impl | 00202-us-327-fix-sdw-run-dag-planner-extracts — Ordered Step 1 | task-2-impl | all | `skills/sdw-run/scripts/dag_planner.cjs`<br>`AGENTS.md` |
| task-4-impl | 00202-us-327-fix-sdw-run-dag-planner-extracts — Ordered Step 3 | task-3-impl | all | `tests/sdw_dag_exact_files_coverage.test.cjs`<br>`tests/sdw_dag_target_files.test.cjs`<br>`AGENTS.md` |

## Exact Files Coverage

| Path | Assigning Tasks | Status | Waiver Reason |
|---|---|---|---|
| `skills/sdw-run/scripts/dag_planner.cjs` | task-1-impl, task-2-impl, task-3-impl | assigned | - |
| `skills/sdw-run/scripts/sdw_run.cjs` | task-1-impl, task-2-impl | assigned | - |
| `tests/sdw_dag_target_files.test.cjs` | task-1-test, task-2-test, task-4-impl | assigned | - |
| `tests/sdw_dag_spec_named_target_files.test.cjs` | task-1-test, task-2-test | assigned | - |
| `tests/sdw_dag_ordered_steps.test.cjs` | task-1-test, task-2-test | assigned | - |
| `tests/sdw_dag_exact_files_coverage.test.cjs` | task-1-test, task-2-test, task-4-impl | assigned | - |

## Ordered-step Coverage

| Step | Covering Task | Reason |
|---|---|---|
| 1 | task-3-impl | - |
| 2 | task-1-impl | - |
| 3 | task-4-impl | - |

## Task Context Prompts

### Context Prompt: `00202-task-1-test` — 00202-us-327-fix-sdw-run-dag-planner-extracts — Test Authoring (Core Logic & Foundation)

```markdown
You are authoring tests for Task 1 of "00202-us-327-fix-sdw-run-dag-planner-extracts". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: When `dag_planner.cjs` extracts candidate target files from a specification, the system shall exclude code expressions and invalid path tokens containing parentheses, quotes, or whitespace from every task write set.
- AC2: When a specification declares valid project-relative paths under `### Exact files and symbols`, the system shall assign each declared path to a covering task write set or a dedicated overflow task within `dag.maxUnits`, and shall report `split-required` only when coverage still exceeds the cap after overflow.
- AC3: When `dag preview --spec` runs against fixtures shaped like `00199` and `00200`, the system shall keep `harness_adapters.cjs`, `sdw_config.cjs`, `GLOSSARY.md`, `README.md`, and `FEATURES.md` in their matching task write sets with zero uncovered Exact files.

Architectural Approach:
Fix `skills/sdw-run/scripts/dag_planner.cjs` so DAG task write sets contain only valid, declared project files: prose and inline-code fragments stay out of write sets, and every path declared under `### Exact files and symbols` lands in a covering task, an overflow task, or a `split-required` refusal.

Test Plan:
Fixture with an inline `console.log(JSON.stringify(require(...` expression in prose → token absent from all write sets.
```

### Context Prompt: `00202-task-1-impl` — 00202-us-327-fix-sdw-run-dag-planner-extracts — Core Logic & Foundation

```markdown
You are implementing Task 1 for "00202-us-327-fix-sdw-run-dag-planner-extracts". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC1: When `dag_planner.cjs` extracts candidate target files from a specification, the system shall exclude code expressions and invalid path tokens containing parentheses, quotes, or whitespace from every task write set.
- AC2: When a specification declares valid project-relative paths under `### Exact files and symbols`, the system shall assign each declared path to a covering task write set or a dedicated overflow task within `dag.maxUnits`, and shall report `split-required` only when coverage still exceeds the cap after overflow.
- AC3: When `dag preview --spec` runs against fixtures shaped like `00199` and `00200`, the system shall keep `harness_adapters.cjs`, `sdw_config.cjs`, `GLOSSARY.md`, `README.md`, and `FEATURES.md` in their matching task write sets with zero uncovered Exact files.

Architectural Approach:
Fix `skills/sdw-run/scripts/dag_planner.cjs` so DAG task write sets contain only valid, declared project files: prose and inline-code fragments stay out of write sets, and every path declared under `### Exact files and symbols` lands in a covering task, an overflow task, or a `split-required` refusal.

Test Plan:
Fixture with an inline `console.log(JSON.stringify(require(...` expression in prose → token absent from all write sets.
```

### Context Prompt: `00202-task-2-test` — 00202-us-327-fix-sdw-run-dag-planner-extracts — Test Authoring (Workflows & Integration)

```markdown
You are authoring tests for Task 2 of "00202-us-327-fix-sdw-run-dag-planner-extracts". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC4: If a declared Exact file cannot be assigned within the cap and no waiver applies, then the system shall refuse with `exact-files-uncovered` naming the path, preserving the 00169 coverage behavior.
- AC5: While a path is mentioned only in prose or validation text and is not declared for a task under Exact files or an ordered step, the system shall not add that path to any task write set.
- AC6: The system shall pass the DAG regression suites and `npm test` on Node 22 without raising `dag.maxFilesPerUnit` or `dag.maxUnits` defaults.

Architectural Approach:
Fix `skills/sdw-run/scripts/dag_planner.cjs` so DAG task write sets contain only valid, declared project files: prose and inline-code fragments stay out of write sets, and every path declared under `### Exact files and symbols` lands in a covering task, an overflow task, or a `split-required` refusal.

Test Plan:
Fixture with an inline `console.log(JSON.stringify(require(...` expression in prose → token absent from all write sets.
```

### Context Prompt: `00202-task-2-impl` — 00202-us-327-fix-sdw-run-dag-planner-extracts — Workflows & Integration

```markdown
You are implementing Task 2 for "00202-us-327-fix-sdw-run-dag-planner-extracts". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC4: If a declared Exact file cannot be assigned within the cap and no waiver applies, then the system shall refuse with `exact-files-uncovered` naming the path, preserving the 00169 coverage behavior.
- AC5: While a path is mentioned only in prose or validation text and is not declared for a task under Exact files or an ordered step, the system shall not add that path to any task write set.
- AC6: The system shall pass the DAG regression suites and `npm test` on Node 22 without raising `dag.maxFilesPerUnit` or `dag.maxUnits` defaults.

Architectural Approach:
Fix `skills/sdw-run/scripts/dag_planner.cjs` so DAG task write sets contain only valid, declared project files: prose and inline-code fragments stay out of write sets, and every path declared under `### Exact files and symbols` lands in a covering task, an overflow task, or a `split-required` refusal.

Test Plan:
Fixture with an inline `console.log(JSON.stringify(require(...` expression in prose → token absent from all write sets.
```

### Context Prompt: `00202-task-3-impl` — 00202-us-327-fix-sdw-run-dag-planner-extracts — Ordered Step 1

```markdown
You are implementing ordered step 1 for "00202-us-327-fix-sdw-run-dag-planner-extracts". Satisfy the ordered-step deliverable without modifying test files:

Ordered-step deliverable (step 1): **Tighten extraction in `skills/sdw-run/scripts/dag_planner.cjs`.** In `extractSpecNamedTargetFiles` (line 97), `extractSpecReferencedTargetFiles` (line 218), and `extractOrderedStepFiles` (line 345), reject any candidate token containing whitespace, `(`, `)`, `'`, or `"`, and reject tokens that are fragments of inline code expressions rather than standalone paths. Document/root mentions (for example `AGENTS.md`) enter a write set only when declared for that task (Exact files or ordered step), not from prose/validation mentions. Done when: a `00199`-shaped fixture emits no `console.log(...` token and no undeclared `AGENTS.md`/`sdw-retro`/`sdw-rules`/`validate_spec.cjs` targets in any task write set.

Architectural Approach:
Fix `skills/sdw-run/scripts/dag_planner.cjs` so DAG task write sets contain only valid, declared project files: prose and inline-code fragments stay out of write sets, and every path declared under `### Exact files and symbols` lands in a covering task, an overflow task, or a `split-required` refusal.

Test Plan:
Fixture with an inline `console.log(JSON.stringify(require(...` expression in prose → token absent from all write sets.
```

### Context Prompt: `00202-task-4-impl` — 00202-us-327-fix-sdw-run-dag-planner-extracts — Ordered Step 3

```markdown
You are implementing ordered step 3 for "00202-us-327-fix-sdw-run-dag-planner-extracts". Satisfy the ordered-step deliverable without modifying test files:

Ordered-step deliverable (step 3): **Add regression tests.** Add `tests/sdw_dag_exact_files_coverage.test.cjs` (or extend `tests/sdw_dag_target_files.test.cjs`) covering: code-expression rejection, declared `AGENTS.md` kept when declared, `00199`-shaped write sets (`harness_adapters.cjs` on its task; `sdw_config.cjs`, `llm_config_migration.md`, `orchestrator_protocol.md` on theirs), `00200`-shaped completeness without cap raises, overflow-task assignment, and `split-required` only past cap. Done when: `node --test tests/sdw_dag_exact_files_coverage.test.cjs` (plus touched DAG suites) and `npm test` pass on Node 22 with no test-assertion changes to force a pass.

Architectural Approach:
Fix `skills/sdw-run/scripts/dag_planner.cjs` so DAG task write sets contain only valid, declared project files: prose and inline-code fragments stay out of write sets, and every path declared under `### Exact files and symbols` lands in a covering task, an overflow task, or a `split-required` refusal.

Test Plan:
Fixture with an inline `console.log(JSON.stringify(require(...` expression in prose → token absent from all write sets.
```

