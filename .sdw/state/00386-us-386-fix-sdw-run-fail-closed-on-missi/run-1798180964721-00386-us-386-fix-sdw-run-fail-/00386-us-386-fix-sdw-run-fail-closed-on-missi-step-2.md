# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00386-us-386-fix-sdw-run-fail-closed-on-missi
- **Run ID:** run-1798180964721-00386-us-386-fix-sdw-run-fail-
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-25T06:42:53.872Z

## Decision Gaps & Resolutions

| Dimension | Question | Resolution | Source |
|---|---|---|---|
| state_persistence | Where should session state be persisted across runs? | (Recommended) Persist to .sdw/state/{runId}.state.json | Recommended default |

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 3
- **Gaps Resolved:** 1

## Technical Blueprint

- **Architectural Approach:** Goal: Make worktree-mode task finish validate the recorded active worktree lease before validating evidence or integrating, failing closed with recovery guidance for missing, corrupt, or branch-mismatched worktrees.
- **Test Plan:** If task finish completes with a missing recorded worktree and commits to the primary tree, the fail-closed requirement fails verification.
- **Target Files:**

## Refined Spec Snapshot

```markdown
---
id: "386"
slug: 00386-us-386-fix-sdw-run-fail-closed-on-missi
title: "fix(sdw-run): fail closed on missing or invalid task worktree in task finish"
source: github
sourceIssue: 386
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/386
type: feature
status: ready-to-implement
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
| state_persistence | Persist to .sdw/state/{runId}.state.json | Grilling decision confirmed | y |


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
```

## Already-Satisfied Advisory

Non-blocking signals that this pending specification may already be satisfied by earlier work:

- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Current state sdw-run executes exactly one specification through an eight-step, state-backed pipeline, from ingestion and refinement through implementation, scoring, delivery, review, and pull-request shipping. Step 1 resolves the project root, creates isolated run state under .sdw/state/{runId}.state.json , activates
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Prefix Feature --- --- 00001 SDW Implement Orchestrator Skill 00004 Rename sdw-implement to sdw-orch (sdw-orchestrator) 00005 SDW Orchestrator Multi-Spec Batch Execution 00010 SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees 00013 SDW Orchestrator Refinement Step & Pre-
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-general.md] area:general: Current state general collects cross-cutting execution controls that no single sdw- skill token owns: branching, specification metadata, test discipline, quality evaluation, harness dispatch, and model configuration. Branching is configuration-driven: presets and lanes model trunk-based, Git Flow, and environment-lane
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-general.md] area:general: Prefix Feature --- --- 00027 LLM-Judge Conformance Scoring 00040 SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync 00041 Versioned spec files for creation, editing, and drift repair 00042 Reduce repeated full test suite runs during task implementation 00063 Orchestrator checkpoint commits
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: Current state sdw-spec owns the specification lifecycle: authoring, validation, registry synchronization, status transitions, import, archival, and drift repair. init bootstraps {specsDir}/index.specs.md ; list shows registered specifications with statuses and validation health; sync reconciles the registry against on-
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: Prefix Feature --- --- 00002 SDW Spec Management Skill 00038 SDW Spec Drift Repair 00077 Bugfix Specification Type and Router Intent Support 00082 sdw-spec: index.specs.md round-trip corrupts rows when a spec title contains a pipe (parse ignores escaped pipes) 00131 sdw-spec import: synthesized acceptance criteria are
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-batch.md] area:sdw-batch: Current state sdw-batch coordinates a queue of specifications by delegating each item to sdw-run as an independent single-specification run; the batch only queues, waits, and records outcomes. run <specPath...> validates every specification path before creating anything, then writes the queue manifest at .sdw/state/bat
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-batch.md] area:sdw-batch: Prefix Feature --- --- 00039 SDW Batch Skill — Multi-Spec Queue Delegating to Single sdw-orch Runs 00046 Unattended Batch Retro Follow-Up — Queued Specs From Retrospective Candidates 00095 fix: sdw-batch shall await pull-request convergence and merge before starting the next queued spec 00107 Retro RETRO-001: sdw-batch
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-scm.md] area:scm: Current state scm is the explicit source-control surface: one configured provider drives GitHub or Azure DevOps operations, repository automation runs through GitHub Actions, and imported tracker items close through the delivering pull request. scmProvider in .sdw/config.json selects the active provider ( github or azu
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-scm.md] area:scm: Prefix Feature --- --- 00011 GitHub Actions Integration — CI, Agentic Code Review, and Skills Distribution 00012 SCM Provider Selection — Explicit GitHub/Azure DevOps Routing with Safe Disable 00051 issue linkage: imported SCM issues close automatically when the implementing pull request references the source item id 0
