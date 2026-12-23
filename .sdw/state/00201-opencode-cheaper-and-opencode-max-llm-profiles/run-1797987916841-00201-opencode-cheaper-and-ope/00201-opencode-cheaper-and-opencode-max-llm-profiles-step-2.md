# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00201-opencode-cheaper-and-opencode-max-llm-profiles
- **Run ID:** run-1797987916841-00201-opencode-cheaper-and-ope
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-23T01:05:32.912Z

## Harness Reload

- **Previous Slug:** 00203-us-322-bin-review-dry-run-cjs-sync-loca
- **Changed Files:**
  - `AGENTS.md`
  - `skills/sdw-run/scripts/dag_planner.cjs`
  - `skills/sdw-run/scripts/sdw_run.cjs`
- **At Head:** c2895b1672f6532fb6e735c77924c83fc2cc9993

## Decision Gaps & Resolutions

| Dimension | Question | Resolution | Source |
|---|---|---|---|
| state_persistence | Where should session state be persisted across runs? | (Recommended) Persist to .sdw/state/{runId}.state.json | Recommended default |

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 3
- **Gaps Resolved:** 1

## Technical Blueprint

- **Architectural Approach:** Seed two OpenCode Go builtin LLM profiles, `opencode-cheaper` and `opencode-max`, alongside the existing `default` and `antigravity` builtins, so a user switches the whole 9-role `llmConfig` surface between a proven cheap recipe and a maximum-intelligence recipe with one `activeProfile` edit, and can keep defining their own profiles (for example `opencode-power`) in `.sdw/config.json` with no code change.
- **Test Plan:** `activeProfile: "opencode"` with no custom key → `check` fails naming the unknown profile (AC5).
- **Target Files:**
  - `.sdw/config.json`
  - `skills/sdw-config/scripts/llm_config.cjs`
  - `opencode-go/muse-ember-1.1`
  - `.sdw/config.schema.json`
  - `skills/sdw-config/references/config.schema.json`
  - `skills/sdw-config/scripts/sdw_config.cjs`
  - `skills/sdw-config/SKILL.md`
  - `skills/sdw-config/references/config_spec.md`
  - `skills/sdw-config/references/llm_config_migration.md`
  - `docs/index.html`
  - `scripts/build-site.cjs`
  - `tests/sdw_llm_profiles.test.cjs`
  - `skills/sdw-spec/scripts/validate_spec.cjs`
  - `tests/sdw_site.test.cjs`
  - `tests/sdw_site_interactions.test.cjs`

## Refined Spec Snapshot

