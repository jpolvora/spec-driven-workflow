---
id: "388"
slug: 00388-us-388-fix-sdw-run-accept-clean-no-chan
title: "fix(sdw-run): accept clean no-change worktrees after parallel integration advances primary HEAD"
source: github
sourceIssue: 388
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/388
type: feature
status: implemented
specDate: 2026-12-25
---
# fix(sdw-run): accept clean no-change worktrees after parallel integration advances primary HEAD

Goal: Evaluate worktree no-change claims against the task lease recorded base commit and clean worktree state rather than current primary HEAD, so valid no-change tasks succeed after another parallel task integrates.
Why: Verification of spec 00226 (probe P3) showed that after task-1 integrates and advances primary HEAD, a clean task-2 worktree still at its recorded base commit is rejected as having tracked changes because hasWorktreeChanges compares worktree HEAD to current primary HEAD.
User-visible change: A clean no-change task in a parallel wave is accepted after sibling integrations advance primary HEAD, and its clean base worktree and branch are removed while dirty or committed worktrees remain preserved.
Scope: Worktree no-change corroboration in implementation_runner and sdw-run task finish and command-mode completion, regression tests, and protocol wording.
Out of scope: History rewriting and unrelated refactors.
Human-owned decisions: Use recorded lease baseCommit plus clean porcelain status as the worktree no-change criteria; keep primary-tree no-change checks against the dispatch baseline; keep dirty and committed worktree rejection unchanged.

## Description

Implementation and lifecycle specification for fix(sdw-run): accept clean no-change worktrees after parallel integration advances primary HEAD.

### Design Intent

Separate worktree no-change corroboration from current primary HEAD comparison. A clean worktree whose HEAD equals its recorded base commit has no task changes regardless of sibling integrations on primary HEAD; dirty, untracked, or advanced worktree state remains a rejection.

## Implementation Plan

### Prior Work Sweep

Reviewed existing workspace implementations and tracker references prior to specification formulation.

### Steps

1. Update worktree no-change corroboration to check clean git status and worktree HEAD equality with the recorded lease base commit.
   Done when: Clean worktree at base is accepted after another task integrates; dirty or committed worktree is rejected.
2. Apply the shared criterion in task finish and command-mode no-change completion paths.
   Done when: Both paths use the same worktree no-change baseline and preserve cleanup rules.
3. Add a parallel-wave regression test that finishes a sibling task with integration before submitting noChange evidence for a clean base worktree.
   Done when: The test shows task finish accepts the valid noChange task and removes its clean worktree.
4. Update protocol wording for worktree no-change corroboration.
   Done when: Protocol describes recorded-base corroboration for worktree noChange claims.

Exact files and symbols: skills/sdw-run/scripts/implementation_runner.cjs, skills/sdw-run/scripts/sdw_run.cjs, skills/sdw-run/references/orchestrator_protocol.md, tests/sdw_worktrees_all_modes.test.cjs

### Acceptance Criteria

- AC1: When a worktree task reports valid noChange, its worktree is clean, and its HEAD equals the recorded lease base commit, the system shall accept the no-change completion even if primary HEAD advanced from another task integration.
- AC2: If the task worktree contains uncommitted changes, untracked files, or commits beyond its recorded base, then the system shall reject the no-change claim and preserve the worktree and branch.
- AC3: When a valid no-change completion is accepted, the system shall remove only the clean base worktree and delete only the matching base task branch.
- AC4: The system shall keep primary-tree no-change corroboration against the dispatch baseline unchanged.
- AC5: The system shall apply the same worktree no-change criteria in task finish and command-mode completion.

## Invariants & Edge Cases

- Producers: implementation_runner worktree change detection and sdw-run no-change validation consume recorded lease base metadata.
- Consumers: task finish, command-mode completion, worktree cleanup, and tests consume the no-change verdict.
- Ordering keys: base commit lookup precedes cleanliness and HEAD checks; rejection precedes any cleanup or task completion.
- Legacy data: leases without baseCommit fall back to safe refusal or existing conservative checks without deleting worktrees.
- Multi-attempt and failure-after-success sequences: rejected dirty no-change attempts preserve worktree and branch; a clean retry after reverting succeeds.

### Negative scenarios

- If a clean worktree at its recorded base fails no-change acceptance after sibling integration advances primary HEAD, the parallel no-change requirement fails verification.
- If a dirty or committed worktree is accepted as noChange, the preservation requirement fails verification.
- If cleanup deletes a worktree or branch with task changes, the no-loss requirement fails verification.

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

- If a clean worktree at its recorded base fails no-change acceptance after sibling integration advances primary HEAD, the parallel no-change requirement fails verification.
- If a dirty or committed worktree is accepted as noChange, the preservation requirement fails verification.
- If cleanup deletes a worktree or branch with task changes, the no-loss requirement fails verification.

## Memory Reconciliation

- Consulted: the existing dual-layer spec authoring standard in skills/sdw-spec/scripts/validate_spec.cjs.
- Fixed by this spec: n/a because this body is a newly authored SCM issue.
- Not fixed: n/a because no defect is asserted by this issue body.
