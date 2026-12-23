# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00204-sdw-monitor-readonly-core-and-router
- **Run ID:** run-1798007160561-00204-sdw-monitor-readonly-cor
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-23T06:26:12.873Z

## Decision Gaps & Resolutions

Clean check: all decision dimensions covered. No gaps required resolution.

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 4
- **Gaps Resolved:** 0

## Technical Blueprint

- **Architectural Approach:** **Goal:** Add a strictly read-only `sdw-monitor` skill that lets any agent (OpenCode, Cursor, Antigravity CLI, or a human terminal) observe active `sdw-run` and `sdw-batch` sessions from the same project directory without writing files, and register it in `sdw-router`.
- **Test Plan:** Empty `.sdw/state` directory: `--once` exits `0` with a clear "no active runs" message and empty arrays in `--json`.
- **Target Files:**
  - `references/monitor_contract.md`
  - `scripts/sdw_monitor.cjs`
  - `tests/sdw_monitor.test.cjs`
  - `skills/sdw-batch/scripts/batch_queue.cjs`
  - `skills/sdw-router/scripts/sdw_router.cjs`
  - `skills/sdw-config/scripts/sdw_config.cjs`
  - `.sdw/config.json`
  - `skills/sdw-monitor/SKILL.md`
  - `skills/sdw-monitor/references/monitor_contract.md`
  - `skills/sdw-rules/scripts/sdw_rules.cjs`
  - `skills/sdw-monitor/scripts/sdw_monitor.cjs`
  - `skills/sdw-router/SKILL.md`
  - `skills/sdw-router/references/routing_table.md`
  - `docs/index.html`
  - `scripts/build-site.cjs`
  - `skills/sdw-spec/scripts/validate_spec.cjs`
  - `.sdw/specs/constitution/area-sdw-run.md`

## Refined Spec Snapshot

```markdown
---
id: null
slug: 00204-sdw-monitor-readonly-core-and-router
title: "feat(sdw-monitor): add read-only monitoring skill core and sdw-router integration"
source: local
type: feature
status: ready-to-implement
specDate: 2026-12-23
---
# feat(sdw-monitor): add read-only monitoring skill core and sdw-router integration

**Goal:** Add a strictly read-only `sdw-monitor` skill that lets any agent (OpenCode, Cursor, Antigravity CLI, or a human terminal) observe active `sdw-run` and `sdw-batch` sessions from the same project directory without writing files, and register it in `sdw-router`.

**Why:** Today, checking an in-flight run from a second agent window requires running ad-hoc `sdw_run.cjs status`, `ls .sdw/state`, `git status`, `git log`, and `ps` commands by hand. Splitting GitHub issue #331 into three focused specs keeps each unit under the configured DAG limits (`dag.maxUnits: 5`, `dag.maxFilesPerUnit: 5`): this spec ships the read-only core and router dispatch, sibling `00205` adds opt-in error-event capture and skill hooks, and sibling `00206` (which carries `sourceIssue: 331`) adds `sdw-retro --events` ingestion.

**User-visible change:** Users and agents can invoke `sdw-monitor` for a single snapshot (`--once`), a live polling view (`--watch`, default 10s interval), or an event-blocking wait (`--until <event>`), emitting a compact table, `--json` snapshots, or `--ndjson` lifecycle event streams. Queries mentioning `sdw-monitor` or monitoring active runs/batches route to `sdw-monitor` via `sdw-router`.

**Scope:** 3-tier skill scaffold under `skills/sdw-monitor/` (`SKILL.md`, `references/monitor_contract.md`, `scripts/sdw_monitor.cjs`), zero-dependency Node.js >= 22.20 read-only collectors for `.sdw/state` runs and `batch-*.json` manifests, git branch/dirty/worktree/checkpoint inspection, `.sdw/sandbox` status and age, heuristic host process detection marked `heuristic: true`, in-memory `mtimeMs`/`size` polling cache, three CLI modes (`--once`, `--watch`, `--until`), three output formats (table, `--json`, `--ndjson`), 8 lifecycle transition events, `sdw-router` integration, and unit tests in `tests/sdw_monitor.test.cjs`.

**Out of scope:**
- Mutating `sdw-run` or `sdw-batch` state files, resuming or abandoning tasks, killing processes, or cleaning sandboxes.
- Error-event capture (`--capture-errors`), sentinel management, `error_event_emitter.cjs`, and cross-skill error hooks (owned by sibling spec `00205`).
- `sdw-retro` ingestion and `retro.events` configuration (owned by sibling spec `00206`).
- Writing on-disk locks or persisting poll caches.
- Adding runtime npm dependencies or carrying `sourceIssue: 331` (only `00206` closes issue #331).

**Human-owned decisions:** Split issue #331 into 3 specs (`00204` core + router, `00205` capture + emitter + skill hooks, `00206` `sdw-retro --events` + closing ref for `#331`); use pure Node.js >= 22.20 `.cjs` with zero runtime dependencies; keep `sdw-monitor` strictly read-only with zero disk writes in this spec; ship `--once`, `--watch --interval 10`, and `--until <event> --timeout-ms <ms>`; emit compact table, `--json`, and `--ndjson`; include all 8 lifecycle transition events; use an in-memory `mtimeMs`/`size` cache; mark process detection `heuristic: true`; set `status: awaiting-approval`.

