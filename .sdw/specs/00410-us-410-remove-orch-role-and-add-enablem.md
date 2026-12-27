---
id: "410"
slug: 00410-us-410-remove-orch-role-and-add-enablem
title: "Remove orch role and add enableMultiAgent and per-role agent config"
source: github
sourceIssue: 410
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/410
type: feature
status: implemented
specDate: 2026-12-26
---
# Remove orch role and add enableMultiAgent and per-role agent config

**Goal:** Decouple the interactive orchestrator from configured worker roles by removing `orch` from `llmConfig` and profiles, adding a top-level `enableMultiAgent` toggle (default `false`), and allowing each role entry to specify its target `agent` harness with per-role model/harness validation.

**Why:** Today `.sdw/config.json` binds every role in a run to one harness via `activeProfile`. Switching harnesses (for example between OpenCode, Antigravity, `dsh`, or Claude Code) requires manually editing `activeProfile`, and forgetting causes model/harness incompatibility errors. Furthermore, teams cannot mix harnesses across roles (e.g., `implement` on `opencode` and `test` on `antigravity`) to optimize subscriptions, token budgets, and model strengths.

**User-visible change:** The orchestrator is always the current host agent/model and is omitted from `.sdw/config.json`. Developers can opt in with `"enableMultiAgent": true` and configure `"agent"` alongside `"model"` and `"effort"` on any role in `profiles.<name>.<role>` or `llmConfig.<role>`. When `enableMultiAgent` is `false` (default), existing single-harness behavior stays unchanged.

**Scope:** Update config schemas (`.sdw/config.schema.json`, `skills/sdw-config/references/config.schema.json`, embedded `DEFAULT_SCHEMA`), `skills/sdw-config/scripts/llm_config.cjs`, `skills/sdw-config/scripts/sdw_config.cjs`, `.sdw/config.json`, affected docs (`README.md`, `FEATURES.md`, `GLOSSARY.md`, `docs/index.html` regenerated via `scripts/build-site.cjs`), and config/profile tests.

**Out of scope:** Spawning external CLI subprocesses (`sdw_runner.cjs`) and wiring `sdw-run`/`sdw-batch`/`sdw-yolo` dispatch execution (tracked in the follow-up `sdw-runner` issue).

**Human-owned decisions:** Settled during grilling: (1) remove `orch` cleanly with no legacy compatibility shim (breaking change per repo policy); (2) allow `agent` in both `profiles.<name>.<role>` and `llmConfig.<role>`, defaulting omitted `agent` to the current host harness; (3) validate each role's `model` against that role's `agent` when `enableMultiAgent: true`.

## Implementation Plan

### Ordered Steps

1. Remove `orch` from `LLM_ROLES` (leaving the 8 worker roles: `implement`, `test`, `judge`, `reviewer`, `fixer`, `ship`, `retro`, `refine`), `BUILTIN_PROFILES`, `.sdw/config.json`, `.sdw/config.schema.json`, `skills/sdw-config/references/config.schema.json`, and `DEFAULT_SCHEMA` in `skills/sdw-config/scripts/sdw_config.cjs`.
   - Done when: `orch` is absent from schemas, builtin profiles, repo `.sdw/config.json`, and `sdw-config init`/`sync` output, and unknown role keys fail schema validation.

2. Add top-level `"enableMultiAgent"` (boolean, default `false`) and optional per-role `"agent"` (canonical adapter enum from `harness_adapters.cjs`: `opencode`, `antigravity`, `dsh`, `claude`, `cursor`, `muse`) to all schema copies and `llm_config.cjs` role resolution (`llmConfig.<role>` overrides `profiles[activeProfile].<role>`; omitted `agent` resolves to the current host harness).
   - Done when: `llm_config.cjs` returns `{ agent, model, effort, source }` for every worker role and rejects unknown `agent` values in schema/config validation.

3. Update `validateProfileHarnessCompatibility` and `sdw-config check` so:
   - When `enableMultiAgent` is `false`, existing single-harness validation against the executing host harness is preserved.
   - When `enableMultiAgent` is `true`, each role's `model` is validated against that role's resolved `agent` rather than the host harness, and `sdw-config check` prints each role's resolved `agent`, `model`, and `effort`.
   - Done when: a mixed-harness config (`implement` on `opencode`, `test` on `antigravity`) passes `sdw-config check` with `enableMultiAgent: true` regardless of which host harness executes the check, and fails closed when a role's model is incompatible with that role's own `agent`.

4. Update tests (`tests/sdw_config*.test.cjs`, `tests/sdw_llm_profiles.test.cjs`, `tests/sdw_profile_harness_validation.test.cjs`, and any test referencing `orch`), update documentation (`README.md`, `FEATURES.md`, `GLOSSARY.md`), and regenerate `docs/index.html` with `node scripts/build-site.cjs`.
   - Done when: `sdw-config check`, `sdw-rules doctor`, site tests, and `npm test` pass with exit code `0`.

