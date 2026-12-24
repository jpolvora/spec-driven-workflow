# Step 3 Artifact: DAG Plan

- **Specification Slug:** 00226-us-368-feat-sdw-run-honor-useworktrees
- **Run ID:** run-1798128848787-00226-us-368-feat-sdw-run-hono
- **Step:** 3 (DAG Generation)
- **Status:** completed
- **Exec Mode:** sequential
- **Generated At:** 2026-12-24T16:14:54.682Z

## Complexity Analysis

- **Level:** complex
- **Acceptance Criteria Count:** 15
- **Detected Touchpoints:** cli, state, vcs, pr, ui

## Task Decomposition

| Task ID | Title | Dependencies | Covered ACs | Target Files |
|---|---|---|---|---|
| task-1-test | 00226-us-368-feat-sdw-run-honor-useworktrees — Test Authoring (Core Logic & Foundation) | none | AC1, AC2, AC3, AC4, AC5 | `tests/sdw_00161_parallel_dag_worktrees.test.cjs`<br>`tests/sdw_00161_parallel_dag_worktree_cleanup.test.cjs`<br>`tests/sdw_00161_parallel_dag_dispatch.test.cjs`<br>`tests/sdw_00161_parallel_dag_finish.test.cjs`<br>`tests/sdw_00161_parallel_dag_turbo.test.cjs`<br>`tests/sdw_branch_worktree.test.cjs`<br>`tests/sdw_run_dispatch.test.cjs`<br>`tests/sdw_run_implementation.test.cjs`<br>`tests/sdw_run_task_finish_error_surface.test.cjs`<br>`tests/sdw_run_refine.test.cjs`<br>`tests/sdw_sandbox.test.cjs`<br>`tests/sdw_run.test.cjs`<br>`tests/sdw_worktrees_all_modes.test.cjs`<br>`tests/sdw_site.test.cjs`<br>`tests/sdw_site_interactions.test.cjs` |
| task-1-impl | 00226-us-368-feat-sdw-run-honor-useworktrees — Core Logic & Foundation | task-1-test | AC1, AC2, AC3, AC4, AC5 | `skills/sdw-run/scripts/implementation_runner.cjs`<br>`skills/sdw-run/scripts/sdw_run.cjs`<br>`skills/sdw-run/references/orchestrator_protocol.md`<br>`skills/sdw-run/SKILL.md`<br>`skills/sdw-config/references/config_spec.md` |
| task-2-test | 00226-us-368-feat-sdw-run-honor-useworktrees — Test Authoring (Workflows & Integration) | task-1-impl | AC6, AC7, AC8, AC9, AC10 | `tests/sdw_00161_parallel_dag_worktrees.test.cjs`<br>`tests/sdw_00161_parallel_dag_worktree_cleanup.test.cjs`<br>`tests/sdw_00161_parallel_dag_dispatch.test.cjs`<br>`tests/sdw_00161_parallel_dag_finish.test.cjs`<br>`tests/sdw_00161_parallel_dag_turbo.test.cjs`<br>`tests/sdw_branch_worktree.test.cjs`<br>`tests/sdw_run_dispatch.test.cjs`<br>`tests/sdw_run_implementation.test.cjs`<br>`tests/sdw_run_task_finish_error_surface.test.cjs`<br>`tests/sdw_run_refine.test.cjs`<br>`tests/sdw_sandbox.test.cjs`<br>`tests/sdw_run.test.cjs`<br>`tests/sdw_worktrees_all_modes.test.cjs`<br>`tests/sdw_site.test.cjs`<br>`tests/sdw_site_interactions.test.cjs` |
| task-2-impl | 00226-us-368-feat-sdw-run-honor-useworktrees — Workflows & Integration | task-2-test | AC6, AC7, AC8, AC9, AC10 | `.sdw/directory-structure.md`<br>`docs/index.html`<br>`scripts/build-site.cjs` |
| task-3-test | 00226-us-368-feat-sdw-run-honor-useworktrees — Test Authoring (Task 3) | task-2-impl | AC11, AC12, AC13, AC14, AC15 | `tests/sdw_00161_parallel_dag_worktrees.test.cjs`<br>`tests/sdw_00161_parallel_dag_worktree_cleanup.test.cjs`<br>`tests/sdw_00161_parallel_dag_dispatch.test.cjs`<br>`tests/sdw_00161_parallel_dag_finish.test.cjs`<br>`tests/sdw_00161_parallel_dag_turbo.test.cjs`<br>`tests/sdw_branch_worktree.test.cjs`<br>`tests/sdw_run_dispatch.test.cjs`<br>`tests/sdw_run_implementation.test.cjs`<br>`tests/sdw_run_task_finish_error_surface.test.cjs`<br>`tests/sdw_run_refine.test.cjs`<br>`tests/sdw_sandbox.test.cjs`<br>`tests/sdw_run.test.cjs`<br>`tests/sdw_worktrees_all_modes.test.cjs`<br>`tests/sdw_site.test.cjs`<br>`tests/sdw_site_interactions.test.cjs` |
| task-3-impl | 00226-us-368-feat-sdw-run-honor-useworktrees — Task 3 | task-3-test | AC11, AC12, AC13, AC14, AC15 | `skills/sdw-run/scripts/state_manager.cjs` |

