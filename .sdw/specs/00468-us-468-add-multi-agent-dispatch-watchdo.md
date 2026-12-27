---
id: "468"
slug: 00468-us-468-add-multi-agent-dispatch-watchdo
title: "Add multi-agent dispatch watchdog, stale-process detection, and recovery policy to sdw-runner"
source: github
sourceIssue: 468
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/468
type: feature
status: implemented
specDate: 2026-12-27
---
# Add multi-agent dispatch watchdog, stale-process detection, and recovery policy to sdw-runner

**Goal:** Make `skills/sdw-run/scripts/sdw_runner.cjs` (the multi-agent CLI dispatch wrapper active when `enableMultiAgent: true`) resilient and reliable by adding an asynchronous poll/watch timer, idle and wall-clock timeout enforcement, live dispatch state tracking, process-group termination, and a deterministic recovery policy so dead, hung, silent, or completed-but-unterminated subagent CLI processes never cause never-ending `sdw-run` or `sdw-batch` workflows.

**Why:** Today `dispatchEnvelope()` in `skills/sdw-run/scripts/sdw_runner.cjs` blocks on a single `child_process.spawnSync()` call with a 30-minute hard timeout (`DEFAULT_TIMEOUT_MS = 1800000`), zero stdout/stderr or filesystem liveness monitoring, no live PID/heartbeat record under `.sdw/state/`, and no process-group (`-pid`) cleanup. In real multi-agent `sdw-run` and `sdw-batch` runs, a dispatched CLI (`opencode`, `agy`, `claude`, `cursor`, `dsh`, `muse`) can:
1. Finish writing its evidence/verdict file and hang indefinitely during CLI teardown because an open MCP handle or background child keeps the event loop alive.
2. Freeze silently mid-turn (stalled network stream, rate-limit hang, waiting on interactive stdin) with zero output or file activity for hours.
3. Spin past the wall-clock deadline with partial work already on disk.
4. Die unexpectedly (OOM `SIGKILL`, transient API 5xx, parent restart) without notifying the orchestrator, leaving orphaned state or grandchild test runners mutating the workspace.

Without a watchdog and explicit recovery classifier, every stall looks identical, finished work is discarded on hard timeout, non-blocking roles like `retro` can hold up an entire batch, and orphaned subprocesses leak across retries.

**User-visible change:** Multi-agent `sdw-runner` dispatches track live liveness and artifact readiness on a configurable poll interval, persist inspectable runner state under `.sdw/state/runner/`, cleanly terminate entire hung process groups, automatically harvest completed artifacts or retry bounded transient/stale failures, allow advisory roles (`retro`) to skip cleanly when exhausted while failing closed on mandatory roles, and expose `sdw_runner.cjs status` and `sdw_runner.cjs reconcile` for operator and `sdw-monitor` visibility.

**Scope:**
- Replace blocking `spawnSync` dispatch in `skills/sdw-run/scripts/sdw_runner.cjs` with an async detached-process-group runner + watchdog poll loop + live state record + pre-dispatch orphan sweep + `status`/`reconcile` subcommands.
- Map all seven stall/non-returning failure modes to deterministic recovery actions (`harvest_and_continue`, `retry`, `recontinue`, `skip`, `stop`, `reconcile`).
- Add optional `runner` watchdog configuration keys in `.sdw/config.schema.json`, `.sdw/config.json`, `skills/sdw-config/scripts/sdw_config.cjs`, and `skills/sdw-config/references/config_spec.md`.
- Propagate `--evidence` / `--state-dir` and watchdog parameters from `buildDispatchCommand` / `sdw_run.cjs` / `implementation_runner.cjs` / `score_evaluator.cjs` / `review_runner.cjs` when `enableMultiAgent: true`.
- Surface active/stale runner records in `skills/sdw-monitor/scripts/sdw_monitor.cjs` and document the protocol in `skills/sdw-run/references/orchestrator_protocol.md`.
- Add durable regression tests in top-level `tests/` while preserving the corpus audit ceiling (`<=100` files, `<=1,938` calls).

**Out of scope:**
- Changing host-native single-agent dispatch behavior when `enableMultiAgent: false` (must remain 100% inert and unchanged).
- Rewriting individual external CLI binaries (`opencode`, `agy`, `claude`, `cursor`, `dsh`, `muse`).
- Changing `sdw-ship-pr` remote CI polling or `sdw-batch` queue ordering logic.

