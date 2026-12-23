# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00153-affected-file-test-selection-completion-
- **Run ID:** run-1797343859983-00153-affected-file-test-selec
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-15T14:11:00.951Z

## Harness Reload

- **Previous Slug:** 00152-affected-file-test-selection-foundation-
- **Changed Files:**
  - `skills/sdw-config/references/config.schema.json`
  - `skills/sdw-config/references/config_spec.md`
  - `skills/sdw-config/scripts/sdw_config.cjs`
  - `skills/sdw-run/scripts/sandbox.cjs`
  - `skills/sdw-run/scripts/sdw_run.cjs`
  - `skills/sdw-run/scripts/test_selection.cjs`
  - `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs`
- **At Head:** 67a7bae6c8b1ad4ecf76dce24cba89ab130eed04

## Decision Gaps & Resolutions

Clean check: all decision dimensions covered. No gaps required resolution.

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 4
- **Gaps Resolved:** 0

## Technical Blueprint

- **Architectural Approach:** Complete the affected-file test selection feature for issue #235 by finishing the worker-prompt, run-state/`--full-tests`, and documentation surfaces left after the foundation split (companion spec 00152).
- **Test Plan:** Absent `verification.testScope` in `.sdw/config.json`: expect an explicit announcement resolving it to `affected` rather than a silent default; explicit `testScope: "full"` expect today's full-suite behavior at every gate.
- **Target Files:**
  - `skills/sdw-run/templates/test-discipline.md`
  - `skills/sdw-run/references/orchestrator_protocol.md`
  - `skills/sdw-run/scripts/test_selection.cjs`
  - `skills/sdw-run/scripts/sdw_run.cjs`
  - `skills/sdw-run/scripts/state_manager.cjs`
  - `skills/sdw-config/references/config_spec.md`
  - `skills/sdw-run/SKILL.md`
  - `skills/sdw-ship-pr/references/ship_protocol.md`
  - `scripts/build-site.cjs`
  - `docs/index.html`
  - `tests/sdw_run_prompt_templates.test.cjs`
  - `tests/sdw_run.test.cjs`
  - `tests/sdw_run_turbo.test.cjs`
  - `tests/sdw_enable_testing_features.test.cjs`
  - `tests/sdw_site.test.cjs`
  - `tests/sdw_site_interactions.test.cjs`
  - `skills/sdw-config/scripts/sdw_config.cjs`
  - `.sdw/config.json`
  - `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs`
  - `skills/sdw-run/scripts/sandbox.cjs`
  - `skills/sdw-spec/scripts/validate_spec.cjs`
  - `.sdw/specs/00153-affected-file-test-selection-completion-.md`
  - `skills/sdw-rules/scripts/sdw_rules.cjs`

## Refined Spec Snapshot

