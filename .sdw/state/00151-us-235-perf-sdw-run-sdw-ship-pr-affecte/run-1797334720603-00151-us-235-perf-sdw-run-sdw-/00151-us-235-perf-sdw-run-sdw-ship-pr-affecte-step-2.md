# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00151-us-235-perf-sdw-run-sdw-ship-pr-affecte
- **Run ID:** run-1797334720603-00151-us-235-perf-sdw-run-sdw-
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-15T11:38:41.800Z

## Harness Reload

- **Previous Slug:** 00146-v01-us-220-feat-sdw-batch-status-auto-shows
- **Changed Files:**
  - `skills/sdw-batch/SKILL.md`
  - `skills/sdw-batch/references/batch_protocol.md`
  - `skills/sdw-batch/scripts/batch_queue.cjs`
  - `skills/sdw-batch/scripts/sdw_batch.cjs`
- **At Head:** 94bf1d33b0afd800ae93bf04edbfc0df69c6fb53

## Decision Gaps & Resolutions

| Dimension | Question | Resolution | Source |
|---|---|---|---|
| state_persistence | Where should session state be persisted across runs? | (Recommended) Persist to .sdw/state/{runId}.state.json | Recommended default |

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 3
- **Gaps Resolved:** 1

## Technical Blueprint

- **Architectural Approach:** Stop paying the full test suite many times per `sdw-run` delivery. While a run is in progress, test execution should scale with what this run changed; the whole suite runs once, at ship time, and again on CI.
- **Test Plan:** `testScope: "turbo"` in config: expect `sdw-config check` to exit non-zero naming `verification.testScope` and the allowed values, and no gate to run.
- **Target Files:**
  - `skills/sdw-run/scripts/sdw_run.cjs`
  - `skills/sdw-run/templates/test-discipline.md`
  - `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs`
  - `skills/sdw-run/scripts/sandbox.cjs`
  - `skills/sdw-config/scripts/sdw_config.cjs`
  - `.sdw/config.json`
  - `tests/sdw_refinement_gates.test.cjs`
  - `tests/sdw_enable_testing_features.test.cjs`
  - `skills/sdw-config/references/config.schema.json`
  - `.sdw/config.schema.json`
  - `skills/sdw-config/references/config_spec.md`
  - `skills/sdw-run/scripts/test_selection.cjs`
  - `skills/sdw-run/references/orchestrator_protocol.md`
  - `skills/sdw-run/SKILL.md`
  - `skills/sdw-ship-pr/references/ship_protocol.md`
  - `docs/index.html`
  - `scripts/build-site.cjs`
  - `skills/sdw-spec/scripts/validate_spec.cjs`
  - `.sdw/specs/00151-us-235-perf-sdw-run-sdw-ship-pr-affecte.md`
  - `skills/sdw-rules/scripts/sdw_rules.cjs`
  - `tests/sdw_site.test.cjs`
  - `tests/sdw_site_interactions.test.cjs`

## Refined Spec Snapshot

