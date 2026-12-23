# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00162-us-237-feat-config-sdw-run-configurable
- **Run ID:** run-1797377105022-00162-us-237-feat-config-sdw-r
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-15T23:25:06.195Z

## Harness Reload

- **Previous Slug:** 00167-us-247-fix-sdw-run-sdw-rules-gate-revie
- **Changed Files:**
  - `skills/sdw-rules/SKILL.md`
  - `skills/sdw-rules/scripts/sdw_rules.cjs`
  - `skills/sdw-run/references/orchestrator_protocol.md`
  - `skills/sdw-run/scripts/review_evaluator.cjs`
  - `skills/sdw-run/scripts/sdw_run.cjs`
  - `skills/sdw-run/templates/fixer-evidence-schema.md`
  - `skills/sdw-run/templates/fixer-instructions.md`
- **At Head:** 5b3fcffa6bbc2b8b2bab4a08257386e329822927

## Decision Gaps & Resolutions

| Dimension | Question | Resolution | Source |
|---|---|---|---|
| state_persistence | Where should session state be persisted across runs? | (Recommended) Persist to .sdw/state/{runId}.state.json | Recommended default |

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 3
- **Gaps Resolved:** 1

## Technical Blueprint

- **Architectural Approach:** Let projects configure the `sdw-run` DAG decomposition thresholds instead of editing code, so a large but coherent specification can run unsplit when the maintainer judges the extra sequential tasks acceptable.
- **Test Plan:** `dag.maxUnits: "eight"` in config: expect `sdw-config check` to exit non-zero naming `dag.maxUnits`, and no run to start.
- **Target Files:**
  - `skills/sdw-run/scripts/dag_planner.cjs`
  - `.sdw/config.json`
  - `skills/sdw-run/references/orchestrator_protocol.md`
  - `skills/sdw-config/scripts/sdw_config.cjs`
  - `.sdw/config.schema.json`
  - `skills/sdw-config/references/config.schema.json`
  - `skills/sdw-run/scripts/sdw_run.cjs`
  - `skills/sdw-config/references/config_spec.md`
  - `skills/sdw-run/SKILL.md`
  - `docs/index.html`
  - `scripts/build-site.cjs`
  - `tests/sdw_site.test.cjs`
  - `tests/sdw_site_interactions.test.cjs`
  - `skills/sdw-spec/scripts/validate_spec.cjs`
  - `.sdw/specs/00162-us-237-feat-config-sdw-run-configurable.md`
  - `skills/sdw-rules/scripts/sdw_rules.cjs`
  - `skills/sdw-memory/scripts/sdw_memory.cjs`

## Refined Spec Snapshot

