# Step 3 Artifact: DAG Plan

- **Specification Slug:** 00163-us-241-feat-sdw-batch-queue-table-shows
- **Run ID:** run-1797386041101-00163-us-241-feat-sdw-batch-qu
- **Step:** 3 (DAG Generation)
- **Status:** completed
- **Generated At:** 2026-12-16T01:54:02.017Z

## Complexity Analysis

- **Level:** complex
- **Acceptance Criteria Count:** 7
- **Detected Touchpoints:** cli, state, vcs, pr, ui

## Task Decomposition

| Task ID | Title | Dependencies | Covered ACs | Target Files |
|---|---|---|---|---|
| task-1-test | 00163-us-241-feat-sdw-batch-queue-table-shows — Test Authoring (Core Logic & Foundation) | none | AC1, AC2 | `tests/sdw_batch.test.cjs`<br>`tests/sdw_site.test.cjs`<br>`tests/sdw_site_interactions.test.cjs` |
| task-1-impl | 00163-us-241-feat-sdw-batch-queue-table-shows — Core Logic & Foundation | task-1-test | AC1, AC2 | `skills/sdw-batch/scripts/batch_queue.cjs`<br>`skills/sdw-batch/SKILL.md`<br>`skills/sdw-batch/references/batch_protocol.md` |
| task-2-test | 00163-us-241-feat-sdw-batch-queue-table-shows — Test Authoring (Workflows & Integration) | task-1-impl | AC3, AC4 | `tests/sdw_batch.test.cjs`<br>`tests/sdw_site.test.cjs`<br>`tests/sdw_site_interactions.test.cjs` |
| task-2-impl | 00163-us-241-feat-sdw-batch-queue-table-shows — Workflows & Integration | task-2-test | AC3, AC4 | `.sdw/state/batch-1797324397187.json`<br>`.sdw/state/batch-1797292672465.json`<br>`skills/sdw-batch/scripts/sdw_batch.cjs` |
| task-3-test | 00163-us-241-feat-sdw-batch-queue-table-shows — Test Authoring (Task 3) | task-2-impl | AC5 | `tests/sdw_batch.test.cjs`<br>`tests/sdw_site.test.cjs`<br>`tests/sdw_site_interactions.test.cjs` |
| task-3-impl | 00163-us-241-feat-sdw-batch-queue-table-shows — Task 3 | task-3-test | AC5 | `scripts/build-site.cjs`<br>`skills/sdw-rules/scripts/sdw_rules.cjs`<br>`docs/index.html` |
| task-4-test | 00163-us-241-feat-sdw-batch-queue-table-shows — Test Authoring (Task 4) | task-3-impl | AC6 | `tests/sdw_batch.test.cjs`<br>`tests/sdw_site.test.cjs`<br>`tests/sdw_site_interactions.test.cjs` |
| task-4-impl | 00163-us-241-feat-sdw-batch-queue-table-shows — Task 4 | task-4-test | AC6 | `skills/sdw-spec/scripts/validate_spec.cjs`<br>`.sdw/specs/00163-us-241-feat-sdw-batch-queue-table-shows.md`<br>`skills/sdw-memory/scripts/sdw_memory.cjs` |
| task-5-test | 00163-us-241-feat-sdw-batch-queue-table-shows — Test Authoring (Task 5) | task-4-impl | AC7 | `tests/sdw_batch.test.cjs`<br>`tests/sdw_site.test.cjs`<br>`tests/sdw_site_interactions.test.cjs` |
| task-5-impl | 00163-us-241-feat-sdw-batch-queue-table-shows — Task 5 | task-5-test | AC7 | `.sdw/specs/constitution/area-general.md` |

## Task Context Prompts

### Context Prompt: `00163-task-1-test` — 00163-us-241-feat-sdw-batch-queue-table-shows — Test Authoring (Core Logic & Foundation)