```markdown
---
id: "235"
slug: 00151-us-235-perf-sdw-run-sdw-ship-pr-affecte
title: "perf(sdw-run,sdw-ship-pr): affected-file test selection during the run; full suite only at ship"
source: github
sourceIssue: 235
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/235
type: feature
status: draft
specDate: 2026-12-15
---

# Specification — perf(sdw-run,sdw-ship-pr): affected-file test selection during the run; full suite only at ship

## Part 1 — For humans

### Goal

Stop paying the full test suite many times per `sdw-run` delivery. While a run is in progress, test execution should scale with what this run changed; the whole suite runs once, at ship time, and again on CI.

### Why

Every delivered specification adds tests, and nothing removes them. This repository already carries 112 test files with about 2,000 test cases; a consumer past 100 specifications plausibly runs 1,000+ tests per full pass. One `sdw-run` delivery can invoke that full pass seven or more times: once per task worker before it reports, once at the Step 4 verification gate (and again after every fix attempt and every scoring-loop re-entry), twice at Step 8 (the internal pre-PR gate and the delegated `sdw-ship-pr` gate both run it), once per ship-pr review-fix round, and again inside sandbox promote re-evaluation. Most of those passes re-prove files the current run did not touch. For a mid-sized delivery, test waiting can exceed half an hour.

### User-visible change

- One existing switch, enhanced: `runAllTests` stays the single master on/off for test gates, and a new `verification.testScope` (`"affected"` | `"full"`, default `"affected"` when absent) decides what the during-run gates execute; `verification.affectedTestCommand` (string or null) runs a selected subset. Setting `testScope: "full"` reproduces today's behavior everywhere; no second master switch and no contradictory combination exists.
- Workers run only focused checks for the files they touched. The Step 4 gate, ship-pr review-fix verification, and sandbox promote gates run only the tests affected by the delta under verification. The Step 8 ship gate still runs the full suite exactly once under `runAllTests`, and CI on the pull request remains the final full run.
- Safety does not depend on the selector being clever: shared infrastructure changes, empty selections, selector or git errors, missing `affectedTestCommand`, or a selection covering most of the suite all widen to the full suite with the reason recorded and announced, following the same fail-closed fallback style as `parallelDagMinAcs` in issue #234.
- `runAllTests: true` with `testScope: "affected"` still guarantees one full run before CI: the Step 8 ship gate always executes the whole suite. With `runAllTests: false` no test gate runs in any scope, exactly as today. (Decision, 2026-12-15: enhance the existing key instead of adding a second master switch.)
- `--full-tests` on run/resume forces full selection at the Step 4 gate for that run and is recorded in run state, for debugging a suspicious selection.
- Selection failures are loud in the same way test failures are: gate output and run state name the fallback reason (`shared-delta`, `empty-selection`, `selector-error`, `selection-too-broad`, `no-affected-command`, `full-mode`), and the selected set is recorded with per-test reasons and counts.

### Scope

In scope: the deterministic selection module; changes to the Step 4 gate (`runVerificationGates` in `skills/sdw-run/scripts/sdw_run.cjs`, called from three sites: command mode, `task finish`, and `resume`), the worker prompt (`tests` evidence in `skills/sdw-run/templates/test-discipline.md`), `sdw-ship-pr` review-fix verification (`executor(testCommand)` call sites in `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs`), and sandbox promote gates (`evaluatePromotedResult` in `skills/sdw-run/scripts/sandbox.cjs`); the two config keys through the usual plumbing; `--full-tests` and the run-state snapshot; docs.

### Out of scope

See the non-goals in Part 2. In short: no parallel or sharded execution, no cross-run caching, no change to the consumer's test runner or to `testCommand` semantics beyond the optional `affectedTestCommand` token substitution, no removal of the CI full run, nothing about fault injection (spec 00116).

### Human-owned decisions

- Absent `verification.testScope` resolves to `"affected"` with an announcement (this repository is in its breaking-change phase; `"full"` preserves today's behavior explicitly). Confirmed by the maintainer, 2026-12-15.
- `runAllTests` remains the single master switch; `testScope` does not create a contradiction with it, so no config-check failure is needed for their combination. Confirmed, 2026-12-15.
- Import-graph caps, the "selection too broad" heuristic, and the shared-infrastructure definition are spec-authored constants under the existing keys, not new config knobs in v1; they stay revisitable after dogfooding.
- Parallel DAG work (issue #234) and this optimization are independent features, but they share the delta/fallback plumbing: whichever lands first defines the module the other reuses.

## Part 2 — For the implementing agent

### Evidence (verified in this repository, 2026-12-15)

- `skills/sdw-run/templates/test-discipline.md` line 4 instructs every task worker (rendered by `implementation_runner.cjs` line 280 for task and fixer prompts) to run the full suite once before reporting.
- `runVerificationGates` (`skills/sdw-run/scripts/sdw_run.cjs` line 762): when `enableTestingFeatures` is true and `reqTests` holds (`runAllTests` or a verification `testCommand`), it executes `testCmd` via `execSync`, with up to 3 fix attempts when a `testFixer` hook is bound. Call sites: command mode (line 2231), `task finish` (line 4413), `resume` (line 4596).
- Step 8 duplication is conditional, not always: the internal pre-PR build/test gates (lines 3236 onward) run only when `sdw-ship-pr` is absent or a fixer/pre-PR hook is passed (line 3195); otherwise Step 8 delegates through `spawnSync` (line 3428) and the single full gate is the `runAllTests` gate in `sdw_ship_pr.cjs` (line 1490). This issue removes the ambiguity rather than assuming duplication: exactly one full run at ship in all configurations.
- Ship-pr review-fix rounds run the full suite per round: failing-checks path (line 2283) and review-thread path (lines 2361-2363), both gated on `runAllTests`.
- Sandbox promote `evaluatePromotedResult` (`skills/sdw-run/scripts/sandbox.cjs` lines 690-714) builds gate specs from `requiredBuild`/`runAllTests` and re-runs them on every evaluation attempt, including retries.
- This repository: 112 files under `tests/*.test.cjs`, about 2,000 `test(` cases; `package.json` test script is `node --test tests/*.test.cjs`.
- Token substitution precedent: `implementation.command` replaces `{taskId}`, `{promptFile}`, `{evidenceFile}`, `{workingDir}`, `{targetRoot}`, `{cwd}`, `{slug}` with `quotePath` (`implementation_runner.cjs` lines 709-715); `scoring.judgeCommand` normalizes tokens `{promptFile}` etc. (`score_evaluator.cjs` line 58). `verification.affectedTestCommand` follows the same `quotePath` discipline.
- Verification config plumbing precedent: `verification.timeoutMs` / `buildCommand` / `testCommand` live in `DEFAULT_CONFIG` and `DEFAULT_SCHEMA` plus boolean/enum validation in `skills/sdw-config/scripts/sdw_config.cjs`, both `config.schema.json` copies, `config_spec.md` (schema snippet, supported-properties table, default baseline), `.sdw/config.json`, and the `loadProjectConfig` fallback in `sdw_run.cjs` (line 905); `sdw_ship_pr.cjs` loads config through the same `sdw-config` module (line 620).
- `runAllTests` audit (every reader that must keep meaning the same thing): `DEFAULT_CONFIG` and schema (line 466, line 828) and boolean validation with the `testCommand`-required rule (`sdw_config.cjs` lines 1530-1537); the `reqTests` resolution (`sdw_run.cjs` lines 776-778); the internal Step 8 pre-PR gate (`sdw_run.cjs` lines 3241, 3302); `sandbox.cjs` promote gates (lines 696, 1178); the ship board gate and PR-body Verification section (`sdw_ship_pr.cjs` lines 1481-1497 and 385); both review-fix verification sites (`sdw_ship_pr.cjs` lines 2283, 2361); tests (`tests/sdw_refinement_gates.test.cjs`, `tests/sdw_enable_testing_features.test.cjs`). No other code reads it; `WS-SKILLS.MD` line 196 is stale (it claims `runAllTests` is read nowhere) and stays out of scope.
- Prior art: spec 00042 (implemented) already removed per-edit full runs via worker-prompt guidance (`test-discipline.md` tiered wording) and explicitly kept gate semantics full; this issue completes that work by making the gates themselves delta-scoped. Spec 00013 defined `runAllTests`; spec 00074 made `enableTestingFeatures` the master gate over it. Both contracts are preserved here.

### Prior Work Sweep

- Existing code inspected in this repository: `skills/sdw-run/templates/test-discipline.md` (task/fixer worker prompt), `runVerificationGates` in `skills/sdw-run/scripts/sdw_run.cjs` (Step 4 gate and Step 8 pre-PR branch), `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs` (ship gate and review-fix executor sites), `skills/sdw-run/scripts/sandbox.cjs` (`evaluatePromotedResult`), and the `verification` config plumbing in `skills/sdw-config/scripts/sdw_config.cjs`.
- Prior specifications: spec 00042 (implemented) removed per-edit full runs via worker-prompt guidance and kept gate semantics full; spec 00013 defined `runAllTests`; spec 00074 made `enableTestingFeatures` the master gate over it. Both contracts are preserved here.
- Related parallel work: issue #234 (parallel DAG, `parallelDagMinAcs`) shares the delta/fallback plumbing and the fail-closed fallback style; whichever feature lands first defines the shared selection module.

### Ordered steps

1. **Config plumbing.** In `skills/sdw-config/scripts/sdw_config.cjs`: add `testScope: "affected"` and `affectedTestCommand: null` to `DEFAULT_CONFIG` (inside `verification`) and `DEFAULT_SCHEMA`; validate `testScope` is one of `affected`/`full` and `affectedTestCommand` is a string or null; keep the existing `runAllTests` boolean validation and its `testCommand`-required rule (line 1534) untouched, now also requiring `affectedTestCommand` when `runAllTests` is true, `testScope` resolves to `affected`, and testing features are on. Mirror both keys with defaults in `skills/sdw-config/references/config.schema.json` and `.sdw/config.schema.json`; update the schema snippet, supported-properties table, and default baseline in `skills/sdw-config/references/config_spec.md`; add template values (`"affected"`, `null`) to `.sdw/config.json` and fallback defaults to `loadProjectConfig` in `sdw_run.cjs`; update the `runAllTests` descriptions (schema line 439, config_spec table) to state the enhanced meaning: test gates run, during-run scope from `verification.testScope`, ship gate always full.
   - Done when: `node skills/sdw-config/scripts/sdw_config.cjs check` accepts the template config, rejects an invalid `testScope` and a non-string `affectedTestCommand` naming the key, and rejects `runAllTests: true` with `testScope: "affected"` and no `affectedTestCommand` naming the missing key.
2. **Selection module.** Create `skills/sdw-run/scripts/test_selection.cjs` (Node standard library only), exporting the changed-set computation, the direct mapping (changed test files classified via `implementation.testPatterns`, plus conventional basename/path coverage), and the regex-level import-graph reverse closure over `require()`/`import` specifiers. The module returns `{ selected: [{ file, reason }], total, mode, fallbackReason }` and never throws: selector or git errors return the full-suite fallback with `fallbackReason`. Site it under `skills/sdw-run/scripts/`; `sdw-ship-pr` and `sandbox.cjs` (both already in that tree's consumers) require it by relative path, so no new cross-skill loading rule is introduced.
   - Done when: fixture-repo unit tests cover direct selection, transitive import selection, shared-infrastructure widening, empty-selection widening, broad-selection widening, and error fallback, each asserting the recorded `fallbackReason`.
3. **Step 4 gate wiring.** In `runVerificationGates` (`sdw_run.cjs` line 762) the existing `reqTests` resolution stays the only gate on/off decision: when enabled, resolved `testScope` is `affected`, and `affectedTestCommand` is set, build the command by replacing `{files}` with the `quotePath`-quoted selected list and execute it; record the selection manifest in `gates.test` (`scope`, `fallbackReason`, `selected`, `total`, `durationMs`, `selectorMs`). When `affectedTestCommand` is null, run the full command with `fallbackReason: "no-affected-command"`. The existing fix-attempt loop re-runs selection on each attempt (the delta grows with each fix) instead of re-running the previous selection. Announce the resolved scope and any fallback in the gate console line.
   - Done when: a fixture project with a one-file change executes only the selected tests at the Step 4 gate and records the manifest; a shared-file change executes the full suite with `fallbackReason: "shared-delta"`.
4. **Worker prompt.** Rewrite `skills/sdw-run/templates/test-discipline.md`: workers run focused checks for touched files and record them in evidence `tests`; the "run the full suite once before reporting" line is deleted. Update the matching "Focused first, full last" paragraph in `skills/sdw-run/references/orchestrator_protocol.md` (line 210) to describe the gate-side selection instead.
   - Done when: no rendered task or fixer prompt contains a full-suite-before-reporting instruction, and the golden prompt tests pass with the new template.
5. **Ship-pr and sandbox wiring.** In `sdw_ship_pr.cjs`: review-fix verification (both `executor(testCommand)` sites, lines 2283 and 2363) computes selection over the fix delta (`listChangedPaths`/`stageChangedSince` already track it) and runs the affected command when configured, falling back exactly as step 3. In `sandbox.cjs` `evaluatePromotedResult`: gate specs use the same selection over the merged delta (`git diff --name-only` against the base), with `--full-tests` forcing full when recorded. In `sdw_run.cjs` Step 8: make the internal pre-PR branch and the delegated branch agree on exactly one full run — the internal branch runs the full suite once; the delegated branch relies on the ship-pr gate only.
   - Done when: tests assert one ship-time full run in both configurations, affected-only review-fix verification, and affected sandbox promote gates.
6. **Run state, `--full-tests`, dry-run.** Snapshot the resolved `verification.testScope` and the `affectedTestCommand` presence into run state at creation (like the turbo mode lock in `state_manager.cjs` line 94); `resume` reads the snapshot and refuses a mismatched `--full-tests` the way it refuses a mismatched `--turbo`. Parse `--full-tests` in `sdw_run.cjs` argument handling, print the resolved scope and fallback reason in `--dry-run` output and the run banner, and skip selection surfaces entirely when `enableTestingFeatures` is false (gates record their existing skipped reason).
   - Done when: `--dry-run` prints the resolved mode; a recorded `full-tests` override forces full at Step 4 after resume; turbo runs keep full-at-ship semantics unchanged.
7. **Docs sync.** Update `skills/sdw-run/SKILL.md` Step 4 and Turbo sections, `skills/sdw-run/references/orchestrator_protocol.md` verification-gate section, `skills/sdw-ship-pr/references/ship_protocol.md` gate table, `skills/sdw-config/references/config_spec.md` (in step 1), `README.md` and `FEATURES.md` test-gate claims, and `GLOSSARY.md` if a term changes. If claims change, update `docs/index.html` copy and regenerate the island with `node scripts/build-site.cjs` (never hand-edit the island), then run the site tests.
   - Done when: no document still states that workers or during-run gates run the full suite, and the site tests pass when the site changed.

## Acceptance Criteria

- AC1: While `verification.testScope` resolves to `affected` and `runAllTests` is true, the system shall execute only the selected tests at every during-run gate (workers, Step 4, review-fix verification, sandbox promote), and shall record the selection manifest with per-test reasons, selected/total counts, and selector and execution durations.
- AC2: When the verification delta touches shared infrastructure, when the selection is empty while production files changed, when selection covers most of the suite, or when selection fails, the system shall run the full suite and record the named fallback reason.
- AC3: While `verification.testScope` resolves to `affected` and `affectedTestCommand` is unset, the system shall run the full suite at during-run gates with fallback reason `no-affected-command`, and `sdw-config check` shall additionally fail when `runAllTests` is true in that combination, naming the missing key.
- AC4: The Step 8 ship gate shall run the full suite exactly once under `runAllTests`, in both the internal and delegated configurations, regardless of `verification.testScope`.
- AC5: When `verification.testScope` is invalid, or `affectedTestCommand` holds a non-string non-null value, or `runAllTests` is true with `testScope` resolving to `affected` and no `affectedTestCommand`, the `sdw-config check` command shall fail naming the offending key.
- AC6: When `verification.testScope` is absent from config, the system shall resolve it to `affected` and announce the resolution, while `testScope: "full"` shall reproduce today's behavior at every gate.
- AC7: The system shall never hand a test file to a worker prompt as a full-suite obligation; task and fixer prompts shall instruct focused checks for touched files only.
- AC8: When `--full-tests` is passed, the Step 4 gate shall run the full suite for that run, the override shall be recorded in run state, and `resume` shall reject a mismatched `--full-tests`.
- AC9: While `enableTestingFeatures` is `false`, the system shall skip test gates exactly as today and shall not invoke the selector.

## Invariants & Edge Cases

- Producers: `runVerificationGates` (`sdw_run.cjs`) is the single Step 4 producer, called from command mode, `task finish`, and `resume`; `sdw-ship-pr` produces review-fix verification through its `executor`; `sandbox.cjs` produces promote gates.
- Consumers: all three producers consume the same `skills/sdw-run/scripts/test_selection.cjs` module and the same resolved config keys, resolved through `sdw-config` (`loadConfig`/`loadProjectConfig`), never through per-skill literals.
- Ordering keys: the recorded values are the resolved `verification.testScope`, the `affectedTestCommand` presence, and the `full-tests` override, snapshotted in run state at creation following the `state.mode` turbo-lock precedent; legacy run states without these fields read as `affected` with no override and resume normally. `runAllTests` itself is read fresh from config at each gate exactly as today, because it already means the same thing in every skill.
- Failure after success: a passed affected gate followed by a ship-time full failure halts delivery with the existing `recordBlockedGate` path; a widened-to-full fallback is a successful gate outcome with a recorded reason, never a silent pass.
- Shared infrastructure (v1 definition, spec-authored constant in the selector): package manifests and lockfiles, `.sdw/config.json`, test runners and harness configuration, shared test helpers, and entrypoints. Changing any of them widens to full.
- Broad selection: when the selected set exceeds a spec-authored fraction of the discovered suite, selection saves nothing and the gate runs full with `selection-too-broad`.
- Import graph: regex-level static parsing of `require()` and `import` specifiers over project files, reverse closure with spec-authored depth and fan-in caps; unparseable or dynamic specifiers widen the affected file's consumers conservatively (treat the file as shared when in doubt).
- Turbo: during-run gates use affected selection, Step 8 keeps its full run, and turbo still never waives tests; `--full-tests` is orthogonal to turbo mode.
- Parallel DAG (issue #234): both features widen to full on the same fallbacks; whichever lands first owns the module, the other consumes it. No ordering dependency between the two deliveries beyond that shared module.

### Negative scenarios

- `testScope: "turbo"` in config: expect `sdw-config check` to exit non-zero naming `verification.testScope` and the allowed values, and no gate to run.
- `runAllTests: true` with `testScope: "affected"` and no `affectedTestCommand`: expect config check to fail naming `verification.affectedTestCommand` before any run starts.
- Delta touching `package.json`: expect the Step 4 gate to run the full suite with `fallbackReason: "shared-delta"` recorded in gate output.
- Selector error (faulty git state): expect the gate to run the full suite with `fallbackReason: "selector-error"` and never to pass on an empty selection while production files changed.

### Validation

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00151-us-235-perf-sdw-run-sdw-ship-pr-affecte.md` exits 0.
- `npm test` (full suite passes unchanged).
- `node skills/sdw-config/scripts/sdw_config.cjs check` against the template config and against invalid fixtures (AC5).
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor` exits 0.
- Fixture project run: one-file change selects a strict subset (assert selected count < total and manifest reasons); shared-file change asserts full fallback; gate wall-clock time for the affected path is recorded and compared against full in the fixture test output.
- Site tests when the site changed: `node --test tests/sdw_site.test.cjs tests/sdw_site_interactions.test.cjs`.

## Out of Scope

| Feature | Reason |
|---|---|
| Parallel or sharded test execution | Separate harness surface; selection reduces work, sharding redistributes it |
| Cross-run test result caching | Staleness risk without a sound invalidation key; revisit after selection proves out |
| Changing consumer test runners or `testCommand` semantics | Only the optional `affectedTestCommand` token substitution is added |
| Removing the CI full run | CI remains the independent final full-suite guarantee |
| Fault-injection changes (spec 00116) | Standalone-first gate, unrelated to during-run selection |
| New config knobs for caps and heuristics | Spec-authored constants in v1; config surface grows only with dogfood evidence |

## Assumptions & Open Questions
| state_persistence | Persist to .sdw/state/{runId}.state.json | Grilling decision confirmed | y |


| Assumption | Chosen default | Rationale | Confirmed |
|---|---|---|---|
| Absent `verification.testScope` resolves to `affected` with an announcement | `affected` | Breaking-change phase; the whole point of the feature is default speed | Yes (maintainer, 2026-12-15) |
| `runAllTests` stays the single master switch (no second master key) | Enhance `runAllTests`; add only `testScope` and `affectedTestCommand` | One intent, one key; the ship gate under `runAllTests` guarantees a full run before CI | Yes (maintainer, 2026-12-15) |
| Import-graph depth/fan-in caps and the broad-selection fraction are spec-authored constants | Constants in `test_selection.cjs`, tuned by dogfooding | Avoids config surface the data does not yet justify | No (spec authoring) |
| Shared-infrastructure definition for v1 | Built-in heuristics (manifests, lockfiles, config, harness, shared helpers, entrypoints) | Conservative widening is the safe default; pattern config can follow evidence | No (spec authoring) |
| `--full-tests` also forces full at sandbox promote | Yes, when recorded in run state | One override, one meaning, everywhere the run is evaluated | No (spec authoring) |

## Memory Reconciliation

- Consulted: pending parallel-DAG config-fallback decisions recorded this session (issue #234; vault decisions `parallel-dag-sandbox-sequential`, `parallel-dag-requires-worktrees`, `parallel-dag-small-work-threshold`) for the fail-closed fallback and snapshot precedents. No trap records matched a search for full-suite/focused-test performance. Memory query `sdw_memory.cjs query "00151 affected test selection runAllTests testScope" --backend auto` consulted the vault trap `node22-pin-for-sdw-run-gates` (run sdw-run gates and tests under pinned Node 22, not host default Node 26), honored by the validation environment.
- Fixed by this spec: n/a because no consulted trap describes the full-suite cost defect.
- Not fixed: n/a because no consulted trap is in scope to fix; the `node22-pin-for-sdw-run-gates` trap is an environment constraint already honored, not a defect this specification changes.
```
