---
id: "540"
slug: 00540-us-540-test-sdw-cleanup-add-durable-reg
title: "test(sdw-cleanup): add durable regression coverage for 00535 state-artifact classifiers"
source: github
sourceIssue: 540
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/540
type: task
status: implemented
specDate: 2026-12-29
---
# test(sdw-cleanup): add durable regression coverage for 00535 state-artifact classifiers

**Goal:** Restore durable top-level regression coverage in `tests/` for the four `sdw-cleanup` state-artifact classifiers introduced by spec `00535` (batch manifests, ship-pr run logs, runner dispatch records, and scm-created receipts), alongside symlink confinement, deterministic scan JSON, and stale-plan refusal, while staying strictly within the `00434` test-corpus ceiling.
**Why:** Spec `00535` retired its change-scoped conformance suite (`tests/conformance/00535-us-535-fix-sdw-cleanup-classify-complet/sdw_cleanup_state_artifacts.test.cjs`) in commit `38113618` with `promoted: []`, leaving `cleanup_core.cjs` state-artifact classifiers (`classifyBatchManifest`, `classifyShipPrLog`, `classifyRunnerRecord`, `classifyScmCreatedReceipt`) with zero durable regression tests in `tests/`. Because the top-level suite sits at `87` files and `1,938` `test()` calls — exactly at the `1,938`-call ceiling — new durable tests must live as nested `t.test(...)` subtests inside an existing top-level `test()` block.
**User-visible change:** No CLI, config, or classifier behavior changes; `npm test` will exercise durable regression coverage for `sdw-cleanup` state-artifact classification and plan safety on every local run and CI pass.
**Scope:** Add temp-git-repository regression subtests inside `tests/sdw_auto_cleanup_feature_branches.test.cjs` exercising the public `skills/sdw-cleanup/scripts/cleanup_core.cjs` contract (`scanProject`, `buildPlan`, `writePlan`, `applyPlan`) and `skills/sdw-cleanup/scripts/sdw_cleanup.cjs` CLI.
**Out of scope:** Changing production code under `skills/sdw-cleanup/` (stale-slug fallback belongs to `00538` and missing-state fallback belongs to `00539`), introducing extra top-level suite files, raising the `00434` limit, or rewriting prior `00117` branch assertions.
**Human-owned decisions:** Confirm housing the durable `sdw-cleanup` state-artifact subtests inside the existing `tests/sdw_auto_cleanup_feature_branches.test.cjs` suite so the repository remains at `87` files / `1,938` top-level `test()` calls.

## Description

Spec `00535` added four terminal-evidence state-artifact classifiers to `skills/sdw-cleanup/scripts/cleanup_core.cjs`, but its disposition record (`.sdw/state/00535-us-535-fix-sdw-cleanup-classify-complet.conformance-disposition.json`) retired the 616-line conformance file (`tests/conformance/00535-us-535-fix-sdw-cleanup-classify-complet/sdw_cleanup_state_artifacts.test.cjs`, deleted in commit `38113618`) without promoting a durable replacement into `tests/`. Current `tests/` files contain zero direct tests for `cleanup_core.cjs` or `sdw_cleanup.cjs`; the only cleanup-named suites (`tests/sdw_auto_cleanup_feature_branches.test.cjs` and `tests/sdw_auto_cleanup_gating_protection.test.cjs`) cover `00117` post-merge branch auto-cleanup.

Per `node skills/sdw-run/scripts/conformance_tests.cjs audit --check`, the current top-level corpus holds `87` files and `1,938` top-level `test()` calls (`53` legacy candidates, `0` unexplained) against the `00434` ceiling of `100` files and `1,938` `test()` calls. Because `extractTestCases()` counts standalone `test(` declarations and excludes property calls (`t.test(`), nesting the new durable subtests inside an existing top-level `test()` block in `tests/sdw_auto_cleanup_feature_branches.test.cjs` (`6` existing `test()` calls, classified `keep` with durable-contract rationale) preserves `0` added files and `0` added top-level `test()` calls.

### Design Intent