```markdown
You are authoring tests for Task 1 of "00163-us-241-feat-sdw-batch-queue-table-shows". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: While a batch item is executing, the system shall show its start timestamp and its running elapsed wall-clock time, computed at render time from the injected now, in `sdw-batch status`.
- AC2: When an item completes or fails, the system shall show its start timestamp, end timestamp, and total elapsed wall-clock time, and for a pending item the system shall show `-` in the start, end, and elapsed columns.

Architectural Approach:
The `sdw-batch status` queue table reports timing for the whole queue and for every item: when it started, when it ended (or that it is still running), and how long it has been running, in human-readable durations.

Test Plan:
Item delegated, batch paused for hours, then `status`: the unresolved item shows `running` with multi-hour elapsed and the queue header elapsed matches; the pause does not reset either.
```

### Context Prompt: `00163-task-1-impl` — 00163-us-241-feat-sdw-batch-queue-table-shows — Core Logic & Foundation

```markdown
You are implementing Task 1 for "00163-us-241-feat-sdw-batch-queue-table-shows". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC1: While a batch item is executing, the system shall show its start timestamp and its running elapsed wall-clock time, computed at render time from the injected now, in `sdw-batch status`.
- AC2: When an item completes or fails, the system shall show its start timestamp, end timestamp, and total elapsed wall-clock time, and for a pending item the system shall show `-` in the start, end, and elapsed columns.

Architectural Approach:
The `sdw-batch status` queue table reports timing for the whole queue and for every item: when it started, when it ended (or that it is still running), and how long it has been running, in human-readable durations.

Test Plan:
Item delegated, batch paused for hours, then `status`: the unresolved item shows `running` with multi-hour elapsed and the queue header elapsed matches; the pause does not reset either.
```

### Context Prompt: `00163-task-2-test` — 00163-us-241-feat-sdw-batch-queue-table-shows — Test Authoring (Workflows & Integration)

```markdown
You are authoring tests for Task 2 of "00163-us-241-feat-sdw-batch-queue-table-shows". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC3: The queue header shall show the batch start time and, for a non-terminal queue, the total elapsed time, or for a terminal queue, the end time plus the total elapsed time.
- AC4: The system shall render durations human-readably as `Ns` under a minute, `NmNNs` under an hour, and `NhNNm` from an hour upward instead of raw seconds.

Architectural Approach:
The `sdw-batch status` queue table reports timing for the whole queue and for every item: when it started, when it ended (or that it is still running), and how long it has been running, in human-readable durations.

Test Plan:
Item delegated, batch paused for hours, then `status`: the unresolved item shows `running` with multi-hour elapsed and the queue header elapsed matches; the pause does not reset either.
```

### Context Prompt: `00163-task-2-impl` — 00163-us-241-feat-sdw-batch-queue-table-shows — Workflows & Integration

```markdown
You are implementing Task 2 for "00163-us-241-feat-sdw-batch-queue-table-shows". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC3: The queue header shall show the batch start time and, for a non-terminal queue, the total elapsed time, or for a terminal queue, the end time plus the total elapsed time.
- AC4: The system shall render durations human-readably as `Ns` under a minute, `NmNNs` under an hour, and `NhNNm` from an hour upward instead of raw seconds.

Architectural Approach:
The `sdw-batch status` queue table reports timing for the whole queue and for every item: when it started, when it ended (or that it is still running), and how long it has been running, in human-readable durations.

Test Plan:
Item delegated, batch paused for hours, then `status`: the unresolved item shows `running` with multi-hour elapsed and the queue header elapsed matches; the pause does not reset either.
```

### Context Prompt: `00163-task-3-test` — 00163-us-241-feat-sdw-batch-queue-table-shows — Test Authoring (Task 3)

```markdown
You are authoring tests for Task 3 of "00163-us-241-feat-sdw-batch-queue-table-shows". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC5: Where a manifest carries no timing fields, the system shall render elapsed from the recorded `durationMs` with `-` timestamps and shall not require a manifest migration.

Architectural Approach:
The `sdw-batch status` queue table reports timing for the whole queue and for every item: when it started, when it ended (or that it is still running), and how long it has been running, in human-readable durations.

Test Plan:
Item delegated, batch paused for hours, then `status`: the unresolved item shows `running` with multi-hour elapsed and the queue header elapsed matches; the pause does not reset either.
```

