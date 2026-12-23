# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00178-us-273-perf-sdw-run-ship-pr-dedupe-test-gates
- **Run ID:** run-1797477251621-00178-us-273-perf-sdw-run-ship
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-17T03:14:21.708Z

## Harness Reload

- **Previous Slug:** 00177-us-272-perf-sdw-run-slim-judge-review-loop
- **Changed Files:**
  - `skills/sdw-run/references/orchestrator_protocol.md`
  - `skills/sdw-run/references/role_briefs.md`
  - `skills/sdw-run/references/split_judge_protocol.md`
  - `skills/sdw-run/scripts/review_evaluator.cjs`
  - `skills/sdw-run/scripts/score_evaluator.cjs`
  - `skills/sdw-run/scripts/sdw_run.cjs`
  - `skills/sdw-run/templates/judge-step4-gate-unavailable.md`
  - `skills/sdw-run/templates/judge-step4-gate.md`
- **At Head:** 2d55be2acacf01393ec886f0e8014f448c2e83ca

## Decision Gaps & Resolutions

Clean check: all decision dimensions covered. No gaps required resolution.

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 4
- **Gaps Resolved:** 0

## Technical Blueprint

- **Architectural Approach:** Make `sdw-run` Step 4 record its test-gate outcome keyed by a content tree hash, and make the Step 8 local test gate in both the internal path (`sdw-run`) and the delegated/standalone path (`sdw-ship-pr`) skip rerunning the test suite only when that record shows a passing test gate for the exact same tree. Any change to HEAD or the working tree (including untracked test files added by the run) invalidates the record and reruns the gate fail-closed. CI checks stay unchanged and remain the independent final gate.
- **Test Plan:** Step 4 test gate fails on a tree: expect record status `failed` (or no passing record), and both Step 8 internal and ship-pr test gates execute the suite rather than skip.
- **Target Files:**
  - `skills/sdw-run/scripts/sdw_run.cjs`
  - `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs`
  - `skills/sdw-run/scripts/gate_record.cjs`
  - `skills/sdw-run/scripts/implementation_runner.cjs`
  - `skills/sdw-run/scripts/state_manager.cjs`
  - `tests/sdw_ship_pr.test.cjs`
  - `tests/sdw_ship_pr_wait_progress.test.cjs`
  - `tests/sdw_00152_review_fix_round1.test.cjs`
  - `tests/sdw_run_implementation.test.cjs`
  - `tests/sdw_gate_record.test.cjs`
  - `skills/sdw-run/references/orchestrator_protocol.md`
  - `skills/sdw-ship-pr/references/ship_protocol.md`
  - `docs/index.html`
  - `scripts/build-site.cjs`
  - `skills/sdw-spec/scripts/validate_spec.cjs`
  - `skills/sdw-rules/scripts/sdw_rules.cjs`
  - `tests/sdw_site.test.cjs`
  - `tests/sdw_site_interactions.test.cjs`

## Refined Spec Snapshot

