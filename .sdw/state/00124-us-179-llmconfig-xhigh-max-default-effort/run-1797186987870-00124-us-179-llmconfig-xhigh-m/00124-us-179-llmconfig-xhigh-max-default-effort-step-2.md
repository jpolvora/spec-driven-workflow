# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00124-us-179-llmconfig-xhigh-max-default-effort
- **Run ID:** run-1797186987870-00124-us-179-llmconfig-xhigh-m
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-13T18:36:28.649Z

## Harness Reload

- **Previous Slug:** 00125-us-182-ship-pr-resolution-llm-model-attribution
- **Changed Files:**
  - `skills/sdw-ship-pr/SKILL.md`
  - `skills/sdw-ship-pr/references/ship_protocol.md`
  - `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs`
- **At Head:** abd8705b65b3547c402813d6ffb67c1c90f97a05

## Decision Gaps & Resolutions

| Dimension | Question | Resolution | Source |
|---|---|---|---|
| state_persistence | Where should session state be persisted across runs? | (Recommended) Persist to .sdw/state/{runId}.state.json | Recommended default |

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 3
- **Gaps Resolved:** 1

## Technical Blueprint

- **Architectural Approach:** Let users select the full effort vocabulary their models actually expose, per role, without framework enums silently narrowing model capabilities.
- **Test Plan:** Input rejection test case: an unknown effort value (e.g. `ultra`) must fail `sdw-config check` with a descriptive error.
- **Target Files:**
  - `skills/sdw-config/scripts/sdw_config.cjs`
  - `skills/sdw-config/references/config.schema.json`
  - `.sdw/config.schema.json`
  - `skills/sdw-config/references/config_spec.md`
  - `skills/sdw-run/scripts/sdw_run.cjs`
  - `skills/sdw-run/scripts/score_evaluator.cjs`
  - `skills/sdw-run/scripts/review_evaluator.cjs`
  - `skills/sdw-run/scripts/harness_adapters.cjs`
  - `.sdw/config.json`

## Refined Spec Snapshot

