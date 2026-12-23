# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00159-us-232-feat-config-make-turbo-size-guar
- **Run ID:** run-1797381312876-00159-us-232-feat-config-make-
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-16T00:35:13.815Z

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
- **At Head:** 5baed0aa75be36082b4b70e32d91e6a690fa7a69

## Decision Gaps & Resolutions

| Dimension | Question | Resolution | Source |
|---|---|---|---|
| state_persistence | Where should session state be persisted across runs? | (Recommended) Persist to .sdw/state/{runId}.state.json | Recommended default |

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 3
- **Gaps Resolved:** 1

## Technical Blueprint

- **Architectural Approach:** Make the turbo size guardrail limits configurable in `.sdw/config.json` as `turboGuardrailMaxAcs` (default 15) and `turboGuardrailMaxTargetFiles` (default 6), so a consumer can tune when turbo applies without editing skill scripts, while absent keys keep today's behavior exactly.
- **Test Plan:** `turboGuardrailMaxAcs: -1` (or `turboGuardrailMaxTargetFiles: -1`): expect `sdw-config check` to exit non-zero naming the key, and batch start to fail closed naming the key with nothing delegated.
- **Target Files:**
  - `.sdw/config.json`
  - `skills/sdw-batch/scripts/batch_queue.cjs`
  - `skills/sdw-run/scripts/sdw_run.cjs`
  - `skills/sdw-config/scripts/sdw_config.cjs`
  - `skills/sdw-config/references/config_spec.md`
  - `tests/sdw_turbo_reentry_217.test.cjs`
  - `.sdw/config.schema.json`
  - `skills/sdw-config/references/config.schema.json`
  - `skills/sdw-batch/SKILL.md`
  - `skills/sdw-batch/references/batch_protocol.md`
  - `docs/index.html`
  - `scripts/build-site.cjs`
  - `tests/sdw_site.test.cjs`
  - `tests/sdw_site_interactions.test.cjs`
  - `tests/sdw_batch_turbo.test.cjs`
  - `tests/sdw_run_turbo.test.cjs`
  - `tests/sdw_config.test.cjs`
  - `tests/sdw_config_defaults.test.cjs`
  - `skills/sdw-run/SKILL.md`
  - `skills/sdw-spec/scripts/validate_spec.cjs`
  - `.sdw/specs/00159-us-232-feat-config-make-turbo-size-guar.md`
  - `skills/sdw-rules/scripts/sdw_rules.cjs`
  - `skills/sdw-memory/scripts/sdw_memory.cjs`

## Refined Spec Snapshot

