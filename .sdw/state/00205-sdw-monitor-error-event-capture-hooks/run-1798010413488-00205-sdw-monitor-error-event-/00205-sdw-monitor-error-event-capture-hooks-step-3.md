# Step 3 Artifact: DAG Plan

- **Specification Slug:** 00205-sdw-monitor-error-event-capture-hooks
- **Run ID:** run-1798010413488-00205-sdw-monitor-error-event-
- **Step:** 3 (DAG Generation)
- **Status:** completed
- **Exec Mode:** sequential
- **Fallback Reason:** no-worktrees
- **Generated At:** 2026-12-23T07:20:30.591Z

## Complexity Analysis

- **Level:** complex
- **Acceptance Criteria Count:** 8
- **Detected Touchpoints:** cli, state, vcs, pr, ui

## Task Decomposition

| Task ID | Title | Dependencies | Covered ACs | Target Files |
|---|---|---|---|---|
| task-1-test | 00205-sdw-monitor-error-event-capture-hooks — Test Authoring (Core Logic & Foundation) | none | AC1, AC2, AC3 | `tests/sdw_monitor_capture.test.cjs` |
| task-1-impl | 00205-sdw-monitor-error-event-capture-hooks — Core Logic & Foundation | task-1-test | AC1, AC2, AC3 | `skills/sdw-run/scripts/state_manager.cjs`<br>`skills/sdw-monitor/scripts/error_event_emitter.cjs`<br>`skills/sdw-memory/scripts/sdw_memory.cjs`<br>`skills/sdw-monitor/scripts/sdw_monitor.cjs`<br>`skills/sdw-monitor/references/monitor_contract.md` |
| task-2-test | 00205-sdw-monitor-error-event-capture-hooks — Test Authoring (Workflows & Integration) | task-1-impl | AC4, AC5, AC6 | `tests/sdw_monitor_capture.test.cjs` |
| task-2-impl | 00205-sdw-monitor-error-event-capture-hooks — Workflows & Integration | task-2-test | AC4, AC5, AC6 | `skills/sdw-batch/scripts/batch_queue.cjs`<br>`skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs`<br>`skills/sdw-code-review/scripts/sdw_code_review.cjs`<br>`skills/sdw-fixer/scripts/sdw_fixer.cjs`<br>`skills/sdw-spec/scripts/sdw_spec.cjs` |
| task-3-test | 00205-sdw-monitor-error-event-capture-hooks — Test Authoring (Task 3) | task-2-impl | AC7, AC8 | `tests/sdw_monitor_capture.test.cjs` |
| task-3-impl | 00205-sdw-monitor-error-event-capture-hooks — Task 3 | task-3-test | AC7, AC8 | `skills/sdw-security-checks/scripts/sdw_security_checks.cjs` |
| task-4-impl | 00205-sdw-monitor-error-event-capture-hooks — Ordered Step 1 | task-3-impl | all | `skills/sdw-monitor/scripts/error_event_emitter.cjs`<br>`skills/sdw-memory/scripts/sdw_memory.cjs` |
| task-5-impl | 00205-sdw-monitor-error-event-capture-hooks — Ordered Step 2 | task-4-impl | all | `skills/sdw-monitor/scripts/sdw_monitor.cjs`<br>`skills/sdw-monitor/references/monitor_contract.md` |
| task-6-impl | 00205-sdw-monitor-error-event-capture-hooks — Ordered Step 3 | task-5-impl | all | `skills/sdw-run/scripts/state_manager.cjs`<br>`skills/sdw-batch/scripts/batch_queue.cjs`<br>`skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs`<br>`skills/sdw-code-review/scripts/sdw_code_review.cjs`<br>`skills/sdw-fixer/scripts/sdw_fixer.cjs`<br>`skills/sdw-spec/scripts/sdw_spec.cjs`<br>`skills/sdw-security-checks/scripts/sdw_security_checks.cjs` |
| task-7-impl | 00205-sdw-monitor-error-event-capture-hooks — Ordered Step 4 | task-6-impl | all | `tests/sdw_monitor_capture.test.cjs` |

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

### Context Prompt: `00205-task-1-test` — 00205-sdw-monitor-error-event-capture-hooks — Test Authoring (Core Logic & Foundation)