### Context Prompt: `00163-task-3-impl` — 00163-us-241-feat-sdw-batch-queue-table-shows — Task 3

```markdown
You are implementing Task 3 for "00163-us-241-feat-sdw-batch-queue-table-shows". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC5: Where a manifest carries no timing fields, the system shall render elapsed from the recorded `durationMs` with `-` timestamps and shall not require a manifest migration.

Architectural Approach:
The `sdw-batch status` queue table reports timing for the whole queue and for every item: when it started, when it ended (or that it is still running), and how long it has been running, in human-readable durations.

Test Plan:
Item delegated, batch paused for hours, then `status`: the unresolved item shows `running` with multi-hour elapsed and the queue header elapsed matches; the pause does not reset either.
```

### Context Prompt: `00163-task-4-test` — 00163-us-241-feat-sdw-batch-queue-table-shows — Test Authoring (Task 4)

```markdown
You are authoring tests for Task 4 of "00163-us-241-feat-sdw-batch-queue-table-shows". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC6: When an item is first delegated, the system shall stamp its start timestamp once and preserve it across pause and resume, and status rendering shall never write to the manifest.

Architectural Approach:
The `sdw-batch status` queue table reports timing for the whole queue and for every item: when it started, when it ended (or that it is still running), and how long it has been running, in human-readable durations.

Test Plan:
Item delegated, batch paused for hours, then `status`: the unresolved item shows `running` with multi-hour elapsed and the queue header elapsed matches; the pause does not reset either.
```

### Context Prompt: `00163-task-4-impl` — 00163-us-241-feat-sdw-batch-queue-table-shows — Task 4

```markdown
You are implementing Task 4 for "00163-us-241-feat-sdw-batch-queue-table-shows". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC6: When an item is first delegated, the system shall stamp its start timestamp once and preserve it across pause and resume, and status rendering shall never write to the manifest.

Architectural Approach:
The `sdw-batch status` queue table reports timing for the whole queue and for every item: when it started, when it ended (or that it is still running), and how long it has been running, in human-readable durations.

Test Plan:
Item delegated, batch paused for hours, then `status`: the unresolved item shows `running` with multi-hour elapsed and the queue header elapsed matches; the pause does not reset either.
```

### Context Prompt: `00163-task-5-test` — 00163-us-241-feat-sdw-batch-queue-table-shows — Test Authoring (Task 5)

```markdown
You are authoring tests for Task 5 of "00163-us-241-feat-sdw-batch-queue-table-shows". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC7: Where `--json` is passed to `sdw-batch status`, the system shall print the raw manifest unchanged, including the new timestamp fields.

Architectural Approach:
The `sdw-batch status` queue table reports timing for the whole queue and for every item: when it started, when it ended (or that it is still running), and how long it has been running, in human-readable durations.

Test Plan:
Item delegated, batch paused for hours, then `status`: the unresolved item shows `running` with multi-hour elapsed and the queue header elapsed matches; the pause does not reset either.
```

### Context Prompt: `00163-task-5-impl` — 00163-us-241-feat-sdw-batch-queue-table-shows — Task 5

```markdown
You are implementing Task 5 for "00163-us-241-feat-sdw-batch-queue-table-shows". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC7: Where `--json` is passed to `sdw-batch status`, the system shall print the raw manifest unchanged, including the new timestamp fields.

Architectural Approach:
The `sdw-batch status` queue table reports timing for the whole queue and for every item: when it started, when it ended (or that it is still running), and how long it has been running, in human-readable durations.

Test Plan:
Item delegated, batch paused for hours, then `status`: the unresolved item shows `running` with multi-hour elapsed and the queue header elapsed matches; the pause does not reset either.
```

