# Step 5 Artifact: Preliminary Implementation Report

- **Specification Slug:** 00201-opencode-cheaper-and-opencode-max-llm-profiles
- **Run ID:** run-1797987916841-00201-opencode-cheaper-and-ope
- **Step:** 5 (Conformance Scoring)
- **Status:** completed
- **Generated At:** 2026-12-23T01:31:16.320Z

## Implementation Summary

- **Prepared Tasks:** 7
  - [task-1-test] 00201-opencode-cheaper-and-opencode-max-llm-profiles — Test Authoring (Core Logic & Foundation)
  - [task-1-impl] 00201-opencode-cheaper-and-opencode-max-llm-profiles — Core Logic & Foundation
  - [task-2-test] 00201-opencode-cheaper-and-opencode-max-llm-profiles — Test Authoring (Workflows & Integration)
  - [task-2-impl] 00201-opencode-cheaper-and-opencode-max-llm-profiles — Workflows & Integration
  - [task-3-test] 00201-opencode-cheaper-and-opencode-max-llm-profiles — Test Authoring (Task 3)
  - [task-3-impl] 00201-opencode-cheaper-and-opencode-max-llm-profiles — Task 3
  - [task-4-impl] 00201-opencode-cheaper-and-opencode-max-llm-profiles — Exact Files Overflow
- **Touched Files:**
  - `.sdw/config.json`
  - `.sdw/config.schema.json`
  - `FEATURES.md`
  - `GLOSSARY.md`
  - `README.md`
  - `docs/index.html`
  - `skills/sdw-config/SKILL.md`
  - `skills/sdw-config/references/config.schema.json`
  - `skills/sdw-config/references/config_spec.md`
  - `skills/sdw-config/references/llm_config_migration.md`
  - `skills/sdw-config/scripts/llm_config.cjs`
  - `skills/sdw-config/scripts/sdw_config.cjs`
  - `tests/sdw_llm_profiles.test.cjs`

## Conformance Score

- **Score:** 10/10
- **Required Score:** 9/10
- **Result:** PASSED
- **Total Acceptance Criteria:** 10
- **Verified Acceptance Criteria:** 10
- **Failing Acceptance Criteria:** 0

## Verified Acceptance Criteria

| ID | Description | Linked Tasks / Evidence |
|---|---|---|
| AC1 | The system shall resolve any user-defined `profiles.<name>` object (9 valid roles), including a novel key such as `opencode-power`, through `activeProfile` selection with no code change, falling back to `current` for roles the custom profile omits. | Accepted task evidence |
| AC2 | The system shall expose a builtin `opencode-cheaper` profile whose nine roles are cell-for-cell the former `opencode` builtin: `orch` `current`; `implement`, `test`, `reviewer`, `fixer`, `ship`, `retro` → `opencode-go/beam-contributor`/`high`; `judge` → `opencode-go/subq-savant-1.4-free`/`high`; `refine` → `opencode-go/subq-savant-1.4-free`/`default`. | Accepted task evidence |
| AC3 | The system shall expose a builtin `opencode-max` profile cell-for-cell as: `orch` `current`; `implement` → `opencode-go/muse-ember-1.1`/`max`; `test` → `opencode-go/deepseek-v4.1-flash`/`max`; `judge` → `opencode-go/kimi-k3.1-pro-fast`/`high`; `reviewer` → `opencode-go/muse-ember-1.1`/`high`; `fixer` → `opencode-go/kimi-k3.1-pro-fast`/`high`; `ship` → `opencode-go/hy4-flash`/`high`; `retro` → `opencode-go/beam-contributor`/`high`; `refine` → `opencode-go/muse-ember-1.1`/`high`. | Accepted task evidence |
| AC4 | When `sdw-config init` scaffolds a workspace, the system shall seed both `opencode-cheaper` and `opencode-max` under `profiles`; when `sync` runs on a config lacking a builtin, the system shall add it from the schema default without overwriting a present, customized value. | Accepted task evidence |
| AC5 | If `activeProfile` names `opencode` and no custom `profiles.opencode` key exists, then the system shall fail `sdw-config check` validation naming the unknown profile and shall leave no `opencode` builtin in `BUILTIN_PROFILES` or any schema copy. | Accepted task evidence |
| AC6 | While `opencode-cheaper` or `opencode-max` is the active profile, the system shall pass canonical validation in `sdw-config check` for every non-`current` model in it against the live `opencode models` catalog and `availableModels`. | Accepted task evidence |
| AC7 | The system shall reject any profile effort outside the closed enum, and for models declared in `harness.effortVariants` (`deepseek-v4.1-flash`, `hy4-flash`, `muse-ember-1.1`) the builtin efforts shall be members of the declared variants. | Accepted task evidence |
| AC8 | The system shall carry `opencode-cheaper` and `opencode-max` in this repository's `.sdw/config.json`, keep the `opencode-go/*` subset of `availableModels` equal to the live catalog (no `hy4`), keep this repository's custom `profiles.opencode` object with its rebalanced values unchanged, and leave `activeProfile` at `opencode`. | Accepted task evidence |
| AC9 | The system shall state the cheap/max/custom profile recipes consistently in `sdw-config` skill docs, `FEATURES.md`, `GLOSSARY.md`, and the regenerated site, with the site tests passing. | Accepted task evidence |
| AC10 | While a profile is inactive, the system shall preserve 00200 behavior: schema shape validated for every profile, catalog membership checked only for the active profile plus explicit `llmConfig` overrides, and a mid-session `activeProfile` edit applying from the next dispatch; `npm test` shall pass. | Accepted task evidence |

## Failing Acceptance Criteria

Clean conformance: 0 failing criteria.

## Feedback

Conformance score is 10/10 (meets or exceeds required threshold 9/10). 10/10 acceptance criteria judged verified against the diff.
