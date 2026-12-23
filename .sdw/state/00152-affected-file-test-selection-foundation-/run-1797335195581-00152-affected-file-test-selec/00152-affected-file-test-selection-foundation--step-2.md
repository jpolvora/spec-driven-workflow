# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00152-affected-file-test-selection-foundation-
- **Run ID:** run-1797335195581-00152-affected-file-test-selec
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-15T11:46:36.523Z

## Harness Reload

- **Previous Slug:** 00146-v01-us-220-feat-sdw-batch-status-auto-shows
- **Changed Files:**
  - `skills/sdw-batch/SKILL.md`
  - `skills/sdw-batch/references/batch_protocol.md`
  - `skills/sdw-batch/scripts/batch_queue.cjs`
  - `skills/sdw-batch/scripts/sdw_batch.cjs`
- **At Head:** 78fa606857c181af1886295e7fd910f9f53f1890

## Decision Gaps & Resolutions

| Dimension | Question | Resolution | Source |
|---|---|---|---|
| state_persistence | Where should session state be persisted across runs? | (Recommended) Persist to .sdw/state/{runId}.state.json | Recommended default |

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 3
- **Gaps Resolved:** 1

## Technical Blueprint

- **Architectural Approach:** Lay the foundation for affected-file test selection so that during-run gates test only what the run changed, while the Step 8 ship gate still runs the full suite once. This split (00151-a) covers the deterministic selector module, the two config keys, and the gate wiring that consumes them.
- **Test Plan:** `testScope: "turbo"` in config: expect `sdw-config check` to exit non-zero naming `verification.testScope` and the allowed values, and no gate to run.
- **Target Files:**
  - `skills/sdw-config/scripts/sdw_config.cjs`
  - `skills/sdw-config/references/config_spec.md`
  - `.sdw/config.json`
  - `skills/sdw-run/scripts/sdw_run.cjs`
  - `skills/sdw-run/scripts/test_selection.cjs`
  - `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs`
  - `skills/sdw-run/scripts/sandbox.cjs`
  - `skills/sdw-run/templates/test-discipline.md`
  - `tests/sdw_refinement_gates.test.cjs`
  - `tests/sdw_enable_testing_features.test.cjs`
  - `skills/sdw-config/references/config.schema.json`
  - `.sdw/config.schema.json`
  - `skills/sdw-spec/scripts/validate_spec.cjs`
  - `.sdw/specs/00152-affected-file-test-selection-foundation-.md`
  - `skills/sdw-rules/scripts/sdw_rules.cjs`

## Refined Spec Snapshot

