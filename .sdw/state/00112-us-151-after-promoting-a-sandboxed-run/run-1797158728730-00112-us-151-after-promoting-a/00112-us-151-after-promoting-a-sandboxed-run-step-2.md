# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00112-us-151-after-promoting-a-sandboxed-run
- **Run ID:** run-1797158728730-00112-us-151-after-promoting-a
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-13T10:45:29.514Z

## Harness Reload

- **Previous Slug:** 00110-us-148-retro-retro-004-host-agents-md-a
- **Changed Files:**
  - `AGENTS.md`
- **At Head:** eb6ae95f826b3e9293241fb56c84280c6fbafd70

## Decision Gaps & Resolutions

| Dimension | Question | Resolution | Source |
|---|---|---|---|
| state_persistence | Where should session state be persisted across runs? | (Recommended) Persist to .sdw/state/{runId}.state.json | Recommended default |

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 3
- **Gaps Resolved:** 1

## Technical Blueprint

- **Architectural Approach:** Establish deterministic architectural standards, test criteria, and automated verification boundaries for After promoting a sandboxed run, ask developer whether to remove the promoted sandbox files.
- **Test Plan:** Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
- **Target Files:**
  - `skills/sdw-run/scripts/sdw_run.cjs`
  - `skills/sdw-run/scripts/sandbox.cjs`

## Refined Spec Snapshot

```markdown
---
id: "151"
slug: 00112-us-151-after-promoting-a-sandboxed-run
title: "After promoting a sandboxed run, ask developer whether to remove the promoted sandbox files"
source: github
sourceIssue: 151
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/151
type: feature
status: ready-to-implement
specDate: 2026-12-13
---
# Specification — After promoting a sandboxed run, ask developer whether to remove the promoted sandbox files

## Description

## Summary

After `sdw-run sandbox promote` succeeds for a run (records `ship-ready`), the CLI/host should ask the developer whether to remove the promoted run's sandbox files (the clone under `.sdw/sandbox/{runId}/`), instead of leaving cleanup as a separate manual step the operator must remember.

## Current state

- `sandbox promote` merges the sandbox branch into the spec feature branch, re-runs gates/judge/review on the merged result, and records `ship-ready` or `pending-eval` in sandbox metadata/report. It never deletes the sandbox clone.
- Cleanup exists only as a separate manual command: `sandbox clean --run-id <runId>` deletes the sandbox clone and keeps metadata and report. The skill text says the clean command is "proposed" after invocations, but the developer is never actually asked, so promoted clones accumulate silently.
- Multi-promote promotes several sandboxes sequentially; each promoted run can leave its own clone behind.

## Expected behavior

- When a promote (single or per-run in multi-promote) records `ship-ready`, prompt the developer interactively: remove the sandbox files for `{runId}` now? Default answer: **no** (keep files unless the developer confirms), matching the conservative data-loss posture of the workflow.
- On confirmation, remove the run's sandbox clone directory (same effect as `sandbox clean --run-id <runId>`: clone deleted, metadata/report retained for audit) and print what was removed.
- On refusal or non-interactive execution (no TTY / unattended mode), skip the prompt, keep the files, and print the exact `sandbox clean --run-id <runId>` command as the follow-up.
- A failed/refused promote (`pending-eval`, conflict, refusal) must never prompt for removal: the clone is still the evidence/recovery path.
- Multi-promote: prompt per promoted run as each reaches `ship-ready` (or one consolidated prompt listing all newly promoted runIds after the sequence, if per-run prompts would interrupt the sequence badly; pick one shape in the spec and pin it with tests).

## Acceptance criteria

- Criterion 1: The system shall prompt, on successful promote to `ship-ready`, whether to remove the promoted run's sandbox clone, with default `no`.
- Criterion 2: On confirmation, the system shall delete the clone directory and retain sandbox metadata/report, equivalent to `sandbox clean --run-id <runId>`.
- Criterion 3: In non-interactive/unattended contexts the system shall not block on a prompt; it shall keep the files and print the `sandbox clean` follow-up command.
- Criterion 4: The system shall never offer removal after a refused, conflicted, or `pending-eval` promotion.
- Criterion 5: Tests shall cover prompt-confirm removal, prompt-decline retention, non-interactive skip, and no prompt on failed promote; full suite (`npm test` on Node 22) passes.

## Out of scope

- Automatic deletion without asking.
- Changing `sandbox clean` semantics (metadata/report retention).
- Garbage-collecting sandboxes from runs that were never promoted (a separate `sandbox list` age-based cleanup could be filed later).

## Notes

- Import later as its own spec; implementation surface is `skills/sdw-run/scripts/sdw_run.cjs` (sandbox promote command flow) plus sandbox metadata/report rendering in `skills/sdw-run/scripts/sandbox.cjs`.
- Related recorded behavior: after every sandbox invocation the report is refreshed and `sandbox clean` is proposed; this issue upgrades "proposed" to "asked" only at the promote-success moment.


### Design Intent

Establish deterministic architectural standards, test criteria, and automated verification boundaries for After promoting a sandboxed run, ask developer whether to remove the promoted sandbox files.

### Prior Work Sweep

Reviewed existing workspace implementations and tracker references prior to specification formulation.

## Acceptance Criteria

- AC1: The system shall prompt, on successful promote to `ship-ready`, whether to remove the promoted run's sandbox clone, with default `no`.
- AC2: The system shall delete the clone directory and retain sandbox metadata/report on confirmation, equivalent to `sandbox clean --run-id <runId>`.
- AC3: The system shall not block on a prompt in non-interactive/unattended contexts, shall keep the files, and shall print the `sandbox clean` follow-up command.
- AC4: The system shall never offer removal after a refused, conflicted, or `pending-eval` promotion.
- AC5: The system shall pass the full test suite (`npm test` on Node 22), with tests covering prompt-confirm removal, prompt-decline retention, non-interactive skip, and no prompt on failed promote.

## Notes

- Imported from github as item #151.
- All helper scripts and tooling anchors must use Node.js CommonJS (.cjs) using standard library modules only.
- Adhere strictly to the 3-Tier skill authoring standard and EARS acceptance criteria conventions.

## Out of Scope

| Feature | Reason |
|---------|--------|
| Unrelated architecture refactoring | Scope is strictly bounded to the requirements of 00112-us-151-after-promoting-a-sandboxed-run |

## Assumptions & Open Questions
| state_persistence | Persist to .sdw/state/{runId}.state.json | Grilling decision confirmed | y |


| Assumption | Chosen default | Rationale | Confirmed |
|------------|----------------|-----------|-----------|
| Workspace directory standards | Follow canonical .sdw workspace guidelines | Consistent developer ergonomics across projects | y |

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

- Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
```
