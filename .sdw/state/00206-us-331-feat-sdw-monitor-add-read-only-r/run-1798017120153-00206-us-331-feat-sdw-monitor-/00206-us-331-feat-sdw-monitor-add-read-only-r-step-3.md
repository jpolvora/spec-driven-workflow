# Step 3 Artifact: DAG Plan

- **Specification Slug:** 00206-us-331-feat-sdw-monitor-add-read-only-r
- **Run ID:** run-1798017120153-00206-us-331-feat-sdw-monitor-
- **Step:** 3 (DAG Generation)
- **Status:** completed
- **Exec Mode:** sequential
- **Fallback Reason:** no-worktrees
- **Generated At:** 2026-12-23T09:12:16.598Z

## Complexity Analysis

- **Level:** complex
- **Acceptance Criteria Count:** 7
- **Detected Touchpoints:** cli, state, vcs, pr, ui

## Task Decomposition

| Task ID | Title | Dependencies | Covered ACs | Target Files |
|---|---|---|---|---|
| task-1-test | 00206-us-331-feat-sdw-monitor-add-read-only-r — Test Authoring (Core Logic & Foundation) | none | AC1, AC2, AC3 | `tests/sdw_retro_events.test.cjs` |
| task-1-impl | 00206-us-331-feat-sdw-monitor-add-read-only-r — Core Logic & Foundation | task-1-test | AC1, AC2, AC3 | `skills/sdw-retro/scripts/retro.cjs`<br>`.sdw/config.schema.json`<br>`.sdw/config.json`<br>`skills/sdw-retro/SKILL.md`<br>`skills/sdw-retro/references/retro_protocol.md` |
| task-2-test | 00206-us-331-feat-sdw-monitor-add-read-only-r — Test Authoring (Workflows & Integration) | task-1-impl | AC4, AC5 | `tests/sdw_retro_events.test.cjs` |
| task-2-impl | 00206-us-331-feat-sdw-monitor-add-read-only-r — Workflows & Integration | task-2-test | AC4, AC5 | `skills/sdw-config/references/config.schema.json`<br>`skills/sdw-config/references/config_spec.md`<br>`skills/sdw-config/scripts/sdw_config.cjs` |
| task-3-test | 00206-us-331-feat-sdw-monitor-add-read-only-r — Test Authoring (Task 3) | task-2-impl | AC6, AC7 | `tests/sdw_retro_events.test.cjs` |
| task-3-impl | 00206-us-331-feat-sdw-monitor-add-read-only-r — Task 3 | task-3-test | AC6, AC7 | `skills/sdw-memory/scripts/sdw_memory.cjs` |
| task-4-impl | 00206-us-331-feat-sdw-monitor-add-read-only-r — Ordered Step 2 | task-3-impl | all | `skills/sdw-retro/scripts/retro.cjs` |
| task-5-impl | 00206-us-331-feat-sdw-monitor-add-read-only-r — Ordered Step 3 | task-4-impl | all | `skills/sdw-memory/scripts/sdw_memory.cjs`<br>`skills/sdw-retro/SKILL.md`<br>`skills/sdw-retro/references/retro_protocol.md` |
| task-6-impl | 00206-us-331-feat-sdw-monitor-add-read-only-r — Ordered Step 4 | task-5-impl | all | `tests/sdw_retro_events.test.cjs` |

## Exact Files Coverage

n/a: no Exact files declared

## Ordered-step Coverage

| Step | Covering Task | Reason |
|---|---|---|
| 1 | task-1-impl | - |
| 2 | task-4-impl | - |
| 3 | task-5-impl | - |
| 4 | task-6-impl | - |

## Task Context Prompts

### Context Prompt: `00206-task-1-test` — 00206-us-331-feat-sdw-monitor-add-read-only-r — Test Authoring (Core Logic & Foundation)