### Exact Files and Symbols

- `skills/sdw-config/scripts/llm_config.cjs` (`LLM_ROLES`, `BUILTIN_PROFILES`, `resolveRoleConfig`, `validateProfileHarnessCompatibility`)
- `skills/sdw-config/scripts/sdw_config.cjs` (`DEFAULT_SCHEMA`, `cmdCheck`, `cmdInit`, `cmdSync`)
- `.sdw/config.schema.json` and `skills/sdw-config/references/config.schema.json` (`enableMultiAgent`, role `agent`, remove `orch`)
- `.sdw/config.json`
- `tests/sdw_config.test.cjs`, `tests/sdw_llm_profiles.test.cjs`, `tests/sdw_profile_harness_validation.test.cjs`
- `README.md`, `FEATURES.md`, `GLOSSARY.md`, `docs/index.html` (via `node scripts/build-site.cjs`)

### Prior Work Sweep

- Checked `skills/sdw-config/scripts/llm_config.cjs`, `skills/sdw-config/scripts/sdw_config.cjs`, `.sdw/config.schema.json`, `skills/sdw-config/references/config.schema.json`, and `.sdw/config.json` (currently define 9 roles including `orch`, single-harness `activeProfile`, and no `enableMultiAgent` or per-role `agent` key).
- Checked `skills/sdw-run/scripts/harness_adapters.cjs` (`CANONICAL_ADAPTERS` provides the authoritative adapter enum). Prerequisite for spec 00411 (`sdw_runner.cjs`).

### Acceptance Criteria

- AC1: The system shall remove the `orch` role from `LLM_ROLES`, `BUILTIN_PROFILES`, `.sdw/config.json`, and all config schemas so only the 8 worker roles (`implement`, `test`, `judge`, `reviewer`, `fixer`, `ship`, `retro`, `refine`) are configured.
- AC2: The system shall declare top-level `"enableMultiAgent"` (boolean, default `false`) and optional per-role `"agent"` (canonical adapter enum) in all config schemas and materialize `"enableMultiAgent": false` in `sdw-config init` and `sdw-config sync`.
- AC3: When `enableMultiAgent` is `true` and roles specify different compatible `agent` values (e.g., `implement` on `opencode` and `test` on `antigravity`), the system shall pass `sdw-config check` by validating each role's `model` against that role's resolved `agent` rather than the host harness.
- AC4: When `enableMultiAgent` is `true` and a role omits `agent`, the system shall default that role's `agent` to the current host harness; if a role specifies an incompatible model for its own `agent` or an unknown `agent` name, then the system shall fail `sdw-config check` with exit code `1` naming the offending role and field.
- AC5: While `enableMultiAgent` is `false`, the system shall preserve existing single-harness validation and dispatch resolution without requiring `agent` on any role.

## Invariants & Edge Cases

- **Producers & consumers:** `.sdw/config.schema.json`, `skills/sdw-config/references/config.schema.json`, and `DEFAULT_SCHEMA` in `sdw_config.cjs` must remain identical on `enableMultiAgent`, role `agent`, and the 8-role enum.
- **Precedence:** Per-role resolution keeps `llmConfig.<role>` > `profiles[activeProfile].<role>` > default; an explicit `llmConfig.<role>.agent` overrides a profile's `agent` for that role.
- **Zero compatibility shims:** Per repository policy, `orch` is removed rather than silently ignored or shimmed.
- **Legacy data:** Consumer configs still containing `orch` fail schema validation clearly so maintainers remove the retired key; configs without `enableMultiAgent` default to `false` via `sdw-config sync` / loader defaults.
- **Multi-attempt/failure-after-success sequences:** Repeated `sdw-config sync` calls are idempotent and preserve user-set `enableMultiAgent: true` and per-role `agent` entries.

### Negative scenarios

- Config specifying `"agent": "unknown-cli"` on `implement` fails `sdw-config check` naming `implement.agent`.
- Config with `"enableMultiAgent": true` and `implement: { agent: "opencode", model: "gemini-helium-medium" }` fails `sdw-config check` naming the model/agent incompatibility for `implement`.
- Config retaining `"orch": "current"` fails schema validation after removal.

### Validation commands

- `node skills/sdw-config/scripts/sdw_config.cjs check --root . --json`
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`
- `node --test tests/sdw_config.test.cjs tests/sdw_llm_profiles.test.cjs tests/sdw_profile_harness_validation.test.cjs`
- `node --test tests/sdw_site.test.cjs tests/sdw_site_interactions.test.cjs`
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>`

## Memory Reconciliation

- Consulted: n/a because this issue is filed directly from the maintainer's grilling session and read-only inspection of `.sdw/config.json` and `skills/sdw-run/scripts/harness_adapters.cjs`.
- Fixed by this spec: n/a (newly authored issue awaiting implementation).
- Not fixed: n/a.