## Implementation Plan

### Design Intent

This spec adds `skills/sdw-monitor/` as a pure projection over existing `.sdw/state`, `.sdw/sandbox`, git, and process state, and updates `skills/sdw-router/` only with dispatch entries so operators can invoke it directly. It intentionally avoids the per-run `telemetry.jsonl` writer design from archived spec `00021-sdw-monitor-telemetry.md`.

### Prior Work Sweep

- Archived `.sdw/specs/00021-sdw-monitor-telemetry.md`: leaned-out historical design proposing a per-run `telemetry.jsonl` writer inside run artifact directories; superseded by the read-only poll projection here and opt-in capture in `00205`.
- `skills/sdw-batch/scripts/batch_queue.cjs`: persists `batch-*.json` manifests (lines 200, 307, 377-384) with per-item status and `error` fields.
- `skills/sdw-router/scripts/sdw_router.cjs`: registers skill keywords (e.g., `sdw-doctor` at line 166) and `knownExplicitSkills` (line 1666).
- `skills/sdw-config/scripts/sdw_config.cjs`: defines `dag.maxUnits: 5` and `dag.maxFilesPerUnit: 5` (matching `.sdw/config.json`), which drives the split of issue #331 into `00204`, `00205`, and `00206`.
- Sibling specs: `00205-sdw-monitor-error-event-capture-hooks` and `00206-us-331-feat-sdw-monitor-add-read-only-r`.

### Ordered Steps

1. **Scaffold `skills/sdw-monitor/` (3-tier skill layout)**
   Create `skills/sdw-monitor/SKILL.md` (<= 120 lines, frontmatter with `name`, single-line `description`, and `invocation_names`, load banner, version directive reading `package.json`, and reference to `sdw-rules`) and `skills/sdw-monitor/references/monitor_contract.md` documenting CLI flags, snapshot schemas, the 8 lifecycle events, read-only guarantees, and heuristic process caveats.
   - Done when: `node skills/sdw-rules/scripts/sdw_rules.cjs doctor` exits `0`.

2. **Implement read-only collectors and stat cache in `skills/sdw-monitor/scripts/sdw_monitor.cjs`**
   Use Node.js >= 22.20 standard library only (`fs`, `path`, `child_process`). Collect:
   - `{stateDir}/*.state.json` (default `.sdw/state`) for `sdw-run` runs (active/paused/recent runs, branch, step `N/8`, DAG tasks, dispatched task age, `execMode`, `fallbackReason`, score, surviving `state.errors`).
   - `{stateDir}/batch-*.json` manifests for `sdw-batch` queues (items, statuses, per-item `error`).
   - Git state (current branch, dirty working-tree file paths, recent checkpoint tags/commits, `git worktree list`), degrading gracefully outside a git repo.
   - `{sandboxDir}/*` (default `.sdw/sandbox`) for sandbox status, branch, and age.
   - Best-effort host process detection (`node`, `opencode`, `agy`, `cursor`) marked `heuristic: true`, degrading gracefully when process listing is unavailable.
   Keep an in-memory `mtimeMs` + `size` cache during `--watch` and `--until` so unchanged state files are not re-parsed on every tick.
   - Done when: collectors return normalized snapshot data without writing or mutating any file under `--root`.

3. **Implement CLI modes, lifecycle event diffing, and output formats in `skills/sdw-monitor/scripts/sdw_monitor.cjs`**
   Support `--once` (default), `--watch [--interval <seconds>]` (default `10`; reject non-positive or non-numeric values with exit `1`), and `--until <event> [--interval <seconds>] [--timeout-ms <ms>]` (exit `0` on match, non-zero on timeout or invalid event name). Emit the 8 lifecycle events: `run_started`, `step_changed`, `task_completed`, `run_paused`, `run_failed`, `run_finished`, `batch_advanced`, and `batch_finished`. Render compact table output by default, pure JSON under `--json`, and newline-delimited event objects under `--ndjson`.
   - Done when: all flags, event diffs, exit codes, and output formats pass unit tests.

