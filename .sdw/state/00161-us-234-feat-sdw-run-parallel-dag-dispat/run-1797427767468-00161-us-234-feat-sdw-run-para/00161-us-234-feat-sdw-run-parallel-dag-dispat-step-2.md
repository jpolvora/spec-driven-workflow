# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00161-us-234-feat-sdw-run-parallel-dag-dispat
- **Run ID:** run-1797427767468-00161-us-234-feat-sdw-run-para
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-16T13:29:37.439Z

## Harness Reload

- **Previous Slug:** 00168-us-251-feat-sdw-run-pre-flight-stalenes
- **Changed Files:**
  - `skills/sdw-batch/references/batch_protocol.md`
  - `skills/sdw-batch/scripts/batch_queue.cjs`
  - `skills/sdw-run/references/orchestrator_protocol.md`
  - `skills/sdw-run/scripts/sdw_run.cjs`
- **At Head:** 68f88516c98ffd8f9431afcce1fb919c3fa709cc

## Decision Gaps & Resolutions

| Dimension | Question | Resolution | Source |
|---|---|---|---|
| state_persistence | Where should session state be persisted across runs? | (Recommended) Persist to .sdw/state/{runId}.state.json | Recommended default |

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 3
- **Gaps Resolved:** 1

## Technical Blueprint

- **Architectural Approach:** Add parallel DAG dispatch to `sdw-run` Step 4: when the Step 3 plan proves a wave of tasks cannot affect each other, dispatch them concurrently to multiple subagents and join (integrate) all of their work before the next wave starts. The behavior is gated by a new top-level config key `enableParallelDAG` (boolean, default `false`); an absent or `false` key preserves today's sequential behavior exactly.
- **Test Plan:** `enableParallelDAG: "yes"` in config: `sdw-config check` exits non-zero naming `enableParallelDAG`, and no run starts.
- **Target Files:**
  - `skills/sdw-run/scripts/dag_planner.cjs`
  - `skills/sdw-run/scripts/state_manager.cjs`
  - `skills/sdw-run/scripts/sdw_run.cjs`
  - `skills/sdw-run/scripts/implementation_runner.cjs`
  - `skills/sdw-config/scripts/sdw_config.cjs`
  - `skills/sdw-config/references/config_spec.md`
  - `.sdw/config.json`
  - `skills/sdw-config/references/config.schema.json`
  - `.sdw/config.schema.json`
  - `.sdw/specs/index.specs.md`
  - `skills/sdw-run/SKILL.md`
  - `skills/sdw-run/references/orchestrator_protocol.md`
  - `docs/index.html`
  - `scripts/build-site.cjs`
  - `tests/sdw_site.test.cjs`
  - `tests/sdw_site_interactions.test.cjs`
  - `skills/sdw-rules/scripts/sdw_rules.cjs`
  - `skills/sdw-run/scripts/sandbox.cjs`
  - `skills/sdw-spec/scripts/validate_spec.cjs`
  - `.sdw/specs/00161-us-234-feat-sdw-run-parallel-dag-dispat.md`
  - `skills/sdw-memory/scripts/sdw_memory.cjs`

## Refined Spec Snapshot

