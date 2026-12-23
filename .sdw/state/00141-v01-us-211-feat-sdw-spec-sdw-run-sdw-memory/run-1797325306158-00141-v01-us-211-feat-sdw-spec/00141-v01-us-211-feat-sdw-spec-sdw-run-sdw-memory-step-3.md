# Step 3 Artifact: DAG Plan

- **Specification Slug:** 00141-v01-us-211-feat-sdw-spec-sdw-run-sdw-memory
- **Run ID:** run-1797325306158-00141-v01-us-211-feat-sdw-spec
- **Step:** 3 (DAG Generation)
- **Status:** completed
- **Generated At:** 2026-12-15T09:01:47.082Z

## Complexity Analysis

- **Level:** complex
- **Acceptance Criteria Count:** 7
- **Detected Touchpoints:** cli, state, vcs, pr, ui

## Task Decomposition

| Task ID | Title | Dependencies | Covered ACs | Target Files |
|---|---|---|---|---|
| task-1-test | 00141-v01-us-211-feat-sdw-spec-sdw-run-sdw-memory — Test Authoring (Core Logic & Foundation) | none | AC1, AC2 | `tests/sdw_spec.test.cjs`<br>`tests/sdw_memory.test.cjs` |
| task-1-impl | 00141-v01-us-211-feat-sdw-spec-sdw-run-sdw-memory — Core Logic & Foundation | task-1-test | AC1, AC2 | `skills/sdw-spec/references/spec_standard.md`<br>`skills/sdw-spec/scripts/spec_creator.cjs`<br>`skills/sdw-spec/scripts/validate_spec.cjs` |
| task-2-test | 00141-v01-us-211-feat-sdw-spec-sdw-run-sdw-memory — Test Authoring (Workflows & Integration) | task-1-impl | AC3, AC4 | `tests/sdw_spec.test.cjs`<br>`tests/sdw_memory.test.cjs` |
| task-2-impl | 00141-v01-us-211-feat-sdw-spec-sdw-run-sdw-memory — Workflows & Integration | task-2-test | AC3, AC4 | `skills/sdw-memory/scripts/sdw_memory.cjs`<br>`skills/sdw-memory/scripts/backends/traps.cjs`<br>`skills/sdw-memory/references/memory_protocol.md` |
| task-3-test | 00141-v01-us-211-feat-sdw-spec-sdw-run-sdw-memory — Test Authoring (Task 3) | task-2-impl | AC5, AC6 | `tests/sdw_spec.test.cjs`<br>`tests/sdw_memory.test.cjs` |
| task-3-impl | 00141-v01-us-211-feat-sdw-spec-sdw-run-sdw-memory — Task 3 | task-3-test | AC5, AC6 | `skills/sdw-run/references/orchestrator_protocol.md`<br>`skills/sdw-rules/SKILL.md`<br>`skills/sdw-rules/scripts/sdw_rules.cjs` |
| task-4-test | 00141-v01-us-211-feat-sdw-spec-sdw-run-sdw-memory — Test Authoring (Task 4) | task-3-impl | AC7 | `tests/sdw_spec.test.cjs`<br>`tests/sdw_memory.test.cjs` |
| task-4-impl | 00141-v01-us-211-feat-sdw-spec-sdw-run-sdw-memory — Task 4 | task-4-test | AC7 | `.sdw/specs/00141-v01-us-211-feat-sdw-spec-sdw-run-sdw-memory.md`<br>`.sdw/specs/constitution/area-sdw-run.md` |

## Task Context Prompts

### Context Prompt: `00141-task-1-test` — 00141-v01-us-211-feat-sdw-spec-sdw-run-sdw-memory — Test Authoring (Core Logic & Foundation)

```markdown
You are authoring tests for Task 1 of "00141-v01-us-211-feat-sdw-spec-sdw-run-sdw-memory". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: When `sdw-spec new` or `sdw-spec import` scaffolds a specification, the final section shall be `## Memory Reconciliation` with Consulted, Fixed by this spec, and Not fixed parts.
- AC2: If a draft in authoring mode lacks the Memory Reconciliation section, then the system shall fail authoring validation, while a pre-rule approved or implemented specification shall still pass validation.

Architectural Approach:
Goal: Add the standing rule that every specification ends with a memory reconciliation check. Each spec declares which consulted traps it fixes, and delivery forgets exactly those traps, on evidence from the delivering run, through `sdw-memory`.

Test Plan:
Draft without the Memory Reconciliation section: expect authoring validation failure.
```

### Context Prompt: `00141-task-1-impl` — 00141-v01-us-211-feat-sdw-spec-sdw-run-sdw-memory — Core Logic & Foundation

```markdown
You are implementing Task 1 for "00141-v01-us-211-feat-sdw-spec-sdw-run-sdw-memory". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC1: When `sdw-spec new` or `sdw-spec import` scaffolds a specification, the final section shall be `## Memory Reconciliation` with Consulted, Fixed by this spec, and Not fixed parts.
- AC2: If a draft in authoring mode lacks the Memory Reconciliation section, then the system shall fail authoring validation, while a pre-rule approved or implemented specification shall still pass validation.

Architectural Approach:
Goal: Add the standing rule that every specification ends with a memory reconciliation check. Each spec declares which consulted traps it fixes, and delivery forgets exactly those traps, on evidence from the delivering run, through `sdw-memory`.