**Human-owned decisions:**
- Default watchdog timings proposed below (`pollIntervalMs: 5000`, `idleTimeoutMs: 300000`, `completionGraceMs: 15000`, `killGraceMs: 5000`, `maxRetries: 1`, `advisorySkipRoles: ["retro"]`) are configurable under `.sdw/config.json` `runner.*` and can be tuned per repository without code changes.
- Mandatory pipeline roles (`implement`, `test`, `judge`, `reviewer`, `fixer`, `ship`) always fail closed (`stop`) once retries are exhausted; only configured `advisorySkipRoles` (default `["retro"]`) may resolve to `skip`.

## Implementation Plan

### Prior Work Sweep

Inspected `skills/sdw-run/scripts/sdw_runner.cjs` (`dispatchEnvelope`, `buildDispatchCommand`, `runPreflight`, `DEFAULT_TIMEOUT_MS`), `skills/sdw-run/scripts/sdw_run.cjs` (`multiAgentDispatchForRole`, `multiAgentPreflight`), `skills/sdw-run/scripts/implementation_runner.cjs`, `skills/sdw-run/scripts/score_evaluator.cjs`, `skills/sdw-run/scripts/review_runner.cjs`, `skills/sdw-yolo/scripts/sdw_yolo.cjs`, `skills/sdw-monitor/scripts/sdw_monitor.cjs`, `.sdw/config.schema.json`, `skills/sdw-config/scripts/sdw_config.cjs`, and `skills/sdw-run/references/orchestrator_protocol.md`. Queried SDW memory (`sdw_memory.cjs query`) for prior runner/watchdog traps and constitution records: no conflicting specification exists. Verified `sdw_runner.cjs` currently uses blocking `spawnSync` with no polling loop, no live state record, and no process-group termination.

### Failure-Mode & Recovery Matrix (Normative Reference for Steps & ACs)

| Failure Class | Detection Condition | Termination Action | Recovery Action |
|---|---|---|---|
| `completed_unterminated` | Expected artifact (`--evidence` / `--artifact`) exists, parses as valid non-empty contract output, and stays unchanged for `completionGraceMs` while child has not exited | Reap child process group (`SIGTERM` -> `killGraceMs` -> `SIGKILL`) | `harvest_and_continue` (`ok: true`, `status: "completed_recovered"`) |
| `stale_no_activity` | Child alive, no valid completion artifact, and zero stdout/stderr bytes plus zero watched filesystem mtime changes for `>= idleTimeoutMs` | Reap child process group (`SIGTERM` -> `killGraceMs` -> `SIGKILL`) | `retry` while `attempt <= maxRetries`; once exhausted, `skip` for roles in `advisorySkipRoles`, else `stop` |
| `wall_timeout_partial_progress` | Wall elapsed `>= timeoutMs`, no valid completion artifact, and watched `cwd` contains new modified/untracked files beyond dispatch baseline | Reap child process group (`SIGTERM` -> `killGraceMs` -> `SIGKILL`) | `recontinue` (emit `partialProgress.changedPaths` so orchestrator can continue or retry) while retries remain, else `stop` |
| `wall_timeout_no_progress` | Wall elapsed `>= timeoutMs`, no valid completion artifact, and watched `cwd` matches dispatch baseline | Reap child process group (`SIGTERM` -> `killGraceMs` -> `SIGKILL`) | `retry` while `attempt <= maxRetries`; once exhausted, `skip` for advisory roles, else `stop` |
| `unexpected_exit_transient` | Non-zero exit or signal termination (`SIGKILL`/`SIGTERM`/`SIGSEGV`) without valid artifact, matching transient crash/rate-limit/network conditions | Ensure process group reaped | `retry` with bounded backoff while `attempt <= maxRetries`; once exhausted, `skip` for advisory roles, else `stop` |
| `fatal_non_retryable` | Missing/unrunnable CLI (`ENOENT`), missing prompt/cwd, invalid agent/role, or explicit auth/quota/usage failure | None (reap if spawned) | `stop` immediately (zero retries) |
| `orphaned_stale_record` | Existing active record in `{stateDir}/runner/*.json` has dead PID (`ESRCH`) or elapsed past deadline with no terminal status | If PID alive past deadline, reap process group; mark record `reconciled_orphan` | `harvest_and_continue` if valid artifact is present on disk, else `reconcile` (release stale record so next dispatch proceeds safely) |

