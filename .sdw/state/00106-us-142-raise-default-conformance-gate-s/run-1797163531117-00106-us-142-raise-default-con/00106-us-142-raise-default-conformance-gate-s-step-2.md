# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00106-us-142-raise-default-conformance-gate-s
- **Run ID:** run-1797163531117-00106-us-142-raise-default-con
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-13T12:05:31.914Z

## Harness Reload

- **Previous Slug:** 00114-us-154-website-dedicated-page-rendering
- **Changed Files:**
  - `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs`
- **At Head:** d3d0c29fa84ba8bde12a096fef3a38759c3c5c44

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

- **Architectural Approach:** Establish deterministic architectural standards, test criteria, and automated verification boundaries for Raise default conformance gate scoreMin from 8 to 9 (config schema/defaults, code fallbacks, README, website, docs).
- **Test Plan:** Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
- **Target Files:**
  - `.sdw/config.json`
  - `.sdw/config.schema.json`
  - `skills/sdw-config/scripts/sdw_config.cjs`
  - `skills/sdw-config/references/config.schema.json`
  - `skills/sdw-config/references/config_spec.md`
  - `skills/sdw-run/scripts/sdw_run.cjs`
  - `skills/sdw-run/scripts/sandbox.cjs`
  - `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs`
  - `skills/sdw-doctor/scripts/sdw_doctor.cjs`
  - `skills/sdw-run/SKILL.md`
  - `skills/sdw-run/references/orchestrator_protocol.md`
  - `skills/sdw-ship-pr/SKILL.md`
  - `skills/sdw-ship-pr/references/ship_protocol.md`
  - `docs/index.html`
  - `scripts/build-site.cjs`
  - `docs/llms.txt`
  - `tests/sdw_config.test.cjs`
  - `tests/sdw_config_models.test.cjs`
  - `tests/sdw_spec.test.cjs`
  - `tests/sdw_sandbox.test.cjs`
  - `tests/sdw_doctor.test.cjs`
  - `tests/sdw_site.test.cjs`

## Refined Spec Snapshot

