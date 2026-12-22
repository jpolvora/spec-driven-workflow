---
id: null
slug: 00200-add-named-llm-configuration-profiles-def
title: "Add named LLM configuration profiles (default, opencode, antigravity) and top-level activeProfile selector in config.json"
source: local
type: feature
status: implemented
specDate: 2026-12-22
---
# Add named LLM configuration profiles (default, opencode, antigravity) and top-level activeProfile selector in config.json

### Goal

Introduce named per-role LLM profiles (`default`, `opencode`, and `antigravity`, plus user-defined profiles) under a top-level `profiles` map and a top-level `activeProfile` selector (schema default `"default"`) in `.sdw/config.json`, so operators and harnesses can switch all 9 agent role models with a single one-line edit instead of rewriting every `llmConfig` entry by hand.

### Why

Today `.sdw/config.json` holds one flat `llmConfig` map of 9 roles (`orch`, `implement`, `test`, `judge`, `reviewer`, `fixer`, `ship`, `retro`, `refine`). Switching between OpenCode (`opencode-go/*`), Google Antigravity (`gemini-helium-*` / `gemini-4-hydrogen-*`), and host-inherited models (`"current"`) requires replacing 8-9 JSON blocks manually, losing the previous provider's tuned role/effort mapping in git history.

First-class `profiles` plus a top-level `activeProfile` selector keeps all three tuned presets side by side in `.sdw/config.json`, ships `"default"` (all `"current"`) as the safe out-of-the-box baseline on `sdw-config init`, validates every defined profile's schema shape on `sdw-config check`, and scopes canonical model availability checks to the active profile so inactive provider presets stay valid under another harness's catalog.

### User-visible change

- `.sdw/config.json`, `.sdw/config.schema.json`, `skills/sdw-config/references/config.schema.json`, and `DEFAULT_SCHEMA` in `skills/sdw-config/scripts/sdw_config.cjs` gain two top-level keys:
  - `"activeProfile"` (string, schema default `"default"`).
  - `"profiles"` (object containing `"default"`, `"opencode"`, and `"antigravity"` presets by default, plus optional custom profile keys).
- Built-in profile presets:
  - **`default`**: sets all 9 roles (`orch`, `implement`, `test`, `judge`, `reviewer`, `fixer`, `ship`, `retro`, `refine`) to `"current"`.
  - **`opencode`**: sets `orch` to `{ "model": "current" }`, `implement`/`test`/`reviewer`/`fixer`/`ship`/`retro` to `{ "model": "opencode-go/beam-contributor", "effort": "high" }`, `judge` to `{ "model": "opencode-go/subq-savant-1.4-free", "effort": "high" }`, and `refine` to `{ "model": "opencode-go/subq-savant-1.4-free", "effort": "default" }`.
  - **`antigravity`**: sets `orch` to `{ "model": "current" }`, `judge`/`reviewer` to `{ "model": "gemini-helium-high", "effort": "high" }`, `implement`/`fixer`/`refine` to `{ "model": "gemini-helium-medium", "effort": "medium" }`, `test` to `{ "model": "gemini-helium-low", "effort": "low" }`, and `ship`/`retro` to `{ "model": "gemini-4-hydrogen-low", "effort": "low" }`.
- Changing `"activeProfile"` (including mid-session during `sdw-run` or `sdw-batch`) switches the resolved model and effort for all 9 roles on the next dispatch.
- `sdw-config check` prints the active profile name alongside the effective per-role model/effort resolution, validates schema syntax across all entries in `profiles`, refuses an `activeProfile` that does not exist in `profiles`, and checks catalog membership (`availableModels` / `--models` / host CLI) only for the active profile and any explicit non-`"current"` `llmConfig` overrides.

### Scope

