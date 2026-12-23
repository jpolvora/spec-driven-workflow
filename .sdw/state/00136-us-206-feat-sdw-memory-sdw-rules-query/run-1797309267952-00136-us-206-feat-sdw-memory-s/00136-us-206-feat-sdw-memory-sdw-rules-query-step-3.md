# Step 3 Artifact: DAG Plan

- **Specification Slug:** 00136-us-206-feat-sdw-memory-sdw-rules-query
- **Run ID:** run-1797309267952-00136-us-206-feat-sdw-memory-s
- **Step:** 3 (DAG Generation)
- **Status:** completed
- **Generated At:** 2026-12-15T04:34:29.322Z

## Complexity Analysis

- **Level:** complex
- **Acceptance Criteria Count:** 9
- **Detected Touchpoints:** state, vcs, pr, ui

## Task Decomposition

| Task ID | Title | Dependencies | Covered ACs | Target Files |
|---|---|---|---|---|
| task-1-test | 00136-us-206-feat-sdw-memory-sdw-rules-query — Test Authoring (Core Logic & Foundation) | none | AC1, AC2, AC3 | inferred |
| task-1-impl | 00136-us-206-feat-sdw-memory-sdw-rules-query — Core Logic & Foundation | task-1-test | AC1, AC2, AC3 | `skills/sdw-memory/scripts/sdw_memory.cjs`<br>`.sdw/config.json`<br>`skills/sdw-memory/SKILL.md` |
| task-2-test | 00136-us-206-feat-sdw-memory-sdw-rules-query — Test Authoring (Workflows & Integration) | task-1-impl | AC4, AC5, AC6 | inferred |
| task-2-impl | 00136-us-206-feat-sdw-memory-sdw-rules-query — Workflows & Integration | task-2-test | AC4, AC5, AC6 | `references/memory_protocol.md`<br>`skills/sdw-run/references/orchestrator_protocol.md`<br>`skills/sdw-fixer/references/fixer_protocol.md` |
| task-3-test | 00136-us-206-feat-sdw-memory-sdw-rules-query — Test Authoring (Task 3) | task-2-impl | AC7, AC8, AC9 | inferred |
| task-3-impl | 00136-us-206-feat-sdw-memory-sdw-rules-query — Task 3 | task-3-test | AC7, AC8, AC9 | `skills/sdw-rules/SKILL.md`<br>`skills/sdw-rules/scripts/sdw_rules.cjs` |

## Task Context Prompts

### Context Prompt: `00136-task-1-test` — 00136-us-206-feat-sdw-memory-sdw-rules-query — Test Authoring (Core Logic & Foundation)

```markdown
You are authoring tests for Task 1 of "00136-us-206-feat-sdw-memory-sdw-rules-query". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: When `constitution.enabled` is true, the system shall return constitution hints with area and provenance for a `sdw-memory query` against the constitution backend or auto discovery.
- AC2: If the constitution is disabled or missing, then the system shall report `constitution:consult-skipped`, exit 0, and return empty hints without blocking the caller.
- AC3: When spec authoring consults memory for a new specification in an existing area, the authoring step shall surface the matching constitution current-state and related history before the specification is finalized.

Architectural Approach:
One queryable knowledge surface in `sdw-memory` (traps/gaps/patterns/errors plus constitution current-state plus execution history), owned by `sdw-memory` as capability and by `sdw-rules` as obligation, consumed at each skill's own wiring point. No new in-repo memory files; additive extension of existing query contracts.

Test Plan:
Query with constitution disabled, missing, or unreadable: expect `constitution:consult-skipped`, exit 0, empty hints.
```

### Context Prompt: `00136-task-1-impl` — 00136-us-206-feat-sdw-memory-sdw-rules-query — Core Logic & Foundation

```markdown
You are implementing Task 1 for "00136-us-206-feat-sdw-memory-sdw-rules-query". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC1: When `constitution.enabled` is true, the system shall return constitution hints with area and provenance for a `sdw-memory query` against the constitution backend or auto discovery.
- AC2: If the constitution is disabled or missing, then the system shall report `constitution:consult-skipped`, exit 0, and return empty hints without blocking the caller.
- AC3: When spec authoring consults memory for a new specification in an existing area, the authoring step shall surface the matching constitution current-state and related history before the specification is finalized.

Architectural Approach:
One queryable knowledge surface in `sdw-memory` (traps/gaps/patterns/errors plus constitution current-state plus execution history), owned by `sdw-memory` as capability and by `sdw-rules` as obligation, consumed at each skill's own wiring point. No new in-repo memory files; additive extension of existing query contracts.

Test Plan:
Query with constitution disabled, missing, or unreadable: expect `constitution:consult-skipped`, exit 0, empty hints.
```

