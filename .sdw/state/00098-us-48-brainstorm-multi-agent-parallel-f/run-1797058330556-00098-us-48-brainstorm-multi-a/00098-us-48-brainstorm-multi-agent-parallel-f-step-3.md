# Step 3 Artifact: DAG Plan

- **Specification Slug:** 00098-us-48-brainstorm-multi-agent-parallel-f
- **Run ID:** run-1797058330556-00098-us-48-brainstorm-multi-a
- **Step:** 3 (DAG Generation)
- **Status:** completed
- **Generated At:** 2026-12-12T06:52:11.775Z

## Complexity Analysis

- **Level:** complex
- **Acceptance Criteria Count:** 7
- **Detected Touchpoints:** cli, state, vcs, pr, ui

## Task Decomposition

| Task ID | Title | Dependencies | Covered ACs | Target Files |
|---|---|---|---|---|
| task-1-test | 00098-us-48-brainstorm-multi-agent-parallel-f — Test Authoring (Core Logic & Foundation) | none | AC1, AC2, AC3 | inferred |
| task-1-impl | 00098-us-48-brainstorm-multi-agent-parallel-f — Core Logic & Foundation | task-1-test | AC1, AC2, AC3 | inferred |
| task-2-test | 00098-us-48-brainstorm-multi-agent-parallel-f — Test Authoring (Workflows & Integration) | task-1-impl | AC4, AC5 | inferred |
| task-2-impl | 00098-us-48-brainstorm-multi-agent-parallel-f — Workflows & Integration | task-2-test | AC4, AC5 | inferred |
| task-3-test | 00098-us-48-brainstorm-multi-agent-parallel-f — Test Authoring (Task 3) | task-2-impl | AC6, AC7 | inferred |
| task-3-impl | 00098-us-48-brainstorm-multi-agent-parallel-f — Task 3 | task-3-test | AC6, AC7 | inferred |

## Task Context Prompts

### Context Prompt: `task-1-test` — 00098-us-48-brainstorm-multi-agent-parallel-f — Test Authoring (Core Logic & Foundation)

```markdown
You are authoring tests for Task 1 of "00098-us-48-brainstorm-multi-agent-parallel-f". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: When sandbox promote receives multiple run ids (repeated --run-id flags or one --run-ids list), the system shall promote each eligible sandbox sequentially in the order given.
- AC2: If a promotion is refused, conflicts, or fails post-merge evaluation, then the system shall stop the sequence, leave earlier promotions in place, attempt no later promotion, and exit non-zero.
- AC3: The system shall reuse the single-sandbox promotion eligibility checks and post-merge evaluation for every run in a multi-promote, without duplicating promotion logic.
```

### Context Prompt: `task-1-impl` — 00098-us-48-brainstorm-multi-agent-parallel-f — Core Logic & Foundation

```markdown
You are implementing Task 1 for "00098-us-48-brainstorm-multi-agent-parallel-f". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC1: When sandbox promote receives multiple run ids (repeated --run-id flags or one --run-ids list), the system shall promote each eligible sandbox sequentially in the order given.
- AC2: If a promotion is refused, conflicts, or fails post-merge evaluation, then the system shall stop the sequence, leave earlier promotions in place, attempt no later promotion, and exit non-zero.
- AC3: The system shall reuse the single-sandbox promotion eligibility checks and post-merge evaluation for every run in a multi-promote, without duplicating promotion logic.
```

### Context Prompt: `task-2-test` — 00098-us-48-brainstorm-multi-agent-parallel-f — Test Authoring (Workflows & Integration)

```markdown
You are authoring tests for Task 2 of "00098-us-48-brainstorm-multi-agent-parallel-f". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC4: When multi-promote runs with --dry-run, the system shall print the promotion plan for every given run and merge nothing.
- AC5: When a multi-promote finishes or stops, the system shall report each run outcome with its feature branch and promotion status.
```

### Context Prompt: `task-2-impl` — 00098-us-48-brainstorm-multi-agent-parallel-f — Workflows & Integration

```markdown
You are implementing Task 2 for "00098-us-48-brainstorm-multi-agent-parallel-f". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC4: When multi-promote runs with --dry-run, the system shall print the promotion plan for every given run and merge nothing.
- AC5: When a multi-promote finishes or stops, the system shall report each run outcome with its feature branch and promotion status.
```

### Context Prompt: `task-3-test` — 00098-us-48-brainstorm-multi-agent-parallel-f — Test Authoring (Task 3)

```markdown
You are authoring tests for Task 3 of "00098-us-48-brainstorm-multi-agent-parallel-f". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC6: The system shall document the coordinator workflow (parallel sandbox sessions, sandbox list, multi-promote, then ship) in the sdw-run skill documentation.
- AC7: The system shall cover multi-promote ordering, stop-on-failure, and dry-run behavior with tests.
```

### Context Prompt: `task-3-impl` — 00098-us-48-brainstorm-multi-agent-parallel-f — Task 3

```markdown
You are implementing Task 3 for "00098-us-48-brainstorm-multi-agent-parallel-f". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC6: The system shall document the coordinator workflow (parallel sandbox sessions, sandbox list, multi-promote, then ship) in the sdw-run skill documentation.
- AC7: The system shall cover multi-promote ordering, stop-on-failure, and dry-run behavior with tests.
```

