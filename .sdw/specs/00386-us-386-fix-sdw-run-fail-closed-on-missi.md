---
id: "386"
slug: 00386-us-386-fix-sdw-run-fail-closed-on-missi
title: "fix(sdw-run): fail closed on missing or invalid task worktree in task finish"
source: github
sourceIssue: 386
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/386
type: feature
status: implemented
specDate: 2026-12-25
---
# fix(sdw-run): fail closed on missing or invalid task worktree in task finish

Goal: Make worktree-mode task finish validate the recorded active worktree lease before validating evidence or integrating, failing closed with recovery guidance for missing, corrupt, or branch-mismatched worktrees.
Why: Verification of spec 00226 (probe P1) showed that deleting the recorded task worktree and editing a primary file lets task finish exit 0, mark the task completed, advance primary HEAD, and create a checkpoint tag. The command computes effective worktree use from fs.existsSync(taskWorktreeAbs) and does not call validateActiveWorktreeLease before falling back to primary-tree validation.
User-visible change: When worktrees are effective, task finish rejects a missing, corrupt, or branch-mismatched recorded worktree with non-zero exit, names the recorded path and expected branch, and leaves the task dispatched with no commit, cherry-pick, or checkpoint tag.
Scope: Task finish and shared worktree integration validation in sdw-run, validation reuse with resume and status, regression tests, and protocol wording.
Out of scope: History rewriting and unrelated refactors.
Human-owned decisions: Reuse validateActiveWorktreeLease semantics for task finish validation; keep existing recovery guidance text; preserve behavior for legacy primary-tree runs without worktree leases.

## Description

Implementation and lifecycle specification for fix(sdw-run): fail closed on missing or invalid task worktree in task finish.

### Design Intent

Validate the recorded active lease once at task finish entry before evidence validation, security scanning, integration, checkpoint tagging, or task completion. A failed validation returns non-zero and leaves the primary tree, worktree path, branch, and task state unchanged.

## Implementation Plan

### Prior Work Sweep

Reviewed existing workspace implementations and tracker references prior to specification formulation.

### Steps

1. Look up the recorded active worktree lease in cmdTaskFinish and call validateActiveWorktreeLease when the resolved worktree policy is effective, returning non-zero with its recovery guidance on validation failure.
   Done when: P1 fixture with removed recorded worktree fails before evidence validation and creates no commit or tag.
2. Use the same lease validation guard for command-mode worktree integration paths that reuse task-finish semantics.
   Done when: Command-mode integration and task finish share one fail-closed worktree validation path.
3. Add regression tests for missing, corrupt, branch-mismatched, and valid recorded worktrees.
   Done when: Focused tests cover each failure status, verify task state and primary HEAD remain unchanged, and confirm valid worktree runs still complete.
4. Update orchestrator protocol wording for task finish fail-closed worktree validation.
   Done when: Protocol documents missing, corrupt, and mismatched worktree rejection and recovery behavior.

Exact files and symbols: skills/sdw-run/scripts/sdw_run.cjs, skills/sdw-run/references/orchestrator_protocol.md, tests/sdw_worktrees_all_modes.test.cjs

### Acceptance Criteria

- AC1: When worktrees are effective and the recorded active task worktree is missing, the system shall reject task finish with a non-zero exit code and recovery guidance naming the recorded worktree path.
- AC2: When the recorded task worktree exists but is corrupt or has a branch mismatch, the system shall reject task finish with its validation status and recovery guidance.
- AC3: If recorded worktree validation fails, then the system shall not validate evidence against the primary tree, create a primary commit, create a cherry-pick, create a checkpoint tag, or mark the task completed.
- AC4: The system shall preserve the recorded worktree path and task branch and shall leave unowned primary working-tree changes untouched when validation fails.
- AC5: When the recorded task worktree is valid, the system shall retain existing task finish validation, security, integration, tag, and cleanup behavior.

## Invariants & Edge Cases

- Producers: sdw-run task finish and integration paths validate recorded worktree leases; state_manager persists lease metadata.
- Consumers: worktree-mode task finish, command-mode integration, resume, status, and tests consume lease validation.
- Ordering keys: lease validation precedes evidence validation, security scan, integration, checkpoint tagging, and task completion.
- Legacy data: runs without worktree leases keep primary-tree behavior; recorded active leases keep path and branch metadata.
- Multi-attempt and failure-after-success sequences: failed validation leaves the task dispatched, worktree and branch untouched, and retry succeeds after repair.

### Negative scenarios

- If task finish completes with a missing recorded worktree and commits to the primary tree, the fail-closed requirement fails verification.
- If validation failure creates a tag or marks the task completed, the rejection ordering requirement fails verification.
- If valid worktree runs change behavior, the compatibility requirement fails verification.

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

- If task finish completes with a missing recorded worktree and commits to the primary tree, the fail-closed requirement fails verification.
- If validation failure creates a tag or marks the task completed, the rejection ordering requirement fails verification.
- If valid worktree runs change behavior, the compatibility requirement fails verification.

## Memory Reconciliation

- Consulted: the existing dual-layer spec authoring standard in skills/sdw-spec/scripts/validate_spec.cjs.
- Fixed by this spec: n/a because this body is a newly authored SCM issue.
- Not fixed: n/a because no defect is asserted by this issue body.