- Schema definitions in `.sdw/config.schema.json`, `skills/sdw-config/references/config.schema.json`, and `DEFAULT_SCHEMA` in `skills/sdw-config/scripts/sdw_config.cjs`.
- Profile resolution and effective role-map merging in `skills/sdw-config/scripts/llm_config.cjs` and `loadConfig()` in `skills/sdw-config/scripts/sdw_config.cjs`.
- Schema validation (`validateConfigSchema`) and active-profile catalog collection (`collectConfiguredModels`, `cmdCheck`, `cmdParse`) in `skills/sdw-config/scripts/sdw_config.cjs`.
- Mid-session dispatch refresh (`resolveDispatchConfig`) in `skills/sdw-run/scripts/sdw_run.cjs`.
- Canonical workspace template `.sdw/config.json` and documentation sync (`skills/sdw-config/SKILL.md`, `skills/sdw-config/references/config_spec.md`, `skills/sdw-config/references/llm_config_migration.md`, `README.md`, `FEATURES.md`, `GLOSSARY.md`, `docs/index.html` + `node scripts/build-site.cjs` if claims/docs touch `llmConfig`).
- Unit and regression tests in `tests/sdw_llm_profiles.test.cjs` (new) while keeping all existing config/LLM/site tests green without modifying existing test assertions.

### Out of scope

- Automatic runtime switching of `activeProfile` based on `detectHarness()` (profile selection is explicit via `activeProfile`, defaulting to `"default"`).
- Non-LLM settings inside `profiles` (for example `branching`, `verification`, or `scmProvider` overrides; `profiles` scopes strictly to the 9 LLM roles).
- Adding CLI subcommands to mutate `activeProfile` (operators and agents edit `.sdw/config.json` directly and validate via `sdw-config check`).
- Changing harness CLI command flags (covered separately by spec `00199`).

### Human-owned decisions

- Confirm the Helium/Hydrogen split inside `profiles.antigravity`: default in this spec assigns Helium to `implement`/`fixer`/`refine` (`gemini-helium-medium`), `judge`/`reviewer` (`gemini-helium-high`), and `test` (`gemini-helium-low`), and assigns Hydrogen (`gemini-4-hydrogen-low`) to `ship`/`retro` so both Helium and Hydrogen models are represented cleanly; alternative is pure Helium in `antigravity` plus a fourth `antigravity-hydrogen` preset.
- Confirm the initial `"activeProfile"` value in this repository's `.sdw/config.json`: default in this spec sets `.sdw/config.json` `"activeProfile": "antigravity"` (matching current `.sdw/config.json` behavior from commit `ba642f7`), while the schema default for new `sdw-config init` consumer workspaces is `"default"`.

## Implementation Plan

### Architectural Design & Compatibility Invariants

Verified against `skills/sdw-config/scripts/llm_config.cjs`, `skills/sdw-config/scripts/sdw_config.cjs`, `skills/sdw-run/scripts/sdw_run.cjs`, `tests/sdw_config_defaults.test.cjs`, `tests/sdw_config_models.test.cjs`, `tests/sdw_llm_config.test.cjs`, and `tests/sdw_llm_config_production_wiring.test.cjs`:

- **Proposed `.sdw/config.json` shape:**

```json
{
  "activeProfile": "default",
  "profiles": {
    "default": {
      "orch": "current",
      "implement": "current",
      "test": "current",
      "judge": "current",
      "reviewer": "current",
      "fixer": "current",
      "ship": "current",
      "retro": "current",
      "refine": "current"
    },
    "opencode": {
      "orch": { "model": "current" },
      "implement": { "model": "opencode-go/beam-contributor", "effort": "high" },
      "test": { "model": "opencode-go/beam-contributor", "effort": "high" },
      "judge": { "model": "opencode-go/subq-savant-1.4-free", "effort": "high" },
      "reviewer": { "model": "opencode-go/beam-contributor", "effort": "high" },
      "fixer": { "model": "opencode-go/beam-contributor", "effort": "high" },
      "ship": { "model": "opencode-go/beam-contributor", "effort": "high" },
      "retro": { "model": "opencode-go/beam-contributor", "effort": "high" },
      "refine": { "model": "opencode-go/subq-savant-1.4-free", "effort": "default" }
    },
    "antigravity": {
      "orch": { "model": "current" },
      "implement": { "model": "gemini-helium-medium", "effort": "medium" },
      "test": { "model": "gemini-helium-low", "effort": "low" },
      "judge": { "model": "gemini-helium-high", "effort": "high" },
      "reviewer": { "model": "gemini-helium-high", "effort": "high" },
      "fixer": { "model": "gemini-helium-medium", "effort": "medium" },
      "ship": { "model": "gemini-4-hydrogen-low", "effort": "low" },
      "retro": { "model": "gemini-4-hydrogen-low", "effort": "low" },
      "refine": { "model": "gemini-helium-medium", "effort": "medium" }
    }
  }
}
```

