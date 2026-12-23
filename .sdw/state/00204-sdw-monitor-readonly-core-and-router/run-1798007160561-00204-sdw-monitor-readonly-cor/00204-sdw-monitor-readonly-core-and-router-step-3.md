# Step 3 Artifact: DAG Plan

- **Specification Slug:** 00204-sdw-monitor-readonly-core-and-router
- **Run ID:** run-1798007160561-00204-sdw-monitor-readonly-cor
- **Step:** 3 (DAG Generation)
- **Status:** completed
- **Exec Mode:** sequential
- **Fallback Reason:** no-worktrees
- **Generated At:** 2026-12-23T06:26:13.155Z

## Complexity Analysis

- **Level:** complex
- **Acceptance Criteria Count:** 8
- **Detected Touchpoints:** cli, state, vcs, pr, ui

## Task Decomposition

| Task ID | Title | Dependencies | Covered ACs | Target Files |
|---|---|---|---|---|
| task-1-test | 00204-sdw-monitor-readonly-core-and-router — Test Authoring (Core Logic & Foundation) | none | AC1, AC2, AC3 | `tests/sdw_monitor.test.cjs` |
| task-1-impl | 00204-sdw-monitor-readonly-core-and-router — Core Logic & Foundation | task-1-test | AC1, AC2, AC3 | `skills/sdw-router/scripts/sdw_router.cjs`<br>`skills/sdw-monitor/SKILL.md`<br>`skills/sdw-monitor/references/monitor_contract.md`<br>`skills/sdw-monitor/scripts/sdw_monitor.cjs` |
| task-2-test | 00204-sdw-monitor-readonly-core-and-router — Test Authoring (Workflows & Integration) | task-1-impl | AC4, AC5, AC6 | `tests/sdw_monitor.test.cjs` |
| task-2-impl | 00204-sdw-monitor-readonly-core-and-router — Workflows & Integration | task-2-test | AC4, AC5, AC6 | `skills/sdw-router/SKILL.md` |
| task-3-test | 00204-sdw-monitor-readonly-core-and-router — Test Authoring (Task 3) | task-2-impl | AC7, AC8 | `tests/sdw_monitor.test.cjs` |
| task-3-impl | 00204-sdw-monitor-readonly-core-and-router — Task 3 | task-3-test | AC7, AC8 | `skills/sdw-router/references/routing_table.md` |
| task-4-impl | 00204-sdw-monitor-readonly-core-and-router — Ordered Step 1 | task-3-impl | all | `skills/sdw-monitor/SKILL.md`<br>`package.json`<br>`skills/sdw-monitor/references/monitor_contract.md` |
| task-5-impl | 00204-sdw-monitor-readonly-core-and-router — Ordered Step 2 | task-4-impl | all | `skills/sdw-monitor/scripts/sdw_monitor.cjs` |
| task-6-impl | 00204-sdw-monitor-readonly-core-and-router — Ordered Step 3 | task-5-impl | all | `skills/sdw-monitor/scripts/sdw_monitor.cjs` |
| task-7-impl | 00204-sdw-monitor-readonly-core-and-router — Ordered Step 4 | task-6-impl | all | `skills/sdw-router/SKILL.md`<br>`skills/sdw-router/references/routing_table.md`<br>`skills/sdw-router/scripts/sdw_router.cjs`<br>`tests/sdw_monitor.test.cjs` |

## Exact Files Coverage

n/a: no Exact files declared

## Ordered-step Coverage

| Step | Covering Task | Reason |
|---|---|---|
| 1 | task-4-impl | - |
| 2 | task-5-impl | - |
| 3 | task-6-impl | - |
| 4 | task-7-impl | - |

## Task Context Prompts

### Context Prompt: `00204-task-1-test` — 00204-sdw-monitor-readonly-core-and-router — Test Authoring (Core Logic & Foundation)

