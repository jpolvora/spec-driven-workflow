---
id: "334"
slug: 00208-us-334-chore-repo-track-sdw-state-run-a
title: "chore(repo): track .sdw/state run artifacts in git and stop ignoring them"
source: github
sourceIssue: 334
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/334
type: feature
status: implemented
specDate: 2026-12-23
---
# chore(repo): track .sdw/state run artifacts in git and stop ignoring them

Goal: Configure this repository so SDW run state artifacts under `.sdw/state/` (run state JSON files, step artifacts, task prompts, evidence files, and related logs) are tracked in git instead of hidden by `.gitignore`, and add and push all current state files in one commit. Sandbox artifacts under `.sdw/sandbox/**` (clones, metadata, reports) must never be committed.

Why: `.gitignore` currently ignores `.sdw/state/*`, so state files that agents record while running are invisible to git and are lost from repository history. The maintainer wants run artifacts preserved and reviewable after delivery, with future runs able to commit them normally. Sandboxes remain ephemeral and must stay out of git history.

User-visible change: `.gitignore` no longer excludes `.sdw/state/**`; existing run state artifacts are added in a single commit and pushed to the remote. Sandbox artifacts under `.sdw/sandbox/**` are never committed. Other ignores (`.sdw/worktrees/`, `.sdw/sandbox/`, secrets, `.spec-memo/`, `.ws/`, `/config.json`) remain unchanged, and temporary or unrelated files are filtered out before committing.

Scope: `.gitignore` and the current contents of `.sdw/state/**` added in one commit. Sandbox artifacts (`.sdw/sandbox/**`) are explicitly out of scope and must not be committed. No product code, workflow logic, or specification changes are required.

Out of scope: unrelated repository work, and any sandbox clone, sandbox metadata, sandbox report, or other `.sdw/sandbox/**` artifact.

Human-owned decisions:
- Filter rule for temporary or unrelated files under `.sdw/state/**` (for example `*.tmp`, `*.lock`, editor swap files, and OS artifacts) while keeping required state JSON, artifacts, prompts, evidence, and logs.
- Keep `.sdw/worktrees/` and `.sdw/sandbox/` ignored; only `.sdw/state/**` becomes tracked.
- Do not commit sandboxes: exclude every `.sdw/sandbox/**` path (clones, metadata, reports, and sandbox-specific artifacts) from the state-tracking commit.

## Implementation Plan

### Design Intent

Make `.sdw/state/**` a first-class tracked artifact directory by removing only its ignore rule, then commit the filtered existing state files in one unique commit so repository history captures what agents actually wrote. Preserve all unrelated ignore rules, keep `.sdw/sandbox/**` ignored and uncommitted, and avoid committing transient files.

### Prior Work Sweep

- `.gitignore` currently contains `.sdw/state/*`, `.sdw/worktrees/`, and `.sdw/sandbox/`, plus secret and harness excludes.
- `.sdw/state/` holds run state files, per-run artifact directories, task prompts, evidence files, shipping logs, and the `.gitkeep` placeholder.
- `.sdw/sandbox/` holds sandbox clones, metadata, and reports; it stays ignored and must never be committed.
- Recent runs created untracked files under `.sdw/state/` that are hidden by the current ignore rule.

### Ordered Steps

1. **Update `.gitignore` to stop ignoring `.sdw/state/**`.** Remove the `.sdw/state/*` ignore rule (and its `.gitkeep` negation if redundant) while leaving `.sdw/worktrees/`, `.sdw/sandbox/`, secret patterns, `.spec-memo/`, `.ws/`, `/config.json`, and other existing rules intact. Do not modify or commit `.sdw/sandbox/`.
   Done when: `git check-ignore -v .sdw/state/example.state.json` does not match for a normal state file, while `git check-ignore -v .sdw/sandbox/x`, `git check-ignore -v .sdw/worktrees/x`, and secret ignore checks still match their expected patterns.

2. **Filter the current state artifacts.** Enumerate `.sdw/state/**` with `git status --porcelain -uall -- .sdw/state`, then exclude temporary or unrelated files (for example `*.tmp`, `*.lock`, swap/editor files, `.DS_Store`, and unrelated secret or environment files) while retaining run state JSON, artifacts, prompts, evidence, logs, and `.gitkeep`. Never stage or commit any `.sdw/sandbox/**` path.
   Done when: the staged path list contains only project-relative `.sdw/state/**` run artifacts and `.gitignore`, with no excluded temporary files, secrets, sandbox artifacts, or worktree content.

