# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00221-us-352-fix-sdw-run-sdw-config-validate
- **Run ID:** run-1798041317504-00221-us-352-fix-sdw-run-sdw-c
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-23T15:55:38.446Z

## Harness Reload

- **Previous Slug:** 00220-us-351-fix-sdw-run-prevent-duplicate-st
- **Changed Files:**
  - `skills/sdw-run/scripts/review_evaluator.cjs`
  - `skills/sdw-run/scripts/sdw_run.cjs`
- **At Head:** bd63be6b6b2824b4c611fba938daa3722d1cd680

## Decision Gaps & Resolutions

| Dimension | Question | Resolution | Source |
|---|---|---|---|
| state_persistence | Where should session state be persisted across runs? | (Recommended) Persist to .sdw/state/{runId}.state.json | Recommended default |

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 3
- **Gaps Resolved:** 1

## Technical Blueprint

- **Architectural Approach:** Goal: A dispatch shall not silently request a model the executing harness cannot run, and any model fallback shall be recorded in run and judge attribution instead of reporting the unavailable configured model as the model that produced the result.
- **Test Plan:** If `activeProfile: opencode` runs under antigravity and `sdw-run` dispatches `opencode-go/*` models without failing, then AC1/AC2 verification fails.
- **Target Files:**
  - `.sdw/config.json`
  - `tests/sdw_llm_profiles.test.cjs`
  - `tests/sdw_harness_adapters.test.cjs`
  - `tests/sdw_llm_config_workflows.test.cjs`
  - `tests/sdw_fresh_context_judge.test.cjs`
  - `skills/sdw-config/scripts/llm_config.cjs`
  - `skills/sdw-config/scripts/sdw_config.cjs`
  - `skills/sdw-run/scripts/sdw_run.cjs`
  - `tests/sdw_run_dispatch_sandbox_root.test.cjs`
  - `tests/sdw_profile_harness_validation.test.cjs`
  - `skills/sdw-config/references/config_spec.md`
  - `skills/sdw-run/references/orchestrator_protocol.md`
  - `skills/sdw-run/scripts/score_evaluator.cjs`
  - `skills/sdw-run/scripts/harness_adapters.cjs`
  - `skills/sdw-spec/scripts/validate_spec.cjs`
  - `skills/sdw-rules/scripts/sdw_rules.cjs`

## Refined Spec Snapshot