```markdown
You are authoring tests for Task 1 of "00204-sdw-monitor-readonly-core-and-router". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: When `sdw-monitor --once` is run, the system shall inspect `{stateDir}` run and batch manifests, git state, `{sandboxDir}` entries, and heuristic host processes without writing or modifying any file on disk.
- AC2: When `sdw-monitor --watch` is run without `--interval`, the system shall poll every 10 seconds using an in-memory `mtimeMs`/`size` cache that skips re-parsing unchanged state files.
- AC3: When `sdw-monitor --ndjson` or `--until <event>` observes state transitions between polls, the system shall emit structured events for `run_started`, `step_changed`, `task_completed`, `run_paused`, `run_failed`, `run_finished`, `batch_advanced`, and `batch_finished`.

Architectural Approach:
**Goal:** Add a strictly read-only `sdw-monitor` skill that lets any agent (OpenCode, Cursor, Antigravity CLI, or a human terminal) observe active `sdw-run` and `sdw-batch` sessions from the same project directory without writing files, and register it in `sdw-router`.

Test Plan:
Empty `.sdw/state` directory: `--once` exits `0` with a clear "no active runs" message and empty arrays in `--json`.
```

### Context Prompt: `00204-task-1-impl` — 00204-sdw-monitor-readonly-core-and-router — Core Logic & Foundation

```markdown
You are implementing Task 1 for "00204-sdw-monitor-readonly-core-and-router". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC1: When `sdw-monitor --once` is run, the system shall inspect `{stateDir}` run and batch manifests, git state, `{sandboxDir}` entries, and heuristic host processes without writing or modifying any file on disk.
- AC2: When `sdw-monitor --watch` is run without `--interval`, the system shall poll every 10 seconds using an in-memory `mtimeMs`/`size` cache that skips re-parsing unchanged state files.
- AC3: When `sdw-monitor --ndjson` or `--until <event>` observes state transitions between polls, the system shall emit structured events for `run_started`, `step_changed`, `task_completed`, `run_paused`, `run_failed`, `run_finished`, `batch_advanced`, and `batch_finished`.

Architectural Approach:
**Goal:** Add a strictly read-only `sdw-monitor` skill that lets any agent (OpenCode, Cursor, Antigravity CLI, or a human terminal) observe active `sdw-run` and `sdw-batch` sessions from the same project directory without writing files, and register it in `sdw-router`.

Test Plan:
Empty `.sdw/state` directory: `--once` exits `0` with a clear "no active runs" message and empty arrays in `--json`.
```

### Context Prompt: `00204-task-2-test` — 00204-sdw-monitor-readonly-core-and-router — Test Authoring (Workflows & Integration)

```markdown
You are authoring tests for Task 2 of "00204-sdw-monitor-readonly-core-and-router". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC4: When `sdw-monitor --until <event>` observes the requested event, the system shall emit the event and exit `0`.
- AC5: If `--timeout-ms` expires before `sdw-monitor --until <event>` observes the requested event, then the system shall exit non-zero without hanging.
- AC6: Where `--json` is passed with `--once`, the system shall emit valid pure JSON containing detected runs, batches, git snapshot, sandboxes, and `heuristic: true` process hints.

Architectural Approach:
**Goal:** Add a strictly read-only `sdw-monitor` skill that lets any agent (OpenCode, Cursor, Antigravity CLI, or a human terminal) observe active `sdw-run` and `sdw-batch` sessions from the same project directory without writing files, and register it in `sdw-router`.

Test Plan:
Empty `.sdw/state` directory: `--once` exits `0` with a clear "no active runs" message and empty arrays in `--json`.
```

### Context Prompt: `00204-task-2-impl` — 00204-sdw-monitor-readonly-core-and-router — Workflows & Integration

```markdown
You are implementing Task 2 for "00204-sdw-monitor-readonly-core-and-router". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC4: When `sdw-monitor --until <event>` observes the requested event, the system shall emit the event and exit `0`.
- AC5: If `--timeout-ms` expires before `sdw-monitor --until <event>` observes the requested event, then the system shall exit non-zero without hanging.
- AC6: Where `--json` is passed with `--once`, the system shall emit valid pure JSON containing detected runs, batches, git snapshot, sandboxes, and `heuristic: true` process hints.

Architectural Approach:
**Goal:** Add a strictly read-only `sdw-monitor` skill that lets any agent (OpenCode, Cursor, Antigravity CLI, or a human terminal) observe active `sdw-run` and `sdw-batch` sessions from the same project directory without writing files, and register it in `sdw-router`.

Test Plan:
Empty `.sdw/state` directory: `--once` exits `0` with a clear "no active runs" message and empty arrays in `--json`.
```