```markdown
---
id: null
slug: 00153-affected-file-test-selection-completion-
title: "affected-file test selection completion worker prompts full-tests flag and docs (split 00151-b of issue 235)"
source: local
type: feature
status: draft
specDate: 2026-12-15
---

# Specification — affected-file test selection completion worker prompts full-tests flag and docs (split 00151-b of issue 235)

## Part 1 — For humans

### Goal

Complete the affected-file test selection feature for issue #235 by finishing the worker-prompt, run-state/`--full-tests`, and documentation surfaces left after the foundation split (companion spec 00152).

### Why

The foundation split (00152) adds the config keys, the selection module, and the during-run gate wiring. The feature is still incomplete while worker prompts tell every task and fixer to run the full suite before reporting, while absent verification config behaves without an announcement, while a run has no per-run way to force the full suite at Step 4, and while docs and the site still describe during-run full-suite gates. This specification closes those gaps without re-opening the foundation work.

### User-visible change

- Absent `verification.testScope` resolves to `affected` and the resolution is announced; explicit `testScope: "full"` reproduces today's full-suite behavior at every gate.
- Rendered task and fixer worker prompts require only focused checks for touched files (recorded in evidence `tests`); no prompt carries a full-suite-before-reporting obligation.
- `--full-tests` on `run` or `resume` forces the Step 4 gate to run the full suite for that run, the override is recorded in run state, and `resume` rejects a mismatched flag the way it rejects a mismatched `--turbo`.
- With `enableTestingFeatures: false`, test gates are skipped exactly as today and the selector is not invoked.
- Run banner, `--dry-run`, skill docs, README/FEATURES claims, and the generated site reflect the affected-during-run, full-at-ship behavior.

### Scope

In scope, split from parent spec 00151 as its AC6-AC9 (renumbered AC1-AC4 in Part 2 with an explicit parent mapping): the worker prompt rewrite in `skills/sdw-run/templates/test-discipline.md` and the matching paragraph in `skills/sdw-run/references/orchestrator_protocol.md`; the run-state snapshot of resolved `verification.testScope`, `affectedTestCommand` presence, and the `--full-tests` override; `--full-tests` parsing, Step 4 forcing, `resume` mismatch refusal, and `--dry-run`/banner reporting; absent-`testScope` resolution announcement and the `enableTestingFeatures: false` selector short-circuit; and the docs/site sync from parent step 7.

Dependency: companion spec 00152 (00151-a) lands first. It owns the `verification.testScope` and `verification.affectedTestCommand` config plumbing, the selection module `skills/sdw-run/scripts/test_selection.cjs`, and the Step 4, ship-pr review-fix, and sandbox promote gate wiring. This specification verifies those surfaces exist and consumes them; it does not re-implement them.

### Out of scope

- Foundation surfaces delivered by companion spec 00152: config keys and validation, the selection module, and during-run gate wiring (parent AC1-AC5).
- Parallel or sharded test execution, cross-run test result caching, changing the consumer test runner or `testCommand` semantics beyond the optional `affectedTestCommand` token substitution, removing the CI full run, fault injection (spec 00116), and new config knobs for caps or heuristics.

### Human-owned decisions

- Absent `verification.testScope` resolves to `affected` with an announcement; explicit `full` preserves today's behavior. Confirmed by the maintainer, 2026-12-15 (parent AC6).
- `runAllTests` remains the single master switch; no second master key and no contradiction check with `testScope`. Confirmed, 2026-12-15.
- The `--full-tests` override locks in run state at creation and a mismatched value on resume is refused, following the `--turbo` mode-lock precedent (parent AC8).
- Remaining parent defaults from spec authoring (unconfirmed): `--full-tests` also forces full at sandbox promote when recorded in run state; caps, broad-selection fraction, and shared-infrastructure heuristics stay spec-authored constants in the 00152 selector.

## Part 2 — For the implementing agent

### Dependency

Companion spec 00152 (00151-a) must land before this specification. It owns config keys, `skills/sdw-run/scripts/test_selection.cjs`, and the Step 4/ship/sandbox gate wiring. Treat those as read-only inputs; do not modify or re-implement them for foundation behavior.

### Evidence (verified in this repository, 2026-12-15)

- `skills/sdw-run/templates/test-discipline.md` line 4 instructs every task worker (rendered by `implementation_runner.cjs` line 280 for task and fixer prompts) to run the full suite once before reporting; line 3 also carries a conditional full-suite instruction.
- `skills/sdw-run/references/orchestrator_protocol.md` line 210 carries the "Focused first, full last" paragraph requiring a full-suite run before reporting.
- `runVerificationGates` (`skills/sdw-run/scripts/sdw_run.cjs` line 762) is the single Step 4 gate producer, called from command mode (line 2231), `task finish` (line 4413), and `resume` (line 4596).
- Run-state creation (`skills/sdw-run/scripts/state_manager.cjs` `createRunState`, line 94) records the turbo mode lock (`mode`, `turboForced`, `turboAuto`). `sdw_run.cjs` refuses a mismatched `--turbo` on `run --run-id` (line 1597) and `resume` (line 4484). Argument parsing handles `--turbo` and `--dry-run` (lines 161-173); the run banner prints mode near line 1673; `--dry-run` output is built at lines 1139-1152.
- Parent spec 00151's foundation surfaces (`verification.testScope`, `verification.affectedTestCommand`, `test_selection.cjs`, gate wiring) are delivered by companion spec 00152; docs referencing them in this repository include `skills/sdw-config/references/config_spec.md`, `skills/sdw-run/SKILL.md`, `skills/sdw-run/references/orchestrator_protocol.md`, and `skills/sdw-ship-pr/references/ship_protocol.md`.
- User-facing claims exist in `README.md` line 158 and `FEATURES.md` lines 118 and 149; the generated site island is produced by `node scripts/build-site.cjs` from `docs/index.html` copy.
- Relevant tests: `tests/sdw_run_prompt_templates.test.cjs` (template rendering, including `test-discipline.md`), `tests/sdw_run.test.cjs` and `tests/sdw_run_turbo.test.cjs` (dry-run, mode lock, resume), `tests/sdw_enable_testing_features.test.cjs` (testing-disabled gate skip), and `tests/sdw_site.test.cjs` / `tests/sdw_site_interactions.test.cjs` (site claims).
- Prior art: spec 00042 (worker-prompt guidance), spec 00013 (`runAllTests`), spec 00074 (`enableTestingFeatures` master gate).

### Ordered steps

1. **Verify companion dependency; do not re-implement it.** Confirm the 00152 surfaces exist in the working tree: `verification.testScope` and `verification.affectedTestCommand` in `DEFAULT_CONFIG`/`DEFAULT_SCHEMA` and validation in `skills/sdw-config/scripts/sdw_config.cjs`, both `config.schema.json` copies, `skills/sdw-config/references/config_spec.md`, and `.sdw/config.json`; `skills/sdw-run/scripts/test_selection.cjs` exporting the selector that returns `{ selected, total, mode, fallbackReason }` and never throws; `runVerificationGates` in `skills/sdw-run/scripts/sdw_run.cjs` consuming the selector and recording the selection manifest; `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs` review-fix verification and `skills/sdw-run/scripts/sandbox.cjs` `evaluatePromotedResult` consuming the same module. If any surface is missing, stop and report the unmet dependency instead of rebuilding it here.
   - Done when: every named surface exists and imports as specified; no companion-owned foundation behavior is re-implemented or modified.

2. **Worker prompt rewrite (parent 00151 step 4).** Rewrite `skills/sdw-run/templates/test-discipline.md`: instruct workers to run focused checks for the files they touched (the covering test file, a single case, or `node --check` for syntax) and record them in evidence `tests`; delete the "Before reporting: run the full suite once..." line and any full-suite obligation wording so task and fixer prompts never impose a full-suite run. Update the "Focused first, full last" paragraph in `skills/sdw-run/references/orchestrator_protocol.md` (line 210) to describe gate-side selection instead: workers run focused checks only and the orchestrator's gates select the affected set with recorded fallbacks.
   - Done when: no rendered task or fixer prompt contains a full-suite-before-reporting instruction, and `node --test tests/sdw_run_prompt_templates.test.cjs` passes with the updated template.

3. **Absent-`testScope` resolution, run-state snapshot, `--full-tests`, dry-run, and testing-disabled short-circuit (parent 00151 step 6; parent AC6, AC8, AC9).** In `skills/sdw-run/scripts/sdw_run.cjs`:
   - Resolve an absent `verification.testScope` to `affected` and announce that resolution explicitly (naming that absent config resolved to `affected`) in `--dry-run` output, the run banner, and the existing gate console line; explicit `testScope: "full"` keeps every gate on today's full-suite behavior. Match the foundation gate announcement vocabulary from 00152.
   - Parse `--full-tests` in the argument handling alongside `--turbo`/`--dry-run` for `run` and `resume`. When set, the Step 4 gate in `runVerificationGates` executes the full suite for the run regardless of resolved `testScope` or selection, recording `fallbackReason: "full-mode"` in the gate manifest.
   - In `skills/sdw-run/scripts/state_manager.cjs` `createRunState`, snapshot the resolved `testScope`, `affectedTestCommand` presence, and `--full-tests` override into run state at creation following the `state.mode` turbo-lock precedent, as `state.verification = { testScope, affectedTestCommandPresent, fullTests }`. Legacy run states without `state.verification` read as `testScope: "affected"`, `affectedTestCommandPresent: false`, `fullTests: false` and resume normally.
   - On `resume` and `run --run-id`, inherit the recorded override when `--full-tests` is omitted and refuse a mismatched flag (passing `--full-tests` when the snapshot records `false`) the way a mismatched `--turbo` is refused: name the recorded value, exit non-zero, and mutate no state.
   - Print the resolved scope, `--full-tests` override state, and any config-level fallback reason (for example `no-affected-command` when `affectedTestCommand` is absent) in `--dry-run` output and the run banner.
   - When `enableTestingFeatures` is `false`, skip selection surfaces entirely: test gates keep their existing skipped reason and `test_selection.cjs` is never invoked, including when `--full-tests` or affected config is present.
   - Done when: `--dry-run` prints the resolved mode, override, and fallback reason; an absent `testScope` announces resolution to `affected`; a recorded `--full-tests` override forces full at Step 4 after resume; a mismatched resume flag exits non-zero without state mutation; with `enableTestingFeatures: false` gates record the existing skipped reason and a selector spy observes zero calls; turbo runs keep full-at-ship semantics unchanged.

4. **Docs sync (parent 00151 step 7).** Update `skills/sdw-run/SKILL.md` Step 4 and Turbo sections, `skills/sdw-run/references/orchestrator_protocol.md` verification-gate section and flag/mode-lock section (including `--full-tests` snapshot and resume refusal), `skills/sdw-ship-pr/references/ship_protocol.md` gate table, `skills/sdw-config/references/config_spec.md` resolution/announcement wording, and the test-gate claims in `README.md` and `FEATURES.md`; update `GLOSSARY.md` if a term changes. If any skill, doc, or claim changes, update `docs/index.html` copy to match and regenerate the island with `node scripts/build-site.cjs` (never hand-edit the island), then run the site tests.
   - Done when: no document still states that workers or during-run gates run the full suite, docs state absent-`testScope` resolution with announcement, `--full-tests` lock, and the testing-disabled skip, and `node --test tests/sdw_site.test.cjs tests/sdw_site_interactions.test.cjs` passes when the site changed.

## Acceptance Criteria

- AC1: When `verification.testScope` is absent from config, the system shall resolve it to `affected` and announce the resolution, while `testScope: "full"` shall reproduce today's behavior at every gate.
- AC2: The system shall never hand a test file to a worker prompt as a full-suite obligation; task and fixer prompts shall instruct focused checks for touched files only.
- AC3: When `--full-tests` is passed, the Step 4 gate shall run the full suite for that run, the override shall be recorded in run state, and `resume` shall reject a mismatched `--full-tests`.
- AC4: While `enableTestingFeatures` is `false`, the system shall skip test gates exactly as today and shall not invoke the selector.

Parent mapping (00151): AC1 ↔ parent AC6; AC2 ↔ parent AC7; AC3 ↔ parent AC8; AC4 ↔ parent AC9.

## Invariants & Edge Cases

- Producers: `runVerificationGates` in `skills/sdw-run/scripts/sdw_run.cjs` is the single Step 4 gate producer, called from command mode, `task finish`, and `resume`; `state_manager.cjs` `createRunState` produces the `state.verification` snapshot; `implementation_runner.cjs` renders `skills/sdw-run/templates/test-discipline.md` into every task and fixer prompt. Foundation producers (ship-pr review-fix verification and sandbox promote) consume the 00152 selector and fallback plumbing.
- Consumers: `implementation_runner.cjs` renders the rewritten worker prompt; `sdw_run.cjs` `resume`, dry-run, and banner read the `state.verification` snapshot; docs and the generated site read the updated skill/reference/README/FEATURES claims; foundation gate wiring consumes the config keys and `test_selection.cjs` without re-implementation here.
- Ordering keys: the recorded values are the resolved `verification.testScope`, the `affectedTestCommand` presence, and the `full-tests` override, snapshotted in run state at creation as `state.verification` following the `state.mode` turbo-lock precedent. Legacy run states without these fields read as `affected` with no override and resume normally. `runAllTests` stays read fresh from config at each gate exactly as today.
- Failure after success: a passed affected gate followed by a ship-time full-suite failure halts delivery through the existing `recordBlockedGate` path; a widened-to-full fallback is a successful gate outcome with a recorded reason, never a silent pass. A mismatched `--full-tests` on `resume` refuses before any state mutation, leaving the prior state intact across multi-attempt/resume sequences.
- `--full-tests` override persists across fix attempts and resume, forcing full at Step 4 each time; it is orthogonal to turbo mode, and turbo runs keep full-at-ship semantics unchanged.
- Testing-disabled edge: with `enableTestingFeatures: false`, gates record their existing skipped reason even if `--full-tests` was passed or affected config is present; selection surfaces are not invoked and no selector module load is required.
- Shared infrastructure, broad-selection, and import-graph caps stay spec-authored constants in the 00152 selector; this specification only reports the recorded fallback vocabulary (`full-mode`, `no-affected-command`, and selector-side reasons) in banner and dry-run output.

### Negative scenarios

- Absent `verification.testScope` in `.sdw/config.json`: expect an explicit announcement resolving it to `affected` rather than a silent default; explicit `testScope: "full"` expect today's full-suite behavior at every gate.
- Resume a run recorded with `fullTests: false` while passing `--full-tests`: expect a refusal naming the recorded override and a non-zero exit with the state file unchanged, mirroring the `--turbo` mode-lock refusal.
- `enableTestingFeatures: false` with affected config and `--full-tests`: expect zero selector invocations and gates to keep the existing skipped reason with no selection announcement.
- Rendered task and fixer prompts: expect no full-suite-before-reporting instruction to remain; a prompt containing one fails the golden prompt test.
- Docs/site claim check: any document still stating that workers or during-run gates run the full suite fails the doc/site assertion.

### Validation

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00153-affected-file-test-selection-completion-.md` exits 0.
- `node --test tests/sdw_run_prompt_templates.test.cjs` (rendered task and fixer prompts carry focused checks only).
- `node --test tests/sdw_run.test.cjs tests/sdw_run_turbo.test.cjs` (flag parsing, dry-run/banner output, run-state snapshot, resume refusal, turbo orthogonality).
- `node --test tests/sdw_enable_testing_features.test.cjs` (testing-disabled skip without selector invocation).
- `npm test` under pinned Node 22 passes unchanged.
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor` exits 0.
- Site tests when the site changed: `node --test tests/sdw_site.test.cjs tests/sdw_site_interactions.test.cjs`.

## Notes

- All helper scripts and tooling anchors use Node.js CommonJS (`.cjs`) and Node.js 22 standard library modules only; no runtime dependencies.
- Foundation files (`skills/sdw-run/scripts/test_selection.cjs`, config plumbing, and gate wiring) are owned by companion spec 00152; require them by relative path as introduced there.
- Adhere strictly to the 3-Tier skill authoring standard and EARS acceptance criteria conventions; use `/` separators and project-relative or tokenized paths, never absolute OS paths.
- Run-state snapshot shape: `state.verification = { testScope, affectedTestCommandPresent, fullTests }`, with legacy absence reading as affected/no override.

## Out of Scope

| Feature | Reason |
|---|---|
| Foundation config keys, selector module, and Step 4/ship/sandbox gate wiring (parent AC1-AC5) | Delivered first by companion spec 00152 (00151-a); this specification consumes them |
| Parallel or sharded test execution | Separate harness surface; selection reduces work, sharding redistributes it |
| Cross-run test result caching | Staleness risk without a sound invalidation key; revisit after selection proves out |
| Changing consumer test runners or `testCommand` semantics | Only the optional `affectedTestCommand` token substitution from 00152 is added |
| Removing the CI full run | CI remains the independent final full-suite guarantee |
| Fault-injection changes (spec 00116) | Standalone-first gate, unrelated to during-run selection |
| New config knobs for caps and heuristics | Spec-authored constants in the 00152 selector; config surface grows only with dogfood evidence |

## Assumptions & Open Questions

| Assumption | Chosen default | Rationale | Confirmed |
|---|---|---|---|
| Companion spec 00152 lands before this specification | Implement only after 00152 surfaces exist; verify in step 1 | Split keeps config/selector/gates independent from prompts, state, and docs | Yes (split contract, 2026-12-15) |
| Absent `verification.testScope` resolves to `affected` with an announcement | `affected` | Breaking-change phase; default speed is the purpose of the feature | Yes (maintainer, 2026-12-15) |
| `--full-tests` also forces full at sandbox promote | Yes, when recorded in run state | One override, one meaning everywhere the run is evaluated | No (spec authoring) |
| `--full-tests` mismatch semantics on resume | Omission inherits the recorded override; passing the flag on a run recorded `false` refuses | Mirrors the `--turbo` mode-lock precedent | No (spec authoring) |
| `enableTestingFeatures: false` keeps existing skip reasons | No selector call and no selection announcement | Master gate remains spec 00074 `enableTestingFeatures` | Yes (parent contract) |

## Definition of Ready (DoR)

| Readiness Item | Requirement | Verification Method |
|---|---|---|
| Specification schema | YAML frontmatter, dual-layer areas, and EARS acceptance criteria valid | `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00153-affected-file-test-selection-completion-.md` |
| Companion dependency | 00152 config keys, `skills/sdw-run/scripts/test_selection.cjs`, and gate wiring exist in the tree | Step 1 surface checklist and file checks |
| Target files exist | `test-discipline.md`, `orchestrator_protocol.md`, `sdw_run.cjs`, `state_manager.cjs`, and docs exist and are writable | File system check |

## Validation & Observation Notes

### Telemetry & Observable Signals

- Run banner and `--dry-run` lines state the resolved `verification.testScope`, the `--full-tests` override, and any config-level fallback reason; an absent `testScope` prints the resolution announcement to `affected`.
- `resume` mismatch refusal exits non-zero naming the recorded override before state mutation.
- Rendered task and fixer prompts contain focused-check guidance and no full-suite-before-reporting instruction.
- Foundation gate manifests (00152) record `scope`, `fallbackReason`, and selected/total counts; tests assert this specification's banner, dry-run, and run-state values agree with them.

### Negative & Failing Test Scenarios

- Absent `verification.testScope`: expect the resolution announcement naming `affected`; a silent unannounced default fails the test.
- Resume a run recorded without `--full-tests` while passing `--full-tests`: expect a non-zero exit, a refusal message naming the recorded value, and an unchanged run-state file.
- Config with `enableTestingFeatures: false`: a selector invocation spy must observe zero calls and gates must retain the existing skipped reason.
- Rendered task or fixer prompt scan: fails if any prompt contains a full-suite-before-reporting instruction.
- `testScope: "full"` or a recorded `--full-tests` override: expect the full suite at Step 4 (fallback reason `full-mode` for the flag) instead of an affected subset.

## Memory Reconciliation

- Consulted: vault decision `affected-tests-enchances-runalltests` (runAllTests stays the single master switch; testScope default `affected`; config check failure cases), vault traps `spec-only-change-skips-full-suite` (verify spec-only edits with targeted validation, not the full suite) and `node22-pin-for-sdw-run-gates` (run sdw-run gates and tests under pinned Node 22, honored by the validation environment); `memo search` for "affected test selection full-tests worker prompt testScope" returned no matching records, and "full suite" surfaced the decision and traps above.
- Fixed by this spec: n/a because no consulted trap describes the worker-prompt/flag/docs completion defect; this specification implements parent 00151 AC6-AC9.
- Not fixed: the consulted decision and traps are design input or environment/policy constraints outside this specification's change surface; `affected-tests-enchances-runalltests` is honored, `spec-only-change-skips-full-suite` is respected by targeted validation, and `node22-pin-for-sdw-run-gates` is honored as an environment constraint rather than changed.
```