## Exact Files Coverage

| Path | Assigning Tasks | Status | Waiver Reason |
|---|---|---|---|
| `skills/sdw-run/scripts/implementation_runner.cjs` | task-1-impl | assigned | - |
| `skills/sdw-run/scripts/sdw_run.cjs` | task-1-impl | assigned | - |
| `skills/sdw-run/scripts/state_manager.cjs` | task-3-impl | assigned | - |
| `skills/sdw-run/SKILL.md` | task-1-impl | assigned | - |
| `skills/sdw-run/references/orchestrator_protocol.md` | task-1-impl | assigned | - |
| `skills/sdw-config/references/config_spec.md` | task-1-impl | assigned | - |
| `.sdw/directory-structure.md` | task-2-impl | assigned | - |
| `scripts/build-site.cjs` | task-2-impl | assigned | - |
| `docs/index.html` | task-2-impl | assigned | - |
| `tests/sdw_worktrees_all_modes.test.cjs` | task-1-test, task-2-test, task-3-test | assigned | - |
| `tests/sdw_00161_parallel_dag_worktrees.test.cjs` | task-1-test, task-2-test, task-3-test | assigned | - |
| `tests/sdw_00161_parallel_dag_worktree_cleanup.test.cjs` | task-1-test, task-2-test, task-3-test | assigned | - |
| `tests/sdw_00161_parallel_dag_dispatch.test.cjs` | task-1-test, task-2-test, task-3-test | assigned | - |
| `tests/sdw_00161_parallel_dag_finish.test.cjs` | task-1-test, task-2-test, task-3-test | assigned | - |
| `tests/sdw_00161_parallel_dag_turbo.test.cjs` | task-1-test, task-2-test, task-3-test | assigned | - |
| `tests/sdw_branch_worktree.test.cjs` | task-1-test, task-2-test, task-3-test | assigned | - |
| `tests/sdw_run_dispatch.test.cjs` | task-1-test, task-2-test, task-3-test | assigned | - |
| `tests/sdw_run_implementation.test.cjs` | task-1-test, task-2-test, task-3-test | assigned | - |
| `tests/sdw_run_task_finish_error_surface.test.cjs` | task-1-test, task-2-test, task-3-test | assigned | - |
| `tests/sdw_run_refine.test.cjs` | task-1-test, task-2-test, task-3-test | assigned | - |
| `tests/sdw_sandbox.test.cjs` | task-1-test, task-2-test, task-3-test | assigned | - |
| `tests/sdw_run.test.cjs` | task-1-test, task-2-test, task-3-test | assigned | - |
| `tests/sdw_site.test.cjs` | task-1-test, task-2-test, task-3-test | assigned | - |
| `tests/sdw_site_interactions.test.cjs` | task-1-test, task-2-test, task-3-test | assigned | - |

## Ordered-step Coverage

| Step | Covering Task | Reason |
|---|---|---|
| 1 | task-1-impl | - |
| 2 | task-1-impl | - |
| 3 | task-1-impl | - |
| 4 | task-1-impl | - |
| 5 | task-1-impl | - |

## Task Context Prompts

### Context Prompt: `00226-task-1-test` — 00226-us-368-feat-sdw-run-honor-useworktrees — Test Authoring (Core Logic & Foundation)

