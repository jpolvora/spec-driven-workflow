---
id: "387"
slug: 00387-us-387-fix-sdw-run-preflight-every-comm
title: "fix(sdw-run): preflight every command-mode worktree before executing any task"
source: github
sourceIssue: 387
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/387
type: feature
status: implemented
specDate: 2026-12-25
---
# fix(sdw-run): preflight every command-mode worktree before executing any task

Goal: Preflight git, repository, writability, and every incomplete task worktree path and branch before command-mode execution starts, so command mode fails closed before the first task command runs or commits.
Why: Verification of spec 00226 (probe P2) showed that a branch collision on planned task-3 was detected only after command-mode task-1 and task-2 executed, committed, and advanced primary HEAD. Command mode creates worktrees inside the per-task loop after an initial git version and .git directory check.
User-visible change: With command mode and effective worktrees, any later-task path or branch collision stops the run before task-1 executes, preserving pre-existing paths and branches and leaving primary HEAD unchanged.
Scope: Command-mode Step 4 worktree preflight and lease creation order in sdw-run, cleanup for freshly created leases, regression tests, and protocol wording.
Out of scope: History rewriting and unrelated refactors.
Human-owned decisions: Keep command-mode task ordering and per-task branching semantics; preflight covers all incomplete tasks in deterministic DAG order; remove only freshly created clean leases on partial creation failure.

## Description

Implementation and lifecycle specification for fix(sdw-run): preflight every command-mode worktree before executing any task.

### Design Intent

Preflight the complete set of pending command-mode tasks before creating or executing any task command, then run the existing loop with prevalidated lease decisions. Fail closed on the first invalid path, branch, git state, or root condition without touching pre-existing worktrees, branches, or primary changes.

## Implementation Plan

### Prior Work Sweep

Reviewed existing workspace implementations and tracker references prior to specification formulation.

### Steps

1. Preflight git availability, repository root identity, root writability, and path and branch collisions for every incomplete command-mode task before executing the first task command.
   Done when: A seeded collision on a later task fails the run before any command marker or commit exists.
2. Create or reserve command-mode leases from the preflighted plan and clean only freshly created clean worktrees and branches when a later lease creation fails.
   Done when: Partial creation failure records cleanup outcomes and preserves pre-existing paths and branches.
3. Add a multi-task command-mode regression test that seeds a later-task branch or path collision and asserts no task command, commit, or task completion occurred.
   Done when: The regression test proves fail-closed-before-dispatch behavior for later-task collisions.
4. Update orchestrator protocol command-mode worktree preflight wording.
   Done when: Protocol states that command mode preflights all tasks before executing the first command.

Exact files and symbols: skills/sdw-run/scripts/sdw_run.cjs, skills/sdw-run/references/orchestrator_protocol.md, tests/sdw_worktrees_all_modes.test.cjs

### Acceptance Criteria

- AC1: When command mode runs with effective worktrees, the system shall preflight git availability, repository root writability, and every incomplete task worktree path and branch before executing the first task command.
- AC2: If any preflight or lease creation check fails, then the system shall exit non-zero before any task command executes, commits, or records task completion.
- AC3: The system shall preserve pre-existing paths, branches, and primary working-tree changes during failed command-mode preflight or lease creation.
- AC4: When a partial lease creation failure occurs after fresh leases are created, the system shall remove only freshly created clean worktrees and branches and record the cleanup outcome.
- AC5: When all command-mode preflight checks pass, the system shall execute and integrate tasks with existing command-mode semantics.

## Invariants & Edge Cases

- Producers: command-mode Step 4 preflight enumerates all incomplete DAG tasks and invokes the shared worktree preflight helpers.
- Consumers: command-mode task execution, lease creation, cleanup reporting, and tests consume the preflight plan.
- Ordering keys: all-task preflight precedes lease creation, which precedes the first task command execution and integration.
- Legacy data: command-mode states with already completed tasks skip completed tasks while preflighting remaining tasks.
- Multi-attempt and failure-after-success sequences: a collision on a later task leaves earlier tasks pending with no command execution or commit; retry succeeds after the collision is removed.

### Negative scenarios

- If any command-mode task executes before a later-task collision is detected, the fail-closed-before-dispatch requirement fails verification.
- If failed preflight deletes or overwrites a pre-existing path or branch, the preservation requirement fails verification.
- If partial lease creation leaves freshly created orphan worktrees or branches, the cleanup requirement fails verification.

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

- If any command-mode task executes before a later-task collision is detected, the fail-closed-before-dispatch requirement fails verification.
- If failed preflight deletes or overwrites a pre-existing path or branch, the preservation requirement fails verification.
- If partial lease creation leaves freshly created orphan worktrees or branches, the cleanup requirement fails verification.

## Memory Reconciliation

- Consulted: the existing dual-layer spec authoring standard in skills/sdw-spec/scripts/validate_spec.cjs.
- Fixed by this spec: n/a because this body is a newly authored SCM issue.
- Not fixed: n/a because no defect is asserted by this issue body.