```markdown
---
id: "142"
slug: 00106-us-142-raise-default-conformance-gate-s
title: "Raise default conformance gate scoreMin from 8 to 9 (config schema/defaults, code fallbacks, README, website, docs)"
source: github
sourceIssue: 142
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/142
type: feature
status: ready-to-implement
specDate: 2026-12-13
---
# Specification — Raise default conformance gate scoreMin from 8 to 9 (config schema/defaults, code fallbacks, README, website, docs)

## Description

## Summary

Raise the default conformance gate from `scoreMin: 8` to `scoreMin: 9` everywhere a default is declared, seeded, fallen back to, or documented: config schema/template defaults, code fallbacks, this repository's `.sdw/config.json`, website, README, and docs. Custom configured values must continue to be respected unchanged (validation range stays integer 0–10).

## Motivation

The gate is the Step 5 pass/fail threshold (`score >= scoreMin` advances; below triggers the re-implementation loop) and is also enforced by sdw-ship-pr's run-state gate. A default of 9/10 sets a stricter out-of-the-box quality bar for new consumers while remaining fully configurable per project. Today the default is repeated in many surfaces, so it must change coherently in one spec to avoid drift between code defaults, schema, docs, and marketing copy.

## Current state (verified 2026-12-13)

Defaults of `8` (must become `9`):

- `.sdw/config.json` — `"scoreMin": 8` (this repo's own consumer config)
- `.sdw/config.schema.json` — `scoreMin` schema default
- `skills/sdw-config/scripts/sdw_config.cjs` — seeded default config (`scoreMin: 8`), schema fragment default, help/schema text
- `skills/sdw-config/references/config.schema.json` — `scoreMin` default
- `skills/sdw-config/references/config_spec.md` — default table (`8`), example config (`"scoreMin": 8`)
- `skills/sdw-run/scripts/sdw_run.cjs` — fallback defaults (`: 8` in settings/effective-min/score-submit paths)
- `skills/sdw-run/scripts/sandbox.cjs` — threshold fallback `firstFiniteNumber(..., 8)`
- `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs` — run-state gate fallback (`: 8`)
- `skills/sdw-doctor/scripts/sdw_doctor.cjs` — default config fixture (`scoreMin: 8`)
- `skills/sdw-run/SKILL.md` — "Below `scoreMin` (default 8/10)"
- `skills/sdw-run/references/orchestrator_protocol.md` — "below threshold (default 8/10)"
- `skills/sdw-ship-pr/SKILL.md` — "`score >= scoreMin` (default 8)"
- `skills/sdw-ship-pr/references/ship_protocol.md` — "(default `8`)" and example payload `"scoreMin": 8`
- `README.md` — quality-gate table and Step 5 description "(default 8/10)" / "(default `< 8/10`)"
- `GLOSSARY.md` — re-implementation loop entry "(default 8/10)"
- `FEATURES.md` — scoring/governance sections naming the `scoreMin` default behavior
- `WS-SKILLS.MD` — comparison table row "`scoreMin` default 8"
- `docs/index.html` — meta/OG/Twitter/JSON-LD descriptions, hero proof tag "Conformance gate ≥ 8/10 by default", metrics/FAQ copy; regenerate the skills-data island afterwards via `node scripts/build-site.cjs` so embedded SKILL.md text matches
- `docs/llms.txt` — "default gate 8/10, configurable"

Tests asserting the old default (must follow the new default, not be loosened):

- `tests/sdw_config.test.cjs` — default-config load asserts `scoreMin === 8`; other fixtures use 8/9/7 as explicit custom values and stay valid unchanged
- `tests/sdw_config_models.test.cjs`, `tests/sdw_spec.test.cjs`, `tests/sdw_sandbox.test.cjs`, `tests/sdw_doctor.test.cjs` — fixtures embedding `"scoreMin": 8` as the assumed default; update where they assert default behavior, leave where 8 is merely an arbitrary explicit value
- `tests/sdw_site.test.cjs` — hero/metrics assertions require `8/10`; update to `9/10` (keep the `configurable` alternative where present)

Explicitly NOT to rewrite: historical delivered spec files under `.sdw/specs/` (00001, 00027, 00050, 00088, 00092, etc.) — they are delivery records of their time, not current defaults. `FEATURES.md`/`README.md` prose that describes the mechanism generically ("below `scoreMin`") needs no change where no default number is stated.

## Behavior requirements

- Criterion 1: New/generated configs (sdw-config init/seed/sync defaults, schema defaults, doctor defaults) shall default `scoreMin` to `9`.
- Criterion 2: Code fallbacks used when `scoreMin` is absent (sdw-run settings/scoring, sandbox threshold, sdw-ship-pr run-state gate) shall resolve to `9`.
- Criterion 3: An explicitly configured `scoreMin` (including `8`, `4`, or `7`) shall be preserved and enforced as-is; validation remains integer 0–10; `sync` shall not overwrite an explicit non-default value. Existing consumer configs that explicitly set `8` are *not* force-migrated; they stay `8` until edited (document this in the spec Notes).
- Criterion 4: This repository's `.sdw/config.json` shall set `"scoreMin": 9`.
- Criterion 5: All default mentions in README, GLOSSARY, FEATURES, WS-SKILLS, skill docs/protocols, docs/llms.txt, and docs/index.html (including regenerated skills-data island) shall state `9`/`9/10` consistently, with no remaining "default 8" claims outside historical spec records.
- Criterion 6: Updated tests shall assert the new default; full suite (`npm test` on Node 22) passes.

## Out of scope

- Changing the validation range, the judge scoring formula, criticity levels, or any per-spec override mechanism.
- Force-migrating downstream consumer configs that explicitly set `scoreMin: 8`.
- Editing historical spec records in `.sdw/specs/`.

## Notes

- Suggested implementation shape: one spec, surgical default-value edits per the inventory above, then `node scripts/build-site.cjs` and the site-island test as the completeness check (grep for `default 8` / `8/10` outside `.sdw/specs/` should return no current-default claims).
- Related: #141 (spec/brief quality improvements) is independent; this change is a pure default-value change and does not alter gate mechanics.


### Design Intent

Establish deterministic architectural standards, test criteria, and automated verification boundaries for Raise default conformance gate scoreMin from 8 to 9 (config schema/defaults, code fallbacks, README, website, docs).

### Prior Work Sweep

Reviewed existing workspace implementations and tracker references prior to specification formulation.

## Acceptance Criteria

- AC1: The system shall default `scoreMin` to `9` in new and generated configurations, including sdw-config init/seed/sync defaults, schema defaults, and doctor defaults.
- AC2: The system shall resolve absent `scoreMin` fallbacks to `9` in sdw-run settings and scoring, the sandbox threshold, and the sdw-ship-pr run-state gate.
- AC3: The system shall preserve and enforce an explicitly configured `scoreMin` value (including `8`, `4`, or `7`) as-is, keep validation as integer 0-10, and never overwrite an explicit non-default value on sync; existing consumer configs that set `8` explicitly are not force-migrated.
- AC4: The system shall set `"scoreMin": 9` in this repository's `.sdw/config.json`.
- AC5: The system shall state the `9`/`9/10` default consistently in README, GLOSSARY, FEATURES, WS-SKILLS, skill docs and protocols, docs/llms.txt, and docs/index.html including the regenerated skills-data island, leaving no current-default 8 claims outside historical spec records.
- AC6: The system shall pass the full test suite (`npm test` on Node 22), with updated tests asserting the new `scoreMin` default.

## Notes

- Imported from github as item #142.
- All helper scripts and tooling anchors must use Node.js CommonJS (.cjs) using standard library modules only.
- Adhere strictly to the 3-Tier skill authoring standard and EARS acceptance criteria conventions.

## Out of Scope

| Feature | Reason |
|---------|--------|
| Unrelated architecture refactoring | Scope is strictly bounded to the requirements of 00106-us-142-raise-default-conformance-gate-s |

## Assumptions & Open Questions
| state_persistence | Persist to .sdw/state/{runId}.state.json | Grilling decision confirmed | y |

| concurrency_and_ordering | Execute sequentially by default, parallelizing only independent DAG tasks | Grilling decision confirmed | y |


| Assumption | Chosen default | Rationale | Confirmed |
|------------|----------------|-----------|-----------|
| Workspace directory standards | Follow canonical .sdw workspace guidelines | Consistent developer ergonomics across projects | y |

## Definition of Ready (DoR)

| Readiness Item | Requirement | Verification Method |
|----------------|-------------|---------------------|
| Specification schema | YAML frontmatter and EARS acceptance criteria valid | Run validate_spec.cjs in authoring mode |
| Directory layout | Target workspace directories exist and are writable | File system check |

## Validation & Observation Notes

### Telemetry & Observable Signals

- Deterministic command execution logs and structured console progress reports.
- Non-zero exit codes returned upon validation or verification failures.

### Negative & Failing Test Scenarios

- Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
```
