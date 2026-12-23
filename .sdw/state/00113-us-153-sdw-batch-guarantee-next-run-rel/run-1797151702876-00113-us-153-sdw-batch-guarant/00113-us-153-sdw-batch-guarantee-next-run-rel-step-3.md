# Step 3 Artifact: DAG Plan

- **Specification Slug:** 00113-us-153-sdw-batch-guarantee-next-run-rel
- **Run ID:** run-1797151702876-00113-us-153-sdw-batch-guarant
- **Step:** 3 (DAG Generation)
- **Status:** completed
- **Generated At:** 2026-12-13T08:48:23.674Z

## Complexity Analysis

- **Level:** standard
- **Acceptance Criteria Count:** 5
- **Detected Touchpoints:** cli, state, vcs, pr, ui

## Task Decomposition

| Task ID | Title | Dependencies | Covered ACs | Target Files |
|---|---|---|---|---|
| task-1-test | 00113-us-153-sdw-batch-guarantee-next-run-rel — Test Authoring (Core Logic & Foundation) | none | AC1, AC2, AC3 | inferred |
| task-1-impl | 00113-us-153-sdw-batch-guarantee-next-run-rel — Core Logic & Foundation | task-1-test | AC1, AC2, AC3 | inferred |
| task-2-test | 00113-us-153-sdw-batch-guarantee-next-run-rel — Test Authoring (Workflows & Integration) | task-1-impl | AC4, AC5 | inferred |
| task-2-impl | 00113-us-153-sdw-batch-guarantee-next-run-rel — Workflows & Integration | task-2-test | AC4, AC5 | inferred |

## Task Context Prompts

### Context Prompt: `task-1-test` — 00113-us-153-sdw-batch-guarantee-next-run-rel — Test Authoring (Core Logic & Foundation)

```markdown
You are authoring tests for Task 1 of "00113-us-153-sdw-batch-guarantee-next-run-rel". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: The system shall record a harness digest per batch delegation in the manifest.
- AC2: The system shall detect harness-surface changes between a completed item and the next delegation and print a notice naming the previous slug and changed files.
- AC3: The system shall record `harnessReload` on the next item and in its run state/Step 2 artifact; the batch and orchestrator protocols shall state the host reload obligation in host-driven mode.
```

### Context Prompt: `task-1-impl` — 00113-us-153-sdw-batch-guarantee-next-run-rel — Core Logic & Foundation

```markdown
You are implementing Task 1 for "00113-us-153-sdw-batch-guarantee-next-run-rel". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC1: The system shall record a harness digest per batch delegation in the manifest.
- AC2: The system shall detect harness-surface changes between a completed item and the next delegation and print a notice naming the previous slug and changed files.
- AC3: The system shall record `harnessReload` on the next item and in its run state/Step 2 artifact; the batch and orchestrator protocols shall state the host reload obligation in host-driven mode.
```

### Context Prompt: `task-2-test` — 00113-us-153-sdw-batch-guarantee-next-run-rel — Test Authoring (Workflows & Integration)

```markdown
You are authoring tests for Task 2 of "00113-us-153-sdw-batch-guarantee-next-run-rel". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC4: The system shall emit no notice when the harness surface is unchanged between items.
- AC5: The system shall pass the full test suite (`npm test` on Node 22), with tests covering changed-harness notice/record, unchanged silence, and a harness-changing fake item followed by a normal item.
```

### Context Prompt: `task-2-impl` — 00113-us-153-sdw-batch-guarantee-next-run-rel — Workflows & Integration

```markdown
You are implementing Task 2 for "00113-us-153-sdw-batch-guarantee-next-run-rel". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC4: The system shall emit no notice when the harness surface is unchanged between items.
- AC5: The system shall pass the full test suite (`npm test` on Node 22), with tests covering changed-harness notice/record, unchanged silence, and a harness-changing fake item followed by a normal item.
```