```markdown
---
id: "179"
slug: 00124-us-179-llmconfig-xhigh-max-default-effort
title: "Add xhigh, max, and default effort options to llmConfig"
source: github
sourceIssue: 179
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/179
type: feature
status: ready-to-implement
specDate: 2026-12-13
---
# Specification — Add xhigh, max, and default effort options to llmConfig

## Description

Imported from GitHub issue #179: some models/harnesses expose effort levels beyond `low|medium|high` (`xhigh`, `max`, and a `default` variant), but every `llmConfig` role restricts `effort` to `low|medium|high`, so those levels cannot be selected when dispatching subagents per role. Observed concretely this session: configuring `fixer` effort `medium` for `opencode-go/deepseek-v4.1-flash` failed at spawn because that model's available variants are `low|high|max` — the framework enum does not even cover real model variants.

Target files: `skills/sdw-config/scripts/sdw_config.cjs` (validation schema), `skills/sdw-config/references/config.schema.json` and `.sdw/config.schema.json` (must stay byte-identical per spec 00116 AC8), `skills/sdw-config/references/config_spec.md`, plus dispatch-envelope consumers that read role effort (`skills/sdw-run/scripts/sdw_run.cjs`, `skills/sdw-run/scripts/score_evaluator.cjs`, `skills/sdw-run/scripts/review_evaluator.cjs`, `skills/sdw-run/scripts/harness_adapters.cjs`) and their tests under `tests/`.

**Expected:** `effort` accepts `low|medium|high|xhigh|max|default` for all nine `llmConfig` roles and for `harness.subagent.defaultEffort`; dispatch envelopes carry the configured effort verbatim (no clamping/translation to a lower level), so a role configured `xhigh`/`max` actually dispatches at that level where the harness supports it. `default` means the harness/model default is used (spec author pins pass-through vs omission per adapter capability, value must survive into the envelope unchanged). Invalid values still fail `sdw-config check`. Legacy free-form effort keys (`scoring.judgeEffort`, `codeReview.effort`, already plain strings) are unchanged.

### Design Intent

Let users select the full effort vocabulary their models actually expose, per role, without framework enums silently narrowing model capabilities.

### Prior Work Sweep

Current enum sites verified by grep: both config schemas (9 role enums + `harness.subagent.defaultEffort`) and `sdw_config.cjs` validation schema (~lines 956-1028). Spec 00085 introduced `llmConfig`; spec 00088 added canonical model-id validation (`availableModels` catalog), which already accepts any model id in the catalog regardless of effort. Issue #179 is the tracker record.

## Acceptance Criteria

- AC1: The system shall accept `effort` values `low`, `medium`, `high`, `xhigh`, `max`, and `default` for every `llmConfig` role and for `harness.subagent.defaultEffort` in `sdw-config check`, and shall reject any other value.
- AC2: The system shall carry the configured effort verbatim into dispatch envelopes for judge, reviewer, fixer, implement, and test roles, with no clamping to `high` or silent translation, so `xhigh`/`max`/`default` reach the harness adapter unchanged.
- AC3: The system shall keep `skills/sdw-config/references/config.schema.json` byte-identical to `.sdw/config.schema.json`, and both shall enumerate the full effort set in sync with `sdw_config.cjs` validation and `config_spec.md`.
- AC4: The system shall leave legacy free-form effort keys (`scoring.judgeEffort`, `codeReview.effort`) behaving exactly as today.

## Invariants & Edge Cases

- Producers: `.sdw/config.json` `llmConfig` roles and `harness.subagent.defaultEffort` (consumer-authored); defaults seeded by `sdw_config.cjs` scaffolding.
- Consumers: `resolveLlmConfig` role resolution, dispatch envelope builders in `sdw_run.cjs`/`score_evaluator.cjs`/`review_evaluator.cjs`, harness adapters (`harness_adapters.cjs`) mapping effort to harness variant flags.
- Ordering keys: n/a because schema validation is order-independent.
- Legacy data: existing configs with `low|medium|high` remain valid unchanged; no migration.
- Multi-attempt and failure-after-success sequences: an invalid effort value fails `sdw-config check` fail-closed without writing config; a harness lacking a level surfaces its own spawn error (not silently downgraded by SDW).

## Notes

- Imported from github as item #179.
- All helper scripts and tooling anchors must use Node.js CommonJS (.cjs) using standard library modules only.
- Adhere strictly to the 3-Tier skill authoring standard and EARS acceptance criteria conventions.

## Out of Scope

| Feature | Reason |
|---------|--------|
| Per-model effort capability catalog (validating level against a model's supported variants) | Catalog validation covers model ids (spec 00088); effort support is harness-reported at spawn, tracked separately if needed |
| Renaming existing effort levels | Backward compatibility of current configs must hold |

## Assumptions & Open Questions
| state_persistence | Persist to .sdw/state/{runId}.state.json | Grilling decision confirmed | y |


| Assumption | Chosen default | Rationale | Confirmed |
|------------|----------------|-----------|-----------|
| `default` semantics | Envelope carries the literal configured value; adapters that cannot express a level pass it through best-effort | Keeps one verbatim contract across harnesses | y |
| Workspace directory standards | Follow canonical .sdw workspace guidelines | Consistent developer ergonomics across projects | y |

## Definition of Ready (DoR)

| Readiness Item | Requirement | Verification Method |
|----------------|-------------|---------------------|
| Specification schema | YAML frontmatter and EARS acceptance criteria valid | Run validate_spec.cjs in authoring mode |
| Directory layout | Target workspace directories exist and are writable | File system check |

## Validation & Observation Notes

### Telemetry & Observable Signals

- `sdw-config check` exit code and effective LLM configuration report per role.
- Dispatch envelope JSON fields in run state showing resolved effort per role.

### Negative & Failing Test Scenarios

- Input rejection test case: an unknown effort value (e.g. `ultra`) must fail `sdw-config check` with a descriptive error.
- Pass-through test: envelope effort equals configured `xhigh`/`max`/`default` exactly.
```
