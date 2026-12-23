# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00088-llm-model-canonical-validation
- **Run ID:** run-1796853002285-00088-llm-model-canonical-vali
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-09T21:50:03.079Z

## Decision Gaps & Resolutions

| Dimension | Question | Resolution | Source |
|---|---|---|---|
| concurrency_and_ordering | How should task execution ordering be scheduled? | (Recommended) Execute sequentially by default, parallelizing only independent DAG tasks | Recommended default |
| state_persistence | Where should session state be persisted across runs? | (Recommended) Persist to .sdw/state/{runId}.state.json | Recommended default |

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 2
- **Gaps Resolved:** 2

## Technical Blueprint

- **Architectural Approach:** Fail at configuration time, not at dispatch time. Keep the check deterministic for tests and CI by accepting an explicit catalog, shelling out only when that input is absent, and downgrading an unavailable catalog to a warning instead of a hard failure. Never invent model aliases: report the offending value and the catalog source so the operator can pick a real ID.
- **Test Plan:** `llmConfig.test = "deepseek 41"` fails with the role and value named.
- **Target Files:**
  - `.sdw/config.json`
  - `.sdw/config.schema.json`
  - `skills/sdw-config/SKILL.md`
  - `skills/sdw-rules/SKILL.md`
  - `skills/sdw-config/references/config_spec.md`
  - `skills/sdw-config/scripts/config_defaults.cjs`
  - `skills/sdw-rules/references/product_guarantees.md`
  - `skills/sdw-config/scripts/sdw_config.cjs`
  - `skills/sdw-config/scripts/llm_config.cjs`
  - `tests/sdw_config_models.test.cjs`
  - `tests/sdw_config_defaults.test.cjs`
  - `scripts/sdw_config.cjs`
  - `scripts/llm_config.cjs`
  - `tests/fixtures/models.txt`

## Refined Spec Snapshot

```markdown
---
id: null
slug: 00088-llm-model-canonical-validation
title: "LLM Model Canonical-Name Validation"
source: local
type: feature
status: draft
specDate: 2026-12-09
---
# Specification — LLM Model Canonical-Name Validation

## Description

`llmConfig` accepts any non-empty string as a role model. A request such as "use deepseek 41 at default effort for test and judge" is written into `.sdw/config.json` without checking that `deepseek 41` is a real model ID, so the mistake surfaces later as a silent runtime fallback to `current` or as a dispatch that cannot resolve a model.

The canonical IDs come from the active harness catalog, `opencode models` on this host, which prints one `provider/model` ID per line. `current` is a deliberate default that keeps the host agent's selected model; it must stay valid for every role and must not be looked up in the catalog.

This specification adds a canonical-name check to `sdw-config check`, keeps catalog resolution deterministic and injectable, and states the rule in `sdw-rules` so a model change request validates before it is applied.

It also makes `.sdw/config.schema.json` the single source of configuration defaults: `sdw-config init` and a new `sdw-config sync` populate every key that declares a `default`, while `check` reports absent defaulted keys as warnings and never writes.

### Design Intent

Fail at configuration time, not at dispatch time. Keep the check deterministic for tests and CI by accepting an explicit catalog, shelling out only when that input is absent, and downgrading an unavailable catalog to a warning instead of a hard failure. Never invent model aliases: report the offending value and the catalog source so the operator can pick a real ID.

Keep defaults in one place. A hand-maintained `DEFAULT_CONFIG` table drifts from the schema, so `init` and `sync` derive defaults by walking the schema and only `init --force` or `sync` write them; `check` stays read-only.

## Acceptance Criteria

- AC1: When `sdw-config check` validates an `llmConfig` role whose model is neither `current` nor present in the resolved model catalog, the system shall exit non-zero and name the role, the offending model, and the catalog source.
- AC2: The system shall accept `current` as a valid model for every `llmConfig` role without a catalog lookup.
- AC3: When `sdw-config check` validates a legacy model key, the system shall apply the same canonical-name check that it applies to `llmConfig` roles.
- AC4: Where `--models <path>` is passed to `sdw-config check`, the system shall read the catalog from that file instead of invoking the host command.
- AC5: Where `.sdw/config.json` declares `availableModels`, the system shall use that array as the model catalog when `--models` is absent.
- AC6: When no catalog is available, the system shall report a skipped catalog check as a warning and shall not change the command's exit code because of that skip.
- AC7: The system shall document the catalog sources, the `--models` option, and the `current` default in `skills/sdw-config/SKILL.md`.
- AC8: The system shall state in `skills/sdw-rules/SKILL.md` that an llmConfig or model change request validates canonical model names through `sdw-config` before applying, and that `current` is the valid default.
- AC9: When `sdw-config init` writes `.sdw/config.json`, the system shall populate every property that declares a `default` in `.sdw/config.schema.json`, recursively.
- AC10: When `sdw-config sync` executes, the system shall add every absent defaulted property and shall preserve every existing value.
- AC11: When `sdw-config check` finds an absent property that declares a schema default, the system shall report it as a warning and shall not write the file.
- AC12: The system shall derive configuration defaults from `.sdw/config.schema.json` at runtime instead of a hand-maintained default table in code.

## Notes

### Catalog sources

Resolution order for `sdw-config check`:

1. `--models <path>`: a text file with one model ID per line; blank lines and `#` comments ignored.
2. `config.availableModels`: an array of model ID strings in `.sdw/config.json`.
3. `opencode models`: run once, read stdout, keep lines matching `^[^/[:space:]]+/[^[:space:]]+$`.
4. No catalog: emit `[sdw-config] catalog check skipped: no model catalog (pass --models or set availableModels)` and keep the existing exit code.