```markdown
---
id: "352"
slug: 00221-us-352-fix-sdw-run-sdw-config-validate
title: "fix(sdw-run,sdw-config): validate activeProfile models against executing harness and record model fallback"
source: github
sourceIssue: 352
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/352
type: bugfix
status: draft
specDate: 2026-12-23
---

# fix(sdw-run,sdw-config): validate activeProfile models against executing harness and record model fallback

Goal: A dispatch shall not silently request a model the executing harness cannot run, and any model fallback shall be recorded in run and judge attribution instead of reporting the unavailable configured model as the model that produced the result.

Why: In run `run-1798023891108-00218-feat-sdw-yolo-add-sdw-yo`, every prompt declared `Harness: antigravity` while resolved models used the `opencode-go/*` provider (for example judge `opencode-go/subq-savant-1.4-free`) because shared `.sdw/config.json` had `activeProfile: opencode`. `steps.5.output.judge.notes` states the requested judge model was unavailable in Antigravity CLI and the run used the inherited session model; the 10/10 score was attributed to the unavailable configured model. The later AGENTS.md rule tells each harness to set its matching `activeProfile`, but there is no runtime validation or fallback attribution and concurrent harness sessions can race on shared config.

User-visible change: `sdw-config check` and `sdw-run` warn or fail before dispatch when the active profile's resolved models cannot run on the detected harness, naming the profile, role, model, and harness. If a configured model falls back because it is unavailable, run state and judge metadata record the requested model, actual fallback model, and fallback flag.

Scope: `skills/sdw-config` profile/harness compatibility validation and `check` reporting, `sdw-run` pre-run and pre-dispatch validation, judge fallback attribution in run state/step 5 metadata/envelopes, focused tests, and protocol/config reference updates. Existing profiles and explicit `llmConfig` overrides remain source-of-truth inputs; no new config keys.

Out of scope: Automatically switching `activeProfile` based on harness, changing profile model catalogs, changing effort clamping, guessing host-side billing plans, or querying unavailable model catalogs over the network.

Human-owned decisions: Validation is fail-closed for known incompatible harness/profile/model combinations and skips when the harness is generic or undetected. It never mutates profiles or activeProfile; operators fix config (or the existing AGENTS.md rule sets the matching profile).

## Implementation Plan

### Design Intent

Centralize profile-to-harness compatibility in one deterministic helper in `llm_config.cjs` (called by `sdw-config check` and `sdw-run` dispatch preflights), using the existing adapter detection and effective profile resolution. Known harness-specific profiles (`opencode`, `opencode-*`, `antigravity`) may only resolve their compatible model families on the matching harness; unknown/custom profiles and generic harnesses are never guessed. Keep explicit role overrides authoritative by evaluating the resolved per-role model. Record fallback provenance whenever fallback changes a resolved model so reports state what actually ran.

### Prior Work Sweep

- Shared config before run 00218 had `activeProfile: opencode` (commit `f09986c8`), while prompts show `Harness: antigravity`; `.sdw/config.json` profiles include `default`, `opencode`, `opencode-cheaper`, `opencode-max`, and `antigravity` using `opencode-go/*` versus slashless `gemini-*` models.
- `skills/sdw-config/scripts/llm_config.cjs:98-124` `buildEffectiveLlmConfig()` merges explicit non-`current` `llmConfig` overrides over `profiles[activeProfile]`; `:156-188` `resolveLlmConfig()` returns `{model, effort, source}`; `:221-235` `applyModelFallback()` falls back to `current` when an available-models list lacks the requested model and logs a warning but returns no requested-model/fallback metadata.
- `skills/sdw-config/scripts/sdw_config.cjs:2943-3260` `cmdCheck()` validates schema, canonical model catalog, and SCM provider; `:2826-2845` `detectActiveHarnessForCatalog()` resolves explicit `harness.adapter` or `harness_adapters.detectHarness(env)`; it does not validate profile models against the detected harness.
- `skills/sdw-run/scripts/harness_adapters.cjs:26-59` owns the adapter registry and `resolveCanonicalAdapter`; `:171-197` exposes `diagnoseHarness()`/`detectHarness()`; `:331-400` `formatDispatch()` passes model IDs straight to `agy`/`opencode` commands.
- `skills/sdw-run/scripts/sdw_run.cjs:1433-1447` `resolveDispatchConfig()` re-resolves profile/llmConfig for dispatch; `:3030-3345` Step 5 builds `judgeConfig`/`judgeMeta` and persists `state.steps[5].output.judge`; `:6545-6618` review submit resolves reviewer config.
- `skills/sdw-run/scripts/score_evaluator.cjs:59-136` `resolveJudgeConfig()` calls `applyJudgeFallback()` and returns only `model`, `effort`, `llmSource`; `:190-267` `buildJudgeEnvelope()` performs another availability fallback but drops requested-model metadata.
- Existing tests: `tests/sdw_llm_profiles.test.cjs` covers profile resolution; `tests/sdw_harness_adapters.test.cjs` covers adapter detection; `tests/sdw_llm_config_workflows.test.cjs` and `tests/sdw_fresh_context_judge.test.cjs` cover config workflows; none covers profile/harness mismatch or fallback provenance.
- Memory consult (2026-12-23): `sdw-memory query "activeProfile harness model mismatch fallback attribution llmConfig"` returned general/sdw-run constitution areas and LLM config history; no active trap conflicts.

### Ordered Steps

1. **Add centralized profile/harness compatibility validation.** In `skills/sdw-config/scripts/llm_config.cjs`, export a read-only helper (for example `validateProfileHarnessCompatibility(config, harness, options)`) returning structured mismatches `{profile, role, model, harness, reason}`. Resolve the effective per-role model through `buildEffectiveLlmConfig`/`resolveLlmConfig` so explicit overrides win; skip `current`, empty/absent roles, `generic`/undetected harnesses, and unknown custom profiles. Apply known compatibility rules: harness-specific profiles (`opencode`, `opencode-*`) require the `opencode` harness; `antigravity` requires `antigravity`; and slash-prefixed `opencode-go/*` models are incompatible with `antigravity` while slashless `gemini-*` models are incompatible with `opencode`. Provide an actionable message naming profile, role, model, and harness. Do not switch activeProfile automatically or change profile model catalogs.
   Done when: unit fixtures report mismatch for `activeProfile: opencode` under `antigravity` and for `activeProfile: antigravity` under `opencode`, report no mismatch for matching harnesses or `generic`, and honor explicit `llmConfig` role overrides.

2. **Expose the check in `sdw-config check`.** In `skills/sdw-config/scripts/sdw_config.cjs` `cmdCheck()`, call the helper with the resolved active harness (reuse `detectActiveHarnessForCatalog(parsedConfig, options.env || process.env)`) and add an `llm_profile_harness` check entry. On mismatches set `valid = false` and push the actionable errors; skip with a passing check when no active harness is detected. Keep `check` read-only and preserve profiles/llmConfig unchanged. Do not exceed this step's scope.
   Done when: `node skills/sdw-config/scripts/sdw_config.cjs check --json` fails with named mismatch under a simulated antigravity env with activeProfile opencode, passes under matching env, and leaves `.sdw/config.json` bytes unchanged.

3. **Preflight `sdw-run` dispatches.** In `skills/sdw-run/scripts/sdw_run.cjs`, call the same helper before creating branch/run state in `cmdRun()` and before building each dispatch that uses resolved profile models (task dispatch, Step 5 judge dispatch, Step 7 reviewer/fixer dispatch). On mismatch print every mismatch naming profile, role, model, and harness to stderr and exit non-zero without writing prompt files, applying branch changes, or mutating run state. Do not bypass validation for explicit role overrides; evaluate the overridden resolved model. Skip when harness is generic/undetected.
   Done when: a fixture run under simulated antigravity env with opencode profile exits non-zero before run state/branch/prompt creation; matching profile or explicit compatible override proceeds; `tests/sdw_run_dispatch_sandbox_root.test.cjs` and related dispatch tests stay green.

4. **Record fallback provenance in judge metadata and run state.** Update `score_evaluator.resolveJudgeConfig()`, `applyJudgeFallback()`, `buildJudgeEnvelope()`, and `sdw_run.cjs` Step 5 metadata persistence so judge config/envelope/output `judge` objects carry `requestedModel` (configured model before fallback), actual `model`, and `fallback` boolean (plus existing `llmSource`/source where present). When `availableModels` lacks the requested model and fallback applies, record `fallback: true` and the actual model (`current` or catalog fallback) instead of reporting only the unavailable requested model; when no fallback occurs, record `fallback: false` and preserve existing fields. Preserve reviewer/fixer envelope behavior and keep fallback non-throwing. Do not mutate profiles or report the unavailable requested model as the executed model.
   Done when: fixture judge config with unavailable requested model yields `fallback: true`, `requestedModel` set, actual `model` recorded in `steps.5.output.judge`; available model yields `fallback: false`; existing judge submission tests pass.

5. **Add regression tests and docs.** Add `tests/sdw_profile_harness_validation.test.cjs` covering same-harness pass, mismatched built-in profiles under simulated env, generic-harness skip, explicit compatible override pass, profile preservation, and pre-dispatch refusal; extend judge/config workflow tests for fallback provenance. Update `skills/sdw-config/references/config_spec.md` (profile harness compatibility and check behavior) and `skills/sdw-run/references/orchestrator_protocol.md` (pre-dispatch mismatch refusal and fallback metadata fields). Do not weaken existing profile/harness tests.
   Done when: targeted tests pass under Node 22, `node skills/sdw-config/scripts/sdw_config.cjs check` passes in this OpenCode environment, and `npm test` passes.

### Exact files and symbols

- `skills/sdw-config/scripts/llm_config.cjs` (`buildEffectiveLlmConfig()`:98, `resolveLlmConfig()`:156, `applyModelFallback()`:221, new compatibility helper export)
- `skills/sdw-config/scripts/sdw_config.cjs` (`cmdCheck()`:2943, `detectActiveHarnessForCatalog()`:2826)
- `skills/sdw-run/scripts/sdw_run.cjs` (`resolveDispatchConfig()`:1433, `cmdRun()`, Step 5 judge config/metadata around `:3030-3345`, Step 7 reviewer/fixer config dispatch, `cmdReviewSubmit()`:6545)
- `skills/sdw-run/scripts/score_evaluator.cjs` (`resolveJudgeConfig()`:59, `applyJudgeFallback()`:116, `buildJudgeEnvelope()`:190)
- `skills/sdw-run/scripts/harness_adapters.cjs` (`detectHarness()`:194, `resolveCanonicalAdapter()`:51, `formatDispatch()`:331, verified unchanged unless a shared compatibility helper belongs here)
- `skills/sdw-config/references/config_spec.md`, `skills/sdw-run/references/orchestrator_protocol.md`
- `tests/sdw_profile_harness_validation.test.cjs` (new), `tests/sdw_llm_profiles.test.cjs`, `tests/sdw_llm_config_workflows.test.cjs`, `tests/sdw_fresh_context_judge.test.cjs`, `tests/sdw_harness_adapters.test.cjs`

### Acceptance Criteria

- AC1: When the active profile resolves a role model incompatible with a specific detected or configured harness, the system shall report a failure naming the profile, role, model, and harness in `sdw-config check` output.
- AC2: When `sdw-run` starts or prepares a model-bound dispatch with incompatible active profile models, the system shall exit non-zero with the same actionable mismatch before writing run state, branch state, or prompt artifacts.
- AC3: Where the harness is `generic` or undetected, the role model is `current`, or an explicit `llmConfig` role override resolves a compatible model, the system shall not block dispatch.
- AC4: When a configured judge model is unavailable and falls back, the system shall persist `requestedModel`, the actual fallback `model`, and `fallback: true` in judge metadata and run state; when no fallback occurs it shall record `fallback: false`.
- AC5: The compatibility validation shall be read-only, shall preserve all entries under `profiles` and explicit overrides, and changing `activeProfile` to the matching harness profile shall pass `sdw-config check`.

## Invariants & Edge Cases

- Producers: `llm_config.cjs` resolves effective role configs and compatibility mismatches; `sdw_config.cjs` exposes the check; `sdw_run.cjs` and `score_evaluator.cjs` produce dispatch/judge metadata; `harness_adapters.cjs` owns harness detection.
- Consumers: `sdw-config check` JSON/CLI operators, `sdw-run` dispatch gating, judge verdict metadata and retro/readers of `steps.5.output.judge`, and `sdw-ship-pr` model attribution.
- Ordering keys: effective model resolution follows existing precedence (explicit non-`current` `llmConfig` override > active profile role > legacy > `current`); harness resolution follows explicit `harness.adapter` (non-`auto`) > environment detection; validation runs before state/prompt writes.
- Legacy data: configs without `profiles` or `activeProfile` default to `default`/`current` and pass; run states without new judge fields remain readable; no config or historical state is rewritten.
- Multi-attempt and failure-after-success sequences: validation failures write nothing; a compatible override or config fix makes the next retry pass; fallback metadata is recorded once per judge resolution and remains stable across resume/reuse; concurrent harness sessions never get silent model attribution.

### Negative scenarios

- If `activeProfile: opencode` runs under antigravity and `sdw-run` dispatches `opencode-go/*` models without failing, then AC1/AC2 verification fails.
- If a generic harness with no markers blocks a profile, then AC3 verification fails.
- If an explicit compatible role override is rejected because the profile default is incompatible for another role, then AC3 verification fails for the overridden role.
- If fallback to `current` is recorded as the requested model without `fallback: true`/`requestedModel`, then AC4 verification fails.
- If validation mutates `.sdw/config.json` or removes profile entries, then AC5 verification fails.

### Validation commands

- `node --test tests/sdw_profile_harness_validation.test.cjs tests/sdw_llm_profiles.test.cjs tests/sdw_llm_config_workflows.test.cjs tests/sdw_fresh_context_judge.test.cjs tests/sdw_harness_adapters.test.cjs`
- `node skills/sdw-config/scripts/sdw_config.cjs check`
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00221-us-352-fix-sdw-run-sdw-config-validate.md`
- `node skills/sdw-rules/scripts/sdw_rules.cjs audit-spec .sdw/specs/00221-us-352-fix-sdw-run-sdw-config-validate.md`
- `npm test`

## Memory Reconciliation

- Consulted: `sdw-memory query "activeProfile harness model mismatch fallback attribution llmConfig"` returned general/sdw-run constitution areas and LLM config history hints; no active trap conflicts.
- Fixed by this spec: silent profile/harness model mismatch and fallback attribution gap observed in run 00218.
- Not fixed: manual AGENTS.md rule remains the operator workflow for setting activeProfile; automatic profile selection and host subscription plan detection remain out of scope.

<!-- Decision Gate: [state_persistence] -> (Recommended) Persist to .sdw/state/{runId}.state.json -->
```

## Already-Satisfied Advisory

Non-blocking signals that this pending specification may already be satisfied by earlier work:

- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-general.md] area:general: Current state general collects cross-cutting execution controls that no single sdw- skill token owns: branching, specification metadata, test discipline, quality evaluation, harness dispatch, and model configuration. Branching is configuration-driven: presets and lanes model trunk-based, Git Flow, and environment-lane
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-general.md] area:general: Prefix Feature --- --- 00027 LLM-Judge Conformance Scoring 00040 SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync 00041 Versioned spec files for creation, editing, and drift repair 00042 Reduce repeated full test suite runs during task implementation 00063 Orchestrator checkpoint commits
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Current state sdw-run executes exactly one specification through an eight-step, state-backed pipeline, from ingestion and refinement through implementation, scoring, delivery, review, and pull-request shipping. Step 1 resolves the project root, creates isolated run state under .sdw/state/{runId}.state.json , activates
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Prefix Feature --- --- 00001 SDW Implement Orchestrator Skill 00004 Rename sdw-implement to sdw-orch (sdw-orchestrator) 00005 SDW Orchestrator Multi-Spec Batch Execution 00010 SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees 00013 SDW Orchestrator Refinement Step & Pre-
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-retro.md] area:sdw-retro: Current state sdw-retro reviews one completed sdw-run run after delivery, reporting deterministic friction signals and evidence-bound improvement candidates from run state, step artifacts, and named transcripts. When retro.enabled is true , sdw-run runs the retrospective automatically and records the outcome in state.r
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-retro.md] area:sdw-retro: Prefix Feature --- --- 00045 Automatic Retrospective After Delivery and Operational-Slip Detection 00047 Host-Aware Session Transcript Discovery and Context Fallback for Retrospectives 00048 Transcript Signal Precision — Command Shape and Repeated Invocation Matching 00049 Agent-Agnostic Transcript Discovery — Environm
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-ship-pr.md] area:sdw-ship-pr: Current state sdw-ship-pr owns the delivery tail: pre-PR verification gates, branch publishing, pull-request creation or reuse, check polling, review-thread convergence, and merge handoff. It runs standalone or as the sdw-run Step 8 delegate, carrying the active run id and specification slug into its gates and evidence
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-ship-pr.md] area:sdw-ship-pr: Prefix Feature --- --- 00024 SDW Ship PR Skill — Standalone Delivery, SCM Submission, and Review Convergence 00050 sdw-ship-pr native pre-PR enforcement: gate shipping on run-state evidence and discovered consumer prepare obligations 00059 SDW Review Thread Fidelity — Full Thread Content in list-threads and the Fixer I
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: Current state sdw-spec owns the specification lifecycle: authoring, validation, registry synchronization, status transitions, import, archival, and drift repair. init bootstraps {specsDir}/index.specs.md ; list shows registered specifications with statuses and validation health; sync reconciles the registry against on-
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: Prefix Feature --- --- 00002 SDW Spec Management Skill 00038 SDW Spec Drift Repair 00077 Bugfix Specification Type and Router Intent Support 00082 sdw-spec: index.specs.md round-trip corrupts rows when a spec title contains a pipe (parse ignores escaped pipes) 00131 sdw-spec import: synthesized acceptance criteria are
