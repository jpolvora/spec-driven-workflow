# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00137-us-207-fix-pr-check-wait-job-must-termi
- **Run ID:** run-1797293650589-00137-us-207-fix-pr-check-wait
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-15T00:14:11.433Z

## Harness Reload

- **Previous Slug:** 00138-us-208-fix-fail-fast-when-test-and-sdw
- **Changed Files:**
  - `skills/sdw-run/scripts/node_version_check.cjs`
  - `skills/sdw-run/scripts/sdw_run.cjs`
- **At Head:** 529829773be8a73c25f24b44aff3100948d68bf8

## Decision Gaps & Resolutions

| Dimension | Question | Resolution | Source |
|---|---|---|---|
| state_persistence | Where should session state be persisted across runs? | (Recommended) Persist to .sdw/state/{runId}.state.json | Recommended default |

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 3
- **Gaps Resolved:** 1

## Technical Blueprint

- **Architectural Approach:** Bounded, loud failure on unparseable check data: empty means broken, not pending. Applies to every PR-check wait surface (`sdw-ship-pr` convergence wait and documented manual recipes), reusing the 00132 progress-logging contract rather than inventing a second wait shape.
- **Test Plan:** Empty JSON projection on every poll: expect bounded retries, then a loud error naming the empty rollup.
- **Target Files:**
  - `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs`
  - `skills/sdw-spec/scripts/providers/github.cjs`
  - `tests/sdw_ship_pr_wait_progress.test.cjs`
  - `tests/sdw_ship_pr_convergence_checks.test.cjs`
  - `.sdw/specs/constitution/area-sdw-ship-pr.md`

## Refined Spec Snapshot

