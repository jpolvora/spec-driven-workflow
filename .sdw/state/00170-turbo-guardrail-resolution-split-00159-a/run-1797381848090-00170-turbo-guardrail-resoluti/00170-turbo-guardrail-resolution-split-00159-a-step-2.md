# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00170-turbo-guardrail-resolution-split-00159-a
- **Run ID:** run-1797381848090-00170-turbo-guardrail-resoluti
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-16T00:44:09.030Z

## Harness Reload

- **Previous Slug:** 00162-us-237-feat-config-sdw-run-configurable
- **Changed Files:**
  - `skills/sdw-config/references/config.schema.json`
  - `skills/sdw-config/references/config_spec.md`
  - `skills/sdw-config/scripts/sdw_config.cjs`
  - `skills/sdw-run/SKILL.md`
  - `skills/sdw-run/references/orchestrator_protocol.md`
  - `skills/sdw-run/scripts/dag_planner.cjs`
  - `skills/sdw-run/scripts/sdw_run.cjs`
  - `skills/sdw-run/scripts/state_manager.cjs`
- **At Head:** c6fe00a25f6d54132e53838910041fdcf8135ec9

## Decision Gaps & Resolutions

| Dimension | Question | Resolution | Source |
|---|---|---|---|
| state_persistence | Where should session state be persisted across runs? | (Recommended) Persist to .sdw/state/{runId}.state.json | Recommended default |

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 3
- **Gaps Resolved:** 1

## Technical Blueprint

- **Architectural Approach:** Make the turbo size guardrail limits configurable as `turboGuardrailMaxAcs` (default 15) and `turboGuardrailMaxTargetFiles` (default 6), resolve them from one authority, validate them, and enforce them in batch `auto` selection and single-run `--turbo`, so a consumer can tune when turbo applies without editing skill scripts while absent keys keep today's behavior exactly. This split (00159-a) delivers parent 00159 AC1-AC4; companion 00171-b delivers the snapshot, recording, documentation, and their tests.
- **Test Plan:** `turboGuardrailMaxAcs: -1` (or `turboGuardrailMaxTargetFiles: -1`): expect `sdw-config check` to exit non-zero naming the key, and batch start to fail closed naming the key with nothing delegated.
- **Target Files:**
  - `skills/sdw-batch/scripts/batch_queue.cjs`
  - `skills/sdw-run/scripts/sdw_run.cjs`
  - `.sdw/config.json`
  - `skills/sdw-config/scripts/sdw_config.cjs`
  - `skills/sdw-config/references/config_spec.md`
  - `skills/sdw-batch/SKILL.md`
  - `docs/index.html`
  - `.sdw/config.schema.json`
  - `skills/sdw-config/references/config.schema.json`
  - `tests/sdw_batch_turbo.test.cjs`
  - `tests/sdw_run_turbo.test.cjs`
  - `tests/sdw_config.test.cjs`
  - `tests/sdw_config_defaults.test.cjs`
  - `skills/sdw-batch/references/batch_protocol.md`
  - `skills/sdw-spec/scripts/validate_spec.cjs`
  - `.sdw/specs/00170-turbo-guardrail-resolution-split-00159-a.md`
  - `skills/sdw-rules/scripts/sdw_rules.cjs`
  - `skills/sdw-memory/scripts/sdw_memory.cjs`

## Refined Spec Snapshot