- **Preserving `sdw_config_defaults.test.cjs` and `sdw_llm_config.test.cjs` without touching test assertions:**
   - `config.schema.json` keeps `llmConfig` with its per-role `"default": "current"` properties so `sdw-config init` and `sdw-config sync` still materialize `llmConfig.<role>` (required by `tests/sdw_config_defaults.test.cjs` AC10/AC11).
   - `profiles` declares `"default"`, `"opencode"`, and `"antigravity"` under `profiles.properties.<name>.default` (whole-profile default objects) plus `additionalProperties` accepting any valid 9-role profile object (with no nested `default` inside `additionalProperties`), and `activeProfile` declares `"default": "default"`. Thus `collectDefaults()` in `config_defaults.cjs` populates `activeProfile`, `profiles.default`, `profiles.opencode`, and `profiles.antigravity` cleanly on `init` and `sync`.
   - `DEFAULT_CONFIG` in `sdw_config.cjs` omits `profiles` and `llmConfig` (setting only `activeProfile: 'default'`), so a bare `{ specsDir: '...' }` config in `tests/sdw_llm_config.test.cjs:373` has neither `llmConfig` nor `profiles` and continues resolving `implement` and `test` to `flash` (`source=legacy`).
   - **Resolution precedence in `resolveLlmConfig(config, role)`:**
     1. Explicit non-`"current"` `llmConfig.<role>` override (or any explicit `llmConfig.<role>` when `config.profiles` is absent or does not contain the resolved `activeProfile`, or when `llmConfig.<role>` is an object carrying an explicit non-null `effort` while `model` is `"current"`): returns `source: 'llmConfig'`.
     2. Active profile entry `config.profiles[activeProfile][role]` (where `activeProfile` defaults to `'default'` when absent/null): returns `source: 'llmConfig'` (or `'current'` when neither sets a concrete value? Keep `source: 'llmConfig'` for configured profile entries so `tests/sdw_llm_config.test.cjs` source regexes `/llmConfig|legacy|current/` and `prompt_templates.cjs` `resolved.source !== 'current'` work identically!).
     3. Explicit `"current"` string in `llmConfig.<role>` (when no active profile entry matched): returns `{ model: 'current', effort: legacyEffort || null, source: 'llmConfig' }`.
     4. Legacy per-section knob (`scoring.judgeModel`, `codeReview.model`, `harness.subagent.defaultModel`): returns `source: 'legacy'`.
     5. Ultimate fallback: returns `{ model: 'current', effort: legacyEffort || null, source: 'current' }`.
   - **Materialization for downstream `options.llmConfig` callers:** `buildEffectiveLlmConfig(config)` in `llm_config.cjs` merges `profiles[activeProfile]` with explicit `llmConfig` overrides using the same rule above. `loadConfig()` attaches the merged map to `resolved.llmConfig` whenever `rawConfig.profiles` is a plain object (keeping `raw: rawConfig` untouched), and `resolveDispatchConfig()` in `sdw_run.cjs` refreshes `activeProfile`, `profiles`, `llmConfig`, and `availableModels` on every dispatch.

### Ordered steps

1. **Extend `llm_config.cjs` with profile resolution and effective map merging.**
   In `skills/sdw-config/scripts/llm_config.cjs`, add `BUILTIN_PROFILES` (`default`, `opencode`, `antigravity`), `resolveActiveProfileName(config)` (returns trimmed `config.activeProfile` or `'default'`), and `buildEffectiveLlmConfig(config)` (merges `config.profiles[activeProfile]` with explicit `config.llmConfig` overrides so scaffolded `"current"` entries in `llmConfig` never mask a selected profile). Update `resolveLlmConfig()` to resolve from `buildEffectiveLlmConfig(config)` before falling back to legacy knobs and `"current"`. Export `BUILTIN_PROFILES`, `resolveActiveProfileName`, and `buildEffectiveLlmConfig`.
   Done when: unit tests verify `resolveLlmConfig()` across `default`, `opencode`, `antigravity`, custom profiles, explicit `llmConfig` overrides, scaffolded `llmConfig.<role> = "current"` with `activeProfile: "antigravity"`, and bare legacy configs.

