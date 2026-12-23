# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00165-us-243-fix-sdw-config-publish-retro-can
- **Run ID:** run-1797371351902-00165-us-243-fix-sdw-config-pu
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-15T21:49:12.813Z

## Harness Reload

- **Previous Slug:** 00164-us-242-fix-sdw-run-test-selection-dynam
- **Changed Files:**
  - `skills/sdw-run/scripts/test_selection.cjs`
- **At Head:** 1e3dafff782841692bba0ff827dcc5590af67a66

## Decision Gaps & Resolutions

| Dimension | Question | Resolution | Source |
|---|---|---|---|
| state_persistence | Where should session state be persisted across runs? | (Recommended) Persist to .sdw/state/{runId}.state.json | Recommended default |

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 3
- **Gaps Resolved:** 1

## Technical Blueprint

- **Architectural Approach:** Publish `retro.candidateMode`, `retro.candidateModel`, and `retro.candidateEffort` in both shipped `config.schema.json` copies exactly as the embedded `DEFAULT_SCHEMA` already declares them, so a workspace can materialize them through `sdw-config init`/`sync` and schema-aware validators stop rejecting a key that `sdw-retro` already reads.
- **Test Plan:** Only one schema copy is updated: expect the byte-identity tests (`tests/sdw_effort_xhigh_max_default.test.cjs` AC3, `tests/sdw_fault_injection_governance.test.cjs` 00116 AC8) to fail rather than shipping mismatched copies.
- **Target Files:**
  - `skills/sdw-config/scripts/sdw_config.cjs`
  - `skills/sdw-retro/scripts/retro.cjs`
  - `.sdw/config.schema.json`
  - `skills/sdw-config/references/config.schema.json`
  - `.sdw/config.json`
  - `tests/sdw_effort_xhigh_max_default.test.cjs`
  - `tests/sdw_fault_injection_governance.test.cjs`
  - `tests/sdw_config.test.cjs`
  - `tests/sdw_config_defaults.test.cjs`
  - `tests/sdw_retro_autonomous_candidates.test.cjs`
  - `skills/sdw-spec/scripts/validate_spec.cjs`
  - `.sdw/specs/00165-us-243-fix-sdw-config-publish-retro-can.md`
  - `skills/sdw-memory/scripts/sdw_memory.cjs`

## Refined Spec Snapshot