```markdown
---
id: "234"
slug: 00161-us-234-feat-sdw-run-parallel-dag-dispat
title: "feat(sdw-run): parallel DAG dispatch of independent tasks behind enableParallelDAG (default false)"
source: github
sourceIssue: 234
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/234
type: feature
status: ready-to-implement
specDate: 2026-12-15
---
# Specification — feat(sdw-run): parallel DAG dispatch of independent tasks behind enableParallelDAG (default false)

## Part 1 — For humans

### Goal

Add parallel DAG dispatch to `sdw-run` Step 4: when the Step 3 plan proves a wave of tasks cannot affect each other, dispatch them concurrently to multiple subagents and join (integrate) all of their work before the next wave starts. The behavior is gated by a new top-level config key `enableParallelDAG` (boolean, default `false`); an absent or `false` key preserves today's sequential behavior exactly.

### Why

The DAG planner already computes wave levels and pairwise file disjointness, but those fields are record-only: `execMode` is hardcoded to `sequential`, every task carries `parallelizable: false`, and a `previousTaskId` chain makes each unit depend on the previous one. Step 4 in turn allows exactly one in-flight task. Making the proven independence executable removes the serial bottleneck for genuinely disjoint work without weakening determinism, isolation, or the checkpoint guarantees that already protect accepted task work.

### User-visible change

- Two new config keys: `enableParallelDAG` (boolean, default `false`) and `parallelDagMinAcs` (integer, default `6`, the small-work threshold).
- With the feature enabled, `task next` emits one dispatch envelope per co-dispatchable task in a wave; the host spawns one subagent per envelope, each working in its own git worktree, and the orchestrator integrates each accepted task by serialized cherry-pick before the next wave.
- When parallel dispatch cannot happen, the run announces a named fallback reason (`small-work`, `sandbox`, `turbo`, `no-worktrees`, `no-git`, `worktree-creation-failed`) on the console, `dag preview` (text and `--json`), the Step 3 artifact, `status`, and the next dispatch output.
- `dag preview` reports the resolved `execMode`, waves, per-task `parallelizable` flags, and any fallback reason; `status` shows the active task set instead of a single task.

### Scope

In scope: independence calculation and `execMode` in `skills/sdw-run/scripts/dag_planner.cjs`; the dispatch record and active-task set in `skills/sdw-run/scripts/state_manager.cjs`; `dispatchNextTask`, `task finish`, `task abandon`, `resume`, `status`, dry-run, and `dag preview` in `skills/sdw-run/scripts/sdw_run.cjs`; per-task worktrees for parallel subagent dispatch reusing `skills/sdw-run/scripts/implementation_runner.cjs` integration; sandbox and turbo sequential forcing; config plumbing in `skills/sdw-config/scripts/sdw_config.cjs`, both `config.schema.json` copies, `skills/sdw-config/references/config_spec.md`, and `.sdw/config.json`; the matching documentation sync.

### Out of scope

| Feature | Reason |
|---------|--------|
| Parallelism across specifications (`sdw-batch`, sandbox parallel sessions) | Already shipped; multi-promote joins sequentially. This specification is parallelism inside one specification's DAG. |
| Raising the five-unit DAG cap | Wave size stays the only concurrency bound; no new knob. |
| Parallel command mode | Concurrent subprocesses are a separate harness surface; command mode stays sequential in this delivery. |
| Parallel judge/review steps | Outside Step 4 dispatch. |
| Unsynchronized primary-tree checkpoint commits | Worktrees are the isolation mechanism for concurrent tasks. |

### Human-owned decisions

- `enableParallelDAG` is a top-level boolean that defaults to `false`; an absent key reads as `false`. Source: issue #234.
- Worktrees are required for parallel DAG work (`parallel-dag-requires-worktrees`, vault decision, 2026-12-15): when worktrees are unavailable for any reason, or creation fails, the run falls back to sequential dispatch with a user-visible reason on every surface that reports the plan; parallel tasks run inside their own worktrees, with the primary tree reserved for sequential dispatch.
- Small-work threshold (`parallel-dag-small-work-threshold`, vault decision, 2026-12-15): `parallelDagMinAcs` (default `6`) is the minimum acceptance-criteria count; below it the planner skips parallel calculation entirely and plans sequentially.
- Sandbox runs stay sequential (`parallel-dag-sandbox-sequential`, vault decision, 2026-12-15): `--sandbox` skips parallel DAG regardless of `enableParallelDAG`.
- Still open: the maximum concurrent wave size (the issue recommends the existing five-unit cap with no new knob) and the recorded-state field name plus its `dag preview` rendering (an implementation detail with no behavior change). No maintainer decision is recorded for either.

### Prior Work Sweep

Cross-references in this repository: `skills/sdw-run/scripts/dag_planner.cjs` (complexity-gated DAG planning, spec 00097, including the recorded disjointness pairs), `skills/sdw-run/scripts/sdw_run.cjs` (subagent dispatch, spec 028; AC52 keeps subagent mode in the primary tree), `skills/sdw-run/scripts/implementation_runner.cjs` (command-mode worktree creation, cherry-pick integration, and conflict preservation, specs 00044/00063), and `skills/sdw-run/scripts/state_manager.cjs` (the Step 4 dispatch record). The sibling affected-test-selection work (spec 00152, issue #235) shares the delta and fallback plumbing but is an independent feature. No existing pull request implements parallel DAG dispatch; every mode is sequential today.

## Part 2 — For the implementing agent

### Evidence (verified in this repository, 2026-12-15)

- `skills/sdw-run/scripts/dag_planner.cjs` `generateDagPlan`: the `previousTaskId` chain wires each unit to the previous one (lines 407, 425, 453, 466, 473); every task records `parallelizable: false` (424, 444, 465); standard-complexity units share the full production file list (389-390) while complex units slice it disjointly (380-386); `fileDisjointness` (497-501) and task-level `taskFileDisjointness` (512-516) are computed but record-only; `execMode: 'sequential'` is hardcoded (520); wave `levels` are already produced (523).
- `skills/sdw-run/scripts/sdw_run.cjs` `dispatchNextTask` (3911): a second dispatch is rejected while `dispatch.activeTaskId` is set (3918-3924); a ready task is assigned to that single field (3982); subagent dispatch returns one envelope and pauses with exit 4 (2184-2193).
- `skills/sdw-run/scripts/state_manager.cjs` line 134 declares the Step 4 dispatch record as `{ activeTaskId, sequence, dispatchedAt, abandonments }`.
- Isolation and joining: subagent mode forcibly disables worktrees and uses the primary tree (2150-2155, AC52); command mode creates per-task worktrees (2198 onward, 2228) through `implementation_runner.cjs` `createTaskWorktree` (392-413) and integrates them with `integrateTaskWorktree` (622-673), where a cherry-pick conflict preserves the worktree (648-655). `task finish` writes the checkpoint commit and `sdw-checkpoint-{runId}-{taskId}` tag (4554-4584) and clears the active id (4587-4588); `task abandon` gates on that same single id (4182-4203).
- Sandbox isolation: `applySandboxIsolation` (1193-1202) sets `config.useWorktrees = false` (1200), so `--sandbox` already runs without worktrees inside its clone.
- Snapshot precedent: run mode locks at creation through `state.mode` (`runModeOf`, 635) and rejects a conflicting `--turbo` on resume (1795); verification settings are snapshotted and read back by `recordedVerificationOf` (644-655).
- Config precedent: `DEFAULT_CONFIG` carries `useWorktrees: false` and `turboBatch: 'off'` (535-536); `DEFAULT_SCHEMA` mirrors them (794-800); validation rejects wrong types (1422-1432); both `skills/sdw-config/references/config.schema.json` and `.sdw/config.schema.json` declare them (263-270); `config_spec.md` holds the schema snippet (162-170), the supported-properties table (337-338), and the default baseline (394-395); `.sdw/config.json` holds template values (43-44); `loadProjectConfig` in `sdw_run.cjs` (1082-1131) keeps a `useWorktrees` fallback (1114).
- Reporting surfaces: `dag preview` (4860-4928) prints `execMode`, per-task `parallelizable`, and `levels`; `status` prints the active task (5041-5048); `resume` re-emits the in-flight envelope (4738-4798).

### Ordered steps

1. **Config plumbing.** In `skills/sdw-config/scripts/sdw_config.cjs` add `enableParallelDAG: false` and `parallelDagMinAcs: 6` to `DEFAULT_CONFIG` (535) and `DEFAULT_SCHEMA` (794); validate that `enableParallelDAG` is a boolean and `parallelDagMinAcs` is a non-negative integer, naming the offending key (near the existing checks at 1422-1432). Mirror both keys and their defaults in `skills/sdw-config/references/config.schema.json` and `.sdw/config.schema.json` (263-270), in the schema snippet, supported-properties table, and default baseline of `skills/sdw-config/references/config_spec.md` (162-170, 337-338, 394-395), and in `.sdw/config.json` (43-44); add `enableParallelDAG: false` and `parallelDagMinAcs: 6` fallbacks to `loadProjectConfig` in `skills/sdw-run/scripts/sdw_run.cjs` (1082-1131).
   Done when: `node skills/sdw-config/scripts/sdw_config.cjs check` accepts the template config, rejects `enableParallelDAG: "yes"` and `parallelDagMinAcs: -1` (and `1.5`) naming each key, and an absent `parallelDagMinAcs` resolves to `6` at every read site.

2. **Planner independence.** In `skills/sdw-run/scripts/dag_planner.cjs` `generateDagPlan` (407-527) derive `execMode`, per-task `parallelizable`, and the wave membership from real dependencies plus task-level `targetFiles` disjointness, disjoint `coveredAcs`, no dependency between co-dispatched tasks, and no shared generated/index file (for example `.sdw/specs/index.specs.md`). Drop the artificial `previousTaskId` chain only where independence is proven; keep semantic ordering (foundation before integration) as a real dependency. Apply the small-work threshold from the resolved config value passed into the planner (never a literal `6`), and keep the five-unit cap.

   Done when: planner tests prove that below a configured non-default threshold (for example `parallelDagMinAcs: 3`) the plan is `execMode: sequential` with reason `small-work` and every task `parallelizable: false`; at exactly that threshold parallelism is evaluated; standard overlapping units stay sequential; complex disjoint units produce a wave with more than one `parallelizable` task; and a test/impl pair is never co-dispatchable.

3. **Dispatch state and envelopes.** In `skills/sdw-run/scripts/state_manager.cjs` (134) extend the dispatch record to an active-task set (list of task ids with per-task sequence and dispatch time), migrating a legacy single `activeTaskId` on read. In `dispatchNextTask` (`sdw_run.cjs` 3911) emit one envelope per co-dispatchable task in the ready wave when the resolved mode is parallel, keep rejecting a new wave while the current wave is active, and make `task finish` accept any task in the active set, `task abandon` release only the named task, and `resume`/`status` render the whole set.

   Done when: state tests show a legacy `activeTaskId` migrates on read, a disjoint wave dispatches N envelopes, each finishes in turn, abandoning one leaves the others active, a second wave dispatch is rejected until the join point, and `resume` re-emits every in-flight envelope.

4. **Worktree isolation, joining, and fallbacks.** For parallel subagent dispatch, create each task's worktree under `.sdw/worktrees/{runId}/{taskId}` (narrowly lifting the command-mode-only rule for this mode), let the subagent work and commit there, and at `task finish` integrate by cherry-pick in deterministic task order, one integration at a time, keeping the existing per-task checkpoint commit and tag. A conflict halts with exit 1, preserves the worktree, and creates no checkpoint for the conflicted task. Record the effective worktree decision at run creation with source `parallel-dag`; when it cannot be met (`--no-worktrees`, sandbox, turbo, non-git workspace) or worktree creation fails, fall back to sequential dispatch and surface the named reason on the console (run and dry-run), `dag preview` text and `--json` `fallbackReason`, the Step 3 artifact, `status`, and the next dispatch output. Sandbox runs dispatch sequentially with reason `sandbox`.

   Done when: a fixture run with two disjoint tasks creates two worktrees and integrates them in deterministic order; a conflict fixture exits 1, preserves the worktree, and leaves no checkpoint for that task; and each fallback cause appears on all named surfaces, with no parallel dispatch in the primary tree.

5. **Docs and site copy.** Update `skills/sdw-run/SKILL.md` Steps 3/4, `skills/sdw-run/references/orchestrator_protocol.md` sections 2/3/4/6, the `Worktree` term in `GLOSSARY.md`, `README.md`/`FEATURES.md`, and `docs/index.html` copy; regenerate the skills-data island with `node scripts/build-site.cjs` when claims change.
   Done when: documentation matches the delivered behavior and, when the site copy changed, `node scripts/build-site.cjs` was re-run and `tests/sdw_site.test.cjs` plus `tests/sdw_site_interactions.test.cjs` pass.

6. **Verification.** Run the full suite and the rules doctor, and add regression fixtures for config validation, turbo sequential execution, sandbox sequential execution, and worktree fallback.
   Done when: `npm test`, `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`, and the new fixtures all pass, including a turbo run with `enableParallelDAG: true` that executes its single synthetic task sequentially.

### Exact files and symbols

`skills/sdw-config/scripts/sdw_config.cjs` (`DEFAULT_CONFIG`, `DEFAULT_SCHEMA`, `validateConfig`), `skills/sdw-config/references/config.schema.json`, `.sdw/config.schema.json`, `skills/sdw-config/references/config_spec.md`, `.sdw/config.json`, `skills/sdw-run/scripts/sdw_run.cjs` (`loadProjectConfig`, `cmdRun` Step 3/4, `dispatchNextTask`, `getDispatchRecord`, `task finish`, `task abandon`, `resume`, `status`, `dag preview`, dry-run settings), `skills/sdw-run/scripts/dag_planner.cjs` (`generateDagPlan`, `parseAcceptanceCriteria`), `skills/sdw-run/scripts/state_manager.cjs` (Step 4 dispatch record), `skills/sdw-run/scripts/implementation_runner.cjs` (`createTaskWorktree`, `integrateTaskWorktree`, `renderTaskPrompt`), `skills/sdw-run/scripts/sandbox.cjs` (`applySandboxIsolation`), `skills/sdw-run/SKILL.md`, `skills/sdw-run/references/orchestrator_protocol.md`, `GLOSSARY.md`.

## Acceptance Criteria

- AC1: When `enableParallelDAG` is absent or `false`, the system shall dispatch exactly one task at a time with `execMode: sequential`, byte-identical to today.
- AC2: When `enableParallelDAG` holds a non-boolean value, the `sdw-config check` command shall fail naming the key.
- AC3: When `enableParallelDAG` is `true` and a wave holds tasks with pairwise disjoint files, the `task next` command shall emit one envelope per task in the wave, each bound to its own worktree.
- AC4: The system shall never co-dispatch tasks whose `targetFiles` overlap, whose dependencies relate them, or that form a test/impl pair.
- AC5: When `task finish` runs for a wave task, the system shall accept any active wave task, reject non-active ids, and serialize cherry-pick integration plus checkpoint tagging in deterministic order; a conflict shall halt preserving the worktree.
- AC6: When a turbo run records `enableParallelDAG: true`, the Step 4 dispatcher shall still execute the single synthetic task sequentially.
- AC7: When a run resumes, the system shall preserve the recorded parallel setting and any in-flight wave, and `dag preview --json` shall report resolved `execMode`, waves, and per-task `parallelizable` flags.
- AC8: When a run executes under `--sandbox` with `enableParallelDAG: true`, the Step 4 dispatcher shall dispatch sequentially (`execMode: sequential`, reason `sandbox`) exactly as when the key is `false`.
- AC9: When `enableParallelDAG` is `true` and no scope forbids worktrees, the run shall record worktrees effective with source `parallel-dag` and dispatch each parallel task inside its own worktree; parallel dispatch shall never occur in the primary tree.
- AC10: When `enableParallelDAG` is `true` but worktrees are not effective (explicit `--no-worktrees`, sandbox, turbo, non-git workspace) or worktree creation fails, the system shall fall back to sequential dispatch and name the fallback reason on the run/dry-run console, `dag preview` text and `--json`, the Step 3 artifact, `status`, and the next dispatch output.
- AC11: When `enableParallelDAG` is `true` and the spec has fewer ACs than resolved `parallelDagMinAcs` (default 6), the planner shall skip parallel calculation, record `execMode: sequential` with reason `small-work`, mark every task `parallelizable: false`, and announce the fallback on the AC10 surfaces; at the threshold it shall evaluate normally, and a changed `parallelDagMinAcs` shall move the boundary without code change.
- AC12: When `parallelDagMinAcs` holds a non-integer or negative value, the `sdw-config check` command shall fail naming the key; when the key is absent, the resolved threshold shall be 6.

## Invariants & Edge Cases

- Producers: `generateDagPlan` (`dag_planner.cjs`) is the only producer of `execMode`, per-task `parallelizable`, and wave `levels`; `dispatchNextTask` (`sdw_run.cjs`) is the only producer of the active-task set, dispatch envelopes, and the sequence counter; `task finish` is the only producer of the integrated commit, the checkpoint commit, and the `sdw-checkpoint-{runId}-{taskId}` tag; `applySandboxIsolation` produces the sandbox worktree-off decision; `sdw_config.cjs` produces the defaults and validation of both keys.
- Consumers: `cmdRun` Step 4 consumes the plan and dispatch record; `task finish`/`task abandon` consume the active set; `resume` and `status` consume the recorded snapshot and active set; `dag preview` and dry-run consume the resolved config directly because they create no run state; `implementation_runner.integrateTaskWorktree` consumes the worktree path and branch created for each parallel task. `sdw-batch` and sandbox parallel sessions are not consumers of this feature and stay unchanged.
- Ordering keys: wave membership orders by ascending planner `level`; tasks inside a wave integrate in the planner's deterministic task order (the order recorded in `levels`), one cherry-pick at a time; the dispatch `sequence` counter increments per dispatch event, and the checkpoint tag is keyed by `{runId}` and `{taskId}`. Ties cannot occur because task ids are unique within a run; stale entries are resolved against the current plan's task ids, and an active id no longer present in the plan is treated as abandoned with a recorded reason.
- Legacy data: run states written before this change carry a single string `dispatch.activeTaskId` and no parallel snapshot; on read they migrate to a one-element active set, and they read as `enableParallelDAG: false` (sequential) with the resolved config threshold, so resuming an old run never turns on parallel dispatch. Config files without the keys read `false` and `6`. Completed task records, evidence paths, checkpoint tags, and abandonment records keep their existing shape and meaning.
- Multi-attempt and failure-after-success sequences: an abandoned task returns to `pending` and may be re-dispatched while the rest of its wave stays active; a rejected finish (bad evidence, wrong id, or a dirty tree) leaves the task active for a retry; when an integration succeeds for one task and a later cherry-pick conflicts, the completed tasks keep their checkpoints and tags, the run halts with exit 1, and the conflicted worktree is preserved without a checkpoint; `resume` re-emits only in-flight envelopes and never re-integrates a completed task. Reading a plan, `dag preview`, and `status` is read-only.

## Negative scenarios

- `enableParallelDAG: "yes"` in config: `sdw-config check` exits non-zero naming `enableParallelDAG`, and no run starts.
- `parallelDagMinAcs: -1` or `1.5`: `sdw-config check` exits non-zero naming `parallelDagMinAcs`.
- `enableParallelDAG: true` with `--no-worktrees`: the run dispatches sequentially, creates no worktree, and prints fallback reason `no-worktrees` on the console, `dag preview`, the Step 3 artifact, `status`, and the next dispatch output.
- Worktree creation fails (for example a locked git index or non-git workspace): the run falls back to sequential dispatch with reason `worktree-creation-failed` (or `no-git`) and never dispatches parallel tasks in the primary tree.
- `enableParallelDAG: true` under `--sandbox`: `execMode: sequential` with reason `sandbox`, identical dispatch to `enableParallelDAG: false`.
- Overlapping `targetFiles` or a dependency between two otherwise ready tasks: the planner keeps them out of the same co-dispatch set and `task next` emits one envelope.
- `task finish --task <id>` for a task outside the active set: exit non-zero naming the active set; `task abandon --task <id>` for a non-active task: exit non-zero; a second wave dispatch before the join point: exit non-zero.
- Cherry-pick conflict during integration: exit 1, the conflicted task's worktree and branch are preserved, no checkpoint tag is written for it, and previously integrated tasks keep their checkpoints.

## Validation

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00161-us-234-feat-sdw-run-parallel-dag-dispat.md` exits 0.
- `npm test` (full suite passes, including the new planner, dispatch-state, config, turbo, sandbox, and worktree-fallback fixtures).
- `node skills/sdw-config/scripts/sdw_config.cjs check` against the template config and against invalid fixtures for both keys.
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor` exits 0.
- Fixture run: `dag preview --json` on a complex disjoint spec reports `execMode: parallel` with a multi-task wave; the same spec under `--sandbox` or `--no-worktrees` reports `execMode: sequential` with the named reason.

## Memory Reconciliation

- Consulted: the maintainer-supplied vault decision records for issue #234, `parallel-dag-sandbox-sequential`, `parallel-dag-requires-worktrees`, and `parallel-dag-small-work-threshold` (vault, 2026-12-15), alongside `node skills/sdw-memory/scripts/sdw_memory.cjs query "234 parallel DAG dispatch worktrees" --backend auto`, which returned constitution hints for `area-general.md` and `area-sdw-run.md`, history hints from prior DAG/dispatch runs, and no trap hints (`memory-traps: 0`).
- Fixed by this spec: n/a because no consulted trap describes a defect; the three consulted records are decisions this specification follows, not traps to fix.
- Not fixed: n/a because no consulted trap is in scope to fix; the parallel-DAG decisions are incorporated above and none is contradicted.

<!-- Decision Gate: [state_persistence] -> (Recommended) Persist to .sdw/state/{runId}.state.json -->
```

