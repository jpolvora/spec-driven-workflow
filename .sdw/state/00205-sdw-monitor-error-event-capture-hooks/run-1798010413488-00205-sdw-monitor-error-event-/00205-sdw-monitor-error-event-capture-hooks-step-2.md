# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00205-sdw-monitor-error-event-capture-hooks
- **Run ID:** run-1798010413488-00205-sdw-monitor-error-event-
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-23T07:20:30.313Z

## Decision Gaps & Resolutions

Clean check: all decision dimensions covered. No gaps required resolution.

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 4
- **Gaps Resolved:** 0

## Technical Blueprint

- **Architectural Approach:** **Goal:** Add an explicit opt-in `--capture-errors` subscription mode to `sdw-monitor` and a zero-dependency fail-open `error_event_emitter.cjs` wired into SDW skill scripts so transient tool errors, superseded `state.errors` entries, warnings, and skill anomalies are preserved in redacted append-only `.ndjson` logs without affecting inactive runs.
- **Test Plan:** `--once --capture-errors`: exits `1` before creating any sentinel or output file.
- **Target Files:**
  - `skills/sdw-run/scripts/state_manager.cjs`
  - `skills/sdw-monitor/scripts/error_event_emitter.cjs`
  - `skills/sdw-memory/scripts/sdw_memory.cjs`
  - `skills/sdw-monitor/scripts/sdw_monitor.cjs`
  - `skills/sdw-monitor/references/monitor_contract.md`
  - `tests/sdw_monitor_capture.test.cjs`
  - `skills/sdw-batch/scripts/batch_queue.cjs`
  - `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs`
  - `skills/sdw-code-review/scripts/sdw_code_review.cjs`
  - `skills/sdw-fixer/scripts/sdw_fixer.cjs`
  - `skills/sdw-spec/scripts/sdw_spec.cjs`
  - `skills/sdw-security-checks/scripts/sdw_security_checks.cjs`
  - `skills/sdw-rules/scripts/sdw_rules.cjs`
  - `skills/sdw-spec/scripts/validate_spec.cjs`
  - `.sdw/specs/constitution/area-sdw-run.md`

## Refined Spec Snapshot