4. **Register `sdw-monitor` in `sdw-router` and add unit tests**
   Add `sdw-monitor` routing entries to `skills/sdw-router/SKILL.md`, `skills/sdw-router/references/routing_table.md`, and `skills/sdw-router/scripts/sdw_router.cjs` (keyword table and `knownExplicitSkills` at line 1666). Add unit tests in `tests/sdw_monitor.test.cjs` covering read-only guarantees, `mtimeMs`/`size` cache hit vs invalidation, `--once --json`, `--ndjson` for all 8 lifecycle events, `--until` match and timeout exit codes, heuristic process fallback, non-git/empty-state degradation, and invalid `--interval` / `--until` rejection.
   - Done when: `node --test tests/sdw_monitor.test.cjs` exits `0`, `sdw-rules doctor` exits `0`, and `node skills/sdw-router/scripts/sdw_router.cjs route "sdw-monitor" --json` resolves `sdw-monitor`.

### Exact Files

- `skills/sdw-monitor/SKILL.md`
- `skills/sdw-monitor/references/monitor_contract.md`
- `skills/sdw-monitor/scripts/sdw_monitor.cjs`
- `skills/sdw-router/SKILL.md`
- `skills/sdw-router/references/routing_table.md`
- `skills/sdw-router/scripts/sdw_router.cjs`
- `tests/sdw_monitor.test.cjs`

### Acceptance Criteria

- AC1: When `sdw-monitor --once` is run, the system shall inspect `{stateDir}` run and batch manifests, git state, `{sandboxDir}` entries, and heuristic host processes without writing or modifying any file on disk.
- AC2: When `sdw-monitor --watch` is run without `--interval`, the system shall poll every 10 seconds using an in-memory `mtimeMs`/`size` cache that skips re-parsing unchanged state files.
- AC3: When `sdw-monitor --ndjson` or `--until <event>` observes state transitions between polls, the system shall emit structured events for `run_started`, `step_changed`, `task_completed`, `run_paused`, `run_failed`, `run_finished`, `batch_advanced`, and `batch_finished`.
- AC4: When `sdw-monitor --until <event>` observes the requested event, the system shall emit the event and exit `0`.
- AC5: If `--timeout-ms` expires before `sdw-monitor --until <event>` observes the requested event, then the system shall exit non-zero without hanging.
- AC6: Where `--json` is passed with `--once`, the system shall emit valid pure JSON containing detected runs, batches, git snapshot, sandboxes, and `heuristic: true` process hints.
- AC7: If `--interval` is non-positive or non-numeric, or if `--until` names an unknown event, then the system shall reject the invocation with exit code `1` and an actionable error message.
- AC8: When a user invokes `sdw-monitor` or asks to monitor running `sdw-run` or `sdw-batch` sessions, the system shall route the intent to `sdw-monitor` via `sdw-router`.

## Invariants & Edge Cases

- Read-only invariant: `sdw_monitor.cjs` in this spec must never write, rename, delete, lock, or create files in `--root`, `.sdw/state`, `.sdw/sandbox`, or `.git`.
- Legacy state tolerance: `.state.json` files missing optional fields (`parallelDag`, `batchId`, `mode`, `dagTasks`) or partially written/corrupt JSON must emit a warning without aborting other runs or crashing `--watch`, retrying when `mtimeMs` or `size` changes.
- Non-git / missing `.sdw/` directories: degrade cleanly with empty arrays and explicit notices rather than throwing.
- Cross-platform and zero runtime dependencies: use only Node.js >= 22.20 built-ins (`fs`, `path`, `child_process`).
- Producers/consumers: consumes existing `.state.json` and `batch-*.json` schemas from `sdw_run.cjs` and `batch_queue.cjs` without altering them; provides the CLI base consumed by sibling specs `00205` and `00206`.
- Ordering keys: events emit in UTC ISO `timestamp` order (tie-broken by poll sequence); runs and batches sort by `updatedAt` descending with `runId`/`batchId` tie-break.
- Multi-attempt / failure-after-success sequences: distinct transitions across retries (e.g., `step_changed` or `run_failed` followed by `run_finished`) emit separate transition events rather than collapsing into prior states.
- Implementation lifecycle sync note: when `sdw-monitor` ships, follow repository lifecycle sync rules (`README.md`, `FEATURES.md`, `docs/index.html`, and `node scripts/build-site.cjs` plus site tests).

### Negative scenarios

