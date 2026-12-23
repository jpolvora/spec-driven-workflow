# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00108-us-146-retro-retro-002-sdw-ship-pr-merg
- **Run ID:** run-1797141593034-00108-us-146-retro-retro-002-s
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-13T05:59:53.817Z

## Decision Gaps & Resolutions

| Dimension | Question | Resolution | Source |
|---|---|---|---|
| concurrency_and_ordering | How should task execution ordering be scheduled? | (Recommended) Execute sequentially by default, parallelizing only independent DAG tasks | Recommended default |

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 3
- **Gaps Resolved:** 1

## Technical Blueprint

- **Architectural Approach:** Establish deterministic architectural standards, test criteria, and automated verification boundaries for Retro RETRO-002: sdw-ship-pr merge must wait for required checks to settle (auto-merge semantics).
- **Test Plan:** Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
- **Target Files:**
  - `.sdw/state/run-1797124825508-00100-us-130-sdw-run-step-8-ca.state.json#steps.8.output`
  - `.sdw/specs/00106-ship-pr-merge-after-required-checks-settle.md`

## Refined Spec Snapshot

```markdown
---
id: "146"
slug: 00108-us-146-retro-retro-002-sdw-ship-pr-merg
title: "Retro RETRO-002: sdw-ship-pr merge must wait for required checks to settle (auto-merge semantics)"
source: github
sourceIssue: 146
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/146
type: bugfix
status: ready-to-implement
specDate: 2026-12-13
---
# Specification — Retro RETRO-002: sdw-ship-pr merge must wait for required checks to settle (auto-merge semantics)

## Description

Retro candidate RETRO-002 (severity: high, category: automated-check) from sdw-retro run over `run-1797130362830-00101-us-131-run-state-status-` (batch `batch-1797124825481`).

**Observed:** sdw-ship-pr's autonomous merge (`--merge`) attempts `gh pr merge` immediately after convergence and records a failed merge (`ok: false`, "the base branch policy prohibits the merge... add the `--auto` flag") in runs whose required checks (`test`, `review`) had not yet associated/settled at attempt time, even though the run is then recorded `completed`/`delivered`. The operator had to wait for checks and merge PRs #136 and #138 manually. The 00099 convergence confirmation settle reduces premature *convergence* declarations, but the merge call itself still has no required-checks-settled guarantee and no `--auto` fallback. Related later evidence: PR #143's first Step 8 failed convergence entirely (failing `review` check + active thread), showing merge readiness and convergence verdicts can still diverge from required-check reality.

**Evidence:** `.sdw/state/run-1797124825508-00100-us-130-sdw-run-step-8-ca.state.json#steps.8.output` (merge attempted, `ok: false`, policy refusal, while run completed).

**Expected:** Before attempting merge, sdw-ship-pr waits until required checks for the PR head are in terminal states (or enables GitHub auto-merge `--auto` where the provider supports it and observes the merged state before recording success). A refused merge must not coexist with an unqualified `delivered` success verdict without `awaiting_merge` semantics (cf. spec 00095 batch awaiting-merge contract).

**Proposed change (spec route):** Author `.sdw/specs/00106-ship-pr-merge-after-required-checks-settle.md` and implement through sdw-run: gate `mergePullRequest` on required-check settlement (provider checkPrStatus terminal for required contexts), prefer `--auto` enable + observed MERGED where supported, and map refusal/pending to `awaiting_merge` instead of silent `ok: false` under a completed run. Add fake-provider regression tests for late-associating required checks.


### Design Intent

Establish deterministic architectural standards, test criteria, and automated verification boundaries for Retro RETRO-002: sdw-ship-pr merge must wait for required checks to settle (auto-merge semantics).

### Prior Work Sweep

Reviewed existing workspace implementations and tracker references prior to specification formulation.

## Acceptance Criteria

- AC1: The system shall deliver requirements for remote work item #146: Retro RETRO-002: sdw-ship-pr merge must wait for required checks to settle (auto-merge semantics)

## Notes

- Imported from github as item #146.
- All helper scripts and tooling anchors must use Node.js CommonJS (.cjs) using standard library modules only.
- Adhere strictly to the 3-Tier skill authoring standard and EARS acceptance criteria conventions.

## Out of Scope

| Feature | Reason |
|---------|--------|
| Unrelated architecture refactoring | Scope is strictly bounded to the requirements of 00108-us-146-retro-retro-002-sdw-ship-pr-merg |

## Assumptions & Open Questions
| concurrency_and_ordering | Execute sequentially by default, parallelizing only independent DAG tasks | Grilling decision confirmed | y |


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