Catalog entries are matched exactly, after trimming. No alias expansion, fuzzy match, or case folding: `deepseek 41` and `deepseek-v41-flash` both fail against `opencode-go/deepseek-v4.1-flash`.

### Model keys covered

- `llmConfig.<role>` as a string or as `{ model, effort }`.
- `scoring.judgeModel`
- `codeReview.model`
- `harness.subagent.defaultModel`

`null`, absent, empty-string-invalid, and `current` values keep their current rules; only non-`current` non-empty values are looked up.

### Validation output

- Success adds a check line such as `[PASS] llm_models_canonical (9 role(s), catalog opencode models)`.
- Failure adds one error per offending key: `llmConfig.test: model "deepseek 41" is not in the catalog (source: opencode models).`
- JSON output carries `checks[].id = "llm_models_canonical"` with `status`, `source`, `roles`, and `errors`.

### `availableModels` schema support

`availableModels` is already read by `sdw-run` dispatch and review scoring, but it is absent from `.sdw/config.schema.json`. Add it as an optional array of non-empty strings so a declared catalog is a documented key. Update `skills/sdw-config/references/config_spec.md` and `.sdw/config.json` with a commented default.

### Schema-default filling

- New helper `skills/sdw-config/scripts/config_defaults.cjs` exports `collectDefaults(schema)` and `fillDefaults(config, schema)`.
- `collectDefaults` walks `properties` recursively and returns only properties that declare `default`; it ignores `$schema`, `$id`, `title`, and `description`.
- `fillDefaults` returns a new object where every absent defaulted property is set to its schema default; present values win at every depth, including `null`, empty strings, and empty arrays.
- `sdw-config init` writes `fillDefaults(DEFAULT_CONFIG, DEFAULT_SCHEMA)` and keeps the existing user file unless `--force`.
- New subcommand `sdw-config sync` reads `.sdw/config.json` and `.sdw/config.schema.json` from the target root, applies `fillDefaults`, writes only when something was added, and reports `added` keys. Missing config or schema exits non-zero with remediation.
- `sdw-config check` compares the config against the schema defaults and appends `config_defaults: <n> absent key(s) with defaults` as a warning; it never writes and never changes the exit code.
- The hand-maintained `DEFAULT_CONFIG` table stops carrying values the schema already declares; `DEFAULT_SCHEMA` remains the scaffold source so `init` can write `.sdw/config.schema.json` in a fresh project.

### sdw-rules placement

`skills/sdw-rules/SKILL.md` is capped at 80 lines and currently has 76. Add one two-line Core Directive:

> **Validate Model Configuration.** When a request changes `llmConfig` or any model key, resolve canonical model IDs through `sdw-config check` before applying; `current` is always a valid default that inherits the host agent's model.

Put the longer rationale and the catalog sources in `skills/sdw-rules/references/product_guarantees.md` under a new "LLM model configuration" subsection, so the SKILL.md budget stays under the cap.

### Changed files

