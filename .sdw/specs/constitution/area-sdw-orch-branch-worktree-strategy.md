# Area — sdw-orch-branch-worktree-strategy
<!-- sdw-constitution:managed area:sdw-orch-branch-worktree-strategy -->
## Current state

Today the orchestrator (`sdw-implement`, renamed to `sdw-orch` by spec 004) always operates directly on whatever branch the user has checked out, inside the primary working tree. Run state captures `baseCommit` only (`state_manager.cjs`), DAG tasks are dispatched as context-fenced prompts against the primary tree, conformance scoring and code review read diffs from the primary tree, and step 8 assembles a PR payload without any head/base branch information.

This specification adds two optional, runtime-resolved configuration properties to `.sdw/config.json`:

1. `useFeatureBranches` (boolean, default `false`): when enabled, the orchestrator reads the value at run start and, before step 1 executes, creates (or idempotently switches to) a feature branch derived from the specification slug, so all workflow commits land on an isolated branch instead of the user's current branch.
2. `useWorktrees` (boolean, default `false`): when enabled, the orchestrator reads the value at run start and decides at runtime, per dispatched task, whether the subagent receives an exclusive git worktree under `.sdw/worktrees/{runId}/`, instead of mutating the primary working tree.

Enabling worktrees requires a deterministic lifecycle: create the worktree from the current HEAD on a per-task branch, let the subagent implement there, commit inside the worktree, integrate the commit back into the primary worktree by cherry-pick, then remove the worktree with `git worktree remove` only after the tree is clean and integrated. Integration must complete before step 5 scoring and step 6 delivery commit, because both read diffs from the primary working tree.

The skill must also grow the safe-command discipline this feature demands: clean-tree preconditions, no `--force` anywhere, destination confinement to `.sdw/worktrees/`, `git worktree prune` guidance for stale registrations, and fail-closed behavior — any git failure halts the run and is recorded in state rather than silently falling back to inline implementation.

Empirically verified in this environment (git 2.53.0.windows.2): `git worktree add <projectRoot>/.sdw/worktrees/<task>` succeeds inside the repository, the primary worktree reports the nested directory as untracked (`?? .sdw/` in `git status --porcelain`), therefore `.sdw/worktrees/` must be added to `.gitignore` so the repository stays clean.

### Design Intent

Keep the default behavior bit-for-bit identical to today: both keys default to `false`, so existing consumers see no change. When enabled, prefer deterministic, reversible git operations (new branches from HEAD, per-task worktree branches, cherry-pick integration, safe removal) over clever state-preserving tricks, and fail closed on any ambiguity — a half-applied worktree strategy must never leave the repository in a state the user cannot explain. Runtime override flags (`--no-worktrees`, `--no-feature-branch`) exist because worktree support depends on machine-level facts (filesystem location, drives, permissions) that configuration cannot know in advance.

## Delivered by

| Prefix | Slug |
|---|---|
| 00010 | 00010-sdw-orch-branch-worktree-strategy |
<!-- /sdw-constitution:managed -->
