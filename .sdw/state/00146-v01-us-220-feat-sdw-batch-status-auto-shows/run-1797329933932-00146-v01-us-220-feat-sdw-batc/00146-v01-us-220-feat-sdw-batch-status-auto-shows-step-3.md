# Step 3 Artifact: DAG Plan

- **Specification Slug:** 00146-v01-us-220-feat-sdw-batch-status-auto-shows
- **Run ID:** run-1797329933932-00146-v01-us-220-feat-sdw-batc
- **Step:** 3 (DAG Generation)
- **Status:** completed
- **Generated At:** 2026-12-15T10:18:55.063Z

## Complexity Analysis

- **Level:** complex
- **Acceptance Criteria Count:** 17
- **Detected Touchpoints:** cli, state, vcs, pr, ui

## Task Decomposition

| Task ID | Title | Dependencies | Covered ACs | Target Files |
|---|---|---|---|---|
| task-1-test | 00146-v01-us-220-feat-sdw-batch-status-auto-shows — Test Authoring (Core Logic & Foundation) | none | AC1, AC2, AC3, AC4, AC5 | `tests/sdw_batch.test.cjs` |
| task-1-impl | 00146-v01-us-220-feat-sdw-batch-status-auto-shows — Core Logic & Foundation | task-1-test | AC1, AC2, AC3, AC4, AC5 | `skills/sdw-batch/scripts/batch_queue.cjs`<br>`skills/sdw-batch/scripts/sdw_batch.cjs`<br>`skills/sdw-batch/SKILL.md` |
| task-2-test | 00146-v01-us-220-feat-sdw-batch-status-auto-shows — Test Authoring (Workflows & Integration) | task-1-impl | AC6, AC7, AC8, AC9, AC10 | `tests/sdw_batch.test.cjs` |
| task-2-impl | 00146-v01-us-220-feat-sdw-batch-status-auto-shows — Workflows & Integration | task-2-test | AC6, AC7, AC8, AC9, AC10 | `skills/sdw-batch/references/batch_protocol.md`<br>`skills/sdw-spec/scripts/validate_spec.cjs`<br>`.sdw/specs/00146-v01-us-220-feat-sdw-batch-status-auto-shows.md` |
| task-3-test | 00146-v01-us-220-feat-sdw-batch-status-auto-shows — Test Authoring (Task 3) | task-2-impl | AC11, AC12, AC13, AC14, AC15 | `tests/sdw_batch.test.cjs` |
| task-3-impl | 00146-v01-us-220-feat-sdw-batch-status-auto-shows — Task 3 | task-3-test | AC11, AC12, AC13, AC14, AC15 | `references/batch_protocol.md`<br>`skills/sdw-memory/scripts/sdw_memory.cjs` |
| task-4-test | 00146-v01-us-220-feat-sdw-batch-status-auto-shows — Test Authoring (Task 4) | task-3-impl | AC16, AC17 | `tests/sdw_batch.test.cjs` |
| task-4-impl | 00146-v01-us-220-feat-sdw-batch-status-auto-shows — Task 4 | task-4-test | AC16, AC17 | `.sdw/specs/constitution/area-sdw-run.md` |

## Task Context Prompts

### Context Prompt: `00146-task-1-test` — 00146-v01-us-220-feat-sdw-batch-status-auto-shows — Test Authoring (Core Logic & Foundation)

```markdown
You are authoring tests for Task 1 of "00146-v01-us-220-feat-sdw-batch-status-auto-shows". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: When `sdw-batch status` runs without an id against a paused batch, the system shall auto-select the newest manifest by mtime and print an aligned table with a `paused at item N/total` header and the exact resume command.
- AC2: When `sdw-batch status` runs and no batch manifest exists, the system shall print `No batch running` guidance with `sdw-batch run <specPath...>` and exit 0.
- AC3: If an explicit batch id names no manifest, then the system shall exit non-zero with an error naming that id.
- AC4: Where `--json` is passed to `sdw-batch status`, the system shall print byte-identical raw manifest JSON unchanged from current behavior.
- AC5: When `sdw-batch status` runs while a batch or run is in flight, the system shall not write the batch manifest or run state.

Architectural Approach:
Goal: Make `sdw-batch status` readable at a glance mid-run. Running `status` without an id shows the newest batch as an aligned queue table with a plain header sentence, and during `run` and `resume` the same table appears automatically when the batch starts and whenever an item changes state, so operators see progress and the next action without a separate manual `status` call or reformatting output in chat.

Test Plan:
Forced transition-render throw during a multi-item run: expect queue advancement and delegation outcome unchanged.
```