```markdown
---
id: "273"
slug: 00178-us-273-perf-sdw-run-ship-pr-dedupe-test-gates
title: "perf(sdw-run,sdw-ship-pr): dedupe Step 4 and Step 8 test gates via tree-hash gate record"
source: github
sourceIssue: 273
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/273
type: feature
status: ready-to-implement
specDate: 2026-12-16
---
# perf(sdw-run,sdw-ship-pr): dedupe Step 4 and Step 8 test gates via tree-hash gate record

### Goal

Make `sdw-run` Step 4 record its test-gate outcome keyed by a content tree hash, and make the Step 8 local test gate in both the internal path (`sdw-run`) and the delegated/standalone path (`sdw-ship-pr`) skip rerunning the test suite only when that record shows a passing test gate for the exact same tree. Any change to HEAD or the working tree (including untracked test files added by the run) invalidates the record and reruns the gate fail-closed. CI checks stay unchanged and remain the independent final gate.

### Why

Batch `batch-1797409623403` (specs 00175/00174/00169/00168/00161/00166) showed the same full suite running three or more times per specification: the Step 4 verification gate (often widened to full by `shared-delta` in 5 of 6 runs, ~180s for 128-159 test files), the Step 8 local ship gate in `sdw-ship-pr` before push, and CI after the PR opens. Neither `skills/sdw-run/scripts/sdw_run.cjs` nor `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs` keeps a tree-hash gate record today: the only hashes are per-task dispatch baselines (`state.steps[4].dispatch.baseline`), not a record of which tree the Step 4 test gate passed on. Roughly 9 minutes per spec is spent repeating tests that already passed on an unchanged tree.

### User-visible change

- After the Step 4 test gate runs in `sdw-run`, the run writes a test-gate record keyed by a tree hash covering HEAD plus working-tree state, including untracked files the test command would execute.
- At Step 8, local test gates in `sdw-run` (internal branch) and `sdw-ship-pr` (delegated or standalone after a run) reuse the recorded passing test gate and skip the full-suite rerun only when the recorded status is `passed` and the current tree hash matches.
- Any tree mismatch, a missing/corrupt/stale record, or a failed Step 4 gate causes the test gate to run normally and fail closed.
- CI workflows and checks are untouched; CI always runs the suite.
- Regression tests pin unchanged-tree skip, changed-file rerun, added-test-file rerun, missing-record rerun, and failed-gate-no-skip.

### Scope

In scope: a shared `skills/sdw-run/scripts/gate_record.cjs` (tree hashing, record read/write, reuse evaluation), Step 4 gate recording in `skills/sdw-run/scripts/sdw_run.cjs`, Step 8 internal test-gate reuse in `sdw_run.cjs`, `sdw-ship-pr` test-gate reuse in `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs`, run-state/board evidence, and regression tests. The record shape is intentionally a plain JSON file usable later by issue #272 (judge gate reuse).

### Out of scope

| Feature | Reason |
|---------|--------|
| Changing affected-test selection or `shared-delta` fallback behavior | Closed issue #235 behavior is retained; only rerunning an unchanged tree is removed |
| Changing CI workflows or skipping CI checks | CI remains the independent full-suite gate |
| Reusing the record in the judge gate or review internals | Issue #272 companion spec; this spec only defines a reusable record shape |
| Skipping build, security, prepare-discovery, closing-reference, or review gates | Only the local test-suite rerun is deduplicated |
| Cross-run caching or content-addressed test caching | Only the exact tree whose Step 4 test gate passed is reused |
| New config switches | Dedupe is automatic and fail-closed; no new config keys |

### Human-owned decisions

- The gate record is a durable file-based JSON contract under the configured state directory (`.sdw/state/{specSlug}.gate-record.json`, resolved through the same state-dir resolution as run state), not only an in-memory field, so standalone `sdw-ship-pr` can consume it after `sdw-run` exits.
- Reuse is fail-closed on every uncertainty: unreadable/malformed/version-mismatched record, spec slug mismatch, non-passed test status, or hash mismatch all rerun the gate.
- The tree hash covers HEAD and all working-tree changes and untracked non-ignored files (excluding `.sdw/state`, worktrees, sandbox, and `.git`), so a test file added by the run invalidates an earlier record.
- `sdw-run` Step 8 delegates to `sdw-ship-pr` with `--run-id`; `--skip-tests` keeps its existing meaning for the internal branch, while the record check lets `sdw-ship-pr` skip on its own when run standalone without `--skip-tests`.
- No configuration switch or `--force-rerun-tests` flag is added in this spec; tests can still force execution by changing config or passing normal existing options only if already supported.

## Implementation Plan

### Prior Work Sweep

Reviewed `skills/sdw-run/scripts/sdw_run.cjs` (`runVerificationGates` lines 968-1207, Step 4 `gates` assignment at 2761/2767/5469/5673, Step 8 internal gate lines 3734-3898, delegated ship invocation lines 3943-3975), `skills/sdw-run/scripts/implementation_runner.cjs` (`captureDispatchBaseline` lines 459-507, `hashFile` lines 486-495, dispatch baseline hashes), `skills/sdw-run/scripts/state_manager.cjs` (`resolveStateDir`, `getStateFilePath`, `loadRunState`/`saveRunState`), `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs` (gate board lines 1548-1648, `evaluateRunStateGate` lines 885-955, `--skip-tests` lines 1630-1635, standalone path, review-fix selection lines 2300-2330), and tests (`tests/sdw_ship_pr.test.cjs`, `tests/sdw_ship_pr_wait_progress.test.cjs`, `tests/sdw_00152_review_fix_round1.test.cjs`, `tests/sdw_run_implementation.test.cjs`). Searched the vault with `memo search "gate record dedupe test gates tree hash"`; no records matched. Existing hashes are metadata/path baselines for task dirt detection, not a gate-result record keyed by full tree content.

### Dependency

None blocking. Depends on existing Node.js 22 standard library `crypto`/`child_process` only. `sdw-ship-pr` already requires sibling `sdw-run` modules by relative path (`../../sdw-run/scripts/test_selection.cjs` at `sdw_ship_pr.cjs:2325`), so requiring `../../sdw-run/scripts/gate_record.cjs` follows the established pattern. Companion issue #272 (judge gate reuse) is out of scope but should be able to consume the same record file and evaluator.

### Evidence (verified in this repository, 2026-12-16)

- `runVerificationGates` (`skills/sdw-run/scripts/sdw_run.cjs:968`) writes `gates.test` with `status`, `scope`, `fallbackReason`, `selected`, `total`, `durationMs`, and `selectorMs` at lines 1161/1171, but no tree hash or persistent gate record. Callers persist `state.steps[4].gates` at lines 2761/2767/5469/5673.
- Step 8 internal branch (`sdw_run.cjs:3781-3898`) runs build/test gates only when `sdw-ship-pr` is absent or fixer/pre-PR hooks are passed, sets `step8InternalTestGateRan = true` after a successful test run (line 3896), and forwards `--skip-tests` to `sdw-ship-pr` (line 3970).
- `sdw-ship-pr` test gate (`sdw_ship_pr.cjs:1626-1648`) skips on config off, `--skip-tests`, or dry-run; otherwise it executes `verification.testCommand` (default `npm test`) via `executor`. It does not inspect any Step 4 gate record when invoked standalone (`--spec` without `--run-id`) or delegated without `--skip-tests`.
- Existing `git status --porcelain` helper `getStatusFiles` (`sdw_run.cjs:561-585`) excludes `.sdw/state/`, `.sdw/worktrees/`, `.sdw/sandbox/`, `.git/` and supports `throwOnError`; `snapshotStats` (`sdw_run.cjs:592-598`) hashes only mtime/size of dirty files. `implementation_runner.cjs:459-495` already uses `crypto.createHash('sha256')` over file bytes for dispatch baselines, so content hashing is an established local pattern.
- State directory resolution is centralized in `state_manager.cjs:10-34` (`resolveStateDir`, honoring `config.stateDir` and `{projectRoot}` token) with state files named `{runId}.state.json`; `sdw-ship-pr` locates state files via `locateStateFile` (`sdw_ship_pr.cjs:790-810`).
- Existing ship-pr tests exercise the pre-PR board and convergence (`tests/sdw_ship_pr.test.cjs:1800-1930`, `tests/sdw_ship_pr_wait_progress.test.cjs:405`), and affected Step 4/ship test behavior is pinned by `tests/sdw_00152_review_fix_round1.test.cjs` (`runVerificationGates` and `sdwShipPr` calls). These fixtures are suitable for the new regression cases.

### Ordered steps

1. **Create the shared gate-record module `skills/sdw-run/scripts/gate_record.cjs`.** Export deterministic helpers: `computeTreeHash(root)` returning a SHA-256 hex digest over (a) `git rev-parse HEAD` (or an explicit `<no-git>` marker) and (b) every working-tree/staged/untracked non-ignored path from git status/`git ls-files --others --exclude-standard`, excluding `.sdw/state/`, `.sdw/worktrees/`, `.sdw/sandbox/`, `.git/`, sorted by normalized project-relative path, each contributing its path plus content SHA-256 or a `<deleted>` marker; `gateRecordPath(root, specSlug)` resolving `resolveStateDir(root)` + `{specSlug}.gate-record.json`; `writeGateRecord(root, specSlug, record)` writing atomically (temp file + rename) with a `version: 1` schema; `readGateRecord(root, specSlug)` returning `{ ok, record, reason }`; and `shouldReuseTestGate(record, currentHash, specSlug)` returning a decision `{ reuse, reason }` where reuse requires valid schema version, matching specSlug, `gate === 'test'`, `status === 'passed'`, non-empty recorded hash equal to `currentHash`, and git hash computation success. Any read/parse/hash/git error returns `reuse: false` with a reason.
   Done when: unit checks show an unchanged tree yields the same hash after a commit-less edit revert, adding an untracked test file changes the hash, modifying a tracked file changes the hash, a missing/corrupt record returns `ok: false`/`reuse: false`, and paths are project-relative normalized.

2. **Record the Step 4 gate outcome in `skills/sdw-run/scripts/sdw_run.cjs`.** In `runVerificationGates`, after the test gate finishes (passed, failed, or skipped) compute the tree hash with `gate_record.computeTreeHash(targetRoot)` and attach the record summary to `gates.test` (e.g. `treeHash`, `head`, `recordedAt`, `gateRecordFile`); when `runId` and spec slug are available, write the record file for the test gate with `status`, `runId`, `specSlug`, `treeHash`, `head`, `generatedAt`, and gate evidence. Ensure a failed Step 4 test gate records `status: 'failed'` (never `passed`), and a fix-attempt loop recomputes/writes the final outcome after the last attempt so the recorded hash matches the tree the gate actually finished on. Persist the record path/hash in `state.steps[4].gates.test` through the existing callers at lines 2761/2767/5469/5673.
   Done when: a passing Step 4 test gate writes `.sdw/state/{specSlug}.gate-record.json` with `status: 'passed'` and a tree hash matching the post-gate tree; a failing gate writes `status: 'failed'` or no passing record; the record is observable in `state.steps[4].gates.test`.

3. **Reuse the record in the `sdw-run` Step 8 internal test gate.** In the internal branch (`sdw_run.cjs:3846-3897`), before executing `testCmd`, call `gate_record.shouldReuseTestGate` with the record for the current spec and current `computeTreeHash(targetRoot)`. When reuse is true, log and record a skipped test gate with evidence `already passed in Step 4 on identical tree hash <hash>` and leave `step8InternalTestGateRan` behavior consistent so the delegated ship gate does not double-run; when reuse is false, run `testCmd` as today with the existing fix-attempt loop and failure handling. Never skip build or other gates.
   Done when: an unchanged tree after a passing Step 4 gate skips the Step 8 internal test run with a board/log line naming the matching tree hash; a modified file or added test file causes `testCmd` to execute.

4. **Consume the same record in `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs`.** Require `../../sdw-run/scripts/gate_record.cjs` (with the same fallback resolution style already used for sibling `sdw-run` modules) and, in the test gate branch (`sdw_ship_pr.cjs:1626-1648`), evaluate `shouldReuseTestGate` using the run's spec slug (`options.spec`/`specSlug`) and `computeTreeHash(projectRoot)` before invoking the test command. Reuse the record only when `options.skipTests` is not needed for the skip and the record matches; add a `prePrBoard` row (e.g. `tests` status `skipped` with evidence `Step 4 test gate passed on identical tree hash <hash>` or status `pass` with evidence naming the record) and report the decision in JSON output. On any mismatch, missing/corrupt/stale record, or failed Step 4 status, run the existing `testCommand` gate exactly as today. Keep `--skip-tests` existing behavior intact for the internal branch; standalone `sdw-ship-pr --spec <slug>` without `--run-id` must find and evaluate `{specSlug}.gate-record.json` in the configured state dir.
   Done when: standalone `sdw-ship-pr` after a passing unchanged Step 4 run skips `testCommand` and records the evidence; changing a file or adding an untracked test file makes ship-pr run `testCommand`; missing/corrupt record and failed Step 4 gate run `testCommand`; existing non-test gate rows are unchanged.

5. **Pin the behavior with regression tests.** Add `tests/sdw_gate_record.test.cjs` for the shared hashing/record/evaluator (unchanged hash stable, tracked edit changes hash, untracked added test file changes hash, deleted file changes hash, corrupt/missing record fails closed, schema version/slug/status checks), and extend the existing `tests/sdw_ship_pr.test.cjs` and `tests/sdw_00152_review_fix_round1.test.cjs` (or a focused new test) covering: unchanged tree skips the Step 8/ship test command, changed tracked file reruns, added test file reruns, missing record reruns, corrupt record reruns, failed Step 4 gate never skips, and standalone `sdw-ship-pr --spec` consumption. Assert via fake executor call records and `prePrBoard`/state evidence that skipped runs do not invoke `testCommand` and rerun paths do.
   Done when: the new/updated tests fail before implementation steps 1-4, pass after, and existing ship-pr and Step 4 tests remain green.

6. **Document the contract and run delivery checks.** Update `skills/sdw-run/references/orchestrator_protocol.md` and `skills/sdw-ship-pr/references/ship_protocol.md` gate tables to describe the tree-hash gate record, fail-closed reuse, record location `.sdw/state/{specSlug}.gate-record.json`, and unchanged CI. Update `FEATURES.md` only if claims change; if skill docs change, update `docs/index.html` copy through `node scripts/build-site.cjs` and run site tests. Note in the protocol that the record shape is reusable by issue #272 judge gate reuse without changing it here.
   Done when: protocols document record location/shape and skip/rerun rules; validator and all listed tests pass.

### Exact files and symbols

`skills/sdw-run/scripts/gate_record.cjs` (new; `computeTreeHash`, `gateRecordPath`, `writeGateRecord`, `readGateRecord`, `shouldReuseTestGate`), `skills/sdw-run/scripts/sdw_run.cjs` (`runVerificationGates`, Step 4 gate persistence, Step 8 internal test gate, `getStatusFiles`, `snapshotStats` reuse/extension as needed), `skills/sdw-run/scripts/state_manager.cjs` (`resolveStateDir` consumed, unchanged contract), `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs` (test gate branch in `runShipPr`/pre-PR board, `locateStateFile`/spec slug resolution, sibling require), `tests/sdw_gate_record.test.cjs` (new), `tests/sdw_ship_pr.test.cjs`, `tests/sdw_00152_review_fix_round1.test.cjs`, `skills/sdw-run/references/orchestrator_protocol.md`, `skills/sdw-ship-pr/references/ship_protocol.md`, `FEATURES.md`, `docs/index.html` (only if site copy changes, regenerated by `scripts/build-site.cjs`).

### Acceptance Criteria

- AC1: When the `sdw-run` Step 4 test gate completes, the system shall record the test-gate outcome in `.sdw/state/{specSlug}.gate-record.json` (resolved through the configured state directory) keyed by a tree hash over the current HEAD and working-tree state, with schema version, run id, spec slug, gate status, tree hash, and HEAD.
- AC2: The Step 4 tree hash shall cover untracked non-ignored files under the project root that the test gate would execute, including test files added by the run, not only tracked diffs, while excluding `.sdw/state`, `.sdw/worktrees`, `.sdw/sandbox`, and `.git`.
- AC3: While the recorded test gate has status `passed` and its tree hash equals the current tree hash for the same spec slug, the system shall skip the local test-suite rerun at Step 8 in both the internal `sdw-run` path and the delegated or standalone `sdw-ship-pr` path.
- AC4: If HEAD or any covered working-tree or untracked file differs from the recorded tree hash, then the system shall rerun the local test gate instead of reusing the record.
- AC5: If the gate record is missing, unreadable, malformed, has an unsupported version, names a different spec slug, or the tree hash cannot be computed, then the system shall rerun the local test gate fail-closed.
- AC6: If the recorded Step 4 test gate status is not `passed` (for example `failed` or `skipped`), then the system shall never skip the local test gate.
- AC7: The system shall leave CI workflows and CI checks unchanged so CI always runs the test suite as the independent final gate.
- AC8: When `sdw-ship-pr` is run standalone after `sdw-run` (without `--run-id`), the system shall locate and evaluate the same `.sdw/state/{specSlug}.gate-record.json` record for the given `--spec` slug and skip or rerun the test gate according to the recorded status and current tree hash.
- AC9: The regression test suite shall pin unchanged-tree skip, changed tracked file rerun, added untracked test file rerun, missing record rerun, corrupt record rerun, and failed Step 4 gate no-skip behavior.

## Invariants & Edge Cases

- Producers: `sdw_run.cjs` `runVerificationGates` produces the Step 4 test-gate record and persists gate evidence in `state.steps[4].gates.test`; `gate_record.cjs` computes deterministic tree hashes and writes records atomically; `sdw_ship_pr.cjs` consumes the record as a read-only evaluator. Consumers: `sdw-run` Step 8 internal gate, `sdw-ship-pr` test gate (delegated and standalone), `prePrBoard`/JSON reports, and future issue #272 judge reuse.
- Ordering keys: tree hash is computed from sorted normalized project-relative paths plus content SHA-256 digests and HEAD commit id, never from mtimes or wall-clock time; record writes use a temp file plus rename so partial records are never observed; record path is keyed by spec slug in the configured state directory, honoring `config.stateDir` and `{projectRoot}` expansion.
- Legacy data: run states and projects without a gate-record file continue to run tests normally; the record file is optional and a malformed/older record fails closed to rerun. Existing `state.steps[4].gates.test` fields (`status`, `scope`, `fallbackReason`, `selected`, `total`, `durationMs`, `selectorMs`) remain intact; new fields are additive.
- Multi-attempt and failure-after-success sequences: a Step 4 gate with fix attempts writes the record only after the final attempt, so a later passing tree hash matches the tested tree; a failed Step 4 gate records `failed` or leaves no passing record and never enables a skip; after a successful Step 4 gate, any Step 8 fix/touch changes the tree hash and reruns tests; a rerun test failure still fails closed with the existing `recordBlockedGate` path; multiple runs for the same spec overwrite the record with the latest run's outcome and spec slug remains a required match.
- CI boundary: `sdw-run` and `sdw-ship-pr` local behavior changes only; workflow files, CI check polling, and remote required checks are untouched, and an active PR still reports CI checks normally.

### Negative scenarios

- Step 4 test gate fails on a tree: expect record status `failed` (or no passing record), and both Step 8 internal and ship-pr test gates execute the suite rather than skip.
- A test file is added (untracked) after Step 4 passes: expect the tree hash to change and the local test gate to rerun.
- A tracked source or test file is edited after Step 4 passes: expect a hash mismatch and a rerun.
- `.sdw/state/{specSlug}.gate-record.json` is deleted, truncated, or contains invalid JSON/wrong version/wrong slug: expect fail-closed rerun with a logged reason, never a skip.
- Step 4 gate passes on tree T, then HEAD or a file changes before standalone `sdw-ship-pr --spec <slug>` runs: expect ship-pr to rerun the test command and report the mismatch reason.

### Validation

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00178-us-273-perf-sdw-run-ship-pr-dedupe-test-gates.md` exits 0 and prints `PASS`.
- `node --test tests/sdw_gate_record.test.cjs` passes after step 5.
- `node --test tests/sdw_ship_pr.test.cjs tests/sdw_ship_pr_wait_progress.test.cjs tests/sdw_00152_review_fix_round1.test.cjs` passes after step 5.
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor` exits 0 with all skills valid and 0 violations.
- `node scripts/build-site.cjs` then `node --test tests/sdw_site.test.cjs tests/sdw_site_interactions.test.cjs` passes when skill or docs text changes.
- `npm test` passes.

## Memory Reconciliation

- Consulted: `memo bootstrap` active decisions (`affected-tests-enchances-runalltests`, `branch-deletion-never-touches-long-lived-branches`, `refine-model-subq-savant-adequate`) and `memo search "gate record dedupe test gates tree hash"` returned no matching records; no consulted trap covers tree-hash gate-result dedupe.
- Fixed by this spec: n/a because no consulted trap describes a defect in test-gate reuse or gate-record invalidation.
- Not fixed: n/a because no consulted trap applies.
```

