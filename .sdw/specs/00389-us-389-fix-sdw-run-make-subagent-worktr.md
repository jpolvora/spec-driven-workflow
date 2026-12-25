---
id: "389"
slug: 00389-us-389-fix-sdw-run-make-subagent-worktr
title: "fix(sdw-run): make subagent worktree prompts anchor evidence paths to primary state"
source: github
sourceIssue: 389
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/389
type: feature
status: implemented
specDate: 2026-12-25
---
# fix(sdw-run): make subagent worktree prompts anchor evidence paths to primary state

Goal: Render absolute primary-state evidence destinations in worktree-mode subagent prompts so resolving the evidence path from the stated working directory or the primary root reaches the same primary state file.
Why: Verification of spec 00226 (probe P4) showed the worktree prompt lists Working Directory .sdw/worktrees/run/task-1 and Evidence File Destination .sdw/state/slug/run/task-task-1.evidence.json. Resolving that relative evidence path from the stated working directory points inside the worktree state tree instead of primary project state, and the prompt lacks a primary-root clarification.
User-visible change: Worktree-mode subagent prompts show an absolute primary-state evidence path, preventing workers from writing evidence inside their task worktree fence while leaving prompt, evidence, and state under primary project state.
Scope: Prompt path rendering in implementation_runner renderTaskPrompt, resume envelope references, prompt tests, and protocol wording.
Out of scope: History rewriting and unrelated refactors.
Human-owned decisions: Use absolute primary state paths for prompt and evidence destinations in worktree mode; keep command-mode environment paths absolute and non-worktree prompt rendering unchanged.

## Description

Implementation and lifecycle specification for fix(sdw-run): make subagent worktree prompts anchor evidence paths to primary state.

### Design Intent

Eliminate path-resolution ambiguity by anchoring evidenceে and prompt destinations to the primary project state directory when a worker runs with a worktree working directory. Workers receive one unambiguous absolute destination while the worktree remains the exclusive edit fence.

## Implementation Plan

### Prior Work Sweep

Reviewed existing workspace implementations and tracker references prior to specification formulation.

### Steps

1. Update renderTaskPrompt to display the primary evidence file destination as an absolute path under the resolved primary state directory when worktree mode is active.
   Done when: Worktree prompts show an absolute evidence path resolving inside primary state from any working directory.
2. Ensure evidence schema text, submission instructions, and resume envelopes reference the same anchored evidence path.
   Done when: Prompt, schema, finish guidance, and resume envelope agree on the absolute evidence destination.
3. Add a regression test that resolves the displayed evidence path from the stated working directory and asserts it equals the primary state path and stays outside the worktree.
   Done when: The path-resolution regression test passes and related prompt tests remain valid.
4. Update protocol wording for worktree prompt path anchoring.
   Done when: Protocol states worktree prompts use absolute primary-state evidence paths.

Exact files and symbols: skills/sdw-run/scripts/implementation_runner.cjs, skills/sdw-run/scripts/sdw_run.cjs, skills/sdw-run/references/orchestrator_protocol.md, tests/sdw_worktrees_all_modes.test.cjs

### Acceptance Criteria

- AC1: When worktree-mode subagent dispatch renders a task prompt, the system shall display the evidence file destination as an absolute path under the primary project state directory.
- AC2: The system shall ensure resolving the displayed evidence path from either the stated working directory or the primary root reaches the same primary state path.
- AC3: The system shall keep prompt, evidence, and state files outside the worktree write fence while task edits remain inside the worktree.
- AC4: When resume re-emits an in-flight worktree envelope, the system shall report the same anchored evidence and working-directory paths.
- AC5: The system shall preserve non-worktree prompt rendering and command-mode environment path behavior.

## Invariants & Edge Cases

- Producers: renderTaskPrompt emits absolute primary-state evidence destinations for worktree dispatch; resume reuses recorded paths.
- Consumers: subagent workers, task finish invocation, envelope rendering, and prompt tests consume the anchored paths.
- Ordering keys: primary state path resolution precedes prompt rendering and evidence write guidance.
- Legacy data: non-worktree prompts keep their existing relative rendering; recorded resume prompts use recorded absolute or normalized path values.
- Multi-attempt and failure-after-success sequences: resumed in-flight worktrees keep the same primary evidence path without creating state inside the worktree.

### Negative scenarios

- If resolving the prompt evidence path from the working directory lands inside the worktree, the path-anchoring requirement fails verification.
- If resume reports a different evidence path than the initial prompt, the envelope consistency requirement fails verification.
- If non-worktree prompt behavior changes, the compatibility requirement fails verification.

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

- If resolving the prompt evidence path from the working directory lands inside the worktree, the path-anchoring requirement fails verification.
- If resume reports a different evidence path than the initial prompt, the envelope consistency requirement fails verification.
- If non-worktree prompt behavior changes, the compatibility requirement fails verification.

## Memory Reconciliation

- Consulted: the existing dual-layer spec authoring standard in skills/sdw-spec/scripts/validate_spec.cjs.
- Fixed by this spec: n/a because this body is a newly authored SCM issue.
- Not fixed: n/a because no defect is asserted by this issue body.
