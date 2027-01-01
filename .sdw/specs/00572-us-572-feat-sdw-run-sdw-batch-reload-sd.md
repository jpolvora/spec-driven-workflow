---
id: "572"
slug: 00572-us-572-feat-sdw-run-sdw-batch-reload-sd
title: "feat(sdw-run,sdw-batch): reload .sdw/config.json at each workflow step boundary"
source: github
sourceIssue: 572
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/572
type: feature
status: implemented
specDate: 2026-12-31
---
# feat(sdw-run,sdw-batch): reload .sdw/config.json at each workflow step boundary

Developers may edit `.sdw/config.json` mid-run (for example switching `activeProfile`, changing a role's `model`, `effort`, or `agent`, toggling `enableMultiAgent`, or adjusting `runner` timeouts) while an `sdw-run` or `sdw-batch` execution is paused or advancing between steps. Today, isolated task worktrees reflect committed `HEAD`'s `.sdw/config.json`, `loadProjectConfig` and `sdw_config.loadConfig` silently swallow invalid JSON and fall back to defaults, `resolveDispatchConfig` refreshes only `activeProfile`/`profiles`/`llmConfig`/`availableModels` (omitting `enableMultiAgent` and `runner`, and skipping Step 8 and `task finish` post-task gate entry), and `sdw-batch` loads `.sdw/config.json` once at queue start rather than reloading and validating between items.

**Goal:** Ensure `sdw-run` and `sdw-batch` re-read and validate `.sdw/config.json` from the primary project root at each workflow step and dispatch boundary, applying updated role bindings and reloadable runtime settings from the next step or dispatch without aborting in-flight work.

**Why:** When a developer updates a role model, profile, or multi-agent setting mid-run, waiting for a commit or restarting the run wastes time and risks silently running the wrong binding or falling back to defaults on a typo. Re-reading and validating the primary checkout's `.sdw/config.json` at every boundary gives predictable, live-configurable execution while preserving creation-time locked run and batch snapshots (`state.mode`, `state.verification`, `state.dag`, and batch `policy.acLimit`, `policy.targetFileLimit`, `policy.loop`).

**User-visible change:** At each step and dispatch boundary (`task next`, `task finish` post-task gate entry, Step 5 judge dispatch, Step 7 reviewer and fixer dispatch, Step 8 ship entry, and `sdw-batch` item boundaries), the orchestrator reloads `.sdw/config.json` from the primary project root, validates JSON syntax, schema, and model/harness/agent compatibility before dispatching, emits a single-line notice naming changed keys or roles only when the effective reloadable config changed since the previous boundary, and fails closed with exit code `1` and a clear diagnostic if the updated file is invalid.

**Scope:** Add a deterministic primary-root config-reload helper in `skills/sdw-run/scripts/` that resolves the primary `{projectRoot}` (never an isolated task worktree's committed `HEAD` copy), validates `.sdw/config.json` strictly without swallowing syntax errors, computes a canonical digest and compact reloadable-key summary persisted in run state (`lastConfigDigest`), updates effective reloadable keys (`activeProfile`, `profiles`, `llmConfig`, `enableMultiAgent`, `runner`) for subsequent envelopes and boundaries in `sdw-run` and `sdw-batch`, emits a one-line notice on change, and leaves locked snapshot invariants untouched.

## Out of Scope

- Hot-reloading, interrupting, or killing already-running in-flight worker processes or mutating already-emitted envelopes.
- Mutating creation-time locked run or batch snapshots mid-run (`state.mode`, `state.verification`, `state.dag`, `manifest.policy.acLimit`, `manifest.policy.targetFileLimit`, `manifest.policy.loop`).
- Automatically editing or rewriting `.sdw/config.json` values during workflow execution.
- Shelling out to external model-catalog discovery CLIs on every step boundary when no local catalog is configured.

**Human-owned decisions:**
1. Reload from the primary project root at step and dispatch boundaries only; never interrupt in-flight workers.
2. Preserve existing locked creation-time snapshots (`state.mode`, `state.verification`, `state.dag`, and batch `policy.acLimit` / `policy.targetFileLimit` / `policy.loop`).
3. Fail closed with exit code `1` on invalid JSON, schema errors, or incompatible `(model, agent)` / `(activeProfile, harness)` edits instead of silently falling back to defaults or stale config.

## Implementation Plan

### Design Intent

Provide one deterministic primary-root config reload and validation helper invoked at every `sdw-run` step/dispatch boundary and `sdw-batch` item boundary so mid-run `.sdw/config.json` edits to reloadable keys (`activeProfile`, `profiles`, `llmConfig`, `enableMultiAgent`, `runner`) take effect starting on the very next boundary with observable one-line change reporting and fail-closed validation, while preserving in-flight workers and creation-time locked snapshots.

### Prior Work Sweep

Verified directly against the live repository:
- `skills/sdw-run/scripts/sdw_run.cjs`:
  - `loadProjectConfig(targetRoot, options)` wraps `sdw_config.loadConfig` in an empty `catch` and falls back to `JSON.parse` inside another empty `catch`, silently dropping syntax errors into built-in defaults.
  - `resolveDispatchConfig(targetRoot, options, baseConfig)` (from Spec `00184`) refreshes only `activeProfile`, `profiles`, `llmConfig`, and `availableModels` onto `baseConfig`. It does not refresh `enableMultiAgent` or `runner`, does not resolve a linked git worktree path back to the primary project root, does not perform strict JSON/schema validation, and does not persist a digest or emit a reload notice.
  - Boundary coverage gaps: `dispatchNextTask` (Step 4 `cmdTaskNext`), Step 5 judge dispatch (`cmdRun`), and Step 7 reviewer dispatch (`cmdRun`) call `resolveDispatchConfig` + `profileHarnessMismatches`, whereas `cmdTaskFinish` / `runTaskFinishUnlocked` (post-task gate entry), `cmdReviewSubmit` (Step 7 fixer dispatch), and Step 8 ship entry (`cmdRun`) reuse entry-time `loadProjectConfig` without a unified reload-and-validate boundary hook.
- `skills/sdw-config/scripts/sdw_config.cjs` & `skills/sdw-config/scripts/llm_config.cjs`:
  - `sdw_config.loadConfig(targetRoot, options)` silently swallows `JSON.parse` errors on `.sdw/config.json` and returns defaults.
  - `sdw_config.validateConfigSchema(parsedConfig, projectRoot)` validates schema rules (including `llmConfig`, `profiles`, `enableMultiAgent`, and `runner` timeouts) deterministically with no shell-out.
  - `llm_config.validateProfileHarnessCompatibility(config, harness, options)` and `llm_config.resolveDispatchChannel(config, role, options)` validate `(activeProfile, harness)` and multi-agent `(model, agent)` compatibility deterministically.
- `skills/sdw-run/scripts/state_manager.cjs`:
  - `createRunState` snapshots `mode`, `verification`, and `dag` at creation; no `lastConfigDigest` field exists yet. Because each `sdw-run` subcommand executes in a separate process, run state needs both `lastConfigDigest` and a compact sanitized reloadable-key baseline (or equivalent normalized summary) so the next process can compute exact `changedKeys` and `roleChanges`.
- `skills/sdw-batch/scripts/sdw_batch.cjs` & `skills/sdw-batch/scripts/batch_queue.cjs`:
  - `sdw_batch.cjs` `multiAgentPreflightForBatch` catches JSON parse errors silently and falls back to `{}`.
  - `batch_queue.cjs` calls `loadConfig(options.root)` once in `runBatch` and `resumeBatch` and passes that single `config` object through `executeQueue` without reloading or validating primary-root `.sdw/config.json` between queued items. `manifest.policy` already snapshots `turboBatch`, `turboBatchPresent`, `turboCli`, `acLimit`, `targetFileLimit`, and `loop`, and `resolveBatchTurboDecision` / `guardrailLimitsFromPolicy` read exclusively from `manifest.policy`.
- Test suite (`00434` corpus audit verified via `node skills/sdw-run/scripts/conformance_tests.cjs audit --check`):
  - Current top-level corpus: `87` files, `1,938` top-level `test()` calls (`52` legacy candidates, `0` unexplained), ceiling `100` files / `1,938` top-level `test()` calls.
  - Because top-level `test()` count is at the `1,938` ceiling, all new regression tests must be added as nested `await t.test(...)` blocks inside existing `async (t)` top-level tests in `tests/sdw_config.test.cjs`, `tests/sdw_run_dispatch.test.cjs`, and `tests/sdw_batch.test.cjs` (durable product contract tests; zero new files and zero new top-level `test()` calls).

### Ordered Steps

1. **Add primary-root config reload and validation helper**
   Create or extend the shared reload helper in `skills/sdw-run/scripts/` (wired into `sdw_run.cjs` and reusable by `batch_queue.cjs`) that:
   - Resolves the primary checkout root from `targetRoot` (if `targetRoot` is inside a linked git worktree such as `.sdw/worktrees/{runId}/{taskId}`, resolves the main worktree root via git common-dir inspection while leaving standalone `--sandbox` clones anchored to the clone's own root).
   - Reads `{primaryRoot}/.sdw/config.json` strictly (failing closed on malformed JSON or non-object root instead of swallowing parse errors), loads merged config via `sdw_config.loadConfig(primaryRoot, options)`, runs `sdw_config.validateConfigSchema(rawConfig, primaryRoot)`, and runs `llm_config.validateProfileHarnessCompatibility(reloadedConfig, harness, roleOpts)` (plus `resolveDispatchChannel` check for the active dispatch role when `enableMultiAgent === true`).
   - Computes a canonical SHA-256 `digest` over the reloadable subset (`activeProfile`, `profiles`, `llmConfig`, `enableMultiAgent`, `runner`, plus effective per-role bindings), diffs against the prior persisted reloadable baseline/digest when present, and returns `{ ok, config, primaryRoot, digest, reloadableSnapshot, changed, changedKeys, roleChanges, errors }`.
   - Done when: mutating `.sdw/config.json` in the primary root returns `{ ok: true, changed: true }` with accurate `changedKeys`/`roleChanges` even when called with a task worktree path; unchanged files return `{ ok: true, changed: false }`; invalid JSON, schema errors, or incompatible `(model, agent)`/`(activeProfile, harness)` bindings return `{ ok: false, errors }`.

2. **Wire boundary reload and digest tracking into `sdw-run`**
   Update `skills/sdw-run/scripts/state_manager.cjs` and `skills/sdw-run/scripts/sdw_run.cjs` to:
   - Persist `lastConfigDigest` (and compact sanitized reloadable-key baseline) on run state at run creation and whenever a boundary reload detects a change, treating legacy run states without `lastConfigDigest` as establishing the baseline silently on first reload.
   - Invoke the boundary reload helper before execution/dispatch at:
     1. Step 4 `task next` (`cmdTaskNext` / `dispatchNextTask`, checking the ready task's resolved role)
     2. Step 4 `task finish` post-task verification gate entry (`runTaskFinishUnlocked` before `runVerificationGates`, preserving the locked `state.verification` snapshot)
     3. Step 5 judge dispatch (`cmdRun`, role `judge`)
     4. Step 7 reviewer dispatch (`cmdRun`, role `reviewer`) and fixer dispatch (`cmdReviewSubmit`, role `fixer`)
     5. Step 8 ship entry (`cmdRun` before pre-PR gates / `sdw-ship-pr` delegation, role `ship`)
   - Refresh reloadable fields (`activeProfile`, `profiles`, `llmConfig`, `availableModels`, `enableMultiAgent`, `runner`) onto the boundary config object while keeping creation-time locked snapshots (`state.mode`, `state.verification`, `state.dag`) untouched.
   - Emit `[sdw-run] config.json reloaded (changed: <keys/roles>).` on stdout only when `changed === true`; emit nothing when unchanged.
   - On reload/validation failure, print a clear error naming the failing syntax/schema/compatibility reason and exit with code `1` without dispatching a worker, writing prompts, or mutating the active/in-flight task state.
   - Done when: mid-run primary-root edits to `activeProfile`, `profiles`, `llmConfig`, `enableMultiAgent`, or `runner` appear in the very next emitted envelope (`task next`, Step 5 judge, Step 7 reviewer/fixer) or Step 8 / post-task boundary; unchanged boundaries emit no reload notice; invalid edits exit `1` without dispatch; locked snapshots stay unchanged.

3. **Wire primary-root reload and validation into `sdw-batch` item boundaries**
   Update `skills/sdw-batch/scripts/sdw_batch.cjs` (`multiAgentPreflightForBatch`) and `skills/sdw-batch/scripts/batch_queue.cjs` (`executeQueue`) to reload and validate primary-root `.sdw/config.json` before delegating each queued item (and fail closed on invalid JSON or incompatible config rather than falling back to `{}`), emit a one-line reload notice when reloadable settings changed between items, and preserve snapshotted `manifest.policy` fields (`acLimit`, `targetFileLimit`, `loop`, `turboBatch`, `turboBatchPresent`, `turboCli`) untouched.
   - Done when: editing `.sdw/config.json` between queued batch items applies the updated role/multi-agent/runner config to the next delegated item and fails closed on invalid edits while `manifest.policy.acLimit`, `manifest.policy.targetFileLimit`, and `manifest.policy.loop` remain unchanged.

4. **Add nested regression tests and update protocol documentation**
   Add durable product-contract regression tests as nested `await t.test(...)` blocks inside existing `async (t)` top-level tests in `tests/sdw_config.test.cjs`, `tests/sdw_run_dispatch.test.cjs`, and `tests/sdw_batch.test.cjs` (keeping corpus at `87` files / `1,938` top-level `test()` calls, within the `100` / `1,938` `00434` ceiling), covering reload-on-change notice + digest persistence, silent no-op when unchanged, fail-closed invalid JSON and incompatible `(model, agent)`/`(activeProfile, harness)` edits plus recovery after fixing, primary-root resolution under `useWorktrees: true`, locked-snapshot preservation (`state.mode`, `state.verification`, `state.dag`, batch `policy.*`), legacy state compatibility without `lastConfigDigest`, and `sdw-batch` item-boundary reload. Document the step-boundary reload contract and locked snapshots in `skills/sdw-run/references/orchestrator_protocol.md`.
   - Done when: targeted tests, `node skills/sdw-run/scripts/conformance_tests.cjs audit --check`, and `npm test` all exit `0`.

### Exact files and symbols

- `skills/sdw-run/scripts/sdw_run.cjs`: `loadProjectConfig`, `resolveDispatchConfig`, boundary reload helper (primary-root resolution, strict JSON + schema + compatibility validation, reloadable digest/diff, notice formatting), `cmdRun` (Step 5 judge dispatch, Step 7 reviewer dispatch, Step 8 ship entry), `cmdTaskNext` / `dispatchNextTask`, `runTaskFinishUnlocked` (post-task gate entry), `cmdReviewSubmit` (Step 7 fixer dispatch).
- `skills/sdw-run/scripts/state_manager.cjs`: `createRunState`, `saveRunState` (persist `lastConfigDigest` and compact sanitized reloadable-key baseline while keeping `mode`, `verification`, and `dag` locked).
- `skills/sdw-batch/scripts/sdw_batch.cjs`: `multiAgentPreflightForBatch` (strict primary-root JSON read instead of silent `{}` fallback).
- `skills/sdw-batch/scripts/batch_queue.cjs`: `loadConfig`, `executeQueue` (primary-root reload, validation, digest/notice tracking at each item boundary while keeping `manifest.policy` snapshots immutable).
- `skills/sdw-run/references/orchestrator_protocol.md`: document primary-root boundary reload, one-line change notice, fail-closed validation, and locked snapshots.
- `tests/sdw_config.test.cjs`, `tests/sdw_run_dispatch.test.cjs`, `tests/sdw_batch.test.cjs`: nested `await t.test(...)` regression assertions inside existing `async (t)` top-level tests (no new test files, no new top-level `test()` calls; `00434` corpus remains `87` files / `1,938` top-level `test()` calls).

## Acceptance Criteria

- AC1: When `task next`, `task finish` post-task gate entry, Step 5 judge dispatch, Step 7 reviewer or fixer dispatch, or Step 8 ship entry executes, the system shall re-read `.sdw/config.json` from the primary project root rather than a task worktree copy and apply updated reloadable keys (`activeProfile`, `profiles`, `llmConfig`, `enableMultiAgent`, `runner`) to the next emitted envelope or gate execution.
- AC2: When the reloaded primary-root `.sdw/config.json` differs from the previously recorded config digest in run state, the system shall emit a single-line notice naming the changed keys or roles and persist the updated digest in run state.
- AC3: While the reloaded primary-root `.sdw/config.json` matches the previously recorded config digest in run state, the system shall emit no reload notice and leave the persisted digest unchanged.
- AC4: If the edited primary-root `.sdw/config.json` contains invalid JSON, fails schema validation, or fails `sdw-config` model/harness/agent compatibility checks at a step or batch boundary, then the system shall fail closed with exit code `1` naming the error without dispatching a worker or mutating the in-flight task.
- AC5: While reloading `.sdw/config.json` mid-run or mid-batch, the system shall preserve creation-time locked snapshots (`state.mode`, `state.verification`, `state.dag`, and batch `policy.acLimit`, `policy.targetFileLimit`, `policy.loop`) and leave already-running worker processes untouched.
- AC6: When `sdw-batch` advances to delegate the next queued specification item, the system shall reload and validate primary-root `.sdw/config.json` before delegation so updated reloadable settings apply to the next item while preserving snapshotted batch manifest policy limits.

## Invariants & Edge Cases

- Producers: developer edits to primary `{projectRoot}/.sdw/config.json`, boundary reload helper writing `lastConfigDigest` (and compact sanitized reloadable-key baseline) to run state or batch manifest (AC1, AC2, AC6).
- Consumers: `sdw_run.cjs` (`cmdTaskNext` / `dispatchNextTask`, `runTaskFinishUnlocked` post-task gates, Step 5 judge dispatch, Step 7 reviewer/fixer dispatch, Step 8 ship entry), `batch_queue.cjs` (`executeQueue` item boundaries), `sdw_runner.cjs` (multi-agent dispatch commands using `enableMultiAgent` and `runner`) (AC1, AC6).
- Ordering keys: primary-root reload and validation execute before role/model resolution, prompt writing, envelope emission, or child delegation at every boundary, so emitted envelopes and delegated items always reflect the latest valid config (AC1, AC2, AC4, AC6).
- Legacy data: existing run states or batch manifests created before this feature that lack `lastConfigDigest` establish their baseline digest on first reload without failing, spamming a spurious change notice, or requiring state schema migration (AC2, AC3, AC5).
- Worktree and sandbox isolation: linked git worktrees under `.sdw/worktrees/{runId}/{taskId}` check out committed `HEAD`, so primary-root resolution via git common-dir always reads the primary checkout's `.sdw/config.json`; standalone `--sandbox` clones have their own `.git` directory and `.sdw/sandbox/.sandbox-marker.json`, so sandboxed runs stay fenced to the sandbox clone's `.sdw/config.json` (AC1).
- Multi-attempt and failure recovery: after a boundary reload fails closed due to invalid JSON, schema error, or incompatible `(model, agent)` binding, fixing `.sdw/config.json` and re-running `task next`, `resume`, `review submit`, or `sdw-batch resume` succeeds without losing run state, corrupting in-flight tasks, or requiring a restart (AC4).
- Locked-snapshot protection: mid-run or mid-batch edits to `turboGuardrailMaxAcs`, `turboGuardrailMaxTargetFiles`, `verification.testScope`, `dag.*`, or `turboBatch` never rewrite an active run's `state.mode`, `state.verification`, `state.dag` or an active batch's `manifest.policy.acLimit`, `manifest.policy.targetFileLimit`, `manifest.policy.loop` (AC5, AC6).
- Test-suite classification and `00434` corpus ceiling: all added tests validate durable external contracts and live as nested `await t.test(...)` blocks inside existing `tests/sdw_config.test.cjs`, `tests/sdw_run_dispatch.test.cjs`, and `tests/sdw_batch.test.cjs` top-level `async (t)` tests, keeping the corpus at `87` files and `1,938` top-level `test()` calls (`52` legacy candidates, `0` unexplained), within the `100` files / `1,938` `test()` ceiling (AC1, AC2, AC3, AC4, AC5, AC6).

### Negative scenarios

- Editing `activeProfile`, `llmConfig.test`, `enableMultiAgent`, or `runner.idleTimeoutMs` in primary `.sdw/config.json` while `useWorktrees: true` must not be ignored by reading the task worktree's committed `HEAD` copy (AC1).
- Leaving `.sdw/config.json` unchanged between two consecutive step or batch boundaries must not emit reload notices or rewrite `lastConfigDigest` (AC3).
- Saving malformed JSON in `.sdw/config.json` mid-run or mid-batch must fail closed at the next boundary with exit code `1` naming the parse error and must not silently fall back to defaults or dispatch a worker (AC4).
- Saving a schema-invalid `runner` timeout or an incompatible `(model, agent)` / `(activeProfile, harness)` binding mid-run or mid-batch must fail closed at the next boundary with exit code `1` before writing prompts or dispatching the broken binding (AC4).
- Editing `.sdw/config.json` while a worker task is already in flight must not kill, restart, or mutate the in-flight worker or its already-emitted envelope (AC5).
- Changing `verification.testScope`, `dag.maxUnits`, `turboGuardrailMaxAcs`, or `turboGuardrailMaxTargetFiles` mid-run or mid-batch must not mutate the active run's locked snapshots (`state.mode`, `state.verification`, `state.dag`) or the batch manifest's locked `policy.acLimit`, `policy.targetFileLimit`, and `policy.loop` (AC5, AC6).

### Validation commands

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00572-us-572-feat-sdw-run-sdw-batch-reload-sd.md`
- `node skills/sdw-rules/scripts/sdw_rules.cjs audit-spec .sdw/specs/00572-us-572-feat-sdw-run-sdw-batch-reload-sd.md`
- `node --test tests/sdw_config.test.cjs tests/sdw_run_dispatch.test.cjs tests/sdw_batch.test.cjs`
- `node skills/sdw-run/scripts/conformance_tests.cjs audit --check`
- `npm test`

## Memory Reconciliation

- Consulted: `node skills/sdw-memory/scripts/sdw_memory.cjs query "00572 config reload step boundary sdw-run sdw-batch" --backend auto` returned 5 hints (`constitution`: `.sdw/specs/constitution/area-sdw-batch.md` describing `sdw-batch` policy snapshots and delegation boundaries; `history`: Step 7 fix briefs from specs `00094` dispatch envelopes and `00095` `sdw-batch` PR convergence; `traps`: `ship-pr-needs-gh-json-checks`; `spec-memo`: 0 hints). Also reviewed implemented prior Spec `00184` (`resolveDispatchConfig` per-dispatch `llmConfig` resolution).
- Fixed by this spec: n/a because no open trap or defect in the queried memory entries is caused by stale boundary config reload (`00184` already superseded the historical `llmconfig-drift-during-run-unowned-writer` trap; this spec extends per-dispatch reload to primary-root resolution, `enableMultiAgent`/`runner`, strict fail-closed validation, change notices, and `sdw-batch` item boundaries).
- Not fixed: `ship-pr-needs-gh-json-checks` (`gh >= 2.60` CLI requirement) and `sdw-batch` PR convergence history (`00095`) are unrelated to `.sdw/config.json` boundary reloading and stay unchanged.
