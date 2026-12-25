---
id: "390"
slug: 00390-us-390-fix-sdw-run-reject-nested-non-gi
title: "fix(sdw-run): reject nested non-git workspaces during worktree preflight"
source: github
sourceIssue: 390
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/390
type: feature
status: implemented
specDate: 2026-12-25
---
# fix(sdw-run): reject nested non-git workspaces during worktree preflight

Goal: Require the workspace root to be its own git repository root by comparing canonical root paths with git show-toplevel, failing closed before any worktree or branch operation when the root is nested inside another repository.
Why: Verification of spec 00226 (probe P5) showed a child workspace without .git inside a parent git repository passes preflightWorktreeEnvironment and preflightTaskWorktree because git rev-parse --is-inside-work-tree succeeds, then creates a task branch in the parent repository and a worktree under the child.
User-visible change: Worktree preflight rejects a workspace whose git toplevel differs from the workspace root with an actionable non-git-workspace error, creating no branch, worktree, or task dispatch.
Scope: Worktree environment preflight root identity validation in implementation_runner and sdw-run dispatch paths, regression tests, and protocol wording.
Out of scope: History rewriting and unrelated refactors.
Human-owned decisions: Compare the realpath of the workspace root to the realpath of git show-toplevel; allow legitimate repository roots and linked git worktrees whose toplevel equals their own root; keep existing preflight errors.

## Description

Implementation and lifecycle specification for fix(sdw-run): reject nested non-git workspaces during worktree preflight.

### Design Intent

Add a repository-root equivalence check to the shared preflight helper so all dispatch modes fail closed when a workspace sits inside a parent repository instead of being its own repository root. Canonical path comparison avoids false rejection for valid symlinked roots and linked worktrees.

## Implementation Plan

### Prior Work Sweep

Reviewed existing workspace implementations and tracker references prior to specification formulation.

### Steps

1. Add a git show-toplevel realpath equality check to preflightWorktreeEnvironment and return an actionable non-git-workspace error on mismatch.
   Done when: A nested workspace inside a parent repo fails preflight; valid repo root and linked worktree root pass.
2. Ensure subagent dispatch and command-mode worktree execution both invoke the shared root identity check before any task dispatch or branch creation.
   Done when: Both modes fail closed before writes for nested non-git workspaces.
3. Add regression tests for nested workspace rejection, valid repository root acceptance, and linked worktree acceptance.
   Done when: Focused tests prove nested rejection with no parent branch or worktree side effects.
4. Update protocol wording for repository-root preflight.
   Done when: Protocol states the workspace root must equal git show-toplevel.

Exact files and symbols: skills/sdw-run/scripts/implementation_runner.cjs, skills/sdw-run/scripts/sdw_run.cjs, skills/sdw-run/references/orchestrator_protocol.md, tests/sdw_worktrees_all_modes.test.cjs

### Acceptance Criteria

- AC1: When the workspace root is not a git repository root and git resolves its toplevel to a different directory, the system shall fail worktree preflight with an actionable non-git-workspace error.
- AC2: If root identity preflight fails, then the system shall perform no branch creation, worktree creation, task dispatch, or task completion.
- AC3: The system shall compare canonical root paths so legitimate repository roots and linked git worktrees with matching toplevels pass preflight.
- AC4: The system shall apply the same root identity check to subagent dispatch and command-mode worktree execution.
- AC5: The system shall preserve existing preflight errors for missing git, unwritable root, and path or branch collisions.

## Invariants & Edge Cases

- Producers: implementation_runner preflightWorktreeEnvironment resolves git show-toplevel and compares canonical paths.
- Consumers: preflightTaskWorktree, createTaskWorktree, subagent dispatch, command-mode worktrees, and tests consume the root check.
- Ordering keys: root identity preflight precedes any branch check, worktree creation, state dispatch write, or task command execution.
- Legacy data: existing valid git repositories and linked worktrees continue operating without migration.
- Multi-attempt and failure-after-success sequences: failed root preflight leaves parent and child paths untouched; retry succeeds after initializing the child as its own repository.

### Negative scenarios

- If a nested workspace inside a parent repository creates a branch or worktree, the fail-closed root requirement fails verification.
- If a valid repository root or linked worktree is rejected, the canonical-path compatibility requirement fails verification.
- If existing preflight errors disappear or change meaning, the preservation requirement fails verification.

### Validation commands

- node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/<spec>.md
- node skills/sdw-config/scripts/sdw_config.cjs check
- node skills/sdw-rules/scripts/sdw_rules.cjs doctor
- node --test tests/sdw_worktrees_all_modes.test.cjs
- npm test

## Out of Scope

| Feature | Reason |
|---------|--------|
| History rewriting and unrelated refactors. | Scope is bounded to this issue |

## Assumptions & Open Questions

| Assumption | Chosen default | Rationale | Confirmed |
|------------|----------------|-----------|-----------|
| Dual-layer reuse | Reuse the existing two-layer spec format | One shared format avoids rework after import | y |

## Definition of Ready (DoR)

| Readiness Item | Requirement | Verification Method |
|----------------|-------------|---------------------|
| Specification schema | YAML frontmatter and EARS acceptance criteria valid | Run validate_spec.cjs in authoring mode |
| Directory layout | Target workspace directories exist and are writable | File system check |

## Validation & Observation Notes

### Telemetry & Observable Signals

- Deterministic command execution logs and structured console progress reports.
- Non-zero exit codes returned upon validation or verification failures.

### Negative & Failing Test Scenarios

- If a nested workspace inside a parent repository creates a branch or worktree, the fail-closed root requirement fails verification.
- If a valid repository root or linked worktree is rejected, the canonical-path compatibility requirement fails verification.
- If existing preflight errors disappear or change meaning, the preservation requirement fails verification.

## Memory Reconciliation

- Consulted: the existing dual-layer spec authoring standard in skills/sdw-spec/scripts/validate_spec.cjs.
- Fixed by this spec: n/a because this body is a newly authored SCM issue.
- Not fixed: n/a because no defect is asserted by this issue body.