### Context Prompt: `00146-task-1-impl` — 00146-v01-us-220-feat-sdw-batch-status-auto-shows — Core Logic & Foundation

```markdown
You are implementing Task 1 for "00146-v01-us-220-feat-sdw-batch-status-auto-shows". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC1: When `sdw-batch status` runs without an id against a paused batch, the system shall auto-select the newest manifest by mtime and print an aligned table with a `paused at item N/total` header and the exact resume command.
- AC2: When `sdw-batch status` runs and no batch manifest exists, the system shall print `No batch running` guidance with `sdw-batch run <specPath...>` and exit 0.
- AC3: If an explicit batch id names no manifest, then the system shall exit non-zero with an error naming that id.
- AC4: Where `--json` is passed to `sdw-batch status`, the system shall print byte-identical raw manifest JSON unchanged from current behavior.
- AC5: When `sdw-batch status` runs while a batch or run is in flight, the system shall not write the batch manifest or run state.

Architectural Approach:
Goal: Make `sdw-batch status` readable at a glance mid-run. Running `status` without an id shows the newest batch as an aligned queue table with a plain header sentence, and during `run` and `resume` the same table appears automatically when the batch starts and whenever an item changes state, so operators see progress and the next action without a separate manual `status` call or reformatting output in chat.

Test Plan:
Forced transition-render throw during a multi-item run: expect queue advancement and delegation outcome unchanged.
```

### Context Prompt: `00146-task-2-test` — 00146-v01-us-220-feat-sdw-batch-status-auto-shows — Test Authoring (Workflows & Integration)

```markdown
You are authoring tests for Task 2 of "00146-v01-us-220-feat-sdw-batch-status-auto-shows". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC6: When batch manifest creation completes during `run`, the system shall print the full queue table with every item pending to stdout immediately after creation, without a manual `status` call.
- AC7: When an item transitions to completed, failed, halted, awaiting_merge, awaiting_implementation, awaiting_judgment, or skip during `run` or `resume`, the system shall re-render the full table with updated statuses, counts, and header before advancing, pausing, or exiting.
- AC8: While a batch reaches completed, completed_with_errors, halted, or paused, the system shall print the final transition render as the closing table through the unified renderer shared with `printSummary`, leaving exactly one table format.
- AC9: If a transition table render throws, then the system shall continue queue advancement with the delegation outcome unchanged.
- AC10: Where `--json` mode is active during `run` or `resume`, the system shall suppress human transition table renders.

Architectural Approach:
Goal: Make `sdw-batch status` readable at a glance mid-run. Running `status` without an id shows the newest batch as an aligned queue table with a plain header sentence, and during `run` and `resume` the same table appears automatically when the batch starts and whenever an item changes state, so operators see progress and the next action without a separate manual `status` call or reformatting output in chat.

Test Plan:
Forced transition-render throw during a multi-item run: expect queue advancement and delegation outcome unchanged.
```

### Context Prompt: `00146-task-2-impl` — 00146-v01-us-220-feat-sdw-batch-status-auto-shows — Workflows & Integration

```markdown
You are implementing Task 2 for "00146-v01-us-220-feat-sdw-batch-status-auto-shows". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC6: When batch manifest creation completes during `run`, the system shall print the full queue table with every item pending to stdout immediately after creation, without a manual `status` call.
- AC7: When an item transitions to completed, failed, halted, awaiting_merge, awaiting_implementation, awaiting_judgment, or skip during `run` or `resume`, the system shall re-render the full table with updated statuses, counts, and header before advancing, pausing, or exiting.
- AC8: While a batch reaches completed, completed_with_errors, halted, or paused, the system shall print the final transition render as the closing table through the unified renderer shared with `printSummary`, leaving exactly one table format.
- AC9: If a transition table render throws, then the system shall continue queue advancement with the delegation outcome unchanged.
- AC10: Where `--json` mode is active during `run` or `resume`, the system shall suppress human transition table renders.

Architectural Approach:
Goal: Make `sdw-batch status` readable at a glance mid-run. Running `status` without an id shows the newest batch as an aligned queue table with a plain header sentence, and during `run` and `resume` the same table appears automatically when the batch starts and whenever an item changes state, so operators see progress and the next action without a separate manual `status` call or reformatting output in chat.

Test Plan:
Forced transition-render throw during a multi-item run: expect queue advancement and delegation outcome unchanged.
```

### Context Prompt: `00146-task-3-test` — 00146-v01-us-220-feat-sdw-batch-status-auto-shows — Test Authoring (Task 3)