Test Plan:
Draft without the Memory Reconciliation section: expect authoring validation failure.
```

### Context Prompt: `00141-task-2-test` — 00141-v01-us-211-feat-sdw-spec-sdw-run-sdw-memory — Test Authoring (Workflows & Integration)

```markdown
You are authoring tests for Task 2 of "00141-v01-us-211-feat-sdw-spec-sdw-run-sdw-memory". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC3: When `sdw-memory forget` runs with a slug, the wrapper shall remove or archive the record on each enabled backend, shall soft-archive vault records without purge, and shall report forgotten versus skipped.
- AC4: If every memory backend is disabled or noop, then the system shall record skipped for `sdw-memory forget` and shall exit 0 without blocking the caller.

Architectural Approach:
Goal: Add the standing rule that every specification ends with a memory reconciliation check. Each spec declares which consulted traps it fixes, and delivery forgets exactly those traps, on evidence from the delivering run, through `sdw-memory`.

Test Plan:
Draft without the Memory Reconciliation section: expect authoring validation failure.
```

### Context Prompt: `00141-task-2-impl` — 00141-v01-us-211-feat-sdw-spec-sdw-run-sdw-memory — Workflows & Integration

```markdown
You are implementing Task 2 for "00141-v01-us-211-feat-sdw-spec-sdw-run-sdw-memory". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC3: When `sdw-memory forget` runs with a slug, the wrapper shall remove or archive the record on each enabled backend, shall soft-archive vault records without purge, and shall report forgotten versus skipped.
- AC4: If every memory backend is disabled or noop, then the system shall record skipped for `sdw-memory forget` and shall exit 0 without blocking the caller.

Architectural Approach:
Goal: Add the standing rule that every specification ends with a memory reconciliation check. Each spec declares which consulted traps it fixes, and delivery forgets exactly those traps, on evidence from the delivering run, through `sdw-memory`.

Test Plan:
Draft without the Memory Reconciliation section: expect authoring validation failure.
```

### Context Prompt: `00141-task-3-test` — 00141-v01-us-211-feat-sdw-spec-sdw-run-sdw-memory — Test Authoring (Task 3)

```markdown
You are authoring tests for Task 3 of "00141-v01-us-211-feat-sdw-spec-sdw-run-sdw-memory". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC5: When a delivered run fixes a listed trap with run evidence, the system shall record the trap as forgotten in Step 8 `memoryReconciliation` and later queries shall not return the trap.
- AC6: If a memory backend fails during Step 8 reconciliation, then the system shall continue delivery with the failure recorded on the run state and the delivery outcome unchanged.

Architectural Approach:
Goal: Add the standing rule that every specification ends with a memory reconciliation check. Each spec declares which consulted traps it fixes, and delivery forgets exactly those traps, on evidence from the delivering run, through `sdw-memory`.

Test Plan:
Draft without the Memory Reconciliation section: expect authoring validation failure.
```

### Context Prompt: `00141-task-3-impl` — 00141-v01-us-211-feat-sdw-spec-sdw-run-sdw-memory — Task 3

```markdown
You are implementing Task 3 for "00141-v01-us-211-feat-sdw-spec-sdw-run-sdw-memory". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC5: When a delivered run fixes a listed trap with run evidence, the system shall record the trap as forgotten in Step 8 `memoryReconciliation` and later queries shall not return the trap.
- AC6: If a memory backend fails during Step 8 reconciliation, then the system shall continue delivery with the failure recorded on the run state and the delivery outcome unchanged.

Architectural Approach:
Goal: Add the standing rule that every specification ends with a memory reconciliation check. Each spec declares which consulted traps it fixes, and delivery forgets exactly those traps, on evidence from the delivering run, through `sdw-memory`.

Test Plan:
Draft without the Memory Reconciliation section: expect authoring validation failure.
```

### Context Prompt: `00141-task-4-test` — 00141-v01-us-211-feat-sdw-spec-sdw-run-sdw-memory — Test Authoring (Task 4)

```markdown
You are authoring tests for Task 4 of "00141-v01-us-211-feat-sdw-spec-sdw-run-sdw-memory". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC7: The system shall forget no trap on topic similarity alone, because forgetting requires passing criterion or test evidence from the delivering run.

Architectural Approach:
Goal: Add the standing rule that every specification ends with a memory reconciliation check. Each spec declares which consulted traps it fixes, and delivery forgets exactly those traps, on evidence from the delivering run, through `sdw-memory`.

Test Plan:
Draft without the Memory Reconciliation section: expect authoring validation failure.
```

### Context Prompt: `00141-task-4-impl` — 00141-v01-us-211-feat-sdw-spec-sdw-run-sdw-memory — Task 4

```markdown
You are implementing Task 4 for "00141-v01-us-211-feat-sdw-spec-sdw-run-sdw-memory". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC7: The system shall forget no trap on topic similarity alone, because forgetting requires passing criterion or test evidence from the delivering run.

Architectural Approach:
Goal: Add the standing rule that every specification ends with a memory reconciliation check. Each spec declares which consulted traps it fixes, and delivery forgets exactly those traps, on evidence from the delivering run, through `sdw-memory`.

Test Plan:
Draft without the Memory Reconciliation section: expect authoring validation failure.
```