- Empty `.sdw/state` directory: `--once` exits `0` with a clear "no active runs" message and empty arrays in `--json`.
- Corrupt or mid-write `.state.json`: emits a warning entry without aborting other runs or crashing `--watch`.
- Invalid `--interval 0`, `--interval -5`, `--interval abc`, or `--until unknown_event`: exits `1` before starting the poll loop.
- `--until run_finished --timeout-ms 100` while run stays paused: exits non-zero promptly once the timeout elapses.

### Validation Commands

- `node --test tests/sdw_monitor.test.cjs`
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`
- `node skills/sdw-router/scripts/sdw_router.cjs route "sdw-monitor" --json`
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00204-sdw-monitor-readonly-core-and-router.md`

## Memory Reconciliation

- Consulted: `memo bootstrap` (`node-supported-range-ge-22-20-no-upper-bound`, `dual-layer-spec-legacy-compat`, `llmconfig-mid-session-changes-honored-next-dispatch`, `llmconfig-unavailable-model-fallback-current-session`); `sdw-memory query` returned `.sdw/specs/constitution/area-sdw-run.md`, `ship-pr-needs-gh-json-checks`, and history artifacts; inspected archived `.sdw/specs/00021-sdw-monitor-telemetry.md`.
- Fixed by this spec: n/a because this spec is in `awaiting-approval` authoring state and has not changed repository code.
- Not fixed: n/a because no existing defect is remediated by authoring this specification.
```

## Already-Satisfied Advisory

Non-blocking signals that this pending specification may already be satisfied by earlier work:

- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Current state sdw-run executes exactly one specification through an eight-step, state-backed pipeline, from ingestion and refinement through implementation, scoring, delivery, review, and pull-request shipping. Step 1 resolves the project root, creates isolated run state under .sdw/state/{runId}.state.json , activates
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Prefix Feature --- --- 00001 SDW Implement Orchestrator Skill 00004 Rename sdw-implement to sdw-orch (sdw-orchestrator) 00005 SDW Orchestrator Multi-Spec Batch Execution 00010 SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees 00013 SDW Orchestrator Refinement Step & Pre-
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-general.md] area:general: Current state general collects cross-cutting execution controls that no single sdw- skill token owns: branching, specification metadata, test discipline, quality evaluation, harness dispatch, and model configuration. Branching is configuration-driven: presets and lanes model trunk-based, Git Flow, and environment-lane
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-general.md] area:general: Prefix Feature --- --- 00027 LLM-Judge Conformance Scoring 00040 SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync 00041 Versioned spec files for creation, editing, and drift repair 00042 Reduce repeated full test suite runs during task implementation 00063 Orchestrator checkpoint commits
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-ship-pr.md] area:sdw-ship-pr: Current state sdw-ship-pr owns the delivery tail: pre-PR verification gates, branch publishing, pull-request creation or reuse, check polling, review-thread convergence, and merge handoff. It runs standalone or as the sdw-run Step 8 delegate, carrying the active run id and specification slug into its gates and evidence
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-ship-pr.md] area:sdw-ship-pr: Prefix Feature --- --- 00024 SDW Ship PR Skill — Standalone Delivery, SCM Submission, and Review Convergence 00050 sdw-ship-pr native pre-PR enforcement: gate shipping on run-state evidence and discovered consumer prepare obligations 00059 SDW Review Thread Fidelity — Full Thread Content in list-threads and the Fixer I
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: Current state sdw-spec owns the specification lifecycle: authoring, validation, registry synchronization, status transitions, import, archival, and drift repair. init bootstraps {specsDir}/index.specs.md ; list shows registered specifications with statuses and validation health; sync reconciles the registry against on-
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: Prefix Feature --- --- 00002 SDW Spec Management Skill 00038 SDW Spec Drift Repair 00077 Bugfix Specification Type and Router Intent Support 00082 sdw-spec: index.specs.md round-trip corrupts rows when a spec title contains a pipe (parse ignores escaped pipes) 00131 sdw-spec import: synthesized acceptance criteria are
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-batch.md] area:sdw-batch: Current state sdw-batch coordinates a queue of specifications by delegating each item to sdw-run as an independent single-specification run; the batch only queues, waits, and records outcomes. run <specPath...> validates every specification path before creating anything, then writes the queue manifest at .sdw/state/bat
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-batch.md] area:sdw-batch: Prefix Feature --- --- 00039 SDW Batch Skill — Multi-Spec Queue Delegating to Single sdw-orch Runs 00046 Unattended Batch Retro Follow-Up — Queued Specs From Retrospective Candidates 00095 fix: sdw-batch shall await pull-request convergence and merge before starting the next queued spec 00107 Retro RETRO-001: sdw-batch