2. **Update schemas, `validateConfigSchema()`, `loadConfig()`, `collectConfiguredModels()`, and `cmdCheck()` in `sdw_config.cjs`.**
   - Add `activeProfile` (`default: "default"`) and `profiles` (`properties.default`, `properties.opencode`, `properties.antigravity` with their schema `default` objects, plus `additionalProperties` reusing the 9-role LLM role map schema) to `.sdw/config.schema.json`, `skills/sdw-config/references/config.schema.json`, and `DEFAULT_SCHEMA` in `skills/sdw-config/scripts/sdw_config.cjs` (keeping all three schema copies structurally aligned).
   - Add `activeProfile: 'default'` to `DEFAULT_CONFIG` in `sdw_config.cjs` (leaving `profiles` and `llmConfig` out of `DEFAULT_CONFIG` so bare `{ specsDir }` configs preserve legacy fallback).
   - In `validateConfigSchema()`: validate `activeProfile` is a non-empty string; validate `profiles` is a plain object whose entries each validate against the 9-role `llmConfig` role rules (reporting `Property "profiles.<name>.<role>"...`); fail validation when `profiles` is a non-empty object and `activeProfile` is not a key in `profiles`, or when `activeProfile` is set to a non-`"default"` name while `profiles` is absent or empty.
   - In `loadConfig()`: when `rawConfig.profiles` is a plain object, set `resolved.llmConfig = buildEffectiveLlmConfig(rawConfig)` while preserving `raw: rawConfig`, `resolved.activeProfile`, and `resolved.profiles`.
   - In `collectConfiguredModels(parsedConfig)`: inspect the effective active profile (`profiles[activeProfile]`) plus explicit `llmConfig` overrides and legacy `scoring.judgeModel` / `codeReview.model`, naming offending keys `profiles.<activeProfile>.<role>` or `llmConfig.<role>`, and skipping inactive profiles.
   - In `cmdCheck()`: include `activeProfile` in `--json` and console output (`Active LLM profile: <name>`).
   Done when: `sdw-config init`, `sdw-config sync`, `sdw-config parse`, and `sdw-config check` pass all existing tests in `tests/sdw_config_defaults.test.cjs`, `tests/sdw_config_models.test.cjs`, and `tests/sdw_llm_config.test.cjs`.

3. **Refresh `activeProfile` and `profiles` per dispatch in `sdw_run.cjs`.**
   In `skills/sdw-run/scripts/sdw_run.cjs` (`resolveDispatchConfig`), copy `activeProfile: fresh.activeProfile` and `profiles: fresh.profiles` alongside `llmConfig: fresh.llmConfig` and `availableModels: fresh.availableModels` so mid-session `activeProfile` edits take effect at the next dispatch (Spec 00184 invariant).
   Done when: a mid-run edit of `activeProfile` from `"default"` to `"antigravity"` updates the very next dispatched task/judge/reviewer envelope without restarting the run.

4. **Update `.sdw/config.json` and `sdw-config` docs.**
   - Update `.sdw/config.json` to define `"activeProfile": "antigravity"`, `"profiles"` (`default`, `opencode`, `antigravity`), and `"llmConfig"` with all 9 roles set to `"current"` (clean override table with zero drift against `config_defaults`).
   - Update `skills/sdw-config/SKILL.md` (staying ≤ 120 lines), `skills/sdw-config/references/config_spec.md`, and `skills/sdw-config/references/llm_config_migration.md`.
   Done when: `sdw-rules doctor` and `sdw-config check` (excluding unrelated host `gh` auth) pass.

5. **Synchronize root documentation and website.**
   - Update `GLOSSARY.md` (`Active Profile` / `LLM Profile`), `README.md`, `FEATURES.md`, and `docs/index.html`, then regenerate the skills island via `node scripts/build-site.cjs`.
   Done when: site tests pass (`tests/sdw_site.test.cjs`, `tests/sdw_site_interactions.test.cjs`).

6. **Author dedicated tests and run full test suite.**
   Create `tests/sdw_llm_profiles.test.cjs` covering ACs 1-15 and negative scenarios (`activeProfile` pointing to unknown profile, typo role or bad effort inside an inactive profile failing schema check, unavailable model inside an inactive profile NOT failing catalog check, mid-session `activeProfile` switch, `init`/`sync` round-trip).
   Done when: `node --test tests/sdw_llm_profiles.test.cjs`, `tests/sdw_site.test.cjs`, `tests/sdw_site_interactions.test.cjs`, and `npm test` pass with 0 failures.