```markdown
You are authoring tests for Task 1 of "00226-us-368-feat-sdw-run-honor-useworktrees". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: When `useWorktrees` is `true` or `--worktrees` is passed, the system shall create one exclusive worktree and task branch per dispatched task in sequential subagent, parallel subagent, command, turbo, and second-pass modes.
- AC2: While `useWorktrees` is `false` or absent, or `--no-worktrees` is passed, the system shall use the primary working tree and record the disabled source or reason.
- AC3: When a run uses `--dry-run` or `--sandbox`, the system shall create no worktrees and shall record `dry-run` or `sandbox` as the skip reason.
- AC4: If worktrees are effective and git is unavailable, the workspace is not a git repository, the root is unwritable, or a worktree path or branch already exists, then the system shall fail closed before dispatch without deleting or overwriting anything.
- AC5: The system shall not skip worktrees for single-unit, low-complexity, sequential-subagent, or turbo runs when worktrees are effective, except for `--no-worktrees`, sandbox, or dry-run.

Architectural Approach:
Goal: Make `useWorktrees: true` (or explicit `--worktrees`) create and execute every dispatched task in its own isolated git worktree across every applicable `sdw-run` execution mode, while the primary checkout remains reserved for orchestration, serialized integration, and state so multiple agents can work in parallel without interfering or losing work.

Test Plan:
If sequential subagent, command, turbo, or second-pass dispatch runs in the primary tree while `useWorktrees` is true, then the mode-matrix worktree requirement fails verification.
```

### Context Prompt: `00226-task-1-impl` — 00226-us-368-feat-sdw-run-honor-useworktrees — Core Logic & Foundation

```markdown
You are implementing Task 1 for "00226-us-368-feat-sdw-run-honor-useworktrees". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC1: When `useWorktrees` is `true` or `--worktrees` is passed, the system shall create one exclusive worktree and task branch per dispatched task in sequential subagent, parallel subagent, command, turbo, and second-pass modes.
- AC2: While `useWorktrees` is `false` or absent, or `--no-worktrees` is passed, the system shall use the primary working tree and record the disabled source or reason.
- AC3: When a run uses `--dry-run` or `--sandbox`, the system shall create no worktrees and shall record `dry-run` or `sandbox` as the skip reason.
- AC4: If worktrees are effective and git is unavailable, the workspace is not a git repository, the root is unwritable, or a worktree path or branch already exists, then the system shall fail closed before dispatch without deleting or overwriting anything.
- AC5: The system shall not skip worktrees for single-unit, low-complexity, sequential-subagent, or turbo runs when worktrees are effective, except for `--no-worktrees`, sandbox, or dry-run.

Architectural Approach:
Goal: Make `useWorktrees: true` (or explicit `--worktrees`) create and execute every dispatched task in its own isolated git worktree across every applicable `sdw-run` execution mode, while the primary checkout remains reserved for orchestration, serialized integration, and state so multiple agents can work in parallel without interfering or losing work.

Test Plan:
If sequential subagent, command, turbo, or second-pass dispatch runs in the primary tree while `useWorktrees` is true, then the mode-matrix worktree requirement fails verification.
```

### Context Prompt: `00226-task-2-test` — 00226-us-368-feat-sdw-run-honor-useworktrees — Test Authoring (Workflows & Integration)

```markdown
You are authoring tests for Task 2 of "00226-us-368-feat-sdw-run-honor-useworktrees". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC6: When a task worktree is created, the system shall record its task id, path, branch, base commit, status, and timestamps in run state and include `worktree`, `worktreeBranch`, and `workingDir` in the task envelope.
- AC7: The system shall keep task edits inside the assigned worktree fence while prompt, evidence, and run-state files remain under the primary project state directory.
- AC8: When parallel tasks are dispatched, the system shall branch every task in the wave from the same recorded base commit and keep the primary working tree free of task edits until integration.
- AC9: When `task finish` runs, the system shall acquire a per-run integration lock, validate evidence and security in the worktree, commit there, cherry-pick serially onto the current primary HEAD, and tag the integrated commit.
- AC10: If integration encounters a cherry-pick conflict, then the system shall exit non-zero, preserve the worktree and branch for inspection, record the conflict, and create no checkpoint.

Architectural Approach:
Goal: Make `useWorktrees: true` (or explicit `--worktrees`) create and execute every dispatched task in its own isolated git worktree across every applicable `sdw-run` execution mode, while the primary checkout remains reserved for orchestration, serialized integration, and state so multiple agents can work in parallel without interfering or losing work.

Test Plan:
If sequential subagent, command, turbo, or second-pass dispatch runs in the primary tree while `useWorktrees` is true, then the mode-matrix worktree requirement fails verification.
```

### Context Prompt: `00226-task-2-impl` — 00226-us-368-feat-sdw-run-honor-useworktrees — Workflows & Integration

