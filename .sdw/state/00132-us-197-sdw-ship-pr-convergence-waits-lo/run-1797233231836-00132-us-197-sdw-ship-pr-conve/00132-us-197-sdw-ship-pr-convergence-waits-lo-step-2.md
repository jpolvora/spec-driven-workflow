# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00132-us-197-sdw-ship-pr-convergence-waits-lo
- **Run ID:** run-1797233231836-00132-us-197-sdw-ship-pr-conve
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-14T07:27:12.609Z

## Decision Gaps & Resolutions

| Dimension | Question | Resolution | Source |
|---|---|---|---|
| state_persistence | Where should session state be persisted across runs? | (Recommended) Persist to .sdw/state/{runId}.state.json | Recommended default |

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 3
- **Gaps Resolved:** 1

## Technical Blueprint

- **Architectural Approach:** Establish deterministic architectural standards, test criteria, and automated verification boundaries for sdw-ship-pr: convergence waits log no progress, so healthy native-watch and poll waits look like hangs.
- **Test Plan:** Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
- **Target Files:**
  - `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs`

## Refined Spec Snapshot

```markdown
---
id: "197"
slug: 00132-us-197-sdw-ship-pr-convergence-waits-lo
title: "sdw-ship-pr: convergence waits log no progress, so healthy native-watch and poll waits look like hangs"
source: github
sourceIssue: 197
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/197
type: feature
status: ready-to-implement
specDate: 2026-12-13
---
# Specification — sdw-ship-pr: convergence waits log no progress, so healthy native-watch and poll waits look like hangs

## Description

Retro candidate RETRO-006 (observed during PR #190 shipping, 2026-12-13; candidate validated with validate_candidates.cjs).

## Evidence
- `waitForNextRound` in `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs` (lines 1742-1760) logs entry into the native watch and the fallback warning, then waits silently: poll-interval sleeps (20 s default), confirmation settle (≥20 s), native watches (minutes), and the preceding local `npm test` gate (about 2 minutes) produce no elapsed/progress lines.
- During PR #190 delivery the maintainer interrupted a ship run perceived as hung in remote code-review while it was in fact inside these bounded waits with checks already passing.

## Impact
Operators cannot distinguish a healthy bounded wait from a stuck loop, which leads to interrupting convergence mid-settle and re-running expensive gates.

## Proposed fix
- Emit periodic progress lines during native watch and poll sleeps (elapsed seconds, current check states/counts, bounded-wait budget), and prefix the pre-PR test gate with an expected-duration note.
- Document typical wait budgets in `ship_protocol.md` settle section so authors can tell normal from abnormal durations at a glance.

## Acceptance sketch
- Ship logs show heartbeat lines at poll-interval cadence during long waits without spamming round boundaries.
- Existing ship-pr log assertions/tests updated and green.

### Design Intent

Establish deterministic architectural standards, test criteria, and automated verification boundaries for sdw-ship-pr: convergence waits log no progress, so healthy native-watch and poll waits look like hangs.

### Prior Work Sweep

Reviewed existing workspace implementations and tracker references prior to specification formulation.

## Acceptance Criteria

- AC1: When sdw-ship-pr waits in a native check watch or poll sleep beyond one poll interval, the system shall log periodic progress lines with elapsed time and the current check summary.
- AC2: When the pre-PR test gate starts, the system shall log that the gate is running before execution, so long gate waits are distinguishable from hangs.
- AC3: The system shall preserve all existing settle bounds (maximum rounds, confirmation settle, merge settle timeout) while adding progress logging.

## Invariants & Edge Cases

- Producers: gate-start logging and `waitForNextRound` progress lines in `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs` produce the operator-visible wait evidence.
- Consumers: the operator terminal and maintainer triage consume log lines only; the structured JSON ship report shape is unchanged for programmatic consumers.
- Ordering keys: progress lines emit on the existing poll cadence inside each bounded wait; no round, settle, or timeout ordering changes.
- Legacy data: log consumers and tests that assert existing substrings (waiting, converged, merge observed) keep matching because prior lines are preserved verbatim.
- Multi-attempt and failure-after-success sequences: repeated convergence rounds each log their own waits; failure-after-success handling (supersession, preemption windows) is untouched because logging is append-only observation.
- Invariants touched (retro hint): Ship convergence settle bounds unchanged: max rounds, confirmation settle, and merge settle timeouts
- Known consumers (retro hint): sdw_ship_pr.cjs convergence loop waitForNextRound logging

## Notes

- Imported from github as item #197.
- All helper scripts and tooling anchors must use Node.js CommonJS (.cjs) using standard library modules only.
- Adhere strictly to the 3-Tier skill authoring standard and EARS acceptance criteria conventions.
- Execution (maintainer order 2026-12-13): delivered through the sdw-batch queue over specs 00129-00132 in order; the version bump is included in the next release after the batch merges.

## Out of Scope

| Feature | Reason |
|---------|--------|
| Unrelated architecture refactoring | Scope is strictly bounded to the requirements of 00132-us-197-sdw-ship-pr-convergence-waits-lo |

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