```markdown
---
id: "232"
slug: 00159-us-232-feat-config-make-turbo-size-guar
title: "feat(config): make turbo size guardrail limits configurable (turboGuardrailMaxAcs, turboGuardrailMaxTargetFiles)"
source: github
sourceIssue: 232
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/232
type: feature
status: draft
specDate: 2026-12-15
---

# Specification — feat(config): make turbo size guardrail limits configurable (turboGuardrailMaxAcs, turboGuardrailMaxTargetFiles)

## Part 1 — For humans

### Goal

Make the turbo size guardrail limits configurable in `.sdw/config.json` as `turboGuardrailMaxAcs` (default 15) and `turboGuardrailMaxTargetFiles` (default 6), so a consumer can tune when turbo applies without editing skill scripts, while absent keys keep today's behavior exactly.

### Why

The 15-AC / 6-target-file guardrail is hardcoded twice: `TURBO_AC_LIMIT` / `TURBO_FILE_LIMIT` in `skills/sdw-batch/scripts/batch_queue.cjs` and the same pair in `skills/sdw-run/scripts/sdw_run.cjs`. The same limits drive batch `auto` selection, the Step 3 auto-fallback, unforced single-run `--turbo` refusal, and forced-turbo bypassed warnings. A project whose specifications are legitimately large cannot widen the limit, and a project that wants turbo only for tiny work cannot tighten it, without forking the skills. Two copies also let the consumers drift.

### User-visible change

- Two new optional keys in `.sdw/config.json`: `turboGuardrailMaxAcs` and `turboGuardrailMaxTargetFiles`.
- Absent keys behave exactly as today: 15 acceptance criteria and 6 target files.
- `sdw-config check` rejects a negative, non-integer, or wrong-typed value, naming the key; batch start fails closed the same way.
- Turbo refusal and bypassed-warning messages print the configured limits instead of the hardcoded ones.
- Batch manifests snapshot the resolved limits, and `modeDecision` plus run state record the limits actually applied.

### Scope

In scope: one shared resolution path for the two limits; config defaults, schema, and validation in `skills/sdw-config/scripts/sdw_config.cjs`, both `config.schema.json` copies, `skills/sdw-config/references/config_spec.md`, and `.sdw/config.json`; the `loadProjectConfig` fallback in `sdw_run.cjs`; both constant pairs (`batch_queue.cjs`, `sdw_run.cjs`) and their call sites; the manifest `policy` snapshot and per-item `modeDecision`; run-state records beside `acLimit` / `targetFileLimit`; the turbo documentation listed in AC7; the tests listed in AC8.

### Out of scope

| Feature | Reason |
|---------|--------|
| Changing the 15 / 6 default values | The issue keeps today's behavior as the default; only the limit source becomes configurable. |
| Per-spec or per-item limit overrides, and CLI flags for the limits | Config-only for now; batch `--turbo` remains the override switch. |
| Renaming `turboBatch` | Its `auto` / `on` / `off` contract is unchanged; the new keys are flat siblings. |
| Re-tuning the guardrail heuristic itself (what counts as a target file) | The issue only makes the existing limits configurable. |

### Human-owned decisions

- Zero handling must be decided explicitly: whether `0` is allowed (natural reading: 0 ACs disables `auto` eligibility and refuses unforced `--turbo`) or clamped to a minimum of 1. The implementer must pick one, document it, and reflect it in validation and tests.
- Key names stay as the issue recommends (`turboGuardrailMaxAcs`, `turboGuardrailMaxTargetFiles`) unless a maintainer overrides; the issue's naming rationale records the rejected alternatives.
- Whether this repository's `.sdw/config.json` pins explicit values or stays on absent-key defaults. The issue asks for the keys to be added; explicit 15 / 6 is the current-behavior-preserving choice.

### Prior Work Sweep

- Issue #232 is the only tracker source; it records the hardcoded state, the proposed behavior, and the naming rationale.
- The turbo short path landed under spec 00142 (`turboBatch`, `turboGuardrailVerdict`, batch turbo selection referenced as AC14-AC17 in `batch_queue.cjs`); this specification extends that contract rather than redefining it.
- Spec 00143 (issue #217) touched batch / `sdw-run` re-delegation and turbo re-entry; `tests/sdw_turbo_reentry_217.test.cjs` already exists and stays untouched.
- Verification config plumbing precedent: specs 00152 / 00153 added `verification.testScope` and `verification.affectedTestCommand` through the same `DEFAULT_CONFIG` / `DEFAULT_SCHEMA` / schema copies / `config_spec.md` / `loadProjectConfig` path this issue reuses.

## Part 2 — For the implementing agent

### Evidence (verified in this repository, 2026-12-15)

- `skills/sdw-batch/scripts/batch_queue.cjs` lines 30-31: `const TURBO_AC_LIMIT = 15;` and `const TURBO_FILE_LIMIT = 6;`. The only use is the `auto` fits check in `resolveBatchTurboDecision` at line 157 (`acCount <= TURBO_AC_LIMIT && targetFileCount <= TURBO_FILE_LIMIT`). The decision is persisted per item as `modeDecision` before delegation (lines 1329-1335) and finalized to `auto-fallback` after the run (lines 1354-1360).
- `skills/sdw-batch/scripts/batch_queue.cjs` local config reader: `turboBatch` presence and enum validation at lines 64-67, returned as `turboBatch` / `turboBatchPresent` at lines 76-77. The manifest `policy` snapshots them at lines 231-232 (creation) and 1550-1551 (dry-run plan); `batch_protocol.md` line 153 documents the snapshot rule. `batch_queue.cjs` does not require `sdw-config` today; it reads `.sdw/config.json` itself.
- `skills/sdw-run/scripts/sdw_run.cjs` lines 630-631: the same `TURBO_AC_LIMIT = 15` / `TURBO_FILE_LIMIT = 6`. Consumers: `turboGuardrailVerdict` (lines 704-706), the dry-run turbo plan (lines 1274-1276, message line 1348), the Step 3 guardrail block (lines 1991-2042: auto-fallback line 1997, unforced refusal line 1999, forced bypass warning lines 2009 and 2042), and the module exports at lines 5960-5961.
- Config plumbing pattern (`skills/sdw-config/scripts/sdw_config.cjs`): `turboBatch: 'off'` in `DEFAULT_CONFIG` (line 536), its JSON-schema entry in `DEFAULT_SCHEMA` (lines 799-804), and its validation block (lines 1429-1433) naming the key and allowed values. The same `turboBatch` schema entry exists in `.sdw/config.schema.json` (lines 268-273) and `skills/sdw-config/references/config.schema.json` (lines 268-273); `config_spec.md` carries the schema snippet (lines 167-172), the supported-properties row (line 338), and the default baseline (`"turboBatch": "off"`, line 395).
- `loadProjectConfig` (`sdw_run.cjs` line 1082) falls back only when `sdw-config` cannot be loaded: it reads raw JSON, resolves `{projectRoot}` strings, then merges `...resolved` over a literal default object (lines 1094-1137). `verification.testScope` / `affectedTestCommand` are in that literal (lines 1127-1131); `turboBatch` is not. The two limit keys follow the verification pattern.
- `.sdw/config.json` currently sets `"turboBatch": "auto"` and has no limit keys.
- Schema copies: only `.sdw/config.schema.json` and `skills/sdw-config/references/config.schema.json` are live. The copies under `.sdw/sandbox/run-00083-llm-sandbox1/repo/` are a sandbox clone and are not edited.

### Ordered steps

1. **Config surface.** In `skills/sdw-config/scripts/sdw_config.cjs`: add `turboGuardrailMaxAcs: 15` and `turboGuardrailMaxTargetFiles: 6` to `DEFAULT_CONFIG` as flat top-level siblings of `turboBatch`; add matching `DEFAULT_SCHEMA` entries (type integer, minimum 0, default, description naming the turbo size guardrail and both consumers); add a validation block next to the `turboBatch` block that rejects non-integer, negative, or non-number values with a message naming the key. Mirror both schema entries in `.sdw/config.schema.json` and `skills/sdw-config/references/config.schema.json`; update the schema snippet, supported-properties table, and default baseline in `skills/sdw-config/references/config_spec.md`; add the keys to `.sdw/config.json`; add both keys to the `loadProjectConfig` literal fallback in `sdw_run.cjs`.
   Done when: `node skills/sdw-config/scripts/sdw_config.cjs check` accepts the template config and rejects `-1`, `1.5`, and `"15"` for each key, naming the offending key.

2. **Shared resolution path.** Replace both constant pairs with one resolution: the defaults live once (in `sdw-config`), `sdw_run.cjs` reads the merged config values, and `batch_queue.cjs` resolves the same values from its local reader without a third copy (require the `sdw-config` defaults / validator from `batch_queue.cjs`, or import the shared constants; the module boundary is the implementer's choice as long as no second default literal exists). Keep the resolved values available to every call site listed in Evidence.
   Done when: `grep -rn "TURBO_AC_LIMIT\|TURBO_FILE_LIMIT" skills/` returns no hardcoded `15` / `6` default pair, and a config with absent keys resolves to 15 / 6 in both consumers.

3. **Batch consumer.** In `batch_queue.cjs`: resolve and validate the limits in the local reader; snapshot them into the manifest `policy` at creation (and the dry-run policy) beside `turboBatch` / `turboBatchPresent`; use them in the `auto` fits check; record them in each item's `modeDecision` next to `acCount` / `targetFileCount`, including the post-run finalization spreads; keep the status rendering readable.
   Done when: a manifest created with configured limits shows them in `policy`, each item's `modeDecision` carries the applied limits, and resume after a mid-batch config edit keeps the snapshotted values.

4. **Run consumer.** In `sdw_run.cjs`: `turboGuardrailVerdict` returns the resolved `acLimit` / `targetFileLimit`; the dry-run preliminary verdict, the Step 3 auto-fallback, unforced refusal message, forced bypass warning (`bypassedWarning`), and Step 3 output record the resolved limits; the remedy message names the configured values. Keep `state.mode` turbo locking untouched.
   Done when: with 20 / 4 configured, a 16-AC specification no longer refuses, a 21-AC one refuses with "limit 20" in the message, and a forced item records "20" / "4" in the bypassed warning.

5. **Documentation.** Update `skills/sdw-batch/SKILL.md` (line 37 turbo selection sentence), `skills/sdw-batch/references/batch_protocol.md` (lines 152-154), the `skills/sdw-run` turbo documentation (`SKILL.md` line 62 and the turbo section of its references), `FEATURES.md`, and `docs/index.html` copy; regenerate the skills-data island with `node scripts/build-site.cjs` and run the site tests.
   Done when: no document still states the limits are fixed at 15 / 6 without mentioning the config keys, `node scripts/build-site.cjs` leaves the island consistent, and `node --test tests/sdw_site.test.cjs tests/sdw_site_interactions.test.cjs` passes.

6. **Tests.** Extend `tests/sdw_batch_turbo.test.cjs` (defaults, configured limits, invalid values, snapshot/resume, legacy-manifest resume), `tests/sdw_run_turbo.test.cjs` (defaults, configured limits, refusal message, forced bypass), and the config schema tests (`tests/sdw_config.test.cjs`, `tests/sdw_config_defaults.test.cjs`) for defaults and validation.
   Done when: the new cases fail against the hardcoded constants and pass after the change, and `npm test` is green.

Exact files and symbols: `skills/sdw-batch/scripts/batch_queue.cjs` (`TURBO_AC_LIMIT`, `TURBO_FILE_LIMIT`, `resolveBatchTurboDecision`, manifest `policy` creation, `modeDecision` finalization, status rendering); `skills/sdw-run/scripts/sdw_run.cjs` (`TURBO_AC_LIMIT`, `TURBO_FILE_LIMIT`, `turboGuardrailVerdict`, dry-run `turboPlan`, the Step 3 guardrail block, module exports, `loadProjectConfig`); `skills/sdw-config/scripts/sdw_config.cjs` (`DEFAULT_CONFIG`, `DEFAULT_SCHEMA`, validation); `skills/sdw-config/references/config.schema.json`; `.sdw/config.schema.json`; `skills/sdw-config/references/config_spec.md`; `.sdw/config.json`; `skills/sdw-batch/SKILL.md`; `skills/sdw-batch/references/batch_protocol.md`; `skills/sdw-run/SKILL.md`; `FEATURES.md`; `docs/index.html`; `tests/sdw_batch_turbo.test.cjs`; `tests/sdw_run_turbo.test.cjs`; `tests/sdw_config.test.cjs`; `tests/sdw_config_defaults.test.cjs`.

## Acceptance Criteria

One criterion per issue checklist item, in source order.

- AC1: The system shall resolve absent `turboGuardrailMaxAcs` and `turboGuardrailMaxTargetFiles` to 15 and 6, so batch `auto` and single-run `--turbo` keep today's behavior.
- AC2: When `turboGuardrailMaxAcs` and `turboGuardrailMaxTargetFiles` are configured, the system shall delegate batch `auto` items within the configured limits to turbo, fall back to full beyond them, and refuse unforced single-run `--turbo` beyond them with a remedy message naming the configured values.
- AC3: While a forced turbo path is active (`turboBatch: on`, batch `--turbo`, or `--turbo-forced`), the system shall bypass the guardrail and record the counts and configured limits as a bypassed warning.
- AC4: If a guardrail limit is not a non-negative integer, then the system shall fail `sdw-config check` and batch start with an error naming the offending key and delegate nothing.
- AC5: While a batch runs from a manifest, the system shall apply the limits snapshotted at creation, ignore mid-batch config edits, and resume legacy manifests without the fields on the 15 / 6 defaults.
- AC6: The system shall record the resolved limits in each item's `modeDecision` and in run state beside the recorded AC and target-file counts.
- AC7: When the guardrail limits become configurable, the system shall document them in `skills/sdw-batch/SKILL.md`, `skills/sdw-batch/references/batch_protocol.md`, the `skills/sdw-run` turbo docs, `FEATURES.md`, and `docs/index.html` with the skills-data island regenerated by `node scripts/build-site.cjs`.
- AC8: The system shall cover defaults, configured limits, invalid values, snapshot/resume, and legacy-manifest resume in `tests/sdw_batch_turbo.test.cjs`, `tests/sdw_run_turbo.test.cjs`, and the config schema tests.

## Invariants & Edge Cases

- Producers: `.sdw/config.json` (human-edited source), `DEFAULT_CONFIG` / `DEFAULT_SCHEMA` in `skills/sdw-config/scripts/sdw_config.cjs` (default authority), the local reader in `batch_queue.cjs` (manifest `policy` and per-item `modeDecision`), and `loadProjectConfig` in `sdw_run.cjs` (fallback literal and merged config handed to the Step 3 guardrail, dry-run plan, and run-state records).
- Consumers: `resolveBatchTurboDecision` in `batch_queue.cjs` (batch `auto` selection, `on` / CLI forcing), `turboGuardrailVerdict` and its Step 3 callers in `sdw_run.cjs` (auto-fallback, unforced refusal, forced bypassed warning), the dry-run preliminary verdict, `sdw-config check` validation, the batch status renderer, and the documentation listed in AC7.
- Ordering keys: the manifest `policy` snapshot taken at batch creation is authoritative for the life of the batch; the CLI `--turbo` switch outranks the snapshot, and the snapshot outranks live config. Each item's `modeDecision` is written before delegation and reused verbatim on resume, then finalized with post-run counts. No timestamp or mtime participates; the creation-time snapshot is the only ordering boundary. Run-state limit values are historical records of the Step 3 decision, not inputs to a resumed run, because `state.mode` is locked.
- Legacy data: a manifest `policy` without the new fields resumes on 15 / 6; a `.sdw/config.json` without the keys resolves to 15 / 6; a run state without recorded limit fields stays readable because no schema requires them. Legacy values are never rewritten into old manifests.
- Multi-attempt and failure-after-success: a turbo item that exceeds the guardrail at Step 3 finalizes `modeDecision` to `auto-fallback` and continues full; a resumed item keeps the recorded decision and never recomputes from edited config; a config edit mid-batch applies to the next batch only; a failed run followed by resume reuses the manifest snapshot; an invalid config aborts batch start before any delegation; a failed `sdw-config check` mutates nothing.

### Negative scenarios

- `turboGuardrailMaxAcs: -1` (or `turboGuardrailMaxTargetFiles: -1`): expect `sdw-config check` to exit non-zero naming the key, and batch start to fail closed naming the key with nothing delegated.
- `turboGuardrailMaxAcs: 1.5`: expect the same rejection, naming the key as a non-integer.
- `turboGuardrailMaxAcs: "15"` (string): expect the same rejection, naming the key as the wrong type.
- `turboGuardrailMaxAcs: 0`: expect the documented zero policy to apply (allowed means no `auto` item fits and unforced `--turbo` refuses; clamped means the resolved value is 1), with a test pinning the chosen behavior.
- Invalid limit plus batch `--turbo`: expect batch start to still fail closed naming the key, because the forced switch does not bypass config validation.
- Legacy manifest plus edited config: expect resume to keep the snapshotted limits rather than the edited ones.

### Validation

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00159-us-232-feat-config-make-turbo-size-guar.md` exits 0.
- `node skills/sdw-config/scripts/sdw_config.cjs check` passes on the template config and fails on the negative fixtures above.
- `node --test tests/sdw_batch_turbo.test.cjs tests/sdw_run_turbo.test.cjs tests/sdw_config.test.cjs tests/sdw_config_defaults.test.cjs` passes.
- `npm test` passes (full suite).
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor` exits 0.
- `node scripts/build-site.cjs` then `node --test tests/sdw_site.test.cjs tests/sdw_site_interactions.test.cjs` passes after the docs update.

## Memory Reconciliation

- Consulted: `node skills/sdw-memory/scripts/sdw_memory.cjs query "232 turbo guardrail configurable limits" --backend auto` returned 0 memory-trap hints, 0 spec-memo hints, 3 constitution hints (`area-sdw-run.md` and `area-general.md` product constitution), and 2 history hits (turbo task prompts from runs 00140 and 00143). No trap record matched the guardrail limits.
- Fixed by this spec: n/a because no consulted trap describes the hardcoded guardrail limits.
- Not fixed: n/a because no consulted trap is in scope; the constitution and history hits are context, not defects this specification changes.

<!-- Decision Gate: [state_persistence] -> (Recommended) Persist to .sdw/state/{runId}.state.json -->
```