```markdown
---
id: null
slug: 00205-sdw-monitor-error-event-capture-hooks
title: "feat(sdw-monitor): add opt-in --capture-errors mode, fail-open emitter, and skill error hooks"
source: local
type: feature
status: ready-to-implement
specDate: 2026-12-23
---
# feat(sdw-monitor): add opt-in --capture-errors mode, fail-open emitter, and skill error hooks

**Goal:** Add an explicit opt-in `--capture-errors` subscription mode to `sdw-monitor` and a zero-dependency fail-open `error_event_emitter.cjs` wired into SDW skill scripts so transient tool errors, superseded `state.errors` entries, warnings, and skill anomalies are preserved in redacted append-only `.ndjson` logs without affecting inactive runs.

**Why:** Today, `skills/sdw-run/scripts/state_manager.cjs` (`reconcileCompletedState` and `updateStepState`) prunes superseded `stepFailure` entries from `state.errors` once a step completes or skips, `sdw-batch` keeps only per-item `error` strings, and other skills (`sdw-code-review`, `sdw-fixer`, `sdw-ship-pr`, `sdw-spec`, `sdw-security-checks`) emit no shared append-only error stream. As a result, transient failures and retry context disappear before `sdw-retro` runs. Splitting issue #331 places this capture layer between sibling `00204` (read-only core) and sibling `00206` (`sdw-retro --events` ingestion, which carries `sourceIssue: 331`).

**User-visible change:** Running `sdw-monitor --watch --capture-errors [--capture-out <path>]` or `sdw-monitor --until <event> --capture-errors [--capture-out <path>]` creates a PID-bearing capture sentinel, tails fail-open skill-emitted `.ndjson` events, diffs run/batch/state errors, deduplicates exact replays, scrubs secrets, and writes append-only `.ndjson` logs (default under git-ignored `{stateDir}/monitor-events/`). Passing `--once --capture-errors` is rejected with exit `1`. When inactive, emission is a zero-cost no-op.

**Scope:** New `skills/sdw-monitor/scripts/error_event_emitter.cjs` reusing `redactHistorySecrets` from `skills/sdw-memory/scripts/sdw_memory.cjs` (fail-open require with minimal fallback), extending `skills/sdw-monitor/scripts/sdw_monitor.cjs` and `skills/sdw-monitor/references/monitor_contract.md` with `--capture-errors`/`--capture-out` and PID-checked sentinel lifecycle, fail-open emitter hooks in `state_manager.cjs`, `batch_queue.cjs`, `sdw_ship_pr.cjs`, `sdw_code_review.cjs`, `sdw_fixer.cjs`, `sdw_spec.cjs`, and `sdw_security_checks.cjs`, and unit tests in `tests/sdw_monitor_capture.test.cjs`.

**Out of scope:**
- Read-only monitor core and `sdw-router` wiring (owned by sibling spec `00204`).
- `sdw-retro` ingestion and `retro.events` configuration (owned by sibling spec `00206`).
- Enabling capture by default or writing capture files when `--capture-errors` is omitted.
- Silently mutating `sdw-run` or `sdw-batch` state files.
- Carrying `sourceIssue: 331` (only `00206` closes issue #331) or adding runtime npm dependencies.

**Human-owned decisions:** Reuse `redactHistorySecrets` from `skills/sdw-memory/scripts/sdw_memory.cjs` via fail-open require (minimal fallback regex scrubber if absent); give `SDW_MONITOR_EVENTS_FILE` env var precedence over `{stateDir}/monitor-capture.active.json`; store `{ pid, eventsFile, startedAt }` in the sentinel and ignore dead PIDs; apply `--capture-errors` only to `--watch` and `--until` (reject `--once --capture-errors` with exit `1`); keep all skill hooks strictly fail-open no-ops when inactive; set `status: awaiting-approval`.

## Implementation Plan

### Design Intent

This spec modifies `sdw-monitor` (delivered by `00204`) and adds minimal fail-open error emission hooks inside seven existing skill scripts without changing their exit codes, return shapes, or state schemas. Emission activates only when `SDW_MONITOR_EVENTS_FILE` is set or a live-PID sentinel exists at `{stateDir}/monitor-capture.active.json`, keeping normal runs free of disk writes and eliminating stale capture files left after `SIGKILL`.

### Prior Work Sweep

- `skills/sdw-run/scripts/state_manager.cjs`: `recordError` (line 209), `recordWarning` (line 221), `reconcileCompletedState` (line 244, prunes superseded `stepFailure` entries at lines 268-281), and `updateStepState` (line 286, error path lines 329-332, pruning lines 336-346).
- `skills/sdw-batch/scripts/batch_queue.cjs`: item failure/fallback/manifest error sites (lines 646, 662, 1300).
- `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs`: appends directly to `stateData.errors` (lines 3440-3452) without an emitter.
- `skills/sdw-code-review/scripts/sdw_code_review.cjs`: error throws and CLI exits (lines 127, 132, 193, 581, 753, 793).
- `skills/sdw-fixer/scripts/sdw_fixer.cjs`: error and exit paths (lines 550, 557).
- `skills/sdw-spec/scripts/sdw_spec.cjs`: validation/provider error exits.
- `skills/sdw-security-checks/scripts/sdw_security_checks.cjs`: scan/execution errors (lines 145, 156, 178, 207, 352).
- `skills/sdw-memory/scripts/sdw_memory.cjs`: already exports `redactHistorySecrets` (used for fail-open secret scrubbing).
- Sibling specs: `00204-sdw-monitor-readonly-core-and-router` (prerequisite) and `00206-us-331-feat-sdw-monitor-add-read-only-r` (consumer, closes `#331`).

### Ordered Steps

