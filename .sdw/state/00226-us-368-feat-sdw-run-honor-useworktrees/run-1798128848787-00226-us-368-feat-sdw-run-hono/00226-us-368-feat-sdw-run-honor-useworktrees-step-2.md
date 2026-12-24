# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00226-us-368-feat-sdw-run-honor-useworktrees
- **Run ID:** run-1798128848787-00226-us-368-feat-sdw-run-hono
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-24T16:14:53.811Z

## Harness Reload

- **Previous Slug:** 00216-us-342-feat-sdw-run-brainstorm-native-h
- **Changed Files:**
  - `skills/sdw-batch/scripts/batch_queue.cjs`
  - `skills/sdw-config/references/config.schema.json`
  - `skills/sdw-config/references/config_spec.md`
  - `skills/sdw-config/scripts/sdw_config.cjs`
  - `skills/sdw-run/references/orchestrator_protocol.md`
  - `skills/sdw-run/scripts/context_compaction.cjs`
  - `skills/sdw-run/scripts/sdw_run.cjs`
  - `skills/sdw-run/templates/context-response-contract.md`
- **At Head:** 0d0d0e6b0a6aecad5ca2404a019bb093f27f68db

## Decision Gaps & Resolutions

Clean check: all decision dimensions covered. No gaps required resolution.

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 4
- **Gaps Resolved:** 0

## Technical Blueprint

- **Architectural Approach:** Goal: Make `useWorktrees: true` (or explicit `--worktrees`) create and execute every dispatched task in its own isolated git worktree across every applicable `sdw-run` execution mode, while the primary checkout remains reserved for orchestration, serialized integration, and state so multiple agents can work in parallel without interfering or losing work.
- **Test Plan:** If sequential subagent, command, turbo, or second-pass dispatch runs in the primary tree while `useWorktrees` is true, then the mode-matrix worktree requirement fails verification.
- **Target Files:**
  - `skills/sdw-run/scripts/implementation_runner.cjs`
  - `skills/sdw-run/scripts/sdw_run.cjs`
  - `skills/sdw-run/references/orchestrator_protocol.md`
  - `skills/sdw-run/SKILL.md`
  - `tests/sdw_00161_parallel_dag_worktrees.test.cjs`
  - `tests/sdw_00161_parallel_dag_worktree_cleanup.test.cjs`
  - `tests/sdw_00161_parallel_dag_dispatch.test.cjs`
  - `tests/sdw_00161_parallel_dag_finish.test.cjs`
  - `tests/sdw_00161_parallel_dag_turbo.test.cjs`
  - `tests/sdw_branch_worktree.test.cjs`
  - `tests/sdw_run_dispatch.test.cjs`
  - `tests/sdw_run_implementation.test.cjs`
  - `tests/sdw_run_task_finish_error_surface.test.cjs`
  - `tests/sdw_run_refine.test.cjs`
  - `tests/sdw_sandbox.test.cjs`
  - `tests/sdw_run.test.cjs`
  - `skills/sdw-config/references/config_spec.md`
  - `.sdw/directory-structure.md`
  - `tests/sdw_worktrees_all_modes.test.cjs`
  - `docs/index.html`
  - `scripts/build-site.cjs`
  - `skills/sdw-run/scripts/state_manager.cjs`
  - `tests/sdw_site.test.cjs`
  - `tests/sdw_site_interactions.test.cjs`
  - `skills/sdw-spec/scripts/validate_spec.cjs`
  - `skills/sdw-config/scripts/sdw_config.cjs`
  - `skills/sdw-rules/scripts/sdw_rules.cjs`
  - `scripts/verify_skills.cjs`

## Refined Spec Snapshot