```markdown
You are authoring tests for Task 3 of "00146-v01-us-220-feat-sdw-batch-status-auto-shows". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC11: When a transition renders during `run` or `resume`, the system shall render from the in-memory manifest without extra manifest reads or writes beyond existing queue saves.
- AC12: Where the human queue table is rendered, the system shall derive aligned `#`, Spec, Status, Mode, PR, and Duration columns from existing manifest item fields with no new persisted state.
- AC13: Where a slug exceeds the bounded Spec column width, the system shall truncate it with an ellipsis while `--json` retains exact data.
- AC14: Where PR text or `durationMs` is missing, the system shall render `-` in the PR or Duration column respectively.
- AC15: While rendering the header state sentence, the system shall derive paused, in-progress, halted-with-error, completed, and completed-with-errors wording from manifest status and the first non-completed item.

Architectural Approach:
Goal: Make `sdw-batch status` readable at a glance mid-run. Running `status` without an id shows the newest batch as an aligned queue table with a plain header sentence, and during `run` and `resume` the same table appears automatically when the batch starts and whenever an item changes state, so operators see progress and the next action without a separate manual `status` call or reformatting output in chat.

Test Plan:
Forced transition-render throw during a multi-item run: expect queue advancement and delegation outcome unchanged.
```

### Context Prompt: `00146-task-3-impl` — 00146-v01-us-220-feat-sdw-batch-status-auto-shows — Task 3

```markdown
You are implementing Task 3 for "00146-v01-us-220-feat-sdw-batch-status-auto-shows". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC11: When a transition renders during `run` or `resume`, the system shall render from the in-memory manifest without extra manifest reads or writes beyond existing queue saves.
- AC12: Where the human queue table is rendered, the system shall derive aligned `#`, Spec, Status, Mode, PR, and Duration columns from existing manifest item fields with no new persisted state.
- AC13: Where a slug exceeds the bounded Spec column width, the system shall truncate it with an ellipsis while `--json` retains exact data.
- AC14: Where PR text or `durationMs` is missing, the system shall render `-` in the PR or Duration column respectively.
- AC15: While rendering the header state sentence, the system shall derive paused, in-progress, halted-with-error, completed, and completed-with-errors wording from manifest status and the first non-completed item.

Architectural Approach:
Goal: Make `sdw-batch status` readable at a glance mid-run. Running `status` without an id shows the newest batch as an aligned queue table with a plain header sentence, and during `run` and `resume` the same table appears automatically when the batch starts and whenever an item changes state, so operators see progress and the next action without a separate manual `status` call or reformatting output in chat.

Test Plan:
Forced transition-render throw during a multi-item run: expect queue advancement and delegation outcome unchanged.
```

### Context Prompt: `00146-task-4-test` — 00146-v01-us-220-feat-sdw-batch-status-auto-shows — Test Authoring (Task 4)

```markdown
You are authoring tests for Task 4 of "00146-v01-us-220-feat-sdw-batch-status-auto-shows". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC16: The system shall cover default table formatting with `formatStatus` unit tests for none, paused, in_progress, halted-failed, awaiting_merge item, completed, and completed_with_errors manifests.
- AC17: The system shall document the queue table, the no-batch exit-0 behavior, and `--json` as the machine path in `skills/sdw-batch/SKILL.md` and `references/batch_protocol.md`.

Architectural Approach:
Goal: Make `sdw-batch status` readable at a glance mid-run. Running `status` without an id shows the newest batch as an aligned queue table with a plain header sentence, and during `run` and `resume` the same table appears automatically when the batch starts and whenever an item changes state, so operators see progress and the next action without a separate manual `status` call or reformatting output in chat.

Test Plan:
Forced transition-render throw during a multi-item run: expect queue advancement and delegation outcome unchanged.
```

### Context Prompt: `00146-task-4-impl` — 00146-v01-us-220-feat-sdw-batch-status-auto-shows — Task 4

```markdown
You are implementing Task 4 for "00146-v01-us-220-feat-sdw-batch-status-auto-shows". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC16: The system shall cover default table formatting with `formatStatus` unit tests for none, paused, in_progress, halted-failed, awaiting_merge item, completed, and completed_with_errors manifests.
- AC17: The system shall document the queue table, the no-batch exit-0 behavior, and `--json` as the machine path in `skills/sdw-batch/SKILL.md` and `references/batch_protocol.md`.

Architectural Approach:
Goal: Make `sdw-batch status` readable at a glance mid-run. Running `status` without an id shows the newest batch as an aligned queue table with a plain header sentence, and during `run` and `resume` the same table appears automatically when the batch starts and whenever an item changes state, so operators see progress and the next action without a separate manual `status` call or reformatting output in chat.

Test Plan:
Forced transition-render throw during a multi-item run: expect queue advancement and delegation outcome unchanged.
```