```markdown
You are implementing Task 2 for "00226-us-368-feat-sdw-run-honor-useworktrees". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC6: When a task worktree is created, the system shall record its task id, path, branch, base commit, status, and timestamps in run state and include `worktree`, `worktreeBranch`, and `workingDir` in the task envelope.
- AC7: The system shall keep task edits inside the assigned worktree fence while prompt, evidence, and run-state files remain under the primary project state directory.
- AC8: When parallel tasks are dispatched, the system shall branch every task in the wave from the same recorded base commit and keep the primary working tree free of task edits until integration.
- AC9: When `task finish` runs, the system shall acquire a per-run integration lock, validate evidence and security in the worktree, commit there, cherry-pick serially onto the current primary HEAD, and tag the integrated commit.
- AC10: If integration encounters a cherry-pick conflict, then the system shall exit non-zero, preserve the worktree and branch for inspection, record the conflict, and create no checkpoint.

Architectural Approach:
Goal: Make `useWorktrees: true` (or explicit `--worktrees`) create and execute every dispatched task in its own isolated git worktree across every applicable `sdw-run` execution mode, while the primary checkout remains reserved for orchestration, serialized integration, and state so multiple agents can work in parallel without interfering or losing work.

Test Plan:
If sequential subagent, command, turbo, or second-pass dispatch runs in the primary tree while `useWorktrees` is true, then the mode-matrix worktree requirement fails verification.
```

### Context Prompt: `00226-task-3-test` — 00226-us-368-feat-sdw-run-honor-useworktrees — Test Authoring (Task 3)

```markdown
You are authoring tests for Task 3 of "00226-us-368-feat-sdw-run-honor-useworktrees". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC11: When changes are clean and successfully integrated, the system shall remove the worktree and delete its branch only after verifying integration and cleanliness, and shall preserve and record any worktree it cannot remove cleanly.
- AC12: When a task produces no change, the system shall remove only a clean worktree still at its base commit and shall never delete a worktree containing changes or commits.
- AC13: When a run resumes with recorded active worktrees, the system shall reuse them; missing, corrupt, or mismatched worktrees shall fail closed with recovery guidance instead of being recreated or deleted.
- AC14: The system shall surface the worktree policy, skip reasons, active worktrees, conflicts, and orphaned worktrees in `status`, `dag preview`, dry-run, Step 3 output, and task envelopes, and shall not report an executing task effective when no worktree exists.
- AC15: The system shall never discard unowned working-tree changes, never force-remove a dirty worktree, never reset or clean the primary checkout, and never delete an unmerged task branch during worktree lifecycle operations.

Architectural Approach:
Goal: Make `useWorktrees: true` (or explicit `--worktrees`) create and execute every dispatched task in its own isolated git worktree across every applicable `sdw-run` execution mode, while the primary checkout remains reserved for orchestration, serialized integration, and state so multiple agents can work in parallel without interfering or losing work.

Test Plan:
If sequential subagent, command, turbo, or second-pass dispatch runs in the primary tree while `useWorktrees` is true, then the mode-matrix worktree requirement fails verification.
```

### Context Prompt: `00226-task-3-impl` — 00226-us-368-feat-sdw-run-honor-useworktrees — Task 3

```markdown
You are implementing Task 3 for "00226-us-368-feat-sdw-run-honor-useworktrees". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC11: When changes are clean and successfully integrated, the system shall remove the worktree and delete its branch only after verifying integration and cleanliness, and shall preserve and record any worktree it cannot remove cleanly.
- AC12: When a task produces no change, the system shall remove only a clean worktree still at its base commit and shall never delete a worktree containing changes or commits.
- AC13: When a run resumes with recorded active worktrees, the system shall reuse them; missing, corrupt, or mismatched worktrees shall fail closed with recovery guidance instead of being recreated or deleted.
- AC14: The system shall surface the worktree policy, skip reasons, active worktrees, conflicts, and orphaned worktrees in `status`, `dag preview`, dry-run, Step 3 output, and task envelopes, and shall not report an executing task effective when no worktree exists.
- AC15: The system shall never discard unowned working-tree changes, never force-remove a dirty worktree, never reset or clean the primary checkout, and never delete an unmerged task branch during worktree lifecycle operations.

Architectural Approach:
Goal: Make `useWorktrees: true` (or explicit `--worktrees`) create and execute every dispatched task in its own isolated git worktree across every applicable `sdw-run` execution mode, while the primary checkout remains reserved for orchestration, serialized integration, and state so multiple agents can work in parallel without interfering or losing work.

Test Plan:
If sequential subagent, command, turbo, or second-pass dispatch runs in the primary tree while `useWorktrees` is true, then the mode-matrix worktree requirement fails verification.
```