Add contract-level, self-contained temp-git-repository regression tests in `tests/sdw_auto_cleanup_feature_branches.test.cjs` that survive internal refactors of `cleanup_core.cjs`, preserve all existing `00117` assertions byte-for-byte, and hold the top-level corpus strictly within `00434` limits.

## Implementation Plan

### Prior Work Sweep

- Inspected `skills/sdw-cleanup/scripts/cleanup_core.cjs` (`scanProject`, `classifyEntry`, `classifyStatePath`, `classifyBatchManifest`, `classifyShipPrLog`, `classifyRunnerRecord`, `classifyScmCreatedReceipt`, `collectRunEvidence`, `parseRegistryMeta`, `buildPlan`, `writePlan`, `applyPlan`) and `skills/sdw-cleanup/scripts/sdw_cleanup.cjs` (`scan`, `clean`). Note that `cleanup_core.cjs` exposes `scanProject` (not `scanStateArtifacts`) as its public scan entry point and keeps the four classifier functions internal.
- Inspected `.sdw/specs/00535-us-535-fix-sdw-cleanup-classify-complet.md`, `skills/sdw-cleanup/references/cleanup_protocol.md`, and the retired conformance test history from commit `38113618~1`.
- Audited `tests/` (`tests/sdw_auto_cleanup_feature_branches.test.cjs`, `tests/sdw_auto_cleanup_gating_protection.test.cjs`) and ran `node skills/sdw-run/scripts/conformance_tests.cjs audit --check`: `87` files / `1,938` `test()` calls (ceiling `100` files / `1,938` `test()` calls; `0` unexplained candidates).
- Checked sibling specs `00538` (stale `specSlug` fallback in `classifyScmCreatedReceipt`) and `00539` (missing canonical run-state fallback for pre-existing runner/ship artifacts, delivered and recorded in `cleanup_protocol.md`); missing-run-state ship-pr logs therefore follow the delivered `00539` registry-completed fallback (aligned by `00547`), not a blanket `warn`.

### Files & Symbols

- `tests/sdw_auto_cleanup_feature_branches.test.cjs`:
  - Update the final existing top-level `test('00117 AC3: with the option true, after observed MERGED plus branch sync the remote and local head branches are deleted and the outcome recorded', async (t) => { ... })` signature from `async () =>` to `async (t) =>` and append nested `await t.test(...)` subtests covering all `00535` state-artifact classifiers, symlink confinement, deterministic scan JSON, and stale-plan refusal.
  - Add local temp-git-repository fixture helpers inside `tests/sdw_auto_cleanup_feature_branches.test.cjs` (using `fs.mkdtempSync(path.join(os.tmpdir(), ...))` cleaned via `st.after(...)`) requiring `../skills/sdw-cleanup/scripts/cleanup_core.cjs`.
- Read-only subjects under test (no edits):
  - `skills/sdw-cleanup/scripts/cleanup_core.cjs`: `scanProject`, `buildPlan`, `writePlan`, `applyPlan`, `computePlanHash` (exercising internal `collectRunEvidence`, `parseRegistryMeta`, `classifyStatePath`, `classifyBatchManifest`, `classifyShipPrLog`, `classifyRunnerRecord`, `classifyScmCreatedReceipt`).
  - `skills/sdw-cleanup/scripts/sdw_cleanup.cjs`: `scan --root <dir> --json` CLI verification.
  - `skills/sdw-run/scripts/conformance_tests.cjs`: `audit --check` (`buildTestCorpusAudit`, `extractTestCases`).

### Steps

1. Add reusable temp-git-repository fixture helpers in `tests/sdw_auto_cleanup_feature_branches.test.cjs` that initialize an isolated git repo with `.sdw/specs/index.specs.md`, `.sdw/state/`, and clean teardown via `st.after()`, while not altering existing `00117` cases.
   Done when: `node --test tests/sdw_auto_cleanup_feature_branches.test.cjs` exits `0` with all `6` existing `00117` tests passing unchanged.