### Context Prompt: `00204-task-3-test` — 00204-sdw-monitor-readonly-core-and-router — Test Authoring (Task 3)

```markdown
You are authoring tests for Task 3 of "00204-sdw-monitor-readonly-core-and-router". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC7: If `--interval` is non-positive or non-numeric, or if `--until` names an unknown event, then the system shall reject the invocation with exit code `1` and an actionable error message.
- AC8: When a user invokes `sdw-monitor` or asks to monitor running `sdw-run` or `sdw-batch` sessions, the system shall route the intent to `sdw-monitor` via `sdw-router`.

Architectural Approach:
**Goal:** Add a strictly read-only `sdw-monitor` skill that lets any agent (OpenCode, Cursor, Antigravity CLI, or a human terminal) observe active `sdw-run` and `sdw-batch` sessions from the same project directory without writing files, and register it in `sdw-router`.

Test Plan:
Empty `.sdw/state` directory: `--once` exits `0` with a clear "no active runs" message and empty arrays in `--json`.
```

### Context Prompt: `00204-task-3-impl` — 00204-sdw-monitor-readonly-core-and-router — Task 3

```markdown
You are implementing Task 3 for "00204-sdw-monitor-readonly-core-and-router". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC7: If `--interval` is non-positive or non-numeric, or if `--until` names an unknown event, then the system shall reject the invocation with exit code `1` and an actionable error message.
- AC8: When a user invokes `sdw-monitor` or asks to monitor running `sdw-run` or `sdw-batch` sessions, the system shall route the intent to `sdw-monitor` via `sdw-router`.

Architectural Approach:
**Goal:** Add a strictly read-only `sdw-monitor` skill that lets any agent (OpenCode, Cursor, Antigravity CLI, or a human terminal) observe active `sdw-run` and `sdw-batch` sessions from the same project directory without writing files, and register it in `sdw-router`.

Test Plan:
Empty `.sdw/state` directory: `--once` exits `0` with a clear "no active runs" message and empty arrays in `--json`.
```

### Context Prompt: `00204-task-4-impl` — 00204-sdw-monitor-readonly-core-and-router — Ordered Step 1

```markdown
You are implementing ordered step 1 for "00204-sdw-monitor-readonly-core-and-router". Satisfy the ordered-step deliverable without modifying test files:

Ordered-step deliverable (step 1): **Scaffold `skills/sdw-monitor/` (3-tier skill layout)** Create `skills/sdw-monitor/SKILL.md` (<= 120 lines, frontmatter with `name`, single-line `description`, and `invocation_names`, load banner, version directive reading `package.json`, and reference to `sdw-rules`) and `skills/sdw-monitor/references/monitor_contract.md` documenting CLI flags, snapshot schemas, the 8 lifecycle events, read-only guarantees, and heuristic process caveats. - Done when: `node skills/sdw-rules/scripts/sdw_rules.cjs doctor` exits `0`.

Architectural Approach:
**Goal:** Add a strictly read-only `sdw-monitor` skill that lets any agent (OpenCode, Cursor, Antigravity CLI, or a human terminal) observe active `sdw-run` and `sdw-batch` sessions from the same project directory without writing files, and register it in `sdw-router`.

Test Plan:
Empty `.sdw/state` directory: `--once` exits `0` with a clear "no active runs" message and empty arrays in `--json`.
```

### Context Prompt: `00204-task-5-impl` — 00204-sdw-monitor-readonly-core-and-router — Ordered Step 2

