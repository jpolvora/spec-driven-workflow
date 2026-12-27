---
id: "473"
slug: 00473-us-473-reject-scalar-json-artifacts-in
title: "Reject scalar JSON artifacts in sdw_runner completed_unterminated harvest"
source: github
sourceIssue: 473
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/473
type: feature
status: implemented
specDate: 2026-12-27
---
# Reject scalar JSON artifacts in sdw_runner completed_unterminated harvest

**Goal:** Make the multi-agent dispatch watchdog harvest only real contract output: `skills/sdw-run/scripts/sdw_runner.cjs` must not classify a dispatch as `completed_unterminated` / `completed_recovered` when the `--evidence` or `--artifact` file contains a scalar JSON value such as `null`, `false`, `0`, or `"x"`.

**Why:** Post-merge watch verification of PR #472 (spec 00468, merge `320a14df6b2f992e07de30dc2e8270d3325977f5`) proved that `isValidContractOutput()` returns `true` for the JSON scalars `null`, `""`, `"x"`, `true`, `false`, and `0`, while correctly returning `false` only for `[]` and `{}`. A hung child that writes `null` to its evidence file is therefore terminated and reported `ok: true`, `status: "completed_recovered"`, `failureClass: "completed_unterminated"`, `recoveryAction: "harvest_and_continue"` with exit code `0`, even though no valid evidence, verdict, or report contract output exists. A minimum five-case probe (`null`, `""`, `false`, `0`, `"x"`) reproduced the false harvest in 5/5 cases (421-527 ms each) against the merged commit. Spec 00468 AC3 requires the artifact to parse as valid non-empty contract output, and NS2 requires malformed or empty evidence to never harvest; scalar JSON sits in neither the valid-object contract shape nor the NS2-tested cases, so it slips through as a false success that can let `sdw-run` continue on missing evidence.

**User-visible change:** A dispatch whose evidence file holds only a JSON scalar is treated like malformed evidence (classified by idle/wall timeout, never harvested), while dispatches writing a non-empty JSON object or array still harvest as `completed_recovered`.

**Scope:** Tighten artifact validity in `skills/sdw-run/scripts/sdw_runner.cjs` (`isValidContractOutput`, consumed by `readArtifactState`, the watchdog poll harvest path, and `reconcileRunnerRecords`) so only non-empty JSON objects and non-empty JSON arrays count as valid contract output, and extend the durable watchdog regression tests in `tests/sdw_run_dispatch.test.cjs` with scalar payloads (`null`, `false`, `0`, string) alongside the existing empty/malformed/`{}` NS2 cases.

**Out of scope:** Automatic git commit or push, and remote or cross-machine syncing.

**Human-owned decisions:** None.

## Implementation Plan

### Prior Work Sweep

Inspected the merged `skills/sdw-run/scripts/sdw_runner.cjs` at commit `320a14df6b2f992e07de30dc2e8270d3325977f5`, spec 00468 AC3/NS2, and the watchdog tests in `tests/sdw_run_dispatch.test.cjs`. Confirmed `isValidContractOutput('null')`, `isValidContractOutput('false')`, `isValidContractOutput('0')`, and `isValidContractOutput('"x"')` all return `true`, and confirmed with an isolated fake-CLI probe that each scalar payload written to `--evidence` by a hung child exits `0` as `completed_recovered` instead of falling back to `stale_no_activity`.

### Ordered Steps

1. Tighten `isValidContractOutput` in `skills/sdw-run/scripts/sdw_runner.cjs` so parsed JSON scalars (`null`, boolean, number, string) return `false` and only non-empty objects/arrays return `true`, keeping the `reconcileRunnerRecords` harvest decision on the same predicate.
   - Done when: scalar payloads are invalid, the existing valid-object fixture still harvests, and empty/malformed/`{}` cases still fall back to `stale_no_activity`.

2. Add scalar regression cases (`null`, `false`, `0`, `"x"`) to the NS2 watchdog test in `tests/sdw_run_dispatch.test.cjs` asserting non-harvest, `failureClass: "stale_no_activity"`, `recoveryAction: "stop"`, and non-zero exit for a mandatory role.
   - Done when: the focused dispatch tests pass and fail if any scalar payload harvests as `completed_recovered`.

### Exact Files and Symbols

- `skills/sdw-run/scripts/sdw_runner.cjs` (`isValidContractOutput`, `readArtifactState`, watchdog poll harvest, `reconcileRunnerRecords`)
- `tests/sdw_run_dispatch.test.cjs` (NS2 scalar cases)

### Acceptance Criteria

- AC1: When a dispatched child writes only a JSON scalar (`null`, `false`, `0`, or a string) to the `--evidence`/`--artifact` file and stays alive past `completionGraceMs`, the system shall not harvest it as `completed_unterminated` and shall classify the dispatch by the idle or wall-clock path instead.
- AC2: When the artifact contains a valid non-empty JSON object or non-empty JSON array unchanged for `completionGraceMs`, the system shall still return `ok: true` with `status: "completed_recovered"` and `recoveryAction: "harvest_and_continue"`.
- AC3: When `node --test tests/sdw_run_dispatch.test.cjs` runs, the system shall pass with exit code `0`, including scalar NS2 cases that fail if a scalar harvests.

## Invariants & Edge Cases

- **Producers & consumers:** `sdw_runner.cjs` produces the harvest decision; `sdw-run` step 4/5/7 consumers trust `ok: true` / `completed_recovered` to continue the pipeline, so a false harvest must be impossible for scalar artifacts.
- **Ordering keys:** None; validity is a pure function of artifact content.
- **Legacy data:** Existing valid object/array evidence files keep harvesting; only scalar contents change verdict.
- **Multi-attempt/failure-after-success sequences:** A retry attempt writing a valid object still recovers normally; a scalar write followed by a valid object rewrite resets the unchanged-signature grace window as today.

### Negative scenarios

- NS1 (AC1): `null`, `false`, `0`, and `"x"` evidence payloads from a hung child must never exit `0` as `completed_recovered`.
- NS2 (AC2): Tightening validity must not break harvesting of the existing valid evidence-object fixture.
- NS3 (AC3): The focused dispatch test file failing must block delivery.

### Validation commands

- `node --test tests/sdw_run_dispatch.test.cjs`
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>`
- `npm test`

## Memory Reconciliation

- Consulted: merged spec 00468 AC3/NS2 and `skills/sdw-run/scripts/sdw_runner.cjs` at merge `320a14df6b2f992e07de30dc2e8270d3325977f5`; evidence from isolated `/tmp` probes run during post-merge watch verification of PR #472.
- Fixed by this spec: scalar JSON artifacts harvesting as completed work.
- Not fixed: n/a.