1. **Create `skills/sdw-monitor/scripts/error_event_emitter.cjs`**
   Implement a zero-dependency, fail-open emitter resolving the target `.ndjson` path with precedence `SDW_MONITOR_EVENTS_FILE` > `{stateDir}/monitor-capture.active.json` (sentinel shape `{ pid, eventsFile, startedAt }`, ignored when `process.kill(pid, 0)` reports a dead PID or JSON is invalid). When inactive, return immediately with zero disk writes. Emit structured records (`eventId`, `timestamp`, `skill`, `eventType`, `runId`/`batchId`, `specSlug`, `branch`, `step`, `taskId`, `severity`, `category`, `message`, `commandOrTool`, `exitCode`, `files`, `context`) across categories `tool_call_error`, `step_failure`, `warning`, `unexpected_mistake`, `skill_anomaly`, `workflow_gap`, `retry`, `issue_draft_opportunity`, and `improvement_opportunity`. Scrub payloads through `redactHistorySecrets` from `skills/sdw-memory/scripts/sdw_memory.cjs` (fail-open `require`, falling back to a minimal regex scrubber for bearer tokens, API keys, env secrets, passwords, and private keys).
   - Done when: inactive calls perform zero writes and active calls append valid secret-redacted `.ndjson` records without throwing on disk errors.

2. **Extend `skills/sdw-monitor/scripts/sdw_monitor.cjs` and `skills/sdw-monitor/references/monitor_contract.md` with `--capture-errors`**
   Add `--capture-errors [--capture-out <path>]` (default `{stateDir}/monitor-events/{runId|session}-{timestamp}.ndjson`). Reject `--once --capture-errors` with exit `1`. Refuse unwritable `--capture-out` paths at startup with exit `1`. Write `{ pid, eventsFile, startedAt }` to `{stateDir}/monitor-capture.active.json` while `--watch` or `--until` is active and remove only this process's own sentinel on clean exit. Tail skill-emitted `.ndjson` events and diff `state.errors`, `batch-*.json` item errors, and corrupt state (`state_unreadable`), deduplicating exact replays by `eventId`/fingerprint while keeping distinct attempts and post-success failures, and attaching context metadata (`count`, `firstSeen`, `lastSeen`, `evidenceRef`). Update `monitor_contract.md` with capture flags, sentinel precedence, PID liveness, schema, and redaction contract.
   - Done when: `--capture-errors` captures state/batch/skill errors cleanly, leaves zero artifacts when omitted, and rejects `--once --capture-errors` and unwritable `--capture-out`.

3. **Wire fail-open emission hooks into the seven skill scripts**
   Require `../../sdw-monitor/scripts/error_event_emitter.cjs` inside a fail-open `try/catch` (no-op if absent) in:
   - `skills/sdw-run/scripts/state_manager.cjs`: `recordError`, `recordWarning`, `updateStepState` error path, and BEFORE pruning superseded entries in `reconcileCompletedState` and `updateStepState`.
   - `skills/sdw-batch/scripts/batch_queue.cjs`: item failure, fallback, and manifest errors.
   - `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs`: Step 8 failure write path and gate/PR/review/merge errors.
   - `skills/sdw-code-review/scripts/sdw_code_review.cjs`, `skills/sdw-fixer/scripts/sdw_fixer.cjs`, `skills/sdw-spec/scripts/sdw_spec.cjs`, and `skills/sdw-security-checks/scripts/sdw_security_checks.cjs`: error/failure exits and scan/validation/provider errors.
   - Done when: emitting with capture inactive causes zero behavior or exit-code changes; emitting with capture active preserves superseded `state.errors` entries before pruning.

4. **Add unit tests in `tests/sdw_monitor_capture.test.cjs`**
   Test inactive zero-write no-op, `SDW_MONITOR_EVENTS_FILE` precedence over sentinel, dead-PID sentinel ignored, `--once --capture-errors` exit `1`, unwritable `--capture-out` exit `1`, fail-open emitter on disk error, pre-prune capture of superseded `state.errors`, exact-replay deduplication vs distinct retry attempts, `state_unreadable` capture, and secret redaction via `redactHistorySecrets` and its fallback.
   - Done when: `node --test tests/sdw_monitor_capture.test.cjs` and `node skills/sdw-rules/scripts/sdw_rules.cjs doctor` exit `0`.

### Exact Files