### Ordered Steps

1. Add optional `runner` watchdog configuration (`pollIntervalMs`, `idleTimeoutMs`, `completionGraceMs`, `killGraceMs`, `maxRetries`, `advisorySkipRoles`) with schema validation and defaults in `.sdw/config.schema.json`, `skills/sdw-config/references/config.schema.json`, `.sdw/config.json`, `skills/sdw-config/scripts/sdw_config.cjs`, and `skills/sdw-config/references/config_spec.md`.
   - Done when: `node skills/sdw-config/scripts/sdw_config.cjs check --root .` passes and invalid `runner.*` types/bounds fail schema validation.

2. Refactor `skills/sdw-run/scripts/sdw_runner.cjs` from blocking `spawnSync` to an asynchronous process-group-detached `spawn` (`detached: true` on POSIX) with a deterministic watchdog poll loop, live JSON dispatch records under `{stateDir}/runner/{dispatchId}.json`, stdout/stderr + watched-path mtime liveness tracking, artifact-readiness harvesting (`completed_unterminated`), process-group termination (`SIGTERM` -> `killGraceMs` -> `SIGKILL`), and bounded retry/recovery classification across all seven failure classes.
   - Done when: `dispatchEnvelope` (and CLI `dispatch`) returns deterministic structured JSON including `dispatchId`, `pid`, `pgid`, `failureClass`, `recoveryAction`, `attempt`, `attempts`, `partialProgress`, `liveness`, and `status`, and exits `0` on `completed`/`completed_recovered`/`skipped_stale` and non-zero on `failed`/`stopped`.

3. Add pre-dispatch orphan sweeping plus `status` and `reconcile` subcommands to `skills/sdw-run/scripts/sdw_runner.cjs`, and surface active/stale runner records in `skills/sdw-monitor/scripts/sdw_monitor.cjs`.
   - Done when: stale or dead runner records in `{stateDir}/runner/*.json` are detected, expired live process groups are reaped, and `sdw_runner.cjs status --json` / `reconcile --json` report deterministic reconciled entries.

4. Propagate `--evidence` / `--artifact`, `--state-dir`, and resolved `runner.*` watchdog flags through `buildDispatchCommand`, `skills/sdw-run/scripts/sdw_run.cjs` (`multiAgentDispatchForRole`), `skills/sdw-run/scripts/implementation_runner.cjs`, `skills/sdw-run/scripts/score_evaluator.cjs`, `skills/sdw-run/scripts/review_runner.cjs`, and `skills/sdw-yolo/scripts/sdw_yolo.cjs` while keeping `enableMultiAgent: false` completely inert.
   - Done when: multi-agent dispatch envelopes carry the watchdog flags and artifact paths, and `enableMultiAgent: false` produces byte-identical host-native envelopes.

5. Document the multi-agent watchdog contract, failure classes, recovery policy, and `status`/`reconcile` commands in `skills/sdw-run/references/orchestrator_protocol.md`, add durable regression tests covering all seven recovery situations and process-group cleanup in `tests/sdw_run_dispatch.test.cjs` (and config tests in `tests/sdw_config.test.cjs`) within the corpus audit ceiling, and run all validation commands.
   - Done when: all validation commands below exit `0` and `node skills/sdw-run/scripts/conformance_tests.cjs audit --check` exits `0`.

### Exact Files and Symbols