```markdown
You are authoring tests for Task 1 of "00205-sdw-monitor-error-event-capture-hooks". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: While neither `SDW_MONITOR_EVENTS_FILE` nor a live-PID `{stateDir}/monitor-capture.active.json` sentinel is present, the system shall treat error-event emission as a fail-open no-op that writes zero files and preserves existing skill behavior and exit codes.
- AC2: Where both `SDW_MONITOR_EVENTS_FILE` and `{stateDir}/monitor-capture.active.json` exist, the system shall route emitted events to `SDW_MONITOR_EVENTS_FILE`.
- AC3: If `{stateDir}/monitor-capture.active.json` names a dead PID or contains invalid JSON, then the system shall ignore the sentinel and emit zero writes.

Architectural Approach:
**Goal:** Add an explicit opt-in `--capture-errors` subscription mode to `sdw-monitor` and a zero-dependency fail-open `error_event_emitter.cjs` wired into SDW skill scripts so transient tool errors, superseded `state.errors` entries, warnings, and skill anomalies are preserved in redacted append-only `.ndjson` logs without affecting inactive runs.

Test Plan:
`--once --capture-errors`: exits `1` before creating any sentinel or output file.
```

### Context Prompt: `00205-task-1-impl` — 00205-sdw-monitor-error-event-capture-hooks — Core Logic & Foundation

```markdown
You are implementing Task 1 for "00205-sdw-monitor-error-event-capture-hooks". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC1: While neither `SDW_MONITOR_EVENTS_FILE` nor a live-PID `{stateDir}/monitor-capture.active.json` sentinel is present, the system shall treat error-event emission as a fail-open no-op that writes zero files and preserves existing skill behavior and exit codes.
- AC2: Where both `SDW_MONITOR_EVENTS_FILE` and `{stateDir}/monitor-capture.active.json` exist, the system shall route emitted events to `SDW_MONITOR_EVENTS_FILE`.
- AC3: If `{stateDir}/monitor-capture.active.json` names a dead PID or contains invalid JSON, then the system shall ignore the sentinel and emit zero writes.

Architectural Approach:
**Goal:** Add an explicit opt-in `--capture-errors` subscription mode to `sdw-monitor` and a zero-dependency fail-open `error_event_emitter.cjs` wired into SDW skill scripts so transient tool errors, superseded `state.errors` entries, warnings, and skill anomalies are preserved in redacted append-only `.ndjson` logs without affecting inactive runs.

Test Plan:
`--once --capture-errors`: exits `1` before creating any sentinel or output file.
```

### Context Prompt: `00205-task-2-test` — 00205-sdw-monitor-error-event-capture-hooks — Test Authoring (Workflows & Integration)

```markdown
You are authoring tests for Task 2 of "00205-sdw-monitor-error-event-capture-hooks". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC4: If `sdw-monitor` is invoked with `--once --capture-errors`, then the system shall reject the invocation with exit code `1` and an actionable message.
- AC5: Where `--capture-errors` is active with `--watch` or `--until`, the system shall append deduplicated, secret-redacted `.ndjson` records covering skill events, state/batch error diffs, and `state_unreadable` events without mutating run or batch state.
- AC6: When `state_manager.cjs` reconciles or completes a step that supersedes prior entries in `state.errors`, the system shall emit the superseded `step_failure` or `warning` events before pruning them.

Architectural Approach:
**Goal:** Add an explicit opt-in `--capture-errors` subscription mode to `sdw-monitor` and a zero-dependency fail-open `error_event_emitter.cjs` wired into SDW skill scripts so transient tool errors, superseded `state.errors` entries, warnings, and skill anomalies are preserved in redacted append-only `.ndjson` logs without affecting inactive runs.

Test Plan:
`--once --capture-errors`: exits `1` before creating any sentinel or output file.
```

### Context Prompt: `00205-task-2-impl` — 00205-sdw-monitor-error-event-capture-hooks — Workflows & Integration

```markdown
You are implementing Task 2 for "00205-sdw-monitor-error-event-capture-hooks". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC4: If `sdw-monitor` is invoked with `--once --capture-errors`, then the system shall reject the invocation with exit code `1` and an actionable message.
- AC5: Where `--capture-errors` is active with `--watch` or `--until`, the system shall append deduplicated, secret-redacted `.ndjson` records covering skill events, state/batch error diffs, and `state_unreadable` events without mutating run or batch state.
- AC6: When `state_manager.cjs` reconciles or completes a step that supersedes prior entries in `state.errors`, the system shall emit the superseded `step_failure` or `warning` events before pruning them.

Architectural Approach:
**Goal:** Add an explicit opt-in `--capture-errors` subscription mode to `sdw-monitor` and a zero-dependency fail-open `error_event_emitter.cjs` wired into SDW skill scripts so transient tool errors, superseded `state.errors` entries, warnings, and skill anomalies are preserved in redacted append-only `.ndjson` logs without affecting inactive runs.

Test Plan:
`--once --capture-errors`: exits `1` before creating any sentinel or output file.
```

### Context Prompt: `00205-task-3-test` — 00205-sdw-monitor-error-event-capture-hooks — Test Authoring (Task 3)