```markdown
You are authoring tests for Task 1 of "00206-us-331-feat-sdw-monitor-add-read-only-r". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: When `sdw-retro run` receives `--events <path>` or `retro.events` entries, the system shall ingest only those explicitly declared `.ndjson` files and perform no auto-discovery of `{stateDir}/monitor-events/`.
- AC2: While no `--events` flag and no `retro.events` config entries are supplied, the system shall leave unconfigured host logs matching `HOST_LOG_PATTERNS` excluded and unread.
- AC3: When declared event logs contain captured error records, the system shall emit grouped signals by `skill`, `category`, `step`, `runId`, and `count` in `<runId>.retro.md` and `<runId>.retro.json` even when `state.errors` is empty.

Architectural Approach:
**Goal:** Extend `sdw-retro` to ingest captured `sdw-monitor` `.ndjson` error-event logs passed explicitly via `--events <path>` or configured via `retro.events`, surfacing grouped transient error and skill-anomaly signals in retrospective reports without weakening host-log exclusions or adding auto-discovery.

Test Plan:
Unconfigured `retro.cjs run` with a `.jsonl` host session log and an unreferenced `.sdw/state/monitor-events/foo.ndjson` present: reads neither file.
```

### Context Prompt: `00206-task-1-impl` — 00206-us-331-feat-sdw-monitor-add-read-only-r — Core Logic & Foundation

```markdown
You are implementing Task 1 for "00206-us-331-feat-sdw-monitor-add-read-only-r". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC1: When `sdw-retro run` receives `--events <path>` or `retro.events` entries, the system shall ingest only those explicitly declared `.ndjson` files and perform no auto-discovery of `{stateDir}/monitor-events/`.
- AC2: While no `--events` flag and no `retro.events` config entries are supplied, the system shall leave unconfigured host logs matching `HOST_LOG_PATTERNS` excluded and unread.
- AC3: When declared event logs contain captured error records, the system shall emit grouped signals by `skill`, `category`, `step`, `runId`, and `count` in `<runId>.retro.md` and `<runId>.retro.json` even when `state.errors` is empty.

Architectural Approach:
**Goal:** Extend `sdw-retro` to ingest captured `sdw-monitor` `.ndjson` error-event logs passed explicitly via `--events <path>` or configured via `retro.events`, surfacing grouped transient error and skill-anomaly signals in retrospective reports without weakening host-log exclusions or adding auto-discovery.

Test Plan:
Unconfigured `retro.cjs run` with a `.jsonl` host session log and an unreferenced `.sdw/state/monitor-events/foo.ndjson` present: reads neither file.
```

### Context Prompt: `00206-task-2-test` — 00206-us-331-feat-sdw-monitor-add-read-only-r — Test Authoring (Workflows & Integration)

```markdown
You are authoring tests for Task 2 of "00206-us-331-feat-sdw-monitor-add-read-only-r". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC4: The system shall cite only capture file paths and line numbers for ingested events and redact any emitted summary text via `redactHistorySecrets` (or omit raw payload bodies) so secrets never leak into retro reports.
- AC5: If `--events` is passed with an empty value, then the system shall reject the invocation with exit code `1`.

Architectural Approach:
**Goal:** Extend `sdw-retro` to ingest captured `sdw-monitor` `.ndjson` error-event logs passed explicitly via `--events <path>` or configured via `retro.events`, surfacing grouped transient error and skill-anomaly signals in retrospective reports without weakening host-log exclusions or adding auto-discovery.

Test Plan:
Unconfigured `retro.cjs run` with a `.jsonl` host session log and an unreferenced `.sdw/state/monitor-events/foo.ndjson` present: reads neither file.
```

### Context Prompt: `00206-task-2-impl` — 00206-us-331-feat-sdw-monitor-add-read-only-r — Workflows & Integration

```markdown
You are implementing Task 2 for "00206-us-331-feat-sdw-monitor-add-read-only-r". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC4: The system shall cite only capture file paths and line numbers for ingested events and redact any emitted summary text via `redactHistorySecrets` (or omit raw payload bodies) so secrets never leak into retro reports.
- AC5: If `--events` is passed with an empty value, then the system shall reject the invocation with exit code `1`.

Architectural Approach:
**Goal:** Extend `sdw-retro` to ingest captured `sdw-monitor` `.ndjson` error-event logs passed explicitly via `--events <path>` or configured via `retro.events`, surfacing grouped transient error and skill-anomaly signals in retrospective reports without weakening host-log exclusions or adding auto-discovery.

Test Plan:
Unconfigured `retro.cjs run` with a `.jsonl` host session log and an unreferenced `.sdw/state/monitor-events/foo.ndjson` present: reads neither file.
```