- `skills/sdw-config/scripts/sdw_config.cjs`
- `skills/sdw-config/scripts/llm_config.cjs`
- `skills/sdw-config/scripts/config_defaults.cjs`
- `skills/sdw-config/SKILL.md`
- `skills/sdw-config/references/config_spec.md`
- `skills/sdw-rules/SKILL.md`
- `skills/sdw-rules/references/product_guarantees.md`
- `.sdw/config.schema.json`
- `.sdw/config.json`
- `tests/sdw_config_models.test.cjs`
- `tests/sdw_config_defaults.test.cjs`

## Out of Scope

| Feature | Reason |
|---------|--------|
| Rewriting model IDs or migrating existing configs | The check reports; the operator decides the replacement |
| Fuzzy or alias resolution | Exact canonical IDs only; guessing hides typos |
| Validating models at dispatch time | `sdw-run` already falls back to `current` at runtime; this spec fails earlier |
| Requiring a live provider or network call | The catalog is a text list; offline runs skip with a warning |

## Assumptions & Open Questions
| state_persistence | Persist to .sdw/state/{runId}.state.json | Grilling decision confirmed | y |

| concurrency_and_ordering | Execute sequentially by default, parallelizing only independent DAG tasks | Grilling decision confirmed | y |


| Assumption | Chosen default | Rationale | Confirmed |
|------------|----------------|-----------|-----------|
| Catalog format | One `provider/model` per line | Matches `opencode models` stdout and keeps parsing trivial | Yes |
| Missing catalog | Warn and keep the exit code | CI hosts may lack `opencode`; a hard failure would block unrelated checks | Yes |
| `availableModels` | Reuse the existing runtime array | One source of truth; `sdw-run` already reads it | Yes |
| Legacy keys | Same check as `llmConfig` | A typo in `scoring.judgeModel` is the same defect | Yes |
| Alias handling | None | Deterministic and teaches the canonical ID | Yes |
| Defaults source | `.sdw/config.schema.json` walked at runtime | One source of truth; the hand-kept table drifted from the schema | Yes |
| `sync` write policy | Add absent keys only, never overwrite | Idempotent and cannot clobber deliberate operator values | Yes |
| `check` missing defaults | Warning, never a write | Keeps `check` read-only as its own eval asserts | Yes |

## Definition of Ready (DoR)

| Readiness Item | Requirement | Verification Method |
|----------------|-------------|---------------------|
| Config validator | `validateConfig` exists in `scripts/sdw_config.cjs` | Read the file |
| Model resolver | `resolveLlmConfig` exists in `scripts/llm_config.cjs` | Read the file |
| Schema defaults | `.sdw/config.schema.json` declares `default` values for known keys | Read the schema |
| Host catalog | `opencode models` prints `provider/model` lines | Run `opencode models \| head` |
| Test runner | Node 22 suite runs with the built-in test runner | Run `npm test` |
| Authoring standard | The specification passes authoring validation | Run the sdw-spec validator in authoring mode |

## Validation & Observation Notes

### Telemetry & Observable Signals

- `node skills/sdw-config/scripts/sdw_config.cjs check` prints the catalog source and the validated role count.
- `check --json` carries the `llm_models_canonical` check with `source`, `roles`, and `errors`.
- `check --models tests/fixtures/models.txt` validates against the fixture without touching the host.
- `node skills/sdw-config/scripts/sdw_config.cjs sync` prints the added keys and leaves present values untouched.
- `node skills/sdw-config/scripts/sdw_config.cjs init` writes a config whose keys cover every schema property that declares a default.
- `npm test` covers an accepted `current`, an accepted catalog ID, a rejected typo, the `--models` path, the `availableModels` path, the no-catalog warning, `collectDefaults`/`fillDefaults`, `sync` idempotence, and the `check` warning without a write.

### Negative & Failing Test Scenarios

- `llmConfig.test = "deepseek 41"` fails with the role and value named.
- `scoring.judgeModel = "gemini-4-argon"` without the provider prefix fails when the catalog holds `opencode-go/gemini-4-argon`.
- A `--models` file with comments and blank lines parses only the real IDs.
- An empty catalog from `opencode models` triggers the skip warning, not a failure.
- `llmConfig.judge = "current"` passes with no catalog present.
- `sync` on a config with `scoreMin: 4` keeps `4` and does not reset it to the default `8`.
- `check` on a config missing a defaulted key warns and leaves the file byte-identical.
- `fillDefaults` keeps `null`, `""`, and `[]` values instead of replacing them with schema defaults.
```