3. **Commit and push in one unique commit.** Stage `.gitignore` and the filtered `.sdw/state/**` files, create one commit dedicated to tracking state artifacts, and push it to the remote branch. Do not include any `.sdw/sandbox/**` path in that commit.
   Done when: one commit contains the `.gitignore` change and the filtered state files, `git ls-files .sdw/state` lists the tracked state files, `git ls-files .sdw/sandbox` is empty, the push succeeds, and no filtered `.sdw/state/**` path remains dirty or untracked.

Exact files and symbols: .gitignore (the .sdw/state/* ignore rule and .gitkeep negation); .sdw/state/** (run state JSON files, per-run artifact directories, task prompts, evidence JSON, shipping logs, and the .gitkeep placeholder).

### Acceptance Criteria

- AC1: The system shall stop ignoring `.sdw/state/**` in `.gitignore`, so run state files are visible and trackable in git status while existing ignores for `.sdw/worktrees/`, `.sdw/sandbox/`, secrets, `.spec-memo/`, `.ws/`, and `/config.json` remain effective.
- AC2: When state files exist under `.sdw/state/`, the workflow shall include run state JSON, step artifacts, task prompts, evidence files, logs, and `.gitkeep` in the tracked set while excluding temporary or unrelated files such as `*.tmp`, `*.lock`, editor swap files, OS artifacts, and sandbox artifacts.
- AC3: When the implementation is applied, the system shall add the filtered current `.sdw/state/**` files and the `.gitignore` change in one unique commit and push that commit to the remote branch.
- AC4: The system shall keep `.sdw/worktrees/` and `.sdw/sandbox/` ignored and shall never commit sandbox clones, sandbox metadata or reports, worktree directories, secrets, or unrelated working-tree changes in the state-tracking commit.
- AC5: When filtering and committing complete, the system shall list the included state artifacts in `git ls-files .sdw/state` and shall leave no filtered temporary or unrelated `.sdw/state/**` path staged or untracked.

## Invariants & Edge Cases

- Producers: `sdw-run`, `sdw-ship-pr`, and `sdw-batch` write run state JSON, prompts, evidence, step artifacts, and logs under `.sdw/state/**`; `.gitignore` controls whether git exposes those files. Sandbox runs write sandbox clones, metadata, and reports under `.sdw/sandbox/**`, which stays ignored and is never committed.
- Consumers: git status, release and review workflows, and future implementers reading historical run artifacts. Removing the ignore rule makes every new `.sdw/state/**` file appear as untracked until committed.
- Ordering keys: state filenames are keyed by run IDs, timestamps, and task IDs; commit content order does not affect tracking, and one unique commit must contain the complete filtered set.
- Legacy data: existing untracked `.sdw/state/**` files predate tracking; they must be filtered and committed as-is without rewriting their content, while `.sdw/state/.gitkeep` remains tracked or replaced by real tracked state files. Existing `.sdw/sandbox/**` content stays untracked and ignored.
- Multi-attempt and failure-after-success sequences: re-running the commit step is idempotent when the working tree is clean; a retry after a partial stage must not create duplicate commits or push a partial set, and excluded temporary files and sandbox artifacts must never be committed.

### Negative scenarios

- If `.sdw/state/*` remains in `.gitignore`, then normal state files must still report ignored and the change must fail its check-ignore verification.
- If filtering is skipped, then temporary or unrelated files such as `*.tmp`, `*.lock`, or secrets must be rejected from the commit.
- If `.sdw/worktrees/` or `.sdw/sandbox/` becomes tracked, then the existing ignore assertions must fail.
- If any `.sdw/sandbox/**` path (clone, metadata, or report) is staged or committed, then the state-tracking commit must fail verification.
- If the state-tracking change is split across multiple commits or not pushed, then AC3 verification must fail.

### Validation commands

- `git check-ignore -v .sdw/state/example.state.json`
- `git check-ignore -v .sdw/sandbox/x`
- `git check-ignore -v .sdw/worktrees/x`
- `git status --porcelain -uall -- .sdw/state`
- `git ls-files .sdw/state`
- `git ls-files .sdw/sandbox`
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/<imported-spec>.md`

## Memory Reconciliation

- Consulted: n/a because this issue was filed from the maintainer's request without consulting vault memory records.
- Fixed by this spec: n/a because this is a new repository-configuration task, not a fix to an existing recorded trap.
- Not fixed: n/a because no existing defect or trap is modified by this issue.
