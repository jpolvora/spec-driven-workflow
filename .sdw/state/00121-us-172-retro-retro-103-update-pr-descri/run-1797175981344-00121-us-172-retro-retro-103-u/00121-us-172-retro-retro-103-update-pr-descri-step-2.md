# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00121-us-172-retro-retro-103-update-pr-descri
- **Run ID:** run-1797175981344-00121-us-172-retro-retro-103-u
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-13T15:33:02.147Z

## Harness Reload

- **Previous Slug:** 00119-us-170-retro-retro-101-formalize-split
- **Changed Files:**
  - `skills/sdw-run/references/orchestrator_protocol.md`
  - `skills/sdw-run/scripts/sandbox.cjs`
  - `skills/sdw-run/scripts/score_evaluator.cjs`
  - `skills/sdw-run/scripts/sdw_run.cjs`
- **At Head:** dc2f2fbc9e3713b087c944c38cd2609d77f2c098

## Decision Gaps & Resolutions

Clean check: all decision dimensions covered. No gaps required resolution.

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 4
- **Gaps Resolved:** 0

## Technical Blueprint

- **Architectural Approach:** Establish deterministic architectural standards, test criteria, and automated verification boundaries for Retro RETRO-103: update PR descriptions via REST pulls endpoint (GraphQL Projects deprecation).
- **Test Plan:** Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
- **Target Files:**

## Refined Spec Snapshot

```markdown
---
id: "172"
slug: 00121-us-172-retro-retro-103-update-pr-descri
title: "Retro RETRO-103: update PR descriptions via REST pulls endpoint (GraphQL Projects deprecation)"
source: github
sourceIssue: 172
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/172
type: bugfix
status: ready-to-implement
specDate: 2026-12-13
---
# Specification — Retro RETRO-103: update PR descriptions via REST pulls endpoint (GraphQL Projects deprecation)

## Description

Retro candidate RETRO-103 (severity: medium, category: automated-check) from sdw-retro over batch `batch-1797144572858`.

**Observed:** Updating an existing PR's description is broken on this repository: `gh pr edit` fails with `GraphQL: Projects (classic) is being deprecated … (repository.pullRequest.projectCards)`, and ship-pr's amend-description path hits the same GraphQL `updatePullRequest` failure (observed as a warning during a direct ship-pr run). Workaround used live on PR #161: append the required AC9 section via REST `PATCH repos/{owner}/{repo}/pulls/{n}` with the body as JSON, which succeeded. Spec 00116 AC9 obliges the host to put a not-revived list in the PR description, so this path is load-bearing, not cosmetic.

**Evidence:** `.sdw/state/retro-session-batch-1797144572858.md#L26`. Invariants touched: PR-body update idempotence, description amend on active PR. Known consumers: GitHub provider `updatePullRequest`, ship-pr amend flow.

**Expected:** The GitHub provider updates PR descriptions through the REST pulls endpoint (or an executor path that avoids the deprecated GraphQL projectCards field), so amending an active PR's body works on repositories where Projects-classic deprecation breaks the GraphQL mutation. Failure surfaced today (warning + stale body) becomes success; genuine failures still surface as provider errors.

**Proposed change (spec route):** Author the spec and implement through sdw-run: switch GitHub `updatePullRequest` body writes to `gh api repos/{owner}/{repo}/pulls/{n} -X PATCH` (resolving owner/repo from the PR context), keep title/other fields behavior unchanged, add fake-executor regression tests asserting the REST call shape and body round-trip.


### Design Intent

Establish deterministic architectural standards, test criteria, and automated verification boundaries for Retro RETRO-103: update PR descriptions via REST pulls endpoint (GraphQL Projects deprecation).

### Prior Work Sweep

Reviewed existing workspace implementations and tracker references prior to specification formulation.

## Acceptance Criteria

- AC1: The system shall deliver requirements for remote work item #172: Retro RETRO-103: update PR descriptions via REST pulls endpoint (GraphQL Projects deprecation)

## Invariants & Edge Cases

<!-- sdw-spec-import-scaffold: replace each prompt below with filled facts, or state n/a because <reason> -->
- Producers: name every known producer of each touched field, symbol, or state file (including other skills), or state `n/a because ...` when none applies.
- Consumers: name every known consumer of each touched field, symbol, or state file (including other skills), or state `n/a because ...` when none applies.
- Ordering keys: name the ordering keys selection logic depends on (timestamps, mtimes, sequence fields) and how ties or stale values are handled, or state `n/a because ...`.
- Legacy data: describe legacy on-disk data written before this change and how it is read or handled, or state `n/a because ...`.
- Multi-attempt and failure-after-success sequences: describe multi-attempt sequences, failure after success/completion, and read-only inputs, or state `n/a because ...`.

## Notes

- Imported from github as item #172.
- All helper scripts and tooling anchors must use Node.js CommonJS (.cjs) using standard library modules only.
- Adhere strictly to the 3-Tier skill authoring standard and EARS acceptance criteria conventions.

## Out of Scope

| Feature | Reason |
|---------|--------|
| Unrelated architecture refactoring | Scope is strictly bounded to the requirements of 00121-us-172-retro-retro-103-update-pr-descri |

## Assumptions & Open Questions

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