2. Convert the existing `00117 AC3` top-level `test(...)` callback in `tests/sdw_auto_cleanup_feature_branches.test.cjs` to accept `(t)` and add nested `await t.test(...)` subtests covering terminal, non-terminal, and missing/invalid-evidence branches for `classifyBatchManifest`, `classifyShipPrLog`, `classifyRunnerRecord`, and `classifyScmCreatedReceipt` via `scanProject`.
   Done when: all four classifier subtest groups pass under `node --test tests/sdw_auto_cleanup_feature_branches.test.cjs` and assert `category`, `reason`, `evidence`, `action`, and `disposablePaths`.
3. Add nested `await t.test(...)` subtests in the same top-level `test()` block covering symlink confinement (escaping symlink stays `warn` and `applyPlan` refuses deletion), deterministic byte-identical scan JSON (sorted POSIX paths, no mtime/filename heuristics, preserved `00531` `cleanup-plans/` and `.sdw/verify/` verdicts), and stale-plan refusal plus partial-apply `skipped` replay via `buildPlan`, `writePlan`, and `applyPlan`.
   Done when: `node --test tests/sdw_auto_cleanup_feature_branches.test.cjs` exits `0` with every nested subtest green.
4. Verify repository corpus-ceiling compliance and full suite green status.
   Done when: `node skills/sdw-run/scripts/conformance_tests.cjs audit --check` reports `87` files and `1,938` `test()` calls (`exceedsCeiling.files === false`, `exceedsCeiling.testCalls === false`, `unexplainedCandidates.length === 0`) and `npm test` exits `0`.

### Acceptance Criteria

- AC1: When the durable cleanup regression subtests scan temp git repositories containing top-level batch manifests, the system shall verify that terminal manifests with all terminal queue or items entries classify as disposable with cited batch evidence, while unreadable, schema-incomplete, non-terminal, or partially non-terminal manifests classify as keep.
- AC2: When durable cleanup subtests scan ship-pr run logs, the system shall verify that unblocked terminal logs classify disposable with run-state evidence, non-terminal or blocked logs classify keep, and missing-state logs classify disposable via the 00539 registry-completed fallback for a unique completed or archived spec with no blocker, else warn.
- AC3: When the durable cleanup regression subtests scan temp git repositories containing runner dispatch records, the system shall verify that terminal records with endedAt and an evidenceFile under a terminal unblocked run directory classify as disposable with cited run evidence, while unreadable, in-progress, missing-endedAt, outside-stateDir, or unresolvable records classify as keep.
- AC4: When the durable cleanup regression subtests scan scm-created receipts, the system shall verify that receipts resolving uniquely by slug, provider-id, or title to an unblocked completed or archived spec classify as disposable, while unreadable, missing-slug, pending, or blocked receipts classify as keep and unresolvable or ambiguous receipts classify as warn.
- AC5: When a symlink under stateDir resolves outside the project root with a filename matching any state-artifact pattern, the system shall verify through durable regression subtests that scanProject classifies the symlink as warn and applyPlan refuses deletion without modifying the external target.
- AC6: When scanProject runs twice on an unchanged temp git repository, the system shall verify through durable regression subtests that the emitted JSON is byte-identical with paths sorted in POSIX order, unknown or old-mtime files never classify disposable, and cleanup-plans and verify artifacts stay keep or warn.
- AC7: When a cleanup plan becomes stale after state transitions or new entries appear before applyPlan runs, the system shall verify through durable regression subtests that applyPlan refuses the apply without deleting any file and that re-applying a confirmed plan skips already-removed paths.
- AC8: The system shall house all new durable cleanup regression coverage as nested t.test subtests inside an existing top-level test block in tests/sdw_auto_cleanup_feature_branches.test.cjs, adding zero new test files and zero new top-level test calls so conformance_tests.cjs audit --check passes within the 100-file and 1,938-test ceiling.

### Negative scenarios