```markdown
---
id: "207"
slug: 00137-us-207-fix-pr-check-wait-job-must-termi
title: "fix: PR-check wait job must terminate on empty/malformed check rollup, not loop unbounded"
source: github
sourceIssue: 207
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/207
type: bugfix
status: draft
specDate: 2026-12-14
---

# Specification — fix: PR-check wait job must terminate on empty/malformed check rollup, not loop unbounded

## Description

Wait surfaces that poll PR checks through `gh pr checks --json` must terminate on an empty or malformed check rollup instead of looping unbounded, so a healthy wait is distinguishable from a hang.

## Evidence

- During the v0.13.0 promotion (PR #205), plain `gh pr checks 205` showed all terminal states (`promotion-guard pass`, `review pass`, `test pass` x2), while a polling loop over `gh pr checks 205 --json bucket,name --jq ...` printed an empty bucket string on every poll and never matched a terminal state until interrupted. Stderr was suppressed (`2>/dev/null`), hiding why the projection was empty.
- Current code maps buckets in `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs` (`bucketOf`, passed/failed/pending state sets around lines 1612-1621 and 2141) fed by `skills/sdw-spec/scripts/providers/github.cjs` (`gh pr checks --json name,state,bucket,link` at line 269, with `unknown` fallbacks at lines 291 and 309).

## Impact

A wait that cannot tell empty/malformed projections from pending checks hangs indefinitely on a green or broken rollup, and suppressed stderr removes the evidence needed to diagnose it.

## Proposed fix

1. Map the real `gh pr checks --json` bucket values (`pass`, `fail`, `pending`, `skipping`, `cancel`) explicitly in terminal-state detection.
2. Treat an empty or malformed projection as an error after a bounded number of retries, never as keep-waiting.
3. Never suppress stderr in wait loops; fail loudly with the raw output attached.
4. Bound every wait (max attempts/timeout) with segmented progress logging consistent with the spec 00132 convergence-wait contract, in both native-watch and bounded-poll modes.
5. Regression test: an empty or bucket-missing rollup terminates the wait with a clear error.

### Design Intent

Bounded, loud failure on unparseable check data: empty means broken, not pending. Applies to every PR-check wait surface (`sdw-ship-pr` convergence wait and documented manual recipes), reusing the 00132 progress-logging contract rather than inventing a second wait shape.

### Prior Work Sweep

Spec 00132 (`00132-us-197-sdw-ship-pr-convergence-waits-lo`, completed) owns convergence-wait progress logging; spec 00128 owns native-watch association on `gh` without `pr checks --json`; `tests/sdw_ship_pr_wait_progress.test.cjs` and `tests/sdw_ship_pr_convergence_checks.test.cjs` cover current wait behavior. Provider parsing lives in `skills/sdw-spec/scripts/providers/github.cjs`. Constitution current state in `.sdw/specs/constitution/area-sdw-ship-pr.md` (synthesized-through 102): native check watch is timeout-bounded with bounded-poll fallback (00128), convergence waits emit segmented progress in both modes (00132), and convergence never declares success before checks reach a terminal state.

## Acceptance Criteria

- AC1: The system shall map the `gh pr checks --json` bucket values `pass`, `fail`, `pending`, `skipping`, and `cancel` explicitly in terminal-state detection.
- AC2: If a check rollup projection is empty or malformed, then the wait shall fail with a clear error after a bounded number of retries instead of waiting indefinitely.
- AC3: When a wait fails on an unparseable or empty rollup, the system shall attach the raw output without suppressing stderr.
- AC4: While waiting in native-watch or bounded-poll mode, the system shall bound attempts and timeout and shall emit segmented progress logging.
- AC5: When the regression test runs against an empty or bucket-missing rollup, the wait shall terminate with a clear error instead of looping.

## Invariants & Edge Cases

- Producers: `gh` (via `skills/sdw-spec/scripts/providers/github.cjs` check queries) produces name/state/bucket/link rows; documented manual wait recipes in skill docs produce the same projections by hand.
- Consumers: `sdw-ship-pr` convergence and merge-settle waits, and any operator following the documented manual wait recipe.
- Ordering keys: retry budget and poll interval bound the wait; check rows have no ordering significance, only terminal-state membership per bucket value.
- Legacy data: `gh` versions lacking `pr checks --json` keep the existing fallback paths (spec 00128); their parsed output must still feed the same bounded terminal detection.
- Multi-attempt and failure-after-success sequences: retries are bounded and progress-logged (00132 contract); a failure after an earlier successful poll is reported as an error state, never silently resumed as pending.

## Notes

- Imported from github as item #207; rewritten 2026-12-14 to the current spec standard.
- All helper scripts and tooling anchors must use Node.js CommonJS (.cjs) using standard library modules only.
- Adhere strictly to the 3-Tier skill authoring standard and EARS acceptance criteria conventions.
- Zero new runtime dependencies (Node 22 standard library only); portable `/` paths.

## Out of Scope

| Feature | Reason |
|---------|--------|
| Changing `gh` itself or requiring a newer `gh` | The defect is in this product's wait logic, not the CLI |
| Reworking provider check parsing beyond the wait surface | Fallback parsing is owned by specs 00128 and the provider contract |

## Assumptions & Open Questions
| state_persistence | Persist to .sdw/state/{runId}.state.json | Grilling decision confirmed | y |


| Assumption | Chosen default | Rationale | Confirmed |
|------------|----------------|-----------|-----------|
| Workspace directory standards | Follow canonical .sdw workspace guidelines | Consistent developer ergonomics across projects | y |
| Bounded retry count | Reuse the existing convergence-wait bounds and progress logging from spec 00132 | One wait contract across native-watch and poll modes avoids divergent hang behavior | y |
| Manual recipes | Documented manual wait recipes get the same bounded, stderr-visible shape | The PR #205 hang occurred in a manual loop, not only in scripted waits | y |

## Definition of Ready (DoR)

| Readiness Item | Requirement | Verification Method |
|----------------|-------------|---------------------|
| Specification schema | YAML frontmatter and EARS acceptance criteria valid | Run validate_spec.cjs in authoring mode |
| Directory layout | Target workspace directories exist and are writable | File system check |
| Regression coverage | Empty and bucket-missing rollups terminate the wait in tests | New test beside `tests/sdw_ship_pr_wait_progress.test.cjs` |

## Validation & Observation Notes

### Telemetry & Observable Signals

- Segmented progress lines per poll segment, with attempt count and elapsed bound visible.
- Terminal error output includes the raw rollup projection and the underlying stderr text.

### Negative & Failing Test Scenarios

- Empty JSON projection on every poll: expect bounded retries, then a loud error naming the empty rollup.
- Rows missing bucket fields: expect the same bounded error, not an infinite pending state.
- Malformed JSON from `gh`: expect failure with raw output attached and no suppressed stderr.

## Memory Reconciliation

- Consulted: `gh-pr-checks-wait-empty-bucket-loop` (active trap on the `ws-memo` backend, describing this exact hang), `execsync-blocks-setinterval-heartbeat` (active, related wait-progress trap), and `ship-pr-needs-gh-json-checks` (active local-traps record: `gh` >= 2.60 needed for `pr checks --json` polling), returned by the per-spec `sdw-memory query` consult on 2026-12-14; constitution `area-sdw-ship-pr.md` read as current-state input.
- Fixed by this spec: `gh-pr-checks-wait-empty-bucket-loop`, proven by AC5 regression test at delivery; remove via the cleanup commands in issue #207 (mechanical forget arrives with spec 00141).
- Not fixed: `execsync-blocks-setinterval-heartbeat` remains active on purpose; it describes heartbeat blocking during native watch, a separate defect this spec does not change. `ship-pr-needs-gh-json-checks` also remains active as an environment guard; this spec makes every `gh` version fail bounded and loud on empty rollups rather than retiring the version requirement.
```