```markdown
---
id: "243"
slug: 00165-us-243-fix-sdw-config-publish-retro-can
title: "fix(sdw-config): publish retro.candidateMode/Model/Effort in both config.schema.json copies to match DEFAULT_SCHEMA and sdw-retro consumer"
source: github
sourceIssue: 243
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/243
type: bugfix
status: draft
specDate: 2026-12-15
---

# Specification — fix(sdw-config): publish retro.candidateMode/Model/Effort in both config.schema.json copies to match DEFAULT_SCHEMA and sdw-retro consumer

## Part 1 — For humans

### Goal

Publish `retro.candidateMode`, `retro.candidateModel`, and `retro.candidateEffort` in both shipped `config.schema.json` copies exactly as the embedded `DEFAULT_SCHEMA` already declares them, so a workspace can materialize them through `sdw-config init`/`sync` and schema-aware validators stop rejecting a key that `sdw-retro` already reads.

### Why

The embedded schema and runtime defaults in `skills/sdw-config/scripts/sdw_config.cjs` already define the three candidate keys, and `skills/sdw-retro/scripts/retro.cjs` reads `retro.candidateMode`. The two published copies (`.sdw/config.schema.json` and `skills/sdw-config/references/config.schema.json`) omit them while declaring `additionalProperties: false` on `retro`. Because `.sdw/config.schema.json` drives init, sync, and the absent-default warning, the keys cannot be scaffolded or synced into an existing workspace, and any JSON Schema consumer flags the documented, consumed key as unknown.

### User-visible change

- Both `config.schema.json` copies declare the three candidate keys with the embedded types, enums, and defaults, and stay byte-identical to each other.
- `sdw-config sync` in a workspace whose schema copy is refreshed adds `retro.candidateMode: "none"`, `retro.candidateModel: null`, and `retro.candidateEffort: null` when absent, without overwriting configured values.
- `sdw-config check` starts warning that the keys are absent until that sync runs; it keeps exiting 0 for a config that sets `retro.candidateMode`.
- Editors and validators that load `config.schema.json` accept `retro.candidateMode`; no `sdw-retro` runtime behavior changes.

### Scope

In scope: the `retro` property block of the two published schema copies, their byte-identity, and one focused regression assertion plus the existing schema/retro test suites. `DEFAULT_SCHEMA.retro` and `DEFAULT_CONFIG.retro` are the reference source and stay unchanged.

### Out of scope

| Feature | Reason |
|---------|--------|
| Adding a `retro` validation branch to `validateConfigSchema` | `sdw-config check` already accepts `retro.candidateMode`; the defect is schema publishing, not check logic |
| Widening the `candidateEffort` enum beyond `DEFAULT_SCHEMA` | No code reads `candidateEffort`; the wide effort set belongs to `llmConfig`, and widening is a separate maintainer decision |
| Consuming `candidateModel` or `candidateEffort` in `sdw-retro` | `retro.cjs` reads only `candidateMode` today |
| Regenerating either schema copy wholesale from `DEFAULT_SCHEMA` | The copies carry their own descriptions; only the three retro keys are mirrored |
| Running `sdw-config sync` on this repository's `.sdw/config.json` | A workspace operation; the sync behavior is verified in a fixture instead |

### Human-owned decisions

- `candidateEffort` enum: `DEFAULT_SCHEMA` pins `["low", "medium", "high", null]`, narrower than the `llmConfig` effort set (`low`, `medium`, `high`, `xhigh`, `max`, `default`). No code reads it. Chosen default: mirror `DEFAULT_SCHEMA` exactly in this fix; widening requires maintainer confirmation and would start in `DEFAULT_SCHEMA`. Not yet confirmed.
- Whether the repository's own `.sdw/config.json` is synced after the schema change: chosen default is no; the maintainer runs `sdw-config sync` when desired. Not yet confirmed.

### Prior Work Sweep

- Issue 243 reports the drift; spec `00079-sdw-retro-autonomous-candidate-generation-and-pipeline-learning.md` introduced candidate generation and documented the three keys in `DEFAULT_SCHEMA` (lines 54-56) without mirroring them into the published copies.
- Existing parity pins already require the two copies to stay byte-identical: `tests/sdw_effort_xhigh_max_default.test.cjs` AC3, `tests/sdw_fault_injection_governance.test.cjs` (00116 AC8), and the schema-copies loop in `tests/sdw_config.test.cjs` (00136 CR-003 pattern).
- Spec 00088 made `.sdw/config.schema.json` the single source of defaults for init, sync, and the read-only check warning; this fix restores that contract for the retro block.

## Part 2 — For the implementing agent

### Evidence (verified in this repository, 2026-12-15)

- Embedded defaults: `DEFAULT_CONFIG.retro` in `skills/sdw-config/scripts/sdw_config.cjs` lines 570-577 sets `candidateMode: 'none'`, `candidateModel: null`, `candidateEffort: null`.
- Embedded schema: `DEFAULT_SCHEMA.retro` in the same file lines 969-1005 declares `candidateMode` (`type: string`, enum `subagent|command|none`, default `none`), `candidateModel` (`type: [string, null]`, default `null`), `candidateEffort` (`type: [string, null]`, enum `low|medium|high|null`, default `null`), and `additionalProperties: false`.
- Published copies: `.sdw/config.schema.json` `retro` block lines 124-153 and `skills/sdw-config/references/config.schema.json` declare only `enabled`, `followUp`, and `transcripts`, also with `additionalProperties: false`. `diff` of the two files exits 0, and `grep -c candidateMode` returns 0 in both.
- Consumer: `runRetro` in `skills/sdw-retro/scripts/retro.cjs` lines 1081-1084 reads `config.retro.candidateMode`; a repository-wide grep finds no reader of `candidateModel` or `candidateEffort`.
- Defaults pipeline: `cmdInit` writes `DEFAULT_SCHEMA` to `.sdw/config.schema.json` (line 2253) and fills `.sdw/config.json` from schema defaults (lines 2259-2267); `cmdSync` reads `.sdw/config.schema.json` and adds only absent defaulted keys (lines 2359-2366); `cmdCheck` warns about absent schema-defaulted keys (lines 2548-2559). `validateConfigSchema` (line 1270 onward) has no `retro` branch, so check already accepts `retro.candidateMode` (verified in a temporary workspace: `config_schema_validation` PASS, exit 0 once `skillsRoot` resolves).
- Current workspace config: `.sdw/config.json` `retro` is `{"enabled": true, "followUp": "none", "transcripts": []}`; a temporary workspace whose schema copy lacked the keys reported `sync` adding nothing.

### Ordered steps

1. **Mirror the keys into the workspace schema.** In `.sdw/config.schema.json`, inside `properties.retro.properties`, insert `candidateMode`, `candidateModel`, and `candidateEffort` between `followUp` and `transcripts`, copying type, enum, and default verbatim from `DEFAULT_SCHEMA.retro` in `skills/sdw-config/scripts/sdw_config.cjs`.
   Done when: the file parses as JSON and the three keys carry exactly the embedded type/enum/default values.
2. **Mirror the same block into the packaged schema.** Apply the identical insertion to `skills/sdw-config/references/config.schema.json` (write one file and copy it, or edit both identically).
   Done when: `diff .sdw/config.schema.json skills/sdw-config/references/config.schema.json` exits 0.
3. **Pin the regression.** Extend `tests/sdw_config.test.cjs` following the 00136 CR-003 pattern: loop over `sdwConfig.DEFAULT_SCHEMA` and both published copies and assert each declares `retro.candidateMode`, `retro.candidateModel`, and `retro.candidateEffort` with the same type, enum, and default.
   Done when: the new assertion passes against the fixed copies and fails when one key is removed from one copy.
4. **Verify the defaults pipeline.** In a temporary workspace, run `sdw-config init`, delete the three keys from its config and schema, add the fixed schema block, set `retro.candidateMode: "command"` for one key, and run `sdw-config sync`.
   Done when: sync adds the absent keys with defaults, keeps `"command"`, and a second sync changes nothing.
5. **Run the gates.** Execute the validation commands below on Node 22.
   Done when: every command exits 0 (the targeted suites, the full suite, and repo `sdw-config check`; the check may warn about absent keys until the workspace is synced).

### Exact files and symbols

- `.sdw/config.schema.json` — `properties.retro.properties.candidateMode`, `.candidateModel`, `.candidateEffort`.
- `skills/sdw-config/references/config.schema.json` — the same three properties.
- `tests/sdw_config.test.cjs` — new regression test next to the 00136 CR-003 `schemaCopies` test.
- `skills/sdw-config/scripts/sdw_config.cjs` — `DEFAULT_SCHEMA.retro`, `DEFAULT_CONFIG.retro` (reference only, unchanged), `cmdInit`, `cmdSync`, `cmdCheck`.
- `skills/sdw-retro/scripts/retro.cjs` — `runRetro` (consumer, unchanged).

### Acceptance Criteria

- AC1: The sdw-config system shall define `retro.candidateMode` (string enum `subagent|command|none`, default `none`), `retro.candidateModel` (string or null, default null), and `retro.candidateEffort` (string or null, enum `low|medium|high|null`, default null) in both `.sdw/config.schema.json` and `skills/sdw-config/references/config.schema.json`, keeping the two copies byte-identical.
- AC2: When `retro.candidateMode` is set in `.sdw/config.json`, the `sdw-config check` command shall pass with no schema-validation error naming that key.
- AC3: When `sdw-config sync` runs against a workspace config that lacks the three candidate keys, the system shall add them with their schema defaults while preserving every existing configured value.
- AC4: When the test suite runs on Node 22, the system shall pass `tests/sdw_config_defaults.test.cjs`, `tests/sdw_retro_autonomous_candidates.test.cjs`, and the full `npm test` suite.

### Invariants & Edge Cases

- Producers: `DEFAULT_SCHEMA.retro` in `skills/sdw-config/scripts/sdw_config.cjs` is the authoritative schema producer; `cmdInit` writes it to `.sdw/config.schema.json`, and the two published copies are hand-maintained mirrors. `DEFAULT_CONFIG.retro` supplies runtime fallbacks only. No other producer exists.
- Consumers: `runRetro` in `skills/sdw-retro/scripts/retro.cjs` consumes `retro.candidateMode`; `config_defaults.cjs` (`collectDefaults`, `fillDefaults`) consumes the schema for init, sync, and the check warning; JSON Schema consumers (editors, external validators) consume both copies; the parity tests consume both copies.
- Ordering keys: n/a because schema properties are addressed by name and defaults are collected by object traversal; no timestamp, mtime, or sequence field selects anything.
- Legacy data: workspaces created before this fix hold a schema copy and a config without the candidate keys; after the schema copy is refreshed, `sync` adds them add-only, and a config that already sets `retro.candidateMode` keeps its value. A config carrying an unknown retro key was never rejected by `sdw-config check`, only by external schema validators.
- Multi-attempt and failure-after-success: `sync` is idempotent (a second run adds nothing and rewrites nothing); it parses config and schema before writing, so a malformed input exits 1 with no partial write. A one-copy edit is a failure state caught by the byte-identity tests, never a silent partial publish.
- Filled or n/a: every topic above is filled; none is n/a except ordering keys.

### Negative scenarios

- Only one schema copy is updated: expect the byte-identity tests (`tests/sdw_effort_xhigh_max_default.test.cjs` AC3, `tests/sdw_fault_injection_governance.test.cjs` 00116 AC8) to fail rather than shipping mismatched copies.
- A key is mirrored with the wrong enum or default: expect the new `tests/sdw_config.test.cjs` assertion to fail naming the key.
- `retro.candidateMode: "command"` already in config: expect `sync` to preserve `"command"`, not overwrite it with `"none"`.
- `retro.candidateMode: "bogus"`: expect JSON Schema consumers to reject the enum value, while `sdw-config check` still passes because `validateConfigSchema` has no retro branch (out of scope, stated above).
- Malformed `.sdw/config.schema.json`: expect `sync` to exit 1 with an invalid-JSON error and leave `.sdw/config.json` unchanged.

### Validation

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00165-us-243-fix-sdw-config-publish-retro-can.md` exits 0.
- `diff .sdw/config.schema.json skills/sdw-config/references/config.schema.json` exits 0.
- `node -e "const s=require('./.sdw/config.schema.json').properties.retro.properties; for (const k of ['candidateMode','candidateModel','candidateEffort']) if (!s[k]) throw new Error(k)"` exits 0.
- `node --test tests/sdw_config_defaults.test.cjs tests/sdw_retro_autonomous_candidates.test.cjs tests/sdw_config.test.cjs tests/sdw_effort_xhigh_max_default.test.cjs tests/sdw_fault_injection_governance.test.cjs` exits 0.
- `node skills/sdw-config/scripts/sdw_config.cjs check` exits 0 (warnings about absent candidate keys are expected until a workspace sync).
- `npm test` exits 0 on Node 22.

## Memory Reconciliation

- Consulted: `node skills/sdw-memory/scripts/sdw_memory.cjs query "243 retro candidateMode schema DEFAULT_SCHEMA" --backend auto` returned 5 hints: the `no-unrequested-installers` trap, the `area-sdw-retro.md` constitution entry (twice), and two history entries (`00106-us-142-raise-default-con` run state and a `00119-us-170-retro` fix-round prompt). No trap or decision describes published-schema drift.
- Fixed by this spec: n/a because none of the consulted records describes the schema-copy defect.
- Not fixed: `no-unrequested-installers` (honored by adding no installers or new dependencies) and the sdw-retro constitution/history hints (context only, not defects this specification changes).

<!-- Decision Gate: [state_persistence] -> (Recommended) Persist to .sdw/state/{runId}.state.json -->
```