- `skills/sdw-run/scripts/sdw_runner.cjs` (`dispatchEnvelope`, `buildDispatchCommand`, `reapProcessGroup`, `classifyDispatchOutcome`, `reconcileRunnerRecords`, `getRunnerStatus`, `main`)
- `skills/sdw-run/scripts/sdw_run.cjs` (`multiAgentDispatchForRole`)
- `skills/sdw-run/scripts/implementation_runner.cjs` (multi-agent dispatch envelope builder)
- `skills/sdw-run/scripts/score_evaluator.cjs` (multi-agent judge dispatch envelope builder)
- `skills/sdw-run/scripts/review_runner.cjs` (multi-agent reviewer dispatch envelope builder)
- `skills/sdw-yolo/scripts/sdw_yolo.cjs` (multi-agent implement dispatch command builder)
- `skills/sdw-monitor/scripts/sdw_monitor.cjs` (runner state visibility)
- `.sdw/config.schema.json`, `skills/sdw-config/references/config.schema.json`, `.sdw/config.json`, `skills/sdw-config/scripts/sdw_config.cjs`, `skills/sdw-config/references/config_spec.md` (`runner` config defaults and validation)
- `skills/sdw-run/references/orchestrator_protocol.md` (multi-agent watchdog and recovery protocol)
- `tests/sdw_run_dispatch.test.cjs`, `tests/sdw_config.test.cjs` (durable unit/integration regression tests; kept within 100-file / 1,938-call corpus ceiling)

### Acceptance Criteria

- AC1: When `sdw_runner.cjs dispatch` runs a multi-agent subprocess, the system shall spawn the child asynchronously in its own process group (`detached: true` on POSIX), run a poll timer every `pollIntervalMs`, and maintain a live JSON record at `{stateDir}/runner/{dispatchId}.json` with `pid`, `pgid`, `role`, `agent`, `model`, `effort`, `startedAt`, `lastHeartbeatAt`, `lastOutputAt`, `lastFsActivityAt`, `evidenceFile`, `attempt`, and `status`.
- AC2: If zero stdout/stderr bytes and zero watched filesystem mtime changes occur for at least `idleTimeoutMs` while a dispatched subprocess runs without a valid completion artifact, then the system shall classify the dispatch as `stale_no_activity` and terminate its process group without waiting for the full `timeoutMs` wall-clock deadline.
- AC3: When `--evidence` (or `--artifact`) is passed and the target artifact exists on disk, parses as valid non-empty contract output, and stays unchanged for `completionGraceMs` while the child has not exited, the system shall terminate the hung process group and return `ok: true`, `status: "completed_recovered"`, `failureClass: "completed_unterminated"`, and `recoveryAction: "harvest_and_continue"`.
- AC4: When the watchdog terminates a stale, wall-timed-out, or completed-but-unterminated dispatch, the system shall signal the entire child process group with `SIGTERM`, escalate to `SIGKILL` after `killGraceMs` if still alive, and leave zero live grandchild processes behind.
- AC5: When a dispatch ends abnormally (`stale_no_activity`, `wall_timeout_partial_progress`, `wall_timeout_no_progress`, `unexpected_exit_transient`, or `fatal_non_retryable`), the system shall emit `failureClass`, `recoveryAction`, `attempt`, `maxRetries`, `attempts`, and `partialProgress`, retrying bounded transient or stale failures up to `maxRetries` and never retrying `fatal_non_retryable`.
- AC6: If bounded retries are exhausted on a multi-agent dispatch, then the system shall resolve roles listed in `runner.advisorySkipRoles` (default `["retro"]`) to `recoveryAction: "skip"` with `status: "skipped_stale"` and fail closed with `recoveryAction: "stop"` and non-zero exit on mandatory pipeline roles (`implement`, `test`, `judge`, `reviewer`, `fixer`, `ship`).
- AC7: When a new `dispatch` starts or `sdw_runner.cjs status|reconcile` runs, the system shall scan `{stateDir}/runner/*.json` for active records whose PID exited (`ESRCH`) or exceeded its deadline, reap any still-alive expired process group, mark each record reconciled (harvesting a valid artifact if present), and expose live or stale runner records to `sdw-monitor`.
- AC8: Where `runner` watchdog keys (`pollIntervalMs`, `idleTimeoutMs`, `completionGraceMs`, `killGraceMs`, `maxRetries`, `advisorySkipRoles`) are configured in `.sdw/config.json`, the system shall validate them against `.sdw/config.schema.json` and `sdw_config.cjs`, apply built-in defaults when absent, propagate watchdog flags and artifact paths when `enableMultiAgent: true`, and keep `enableMultiAgent: false` inert.
- AC9: When durable regression tests and repository checks run (`sdw_run_dispatch.test.cjs`, `sdw_config.test.cjs`, `conformance_tests.cjs audit --check`, `sdw_rules.cjs doctor`, `sdw_config.cjs check --root .`, and `npm test`), the system shall exit `0` while keeping the top-level corpus within the 100-file and 1,938-call ceilings.