- `skills/sdw-monitor/scripts/error_event_emitter.cjs`
- `skills/sdw-monitor/scripts/sdw_monitor.cjs`
- `skills/sdw-monitor/references/monitor_contract.md`
- `skills/sdw-run/scripts/state_manager.cjs`
- `skills/sdw-batch/scripts/batch_queue.cjs`
- `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs`
- `skills/sdw-code-review/scripts/sdw_code_review.cjs`
- `skills/sdw-fixer/scripts/sdw_fixer.cjs`
- `skills/sdw-spec/scripts/sdw_spec.cjs`
- `skills/sdw-security-checks/scripts/sdw_security_checks.cjs`
- `tests/sdw_monitor_capture.test.cjs`

### Acceptance Criteria

- AC1: While neither `SDW_MONITOR_EVENTS_FILE` nor a live-PID `{stateDir}/monitor-capture.active.json` sentinel is present, the system shall treat error-event emission as a fail-open no-op that writes zero files and preserves existing skill behavior and exit codes.
- AC2: Where both `SDW_MONITOR_EVENTS_FILE` and `{stateDir}/monitor-capture.active.json` exist, the system shall route emitted events to `SDW_MONITOR_EVENTS_FILE`.
- AC3: If `{stateDir}/monitor-capture.active.json` names a dead PID or contains invalid JSON, then the system shall ignore the sentinel and emit zero writes.
- AC4: If `sdw-monitor` is invoked with `--once --capture-errors`, then the system shall reject the invocation with exit code `1` and an actionable message.
- AC5: Where `--capture-errors` is active with `--watch` or `--until`, the system shall append deduplicated, secret-redacted `.ndjson` records covering skill events, state/batch error diffs, and `state_unreadable` events without mutating run or batch state.
- AC6: When `state_manager.cjs` reconciles or completes a step that supersedes prior entries in `state.errors`, the system shall emit the superseded `step_failure` or `warning` events before pruning them.
- AC7: If an emitted event payload contains secrets, tokens, API keys, passwords, or private keys, then the system shall redact those values via `redactHistorySecrets` (or its minimal fallback when `sdw-memory` is unavailable) before writing to disk.
- AC8: If `--capture-out` points to an unwritable path, then the system shall exit `1` from `sdw-monitor --capture-errors` at startup while keeping skill emitters fail-open.

## Invariants & Edge Cases

- Non-interference invariant: `--capture-errors` and `error_event_emitter.cjs` are strictly fail-open for emitting skills; any disk, permission, or serialization failure during emission must never fail or stall an executing skill command.
- Read-only default invariant: omitting `--capture-errors` leaves zero sentinel or `.ndjson` files on disk.
- No premature loss invariant: `state_manager.cjs` emits `step_failure` and `warning` events before filtering `state.errors` in `reconcileCompletedState` and `updateStepState`.
- Sentinel ownership invariant: on clean exit, `sdw_monitor.cjs` removes `{stateDir}/monitor-capture.active.json` only if its stored `pid` matches `process.pid`.
- Legacy state tolerance: `.state.json` files missing optional fields or failing JSON parse emit `state_unreadable` while capture is active and retry on subsequent `mtimeMs`/`size` changes.
- Producers/consumers: produced by the seven skill scripts and `sdw_monitor.cjs` error diffing; consumed by `sdw-monitor --capture-errors` and sibling spec `00206` (`sdw-retro --events`).
- Ordering keys: events are ordered by UTC ISO `timestamp`, tie-broken by monotonic append order within the `.ndjson` file.
- Multi-attempt / failure-after-success sequences: repeated retries, step failure followed by completion (pruned in `state.errors`), and post-success failures (e.g., `git push failed:` after Step 8) each carry distinct event IDs/timestamps so deduplication collapses only exact replays, never distinct attempts.

### Negative scenarios

- `--once --capture-errors`: exits `1` before creating any sentinel or output file.
- Unwritable `--capture-out`: `sdw-monitor --capture-errors` exits `1` at startup; emitting skills continue normally when their target path is unwritable.
- Stale sentinel pointing to a non-existent PID (after `SIGKILL`): emitters ignore it and write zero lines.
- Corrupt `.state.json` during `--watch --capture-errors`: logs `state_unreadable` without crashing the monitor loop.
- Payload containing `GITHUB_TOKEN=ghp_...` or `Bearer ...`: redacted before hitting disk.