```markdown
You are implementing ordered step 2 for "00204-sdw-monitor-readonly-core-and-router". Satisfy the ordered-step deliverable without modifying test files:

Ordered-step deliverable (step 2): **Implement read-only collectors and stat cache in `skills/sdw-monitor/scripts/sdw_monitor.cjs`** Use Node.js >= 22.20 standard library only (`fs`, `path`, `child_process`). Collect: - `{stateDir}/*.state.json` (default `.sdw/state`) for `sdw-run` runs (active/paused/recent runs, branch, step `N/8`, DAG tasks, dispatched task age, `execMode`, `fallbackReason`, score, surviving `state.errors`). - `{stateDir}/batch-*.json` manifests for `sdw-batch` queues (items, statuses, per-item `error`). - Git state (current branch, dirty working-tree file paths, recent checkpoint tags/commits, `git worktree list`), degrading gracefully outside a git repo. - `{sandboxDir}/*` (default `.sdw/sandbox`) for sandbox status, branch, and age. - Best-effort host process detection (`node`, `opencode`, `agy`, `cursor`) marked `heuristic: true`, degrading gracefully when process listing is unavailable. Keep an in-memory `mtimeMs` + `size` cache during `--watch` and `--until` so unchanged state files are not re-parsed on every tick. - Done when: collectors return normalized snapshot data without writing or mutating any file under `--root`.

Architectural Approach:
**Goal:** Add a strictly read-only `sdw-monitor` skill that lets any agent (OpenCode, Cursor, Antigravity CLI, or a human terminal) observe active `sdw-run` and `sdw-batch` sessions from the same project directory without writing files, and register it in `sdw-router`.

Test Plan:
Empty `.sdw/state` directory: `--once` exits `0` with a clear "no active runs" message and empty arrays in `--json`.
```

### Context Prompt: `00204-task-6-impl` — 00204-sdw-monitor-readonly-core-and-router — Ordered Step 3

```markdown
You are implementing ordered step 3 for "00204-sdw-monitor-readonly-core-and-router". Satisfy the ordered-step deliverable without modifying test files:

Ordered-step deliverable (step 3): **Implement CLI modes, lifecycle event diffing, and output formats in `skills/sdw-monitor/scripts/sdw_monitor.cjs`** Support `--once` (default), `--watch [--interval <seconds>]` (default `10`; reject non-positive or non-numeric values with exit `1`), and `--until <event> [--interval <seconds>] [--timeout-ms <ms>]` (exit `0` on match, non-zero on timeout or invalid event name). Emit the 8 lifecycle events: `run_started`, `step_changed`, `task_completed`, `run_paused`, `run_failed`, `run_finished`, `batch_advanced`, and `batch_finished`. Render compact table output by default, pure JSON under `--json`, and newline-delimited event objects under `--ndjson`. - Done when: all flags, event diffs, exit codes, and output formats pass unit tests.

Architectural Approach:
**Goal:** Add a strictly read-only `sdw-monitor` skill that lets any agent (OpenCode, Cursor, Antigravity CLI, or a human terminal) observe active `sdw-run` and `sdw-batch` sessions from the same project directory without writing files, and register it in `sdw-router`.

Test Plan:
Empty `.sdw/state` directory: `--once` exits `0` with a clear "no active runs" message and empty arrays in `--json`.
```

### Context Prompt: `00204-task-7-impl` — 00204-sdw-monitor-readonly-core-and-router — Ordered Step 4

```markdown
You are implementing ordered step 4 for "00204-sdw-monitor-readonly-core-and-router". Satisfy the ordered-step deliverable without modifying test files:

Ordered-step deliverable (step 4): **Register `sdw-monitor` in `sdw-router` and add unit tests** Add `sdw-monitor` routing entries to `skills/sdw-router/SKILL.md`, `skills/sdw-router/references/routing_table.md`, and `skills/sdw-router/scripts/sdw_router.cjs` (keyword table and `knownExplicitSkills` at line 1666). Add unit tests in `tests/sdw_monitor.test.cjs` covering read-only guarantees, `mtimeMs`/`size` cache hit vs invalidation, `--once --json`, `--ndjson` for all 8 lifecycle events, `--until` match and timeout exit codes, heuristic process fallback, non-git/empty-state degradation, and invalid `--interval` / `--until` rejection. - Done when: `node --test tests/sdw_monitor.test.cjs` exits `0`, `sdw-rules doctor` exits `0`, and `node skills/sdw-router/scripts/sdw_router.cjs route "sdw-monitor" --json` resolves `sdw-monitor`.

Architectural Approach:
**Goal:** Add a strictly read-only `sdw-monitor` skill that lets any agent (OpenCode, Cursor, Antigravity CLI, or a human terminal) observe active `sdw-run` and `sdw-batch` sessions from the same project directory without writing files, and register it in `sdw-router`.

Test Plan:
Empty `.sdw/state` directory: `--once` exits `0` with a clear "no active runs" message and empty arrays in `--json`.
```