## Invariants & Edge Cases

- **Producers & consumers (AC1, AC7, AC8):** `sdw_runner.cjs` produces `{stateDir}/runner/{dispatchId}.json` and the JSON dispatch result envelope; `sdw_run.cjs`, `implementation_runner.cjs`, `score_evaluator.cjs`, `review_runner.cjs`, `sdw_yolo.cjs`, and `sdw_monitor.cjs` consume them.
- **Ordering keys (AC1, AC7):** Runner records and retry attempts are ordered deterministically by monotonic `attempt` index and ISO timestamp (`startedAt`, `endedAt`) with `dispatchId` tie-breaker; stale-record reconciliation processes records in sorted filename order.
- **Legacy data (AC7, AC8):** Existing `.sdw/config.json` files omitting the `runner` block and existing `.sdw/state/` directories without a `runner/` subdirectory must load cleanly using built-in defaults without migration or error.
- **Multi-attempt and failure-after-success sequences (AC3, AC5, AC6):** A retry attempt that succeeds after a prior `stale_no_activity` attempt must record both attempts in `attempts[]` and return `ok: true`; a child that writes valid evidence, hangs on teardown, and is terminated by `SIGTERM`/`SIGKILL` must be classified as `completed_unterminated` (`ok: true`) rather than misclassified as a signal crash (`unexpected_exit_transient`).

### Negative scenarios

- NS1 (AC2, AC4): A silent child that spawns a grandchild sleeping indefinitely and emits no output or file changes must be detected after `idleTimeoutMs`, both child and grandchild must be terminated via process-group `SIGTERM`/`SIGKILL`, and the dispatch must not wait for `timeoutMs`.
- NS2 (AC3): A child that writes malformed or empty JSON to `--evidence` and hangs must NOT be harvested as `completed_unterminated`; it must wait until `idleTimeoutMs` or `timeoutMs` and classify as `stale_no_activity` or timeout.
- NS3 (AC6): A mandatory role (`implement`, `judge`, `reviewer`, `fixer`, `test`, `ship`) whose retries are exhausted must NEVER return `recoveryAction: "skip"` or exit `0`; it must fail closed with `recoveryAction: "stop"` and non-zero exit.
- NS4 (AC5): A `fatal_non_retryable` failure (missing binary on `PATH`, missing prompt file, or explicit auth/quota error) must execute zero retries (`attempts.length <= 1`) and return `recoveryAction: "stop"`.
- NS5 (AC7): An orphaned runner record pointing to a dead PID (`ESRCH`) or an expired deadline must be reconciled deterministically without throwing `ESRCH` or blocking subsequent dispatches, and a record whose PID belongs to a still-running non-expired dispatch must never be killed by `reconcile`.
- NS6 (AC8): Invalid `runner` config values (negative/zero timeouts, non-integer `maxRetries`, unknown role in `advisorySkipRoles`) must fail `sdw_config.cjs check`, and `enableMultiAgent: false` must never spawn `sdw_runner.cjs` or create `{stateDir}/runner/` records.
- NS7 (AC9): Adding tests for this feature must not breach the 100-file / 1,938-call `conformance_tests.cjs audit --check` ceiling.

### Validation commands

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>`
- `node --test tests/sdw_run_dispatch.test.cjs tests/sdw_config.test.cjs`
- `node skills/sdw-run/scripts/conformance_tests.cjs audit --check`
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`
- `node skills/sdw-config/scripts/sdw_config.cjs check --root .`
- `npm test`

## Memory Reconciliation

- Consulted: SDW memory query (`sdw_memory.cjs query "sdw-runner dispatch timeout stale process watchdog" --backend auto`) and `skills/sdw-run/scripts/sdw_runner.cjs` + `skills/sdw-run/references/orchestrator_protocol.md`; no conflicting spec or trap found.
- Fixed by this spec: n/a because this issue is a newly authored enhancement specification.
- Not fixed: n/a because external third-party CLI bugs are handled defensively at the `sdw-runner` process boundary rather than inside external binaries.