```markdown
---
id: "237"
slug: 00162-us-237-feat-config-sdw-run-configurable
title: "feat(config,sdw-run): configurable DAG decomposition thresholds (dag.maxUnits, dag.maxAcsPerUnit, dag.maxFilesPerUnit)"
source: github
sourceIssue: 237
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/237
type: feature
status: draft
specDate: 2026-12-15
---

# Specification — feat(config,sdw-run): configurable DAG decomposition thresholds (dag.maxUnits, dag.maxAcsPerUnit, dag.maxFilesPerUnit)

## Part 1 — For humans

### Goal

Let projects configure the `sdw-run` DAG decomposition thresholds instead of editing code, so a large but coherent specification can run unsplit when the maintainer judges the extra sequential tasks acceptable.

### Why

The cap is hardcoded in `skills/sdw-run/scripts/dag_planner.cjs`: a complex spec decomposes into `max(3, ceil(ACs/5), ceil(prodFiles/3))` execution units, and needing more than 5 refuses the run with `split-required`. Two live examples halted a batch on 2026-12-15: spec 00145 (13 ACs, 23 blueprint files) needs 8 units, and spec 00151 (9 ACs, ~16 production files) needs 6 units. Both were forced into split-spec authoring even though each is one coherent feature. With segregated test tasks, 8 units is 16 sequential tasks: expensive, but a maintainer tradeoff to choose per project rather than a reason every project must split. The sibling thresholds are equally hardcoded: low is 4 or fewer ACs (1 unit), standard is 5 to 10 ACs (2 units), and complex chunking is at most 5 ACs and 3 production files per unit.

### User-visible change

- A new optional `dag` object in `.sdw/config.json`, grouped like `verification` and `implementation`:

  ```json
  "dag": {
    "maxUnits": 5,
    "maxAcsPerUnit": 5,
    "maxFilesPerUnit": 3
  }
  ```

- Absent keys resolve to today's values (5 / 5 / 3), so existing consumer configs behave identically and need no change. Flat alternatives (`dagMaxUnits` and similar) were rejected because the thresholds form one related group and the config already groups related keys.
- Raising `dag.maxUnits` (for example to 8) lets the planner emit that many units. Beyond the configured cap the `split-required` refusal and its split proposal still occur, and the error names the configured value (`tasks-needed=<n> cap=<configured>`).
- Resolved thresholds are snapshotted into run state at creation, following the `state.mode` turbo lock and the `state.verification` snapshot: resume uses the snapshot, mid-run config edits apply to the next run, and legacy run states without the fields read the defaults.

### Scope

In scope: threshold plumbing in `dag_planner.cjs` (options from loaded config, no per-skill literals); the config surface (`DEFAULT_CONFIG`, `DEFAULT_SCHEMA`, and validation in `sdw_config.cjs`, both `config.schema.json` copies, `config_spec.md`, `.sdw/config.json` template values, the `loadProjectConfig` fallback in `sdw_run.cjs`, and a `sdw-project` scaffolding audit); run-state snapshot fields and resume behavior; validation that fails naming the key; and docs (`orchestrator_protocol.md` DAG section, `sdw-run` SKILL, `FEATURES.md`, site copy when claims change).

### Out of scope

| Feature | Reason |
|---------|--------|
| Changing the shipped defaults (5 / 5 / 3) | This specification adds configurability only; any project raising a cap does so explicitly. |
| Removing the split-required refusal or its split proposal | Over-cap specifications still need a focused split path. |
| Per-spec threshold overrides or CLI flags for the thresholds | Config-only in v1. |
| Parallel DAG execution (issue #234) and turbo guardrail limits | Separate issues; turbo still skips Step 3 entirely. |
| Classifier boundary configurability (low/standard/complex AC cutoffs) | The recommended v1 scope is the three caps above; see Human-owned decisions. |

### Prior Work Sweep

Reviewed the existing Step 3 planner (`skills/sdw-run/scripts/dag_planner.cjs`), the DAG Generation protocol text (`skills/sdw-run/references/orchestrator_protocol.md`), the config plumbing (`skills/sdw-config/scripts/sdw_config.cjs` and both `config.schema.json` copies), the run-state snapshot precedents (`state.mode` turbo lock, `state.verification` from spec 00153), spec 00097 (complexity-gated decomposition), and the related tracker issues #232 (turbo guardrail config) and #234 (parallel DAG). No `dag` keys exist in shipped config today; `parallelDagMinAcs` appears only in issue #234.

### Human-owned decisions

- Nested `dag` object versus flat `dagMax*` keys: nested is locked, because the thresholds form one related group and the config already groups related keys (`verification`, `implementation`, `branching`, `scoring`, `codeReview`).
- Defaults stay 5 / 5 / 3 in v1: confirmed direction from the maintainer on 2026-12-15 (configurability, not a silent behavior change).
- Upper sanity bound for `maxUnits`: v1 accepts any positive integer for each threshold and adds no upper bound, because the cap is a maintainer tradeoff and the split proposal still applies beyond it; an upper bound can be added later without changing the key shape. Validation names the key for non-integer, zero, and negative values either way.

## Part 2 — For the implementing agent

### Evidence (verified in this repository, 2026-12-15)

- `skills/sdw-run/scripts/dag_planner.cjs` lines 344-346 (inside `generateDagPlan`) compute `acUnitCount = ceil(acs/5)`, `fileUnitCount = ceil(prodFiles/3)`, and `unitCount = max(3, acUnitCount, fileUnitCount)`; line 347 refuses when `unitCount > 5`, line 363 records `cap: 5`, and the error reads `split-required tasks-needed=<n> cap=5` with a two-spec `splitProposal` (ACs and files halved). Complex chunking below the cap uses `i += 5` (line 371) and `Math.min(3, ...)` production files per unit (line 383).
- `skills/sdw-run/references/orchestrator_protocol.md` line 71 (DAG Generation) states the classifier thresholds (low is 4 or fewer criteria, standard 5 to 10, complex more than 10 or 3 touchpoints with 7 or more) and "the cap is 5 units" with the `split-required tasks-needed=<n> cap=5` refusal.
- `skills/sdw-config/scripts/sdw_config.cjs`: `DEFAULT_CONFIG` starts at line 493 and `DEFAULT_SCHEMA` at line 590; neither has a `dag` key today. `loadConfig` merges file values over defaults (line 1773 onward), `validateConfigSchema` starts at line 1270, and the `turboBatch` enum check (lines 1429-1432) is the fail-closed precedent that names the key.
- `.sdw/config.json` has no `dag` object today. `.sdw/config.schema.json` and `skills/sdw-config/references/config.schema.json` are identical copies (both 32211 bytes) and neither declares `dag`.
- `skills/sdw-run/scripts/sdw_run.cjs` `loadProjectConfig` (line 1082) falls back to hand-built defaults when `sdw-config` cannot load. The snapshot precedents are `state.mode` (turbo lock, `runModeOf` line 635) and `state.verification` (spec 00153, `recordedVerificationOf` line 644, whose comment states that legacy states read the defaults).
- Spec 00097 defined complexity-gated decomposition (its AC7-AC13) and spec 00153 added the verification snapshot; this specification follows both patterns. Related issues #232 and #234 ship no `dag` keys.

### Ordered steps

1. **Config plumbing.** In `skills/sdw-config/scripts/sdw_config.cjs`, add `dag: { maxUnits: 5, maxAcsPerUnit: 5, maxFilesPerUnit: 3 }` to `DEFAULT_CONFIG` and to `DEFAULT_SCHEMA` (an object with three integer properties, `minimum: 1`, descriptions naming the default and the `sdw-run` Step 3 consumer), and extend `validateConfigSchema` so each value must be a positive integer and a failure names the offending key. Mirror the object in `skills/sdw-config/references/config.schema.json` and `.sdw/config.schema.json`, document it in `skills/sdw-config/references/config_spec.md` (schema snippet, supported-properties table, default baseline), add template values to `.sdw/config.json`, add the same nested fallback to `loadProjectConfig` in `skills/sdw-run/scripts/sdw_run.cjs`, and audit `sdw-project` scaffolding so generated configs stay consistent.
   Done when: `node skills/sdw-config/scripts/sdw_config.cjs check` accepts the template config; rejects `dag.maxUnits: 0`, a negative value, a float, and a string, naming the key; and an absent `dag` object resolves to 5 / 5 / 3.

2. **Planner plumbing.** Thread the resolved thresholds through `generateDagPlan` options in `skills/sdw-run/scripts/dag_planner.cjs` (loaded from config at run creation, never per-skill literals): for complex specs compute `unitCount = max(3, ceil(ACs/maxAcsPerUnit), ceil(prodFiles/maxFilesPerUnit))`, refuse when `unitCount > maxUnits`, chunk with the configured AC and file sizes, and render the configured cap in the `split-required` error text and the recorded `cap` field. Leave the classifier boundaries (low/standard/complex cutoffs) unchanged in v1.
   Done when: a fixture needing 6 units refuses at cap 5 and decomposes at cap 6 or more; chunk sizes shift with configured `maxAcsPerUnit` / `maxFilesPerUnit`; and existing planner expectations pass unchanged at the defaults.

3. **Run-state snapshot.** Record the resolved `dag` thresholds in run state at creation alongside `state.mode` and `state.verification`; `resume` reuses the snapshot so config edits apply to the next run. Legacy states without the fields read 5 / 5 / 3 and resume normally.
   Done when: editing config mid-run does not change a resumed run's decomposition, and a legacy-state fixture resumes on 5 / 5 / 3.

4. **Docs sync.** Update the DAG Generation paragraph in `skills/sdw-run/references/orchestrator_protocol.md`, `skills/sdw-run/SKILL.md`, and `FEATURES.md`; when claims change, update `docs/index.html` copy, regenerate the island with `node scripts/build-site.cjs` (never hand-edit it), and run `tests/sdw_site.test.cjs` plus `tests/sdw_site_interactions.test.cjs`.
   Done when: no document states the cap as a fixed 5 without naming the `dag` key, its default, and the snapshot semantics.

Exact files and symbols: `skills/sdw-config/scripts/sdw_config.cjs` (`DEFAULT_CONFIG`, `DEFAULT_SCHEMA`, `validateConfigSchema`), `skills/sdw-config/references/config.schema.json`, `.sdw/config.schema.json`, `skills/sdw-config/references/config_spec.md`, `.sdw/config.json`, `skills/sdw-run/scripts/sdw_run.cjs` (`loadProjectConfig`, run-creation state snapshot), `skills/sdw-run/scripts/dag_planner.cjs` (`generateDagPlan` threshold options), `skills/sdw-run/references/orchestrator_protocol.md`, `skills/sdw-run/SKILL.md`, `FEATURES.md`, `skills/sdw-project` scaffolding, `docs/index.html`.

### Acceptance Criteria

- AC1: While the `dag` object is absent from config, the system shall decompose exactly as today with a 5-unit cap, at most 5 acceptance criteria and 3 production files per complex unit.
- AC2: When `dag.maxUnits` is configured above 5, the system shall decompose a specification needing that many units instead of refusing, with any remaining refusal naming the configured cap.
- AC3: When `dag.maxAcsPerUnit` or `dag.maxFilesPerUnit` is configured, the system shall chunk complex execution units by the configured sizes.
- AC4: When any `dag` threshold holds a non-positive-integer value, the `sdw-config check` command shall fail naming the offending key before any run starts.
- AC5: The system shall snapshot the resolved `dag` thresholds into run state at creation, reuse that snapshot on resume, and read the defaults for legacy run states and configs without the `dag` object.
- AC6: While a run executes in turbo mode, the system shall skip Step 3 and never consult the `dag` thresholds.
- AC7: The system shall name the `dag` keys, their defaults, and the snapshot semantics in every document that describes the five-unit cap.

## Invariants & Edge Cases

- Producers: `sdw_run.cjs` run creation resolves config through `sdw-config` and snapshots the thresholds; `dag_planner.cjs` consumes only the resolved options.
- Consumers: Step 3 decomposition, `--dry-run` plan output, and split-proposal generation.
- Ordering keys: the thresholds lock at run creation like `state.mode`; batch runs snapshot per item run because each delegated run resolves at its own creation.
- Legacy data: run states and consumer configs without `dag` read 5 / 5 / 3; over-cap refusal behavior at the defaults is unchanged.
- Multi-attempt and failure-after-success sequences: a resume after a mid-run config edit keeps the creation snapshot; a refused Step 3 run state persists the split proposal, and re-running after raising the cap creates a new run with the new snapshot.
- Absent-key defaults masking: a `dag` object with only `maxUnits` set still resolves `maxAcsPerUnit` to 5 and `maxFilesPerUnit` to 3; nested values merge per key, so a partial object never erases sibling defaults.
- Invalid values: non-integer, zero, negative, string, and null values fail `sdw-config check` naming the key before any run starts; the planner does not throw when `dag` is missing and falls back to the defaults.
- Degenerate inputs: an AC count or production-file count of zero still yields at least 3 complex units through the existing `max(3, ...)` floor, and configured thresholds never produce fewer than 3.

### Negative scenarios

- `dag.maxUnits: "eight"` in config: expect `sdw-config check` to exit non-zero naming `dag.maxUnits`, and no run to start.
- `dag.maxFilesPerUnit: 0` or `-1`: expect check failure naming `dag.maxFilesPerUnit`.
- `dag.maxAcsPerUnit: 2.5`: expect check failure naming `dag.maxAcsPerUnit` because only integers are accepted.
- A spec needing 6 units with the cap raised to 8 after run creation: expect the resumed run to still refuse at the snapshotted cap 5, while a new run decomposes.

### Validation

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00162-us-237-feat-config-sdw-run-configurable.md` exits 0.
- `npm test` (full suite passes; planner tests extended for configured thresholds with default expectations unchanged).
- `node skills/sdw-config/scripts/sdw_config.cjs check` against the template config and the invalid fixtures above.
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor` exits 0.
- Fixture: a 00151-shaped input (9 ACs, ~16 production files) refuses at the defaults and decomposes at `maxUnits: 6`.

## Memory Reconciliation

- Consulted: `node skills/sdw-memory/scripts/sdw_memory.cjs query "237 DAG cap configurable thresholds" --backend auto` returned 5 hints: constitution `area-general.md` (DAG planning is complexity-gated with a split advisory) and `area-sdw-run.md` (Step 3 persists the DAG artifact for inspection and resume), plus history from spec 00118 review round 1 and spec 00097 DAG task evidence. No vault trap matched the hardcoded-threshold problem.
- Fixed by this spec: n/a because no consulted trap describes the hardcoded DAG thresholds.
- Not fixed: n/a because the consulted constitution and history hints are context, not defects in scope; complexity gating is preserved and only its thresholds become configurable.

<!-- Decision Gate: [state_persistence] -> (Recommended) Persist to .sdw/state/{runId}.state.json -->
```
