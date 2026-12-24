# Step 3 Artifact: DAG Plan

- **Specification Slug:** 00209-us-340-chore-memory-fix-occurrence-rank
- **Run ID:** run-1798146133477-00209-us-340-chore-memory-fix-
- **Step:** 3 (DAG Generation)
- **Status:** completed
- **Exec Mode:** parallel
- **Generated At:** 2026-12-24T21:02:52.834Z

## Complexity Analysis

- **Level:** standard
- **Acceptance Criteria Count:** 6
- **Detected Touchpoints:** cli, state, vcs, pr, ui

## Task Decomposition

| Task ID | Title | Dependencies | Covered ACs | Target Files |
|---|---|---|---|---|
| task-1-test | 00209-us-340-chore-memory-fix-occurrence-rank — Test Authoring (Core Logic & Foundation) | none | AC1, AC2, AC3 | inferred |
| task-1-impl | 00209-us-340-chore-memory-fix-occurrence-rank — Core Logic & Foundation | task-1-test, task-2-test | AC1, AC2, AC3 | inferred |
| task-2-test | 00209-us-340-chore-memory-fix-occurrence-rank — Test Authoring (Workflows & Integration) | none | AC4, AC5, AC6 | inferred |
| task-2-impl | 00209-us-340-chore-memory-fix-occurrence-rank — Workflows & Integration | task-2-test, task-1-test | AC4, AC5, AC6 | inferred |

## Exact Files Coverage

n/a: no Exact files declared

## Ordered-step Coverage

| Step | Covering Task | Reason |
|---|---|---|
| 1 | task-1-impl | - |
| 2 | task-1-impl | - |
| 3 | task-1-impl | - |
| 4 | task-1-impl | - |
| 5 | task-1-impl | - |

## Task Context Prompts

### Context Prompt: `00209-task-1-test` — 00209-us-340-chore-memory-fix-occurrence-rank — Test Authoring (Core Logic & Foundation)

```markdown
You are authoring tests for Task 1 of "00209-us-340-chore-memory-fix-occurrence-rank". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: The system shall record all 40 active traps audited from issue #340 in this specification under exactly one outcome category: focused fix spec, verified fixed archive candidate, or pending principle disposition.
- AC2: The system shall delegate every eligible code fix to focused specifications 00210 through 00214 and shall make no product-code change directly under this umbrella specification.
- AC3: When a focused fix specification is delivered, the system shall archive an owned trap only after recording the implementing specification, commit, and passing test evidence.
```

### Context Prompt: `00209-task-1-impl` — 00209-us-340-chore-memory-fix-occurrence-rank — Core Logic & Foundation

```markdown
You are implementing Task 1 for "00209-us-340-chore-memory-fix-occurrence-rank". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC1: The system shall record all 40 active traps audited from issue #340 in this specification under exactly one outcome category: focused fix spec, verified fixed archive candidate, or pending principle disposition.
- AC2: The system shall delegate every eligible code fix to focused specifications 00210 through 00214 and shall make no product-code change directly under this umbrella specification.
- AC3: When a focused fix specification is delivered, the system shall archive an owned trap only after recording the implementing specification, commit, and passing test evidence.
```

### Context Prompt: `00209-task-2-test` — 00209-us-340-chore-memory-fix-occurrence-rank — Test Authoring (Workflows & Integration)

```markdown
You are authoring tests for Task 2 of "00209-us-340-chore-memory-fix-occurrence-rank". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC4: The system shall verify each archive candidate against current code or tests before archiving it and shall keep unverified traps active.
- AC5: If a trap is in the pending principle/guidance list, then the system shall keep it active until the maintainer records an explicit dated disposition in its vault record.
- AC6: The system shall not reopen any of the 24 traps archived on 2026-12-23 without new reproduction evidence.
```

### Context Prompt: `00209-task-2-impl` — 00209-us-340-chore-memory-fix-occurrence-rank — Workflows & Integration

```markdown
You are implementing Task 2 for "00209-us-340-chore-memory-fix-occurrence-rank". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC4: The system shall verify each archive candidate against current code or tests before archiving it and shall keep unverified traps active.
- AC5: If a trap is in the pending principle/guidance list, then the system shall keep it active until the maintainer records an explicit dated disposition in its vault record.
- AC6: The system shall not reopen any of the 24 traps archived on 2026-12-23 without new reproduction evidence.
```


## Worktree Policy

- **Worktree policy:** effective (source=parallel-dag; root=.sdw/worktrees)
