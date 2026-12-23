# Step 3 Artifact: DAG Plan

- **Specification Slug:** 00106-us-142-raise-default-conformance-gate-s
- **Run ID:** run-1797163531117-00106-us-142-raise-default-con
- **Step:** 3 (DAG Generation)
- **Status:** completed
- **Generated At:** 2026-12-13T12:05:31.932Z

## Complexity Analysis

- **Level:** standard
- **Acceptance Criteria Count:** 6
- **Detected Touchpoints:** cli, state, vcs, pr, ui

## Task Decomposition

| Task ID | Title | Dependencies | Covered ACs | Target Files |
|---|---|---|---|---|
| task-1-test | 00106-us-142-raise-default-conformance-gate-s — Test Authoring (Core Logic & Foundation) | none | AC1, AC2, AC3 | `tests/sdw_config.test.cjs`<br>`tests/sdw_config_models.test.cjs`<br>`tests/sdw_spec.test.cjs`<br>`tests/sdw_sandbox.test.cjs`<br>`tests/sdw_doctor.test.cjs`<br>`tests/sdw_site.test.cjs` |
| task-1-impl | 00106-us-142-raise-default-conformance-gate-s — Core Logic & Foundation | task-1-test | AC1, AC2, AC3 | `.sdw/config.json`<br>`.sdw/config.schema.json`<br>`skills/sdw-config/scripts/sdw_config.cjs`<br>`skills/sdw-config/references/config.schema.json`<br>`skills/sdw-config/references/config_spec.md`<br>`skills/sdw-run/scripts/sdw_run.cjs`<br>`skills/sdw-run/scripts/sandbox.cjs`<br>`skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs`<br>`skills/sdw-doctor/scripts/sdw_doctor.cjs`<br>`skills/sdw-run/SKILL.md`<br>`skills/sdw-run/references/orchestrator_protocol.md`<br>`skills/sdw-ship-pr/SKILL.md`<br>`skills/sdw-ship-pr/references/ship_protocol.md`<br>`docs/index.html`<br>`scripts/build-site.cjs`<br>`docs/llms.txt` |
| task-2-test | 00106-us-142-raise-default-conformance-gate-s — Test Authoring (Workflows & Integration) | task-1-impl | AC4, AC5, AC6 | `tests/sdw_config.test.cjs`<br>`tests/sdw_config_models.test.cjs`<br>`tests/sdw_spec.test.cjs`<br>`tests/sdw_sandbox.test.cjs`<br>`tests/sdw_doctor.test.cjs`<br>`tests/sdw_site.test.cjs` |
| task-2-impl | 00106-us-142-raise-default-conformance-gate-s — Workflows & Integration | task-2-test | AC4, AC5, AC6 | `.sdw/config.json`<br>`.sdw/config.schema.json`<br>`skills/sdw-config/scripts/sdw_config.cjs`<br>`skills/sdw-config/references/config.schema.json`<br>`skills/sdw-config/references/config_spec.md`<br>`skills/sdw-run/scripts/sdw_run.cjs`<br>`skills/sdw-run/scripts/sandbox.cjs`<br>`skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs`<br>`skills/sdw-doctor/scripts/sdw_doctor.cjs`<br>`skills/sdw-run/SKILL.md`<br>`skills/sdw-run/references/orchestrator_protocol.md`<br>`skills/sdw-ship-pr/SKILL.md`<br>`skills/sdw-ship-pr/references/ship_protocol.md`<br>`docs/index.html`<br>`scripts/build-site.cjs`<br>`docs/llms.txt` |

## Task Context Prompts

### Context Prompt: `task-1-test` — 00106-us-142-raise-default-conformance-gate-s — Test Authoring (Core Logic & Foundation)

```markdown
You are authoring tests for Task 1 of "00106-us-142-raise-default-conformance-gate-s". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: The system shall default `scoreMin` to `9` in new and generated configurations, including sdw-config init/seed/sync defaults, schema defaults, and doctor defaults.
- AC2: The system shall resolve absent `scoreMin` fallbacks to `9` in sdw-run settings and scoring, the sandbox threshold, and the sdw-ship-pr run-state gate.
- AC3: The system shall preserve and enforce an explicitly configured `scoreMin` value (including `8`, `4`, or `7`) as-is, keep validation as integer 0-10, and never overwrite an explicit non-default value on sync; existing consumer configs that set `8` explicitly are not force-migrated.

Architectural Approach:
Establish deterministic architectural standards, test criteria, and automated verification boundaries for Raise default conformance gate scoreMin from 8 to 9 (config schema/defaults, code fallbacks, README, website, docs).

Test Plan:
Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
```

### Context Prompt: `task-1-impl` — 00106-us-142-raise-default-conformance-gate-s — Core Logic & Foundation

```markdown
You are implementing Task 1 for "00106-us-142-raise-default-conformance-gate-s". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC1: The system shall default `scoreMin` to `9` in new and generated configurations, including sdw-config init/seed/sync defaults, schema defaults, and doctor defaults.
- AC2: The system shall resolve absent `scoreMin` fallbacks to `9` in sdw-run settings and scoring, the sandbox threshold, and the sdw-ship-pr run-state gate.
- AC3: The system shall preserve and enforce an explicitly configured `scoreMin` value (including `8`, `4`, or `7`) as-is, keep validation as integer 0-10, and never overwrite an explicit non-default value on sync; existing consumer configs that set `8` explicitly are not force-migrated.

Architectural Approach:
Establish deterministic architectural standards, test criteria, and automated verification boundaries for Raise default conformance gate scoreMin from 8 to 9 (config schema/defaults, code fallbacks, README, website, docs).

Test Plan:
Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
```

### Context Prompt: `task-2-test` — 00106-us-142-raise-default-conformance-gate-s — Test Authoring (Workflows & Integration)

```markdown
You are authoring tests for Task 2 of "00106-us-142-raise-default-conformance-gate-s". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC4: The system shall set `"scoreMin": 9` in this repository's `.sdw/config.json`.
- AC5: The system shall state the `9`/`9/10` default consistently in README, GLOSSARY, FEATURES, WS-SKILLS, skill docs and protocols, docs/llms.txt, and docs/index.html including the regenerated skills-data island, leaving no current-default 8 claims outside historical spec records.
- AC6: The system shall pass the full test suite (`npm test` on Node 22), with updated tests asserting the new `scoreMin` default.

Architectural Approach:
Establish deterministic architectural standards, test criteria, and automated verification boundaries for Raise default conformance gate scoreMin from 8 to 9 (config schema/defaults, code fallbacks, README, website, docs).

Test Plan:
Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
```

### Context Prompt: `task-2-impl` — 00106-us-142-raise-default-conformance-gate-s — Workflows & Integration

```markdown
You are implementing Task 2 for "00106-us-142-raise-default-conformance-gate-s". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC4: The system shall set `"scoreMin": 9` in this repository's `.sdw/config.json`.
- AC5: The system shall state the `9`/`9/10` default consistently in README, GLOSSARY, FEATURES, WS-SKILLS, skill docs and protocols, docs/llms.txt, and docs/index.html including the regenerated skills-data island, leaving no current-default 8 claims outside historical spec records.
- AC6: The system shall pass the full test suite (`npm test` on Node 22), with updated tests asserting the new `scoreMin` default.

Architectural Approach:
Establish deterministic architectural standards, test criteria, and automated verification boundaries for Raise default conformance gate scoreMin from 8 to 9 (config schema/defaults, code fallbacks, README, website, docs).

Test Plan:
Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
```