```markdown
---
id: "368"
slug: 00226-us-368-feat-sdw-run-honor-useworktrees
title: "feat(sdw-run): honor useWorktrees in every run mode with safe per-task worktree isolation"
source: github
sourceIssue: 368
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/368
type: feature
status: ready-to-implement
specDate: 2026-12-24
---
# feat(sdw-run): honor useWorktrees in every run mode with safe per-task worktree isolation

Goal: Make `useWorktrees: true` (or explicit `--worktrees`) create and execute every dispatched task in its own isolated git worktree across every applicable `sdw-run` execution mode, while the primary checkout remains reserved for orchestration, serialized integration, and state so multiple agents can work in parallel without interfering or losing work.

Why: Today `useWorktrees` is honored only in command mode and parallel-DAG subagent dispatch. Sequential subagent dispatch explicitly skips worktrees (`worktreeSkipReason: "subagent mode uses the primary working tree..."`), single/low-complexity plans and turbo skip them, sandbox disables them, and a `worktreeDecision` can record `effective: true` while no worktree is created or used. Multiple agents sharing one checkout can overwrite unowned changes, and worktree creation, integration, cleanup, and concurrent `task finish` calls lack one unified lease model and lock, creating risks of stale directories, orphaned branches, silent primary-tree fallback, and lost or conflicted work.

User-visible change: When `useWorktrees` is `true` (or `--worktrees`) and a run executes implementation tasks outside sandbox and dry-run, each dispatched task gets an exclusive worktree under `.sdw/worktrees/{runId}/{taskId}` on branch `task/{runId}/{taskId}`, the worker runs with that worktree as its exclusive write fence, and `task finish` validates evidence and security, commits in the worktree, and integrates serially into the primary tree before safely cleaning up. This applies to sequential subagent dispatch, parallel-DAG subagent dispatch, command mode, turbo, and second-pass/refine runs, including batch-delegated runs. Worktrees are intentionally not used when `useWorktrees` is false or absent, when `--no-worktrees` is passed, during `--dry-run` (read-only plan preview), or during `--sandbox` (already an isolated clone, recorded as skip reason `sandbox`). If git is unavailable, the workspace is not a git repository, the worktree root is unwritable, or a target worktree path or branch already exists, the run fails closed before task dispatch with a clear error and never silently falls back to the primary tree.

Scope: One unified worktree policy and per-task lease model in `sdw-run`; worktree creation, tracking, prompt/envelope working-directory binding, integration locking, conflict preservation, conservative cleanup, and orphan visibility across all executable modes; removal of the low-complexity/single-unit/turbo/subagent-sequential skip paths when worktrees are enabled; explicit recorded skip reasons and visibility on status, dry-run, DAG preview, Step 3 output, and task envelopes; updated protocols, config documentation, site island, and focused regression tests.

Out of scope: Adding new configuration keys or a worktree pool; changing the `useWorktrees` boolean default; changing feature-branch or sandbox-clone strategy; replacing cherry-pick integration with merge or rebase; auto-deleting dirty or unmerged worktrees; parallelizing the `sdw-batch` queue itself; changing model profiles, `strictMode`, or `sdw-spec grill` behavior; adding runtime dependencies; rewriting existing worktree commits or branches.

Human-owned decisions:
- Worktree activation: the existing `useWorktrees` boolean remains the only config switch, with `--worktrees` and `--no-worktrees` as per-run overrides; no new config keys or batch-level worktree pool are introduced.
- Mode coverage: when effective, worktrees apply to sequential subagent, parallel-DAG subagent, command, turbo, and second-pass/refine runs and are inherited by batch-delegated runs; the single/low-complexity, sequential-subagent, and turbo skips are removed for effective worktrees.
- Intentional skips: worktrees are not used when disabled/absent or `--no-worktrees` is passed, during `--dry-run` (preview only), or during `--sandbox` (already an isolated clone, skip reason `sandbox`); non-git/unwritable/collision failures fail closed rather than falling back to the primary tree.
- Isolation contract: each dispatched task gets exactly one exclusive worktree and branch; workers write task changes only in the worktree, while prompts, evidence, and run state stay under the primary project state directory; primary unowned dirt is never touched.
- Integration and cleanup safety: task finish is serialized by a per-run lock and cherry-picks onto the current primary HEAD; conflicts and cleanup failures preserve worktrees and branches for inspection; dirty or unmerged worktrees are never force-removed or deleted, and no reset/clean operations are used.

## Implementation Plan

### Design Intent

Keep the existing per-task worktree path and branch convention, and make one deterministic lifecycle own every execution mode: resolve a worktree policy once per run, create one exclusive worktree lease per dispatched task before the worker starts, execute the worker inside that worktree with state and evidence kept in the primary project state directory, then validate, commit, cherry-pick into the primary tree under a per-run integration lock, tag the integrated commit, and clean up only after verified safe conditions. Parallel agents get separate worktrees and branches from the same wave base; the primary checkout is never a worker write target when worktrees are effective. The design favors fail-closed behavior, explicit skip reasons, and conservative preservation over automatic cleanup so no unowned or unintegrated work is lost.

### Prior Work Sweep

- `skills/sdw-run/scripts/implementation_runner.cjs`: `createTaskWorktree` (around line 505) creates `.sdw/worktrees/{runId}/{taskId}` on branch `task/{runId}/{taskId}` from `HEAD`; `integrateTaskWorktree` (around line 733) commits in the worktree, cherry-picks into the primary tree, and removes the worktree/branch after success; `cleanupNoChangeTaskWorktree` in `sdw_run.cjs` (around line 5644) handles no-change cleanup. It has no run-level policy resolver, per-run integration lock, collision preflight, or rich orphan/lease state.
- `skills/sdw-run/scripts/sdw_run.cjs`: Step 4 skip paths at lines around 2849-2890 disable worktrees for turbo, single/low-complexity plans, and sequential subagent mode; command mode creates worktrees per task (around lines 2969-3170) but duplicates the lease logic; `dispatchNextTask` (around line 5086) creates worktrees only when `parallelMode` is true; `cmdTaskFinish` (around line 5680) resolves worktrees from task metadata and integrates them; `resolveParallelWorktreeDecision` (around line 4716), `resolveWorktreeFallbackReason` (around line 4734), and `resolveStateParallelFallbackReason` (around line 4754) are parallel-DAG-specific and can report no worktree use even when `worktreeDecision.effective` was recorded true. Sandbox isolation (`applySandboxIsolation`) sets `config.useWorktrees = false`.
- Worker prompt/envelope rendering: `implementation_runner.renderTaskPrompt` and `dispatchNextTask` currently show `workingDir: "."` for primary-tree dispatch and only set worktree metadata for parallel dispatch; there is no enforced worktree working-directory contract for sequential subagent, turbo, or second-pass workers, and evidence/state files must stay under the primary project state directory rather than being written or committed in the worktree.
- Protocol and tests: `skills/sdw-run/references/orchestrator_protocol.md` sections on per-task worktree lifecycle (around lines 103-112 and 223-230) and `skills/sdw-run/SKILL.md` (around lines 31, 60, 89) explicitly limit subagent worktrees to parallel DAG and exclude turbo by default. Existing coverage: `tests/sdw_00161_parallel_dag_worktrees.test.cjs`, `tests/sdw_00161_parallel_dag_worktree_cleanup.test.cjs`, `tests/sdw_00161_parallel_dag_dispatch.test.cjs`, `tests/sdw_00161_parallel_dag_finish.test.cjs`, `tests/sdw_00161_parallel_dag_turbo.test.cjs`, `tests/sdw_branch_worktree.test.cjs`, `tests/sdw_run_dispatch.test.cjs`, `tests/sdw_run_implementation.test.cjs`, `tests/sdw_run_task_finish_error_surface.test.cjs`, `tests/sdw_run_refine.test.cjs`, `tests/sdw_sandbox.test.cjs`, and `tests/sdw_run.test.cjs`; `.gitignore` already ignores `.sdw/worktrees/` and `computeTreeHash` excludes worktree paths. A repository search on 2026-12-24 found no open duplicate issue for honoring worktrees in all run modes.

### Ordered Steps

1. **Unify worktree policy and visibility.** Do not create worktrees in dry-run or sandbox and do not silently fall back to the primary tree on an error. In `skills/sdw-run/scripts/sdw_run.cjs`, add one exported policy resolver (for example `resolveWorktreePolicy`) that reads `useWorktrees`, `--worktrees`, `--no-worktrees`, sandbox, dry-run, git availability, and target writability, and returns `{ effective, source, skipReason, root }`; remove the single/low-complexity, sequential-subagent, and turbo skip paths when worktrees are effective, keep sandbox disabled with `skipReason: "sandbox"`, and use `dry-run` as the preview-only reason. Record the resolved policy and per-task worktree leases in run state, and surface the same policy/skip reason/active/conflict/orphan data in `status`, `dag preview`, `--dry-run` text and JSON, Step 3 output, and task envelopes. Do not report `effective: true` for an executing task when no worktree exists.
   Done when: tests prove sequential subagent, parallel, command, turbo, and second-pass plans resolve worktrees effective when enabled; dry-run previews policy without creating directories; sandbox records `sandbox`; disabled/absent or `--no-worktrees` selects the primary tree with a recorded reason; non-git or unwritable roots fail closed before dispatch with no writes; and all visibility surfaces agree.

2. **Create one exclusive worktree lease for every dispatched task.** Do not touch unowned primary working-tree changes or overwrite an existing worktree path or branch. Refactor `createTaskWorktree` in `skills/sdw-run/scripts/implementation_runner.cjs` and the command-mode loop in `skills/sdw-run/scripts/sdw_run.cjs` to share one lease helper that preflights git/repository/path/branch state, creates `.sdw/worktrees/{runId}/{taskId}` on branch `task/{runId}/{taskId}` from the recorded base commit, fails closed on collision or git error, and records lease metadata (`taskId`, `worktreeRel`, `branch`, `baseCommit`, `status`, `createdAt`, `integratedCommit`, cleanup result) in `state.worktrees` and the task record. For a parallel wave, create all leases from the same base commit with all-or-nothing cleanup of only freshly created empty worktrees/branches on failure; never delete a pre-existing path or branch.
   Done when: temp-repo tests prove each dispatched task has exactly one worktree and branch, collision and creation failures stop dispatch without silent primary-tree fallback or data deletion, partial wave failure removes only newly created clean leases and records cleanup, and non-git/unwritable/space-containing paths produce actionable errors.

3. **Bind every execution mode and worker envelope to the task worktree.** Do not let a worker write task edits to the primary checkout while worktrees are effective, and do not place prompt, evidence, or run-state writes inside the task worktree. Route subagent sequential dispatch, parallel-DAG dispatch, command mode, turbo `task-turbo`, and second-pass `task-refine` through the lease helper; keep prompt and evidence paths under the primary project state directory and set envelope `worktree`, `worktreeBranch`, and `workingDir` to the worktree path with an explicit exclusive write fence in the prompt and subagent brief; ensure the worker runs commands with that working directory. On resume, reuse recorded active worktree leases and re-emit envelopes; if a recorded path/branch is missing, corrupt, or mismatched, fail closed with its recorded path and recovery guidance instead of recreating or deleting it. Do not create nested worktrees in sandbox mode.
   Done when: tests run sequential subagent, parallel wave, command, turbo, and second-pass workers whose edits occur only in their own worktree, confirm envelopes and prompts expose the worktree working directory and primary evidence path, confirm primary unowned files remain untouched, resume reuses active leases, missing/mismatched leases fail closed, and sandbox creates zero nested worktrees.

4. **Serialize integration and make finish/cleanup conservative.** Do not allow concurrent `task finish` calls to race on primary cherry-picks or state writes, and do not force-remove dirty worktrees, reset/clean the primary checkout, or delete unmerged task branches. Add a per-run integration lock around task-finish validation, state persistence, commit/cherry-pick integration, and cleanup, failing closed with actionable guidance when the lock is held and releasing it in `finally`; validate evidence and run the security scan in the task worktree, commit there, cherry-pick serially onto the current primary HEAD, and tag the integrated checkpoint. On cherry-pick conflict, exit non-zero, preserve the worktree and branch, record the conflict/lease status, and create no checkpoint. Remove a worktree only when clean and clean up its branch only after verified successful integration or when an empty/no-change branch still points at base; otherwise preserve and record it as orphaned for operator action. Keep unowned primary dirt and all preserved worktrees untouched.
   Done when: temp-repo tests prove one commit and checkpoint per integrated task, serialized concurrent finishes cannot corrupt state or race cherry-picks, conflict halts with preserved worktree/branch and no tag, no-change removes only clean base worktrees, cleanup refusal records an orphan without deletion, interrupted-failure retry is safe, and primary dirty files/unowned branches survive byte-identically.

5. **Document the mode matrix and add regression coverage.** Do not modify unrelated skills, workflows, or release automation, and do not exceed the `skills/sdw-run/SKILL.md` line budget. Update `skills/sdw-run/SKILL.md`, `skills/sdw-run/references/orchestrator_protocol.md`, `skills/sdw-config/references/config_spec.md` (the `useWorktrees` description), and `.sdw/directory-structure.md` if the worktree lifecycle description changes; add or extend focused tests in `tests/sdw_worktrees_all_modes.test.cjs` plus the existing worktree/DAG/run/sandbox suites covering the policy matrix, mode routing, envelope working directories, locking, conflicts, cleanup safety, resume, and visibility; update `docs/index.html` copy and regenerate the site island with `node scripts/build-site.cjs`, then run the site tests.
   Done when: all named targeted tests and `npm test` pass, `sdw-config check`, `sdw-rules doctor`, `verify_skills`, `git diff --check`, and site tests pass, and protocol/docs describe exactly which modes use worktrees and which skip reasons apply.

Exact files and symbols: `skills/sdw-run/scripts/implementation_runner.cjs` (`createTaskWorktree`, `integrateTaskWorktree`, worktree lease helpers, `renderTaskPrompt`, `hasWorktreeChanges`, `checkTaskChanges`), `skills/sdw-run/scripts/sdw_run.cjs` (`cmdRun` Step 4 mode branches, `dispatchNextTask`, `cmdTaskFinish`, `cmdResume`/status/preview surfaces, `resolveParallelWorktreeDecision`, `resolveWorktreeFallbackReason`, `resolveStateParallelFallbackReason`, `resolveRunParallelFallbackReason`, new policy/lease/lock helpers, `cleanupNoChangeTaskWorktree`), `skills/sdw-run/scripts/state_manager.cjs` (run-state persistence and worktree metadata), `skills/sdw-run/SKILL.md`, `skills/sdw-run/references/orchestrator_protocol.md`, `skills/sdw-config/references/config_spec.md`, `.sdw/directory-structure.md`, `scripts/build-site.cjs`, `docs/index.html`, `tests/sdw_worktrees_all_modes.test.cjs` (new), `tests/sdw_00161_parallel_dag_worktrees.test.cjs`, `tests/sdw_00161_parallel_dag_worktree_cleanup.test.cjs`, `tests/sdw_00161_parallel_dag_dispatch.test.cjs`, `tests/sdw_00161_parallel_dag_finish.test.cjs`, `tests/sdw_00161_parallel_dag_turbo.test.cjs`, `tests/sdw_branch_worktree.test.cjs`, `tests/sdw_run_dispatch.test.cjs`, `tests/sdw_run_implementation.test.cjs`, `tests/sdw_run_task_finish_error_surface.test.cjs`, `tests/sdw_run_refine.test.cjs`, `tests/sdw_sandbox.test.cjs`, `tests/sdw_run.test.cjs`, `tests/sdw_site.test.cjs`, `tests/sdw_site_interactions.test.cjs`.

### Acceptance Criteria

- AC1: When `useWorktrees` is `true` or `--worktrees` is passed, the system shall create one exclusive worktree and task branch per dispatched task in sequential subagent, parallel subagent, command, turbo, and second-pass modes.
- AC2: While `useWorktrees` is `false` or absent, or `--no-worktrees` is passed, the system shall use the primary working tree and record the disabled source or reason.
- AC3: When a run uses `--dry-run` or `--sandbox`, the system shall create no worktrees and shall record `dry-run` or `sandbox` as the skip reason.
- AC4: If worktrees are effective and git is unavailable, the workspace is not a git repository, the root is unwritable, or a worktree path or branch already exists, then the system shall fail closed before dispatch without deleting or overwriting anything.
- AC5: The system shall not skip worktrees for single-unit, low-complexity, sequential-subagent, or turbo runs when worktrees are effective, except for `--no-worktrees`, sandbox, or dry-run.
- AC6: When a task worktree is created, the system shall record its task id, path, branch, base commit, status, and timestamps in run state and include `worktree`, `worktreeBranch`, and `workingDir` in the task envelope.
- AC7: The system shall keep task edits inside the assigned worktree fence while prompt, evidence, and run-state files remain under the primary project state directory.
- AC8: When parallel tasks are dispatched, the system shall branch every task in the wave from the same recorded base commit and keep the primary working tree free of task edits until integration.
- AC9: When `task finish` runs, the system shall acquire a per-run integration lock, validate evidence and security in the worktree, commit there, cherry-pick serially onto the current primary HEAD, and tag the integrated commit.
- AC10: If integration encounters a cherry-pick conflict, then the system shall exit non-zero, preserve the worktree and branch for inspection, record the conflict, and create no checkpoint.
- AC11: When changes are clean and successfully integrated, the system shall remove the worktree and delete its branch only after verifying integration and cleanliness, and shall preserve and record any worktree it cannot remove cleanly.
- AC12: When a task produces no change, the system shall remove only a clean worktree still at its base commit and shall never delete a worktree containing changes or commits.
- AC13: When a run resumes with recorded active worktrees, the system shall reuse them; missing, corrupt, or mismatched worktrees shall fail closed with recovery guidance instead of being recreated or deleted.
- AC14: The system shall surface the worktree policy, skip reasons, active worktrees, conflicts, and orphaned worktrees in `status`, `dag preview`, dry-run, Step 3 output, and task envelopes, and shall not report an executing task effective when no worktree exists.
- AC15: The system shall never discard unowned working-tree changes, never force-remove a dirty worktree, never reset or clean the primary checkout, and never delete an unmerged task branch during worktree lifecycle operations.

## Invariants & Edge Cases

- Producers: `sdw-run` resolves the worktree policy from config and CLI flags; lease helpers create and record per-task worktrees in `.sdw/worktrees/{runId}/{taskId}`; `state_manager` persists policy, leases, conflicts, and cleanup outcomes; prompt/envelope rendering emits the worktree working directory and primary state-path evidence contract; `task finish` integrates and cleans up.
- Consumers: sequential and parallel subagent workers, command-mode workers, turbo and second-pass workers, `task next`, `task finish`, `task abandon`, `resume`, `status`, `dag preview`, dry-run JSON/text, Step 3 artifacts, Step 4 gates, and Step 8 delivery/review surfaces that must ignore `.sdw/worktrees/`.
- Ordering keys: policy resolution precedes Step 4 dispatch; worktree creation precedes worker launch; evidence and security validation precede worktree commit and cherry-pick; the per-run integration lock wraps validation, state changes, cherry-pick, tag, and cleanup; integration precedes cleanup; parallel wave leases share one base commit; the primary tree advances only through serialized integrations.
- Legacy data: existing run states without worktree leases remain readable; legacy `worktreeDecision`/`worktreeSkipReason` records are interpreted without rewriting history; existing feature branches, sandbox clones, task checkpoint tags, and `.gitignore` entries remain valid; no existing worktree commits or branches are rewritten or deleted automatically.
- Failure and multi-attempt sequences: a failed worktree creation removes only freshly created clean leases and leaves task dispatch failed with no primary-tree fallback; an interrupted `task finish` leaves either the worktree commit preserved or the task still dispatched for idempotent retry; a second attempt after conflict or cleanup failure preserves both worktree and branch until operator resolution; no-change retries never delete a worktree that acquired changes; lock contention fails closed without touching state or git.
- Zero-loss and path safety: unowned primary-tree dirty files, untracked files, and unrelated branches survive byte-identically; all git arguments use argv form with quoting-safe handling for paths containing spaces; worktree paths are project-relative normalized paths under `.sdw/worktrees/{runId}/{taskId}`; `.sdw/worktrees/` stays excluded from tree hashes, delivery commits, judge/review diffs, and fixer scopes; branch collisions are refused instead of force-deleted.
- Mode matrix: worktrees are effective for sequential subagent, parallel-DAG subagent, command, turbo, and second-pass/refine runs and are inherited by batch-delegated runs; sandbox skips with reason `sandbox`; dry-run creates nothing and previews the policy; disabled/absent config or `--no-worktrees` uses the primary tree; non-git/unwritable/collision conditions fail closed; `--worktrees` explicitly enables worktrees even when config is false.

### Negative scenarios

- If sequential subagent, command, turbo, or second-pass dispatch runs in the primary tree while `useWorktrees` is true, then the mode-matrix worktree requirement fails verification.
- If a worktree creation, git, permission, or collision failure silently falls back to the primary tree, then the fail-closed requirement fails verification.
- If dry-run or sandbox creates a worktree, or state reports effective worktrees for an executing task without a lease, then policy visibility and mode-skip requirements fail verification.
- If a worker writes task edits to the primary checkout or writes prompt/evidence/state inside the worktree, then the isolation requirement fails verification.
- If concurrent `task finish` invocations race on primary-state writes or cherry-picks, then the serialized-integration requirement fails verification.
- If a cherry-pick conflict is auto-resolved, removes the worktree or branch, or creates a checkpoint/tag, then conflict-preservation verification fails.
- If cleanup force-removes a dirty worktree, deletes an unmerged branch, resets or cleans the primary checkout, or loses unowned changes, then zero-loss verification fails.
- If resume recreates or deletes a missing or mismatched active worktree instead of failing closed, then resume-safety verification fails.
- If `status`, `dag preview`, dry-run, Step 3 output, or task envelopes omit the policy, skip reason, active worktree, conflict, or orphan state, then observability verification fails.

### Validation commands

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/<spec>.md`
- `node skills/sdw-config/scripts/sdw_config.cjs check --root . --json`
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`
- `node scripts/verify_skills.cjs verify`
- `node --test tests/sdw_worktrees_all_modes.test.cjs tests/sdw_00161_parallel_dag_worktrees.test.cjs tests/sdw_00161_parallel_dag_worktree_cleanup.test.cjs tests/sdw_00161_parallel_dag_dispatch.test.cjs tests/sdw_00161_parallel_dag_finish.test.cjs tests/sdw_00161_parallel_dag_turbo.test.cjs tests/sdw_branch_worktree.test.cjs tests/sdw_run_dispatch.test.cjs tests/sdw_run_implementation.test.cjs tests/sdw_run_task_finish_error_surface.test.cjs tests/sdw_run_refine.test.cjs tests/sdw_sandbox.test.cjs tests/sdw_run.test.cjs`
- `npm test`
- `node --test tests/sdw_site.test.cjs tests/sdw_site_interactions.test.cjs`
- `git diff --check`

## Memory Reconciliation

- Consulted: `sdw-memory.cjs query` for worktree modes/isolation/cleanup returned constitution and history hints plus the `ci-spec-validation-loop-excludes-constitution` trap and no worktree-specific decision or trap; repository `AGENTS.md` §§2-10, `skills/sdw-run/scripts/sdw_run.cjs`, `skills/sdw-run/scripts/implementation_runner.cjs`, `skills/sdw-run/SKILL.md`, `skills/sdw-run/references/orchestrator_protocol.md`, `.gitignore`, and existing worktree/DAG/run/sandbox tests; open and all-issue searches on 2026-12-24 found no duplicate worktree issue beyond closed #234/#16.
- Fixed by this spec: n/a because this is a new feature request, not a fix to an existing recorded trap or defect.
- Not fixed: n/a because no existing trap or defect is reclassified; worktree mode coverage is added as opt-in behavior under the existing `useWorktrees` switch without changing unrelated features.
```