### Exact files and symbols

- `skills/sdw-config/scripts/llm_config.cjs`: `BUILTIN_PROFILES`, `resolveActiveProfileName()`, `buildEffectiveLlmConfig()`, `resolveLlmConfig()`
- `skills/sdw-config/scripts/sdw_config.cjs`: `DEFAULT_CONFIG`, `DEFAULT_SCHEMA`, `validateConfigSchema()`, `loadConfig()`, `collectConfiguredModels()`, `cmdCheck()`
- `skills/sdw-config/references/config.schema.json`: `activeProfile`, `profiles`
- `.sdw/config.schema.json`: `activeProfile`, `profiles`
- `.sdw/config.json`: `activeProfile`, `profiles` (`default`, `opencode`, `antigravity`), `llmConfig`
- `skills/sdw-run/scripts/sdw_run.cjs`: `resolveDispatchConfig()`
- `skills/sdw-config/SKILL.md`: `activeProfile` and `profiles` summary
- `skills/sdw-config/references/config_spec.md`: `activeProfile` and `profiles` schema and properties table
- `skills/sdw-config/references/llm_config_migration.md`: multi-profile configuration recipes
- `GLOSSARY.md`: `Active Profile` / `LLM Profile` definitions
- `README.md`: `activeProfile` and `profiles` overview
- `FEATURES.md`: `activeProfile` and `profiles` capability entry
- `docs/index.html`: copy update (plus `node scripts/build-site.cjs` output)
- `tests/sdw_llm_profiles.test.cjs`: new profile resolution, validation, catalog scoping, and mid-session refresh tests

### Acceptance Criteria

- AC1: The system shall define a top-level `activeProfile` string property with default `"default"` in `.sdw/config.schema.json`, `skills/sdw-config/references/config.schema.json`, and `DEFAULT_SCHEMA`.
- AC2: The system shall define a top-level `profiles` object property in all three schema copies with schema defaults for `default`, `opencode`, and `antigravity` plus `additionalProperties` accepting custom 9-role profile objects.
- AC3: While the `default` profile preset is active without overrides, the system shall set all 9 roles (`orch`, `implement`, `test`, `judge`, `reviewer`, `fixer`, `ship`, `retro`, `refine`) to `"current"`.
- AC4: While the `opencode` profile preset is active without overrides, the system shall resolve `orch` to `current`, `judge` to `opencode-go/subq-savant-1.4-free` (`high`), `refine` to `opencode-go/subq-savant-1.4-free` (`default`), and the remaining 6 roles to `opencode-go/beam-contributor` (`high`).
- AC5: While the `antigravity` profile preset is active without overrides, the system shall resolve `orch` to `current` and resolve verified `gemini-helium-*` and `gemini-4-hydrogen-*` canonical models across the remaining 8 roles.
- AC6: When `sdw-config init` or `sdw-config sync` runs, the system shall materialize `activeProfile` and the `default`, `opencode`, and `antigravity` entries under `profiles` from the schema defaults without overwriting existing operator values.
- AC7: When `activeProfile` selects a profile present in `profiles` and `llmConfig.<role>` is absent, `null`, or `"current"`, the system shall return the model and effort configured in `profiles[activeProfile][role]` from `resolveLlmConfig()`.
- AC8: When `llmConfig.<role>` specifies a non-`"current"` model override, the system shall prefer `llmConfig.<role>` over `profiles[activeProfile][role]` in `resolveLlmConfig()`.
- AC9: If `activeProfile` is empty, non-string, or names a profile key absent from `profiles`, then the system shall fail `validateConfigSchema()` naming `activeProfile`.
- AC10: If any profile in `profiles` contains an unknown role key, an empty model string, or an invalid `effort` value, then the system shall fail `validateConfigSchema()` naming `profiles.<profileName>.<role>`.
- AC11: When `sdw-config check` validates canonical model names against a catalog, the system shall validate models from the active profile, explicit `llmConfig` overrides, and legacy model keys while skipping inactive profiles.
- AC12: When `activeProfile` or `profiles` changes in `.sdw/config.json` during an active `sdw-run` session, the system shall apply the updated profile resolution on the next dispatch via `resolveDispatchConfig()`.
- AC13: The system shall update `.sdw/config.json` with `activeProfile`, the `default`, `opencode`, and `antigravity` profiles, and baseline `"current"` `llmConfig` entries.
- AC14: The system shall synchronize `sdw-config` docs, `GLOSSARY.md`, `README.md`, `FEATURES.md`, and `docs/index.html` with the `activeProfile` and `profiles` contract.
- AC15: The system shall pass `node skills/sdw-rules/scripts/sdw_rules.cjs doctor` and `npm test` without modifying existing test assertions.

