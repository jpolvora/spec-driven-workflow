---
id: "106"
slug: 00096-us-106-fix-ship-convergence-fails-on-ol
title: "fix: ship convergence fails on older gh without `pr checks --json` support"
source: github
sourceIssue: 106
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/106
type: feature
status: implemented
specDate: 2026-12-12
---
# Specification — fix: ship convergence fails on older gh without `pr checks --json` support

## Description

## Problem

`sdw-ship-pr` review convergence (`--poll-pr`) hard-fails on machines with older `gh` builds because the GitHub provider calls a flag the installed CLI does not understand:

```
GitHub checkPrStatus failed: unknown flag: --json
```

Provider code (`skills/sdw-spec/scripts/providers/github.cjs`, `checkPrStatus`):

```js
const cmd = `gh pr checks ${prIdentifier} --json name,state,bucket,link`;
```

Observed on `gh version 2.46.0 (Ubuntu 2.46.0-4)`, where `gh pr checks` has no `--json` flag (only `--fail-fast`, `--interval/--watch`, `--required`, `--web`). The catch block only recovers when stderr matches `/no checks reported/`; an `unknown flag` error has empty stdout, so it rethrows via `cliFailure('GitHub checkPrStatus', …)`. Result: `shipStatus: failed`, `reviewConvergence.converged: false`, merge never attempted — even though the PR, checks, and threads are all fine. The reporter had to converge manually (`gh pr checks <n>` table output, `list-threads`, `gh pr merge`).

## Suggested fix

Probe once (e.g. `gh pr checks --help`) for `--json` support and, when absent, fall back to something the old CLI can do:

- parse the human-readable `gh pr checks <n>` table output (the provider already has a table-parse fallback for stdout lines — it just never gets stdout today because the exec throws first), or
- use `gh api repos/{owner}/{repo}/commits/{sha}/check-runs` (supported by old `gh`), or
- surface a clear "please upgrade gh" error naming the minimum version instead of a raw flag error.

Same class of issue may affect other `gh ... --json` call sites (e.g. `gh pr view --json` used for PR body append) — worth auditing them together. `supportsNativeWatch()` already probes the CLI once; a `supportsChecksJson()` probe next to it would fit the existing pattern.

## Context

- Consumer: `jpolvora/orchestrator`, SDW skills pinned at `fb643a9` (ships `github.cjs` with the `--json` call).
- Environment: Ubuntu system `gh 2.46.0-4` (no passwordless sudo, so upgrading the CLI is not an option there).
- Repro: any `sdw-ship-pr --poll-pr` run on that gh version; observed on two consecutive deliveries.


### Design Intent

Establish deterministic architectural standards, test criteria, and automated verification boundaries for fix: ship convergence fails on older gh without `pr checks --json` support.

### Prior Work Sweep

Reviewed existing workspace implementations and tracker references prior to specification formulation.

## Acceptance Criteria

- AC1: The system shall deliver requirements for remote work item #106: fix: ship convergence fails on older gh without `pr checks --json` support

## Notes

- Imported from github as item #106.
- All helper scripts and tooling anchors must use Node.js CommonJS (.cjs) using standard library modules only.
- Adhere strictly to the 3-Tier skill authoring standard and EARS acceptance criteria conventions.

## Out of Scope

| Feature | Reason |
|---------|--------|
| Unrelated architecture refactoring | Scope is strictly bounded to the requirements of 00096-us-106-fix-ship-convergence-fails-on-ol |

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