### Context Prompt: `00206-task-3-test` — 00206-us-331-feat-sdw-monitor-add-read-only-r — Test Authoring (Task 3)

```markdown
You are authoring tests for Task 3 of "00206-us-331-feat-sdw-monitor-add-read-only-r". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC6: If a declared `--events` file is unreadable or contains malformed `.ndjson` lines, then the system shall report a structured warning signal without failing the retrospective command.
- AC7: The system shall define `retro.events` (default `[]`) consistently in `.sdw/config.schema.json`, `skills/sdw-config/references/config.schema.json`, `skills/sdw-config/references/config_spec.md`, `skills/sdw-config/scripts/sdw_config.cjs`, and `.sdw/config.json`.

Architectural Approach:
**Goal:** Extend `sdw-retro` to ingest captured `sdw-monitor` `.ndjson` error-event logs passed explicitly via `--events <path>` or configured via `retro.events`, surfacing grouped transient error and skill-anomaly signals in retrospective reports without weakening host-log exclusions or adding auto-discovery.

Test Plan:
Unconfigured `retro.cjs run` with a `.jsonl` host session log and an unreferenced `.sdw/state/monitor-events/foo.ndjson` present: reads neither file.
```

### Context Prompt: `00206-task-3-impl` — 00206-us-331-feat-sdw-monitor-add-read-only-r — Task 3

```markdown
You are implementing Task 3 for "00206-us-331-feat-sdw-monitor-add-read-only-r". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC6: If a declared `--events` file is unreadable or contains malformed `.ndjson` lines, then the system shall report a structured warning signal without failing the retrospective command.
- AC7: The system shall define `retro.events` (default `[]`) consistently in `.sdw/config.schema.json`, `skills/sdw-config/references/config.schema.json`, `skills/sdw-config/references/config_spec.md`, `skills/sdw-config/scripts/sdw_config.cjs`, and `.sdw/config.json`.

Architectural Approach:
**Goal:** Extend `sdw-retro` to ingest captured `sdw-monitor` `.ndjson` error-event logs passed explicitly via `--events <path>` or configured via `retro.events`, surfacing grouped transient error and skill-anomaly signals in retrospective reports without weakening host-log exclusions or adding auto-discovery.

Test Plan:
Unconfigured `retro.cjs run` with a `.jsonl` host session log and an unreferenced `.sdw/state/monitor-events/foo.ndjson` present: reads neither file.
```

### Context Prompt: `00206-task-4-impl` — 00206-us-331-feat-sdw-monitor-add-read-only-r — Ordered Step 2

```markdown
You are implementing ordered step 2 for "00206-us-331-feat-sdw-monitor-add-read-only-r". Satisfy the ordered-step deliverable without modifying test files:

Ordered-step deliverable (step 2): **Add explicit `--events` and `readConfiguredEvents` in `skills/sdw-retro/scripts/retro.cjs`** Update `USAGE` (line 27) and `parseArgs` (line 1146) to accept repeatable `--events <path>` / `--events=<path>` (rejecting empty values with exit `1`). Add `readConfiguredEvents(root)` mirroring `readConfiguredTranscripts(root)` (line 375). Keep `HOST_LOG_PATTERNS` (lines 59-63) unchanged and perform zero directory discovery under `{stateDir}/monitor-events/`. Resolve `{projectRoot}` and keep relative paths inside the project root. Read each declared `.ndjson` file line by line, skipping malformed lines with a structured warning signal rather than aborting `retro.cjs run`. - Done when: `retro.cjs run` ingests only explicitly named `--events` / `retro.events` paths and continues to exclude unconfigured host logs.

Architectural Approach:
**Goal:** Extend `sdw-retro` to ingest captured `sdw-monitor` `.ndjson` error-event logs passed explicitly via `--events <path>` or configured via `retro.events`, surfacing grouped transient error and skill-anomaly signals in retrospective reports without weakening host-log exclusions or adding auto-discovery.

Test Plan:
Unconfigured `retro.cjs run` with a `.jsonl` host session log and an unreferenced `.sdw/state/monitor-events/foo.ndjson` present: reads neither file.
```