## Invariants & Edge Cases

- **Producers:** `.sdw/config.schema.json` (and its mirrors in `skills/sdw-config/references/config.schema.json` and `DEFAULT_SCHEMA`) produces `activeProfile` and `profiles` defaults for `init`/`sync`; `buildEffectiveLlmConfig()` in `llm_config.cjs` produces the merged 9-role map; `loadConfig()` and `resolveDispatchConfig()` expose the merged map and profile metadata to callers.
- **Consumers:** `resolveLlmConfig()`, `harness_adapters.cjs` (`resolveDispatchModel`), `score_evaluator.cjs`, `review_evaluator.cjs`, `prompt_templates.cjs`, `sandbox.cjs`, `sdw_ship_pr.cjs`, `sdw-doctor`, and `sdw-config check` / `parse`.
- **Ordering keys:** per-role resolution order is explicit non-`"current"` `llmConfig.<role>` override -> `profiles[activeProfile].<role>` -> explicit `"current"` `llmConfig.<role>` -> legacy per-section knob -> `"current"`.
- **Legacy data & existing tests:** workspaces and unit-test fixtures that omit `profiles` and `activeProfile` behave identically to today: bare `{ specsDir }` configs resolve `implement`/`test` to `flash` via `legacy` (`tests/sdw_llm_config.test.cjs:373`), and `llmConfig`-only fixtures resolve `source: "llmConfig"`. Keeping `llmConfig.<role>` defaults (`"current"`) in the schema preserves `tests/sdw_config_defaults.test.cjs` AC10/AC11 verbatim.
- **Multi-attempt and mid-session sequences:** `resolveDispatchConfig()` re-reads `activeProfile`, `profiles`, `llmConfig`, and `availableModels` at each dispatch; in-flight envelopes keep their already-emitted values, and `sdw-config sync` remains idempotent across repeated invocations.
- **Product guarantees:** Node.js 22 CommonJS (`.cjs`) standard library only, zero runtime npm dependencies, self-contained `skills/` files (no references to repo-root harness docs inside `skills/`), and no absolute OS paths.

### Validation commands

- `node --test tests/sdw_llm_profiles.test.cjs`
- `node --test tests/sdw_config_defaults.test.cjs tests/sdw_config_models.test.cjs tests/sdw_llm_config.test.cjs tests/sdw_llm_config_production_wiring.test.cjs`
- `node --test tests/sdw_site.test.cjs tests/sdw_site_interactions.test.cjs`
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`
- `npm test`
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00200-add-named-llm-configuration-profiles-def.md`

## Notes

- All helper scripts and tooling anchors must use Node.js CommonJS (`.cjs`) using standard library modules only.
- Adhere strictly to the 3-Tier skill authoring standard (`SKILL.md` ≤ 120 lines; `sdw-rules` ≤ 80) and EARS acceptance criteria conventions.
- Whenever `docs/index.html` or skill metadata changes, regenerate the island with `node scripts/build-site.cjs` instead of hand-editing it.

## Out of Scope

| Feature | Reason |
|---------|--------|
| Automatic profile switching via `detectHarness()` | Selection is explicit via `activeProfile` (`"default"` by default) so behavior never shifts silently across environments |
| Non-LLM settings inside `profiles` | Keeps `profiles` focused strictly on the 9 `llmConfig` agent roles |
| CLI subcommands to switch profiles | Direct `.sdw/config.json` editing + `sdw-config check` is sufficient and avoids single-use CLI bloat |

## Assumptions & Open Questions

