---
id: "391"
slug: 00391-us-391-fix-sdw-run-preserve-the-shared
title: "fix(sdw-run): preserve the shared wave base commit for parallel rejoin dispatch"
source: github
sourceIssue: 391
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/391
type: feature
status: implemented
specDate: 2026-12-25
---
# fix(sdw-run): preserve the shared wave base commit for parallel rejoin dispatch

Goal: Make parallel rejoin dispatch derive its new task worktree base commit from the active wave leases recorded shared base instead of current primary HEAD, failing closed when active leases disagree.
Why: Verification of spec 00226 (probe P6) exercised dispatchNextTask on a rejoin-shaped state with active task-b whose lease base was the original wave base. After simulated integration advanced primary HEAD, a ready independent task-c was dispatched with baseCommit equal to the advanced primary HEAD instead of the active wave base.
User-visible change: Rejoin task worktrees share the active wave base commit, keeping parallel task branches comparable; conflicting or missing active bases fail closed with recovery guidance; fresh waves still branch from current primary HEAD.
Scope: Parallel rejoin base derivation in sdw-run dispatchNextTask and lease recording, regression tests, and protocol wording.
Out of scope: History rewriting and unrelated refactors.
Human-owned decisions: Use the common baseCommit of active wave leases for rejoin dispatch; fail closed when active leases have conflicting or missing base commits; keep fresh wave base selection at current primary HEAD.

## Description

Implementation and lifecycle specification for fix(sdw-run): preserve the shared wave base commit for parallel rejoin dispatch.

### Design Intent

Separate rejoin dispatch base resolution from fresh-wave dispatch. When active leases exist and agree on a base commit, branch the rejoin worktree from that recorded base; when they conflict or lack bases, refuse creation with recovery guidance rather than silently widening the wave base.

## Implementation Plan

### Prior Work Sweep

Reviewed existing workspace implementations and tracker references prior to specification formulation.

### Steps

1. Derive the rejoin base commit from active worktree lease baseCommit values in dispatchNextTask and reject conflicting or missing bases before worktree creation.
   Done when: Rejoin dispatch uses the active wave base and fails closed on inconsistent active leases.
2. Pass the resolved shared base commit into createTaskWorktree and persist it on the new lease and task envelope.
   Done when: The new lease and envelope record the same base commit as active wave leases.
3. Keep fresh-wave dispatch starting from current primary HEAD and add regression coverage for rejoin base consistency and conflict failure.
   Done when: Focused tests cover matching rejoin base, conflicting lease refusal, and fresh-wave current-HEAD behavior.
4. Update protocol wording for parallel rejoin base selection.
   Done when: Protocol describes shared active-wave base selection and fail-closed conflict handling.

Exact files and symbols: skills/sdw-run/scripts/sdw_run.cjs, skills/sdw-run/references/orchestrator_protocol.md, tests/sdw_worktrees_all_modes.test.cjs

### Acceptance Criteria

- AC1: When parallel dispatch rejoins an active wave with recorded worktree leases sharing a base commit, the system shall create the new task worktree from that recorded shared base commit.
- AC2: If active wave worktree leases have conflicting or missing base commits, then the system shall fail closed with recovery guidance before creating a new worktree.
- AC3: When dispatch starts a new wave with no active leases, the system shall continue branching new worktrees from the current primary HEAD.
- AC4: The system shall record the new lease base commit in run state and the task envelope consistently with active wave leases.
- AC5: The system shall preserve existing parallel wave creation, cleanup, and error handling behavior.

## Invariants & Edge Cases

- Producers: dispatchNextTask derives rejoin base commit from active lease records and stores it via recordWorktreeLease.
- Consumers: createTaskWorktree, task envelopes, worktree leases, tests, and integration checks consume the shared base commit.
- Ordering keys: active lease base resolution precedes rejoin worktree creation and task envelope emission.
- Legacy data: active leases without baseCommit trigger fail-closed guidance on rejoin while fresh-wave dispatch remains unaffected.
- Multi-attempt and failure-after-success sequences: failed rejoin base resolution creates no worktree and leaves active leases unchanged; retry succeeds after lease data is reconciled.

### Negative scenarios

- If rejoin dispatch branches a new task from advanced primary HEAD while active leases hold an earlier base, the shared wave base requirement fails verification.
- If conflicting active lease bases still create a worktree, the fail-closed requirement fails verification.
- If fresh waves stop branching from current primary HEAD, the compatibility requirement fails verification.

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

- If rejoin dispatch branches a new task from advanced primary HEAD while active leases hold an earlier base, the shared wave base requirement fails verification.
- If conflicting active lease bases still create a worktree, the fail-closed requirement fails verification.
- If fresh waves stop branching from current primary HEAD, the compatibility requirement fails verification.

## Memory Reconciliation

- Consulted: the existing dual-layer spec authoring standard in skills/sdw-spec/scripts/validate_spec.cjs.
- Fixed by this spec: n/a because this body is a newly authored SCM issue.
- Not fixed: n/a because no defect is asserted by this issue body.
