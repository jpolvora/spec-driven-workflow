# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00138-us-208-fix-fail-fast-when-test-and-sdw
- **Run ID:** run-1797292672519-00138-us-208-fix-fail-fast-whe
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-14T23:57:53.486Z

## Decision Gaps & Resolutions

| Dimension | Question | Resolution | Source |
|---|---|---|---|
| state_persistence | Where should session state be persisted across runs? | (Recommended) Persist to .sdw/state/{runId}.state.json | Recommended default |

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 3
- **Gaps Resolved:** 1

## Technical Blueprint

- **Architectural Approach:** Enforce the pin at the process boundary where work starts, not via `engine-strict` alone (opt-in for consumers, and silent for direct `node scripts/...` gate invocations). Same shared check everywhere keeps the error text single-sourced.
- **Test Plan:** Simulated Node 26 start of `npm test`: expect immediate failure, zero tests executed.
- **Target Files:**

## Refined Spec Snapshot

```markdown
---
id: "208"
slug: 00138-us-208-fix-fail-fast-when-test-and-sdw
title: "fix: fail fast when test and sdw-run gates run under non-pinned Node (22.x required)"
source: github
sourceIssue: 208
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/208
type: bugfix
status: draft
specDate: 2026-12-14
---

# Specification — fix: fail fast when test and sdw-run gates run under non-pinned Node (22.x required)

## Description

Fail fast when the test suite or `sdw-run` gates start under a Node version outside the pinned range, instead of failing deep inside unrelated tests on a green tree.

## Evidence

- `package.json` pins `"engines": {"node": ">=22.20.0 <23"}` and `.nvmrc` pins 22, but the `test` script is a bare `node --test tests/*.test.cjs` with no runtime version check; no gate entry point under `skills/sdw-run/scripts/` checks `process.version` either.
- Three vault traps record the same root cause: `node22-pin-for-sdw-run-gates`, `repo-test-suite-requires-pinned-node-22-not-the-host-default-node-26` (retro zstd multi-frame test fails under host Node v26.14.0, passes under pinned Node v22.23.5), and `node-version-pin-gates`.

## Impact

Under a non-22.x host Node, failures surface inside unrelated tests and gates as apparent code regressions, costing review rounds that a single fail-fast message would prevent.

## Proposed fix

1. One dependency-free version check (Node standard library only) shared by the test entry point and every `sdw-run` verification gate.
2. On mismatch: exit before any test or gate work runs, one actionable error naming the required range (`>=22.20.0 <23`) and the fix (`nvm use`, per `.nvmrc`).
3. Regression test for the check itself that does not depend on the CI runner's host Node.

### Design Intent

Enforce the pin at the process boundary where work starts, not via `engine-strict` alone (opt-in for consumers, and silent for direct `node scripts/...` gate invocations). Same shared check everywhere keeps the error text single-sourced.

### Prior Work Sweep

Pin sources: `package.json` engines and `.nvmrc`. Gate entry points under `skills/sdw-run/scripts/`; test entry is the `npm test` script (`node --test tests/*.test.cjs`). No existing runtime version gate was found in `sdw_run.cjs` or `validate_spec.cjs`.

## Acceptance Criteria

- AC1: When the test suite starts under a Node version outside `>=22.20.0 <23`, the system shall fail before any test executes with one error naming the required range and the `nvm use` fix.
- AC2: When an `sdw-run` verification gate starts under a Node version outside `>=22.20.0 <23`, the gate shall apply the same shared check and fail before gate work begins.
- AC3: While running under Node 22.x, the system shall behave exactly as today for the test suite and the gates, with no new failures.
- AC4: When the version check is tested, the regression test shall reject a wrong-major version with the actionable message and shall accept a 22.x version without depending on the runner host Node.

## Invariants & Edge Cases

- Producers: `package.json` engines and `.nvmrc` declare the pin; the shared check reads the declared range rather than a second hard-coded copy where feasible.
- Consumers: `npm test`, direct `node --test tests/*.test.cjs`, and every `sdw-run` verification gate entry point.
- Ordering keys: the check runs before any test file loads or gate step executes; no timestamps or sequence fields are involved.
- Legacy data: n/a because the check reads only the running `process.version` and the declared pin; no persisted state is touched.
- Multi-attempt and failure-after-success sequences: repeated runs under a wrong Node fail identically every time; a correct-Node run after a failed run is unaffected because the check is stateless.

## Notes

- Imported from github as item #208; rewritten 2026-12-14 to the current spec standard.
- Post-delivery cleanup commands for the three traps are embedded in issue #208 until spec 00141 provides mechanical `sdw-memory forget`.
- All helper scripts and tooling anchors must use Node.js CommonJS (.cjs) using standard library modules only.
- Adhere strictly to the 3-Tier skill authoring standard and EARS acceptance criteria conventions.
- Zero new runtime dependencies (Node 22 standard library only); portable `/` paths.

## Out of Scope

| Feature | Reason |
|---------|--------|
| `engine-strict` or `.npmrc` pinning alone | Opt-in only, and does not cover direct `node` gate invocations |
| Upgrading or widening the pin beyond 22.x | Pin policy is unchanged; this spec only enforces the existing pin |

## Assumptions & Open Questions
| state_persistence | Persist to .sdw/state/{runId}.state.json | Grilling decision confirmed | y |


| Assumption | Chosen default | Rationale | Confirmed |
|------------|----------------|-----------|-----------|
| Workspace directory standards | Follow canonical .sdw workspace guidelines | Consistent developer ergonomics across projects | y |
| Error contract | Single error naming range `>=22.20.0 <23` and `nvm use` per `.nvmrc` | One actionable message beats per-surface variants | y |
| Check placement | Shared check at test and gate entry points, standard library only | Product guarantee: zero runtime dependencies | y |

## Definition of Ready (DoR)

| Readiness Item | Requirement | Verification Method |
|----------------|-------------|---------------------|
| Specification schema | YAML frontmatter and EARS acceptance criteria valid | Run validate_spec.cjs in authoring mode |
| Directory layout | Target workspace directories exist and are writable | File system check |
| Wrong-Node fixture | Check rejects a non-22 major without invoking the host Node | Unit test with injected version value |

## Validation & Observation Notes

### Telemetry & Observable Signals

- Version-mismatch exits print exactly one actionable error line naming the range and fix, with a non-zero exit code.
- Passing checks print nothing new under Node 22.x.

### Negative & Failing Test Scenarios

- Simulated Node 26 start of `npm test`: expect immediate failure, zero tests executed.
- Simulated Node 26 start of an `sdw-run` gate: expect immediate failure before any gate step.
- Simulated Node 22.x start: expect the suite and gates to run normally.

## Memory Reconciliation

- Consulted: `node22-pin-for-sdw-run-gates`, `repo-test-suite-requires-pinned-node-22-not-the-host-default-node-26`, and `node-version-pin-gates` (all active on the `ws-memo` backend; same root cause recorded three times), via `memo search "node 22 pin"` and the per-spec `sdw-memory query "00138 node 22 pin gates"` consult on 2026-12-14 (wrapper returned `node22-pin-for-sdw-run-gates` from local traps); constitution area files contained no Node pin statement to supersede the `package.json`/`.nvmrc` pin.
- Fixed by this spec: all three consulted traps, proven by AC1, AC2, and AC4 tests at delivery; forget them only after the fix verifies (commands in issue #208).
- Not fixed: n/a because every consulted trap describes this single defect and is retired by the same fix.
```