```markdown
You are authoring tests for Task 3 of "00205-sdw-monitor-error-event-capture-hooks". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC7: If an emitted event payload contains secrets, tokens, API keys, passwords, or private keys, then the system shall redact those values via `redactHistorySecrets` (or its minimal fallback when `sdw-memory` is unavailable) before writing to disk.
- AC8: If `--capture-out` points to an unwritable path, then the system shall exit `1` from `sdw-monitor --capture-errors` at startup while keeping skill emitters fail-open.

Architectural Approach:
**Goal:** Add an explicit opt-in `--capture-errors` subscription mode to `sdw-monitor` and a zero-dependency fail-open `error_event_emitter.cjs` wired into SDW skill scripts so transient tool errors, superseded `state.errors` entries, warnings, and skill anomalies are preserved in redacted append-only `.ndjson` logs without affecting inactive runs.

Test Plan:
`--once --capture-errors`: exits `1` before creating any sentinel or output file.
```

### Context Prompt: `00205-task-3-impl` — 00205-sdw-monitor-error-event-capture-hooks — Task 3

```markdown
You are implementing Task 3 for "00205-sdw-monitor-error-event-capture-hooks". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC7: If an emitted event payload contains secrets, tokens, API keys, passwords, or private keys, then the system shall redact those values via `redactHistorySecrets` (or its minimal fallback when `sdw-memory` is unavailable) before writing to disk.
- AC8: If `--capture-out` points to an unwritable path, then the system shall exit `1` from `sdw-monitor --capture-errors` at startup while keeping skill emitters fail-open.

Architectural Approach:
**Goal:** Add an explicit opt-in `--capture-errors` subscription mode to `sdw-monitor` and a zero-dependency fail-open `error_event_emitter.cjs` wired into SDW skill scripts so transient tool errors, superseded `state.errors` entries, warnings, and skill anomalies are preserved in redacted append-only `.ndjson` logs without affecting inactive runs.

Test Plan:
`--once --capture-errors`: exits `1` before creating any sentinel or output file.
```

### Context Prompt: `00205-task-4-impl` — 00205-sdw-monitor-error-event-capture-hooks — Ordered Step 1

```markdown
You are implementing ordered step 1 for "00205-sdw-monitor-error-event-capture-hooks". Satisfy the ordered-step deliverable without modifying test files:

Ordered-step deliverable (step 1): **Create `skills/sdw-monitor/scripts/error_event_emitter.cjs`** Implement a zero-dependency, fail-open emitter resolving the target `.ndjson` path with precedence `SDW_MONITOR_EVENTS_FILE` > `{stateDir}/monitor-capture.active.json` (sentinel shape `{ pid, eventsFile, startedAt }`, ignored when `process.kill(pid, 0)` reports a dead PID or JSON is invalid). When inactive, return immediately with zero disk writes. Emit structured records (`eventId`, `timestamp`, `skill`, `eventType`, `runId`/`batchId`, `specSlug`, `branch`, `step`, `taskId`, `severity`, `category`, `message`, `commandOrTool`, `exitCode`, `files`, `context`) across categories `tool_call_error`, `step_failure`, `warning`, `unexpected_mistake`, `skill_anomaly`, `workflow_gap`, `retry`, `issue_draft_opportunity`, and `improvement_opportunity`. Scrub payloads through `redactHistorySecrets` from `skills/sdw-memory/scripts/sdw_memory.cjs` (fail-open `require`, falling back to a minimal regex scrubber for bearer tokens, API keys, env secrets, passwords, and private keys). - Done when: inactive calls perform zero writes and active calls append valid secret-redacted `.ndjson` records without throwing on disk errors.

Architectural Approach:
**Goal:** Add an explicit opt-in `--capture-errors` subscription mode to `sdw-monitor` and a zero-dependency fail-open `error_event_emitter.cjs` wired into SDW skill scripts so transient tool errors, superseded `state.errors` entries, warnings, and skill anomalies are preserved in redacted append-only `.ndjson` logs without affecting inactive runs.

Test Plan:
`--once --capture-errors`: exits `1` before creating any sentinel or output file.
```

### Context Prompt: `00205-task-5-impl` — 00205-sdw-monitor-error-event-capture-hooks — Ordered Step 2

