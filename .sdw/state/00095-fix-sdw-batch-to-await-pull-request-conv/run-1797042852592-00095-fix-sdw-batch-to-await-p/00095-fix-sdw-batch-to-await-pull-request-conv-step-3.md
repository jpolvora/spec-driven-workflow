# Step 3 Artifact: DAG Plan

- **Specification Slug:** 00095-fix-sdw-batch-to-await-pull-request-conv
- **Run ID:** run-1797042852592-00095-fix-sdw-batch-to-await-p
- **Step:** 3 (DAG Generation)
- **Status:** completed
- **Generated At:** 2026-12-12T02:34:12.623Z

## Complexity Analysis

- **Level:** complex
- **Acceptance Criteria Count:** 8
- **Detected Touchpoints:** cli, state, vcs, pr, ui

## Task Decomposition

| Task ID | Title | Dependencies | Covered ACs | Target Files |
|---|---|---|---|---|
| task-1-test | 00095-fix-sdw-batch-to-await-pull-request-conv — Test Authoring (Core Logic & Foundation) | none | AC1, AC2, AC3, AC4 | inferred |
| task-1-impl | 00095-fix-sdw-batch-to-await-pull-request-conv — Core Logic & Foundation | task-1-test | AC1, AC2, AC3, AC4 | `skills/sdw-batch/scripts/batch_queue.cjs`<br>`skills/sdw-batch/scripts/sdw_batch.cjs`<br>`skills/sdw-batch/SKILL.md`<br>`skills/sdw-batch/references/batch_protocol.md`<br>`skills/sdw-run/scripts/sdw_run.cjs` |
| task-2-test | 00095-fix-sdw-batch-to-await-pull-request-conv — Test Authoring (Workflows & Integration) | task-1-impl | AC5, AC6, AC7, AC8 | inferred |
| task-2-impl | 00095-fix-sdw-batch-to-await-pull-request-conv — Workflows, Verification & PR Integration | task-2-test | AC5, AC6, AC7, AC8 | `skills/sdw-batch/scripts/batch_queue.cjs`<br>`skills/sdw-batch/scripts/sdw_batch.cjs`<br>`skills/sdw-batch/SKILL.md`<br>`skills/sdw-batch/references/batch_protocol.md`<br>`skills/sdw-run/scripts/sdw_run.cjs` |

## Task Context Prompts

### Context Prompt: `task-1-test` — 00095-fix-sdw-batch-to-await-pull-request-conv — Test Authoring (Core Logic & Foundation)

```markdown
You are authoring tests for Task 1 (Core Logic) of "00095-fix-sdw-batch-to-await-pull-request-conv". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: When `automation.autoMerge` is enabled and a delegated run completes with an open pull request, the system shall record the queue item as `awaiting_merge`, pause the batch manifest, and shall not delegate the next queued spec.
- AC2: When `sdw-batch resume` runs, the system shall reconcile each `awaiting_merge` item against the observed pull-request state, and an observed `MERGED` state shall clear the item without re-executing its run.
- AC3: When the batch delegates the next spec after a merge, the system shall create its feature branch from the synchronized work-branch tip containing every previously merged queue item.
- AC4: If the awaited pull request has failing required checks, unresolved blocking review threads, or a refused merge, then the system shall keep the item in `awaiting_merge` (or halt the queue under the failure policy) naming the pull request and the blocking reason, and shall not advance silently.

Architectural Approach:
One delivery contract everywhere: an item is not done because its run exited `0`, it is done when its pull request landed (or, with auto-merge disabled, when delivery is recorded for manual merging). The batch pauses on `awaiting_merge`, reconciles the observed pull-request state on resume exactly as it already reconciles completed runs and implemented specs, and only then syncs the work branch and delegates the next spec, so every feature branch starts from a base that already contains all previously queued work.

Test Plan:
Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
```

### Context Prompt: `task-1-impl` — 00095-fix-sdw-batch-to-await-pull-request-conv — Core Logic & Foundation

```markdown
You are implementing Task 1 (Core Logic) for "00095-fix-sdw-batch-to-await-pull-request-conv". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC1: When `automation.autoMerge` is enabled and a delegated run completes with an open pull request, the system shall record the queue item as `awaiting_merge`, pause the batch manifest, and shall not delegate the next queued spec.
- AC2: When `sdw-batch resume` runs, the system shall reconcile each `awaiting_merge` item against the observed pull-request state, and an observed `MERGED` state shall clear the item without re-executing its run.
- AC3: When the batch delegates the next spec after a merge, the system shall create its feature branch from the synchronized work-branch tip containing every previously merged queue item.
- AC4: If the awaited pull request has failing required checks, unresolved blocking review threads, or a refused merge, then the system shall keep the item in `awaiting_merge` (or halt the queue under the failure policy) naming the pull request and the blocking reason, and shall not advance silently.

Architectural Approach:
One delivery contract everywhere: an item is not done because its run exited `0`, it is done when its pull request landed (or, with auto-merge disabled, when delivery is recorded for manual merging). The batch pauses on `awaiting_merge`, reconciles the observed pull-request state on resume exactly as it already reconciles completed runs and implemented specs, and only then syncs the work branch and delegates the next spec, so every feature branch starts from a base that already contains all previously queued work.
```

### Context Prompt: `task-2-test` — 00095-fix-sdw-batch-to-await-pull-request-conv — Test Authoring (Workflows & Integration)

```markdown
You are authoring tests for Task 2 (Workflows & Integration) of "00095-fix-sdw-batch-to-await-pull-request-conv". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC5: While `automation.autoMerge` is disabled, the system shall advance on run completion as today, recording the open pull request number and state on the queue item.
- AC6: The system shall record the Step 8 merge attempt outcome (requested, attempted, ok, reason) and the observed merged state in run state, so batch reconciliation reads recorded facts instead of re-deriving them.
- AC7: The batch summary and `sdw-batch status` shall show `awaiting_merge` items with their pull request number and observed state.
- AC8: The sdw-batch test suites shall cover the `awaiting_merge` pause, resume-after-merge advancement with a synced base for the next branch, halt on failed checks or refused merge, and autoMerge-disabled advancement, and the full `npm test` suite shall pass.

Test Plan:
Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
```

### Context Prompt: `task-2-impl` — 00095-fix-sdw-batch-to-await-pull-request-conv — Workflows, Verification & PR Integration

```markdown
You are implementing Task 2 (Workflows & Integration) for "00095-fix-sdw-batch-to-await-pull-request-conv". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC5: While `automation.autoMerge` is disabled, the system shall advance on run completion as today, recording the open pull request number and state on the queue item.
- AC6: The system shall record the Step 8 merge attempt outcome (requested, attempted, ok, reason) and the observed merged state in run state, so batch reconciliation reads recorded facts instead of re-deriving them.
- AC7: The batch summary and `sdw-batch status` shall show `awaiting_merge` items with their pull request number and observed state.
- AC8: The sdw-batch test suites shall cover the `awaiting_merge` pause, resume-after-merge advancement with a synced base for the next branch, halt on failed checks or refused merge, and autoMerge-disabled advancement, and the full `npm test` suite shall pass.

Test Plan:
Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
```