## Already-Satisfied Advisory

Non-blocking signals that this pending specification may already be satisfied by earlier work:

- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-general.md] area:general: general collects cross-cutting execution controls that no single sdw- skill token owns: branching, specification metadata, test discipline, quality evaluation, harness dispatch, and model configuration. Branching is configuration-driven: presets and lanes model trunk-based, Git Flow, and environment-lane repositories,
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-general.md] area:general: Prefix Feature --- --- 00027 LLM-Judge Conformance Scoring 00040 SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync 00041 Versioned spec files for creation, editing, and drift repair 00042 Reduce repeated full test suite runs during task implementation 00063 Orchestrator checkpoint commits
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: sdw-run executes exactly one specification through an eight-step, state-backed pipeline, from ingestion and refinement through implementation, scoring, delivery, review, and pull-request shipping. Step 1 resolves the project root, creates isolated run state under .sdw/state/{runId}.state.json , activates the configured
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Prefix Feature --- --- 00001 SDW Implement Orchestrator Skill 00004 Rename sdw-implement to sdw-orch (sdw-orchestrator) 00005 SDW Orchestrator Multi-Spec Batch Execution 00010 SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees 00013 SDW Orchestrator Refinement Step & Pre-
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-batch.md] area:sdw-batch: sdw-batch coordinates a queue of specifications by delegating each item to sdw-run as an independent single-specification run; the batch only queues, waits, and records outcomes. run <specPath...> validates every specification path before creating anything, then writes the queue manifest at .sdw/state/batch-{batchId}.j
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-batch.md] area:sdw-batch: Prefix Feature --- --- 00039 SDW Batch Skill — Multi-Spec Queue Delegating to Single sdw-orch Runs 00046 Unattended Batch Retro Follow-Up — Queued Specs From Retrospective Candidates 00095 fix: sdw-batch shall await pull-request convergence and merge before starting the next queued spec 00107 Retro RETRO-001: sdw-batch
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: sdw-spec owns the specification lifecycle: authoring, validation, registry synchronization, status transitions, import, archival, and drift repair. init bootstraps {specsDir}/index.specs.md ; list shows registered specifications with statuses and validation health; sync reconciles the registry against on-disk specifica
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: Prefix Feature --- --- 00002 SDW Spec Management Skill 00038 SDW Spec Drift Repair 00077 Bugfix Specification Type and Router Intent Support 00082 sdw-spec: index.specs.md round-trip corrupts rows when a spec title contains a pipe (parse ignores escaped pipes) 00131 sdw-spec import: synthesized acceptance criteria are
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-ship-pr.md] area:sdw-ship-pr: sdw-ship-pr owns the delivery tail: pre-PR verification gates, branch publishing, pull-request creation or reuse, check polling, review-thread convergence, and merge handoff. It runs standalone or as the sdw-run Step 8 delegate, carrying the active run id and specification slug into its gates and evidence. Pre-PR gates
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-ship-pr.md] area:sdw-ship-pr: Prefix Feature --- --- 00024 SDW Ship PR Skill — Standalone Delivery, SCM Submission, and Review Convergence 00050 sdw-ship-pr native pre-PR enforcement: gate shipping on run-state evidence and discovered consumer prepare obligations 00059 SDW Review Thread Fidelity — Full Thread Content in list-threads and the Fixer I