| Assumption | Chosen default | Rationale | Confirmed |
|------------|----------------|-----------|-----------|
| Top-level key names | `"activeProfile"` (default `"default"`) and `"profiles"` | Matches user prompt naming (`activeProfile`, `default`, `opencode`, `antigravity`) directly | y |
| `antigravity` Helium/Hydrogen mix | Helium on `implement`/`fixer`/`refine`/`judge`/`reviewer`/`test`; `gemini-4-hydrogen-low` on `ship`/`retro` | Uses verified canonical Helium and Hydrogen IDs from `.sdw/config.json` `availableModels` according to role criticality | n |
| Repository `.sdw/config.json` `activeProfile` | `"antigravity"` (while schema default for `sdw-config init` is `"default"`) | Preserves current repo Gemini config from `ba642f7` while shipping `"default"` (`"current"`) to new consumers | n |
| Inactive profile catalog validation | Validate schema shape for all profiles; validate catalog membership only for the active profile + overrides | Prevents `opencode-go/*` entries in inactive `profiles.opencode` from failing `sdw-config check` on an Antigravity host (and vice versa) | y |

## Definition of Ready (DoR)

| Readiness Item | Requirement | Verification Method |
|----------------|-------------|---------------------|
| Specification schema | YAML frontmatter, H1 match, dual-layer structure, and EARS ACs valid | `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00200-add-named-llm-configuration-profiles-def.md` |
| Scope enclosure | Zero scope-creep or composite-AC warnings | `node skills/sdw-rules/scripts/sdw_rules.cjs audit-spec .sdw/specs/00200-add-named-llm-configuration-profiles-def.md` |
| Existing test compatibility | Preserves `sdw_config_defaults.test.cjs` and `sdw_llm_config.test.cjs` invariants | Verified against live test assertions during authoring |
| Canonical model IDs | All models in `opencode` and `antigravity` presets exist in `.sdw/config.json` `availableModels` | Verified against `.sdw/config.json` lines 136-168 |

## Validation & Observation Notes

### Telemetry & Observable Signals

- `sdw-config check` prints `Active LLM profile: <activeProfile>` and the 9 resolved roles; `sdw-config check --json` exposes `activeProfile` alongside `checks`.
- `sdw-config parse --json` exposes `activeProfile`, `profiles`, and the effective merged `llmConfig`.
- Non-zero exit code (`1`) from `sdw-config check` when `activeProfile` is missing from `profiles`, any profile has invalid role syntax, or an active-profile model is absent from the resolved catalog.

### Negative & Failing Test Scenarios

- `activeProfile: "nonexistent"` with `profiles: { default: {...} }`: expect `validateConfigSchema()` to fail naming `activeProfile` and `"nonexistent"`.
- `activeProfile: "opencode"` with `profiles` omitted or `{}`: expect `validateConfigSchema()` to fail naming `activeProfile`.
- `activeProfile: ""` or `activeProfile: 123`: expect `validateConfigSchema()` to fail naming `activeProfile`.
- Inactive profile `profiles.opencode` contains unknown role `reviewr` or invalid `effort: "ultra"` while `activeProfile` is `"default"`: expect `validateConfigSchema()` to fail naming `profiles.opencode.reviewr` / `profiles.opencode.judge.effort`.
- Inactive profile `profiles.opencode` contains `opencode-go/beam-contributor` while `activeProfile` is `"antigravity"` and `--models` contains only `gemini-*` IDs: expect `sdw-config check` `llm_models_canonical` to `PASS`.
- Active profile `profiles.antigravity` contains an unknown model ID not in `--models`: expect `sdw-config check` `llm_models_canonical` to `FAIL` naming `profiles.antigravity.<role>`.

## Memory Reconciliation

- Consulted: `memo` CLI is absent from `PATH` in this session (vault consult skipped per harness rule; no local fallback file written). `sdw-memory query "llmConfig profiles activeProfile sdw-config"` returned 5 hints (`constitution`: 2 hints on `area-general.md`; `history`: 2 hints from spec `00124-us-179-llmconfig-xhigh-max-default-effort`; `memory-traps`: 1 unrelated `ship-pr-needs-gh-json-checks` hint). Also inspected `tests/sdw_config_defaults.test.cjs` and `tests/sdw_llm_config.test.cjs` directly to prevent schema-default and legacy-fallback regressions.
- Fixed by this spec: n/a because no consulted trap targets `llmConfig` profiles and this specification is in `draft` authoring state.
- Not fixed: `ship-pr-needs-gh-json-checks` (unrelated to `sdw-config` LLM profile selection).