## Already-Satisfied Advisory

Non-blocking signals that this pending specification may already be satisfied by earlier work:

- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Current state sdw-run executes exactly one specification through an eight-step, state-backed pipeline, from ingestion and refinement through implementation, scoring, delivery, review, and pull-request shipping. Step 1 resolves the project root, creates isolated run state under .sdw/state/{runId}.state.json , activates
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Prefix Feature --- --- 00001 SDW Implement Orchestrator Skill 00004 Rename sdw-implement to sdw-orch (sdw-orchestrator) 00005 SDW Orchestrator Multi-Spec Batch Execution 00010 SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees 00013 SDW Orchestrator Refinement Step & Pre-
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-general.md] area:general: Current state general collects cross-cutting execution controls that no single sdw- skill token owns: branching, specification metadata, test discipline, quality evaluation, harness dispatch, and model configuration. Branching is configuration-driven: presets and lanes model trunk-based, Git Flow, and environment-lane
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-general.md] area:general: Prefix Feature --- --- 00027 LLM-Judge Conformance Scoring 00040 SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync 00041 Versioned spec files for creation, editing, and drift repair 00042 Reduce repeated full test suite runs during task implementation 00063 Orchestrator checkpoint commits
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: Current state sdw-spec owns the specification lifecycle: authoring, validation, registry synchronization, status transitions, import, archival, and drift repair. init bootstraps {specsDir}/index.specs.md ; list shows registered specifications with statuses and validation health; sync reconciles the registry against on-
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: Prefix Feature --- --- 00002 SDW Spec Management Skill 00038 SDW Spec Drift Repair 00077 Bugfix Specification Type and Router Intent Support 00082 sdw-spec: index.specs.md round-trip corrupts rows when a spec title contains a pipe (parse ignores escaped pipes) 00131 sdw-spec import: synthesized acceptance criteria are
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-ship-pr.md] area:sdw-ship-pr: Current state sdw-ship-pr owns the delivery tail: pre-PR verification gates, branch publishing, pull-request creation or reuse, check polling, review-thread convergence, and merge handoff. It runs standalone or as the sdw-run Step 8 delegate, carrying the active run id and specification slug into its gates and evidence
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-ship-pr.md] area:sdw-ship-pr: Prefix Feature --- --- 00024 SDW Ship PR Skill — Standalone Delivery, SCM Submission, and Review Convergence 00050 sdw-ship-pr native pre-PR enforcement: gate shipping on run-state evidence and discovered consumer prepare obligations 00059 SDW Review Thread Fidelity — Full Thread Content in list-threads and the Fixer I
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-scm.md] area:scm: Current state scm is the explicit source-control surface: one configured provider drives GitHub or Azure DevOps operations, repository automation runs through GitHub Actions, and imported tracker items close through the delivering pull request. scmProvider in .sdw/config.json selects the active provider ( github or azu
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-scm.md] area:scm: Prefix Feature --- --- 00011 GitHub Actions Integration — CI, Agentic Code Review, and Skills Distribution 00012 SCM Provider Selection — Explicit GitHub/Azure DevOps Routing with Safe Disable 00051 issue linkage: imported SCM issues close automatically when the implementing pull request references the source item id 0