```markdown
---
id: null
slug: 00201-opencode-cheaper-and-opencode-max-llm-profiles
title: "Add opencode-cheaper and opencode-max builtin LLM profiles (custom profiles resolve since 00200)"
source: local
type: feature
status: draft
specDate: 2026-12-22
---

# Add opencode-cheaper and opencode-max builtin LLM profiles (custom profiles resolve since 00200)

### Goal

Seed two OpenCode Go builtin LLM profiles, `opencode-cheaper` and `opencode-max`, alongside the existing `default` and `antigravity` builtins, so a user switches the whole 9-role `llmConfig` surface between a proven cheap recipe and a maximum-intelligence recipe with one `activeProfile` edit, and can keep defining their own profiles (for example `opencode-power`) in `.sdw/config.json` with no code change.

### Why

Premise checked on 2026-12-22 before authoring: custom profiles already work end-to-end since spec 00200. The schema accepts any key under `profiles` whose value is a valid 9-role object (`profiles.additionalProperties`), resolution in `buildEffectiveLlmConfig` (`skills/sdw-config/scripts/llm_config.cjs`) is generic over `profiles[activeProfile]` with no builtin allowlist, and empirical proof on this checkout resolved a novel `opencode-power` key (`implement` → `opencode-go/muse-ember-1.1`/`max`, `judge` → `opencode-go/kimi-k3.1-pro-fast`/`high`, unset roles falling back to `current`) and passed `sdw-config check` schema plus canonical-catalog validation with a custom `opencode-cheaper` key active.

The remaining gaps are naming, seeding, and catalog freshness, not mechanism. The only OpenCode builtin is named `opencode`, which does not say it is the cheap recipe; there is no maximum-intelligence builtin even though the OpenCode Go subscription catalog carries flagship and high-allowance models (`opencode-go/muse-ember-1.1`, `opencode-go/deepseek-v4.1-flash`, `opencode-go/kimi-k3.1-pro-fast`, `opencode-go/hy4-flash`); and this repository's `availableModels` is stale against the live catalog (`opencode models` and `opencode2 models` agree on 16 `opencode-go/*` IDs): `opencode-go/hy4` is listed but absent live (only `hy4-flash` exists), while `glm-5.3-fast`, `kimi-k3.1-pro-fast`, and `kimi-k3.2-flash` are live but unlisted.

### User-visible change

`sdw-config init` seeds `profiles` with `default`, `opencode-cheaper`, `opencode-max`, and `antigravity`; `sdw-config sync` adds the two new builtins to consumer configs that lack them without overwriting present values; this repository's `.sdw/config.json` gains the `opencode-cheaper` and `opencode-max` entries while its rebalanced custom `profiles.opencode` key stays in place and `activeProfile` stays `opencode` (maintainer decision 2026-12-22). Switching profiles stays the 00200 flow: edit `activeProfile`, validate with `sdw-config check`, and the next dispatch (including mid-session in `sdw-run`) resolves the new recipe. The two recipes are:

`opencode-cheaper` is the current `opencode` builtin verbatim: `orch` `current`; `implement`, `test`, `reviewer`, `fixer`, `ship`, `retro` → `opencode-go/beam-contributor`/`high`; `judge` → `opencode-go/subq-savant-1.4-free`/`high`; `refine` → `opencode-go/subq-savant-1.4-free`/`default`.

`opencode-max` spends the OpenCode Go allowance on intelligence where it gates quality and on high-allowance fast variants where volume is mechanical: `orch` `current`; `implement` → `opencode-go/muse-ember-1.1`/`max`; `test` → `opencode-go/deepseek-v4.1-flash`/`max`; `judge` → `opencode-go/kimi-k3.1-pro-fast`/`high`; `reviewer` → `opencode-go/muse-ember-1.1`/`high`; `fixer` → `opencode-go/kimi-k3.1-pro-fast`/`high`; `ship` → `opencode-go/hy4-flash`/`high`; `retro` → `opencode-go/beam-contributor`/`high`; `refine` → `opencode-go/muse-ember-1.1`/`high`.

### Scope

- Rename the `opencode` builtin to `opencode-cheaper` (values unchanged) and add the `opencode-max` builtin in `BUILTIN_PROFILES`, all three schema copies, and documentation; this repository's `.sdw/config.json` gains both builtin entries beside its kept custom `profiles.opencode` key.
- Sync the `opencode-go/*` subset of this repository's `availableModels` to the live OpenCode catalog.
- Pin the already-working custom-profile behavior with tests, including a novel user-defined key.

### Out of scope

- A `sdw-config profile` CLI subcommand to list or switch profiles (00200 deferred CLI mutation; switching stays a one-line `activeProfile` edit plus `sdw-config check`).
- Automatic `activeProfile` switching from `detectHarness()`.
- Any change to profile resolution, precedence, or catalog-validation scoping from 00200.
- Live catalog fetching at runtime; `availableModels` remains the consumer-supplied catalog.

### Human-owned decisions

- The rename `opencode` → `opencode-cheaper` is breaking for consumers whose `activeProfile` is `opencode`: validation then fails loudly naming the unknown profile instead of resolving. This follows the repository breaking-change phase policy (replace, do not shim); a consumer who defined their own `profiles.opencode` key keeps working because custom keys are untouched.
- `orch` stays `current` in `opencode-max`, preserving the invariant shared by every builtin (the orchestrator is the host session model; subagent roles carry the recipe).
- `opencode-max` assigns `judge` to a different model family than `implement` (`kimi-k3.1-pro-fast` vs `muse-ember-1.1`) to keep gate independence; the maintainer may reassign any max-profile cell during grilling before `ready-to-implement`, and the cells above are the proposed defaults, not measurements of intelligence scores.
- `opencode-go/hy4` (non-flash) is not used anywhere: it is absent from the live catalog, so the max profile uses `hy4-flash` and stale `availableModels` entries are removed rather than kept as aliases.
- This repository keeps its custom `profiles.opencode` key with its rebalanced values (maintainer decision 2026-12-22): the rename applies to the builtin seed in code and schema, while this repo's hand-tuned `opencode` recipe remains user data under the 00200 custom-key rule, and `activeProfile` stays `opencode`.

## Implementation Plan

### Architectural Design & Compatibility Invariants

- Resolution is unchanged from 00200: `buildEffectiveLlmConfig` merges `profiles[activeProfile]` under explicit non-`"current"` `llmConfig.<role>` overrides; profiles are generic objects, so `opencode-cheaper`, `opencode-max`, and any custom key resolve through the same path with no builtin allowlist.
- Catalog validation keeps 00200 scoping: schema shape is validated for every profile, canonical catalog membership only for the active profile plus explicit `llmConfig` overrides. An unavailable model inside an inactive `opencode-max` therefore does not fail `check` until the profile is activated.
- Efforts stay within the closed enum (`low`, `medium`, `high`, `xhigh`, `max`, `default`), and where `harness.effortVariants` declares variants for a model the profile effort must be one of them (verified pairings: `muse-ember-1.1` allows `max`; `deepseek-v4.1-flash` allows `max`; `hy4-flash` allows `high`).
- The three schema copies (`.sdw/config.schema.json`, `skills/sdw-config/references/config.schema.json`, `DEFAULT_SCHEMA` in `skills/sdw-config/scripts/sdw_config.cjs`) stay structurally aligned; the two published files stay byte-identical.
- This repository's `activeProfile` stays `opencode`, resolving its custom rebalanced `profiles.opencode` key; adding the builtin seeds to this repo's config must not switch the development harness away from that recipe.

### Ordered steps

1. **Rename and seed the builtins in code and schema.**
   In `skills/sdw-config/scripts/llm_config.cjs` `BUILTIN_PROFILES`: rename key `opencode` to `opencode-cheaper` with its object verbatim, and add `opencode-max` with the exact table from the human area (`orch` `{ model: 'current' }`, `implement` `muse-ember-1.1`/`max`, `test` `deepseek-v4.1-flash`/`max`, `judge` `kimi-k3.1-pro-fast`/`high`, `reviewer` `muse-ember-1.1`/`high`, `fixer` `kimi-k3.1-pro-fast`/`high`, `ship` `hy4-flash`/`high`, `retro` `beam-contributor`/`high`, `refine` `muse-ember-1.1`/`high`; all model IDs prefixed `opencode-go/`).
   In each schema copy, declare `profiles.properties["opencode-cheaper"]` and `profiles.properties["opencode-max"]` with whole-profile `default` objects matching `BUILTIN_PROFILES`, remove `properties.opencode`, and leave `additionalProperties` (custom keys) untouched, so `collectDefaults()` seeds the new names on `init`/`sync`.
   Done when: `node -e` require of `llm_config.cjs` shows both keys with the pinned values, and the two published schema files are byte-identical (`cmp .sdw/config.schema.json skills/sdw-config/references/config.schema.json` exits 0).

2. **Update this repository's `.sdw/config.json`.**
   Keep the custom `profiles.opencode` object in this repository's config byte-unchanged (its rebalanced values are this repo's hand-tuned recipe), add `profiles["opencode-cheaper"]` with the former builtin table verbatim and `profiles["opencode-max"]` with the pinned table, and sync the `opencode-go/*` subset of `availableModels` to the live 16-ID catalog from `opencode models` (add `glm-5.3-fast`, `kimi-k3.1-pro-fast`, `kimi-k3.2-flash`; remove `hy4`); leave the Gemini entries and `activeProfile: "opencode"` untouched. Before applying the model edits, validate canonical names through `sdw-config check` per `sdw-rules` directive 10: run `check` on temporary copies with `activeProfile` set to `opencode-cheaper` and then `opencode-max`, and require `llm_models_canonical` PASS for both.
   Done when: both temporary activations pass `sdw-config check` (`Active LLM profile:` line names each), and the committed `.sdw/config.json` passes `check` with `activeProfile` still `opencode` and the custom `profiles.opencode` values unchanged.

3. **Sync documentation and site.**
   Update `skills/sdw-config/SKILL.md` (profile list), `skills/sdw-config/references/config_spec.md`, `skills/sdw-config/references/llm_config_migration.md` (cheap/max recipes, including the custom-key example), `FEATURES.md`, `GLOSSARY.md` (Active profile row), `README.md` where profiles are listed, and `docs/index.html` copy; regenerate the skills-data island with `node scripts/build-site.cjs` (never hand-edit the island).
   Done when: no doc states the builtin set as `default`/`opencode`/`antigravity` without the new names, and the site tests pass (see Validation commands).

4. **Extend tests and run the full gate.**
   In `tests/sdw_llm_profiles.test.cjs` (and defaults tests if they pin seed keys): pin `BUILTIN_PROFILES` keys and both tables cell-by-cell; prove a novel custom key (for example `opencode-power`) resolves and validates with no code change; prove `activeProfile: "opencode"` with no custom `opencode` key fails validation naming the profile; prove `init` seeds `opencode-cheaper`/`opencode-max` and `sync` adds them when absent without overwriting a customized `opencode-max`; preserve 00200 cases (inactive-profile catalog skip, mid-session switch).
   Done when: `node --test tests/sdw_llm_profiles.test.cjs` and `npm test` pass.

### Exact files and symbols

- `skills/sdw-config/scripts/llm_config.cjs`: `BUILTIN_PROFILES` (rename `opencode`, add `opencode-max`); `buildEffectiveLlmConfig`, `resolveLlmConfig`, `resolveActiveProfileName` unchanged.
- `skills/sdw-config/scripts/sdw_config.cjs`: `DEFAULT_SCHEMA` `properties.profiles` (`opencode-cheaper`, `opencode-max` defaults; `opencode` removed); `collectDefaults`, `validateConfigSchema`, `collectConfiguredModels`, `cmdCheck` unchanged in behavior.
- `.sdw/config.schema.json` and `skills/sdw-config/references/config.schema.json`: `properties.profiles` entries, byte-identical to each other.
- `.sdw/config.json`: `profiles["opencode-cheaper"]`, `profiles["opencode-max"]`, `availableModels` `opencode-go/*` subset.
- `tests/sdw_llm_profiles.test.cjs`: builtin pinning, custom-key resolution, rename loud-failure, init/sync seeding.
- `skills/sdw-config/SKILL.md`, `skills/sdw-config/references/config_spec.md`, `skills/sdw-config/references/llm_config_migration.md`, `FEATURES.md`, `GLOSSARY.md`, `README.md` (where profiles are listed), `docs/index.html` + regenerated island via `node scripts/build-site.cjs`.

### Acceptance Criteria

- AC1: The system shall resolve any user-defined `profiles.<name>` object (9 valid roles), including a novel key such as `opencode-power`, through `activeProfile` selection with no code change, falling back to `current` for roles the custom profile omits.
- AC2: The system shall expose a builtin `opencode-cheaper` profile whose nine roles are cell-for-cell the former `opencode` builtin: `orch` `current`; `implement`, `test`, `reviewer`, `fixer`, `ship`, `retro` → `opencode-go/beam-contributor`/`high`; `judge` → `opencode-go/subq-savant-1.4-free`/`high`; `refine` → `opencode-go/subq-savant-1.4-free`/`default`.
- AC3: The system shall expose a builtin `opencode-max` profile cell-for-cell as: `orch` `current`; `implement` → `opencode-go/muse-ember-1.1`/`max`; `test` → `opencode-go/deepseek-v4.1-flash`/`max`; `judge` → `opencode-go/kimi-k3.1-pro-fast`/`high`; `reviewer` → `opencode-go/muse-ember-1.1`/`high`; `fixer` → `opencode-go/kimi-k3.1-pro-fast`/`high`; `ship` → `opencode-go/hy4-flash`/`high`; `retro` → `opencode-go/beam-contributor`/`high`; `refine` → `opencode-go/muse-ember-1.1`/`high`.
- AC4: When `sdw-config init` scaffolds a workspace, the system shall seed both `opencode-cheaper` and `opencode-max` under `profiles`; when `sync` runs on a config lacking a builtin, the system shall add it from the schema default without overwriting a present, customized value.
- AC5: If `activeProfile` names `opencode` and no custom `profiles.opencode` key exists, then the system shall fail `sdw-config check` validation naming the unknown profile and shall leave no `opencode` builtin in `BUILTIN_PROFILES` or any schema copy.
- AC6: While `opencode-cheaper` or `opencode-max` is the active profile, the system shall pass canonical validation in `sdw-config check` for every non-`current` model in it against the live `opencode models` catalog and `availableModels`.
- AC7: The system shall reject any profile effort outside the closed enum, and for models declared in `harness.effortVariants` (`deepseek-v4.1-flash`, `hy4-flash`, `muse-ember-1.1`) the builtin efforts shall be members of the declared variants.
- AC8: The system shall carry `opencode-cheaper` and `opencode-max` in this repository's `.sdw/config.json`, keep the `opencode-go/*` subset of `availableModels` equal to the live catalog (no `hy4`), keep this repository's custom `profiles.opencode` object with its rebalanced values unchanged, and leave `activeProfile` at `opencode`.
- AC9: The system shall state the cheap/max/custom profile recipes consistently in `sdw-config` skill docs, `FEATURES.md`, `GLOSSARY.md`, and the regenerated site, with the site tests passing.
- AC10: While a profile is inactive, the system shall preserve 00200 behavior: schema shape validated for every profile, catalog membership checked only for the active profile plus explicit `llmConfig` overrides, and a mid-session `activeProfile` edit applying from the next dispatch; `npm test` shall pass.

## Invariants & Edge Cases

- Producers: `BUILTIN_PROFILES` and schema `default` objects seed consumer configs on `init`/`sync`; consumers hand-edit `profiles`/`activeProfile` in `.sdw/config.json`. The two seed sources must agree cell-for-cell (tests pin both).
- Ordering keys: none added; role order remains the fixed 9-role list (`orch`, `implement`, `test`, `judge`, `reviewer`, `fixer`, `ship`, `retro`, `refine`) and schema copies remain byte-identical.
- Legacy data: a consumer `activeProfile: "opencode"` with no custom key breaks loudly at `check` (intended breaking rename); a consumer-defined custom `profiles.opencode` object is user data and keeps resolving.
- Multi-attempt sequences: switching `activeProfile` between `opencode-cheaper` and `opencode-max` mid-run applies at the next dispatch via the existing per-dispatch refresh (00184/00200), with each envelope naming the resolved model/effort.
- Catalog drift: the live catalog can change after delivery; `availableModels` sync is a point-in-time fix for this repository, and AC6 is re-verifiable by re-running `opencode models` plus `sdw-config check` per activation.

### Validation commands

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00201-opencode-cheaper-and-opencode-max-llm-profiles.md`
- `node skills/sdw-config/scripts/sdw_config.cjs check` (this repository, `activeProfile` `opencode`) and the same command on temporary copies activated to `opencode-cheaper` and `opencode-max`
- `node --test tests/sdw_llm_profiles.test.cjs`
- `node --test tests/sdw_site.test.cjs tests/sdw_site_interactions.test.cjs`
- `npm test`
- `cmp .sdw/config.schema.json skills/sdw-config/references/config.schema.json`

## Notes

- All helper scripts stay Node.js CommonJS standard library only; no new runtime dependencies.
- Model IDs are canonical `opencode-go/*` names validated through `sdw-config check` before any config edit is applied (`sdw-rules` directive 10).

## Out of Scope

| Feature | Reason |
|---|---|
| `sdw-config profile` CLI subcommand | 00200 deferred CLI mutation; one-line `activeProfile` edit plus `check` is the v1 switching flow |
| Harness-detected automatic profile switching | Profile selection is explicit by design since 00200 |
| Runtime catalog fetching or new resolution engine | `availableModels` plus host CLI catalog already cover validation |

## Assumptions & Open Questions
| state_persistence | Persist to .sdw/state/{runId}.state.json | Grilling decision confirmed | y |


| Assumption | Chosen default | Rationale | Confirmed |
|------------|----------------|-----------|-----------|
| Custom profiles already work since 00200 | Mechanism unchanged; this spec only seeds named recipes | Schema `additionalProperties` accepts any 9-role profile object, `buildEffectiveLlmConfig` is generic, and empirical resolution/`sdw-config check` probes passed on 2026-12-22 | y |
| Live OpenCode Go catalog contents | 16 `opencode-go/*` IDs identical via `opencode models` and `opencode2 models`; `hy4` absent, `hy4-flash` present | Direct catalog reads on 2026-12-22; max profile and `availableModels` sync use only live IDs | y |
| `opencode-max` role cells | `implement`/`reviewer`/`refine` on `muse-ember-1.1`, `judge`/`fixer` on `kimi-k3.1-pro-fast`, `test` on `deepseek-v4.1-flash`/`max`, `ship` on `hy4-flash`, `retro` on `beam-contributor`, `orch` `current` | No intelligence-score dataset exists in-repo; assignments follow tier naming (flagship/pro/flash), verified effort variants, gate independence for `judge`, and allowance/volume fit per role | n |
| Builtin rename `opencode` → `opencode-cheaper` | Replace in `BUILTIN_PROFILES` and all schema copies; no alias shim | Repository breaking-change phase policy; consumers with `activeProfile: "opencode"` and no custom key fail loudly at `check` | n |
| This repository's custom `profiles.opencode` | Keep the key and its rebalanced values; add builtin `opencode-cheaper`/`opencode-max` entries beside it; `activeProfile` stays `opencode` | Maintainer decision 2026-12-22; custom keys are user data under the 00200 rule and this repo's recipe was rebalanced the same day | y |

## Definition of Ready (DoR)

| Row | Verification method |
|---|---|
| Custom profiles already work; mechanism unchanged | Empirical probes cited in Why; AC1 test in `tests/sdw_llm_profiles.test.cjs` |
| `opencode-cheaper` equals former `opencode` builtin | Cell-for-cell pin in AC2 test against `BUILTIN_PROFILES` |
| `opencode-max` cells are catalog-valid with legal efforts | `sdw-config check` per activation on temp copies; `opencode models` diff |
| Rename breakage is intentional and loud | AC5 negative test; human-owned decision recorded above |
| Docs/site stay in sync | Site tests plus grep for stale builtin list |

## Validation & Observation Notes

### Telemetry & Observable Signals

- `sdw-config check` prints `Active LLM profile: <name>` and passes/fails `llm_models_canonical` per activation; dispatch envelopes name resolved model/effort per role.
- Observable acceptance evidence: temp-copy `check` output for both activations, `cmp` exit 0 on schema copies, targeted and full test runs.

### Negative & Failing Test Scenarios

- `activeProfile: "opencode"` with no custom key → `check` fails naming the unknown profile (AC5).
- Custom profile with a typo role key or invalid effort → schema validation fails naming `profiles.<name>.<role>` (00200 behavior, re-pinned).
- Unavailable model inside inactive `opencode-max` → `check` passes schema shape and skips catalog; activating the profile → `llm_models_canonical` FAIL naming role and model (AC10 scoping preserved).
- Effort outside `harness.effortVariants` for `muse-ember-1.1` (for example `low` is legal enum but the builtin must keep `max` per AC3/AC7 pinning).

## Memory Reconciliation

- Consulted: `memo bootstrap` (decisions `llmconfig-mid-session-changes-honored-next-dispatch`, `llmconfig-unavailable-model-fallback-current-session`; no matching trap for this topic), `sdw-memory query` for this slug/paths (constitution general area, 00200 run history; the returned trap `ship-pr-needs-gh-json-checks` is unrelated), and spec 00200 as governing prior work.
- Fixed by this spec: stale `availableModels` entries in this repository (`hy4` absent live; `glm-5.3-fast`, `kimi-k3.1-pro-fast`, `kimi-k3.2-flash` missing) and the absence of named cheap/max OpenCode recipes.
- Not fixed: CLI profile switching (deferred, see Out of Scope); no trap recorded because no verified defect occurred during authoring, only a catalog-drift observation handled by AC6/AC8 re-verification.
```

## Already-Satisfied Advisory

Non-blocking signals that this pending specification may already be satisfied by earlier work:

- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-general.md] area:general: Current state general collects cross-cutting execution controls that no single sdw- skill token owns: branching, specification metadata, test discipline, quality evaluation, harness dispatch, and model configuration. Branching is configuration-driven: presets and lanes model trunk-based, Git Flow, and environment-lane
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-general.md] area:general: Prefix Feature --- --- 00027 LLM-Judge Conformance Scoring 00040 SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync 00041 Versioned spec files for creation, editing, and drift repair 00042 Reduce repeated full test suite runs during task implementation 00063 Orchestrator checkpoint commits
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Current state sdw-run executes exactly one specification through an eight-step, state-backed pipeline, from ingestion and refinement through implementation, scoring, delivery, review, and pull-request shipping. Step 1 resolves the project root, creates isolated run state under .sdw/state/{runId}.state.json , activates
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Prefix Feature --- --- 00001 SDW Implement Orchestrator Skill 00004 Rename sdw-implement to sdw-orch (sdw-orchestrator) 00005 SDW Orchestrator Multi-Spec Batch Execution 00010 SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees 00013 SDW Orchestrator Refinement Step & Pre-
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-ship-pr.md] area:sdw-ship-pr: Current state sdw-ship-pr owns the delivery tail: pre-PR verification gates, branch publishing, pull-request creation or reuse, check polling, review-thread convergence, and merge handoff. It runs standalone or as the sdw-run Step 8 delegate, carrying the active run id and specification slug into its gates and evidence
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-ship-pr.md] area:sdw-ship-pr: Prefix Feature --- --- 00024 SDW Ship PR Skill — Standalone Delivery, SCM Submission, and Review Convergence 00050 sdw-ship-pr native pre-PR enforcement: gate shipping on run-state evidence and discovered consumer prepare obligations 00059 SDW Review Thread Fidelity — Full Thread Content in list-threads and the Fixer I
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: Current state sdw-spec owns the specification lifecycle: authoring, validation, registry synchronization, status transitions, import, archival, and drift repair. init bootstraps {specsDir}/index.specs.md ; list shows registered specifications with statuses and validation health; sync reconciles the registry against on-
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: Prefix Feature --- --- 00002 SDW Spec Management Skill 00038 SDW Spec Drift Repair 00077 Bugfix Specification Type and Router Intent Support 00082 sdw-spec: index.specs.md round-trip corrupts rows when a spec title contains a pipe (parse ignores escaped pipes) 00131 sdw-spec import: synthesized acceptance criteria are
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-scm.md] area:scm: Current state scm is the explicit source-control surface: one configured provider drives GitHub or Azure DevOps operations, repository automation runs through GitHub Actions, and imported tracker items close through the delivering pull request. scmProvider in .sdw/config.json selects the active provider ( github or azu
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-scm.md] area:scm: Prefix Feature --- --- 00011 GitHub Actions Integration — CI, Agentic Code Review, and Skills Distribution 00012 SCM Provider Selection — Explicit GitHub/Azure DevOps Routing with Safe Disable 00051 issue linkage: imported SCM issues close automatically when the implementing pull request references the source item id 0