```markdown
---
id: null
slug: 00170-turbo-guardrail-resolution-split-00159-a
title: "configurable turbo guardrail limits: resolution, validation, and enforcement (split 00159-a of issue 232)"
source: local
type: feature
status: draft
specDate: 2026-12-15
---
# Specification — configurable turbo guardrail limits: resolution, validation, and enforcement (split 00159-a of issue 232)

## Part 1 — For humans

### Goal

Make the turbo size guardrail limits configurable as `turboGuardrailMaxAcs` (default 15) and `turboGuardrailMaxTargetFiles` (default 6), resolve them from one authority, validate them, and enforce them in batch `auto` selection and single-run `--turbo`, so a consumer can tune when turbo applies without editing skill scripts while absent keys keep today's behavior exactly. This split (00159-a) delivers parent 00159 AC1-AC4; companion 00171-b delivers the snapshot, recording, documentation, and their tests.

### Why

The 15-AC / 6-target-file guardrail is hardcoded twice: `TURBO_AC_LIMIT` / `TURBO_FILE_LIMIT` in `skills/sdw-batch/scripts/batch_queue.cjs` and the same pair in `skills/sdw-run/scripts/sdw_run.cjs`. The same limits drive batch `auto` selection, the Step 3 auto-fallback, unforced single-run `--turbo` refusal, and forced-turbo bypassed warnings. A project whose specifications are legitimately large cannot widen the limit, and a project that wants turbo only for tiny work cannot tighten it, without forking the skills. Two copies also let the consumers drift, so this split first collapses them into one resolution path, validates the values, and wires both consumers before the companion snapshots and documents the result.

### User-visible change

- Two new optional keys in `.sdw/config.json`: `turboGuardrailMaxAcs` and `turboGuardrailMaxTargetFiles`.
- Absent keys behave exactly as today: 15 acceptance criteria and 6 target files.
- `sdw-config check` rejects a negative, non-integer, or wrong-typed value, naming the key; batch start fails closed the same way.
- Turbo refusal and bypassed-warning messages print the configured limits instead of the hardcoded ones.

### Scope

In scope: one shared resolution path for the two limits; config defaults, schema, and validation in `skills/sdw-config/scripts/sdw_config.cjs`, both `config.schema.json` copies, `skills/sdw-config/references/config_spec.md`, and `.sdw/config.json`; the `loadProjectConfig` fallback mirror in `sdw_run.cjs`; both constant pairs (`batch_queue.cjs`, `sdw_run.cjs`) and their call sites; and the tests listed below. Acceptance criteria map to parent 00159 AC1-AC4. Manifest snapshotting, per-item and run-state records, documentation, and the snapshot/resume tests belong to companion 00171-b.

### Out of scope

| Feature | Reason |
|---------|--------|
| Parent AC5: manifest snapshot, immunity to mid-batch config edits, legacy-manifest resume | Owned by companion 00171-b |
| Parent AC6: resolved limits in each item's `modeDecision` and in run state | Owned by companion 00171-b |
| Parent AC7: turbo documentation (`skills/sdw-batch/SKILL.md`, `batch_protocol.md`, `skills/sdw-run` turbo docs, `FEATURES.md`, `docs/index.html` and the skills-data island) | Owned by companion 00171-b |
| Parent AC8: snapshot/resume and legacy-manifest test coverage | Owned by companion 00171-b; this split covers defaults, configured limits, and invalid values |
| Changing the 15 / 6 default values | The issue keeps today's behavior as the default; only the limit source becomes configurable. |
| Per-spec or per-item limit overrides, and CLI flags for the limits | Config-only for now; batch `--turbo` remains the override switch. |
| Renaming `turboBatch` | Its `auto` / `on` / `off` contract is unchanged; the new keys are flat siblings. |
| Re-tuning the guardrail heuristic itself (what counts as a target file) | The issue only makes the existing limits configurable. |

### Human-owned decisions

- Zero handling must be decided explicitly: whether `0` is allowed (natural reading: 0 ACs disables `auto` eligibility and refuses unforced `--turbo`) or clamped to a minimum of 1. The implementer must pick one, document it, and reflect it in validation and tests. The schema permits `0` either way because the issue asks for a non-negative integer.
- Key names stay as the issue recommends (`turboGuardrailMaxAcs`, `turboGuardrailMaxTargetFiles`) unless a maintainer overrides; the issue's naming rationale records the rejected alternatives.
- This repository's `.sdw/config.json` carries explicit `15` / `6` in this split (the split assignment requires template values, and explicit values preserve current behavior). The maintainer may later switch the template back to absent keys; absent-key defaults remain the authority either way.

## Part 2 — For the implementing agent

### Evidence (verified in this repository, 2026-12-15)

- `skills/sdw-batch/scripts/batch_queue.cjs` lines 30-31: `const TURBO_AC_LIMIT = 15;` and `const TURBO_FILE_LIMIT = 6;`. The only use is the `auto` fits check in `resolveBatchTurboDecision` at line 157 (`acCount <= TURBO_AC_LIMIT && targetFileCount <= TURBO_FILE_LIMIT`). The decision is persisted per item as `modeDecision` before delegation (lines 1329-1335), finalized to `auto-fallback` after the run (lines 1354-1360), and rendered in status (lines 1652-1654); those records are companion 00171-b territory.
- `skills/sdw-batch/scripts/batch_queue.cjs` local config reader: `turboBatch` presence and enum validation at lines 64-67, returned as `turboBatch` / `turboBatchPresent` at lines 76-77. The manifest `policy` snapshots them at lines 231-232 (creation) and 1550-1551 (dry-run plan); those snapshots are companion 00171-b territory. `batch_queue.cjs` does not require `sdw-config` today, but it already requires sibling skills by relative path (`sdw-spec` at lines 177 and 558), so a relative `sdw-config` require follows existing practice.
- `skills/sdw-run/scripts/sdw_run.cjs` lines 630-631: the same `TURBO_AC_LIMIT = 15` / `TURBO_FILE_LIMIT = 6`, exported at lines 6133-6134. Consumers: `turboGuardrailVerdict` (lines 713-715), the dry-run turbo plan (lines 1286-1291, message line 1363), and the Step 3 guardrail block (verdict call line 2009; auto-fallback line 2015; unforced refusal message line 2017; forced bypass warning line 2027; `bypassedWarning` record line 2060).
- Config plumbing pattern (`skills/sdw-config/scripts/sdw_config.cjs`): `turboBatch: 'off'` in `DEFAULT_CONFIG` (line 536), its JSON-schema entry in `DEFAULT_SCHEMA` (lines 804-809), and its validation block (lines 1459-1463) naming the key and allowed values. `validateConfigSchema` is at line 1300, `loadConfig` at line 1816, and the module exports at lines 3082-3107 (`DEFAULT_CONFIG`, `DEFAULT_SCHEMA`, `loadConfig`, `validateConfigSchema`).
- The same `turboBatch` schema entry exists in `.sdw/config.schema.json` (lines 291-297) and `skills/sdw-config/references/config.schema.json` (lines 291-297); `config_spec.md` carries the schema snippet (lines 167-172), the supported-properties row (line 363), and the default baseline (`"turboBatch": "off"`, line 423).
- `loadProjectConfig` (`sdw_run.cjs` line 1091) falls back only when `sdw-config` cannot be loaded: it reads raw JSON, resolves `{projectRoot}` strings, then merges `...resolved` over a literal default object. `verification.testScope` / `affectedTestCommand` are in that literal (lines 1136-1139); `turboBatch` is not. The fallback literal already mirrors `DEFAULT_CONFIG` for `testScope`, `stateDir`, and other keys, so it is a degraded-branch mirror, not a second authority.
- `.sdw/config.json` currently sets `"turboBatch": "auto"` (line 44) and has no limit keys.
- Schema copies: only `.sdw/config.schema.json` and `skills/sdw-config/references/config.schema.json` are live. The copies under `.sdw/sandbox/run-00083-llm-sandbox1/repo/` are a sandbox clone and are not edited.
- Existing tests: `tests/sdw_batch_turbo.test.cjs` (calls `resolveBatchTurboDecision` with a bare `{ root }` config, so the resolver must default absent keys), `tests/sdw_run_turbo.test.cjs` (line 75 asserts `turboGuardrailVerdict(15, 6)` returns `acLimit: 15, targetFileLimit: 6`, so the signature changes with the tests), `tests/sdw_config.test.cjs`, and `tests/sdw_config_defaults.test.cjs`.

### Deviation and companion dependency (split 00159-a vs 00171-b)

- Recorded deviation: the Step 3 split proposal listed `skills/sdw-batch/SKILL.md` and `skills/sdw-batch/references/batch_protocol.md` under split 00159-a, but AC7 assigns all turbo documentation to the companion. Those two files belong to 00171-b and are not edited here.
- Recorded deviation: the proposal for split 00159-b listed `validate_spec.cjs`, `sdw_rules.cjs`, and `sdw_memory.cjs` as touched files. They are tooling noise, not deliverables, and are excluded from this split and from the companion scope.
- Companion 00171-b consumes this split's resolution path: it snapshots the resolved limits into the manifest `policy`, records them in `modeDecision` and run state, documents them, and resumes legacy manifests on 15 / 6. It adds no second resolver and no second default. This split delivers the resolver, the validation, and both enforcement call sites first so the companion only threads the values through.

### Ordered steps

1. **Config surface.** In `skills/sdw-config/scripts/sdw_config.cjs`: add `turboGuardrailMaxAcs: 15` and `turboGuardrailMaxTargetFiles: 6` to `DEFAULT_CONFIG` as flat top-level siblings of `turboBatch` (line 536); add matching `DEFAULT_SCHEMA` entries (type integer, minimum 0, default, description naming the turbo size guardrail and both consumers) after the `turboBatch` entry (lines 804-809); add a validation block next to the `turboBatch` block (lines 1459-1463) that rejects a non-number, non-integer, or negative value with a message naming the key. Mirror both schema entries in `.sdw/config.schema.json` and `skills/sdw-config/references/config.schema.json` (line 291), update the schema snippet, supported-properties table, and default baseline in `skills/sdw-config/references/config_spec.md` (lines 167-172, 363, 423), and add explicit `15` / `6` to `.sdw/config.json` beside `turboBatch` (line 44). In `sdw_run.cjs` `loadProjectConfig`, mirror the two keys in the fallback literal beside the verification block (lines 1136-1139) and comment that the literal mirrors `DEFAULT_CONFIG` for the degraded branch only.
   Done when: `node skills/sdw-config/scripts/sdw_config.cjs check` accepts the template config and rejects `-1`, `1.5`, and `"15"` for each key, naming the offending key; a config without the keys parses to 15 / 6.

2. **Shared resolution path.** Export one resolver from `skills/sdw-config/scripts/sdw_config.cjs`, for example `resolveTurboGuardrailLimits(config)` returning `{ acLimit, targetFileLimit }`: absent or null keys fall back to `DEFAULT_CONFIG` values, and present values are validated as non-negative integers, throwing an error that names the key. `batch_queue.cjs` requires it by relative path from its local reader, and `sdw_run.cjs` uses it wherever limits are needed. Delete `TURBO_AC_LIMIT` / `TURBO_FILE_LIMIT` from both scripts and their module exports (`sdw_run.cjs` lines 6133-6134), so no second default literal or constant pair survives.
   Done when: `grep -rn "TURBO_AC_LIMIT\|TURBO_FILE_LIMIT" skills/` returns nothing, and a config with absent keys resolves to 15 / 6 through the resolver in both consumers.

3. **Batch enforcement.** In `batch_queue.cjs` `loadConfig`, resolve and validate both limits through the shared resolver (return them on the config object, for example `turboGuardrailLimits`), failing closed at batch start with the key named. Use the resolved limits in the `auto` fits check of `resolveBatchTurboDecision` (line 157). Leave the `policy` snapshot, `modeDecision` persistence, finalization, and status rendering to companion 00171-b.
   Done when: batch start with `-1`, `1.5`, or `"15"` exits non-zero naming the key and delegates nothing; with 20 / 4 configured a 16-AC item is turbo and a 21-AC item is full under `auto`; with absent keys the boundary is still 15 / 6.

4. **Run enforcement.** In `sdw_run.cjs`: `turboGuardrailVerdict` takes the resolved limits (from `resolveTurboGuardrailLimits(config)`) and returns them as `acLimit` / `targetFileLimit`; the dry-run preliminary plan (lines 1286-1291) and its message (line 1363), the Step 3 auto-fallback message (line 2015), the unforced refusal message and remedy (line 2017), the forced bypass warning (line 2027), and the `bypassedWarning` record (line 2060) all print or record the resolved limits. Keep `state.mode` turbo locking untouched, and do not add limit fields to run state (companion AC6).
   Done when: with 20 / 4 configured, a 16-AC specification no longer refuses, a 21-AC one refuses with "limit 20" in the message, and a forced item records "20" / "4" in the bypassed warning; with absent keys the same cases keep 15 / 6.

5. **Tests.** Extend `tests/sdw_batch_turbo.test.cjs` (defaults, configured limits, invalid values at batch start, `auto` boundary), `tests/sdw_run_turbo.test.cjs` (defaults, configured limits, refusal message, forced bypass warning), and the config schema tests (`tests/sdw_config.test.cjs`, `tests/sdw_config_defaults.test.cjs`) for defaults and validation. Add one assertion that the resolver's defaults equal `DEFAULT_CONFIG` values so the degraded-path mirror cannot drift. Snapshot/resume and legacy-manifest cases stay with companion 00171-b.
   Done when: the new cases fail against the hardcoded constants and pass after the change, and `node --test tests/sdw_batch_turbo.test.cjs tests/sdw_run_turbo.test.cjs tests/sdw_config.test.cjs tests/sdw_config_defaults.test.cjs` is green.

Exact files and symbols: `skills/sdw-config/scripts/sdw_config.cjs` (`DEFAULT_CONFIG`, `DEFAULT_SCHEMA`, `validateConfigSchema`, new `resolveTurboGuardrailLimits`, exports); `skills/sdw-config/references/config.schema.json`; `.sdw/config.schema.json`; `skills/sdw-config/references/config_spec.md`; `.sdw/config.json`; `skills/sdw-batch/scripts/batch_queue.cjs` (`TURBO_AC_LIMIT`, `TURBO_FILE_LIMIT`, `loadConfig`, `resolveBatchTurboDecision`); `skills/sdw-run/scripts/sdw_run.cjs` (`TURBO_AC_LIMIT`, `TURBO_FILE_LIMIT`, `turboGuardrailVerdict`, dry-run `turboPlan`, the Step 3 guardrail block, module exports, `loadProjectConfig`); `tests/sdw_batch_turbo.test.cjs`; `tests/sdw_run_turbo.test.cjs`; `tests/sdw_config.test.cjs`; `tests/sdw_config_defaults.test.cjs`.

### Acceptance Criteria

Parent mapping: local AC1-AC4 correspond to parent 00159 AC1-AC4 verbatim; parent AC5-AC8 are delivered by companion 00171-b.

- AC1: The system shall resolve absent `turboGuardrailMaxAcs` and `turboGuardrailMaxTargetFiles` to 15 and 6, so batch `auto` and single-run `--turbo` keep today's behavior.
- AC2: When `turboGuardrailMaxAcs` and `turboGuardrailMaxTargetFiles` are configured, the system shall delegate batch `auto` items within the configured limits to turbo, fall back to full beyond them, and refuse unforced single-run `--turbo` beyond them with a remedy message naming the configured values.
- AC3: While a forced turbo path is active (`turboBatch: on`, batch `--turbo`, or `--turbo-forced`), the system shall bypass the guardrail and record the counts and configured limits as a bypassed warning.
- AC4: If a guardrail limit is not a non-negative integer, then the system shall fail `sdw-config check` and batch start with an error naming the offending key and delegate nothing.

### Invariants & Edge Cases

- Producers: `.sdw/config.json` (human-edited source), `DEFAULT_CONFIG` / `DEFAULT_SCHEMA` in `skills/sdw-config/scripts/sdw_config.cjs` (single default authority), `resolveTurboGuardrailLimits` (single resolution path), the local reader in `batch_queue.cjs` (batch start validation), and `loadProjectConfig` in `sdw_run.cjs` (merged config plus the degraded-branch mirror). Companion 00171-b later adds the manifest `policy` snapshot as a batch-lifetime producer.
- Consumers: `resolveBatchTurboDecision` in `batch_queue.cjs` (batch `auto` fits check and `on` / CLI forcing), `turboGuardrailVerdict` and its Step 3 callers in `sdw_run.cjs` (auto-fallback, unforced refusal, forced bypassed warning), the dry-run preliminary verdict, and `sdw-config check` validation.
- Ordering keys: the CLI `--turbo` switch outranks `turboBatch` exactly as today; in this split the limits come only from config, and companion 00171-b makes the manifest `policy` snapshot authoritative for the life of a batch, with the snapshot outranking live config. No timestamp or mtime participates.
- Legacy data: a `.sdw/config.json` without the keys resolves to 15 / 6; a manifest `policy` without the new fields resumes on 15 / 6 (companion 00171-b); a run state without recorded limit fields stays readable because no schema requires them. Legacy values are never rewritten into old files.
- Multi-attempt and failure-after-success: an invalid config aborts batch start before any delegation; a failed `sdw-config check` mutates nothing; a turbo item that exceeds the guardrail at Step 3 finalizes to full (`auto-fallback`) and continues; a forced item records the bypassed warning and continues; a config edit mid-batch applies to the next batch only (companion 00171-b owns the resume evidence).

### Negative scenarios

- `turboGuardrailMaxAcs: -1` (or `turboGuardrailMaxTargetFiles: -1`): expect `sdw-config check` to exit non-zero naming the key, and batch start to fail closed naming the key with nothing delegated.
- `turboGuardrailMaxAcs: 1.5`: expect the same rejection, naming the key as a non-integer.
- `turboGuardrailMaxAcs: "15"` (string): expect the same rejection, naming the key as the wrong type.
- `turboGuardrailMaxAcs: 0`: expect the documented zero policy to apply (allowed means no positive-AC `auto` item fits and unforced `--turbo` refuses; clamped means the resolved value is 1), with a test pinning the chosen behavior.
- Invalid limit plus batch `--turbo`: expect batch start to still fail closed naming the key, because the forced switch does not bypass config validation.
- Absent keys with a 16-AC item: expect full under batch `auto` and refusal for unforced single-run `--turbo`, both on the 15 / 6 defaults.

### Validation

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00170-turbo-guardrail-resolution-split-00159-a.md` exits 0.
- `node skills/sdw-config/scripts/sdw_config.cjs check` passes on the template config and fails on the negative fixtures above.
- `node --test tests/sdw_batch_turbo.test.cjs tests/sdw_run_turbo.test.cjs tests/sdw_config.test.cjs tests/sdw_config_defaults.test.cjs` passes.
- `npm test` passes (full suite).
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor` exits 0.

## Memory Reconciliation

- Consulted: `node skills/sdw-memory/scripts/sdw_memory.cjs query "232 turbo guardrail configurable limits" --backend auto` returned 0 memory-trap hints, 0 spec-memo hints, 3 constitution hints (`area-sdw-run.md` twice and `area-general.md`, product constitution), and 2 history hits (the 00159 parent run state and its step-2 refinement artifact). No trap record matched the guardrail limits. This result is inherited from parent 00159, which ran the same query.
- Fixed by this spec: n/a because no consulted trap describes the hardcoded guardrail limits.
- Not fixed: n/a because no consulted trap is in scope; the constitution and history hits are context, not defects this specification changes.

<!-- Decision Gate: [state_persistence] -> (Recommended) Persist to .sdw/state/{runId}.state.json -->
```