```markdown
---
id: null
slug: 00152-affected-file-test-selection-foundation-
title: "affected-file test selection foundation: config, selector module, and during-run gates (split 00151-a of issue 235)"
source: local
type: feature
status: draft
specDate: 2026-12-15
---

# Specification — affected-file test selection foundation: config, selector module, and during-run gates (split 00151-a of issue 235)

## Part 1 — For humans

### Goal

Lay the foundation for affected-file test selection so that during-run gates test only what the run changed, while the Step 8 ship gate still runs the full suite once. This split (00151-a) covers the deterministic selector module, the two config keys, and the gate wiring that consumes them.

### Why

A full `sdw-run` delivery can currently execute the whole suite seven or more times per delivery, even though most of those passes re-prove files the run did not touch. The parent issue (00151, issue 235) reduces that cost by scoping during-run gates to the changed delta. This foundation delivers the selector and wires the during-run gates so that each behavior is testable before the completion split adds prompts, the `--full-tests` flag, and documentation.

### User-visible change

- `verification.testScope` (`"affected"` | `"full"`) and `verification.affectedTestCommand` (string or null) become valid configuration keys, with `runAllTests` keeping its role as the single master test-gate switch.
- Step 4 gates (command mode, `task finish`, `resume`), ship-pr review-fix verification, and sandbox promote gates run only tests affected by the delta under verification, recording a selection manifest with per-test reasons, counts, and durations.
- Fail-closed widening runs the full suite with a named reason (`shared-delta`, `empty-selection`, `selection-too-broad`, `selector-error`, `no-affected-command`, `full-mode`).
- The Step 8 ship gate runs the full suite exactly once under `runAllTests`, in both the internal and delegated ship configurations, regardless of `testScope`.
- `sdw-config check` rejects invalid `testScope`, a non-string non-null `affectedTestCommand`, and `runAllTests: true` with an affected scope and no `affectedTestCommand`, naming the offending key.

### Scope

In scope: config plumbing in `skills/sdw-config/scripts/sdw_config.cjs`, both `config.schema.json` copies, `skills/sdw-config/references/config_spec.md`, `.sdw/config.json`, and the `loadProjectConfig` fallback in `skills/sdw-run/scripts/sdw_run.cjs`; the new deterministic selector `skills/sdw-run/scripts/test_selection.cjs`; Step 4 gate wiring in `runVerificationGates` (`sdw_run.cjs`); ship-pr review-fix verification in `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs`; sandbox promote gates in `skills/sdw-run/scripts/sandbox.cjs`; and exactly-once full execution at the Step 8 ship gate. Acceptance criteria map to parent 00151 AC1-AC5.

### Out of scope

| Feature | Reason |
|---------|--------|
| Parent AC6: absent `testScope` announcement and `testScope: "full"` behavior parity | Owned by companion 00153 |
| Parent AC7: worker prompt changes (`skills/sdw-run/templates/test-discipline.md`, evidence `tests`, orchestrator protocol wording) | Owned by companion 00153 |
| Parent AC8: `--full-tests` flag parsing, run-state snapshot wiring, and resume mismatch rejection | Owned by companion 00153 |
| Parent AC9: `enableTestingFeatures: false` skip behavior and selector non-invocation | Owned by companion 00153 |
| Documentation and site copy sync | Owned by companion 00153 |
| Parallel/sharded test execution, cross-run caching, changing `testCommand` semantics, removing the CI full run, fault-injection changes (spec 00116), new config knobs for caps and heuristics | Parent 00151 non-goals |

### Human-owned decisions

- Absent `verification.testScope` resolves to `"affected"` (breaking-change phase; `"full"` preserves today's behavior explicitly). Confirmed by the maintainer, 2026-12-15. The announcement of that resolution is companion 00153 (parent AC6).
- `runAllTests` remains the single master switch; `testScope` does not create a contradiction with it, so no general config-check failure is needed for their combination beyond the parent AC3/AC5 missing-`affectedTestCommand` rule. Confirmed, 2026-12-15.
- Import-graph caps, the "selection too broad" heuristic, and the shared-infrastructure definition are spec-authored constants under the existing keys, not new config knobs in v1; they stay revisitable after dogfooding.
- Parallel DAG work (issue #234) and this optimization are independent features, but they share the delta/fallback plumbing: whichever lands first defines the module the other reuses. This foundation owns `test_selection.cjs` for split 00151-a.

## Part 2 — For the implementing agent

### Evidence (verified in this repository, 2026-12-15)

- `runVerificationGates` (`skills/sdw-run/scripts/sdw_run.cjs` line 762): when `enableTestingFeatures` is true and `reqTests` holds (`runAllTests` or a verification `testCommand`), it executes `testCmd` via `execSync`, with up to 3 fix attempts when a `testFixer` hook is bound. Call sites: command mode (line 2231), `task finish` (line 4413), `resume` (line 4596).
- Step 8 duplication is conditional, not always: the internal pre-PR build/test gates (lines 3236 onward) run only when `sdw-ship-pr` is absent or a fixer/pre-PR hook is passed (line 3195); otherwise Step 8 delegates through `spawnSync` (line 3428) and the single full gate is the `runAllTests` gate in `sdw_ship_pr.cjs` (line 1490). This issue removes the ambiguity rather than assuming duplication: exactly one full run at ship in all configurations.
- Ship-pr review-fix rounds run the full suite per round: failing-checks path (line 2283) and review-thread path (lines 2361-2363), both gated on `runAllTests`.
- Sandbox promote `evaluatePromotedResult` (`skills/sdw-run/scripts/sandbox.cjs` lines 690-714) builds gate specs from `requiredBuild`/`runAllTests` and re-runs them on every evaluation attempt, including retries.
- Token substitution precedent: `implementation.command` replaces `{taskId}`, `{promptFile}`, `{evidenceFile}`, `{workingDir}`, `{targetRoot}`, `{cwd}`, `{slug}` with `quotePath` (`implementation_runner.cjs` lines 709-715); `scoring.judgeCommand` normalizes tokens `{promptFile}` etc. (`score_evaluator.cjs` line 58). `verification.affectedTestCommand` follows the same `quotePath` discipline.
- Verification config plumbing precedent: `verification.timeoutMs` / `buildCommand` / `testCommand` live in `DEFAULT_CONFIG` and `DEFAULT_SCHEMA` plus boolean/enum validation in `skills/sdw-config/scripts/sdw_config.cjs`, both `config.schema.json` copies, `config_spec.md` (schema snippet, supported-properties table, default baseline), `.sdw/config.json`, and the `loadProjectConfig` fallback in `sdw_run.cjs` (line 905); `sdw_ship_pr.cjs` loads config through the same `sdw-config` module (line 620).
- `runAllTests` audit (every reader that must keep meaning the same thing): `DEFAULT_CONFIG` and schema (line 466, line 828) and boolean validation with the `testCommand`-required rule (`sdw_config.cjs` lines 1530-1537); the `reqTests` resolution (`sdw_run.cjs` lines 776-778); the internal Step 8 pre-PR gate (`sdw_run.cjs` lines 3241, 3302); `sandbox.cjs` promote gates (lines 696, 1178); the ship board gate and PR-body Verification section (`sdw_ship_pr.cjs` lines 1481-1497 and 385); both review-fix verification sites (`sdw_ship_pr.cjs` lines 2283, 2361); tests (`tests/sdw_refinement_gates.test.cjs`, `tests/sdw_enable_testing_features.test.cjs`). No other code reads it; `WS-SKILLS.MD` line 196 is stale (it claims `runAllTests` is read nowhere) and stays out of scope.
- Prior art: spec 00042 (implemented) already removed per-edit full runs via worker-prompt guidance (`test-discipline.md` tiered wording) and explicitly kept gate semantics full; this issue completes that work by making the gates themselves delta-scoped. Spec 00013 defined `runAllTests`; spec 00074 made `enableTestingFeatures` the master gate over it. Both contracts are preserved here.

### Deviation and companion dependency (split 00151-a vs 00151-b / 00153)

- The split proposal listed `skills/sdw-run/scripts/test_selection.cjs` under companion 00153 (split 00151-b). This foundation creates it in step 2 instead, so that the during-run gates in steps 3 and 4 are runnable and testable independently; this is the recorded deviation for split 00151-a.
- Companion 00153 consumes the module and config keys this spec creates (`verification.testScope`, `verification.affectedTestCommand`, `test_selection.cjs`); it adds no second selector. The `full-tests` run-state override consumed by sandbox promote is written by companion 00153 (parent AC8).
- Scope boundary: do not implement the companion 00153 surfaces (worker prompts, `--full-tests` flag parsing, `enableTestingFeatures` off handling, announcement of absent default, docs sync) in this spec.

### Ordered steps

1. **Config plumbing.** In `skills/sdw-config/scripts/sdw_config.cjs`: add `testScope: "affected"` and `affectedTestCommand: null` to `DEFAULT_CONFIG` (inside `verification`) and `DEFAULT_SCHEMA`; validate `testScope` is one of `affected`/`full` and `affectedTestCommand` is a string or null; keep the existing `runAllTests` boolean validation and its `testCommand`-required rule (line 1534) untouched, now also requiring `affectedTestCommand` when `runAllTests` is true, `testScope` resolves to `affected`, and testing features are on. Mirror both keys with defaults in `skills/sdw-config/references/config.schema.json` and `.sdw/config.schema.json`; update the schema snippet, supported-properties table, and default baseline in `skills/sdw-config/references/config_spec.md`; add template values (`"affected"`, `null`) to `.sdw/config.json` and fallback defaults to `loadProjectConfig` in `sdw_run.cjs`; update the `runAllTests` descriptions (schema line 439, config_spec table) to state the enhanced meaning: test gates run, during-run scope from `verification.testScope`, ship gate always full.
   Done when: `node skills/sdw-config/scripts/sdw_config.cjs check` accepts the template config, rejects an invalid `testScope` and a non-string `affectedTestCommand` naming the key, and rejects `runAllTests: true` with `testScope: "affected"` and no `affectedTestCommand` naming the missing key.

2. **Selection module.** Create `skills/sdw-run/scripts/test_selection.cjs` (Node standard library only), exporting the changed-set computation, the direct mapping (changed test files classified via `implementation.testPatterns`, plus conventional basename/path coverage), and the regex-level import-graph reverse closure over `require()`/`import` specifiers. The module returns `{ selected: [{ file, reason }], total, mode, fallbackReason }` and never throws: selector or git errors return the full-suite fallback with `fallbackReason`. Site it under `skills/sdw-run/scripts/`; `sdw-ship-pr` and `sandbox.cjs` (both already in that tree's consumers) require it by relative path, so no new cross-skill loading rule is introduced. This foundation owns the module (see the deviation note above); companion 00153 consumes it.
   Done when: fixture-repo unit tests cover direct selection, transitive import selection, shared-infrastructure widening, empty-selection widening, broad-selection widening, and error fallback, each asserting the recorded `fallbackReason`.

3. **Step 4 gate wiring.** In `runVerificationGates` (`sdw_run.cjs` line 762) the existing `reqTests` resolution stays the only gate on/off decision: when enabled, resolved `testScope` is `affected`, and `affectedTestCommand` is set, build the command by replacing `{files}` with the `quotePath`-quoted selected list and execute it; record the selection manifest in `gates.test` (`scope`, `fallbackReason`, `selected`, `total`, `durationMs`, `selectorMs`). When `affectedTestCommand` is null, run the full command with `fallbackReason: "no-affected-command"`. The existing fix-attempt loop re-runs selection on each attempt (the delta grows with each fix) instead of re-running the previous selection. Announce the resolved scope and any fallback in the gate console line.
   Done when: a fixture project with a one-file change executes only the selected tests at the Step 4 gate and records the manifest; a shared-file change executes the full suite with `fallbackReason: "shared-delta"`.

4. **Ship-pr and sandbox wiring plus Step 8 exactly-once.** In `sdw_ship_pr.cjs`: review-fix verification (both `executor(testCommand)` sites, lines 2283 and 2363) computes selection over the fix delta (`listChangedPaths`/`stageChangedSince` already track it) and runs the affected command when configured, falling back exactly as step 3. In `sandbox.cjs` `evaluatePromotedResult`: gate specs use the same selection over the merged delta (`git diff --name-only` against the base), treats a recorded `full-tests` override in run state (written by companion 00153) as full selection, and falls back exactly as step 3. In `sdw_run.cjs` Step 8: make the internal pre-PR branch and the delegated branch agree on exactly one full run, regardless of `verification.testScope` — the internal branch runs the full suite once; the delegated branch relies on the ship-pr gate only.
   Done when: tests assert one ship-time full run in both configurations, affected-only review-fix verification, and affected sandbox promote gates.

Exact files and symbols: `skills/sdw-config/scripts/sdw_config.cjs` (`DEFAULT_CONFIG`, `DEFAULT_SCHEMA`, validation), `skills/sdw-config/references/config.schema.json`, `.sdw/config.schema.json`, `skills/sdw-config/references/config_spec.md`, `.sdw/config.json`, `skills/sdw-run/scripts/sdw_run.cjs` (`loadProjectConfig`, `runVerificationGates`, Step 8 gate branch), `skills/sdw-run/scripts/test_selection.cjs` (new), `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs` (review-fix `executor` sites, ship gate), `skills/sdw-run/scripts/sandbox.cjs` (`evaluatePromotedResult`).

### Acceptance Criteria

Parent mapping: local AC1-AC5 correspond to parent 00151 AC1-AC5; parent AC1's worker-prompt surface is delivered by companion 00153 (parent AC7).

- AC1: While `verification.testScope` resolves to `affected` and `runAllTests` is true, the system shall execute only the selected tests at every during-run gate wired by this foundation (Step 4, review-fix verification, sandbox promote) and shall record the selection manifest with per-test reasons, selected/total counts, and selector and execution durations.
- AC2: When the verification delta touches shared infrastructure, when the selection is empty while production files changed, when selection covers most of the suite, or when selection fails, the system shall run the full suite and record the named fallback reason.
- AC3: While `verification.testScope` resolves to `affected` and `affectedTestCommand` is unset, the system shall run the full suite at during-run gates with fallback reason `no-affected-command`, and `sdw-config check` shall additionally fail when `runAllTests` is true in that combination, naming the missing key.
- AC4: The Step 8 ship gate shall run the full suite exactly once under `runAllTests`, in both the internal and delegated configurations, regardless of `verification.testScope`.
- AC5: When `verification.testScope` is invalid, `affectedTestCommand` holds a non-string non-null value, or `runAllTests` is true with `testScope` resolving to `affected` and no `affectedTestCommand`, the `sdw-config check` command shall fail naming the offending key.

### Invariants & Edge Cases

- Producers: `runVerificationGates` (`sdw_run.cjs`) is the single Step 4 producer, called from command mode, `task finish`, and `resume`; `sdw-ship-pr` produces review-fix verification through its `executor`; `sandbox.cjs` produces promote gates.
- Consumers: all three producers consume the same `skills/sdw-run/scripts/test_selection.cjs` module and the same resolved config keys, resolved through `sdw-config` (`loadConfig`/`loadProjectConfig`), never through per-skill literals.
- Ordering keys: the recorded values are the resolved `verification.testScope`, the `affectedTestCommand` presence, and the `full-tests` override, snapshotted in run state at creation following the `state.mode` turbo-lock precedent; the snapshot fields are added by companion 00153 (parent AC8), and legacy run states without these fields read as `affected` with no override and resume normally. `runAllTests` itself is read fresh from config at each gate exactly as today, because it already means the same thing in every skill.
- Multi-attempt and failure-after-success: the Step 4 fix-attempt loop re-runs selection on each attempt as the delta grows; a passed affected gate followed by a ship-time full failure halts delivery with the existing `recordBlockedGate` path; a widened-to-full fallback is a successful gate outcome with a recorded reason, never a silent pass.
- Shared infrastructure (v1 definition, spec-authored constant in the selector): package manifests and lockfiles, `.sdw/config.json`, test runners and harness configuration, shared test helpers, and entrypoints. Changing any of them widens to full.
- Broad selection: when the selected set exceeds a spec-authored fraction of the discovered suite, selection saves nothing and the gate runs full with `selection-too-broad`.
- Import graph: regex-level static parsing of `require()` and `import` specifiers over project files, reverse closure with spec-authored depth and fan-in caps; unparseable or dynamic specifiers widen the affected file's consumers conservatively (treat the file as shared when in doubt).
- Turbo: during-run gates use affected selection, Step 8 keeps its full run, and turbo still never waives tests; the `--full-tests` override (companion 00153) is orthogonal to turbo mode.
- Parallel DAG (issue #234): both features widen to full on the same fallbacks; whichever lands first owns the module, the other consumes it. No ordering dependency between the two deliveries beyond that shared module.

### Negative scenarios

- `testScope: "turbo"` in config: expect `sdw-config check` to exit non-zero naming `verification.testScope` and the allowed values, and no gate to run.
- `runAllTests: true` with `testScope: "affected"` and no `affectedTestCommand`: expect config check to fail naming `verification.affectedTestCommand` before any run starts.
- Delta touching `package.json`: expect the Step 4 gate to run the full suite with `fallbackReason: "shared-delta"` recorded in gate output.
- Selector error (faulty git state): expect the gate to run the full suite with `fallbackReason: "selector-error"` and never to pass on an empty selection while production files changed.

### Validation

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00152-affected-file-test-selection-foundation-.md` exits 0.
- `npm test` (full suite passes unchanged).
- `node skills/sdw-config/scripts/sdw_config.cjs check` against the template config and against invalid fixtures (AC5).
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor` exits 0.
- Fixture project run: one-file change selects a strict subset (assert selected count < total and manifest reasons); shared-file change asserts full fallback; gate wall-clock time for the affected path is recorded and compared against full in the fixture test output.

## Memory Reconciliation

- Consulted: parent 00151 consulted parallel-DAG decisions recorded this session (issue #234; vault decisions `parallel-dag-sandbox-sequential`, `parallel-dag-requires-worktrees`, `parallel-dag-small-work-threshold`) for the fail-closed fallback and snapshot precedents; this split inherits those decisions. No trap records matched a search for full-suite/focused-test performance. The memory query `sdw_memory.cjs query "00151 affected test selection runAllTests testScope" --backend auto` covered the vault trap `node22-pin-for-sdw-run-gates` (run sdw-run gates and tests under pinned Node 22, not host default Node 26), honored by the validation environment.
- Fixed by this spec: n/a because no consulted trap describes the full-suite cost defect.
- Not fixed: n/a because no consulted trap is in scope to fix; the `node22-pin-for-sdw-run-gates` trap is an environment constraint already honored, not a defect this specification changes.

<!-- Decision Gate: [state_persistence] -> (Recommended) Persist to .sdw/state/{runId}.state.json -->
```