- NS1: A batch manifest with a non-terminal item, missing `queue`/`items` array, or malformed JSON must classify as `keep` and never appear in `disposablePaths`. (AC1)
- NS2: A ship-pr log whose canonical run state is missing must classify as `disposable` via the registry-completed fallback when it resolves to a unique completed or archived specification with no blocking non-terminal run state, and as `warn` when the fallback does not resolve (pending, unknown, ambiguous, or blocked); a log naming a paused or batch-blocked run must classify as `keep` and never disposable, even when its filename embeds a completed specification slug. (AC2)
- NS3: A runner dispatch record with non-terminal status, missing or blank `endedAt`, `evidenceFile` resolving outside `stateDir`, or an unresolvable run directory must classify as `keep`. (AC3)
- NS4: An scm-created receipt with malformed JSON, a missing direct slug, a pending specification, or a non-terminal blocking run must classify as `keep`, while a receipt with no resolvable reference or multiple matching registry rows must classify as `warn`. (AC4)
- NS5: A symlink under `stateDir` resolving outside the project root (even when named `batch-done.json` or `ship-pr-run-1.log`) must classify as `warn`, and `applyPlan` must refuse any crafted plan targeting it while leaving the external target untouched. (AC5)
- NS6: An unknown untracked file under `stateDir` with a backdated filesystem timestamp, a `stateDir/cleanup-plans/*.json` artifact, and a `.sdw/verify/` entry must stay `keep` or `warn`, never `disposable`. (AC6)
- NS7: A plan written before a state transition or before a new untracked state artifact appears (or after a planned entry reclassifies away from `disposable`) must cause `applyPlan` to fail closed with zero deletions, and adding any new top-level `test()` call or new `tests/*.test.cjs` file must fail `conformance_tests.cjs audit --check`. (AC7, AC8)