### Context Prompt: `00206-task-5-impl` — 00206-us-331-feat-sdw-monitor-add-read-only-r — Ordered Step 3

```markdown
You are implementing ordered step 3 for "00206-us-331-feat-sdw-monitor-add-read-only-r". Satisfy the ordered-step deliverable without modifying test files:

Ordered-step deliverable (step 3): **Emit grouped captured-error signals and update `sdw-retro` documentation** Extend `collectSignals` (line 657) and report serialization to group ingested `.ndjson` events by `skill`, `category`, `step`, `runId`, and `count`, citing capture path and 1-based line numbers only (never dumping raw secret values or unredacted message bodies; apply fail-open `redactHistorySecrets` from `skills/sdw-memory/scripts/sdw_memory.cjs` if any summary text is emitted). Keep `sdw-retro` strictly advisory (`validate_candidates.cjs` still rejects direct `skills/` edits and nothing auto-files GitHub issues). Update `skills/sdw-retro/SKILL.md` and `skills/sdw-retro/references/retro_protocol.md` to document `--events <path>` and `retro.events`. - Done when: `retro.cjs run --run-id <id> --events <capture.ndjson>` surfaces grouped error/anomaly signals in `<runId>.retro.md` and `<runId>.retro.json` even when `state.errors` is empty.

Architectural Approach:
**Goal:** Extend `sdw-retro` to ingest captured `sdw-monitor` `.ndjson` error-event logs passed explicitly via `--events <path>` or configured via `retro.events`, surfacing grouped transient error and skill-anomaly signals in retrospective reports without weakening host-log exclusions or adding auto-discovery.

Test Plan:
Unconfigured `retro.cjs run` with a `.jsonl` host session log and an unreferenced `.sdw/state/monitor-events/foo.ndjson` present: reads neither file.
```

### Context Prompt: `00206-task-6-impl` — 00206-us-331-feat-sdw-monitor-add-read-only-r — Ordered Step 4

```markdown
You are implementing ordered step 4 for "00206-us-331-feat-sdw-monitor-add-read-only-r". Satisfy the ordered-step deliverable without modifying test files:

Ordered-step deliverable (step 4): **Add unit tests in `tests/sdw_retro_events.test.cjs`** Cover repeatable `--events`, `retro.events` config loading with `{projectRoot}`, grouped signal output in `.retro.md`/`.retro.json` for runs with empty `state.errors`, malformed `.ndjson` line tolerance, missing/unreadable `--events` path reporting without failing retro, zero auto-discovery of `{stateDir}/monitor-events/*.ndjson`, unchanged exclusion of unconfigured `.jsonl` host logs, secret-safe path/line citations, empty `--events` CLI rejection, and `retro.events` schema consistency across both schema copies and `sdw_config.cjs`. - Done when: `node --test tests/sdw_retro_events.test.cjs`, `node --test tests/sdw_retro.test.cjs`, `node --test tests/sdw_config_defaults.test.cjs`, and `node skills/sdw-rules/scripts/sdw_rules.cjs doctor` all exit `0`.

Architectural Approach:
**Goal:** Extend `sdw-retro` to ingest captured `sdw-monitor` `.ndjson` error-event logs passed explicitly via `--events <path>` or configured via `retro.events`, surfacing grouped transient error and skill-anomaly signals in retrospective reports without weakening host-log exclusions or adding auto-discovery.

Test Plan:
Unconfigured `retro.cjs run` with a `.jsonl` host session log and an unreferenced `.sdw/state/monitor-events/foo.ndjson` present: reads neither file.
```

