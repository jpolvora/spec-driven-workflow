# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00098-us-48-brainstorm-multi-agent-parallel-f
- **Run ID:** run-1797058330556-00098-us-48-brainstorm-multi-a
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-12T06:52:11.768Z

## Decision Gaps & Resolutions

| Dimension | Question | Resolution | Source |
|---|---|---|---|
| state_persistence | Where should session state be persisted across runs? | (Recommended) Persist to .sdw/state/{runId}.state.json | Recommended default |

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 3
- **Gaps Resolved:** 1

## Technical Blueprint

- **Architectural Approach:** Establish deterministic architectural standards, test criteria, and automated verification boundaries for Brainstorm: multi-agent parallel features via sandboxes plus a coordinator merge to develop.
- **Test Plan:** Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
- **Target Files:**

## Refined Spec Snapshot

```markdown
---
id: "48"
slug: 00098-us-48-brainstorm-multi-agent-parallel-f
title: "Brainstorm: multi-agent parallel features via sandboxes plus a coordinator merge to develop"
source: github
sourceIssue: 48
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/48
type: feature
status: ready-to-implement
specDate: 2026-12-12
---
# Specification — Brainstorm: multi-agent parallel features via sandboxes plus a coordinator merge to develop

## Description

Brainstorm: how can multiple agents implement several unrelated features concurrently, like multiple users working on different machines? Can sandbox mode achieve this?

## Current state

- `sdw-orch run --sandbox` clones committed `HEAD` to `{sandboxDir}/{runId}/repo` on branch `sdw-sandbox/{runId}`, removes the clone origin, and runs every step against that clone. Delivery is forced off (no push, no PR).
- `sdw-batch` runs specs sequentially through single `sdw-orch` runs in one session.
- Step 4 dispatch is strictly sequential, one task at a time (spec 00028).

## Idea under discussion

1. Run one batch item (or single spec) per sandbox: spec A in sandbox-1, spec B in sandbox-2, each in its own agent session, fully isolated.
2. When each sandbox run completes, a coordinator agent collects the finished sandboxes, brings their changes back to the main `develop` branch, and validates plus integrates them before pushing.
3. Open coordination questions:
   - Who detects completion (poll `sandbox report --run-id`, file watch, explicit signal)?
   - Merge strategy onto `develop`: sequential rebase/cherry-pick of each sandbox delivery commit vs. octopus merge; conflict ownership when two sandboxes touch the same file.
   - Validation gate before push: run each sandbox test suite, then an integrated suite on the merged tree; scoring/review reuse vs. re-run.
   - Sandbox lifecycle: who runs `sandbox clean`, when, and what metadata/report is kept.
   - Relation to parallelizable DAG flags (issue #47 / spec 00030): cross-spec parallelism at sandbox level vs. within-spec task parallelism.
   - Relation to `ws-spec-to-pr-distributed` baton runs (multi-CLI): reuse or separate mechanism?

## Goal of this issue

Collect the design direction only. No implementation until an explicit spec is authored and approved.


### Design Intent

Establish deterministic architectural standards, test criteria, and automated verification boundaries for Brainstorm: multi-agent parallel features via sandboxes plus a coordinator merge to develop.

### Prior Work Sweep

Refined 2026-12-12 against current code. Single-sandbox promote already exists (spec 00093: eligibility gates, merge into the feature branch, post-merge gates/judge/review re-run, `sandbox list` discovery), so parallel sessions on separate machines or in separate agent sessions already work operationally. The missing coordinator primitive is collecting several finished sandboxes in one operation: promoting them sequentially in a stated order, stopping at the first conflict or failed evaluation, and reporting per-run outcomes. Completion detection stays with the coordinator (`sandbox list`/`sandbox report` polling by the operator or host agent); conflict ownership stays with the operator, who resolves the stopped run before resuming; per-run `sandbox clean` lifecycle is unchanged.

## Acceptance Criteria

- AC1: When sandbox promote receives multiple run ids (repeated --run-id flags or one --run-ids list), the system shall promote each eligible sandbox sequentially in the order given.
- AC2: If a promotion is refused, conflicts, or fails post-merge evaluation, then the system shall stop the sequence, leave earlier promotions in place, attempt no later promotion, and exit non-zero.
- AC3: The system shall reuse the single-sandbox promotion eligibility checks and post-merge evaluation for every run in a multi-promote, without duplicating promotion logic.
- AC4: When multi-promote runs with --dry-run, the system shall print the promotion plan for every given run and merge nothing.
- AC5: When a multi-promote finishes or stops, the system shall report each run outcome with its feature branch and promotion status.
- AC6: The system shall document the coordinator workflow (parallel sandbox sessions, sandbox list, multi-promote, then ship) in the sdw-run skill documentation.
- AC7: The system shall cover multi-promote ordering, stop-on-failure, and dry-run behavior with tests.

## Notes

- Imported from github as item #48.
- All helper scripts and tooling anchors must use Node.js CommonJS (.cjs) using standard library modules only.
- Adhere strictly to the 3-Tier skill authoring standard and EARS acceptance criteria conventions.

## Out of Scope

| Feature | Reason |
|---------|--------|
| Unrelated architecture refactoring | Scope is strictly bounded to the requirements of 00098-us-48-brainstorm-multi-agent-parallel-f |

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
