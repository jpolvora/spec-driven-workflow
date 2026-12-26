---
id: "411"
slug: 00411-us-411-add-sdw-runner-cjs-per-role-cli
title: "Add sdw_runner.cjs per-role CLI dispatcher for sdw-run, sdw-batch, and sdw-yolo"
source: github
sourceIssue: 411
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/411
type: feature
status: implemented
specDate: 2026-12-26
---
# Add sdw_runner.cjs per-role CLI dispatcher for sdw-run, sdw-batch, and sdw-yolo

**Goal:** Introduce `skills/sdw-run/scripts/sdw_runner.cjs`, a per-role CLI subprocess dispatcher that enables multi-agent execution when `"enableMultiAgent": true` (building on #410), so the current host orchestrator delegates each dispatched role envelope to its configured external CLI (`opencode`, `agy`, `dsh`, `claude`, `agent`, `muse`) with worktree-safe `cwd` and state-anchored prompt/evidence contracts.

**Why:** With #410 adding `enableMultiAgent` and per-role `agent` configuration, SDW needs an executable bridge that turns a single dispatch envelope into a real external CLI subprocess call using `harness_adapters.cjs`. Keeping `sdw_runner.cjs` as a per-role dispatcher preserves the existing host pause/resume loop, naturally supports parallel DAG worktree waves via concurrent invocations, and avoids duplicating orchestration state.

**User-visible change:** When `enableMultiAgent` is `false` (default), `sdw_runner.cjs` is skipped and existing host-native subagent dispatch stays unchanged. When `enableMultiAgent` is `true`, `sdw-run` (all 8 worker roles), `sdw-batch` (delegated runs), and `sdw-yolo` (post-confirmation execution using the `implement` role's `agent`/`model`/`effort`) verify all required role CLIs at pre-flight and dispatch each role envelope through `sdw_runner.cjs`.

**Scope:** Create `skills/sdw-run/scripts/sdw_runner.cjs`, wire `enableMultiAgent` pre-flight CLI checks and dispatch envelope instructions in `skills/sdw-run/`, `skills/sdw-batch/`, and `skills/sdw-yolo/`, update skill docs and `docs/index.html` (via `scripts/build-site.cjs`), and add unit/integration tests with fake CLI binaries.

**Out of scope:** Config schema changes and `orch` removal (covered in prerequisite #410), autonomous full-pipeline loop replacement, or creating a separate top-level skill directory.

**Human-owned decisions:** Settled during grilling: (1) per-role dispatcher only—host keeps driving the pause/resume loop; (2) lives at `skills/sdw-run/scripts/sdw_runner.cjs` reusing `harness_adapters.cjs`; (3) pre-flight fails fast before creating branches or worktrees if any required role CLI is missing/unrunnable; (4) handles one envelope per invocation (naturally supporting parallel worktree waves when invoked concurrently); (5) `sdw-yolo` also dispatches through `sdw_runner.cjs` using the `implement` role after explicit plan confirmation.

## Implementation Plan

### Ordered Steps

1. Create `skills/sdw-run/scripts/sdw_runner.cjs` (Node.js 22+ stdlib only, zero runtime dependencies) accepting one dispatch envelope per call (`--role`, `--agent`, `--model`, `--effort`, `--prompt`, `--cwd`, `--timeout`, `--json`) plus a `preflight` subcommand (`--roles <csv>` / `--root <dir>`) that checks each required role's resolved `agent` CLI binary is on `PATH` and runnable.
   - Done when: `sdw_runner.cjs` builds the adapter command via `harness_adapters.cjs`, spawns the child process with sanitized env (`worker_environment.cjs`), `cwd` set to the task worktree or project root, anchored prompt/evidence paths in `{stateDir}`, enforces `--timeout`, and emits structured JSON status/exit/stderr output.

2. Wire `enableMultiAgent` pre-flight and dispatch envelope rendering in `skills/sdw-run/scripts/sdw_run.cjs` (and `implementation_runner.cjs` / `review_runner.cjs` / `score_evaluator.cjs`):
   - While `enableMultiAgent` is `false`, skip `sdw_runner.cjs` and keep current host-native subagent dispatch byte-compatible.
   - When `enableMultiAgent` is `true`, run `sdw_runner.cjs` pre-flight before creating any feature branch or worktree; emit the exact `node skills/sdw-run/scripts/sdw_runner.cjs dispatch ...` command in every role dispatch envelope (`implement`, `test`, `judge`, `reviewer`, `fixer`, `ship`, `retro`, `refine`), preserving worktree `cwd` and primary-state evidence paths for sequential tasks and parallel DAG waves.
   - Done when: `sdw-run` fails fast before branching if a role CLI is missing, and emits `sdw_runner.cjs` dispatch commands when pre-flight passes.

3. Wire `skills/sdw-batch/scripts/sdw_batch.cjs` and `skills/sdw-yolo/scripts/sdw_yolo.cjs` (plus `skills/sdw-yolo/SKILL.md`):
   - `sdw-batch` propagates `enableMultiAgent` pre-flight before delegating queued specs so a missing CLI halts cleanly before mutating git state.
   - `sdw-yolo`, when `enableMultiAgent` is `true`, discloses the resolved `implement` role's `agent`/`model`/`effort` in its confirmation plan and executes via `sdw_runner.cjs` only after explicit user confirmation.
   - Done when: `sdw-yolo` plan output remains zero-write before confirmation and routes execution through `sdw_runner.cjs` when `enableMultiAgent: true`.

4. Add tests (`tests/sdw_runner.test.cjs` plus integration assertions in `sdw_run` / `sdw_yolo` tests) using temporary fake CLI shims to verify multi-agent dispatch (`implement` → fake `opencode`, `test` → fake `agy`), worktree `cwd` propagation, pre-flight fail-fast with zero branches/worktrees created, timeout handling, and `enableMultiAgent: false` pass-through; update docs and regenerate `docs/index.html` with `node scripts/build-site.cjs`.
   - Done when: `sdw-rules doctor`, `verify_skills.cjs verify`, site tests, and `npm test` pass with exit code `0`.

### Exact Files and Symbols

- `skills/sdw-run/scripts/sdw_runner.cjs` (new: `runPreflight`, `dispatchEnvelope`, `runCli`)
- `skills/sdw-run/scripts/harness_adapters.cjs` (reused adapter registry and CLI builders)
- `skills/sdw-run/scripts/worker_environment.cjs` (reused sanitized child env)
- `skills/sdw-run/scripts/sdw_run.cjs`, `skills/sdw-run/scripts/implementation_runner.cjs`, `skills/sdw-run/scripts/review_runner.cjs`, `skills/sdw-run/scripts/score_evaluator.cjs`
- `skills/sdw-batch/scripts/sdw_batch.cjs`
- `skills/sdw-yolo/scripts/sdw_yolo.cjs`, `skills/sdw-yolo/SKILL.md`
- `tests/sdw_runner.test.cjs` (new)
- `docs/index.html` (via `node scripts/build-site.cjs`)

### Prior Work Sweep

- Checked `skills/sdw-run/scripts/harness_adapters.cjs` (already defines `ADAPTER_REGISTRY` and CLI command templates for `agy`, `opencode`, `dsh`, `claude`, `cursor`, `muse`) and `skills/sdw-run/scripts/worker_environment.cjs` (sanitized worker env).
- Checked `skills/sdw-run/scripts/sdw_run.cjs`, `skills/sdw-batch/scripts/sdw_batch.cjs`, and `skills/sdw-yolo/scripts/sdw_yolo.cjs`; no `sdw_runner.cjs` dispatcher exists yet. Depends on spec 00410 (`enableMultiAgent` and per-role `agent`).

### Acceptance Criteria

- AC1: The system shall provide `skills/sdw-run/scripts/sdw_runner.cjs` using only Node.js built-ins to execute one role dispatch envelope per invocation against the role's configured `agent` CLI (`harness_adapters.cjs`) with explicit `--cwd`, anchored prompt/evidence paths, sanitized environment, and timeout enforcement.
- AC2: When `enableMultiAgent` is `false`, the system shall skip `sdw_runner.cjs` across `sdw-run`, `sdw-batch`, and `sdw-yolo`, preserving existing host-native subagent dispatch behavior unchanged.
- AC3: When `enableMultiAgent` is `true` and any required role's configured `agent` CLI binary is missing or unrunnable, the system shall fail fast at pre-flight with exit code `1` naming the role and missing CLI before creating any git branch, worktree, or state mutation.
- AC4: When `enableMultiAgent` is `true` and pre-flight succeeds, the system shall emit or invoke `sdw_runner.cjs` with each role's resolved `(agent, model, effort)` and target `cwd` across `sdw-run` (all 8 worker roles, sequential and parallel DAG worktrees), `sdw-batch`, and `sdw-yolo` (post-confirmation using the `implement` role).
- AC5: When `node skills/sdw-rules/scripts/sdw_rules.cjs doctor` and `node scripts/verify_skills.cjs verify` are run, the system shall pass with all `SKILL.md` files within line budgets and zero external runtime dependencies.

## Invariants & Edge Cases

- **Prerequisite:** Depends on #410 (`enableMultiAgent`, per-role `agent`, and `orch` removal in config/schema).
- **Producers & consumers:** `skills/sdw-run/scripts/sdw_run.cjs`, `sdw_batch.cjs`, and `sdw_yolo.cjs` produce dispatch envelopes consumed by `skills/sdw-run/scripts/sdw_runner.cjs`, which reuses `harness_adapters.cjs` and `worker_environment.cjs`.
- **Ordering keys:** Each `sdw_runner.cjs` invocation handles a single envelope independently; task/wave ordering remains owned by `dag_planner.cjs` and `sdw_run.cjs` run state.
- **Worktree & state anchoring:** When `useWorktrees: true` (including parallel DAG waves), `--cwd` points to the task's linked worktree while `--prompt` and evidence paths stay anchored to primary `{stateDir}` (preserving spec 00389).
- **Safe process spawning:** Child processes are spawned via `spawn`/`spawnSync` argument arrays without unsafe shell interpolation of untrusted prompt content; secrets and `NODE_TEST_CONTEXT` are handled via `worker_environment.cjs`.
- **Legacy data:** Existing single-agent run states (`enableMultiAgent: false`) resume without requiring `sdw_runner.cjs`.
- **Multi-attempt/failure-after-success sequences:** If a role CLI exits non-zero or times out, `sdw_runner.cjs` reports structured failure without marking the task finished or corrupting run state, allowing clean retry or abandon.

### Negative scenarios

- `enableMultiAgent: true` with `test.agent: "antigravity"` when `agy` is absent from `PATH` → pre-flight exits `1` before creating feature branch or worktree.
- `sdw_runner.cjs dispatch` given an unknown `--agent` or missing `--prompt` file → exits `1` with actionable stderr and spawns no child process.
- `sdw-yolo` with `enableMultiAgent: true` before user confirmation → prints the plan (showing target `agent`/`model`) with zero writes and spawns no CLI process.

### Validation commands

- `node --test tests/sdw_runner.test.cjs`
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`
- `node scripts/verify_skills.cjs verify`
- `node --test tests/sdw_site.test.cjs tests/sdw_site_interactions.test.cjs`
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>`

## Memory Reconciliation

- Consulted: n/a because this issue is filed directly from the maintainer's grilling session and read-only inspection of `skills/sdw-run/scripts/harness_adapters.cjs`.
- Fixed by this spec: n/a (newly authored issue awaiting implementation after #410).
- Not fixed: n/a.