### Validation Commands

- `node --test tests/sdw_monitor_capture.test.cjs`
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00205-sdw-monitor-error-event-capture-hooks.md`

## Memory Reconciliation

- Consulted: `memo bootstrap` (`node-supported-range-ge-22-20-no-upper-bound`, `dual-layer-spec-legacy-compat`, `llmconfig-mid-session-changes-honored-next-dispatch`, `llmconfig-unavailable-model-fallback-current-session`); `sdw-memory query` returned `.sdw/specs/constitution/area-sdw-run.md`, `ship-pr-needs-gh-json-checks`, and history artifacts; verified `redactHistorySecrets` export in `skills/sdw-memory/scripts/sdw_memory.cjs`.
- Fixed by this spec: n/a because this spec is in `awaiting-approval` authoring state and has not changed repository code.
- Not fixed: n/a because no existing defect is remediated by authoring this specification.
```

## Already-Satisfied Advisory

Non-blocking signals that this pending specification may already be satisfied by earlier work:

- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Current state sdw-run executes exactly one specification through an eight-step, state-backed pipeline, from ingestion and refinement through implementation, scoring, delivery, review, and pull-request shipping. Step 1 resolves the project root, creates isolated run state under .sdw/state/{runId}.state.json , activates
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Prefix Feature --- --- 00001 SDW Implement Orchestrator Skill 00004 Rename sdw-implement to sdw-orch (sdw-orchestrator) 00005 SDW Orchestrator Multi-Spec Batch Execution 00010 SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees 00013 SDW Orchestrator Refinement Step & Pre-
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-general.md] area:general: Current state general collects cross-cutting execution controls that no single sdw- skill token owns: branching, specification metadata, test discipline, quality evaluation, harness dispatch, and model configuration. Branching is configuration-driven: presets and lanes model trunk-based, Git Flow, and environment-lane
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-general.md] area:general: Prefix Feature --- --- 00027 LLM-Judge Conformance Scoring 00040 SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync 00041 Versioned spec files for creation, editing, and drift repair 00042 Reduce repeated full test suite runs during task implementation 00063 Orchestrator checkpoint commits
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: Current state sdw-spec owns the specification lifecycle: authoring, validation, registry synchronization, status transitions, import, archival, and drift repair. init bootstraps {specsDir}/index.specs.md ; list shows registered specifications with statuses and validation health; sync reconciles the registry against on-
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: Prefix Feature --- --- 00002 SDW Spec Management Skill 00038 SDW Spec Drift Repair 00077 Bugfix Specification Type and Router Intent Support 00082 sdw-spec: index.specs.md round-trip corrupts rows when a spec title contains a pipe (parse ignores escaped pipes) 00131 sdw-spec import: synthesized acceptance criteria are
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-scm.md] area:scm: Current state scm is the explicit source-control surface: one configured provider drives GitHub or Azure DevOps operations, repository automation runs through GitHub Actions, and imported tracker items close through the delivering pull request. scmProvider in .sdw/config.json selects the active provider ( github or azu
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-scm.md] area:scm: Prefix Feature --- --- 00011 GitHub Actions Integration — CI, Agentic Code Review, and Skills Distribution 00012 SCM Provider Selection — Explicit GitHub/Azure DevOps Routing with Safe Disable 00051 issue linkage: imported SCM issues close automatically when the implementing pull request references the source item id 0
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-retro.md] area:sdw-retro: Current state sdw-retro reviews one completed sdw-run run after delivery, reporting deterministic friction signals and evidence-bound improvement candidates from run state, step artifacts, and named transcripts. When retro.enabled is true , sdw-run runs the retrospective automatically and records the outcome in state.r
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-retro.md] area:sdw-retro: Prefix Feature --- --- 00045 Automatic Retrospective After Delivery and Operational-Slip Detection 00047 Host-Aware Session Transcript Discovery and Context Fallback for Retrospectives 00048 Transcript Signal Precision — Command Shape and Repeated Invocation Matching 00049 Agent-Agnostic Transcript Discovery — Environm