```markdown
You are implementing ordered step 2 for "00205-sdw-monitor-error-event-capture-hooks". Satisfy the ordered-step deliverable without modifying test files:

Ordered-step deliverable (step 2): **Extend `skills/sdw-monitor/scripts/sdw_monitor.cjs` and `skills/sdw-monitor/references/monitor_contract.md` with `--capture-errors`** Add `--capture-errors [--capture-out <path>]` (default `{stateDir}/monitor-events/{runId|session}-{timestamp}.ndjson`). Reject `--once --capture-errors` with exit `1`. Refuse unwritable `--capture-out` paths at startup with exit `1`. Write `{ pid, eventsFile, startedAt }` to `{stateDir}/monitor-capture.active.json` while `--watch` or `--until` is active and remove only this process's own sentinel on clean exit. Tail skill-emitted `.ndjson` events and diff `state.errors`, `batch-*.json` item errors, and corrupt state (`state_unreadable`), deduplicating exact replays by `eventId`/fingerprint while keeping distinct attempts and post-success failures, and attaching context metadata (`count`, `firstSeen`, `lastSeen`, `evidenceRef`). Update `monitor_contract.md` with capture flags, sentinel precedence, PID liveness, schema, and redaction contract. - Done when: `--capture-errors` captures state/batch/skill errors cleanly, leaves zero artifacts when omitted, and rejects `--once --capture-errors` and unwritable `--capture-out`.

Architectural Approach:
**Goal:** Add an explicit opt-in `--capture-errors` subscription mode to `sdw-monitor` and a zero-dependency fail-open `error_event_emitter.cjs` wired into SDW skill scripts so transient tool errors, superseded `state.errors` entries, warnings, and skill anomalies are preserved in redacted append-only `.ndjson` logs without affecting inactive runs.

Test Plan:
`--once --capture-errors`: exits `1` before creating any sentinel or output file.
```

### Context Prompt: `00205-task-6-impl` — 00205-sdw-monitor-error-event-capture-hooks — Ordered Step 3

```markdown
You are implementing ordered step 3 for "00205-sdw-monitor-error-event-capture-hooks". Satisfy the ordered-step deliverable without modifying test files:

Ordered-step deliverable (step 3): **Wire fail-open emission hooks into the seven skill scripts** Require `../../sdw-monitor/scripts/error_event_emitter.cjs` inside a fail-open `try/catch` (no-op if absent) in: - `skills/sdw-run/scripts/state_manager.cjs`: `recordError`, `recordWarning`, `updateStepState` error path, and BEFORE pruning superseded entries in `reconcileCompletedState` and `updateStepState`. - `skills/sdw-batch/scripts/batch_queue.cjs`: item failure, fallback, and manifest errors. - `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs`: Step 8 failure write path and gate/PR/review/merge errors. - `skills/sdw-code-review/scripts/sdw_code_review.cjs`, `skills/sdw-fixer/scripts/sdw_fixer.cjs`, `skills/sdw-spec/scripts/sdw_spec.cjs`, and `skills/sdw-security-checks/scripts/sdw_security_checks.cjs`: error/failure exits and scan/validation/provider errors. - Done when: emitting with capture inactive causes zero behavior or exit-code changes; emitting with capture active preserves superseded `state.errors` entries before pruning.

Architectural Approach:
**Goal:** Add an explicit opt-in `--capture-errors` subscription mode to `sdw-monitor` and a zero-dependency fail-open `error_event_emitter.cjs` wired into SDW skill scripts so transient tool errors, superseded `state.errors` entries, warnings, and skill anomalies are preserved in redacted append-only `.ndjson` logs without affecting inactive runs.

Test Plan:
`--once --capture-errors`: exits `1` before creating any sentinel or output file.
```

### Context Prompt: `00205-task-7-impl` — 00205-sdw-monitor-error-event-capture-hooks — Ordered Step 4

```markdown
You are implementing ordered step 4 for "00205-sdw-monitor-error-event-capture-hooks". Satisfy the ordered-step deliverable without modifying test files:

Ordered-step deliverable (step 4): **Add unit tests in `tests/sdw_monitor_capture.test.cjs`** Test inactive zero-write no-op, `SDW_MONITOR_EVENTS_FILE` precedence over sentinel, dead-PID sentinel ignored, `--once --capture-errors` exit `1`, unwritable `--capture-out` exit `1`, fail-open emitter on disk error, pre-prune capture of superseded `state.errors`, exact-replay deduplication vs distinct retry attempts, `state_unreadable` capture, and secret redaction via `redactHistorySecrets` and its fallback. - Done when: `node --test tests/sdw_monitor_capture.test.cjs` and `node skills/sdw-rules/scripts/sdw_rules.cjs doctor` exit `0`.

Architectural Approach:
**Goal:** Add an explicit opt-in `--capture-errors` subscription mode to `sdw-monitor` and a zero-dependency fail-open `error_event_emitter.cjs` wired into SDW skill scripts so transient tool errors, superseded `state.errors` entries, warnings, and skill anomalies are preserved in redacted append-only `.ndjson` logs without affecting inactive runs.

Test Plan:
`--once --capture-errors`: exits `1` before creating any sentinel or output file.
```