## Already-Satisfied Advisory

Non-blocking signals that this pending specification may already be satisfied by earlier work:

- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Current state sdw-run executes exactly one specification through an eight-step, state-backed pipeline, from ingestion and refinement through implementation, scoring, delivery, review, and pull-request shipping. Step 1 resolves the project root, creates isolated run state under .sdw/state/{runId}.state.json , activates
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Prefix Feature --- --- 00001 SDW Implement Orchestrator Skill 00004 Rename sdw-implement to sdw-orch (sdw-orchestrator) 00005 SDW Orchestrator Multi-Spec Batch Execution 00010 SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees 00013 SDW Orchestrator Refinement Step & Pre-
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-general.md] area:general: Current state general collects cross-cutting execution controls that no single sdw- skill token owns: branching, specification metadata, test discipline, quality evaluation, harness dispatch, and model configuration. Branching is configuration-driven: presets and lanes model trunk-based, Git Flow, and environment-lane
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-general.md] area:general: Prefix Feature --- --- 00027 LLM-Judge Conformance Scoring 00040 SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync 00041 Versioned spec files for creation, editing, and drift repair 00042 Reduce repeated full test suite runs during task implementation 00063 Orchestrator checkpoint commits
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-scm.md] area:scm: Current state scm is the explicit source-control surface: one configured provider drives GitHub or Azure DevOps operations, repository automation runs through GitHub Actions, and imported tracker items close through the delivering pull request. scmProvider in .sdw/config.json selects the active provider ( github or azu
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-scm.md] area:scm: Prefix Feature --- --- 00011 GitHub Actions Integration — CI, Agentic Code Review, and Skills Distribution 00012 SCM Provider Selection — Explicit GitHub/Azure DevOps Routing with Safe Disable 00051 issue linkage: imported SCM issues close automatically when the implementing pull request references the source item id 0
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-ship-pr.md] area:sdw-ship-pr: Current state sdw-ship-pr owns the delivery tail: pre-PR verification gates, branch publishing, pull-request creation or reuse, check polling, review-thread convergence, and merge handoff. It runs standalone or as the sdw-run Step 8 delegate, carrying the active run id and specification slug into its gates and evidence
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-ship-pr.md] area:sdw-ship-pr: Prefix Feature --- --- 00024 SDW Ship PR Skill — Standalone Delivery, SCM Submission, and Review Convergence 00050 sdw-ship-pr native pre-PR enforcement: gate shipping on run-state evidence and discovered consumer prepare obligations 00059 SDW Review Thread Fidelity — Full Thread Content in list-threads and the Fixer I
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: Current state sdw-spec owns the specification lifecycle: authoring, validation, registry synchronization, status transitions, import, archival, and drift repair. init bootstraps {specsDir}/index.specs.md ; list shows registered specifications with statuses and validation health; sync reconciles the registry against on-
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: Prefix Feature --- --- 00002 SDW Spec Management Skill 00038 SDW Spec Drift Repair 00077 Bugfix Specification Type and Router Intent Support 00082 sdw-spec: index.specs.md round-trip corrupts rows when a spec title contains a pipe (parse ignores escaped pipes) 00131 sdw-spec import: synthesized acceptance criteria are