### Validation commands

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00540-us-540-test-sdw-cleanup-add-durable-reg.md`
- `node --test tests/sdw_auto_cleanup_feature_branches.test.cjs`
- `node skills/sdw-run/scripts/conformance_tests.cjs audit --check`
- `npm test`

## Invariants & Edge Cases

- INV1 (Producers): Temp-git fixtures construct `batch-*.json`, `ship-pr-*.log`, `runner/*.json`, `scm-created/*.json`, `*.state.json`, and `index.specs.md` strictly inside `os.tmpdir()` directories cleaned up via `st.after()`; no production producer code under `skills/` is modified and no repository working-tree files are written during test execution. (AC1, AC2, AC3, AC4, AC8)
- INV2 (Consumers): Regression subtests consume only the public `cleanup_core.cjs` exports (`scanProject`, `buildPlan`, `writePlan`, `applyPlan`) and `sdw_cleanup.cjs` CLI JSON contract rather than private helpers, keeping the suite durable across internal refactors. (AC1, AC2, AC3, AC4, AC5, AC6, AC7)
- INV3 (Ordering keys): `scanProject` output ordering depends solely on project-relative POSIX path sorting and never on filesystem mtimes or directory traversal order, verified via backdated timestamps and byte-identical repeated-scan assertions. (AC6)
- INV4 (Legacy data): All existing `00117` assertions in `tests/sdw_auto_cleanup_feature_branches.test.cjs` stay intact and pre-existing `00531` shapes (`cleanup-plans/*.json`, `.sdw/verify/`, unknown legacy files) retain `keep`/`warn` verdicts; the delivered stale-slug fallback (`00538`) and missing-run-state registry-completed fallback (`00539`, aligned here by `00547`) are pinned by the durable tests exactly as specified in `cleanup_protocol.md`. (AC4, AC6, AC8)
- INV5 (Multi-attempt/failure-after-success sequences): Re-applying a confirmed plan after a partial deletion reports already-removed paths in `skipped` without error, while any state transition or newly appearing in-scope entry between `buildPlan` and `applyPlan` refuses the entire apply before deleting any path. (AC7)

## Out of Scope

| Feature | Reason |
|---------|--------|
| Production changes to `skills/sdw-cleanup/` | Stale-slug fallback (`00538`) and missing-run-state fallback (`00539`) are tracked in separate specifications |
| New top-level `tests/*.test.cjs` files or additional top-level `test()` calls | Repository is at the `00434` ceiling (`87` files / `1,938` `test()` calls; ceiling `100` / `1,938`) |
| Altering existing `00117` assertions | Existing post-merge branch auto-cleanup coverage stays intact |

## Assumptions & Open Questions

| Assumption | Chosen default | Rationale | Confirmed |
|------------|----------------|-----------|-----------|
| Host file for durable `sdw-cleanup` subtests | Nest `await t.test(...)` subtests inside the existing `00117 AC3` `test()` block in `tests/sdw_auto_cleanup_feature_branches.test.cjs` | Keeps `0` new files and `0` new top-level `test()` calls (`extractTestCases` excludes `t.test(`) so `conformance_tests.cjs audit --check` passes | y |

## Definition of Ready (DoR)

| Readiness Item | Requirement | Verification Method |
|----------------|-------------|---------------------|
| Specification schema | YAML frontmatter (`type: task`, `status: awaiting-approval`) and EARS acceptance criteria valid | `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00540-us-540-test-sdw-cleanup-add-durable-reg.md` |
| Corpus audit baseline | Current counts confirmed (`87` files / `1,938` `test()` calls; ceiling `100` / `1,938`; `0` unexplained) | `node skills/sdw-run/scripts/conformance_tests.cjs audit --check` |
| Target host test suite | `tests/sdw_auto_cleanup_feature_branches.test.cjs` exists, passes, and holds `decision: keep` | `node --test tests/sdw_auto_cleanup_feature_branches.test.cjs` |

## Validation & Observation Notes

### Telemetry & Observable Signals

- `node --test tests/sdw_auto_cleanup_feature_branches.test.cjs` prints every nested `t.test(...)` subtest result and exits `0`.
- `node skills/sdw-run/scripts/conformance_tests.cjs audit --check` reports `fileCount: 87`, `testCallCount: 1938`, `exceedsCeiling: { files: false, testCalls: false }`, and `unexplainedCandidates: []`.
- `npm test` exits `0` across the full top-level product test suite with no temporary directories left behind in the repository.

### Negative & Failing Test Scenarios

- NS1 (Batch manifest rejection): unreadable JSON, missing `queue`/`items`, non-terminal batch status, or any non-terminal item classifies `keep` and stays excluded from `disposablePaths`.
- NS2 (Ship-pr log rejection): missing canonical run state classifies `disposable` via the registry-completed fallback for a unique completed or archived specification with no blocking run state, `warn` when the fallback does not resolve (pending, unknown, ambiguous, or blocked), and paused/blocked run state classifies `keep`, even for a completed spec slug.
- NS3 (Runner record rejection): invalid JSON, non-terminal status, missing `endedAt`, `evidenceFile` outside `stateDir`, or unmatched run directory classifies `keep`.
- NS4 (SCM-created receipt rejection): invalid JSON, missing direct slug, pending spec, or run-blocked spec classifies `keep`; unresolvable or multi-match receipt classifies `warn`.
- NS5 (Symlink escape rejection): escaping symlink under `stateDir` classifies `warn` regardless of matching artifact filename, and `applyPlan` refuses deletion leaving the external target byte-identical.
- NS6 (Heuristics & 00531 preservation): backdated unknown state file, `cleanup-plans/*.json`, and `.sdw/verify/` artifacts never classify `disposable`.
- NS7 (Stale-plan & corpus-ceiling failure): stale plan (post-transition, reclassified entry, or new scan entry) throws a refusal error in `applyPlan` with zero files deleted; adding any top-level `test()` call breaches the `1,938` ceiling in `audit --check`.

## Memory Reconciliation

- Consulted: `node skills/sdw-memory/scripts/sdw_memory.cjs query "sdw-cleanup cleanup_core test corpus ceiling 00434" --backend auto` returned 5 hints (`area-general.md`, `ship-pr-needs-gh-json-checks`, and prior `00117` run history; `spec-memo` skipped because `memo` CLI is absent from `PATH`); none conflict with this test-only specification.
- Fixed by this spec: n/a because no consulted trap is recorded for `sdw-cleanup` test coverage.
- Not fixed: n/a because no consulted trap is recorded for `sdw-cleanup` test coverage.