### Context Prompt: `00136-task-2-test` — 00136-us-206-feat-sdw-memory-sdw-rules-query — Test Authoring (Workflows & Integration)

```markdown
You are authoring tests for Task 2 of "00136-us-206-feat-sdw-memory-sdw-rules-query". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC4: When a completed run or fix round is queried by spec slug, task id, and touched file, the system shall return what was asked and decided, with secrets redacted and no duplicate records on re-indexing.
- AC5: While `sdw-run` dispatches an implement or review-fix task, the dispatch prompt shall contain a bounded Project context section with provenance labels within the agreed budget.
- AC6: When `sdw-fixer` reports per finding, the report shall list constitution and history in `sourcesConsulted`, or record them as consult-skipped with a reason.

Architectural Approach:
One queryable knowledge surface in `sdw-memory` (traps/gaps/patterns/errors plus constitution current-state plus execution history), owned by `sdw-memory` as capability and by `sdw-rules` as obligation, consumed at each skill's own wiring point. No new in-repo memory files; additive extension of existing query contracts.

Test Plan:
Query with constitution disabled, missing, or unreadable: expect `constitution:consult-skipped`, exit 0, empty hints.
```

### Context Prompt: `00136-task-2-impl` — 00136-us-206-feat-sdw-memory-sdw-rules-query — Workflows & Integration

```markdown
You are implementing Task 2 for "00136-us-206-feat-sdw-memory-sdw-rules-query". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC4: When a completed run or fix round is queried by spec slug, task id, and touched file, the system shall return what was asked and decided, with secrets redacted and no duplicate records on re-indexing.
- AC5: While `sdw-run` dispatches an implement or review-fix task, the dispatch prompt shall contain a bounded Project context section with provenance labels within the agreed budget.
- AC6: When `sdw-fixer` reports per finding, the report shall list constitution and history in `sourcesConsulted`, or record them as consult-skipped with a reason.

Architectural Approach:
One queryable knowledge surface in `sdw-memory` (traps/gaps/patterns/errors plus constitution current-state plus execution history), owned by `sdw-memory` as capability and by `sdw-rules` as obligation, consumed at each skill's own wiring point. No new in-repo memory files; additive extension of existing query contracts.

Test Plan:
Query with constitution disabled, missing, or unreadable: expect `constitution:consult-skipped`, exit 0, empty hints.
```

### Context Prompt: `00136-task-3-test` — 00136-us-206-feat-sdw-memory-sdw-rules-query — Test Authoring (Task 3)

```markdown
You are authoring tests for Task 3 of "00136-us-206-feat-sdw-memory-sdw-rules-query". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC7: The system shall degrade every enabled, disabled, or missing memory backend to empty hints so no backend failure blocks a caller.
- AC8: While Step 5 scoring runs, the judge bundle shall exclude enriched memory context and contain criteria and diff only.
- AC9: The `sdw-rules` MEMORY-FIRST directive shall name authoring and dispatch consult points and constitution and history sources within its 80-line budget, with mechanism only in `memory_protocol.md`.

Architectural Approach:
One queryable knowledge surface in `sdw-memory` (traps/gaps/patterns/errors plus constitution current-state plus execution history), owned by `sdw-memory` as capability and by `sdw-rules` as obligation, consumed at each skill's own wiring point. No new in-repo memory files; additive extension of existing query contracts.

Test Plan:
Query with constitution disabled, missing, or unreadable: expect `constitution:consult-skipped`, exit 0, empty hints.
```

### Context Prompt: `00136-task-3-impl` — 00136-us-206-feat-sdw-memory-sdw-rules-query — Task 3

```markdown
You are implementing Task 3 for "00136-us-206-feat-sdw-memory-sdw-rules-query". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC7: The system shall degrade every enabled, disabled, or missing memory backend to empty hints so no backend failure blocks a caller.
- AC8: While Step 5 scoring runs, the judge bundle shall exclude enriched memory context and contain criteria and diff only.
- AC9: The `sdw-rules` MEMORY-FIRST directive shall name authoring and dispatch consult points and constitution and history sources within its 80-line budget, with mechanism only in `memory_protocol.md`.

Architectural Approach:
One queryable knowledge surface in `sdw-memory` (traps/gaps/patterns/errors plus constitution current-state plus execution history), owned by `sdw-memory` as capability and by `sdw-rules` as obligation, consumed at each skill's own wiring point. No new in-repo memory files; additive extension of existing query contracts.

Test Plan:
Query with constitution disabled, missing, or unreadable: expect `constitution:consult-skipped`, exit 0, empty hints.
```

