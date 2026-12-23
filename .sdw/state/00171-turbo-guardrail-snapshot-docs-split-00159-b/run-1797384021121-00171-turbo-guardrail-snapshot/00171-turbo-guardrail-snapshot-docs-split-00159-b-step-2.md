# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00171-turbo-guardrail-snapshot-docs-split-00159-b
- **Run ID:** run-1797384021121-00171-turbo-guardrail-snapshot
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-16T01:20:22.124Z

## Harness Reload

- **Previous Slug:** 00170-turbo-guardrail-resolution-split-00159-a
- **Changed Files:**
  - `skills/sdw-batch/scripts/batch_queue.cjs`
  - `skills/sdw-config/references/config.schema.json`
  - `skills/sdw-config/references/config_spec.md`
  - `skills/sdw-config/scripts/sdw_config.cjs`
  - `skills/sdw-run/scripts/sdw_run.cjs`
- **At Head:** 47075a99ca3ee43478ba2a1d8366503466f56a09

## Decision Gaps & Resolutions

Clean check: all decision dimensions covered. No gaps required resolution.

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 4
- **Gaps Resolved:** 0

## Technical Blueprint

- **Architectural Approach:** Make the turbo size guardrail limits durable and observable once they are configurable: a batch snapshots the resolved limits in its manifest, each item's `modeDecision` and the Step 3 run state record the limits actually applied, mid-batch config edits cannot change an in-flight batch, legacy manifests and run states keep working on the 15 / 6 defaults, and documentation plus tests state the new contract.
- **Test Plan:** Legacy manifest without limit fields plus an edited config: expect resume to keep the 15 / 6 defaults, not the edited values.
- **Target Files:**
  - `skills/sdw-batch/SKILL.md`
  - `skills/sdw-batch/references/batch_protocol.md`
  - `skills/sdw-batch/scripts/batch_queue.cjs`
  - `skills/sdw-run/scripts/sdw_run.cjs`
  - `scripts/build-site.cjs`
  - `tests/sdw_config.test.cjs`
  - `tests/sdw_config_defaults.test.cjs`
  - `skills/sdw-config/scripts/sdw_config.cjs`
  - `skills/sdw-config/references/config_spec.md`
  - `.sdw/config.json`
  - `skills/sdw-run/SKILL.md`
  - `skills/sdw-run/references/orchestrator_protocol.md`
  - `docs/index.html`
  - `tests/sdw_batch_turbo.test.cjs`
  - `tests/sdw_run_turbo.test.cjs`
  - `tests/sdw_site.test.cjs`
  - `tests/sdw_site_interactions.test.cjs`
  - `skills/sdw-spec/scripts/validate_spec.cjs`
  - `.sdw/specs/00171-turbo-guardrail-snapshot-docs-split-00159-b.md`
  - `skills/sdw-rules/scripts/sdw_rules.cjs`
  - `skills/sdw-memory/scripts/sdw_memory.cjs`

## Refined Spec Snapshot

```markdown
---
id: null
slug: 00171-turbo-guardrail-snapshot-docs-split-00159-b
title: "configurable turbo guardrail limits: manifest snapshot, run-state recording, docs and tests (split 00159-b of issue 232)"
source: local
type: feature
status: draft
specDate: 2026-12-15
---

# Specification — configurable turbo guardrail limits: manifest snapshot, run-state recording, docs and tests (split 00159-b of issue 232)

## Part 1 — For humans

### Goal

Make the turbo size guardrail limits durable and observable once they are configurable: a batch snapshots the resolved limits in its manifest, each item's `modeDecision` and the Step 3 run state record the limits actually applied, mid-batch config edits cannot change an in-flight batch, legacy manifests and run states keep working on the 15 / 6 defaults, and documentation plus tests state the new contract.

### Why

The parent specification (00159, issue #232) makes `turboGuardrailMaxAcs` and `turboGuardrailMaxTargetFiles` configurable. Configurability alone is not enough: a batch manifest is long-lived, so a config edit while it runs would silently change the guardrail for later items unless the resolved limits are snapshotted at creation; a run state that records only AC and target-file counts cannot explain which limit produced a refusal or a bypassed warning; and no consumer can trust the feature while the docs still say the limits are fixed and the tests only exercise constants. This split closes those gaps without re-opening the config or resolution work.

### User-visible change

- The batch manifest `policy` carries the resolved guardrail limits, and resume uses that snapshot instead of a later config edit; legacy manifests without the fields resume on 15 / 6.
- Each item's `modeDecision` shows the applied limits beside its AC and target-file counts, including the post-run `auto-fallback` finalization.
- The Step 3 run state records the applied limits for pass, auto-fallback, unforced refusal, and forced bypass outcomes, so a warning or refusal is explainable after the fact.
- `skills/sdw-batch/SKILL.md`, `skills/sdw-batch/references/batch_protocol.md`, the `skills/sdw-run` turbo documentation, `FEATURES.md`, and the generated site describe the configurable limits, their defaults, and the snapshot rule.
- Batch, run, and site tests pin the snapshot, the mid-batch edit immunity, the legacy resume, the recorded limits, and the documented claims.

### Scope

In scope, split from parent specification 00159 as its AC5-AC8 (renumbered AC1-AC4 in Part 2 with an explicit parent mapping): the manifest `policy` snapshot and dry-run policy in `skills/sdw-batch/scripts/batch_queue.cjs`; per-item `modeDecision` limits before delegation and after the post-run finalization; legacy-manifest resume on defaults; the Step 3 run-state limit records in `skills/sdw-run/scripts/sdw_run.cjs`; the turbo documentation surfaces named by parent AC7; the island regeneration through `node scripts/build-site.cjs`; and the batch, run, and site test coverage named by parent AC8.

**Dependency (pinned):** companion specification 00170-a covers parent AC1-AC4 (config keys, shared resolution path, validation, enforcement). It must land first. This split consumes its resolved limits and adds persistence, recording, documentation, and tests; resolution and the default literals stay owned by 00170-a.

**Split assignment (Step 3 proposal b):** parent AC5-AC8 only, renumbered locally AC1-AC4. Deviation from the proposal's file lists: the `-b` proposal named `validate_spec.cjs`, `sdw_rules.cjs`, `sdw_memory.cjs`, and this specification file itself; those entries are named-file noise in the parent's exact-files list and are excluded because this split owns none of them. Conversely, the `-a` proposal listed the batch documentation files; parent AC7 assigns them here, so `skills/sdw-batch/SKILL.md` and `skills/sdw-batch/references/batch_protocol.md` are in this split.

### Out of scope

| Feature | Reason |
|---------|--------|
| Config keys, defaults, schema, validation, shared resolution path, and enforcement messages (parent AC1-AC4) | Companion specification 00170-a owns them; this split consumes the resolved limits as read-only inputs. |
| Changing the 15 / 6 defaults or deciding the zero-value policy | Companion 00170-a decides and documents zero handling; this split records whatever it resolves without re-deciding it. |
| Per-spec or per-item limit overrides, and CLI flags for the limits | Config-only; batch `--turbo` remains the override switch. |
| Renaming `turboBatch` or re-tuning the guardrail heuristic | Its `auto` / `on` / `off` contract and the target-file definition are unchanged. |
| Config-schema default/validation unit tests (`tests/sdw_config.test.cjs`, `tests/sdw_config_defaults.test.cjs`) | Companion 00170-a owns the config surface; this split tests downstream consumption in batch and run suites. |
| Reworking the turbo short path, the mode lock, or the evidence-completeness gate | Spec 00142 / 00143 behavior stays intact; only recording and documentation change here. |

### Human-owned decisions

- The limits are recorded verbatim wherever they are applied; this split adds no clamping and no second policy. If companion 00170-a allows `0`, the manifest and run state record `0` and the existing fits check naturally refuses everything.
- The creation-time manifest snapshot is authoritative for the life of the batch; the batch `--turbo` switch outranks it, and the snapshot outranks live config. No timestamp or mtime participates in ordering.
- Run-state limit fields are historical records of the Step 3 decision, not inputs to a resumed run, because `state.mode` is locked at creation.
- Documentation names both keys, their defaults, the snapshot rule, and the bypassed-warning behavior; the skills-data island is regenerated with `node scripts/build-site.cjs` and the island file is generated only by that script.

## Part 2 — For the implementing agent

### Dependency

Companion specification 00170-a (parent AC1-AC4) must land before this specification. It owns `turboGuardrailMaxAcs` / `turboGuardrailMaxTargetFiles` in `DEFAULT_CONFIG` / `DEFAULT_SCHEMA` and validation (`skills/sdw-config/scripts/sdw_config.cjs`), both `config.schema.json` copies, `skills/sdw-config/references/config_spec.md`, `.sdw/config.json`, the shared resolution path, and the refusal / bypassed-warning messages. Treat those surfaces as read-only inputs; consume the resolved `acLimit` / `targetFileLimit` and do not re-implement resolution or duplicate a default literal.

### Evidence (verified in this repository, 2026-12-15)

- `skills/sdw-batch/scripts/batch_queue.cjs` lines 30-31: `const TURBO_AC_LIMIT = 15;` and `const TURBO_FILE_LIMIT = 6;`. The only fits check is line 157 inside `resolveBatchTurboDecision` (lines 138-162), which reads the manifest snapshot at lines 140-142 (`policy.turboBatch`, `policy.turboBatchPresent`) and the CLI switch at line 154.
- `batch_queue.cjs` local config reader: `turboBatch` presence and enum validation at lines 64-67, returned as `turboBatch` / `turboBatchPresent` at lines 76-77. The manifest `policy` is created at lines 225-234 (`turboBatch` 231, `turboBatchPresent` 232, `turboCli` 233) and the dry-run policy at lines 1549-1553.
- `batch_queue.cjs` per-item persistence in `executeQueue`: `modeDecision` is computed once and written before delegation at lines 1329-1334, saved with the digest at lines 1341-1343, finalized after the run to `auto-fallback` at lines 1354-1356 or with post-run counts at lines 1357-1361. The status table renders it at lines 1652-1654.
- `skills/sdw-run/scripts/sdw_run.cjs` lines 630-631: the same `TURBO_AC_LIMIT = 15` / `TURBO_FILE_LIMIT = 6`. `turboGuardrailVerdict` (lines 713-715) already returns `acLimit` / `targetFileLimit`. The dry-run `turboPlan` records them at lines 1286-1293 (message line 1363).
- `sdw_run.cjs` Step 3 turbo block lines 2006-2066: auto-fallback writes `state.turboFallback = { acCount, targetFileCount, basis, at }` at line 2012 and logs at 2015; unforced refusal records the step output at line 2019 and logs at 2017; forced bypass logs at 2027 and records the Step 3 skipped output at lines 2053-2063 (`acCount` / `targetFileCount` 2056-2057, `guardrail` 2059, `bypassedWarning` 2060). Module exports at lines 6132-6134.
- Documentation surfaces named by parent AC7: `skills/sdw-batch/SKILL.md` line 37 ("at most 15 ACs and 6 named target files"); `skills/sdw-batch/references/batch_protocol.md` lines 152-154 (config, snapshot, per-item decision) and the manifest schema sample at line 46; `skills/sdw-run/SKILL.md` lines 60 and 62 (guardrail and batch interaction); `skills/sdw-run/references/orchestrator_protocol.md` lines 373-378 (turbo section); `FEATURES.md` line 149; `docs/index.html` turbo tab copy at lines 309-311 and the `--turbo` entry at lines 343-344, with the skills-data island at line 740 produced by `node scripts/build-site.cjs`.
- Tests: `tests/sdw_batch_turbo.test.cjs` already asserts the manifest snapshot (line 119), `modeDecision` mode (lines 120-121), auto-fallback finalization (lines 174-176), and mid-batch resume immunity (lines 182-214). `tests/sdw_run_turbo.test.cjs` asserts `turboGuardrailVerdict` (line 75), refusal messages (lines 148, 170), and the dry-run plan (lines 306, 310). `tests/sdw_site.test.cjs` and `tests/sdw_site_interactions.test.cjs` exercise the generated island and site copy; neither currently asserts a turbo-specific claim.

### Ordered steps

1. **Batch manifest snapshot, decision persistence, and legacy resume (parent AC5, part of parent AC6).** In `skills/sdw-batch/scripts/batch_queue.cjs`: read the two limits already resolved by the companion's shared path in the local reader (no second default literal); write them into the manifest `policy` at creation beside `turboBatch` / `turboBatchPresent` / `turboCli` (lines 225-234) and into the dry-run policy (lines 1549-1553); have `resolveBatchTurboDecision` read the snapshot, fall back to the defaults when a legacy manifest lacks the fields, and use the resolved values in the fits check (line 157); carry the applied limits in every `modeDecision` written before delegation (lines 1329-1334) and in both post-run finalization spreads (lines 1354-1361); keep the status rendering readable (lines 1652-1654).
   Done when: a manifest created under configured limits shows them in `policy`; each item's `modeDecision` carries the applied limits; a mid-batch config edit leaves a resumed batch on its snapshot; a legacy manifest without the fields resumes on 15 / 6; `node --test tests/sdw_batch_turbo.test.cjs` passes.

2. **Run-state recording (parent AC6).** In `skills/sdw-run/scripts/sdw_run.cjs` Step 3 turbo block: record the resolved `acLimit` / `targetFileLimit` in the Step 3 skipped output (lines 2053-2063) beside `acCount` / `targetFileCount` / `guardrail`, and in the auto-fallback `state.turboFallback` record (line 2012) and the refusal step output (line 2019) so every outcome is auditable; keep the log messages and `bypassedWarning` printing the resolved values (lines 2015, 2017, 2027, 2060); leave `state.mode` turbo locking untouched.
   Done when: a turbo run's state file shows `acLimit` / `targetFileLimit` beside the counts for pass, auto-fallback, refusal, and forced-bypass outcomes; legacy run states without the fields stay readable and resume; `node --test tests/sdw_run_turbo.test.cjs` passes.

3. **Documentation and site sync (parent AC7).** Update `skills/sdw-batch/SKILL.md` (line 37), `skills/sdw-batch/references/batch_protocol.md` (lines 152-154), `skills/sdw-run/SKILL.md` (lines 60 and 62) and the turbo section of `skills/sdw-run/references/orchestrator_protocol.md` (lines 373-378), `FEATURES.md` (line 149), and the turbo copy in `docs/index.html` (lines 309-311, 343-344); then regenerate the skills-data island with `node scripts/build-site.cjs` (never hand-edit it) and run the site tests.
   Done when: no document still states the limits as fixed at 15 / 6 without naming the config keys, defaults, snapshot rule, and bypassed warning; the island is consistent after regeneration; `node --test tests/sdw_site.test.cjs tests/sdw_site_interactions.test.cjs` passes.

4. **Tests (parent AC8).** Extend `tests/sdw_batch_turbo.test.cjs` (limits in `policy`, configured-limit `auto` selection, mid-batch edit immunity, legacy-manifest resume, limits in `modeDecision`, `auto-fallback` finalization keeping the limits) and `tests/sdw_run_turbo.test.cjs` (run-state `acLimit` / `targetFileLimit` for pass, refusal, and bypass; resolver defaults), and add site assertions for the documented keys in the site suite.
   Done when: the new cases fail against the hardcoded constants and pass after the change, and `npm test` is green.

Exact files and symbols: `skills/sdw-batch/scripts/batch_queue.cjs` (`TURBO_AC_LIMIT`, `TURBO_FILE_LIMIT`, `loadConfig`, `resolveBatchTurboDecision`, manifest `policy` creation and dry-run policy, `modeDecision` persistence and finalization, status rendering); `skills/sdw-run/scripts/sdw_run.cjs` (`turboGuardrailVerdict`, dry-run `turboPlan`, the Step 3 turbo block and its step output / `state.turboFallback`, module exports); `skills/sdw-batch/SKILL.md`; `skills/sdw-batch/references/batch_protocol.md`; `skills/sdw-run/SKILL.md`; `skills/sdw-run/references/orchestrator_protocol.md`; `FEATURES.md`; `docs/index.html` (island regenerated by `scripts/build-site.cjs`); `tests/sdw_batch_turbo.test.cjs`; `tests/sdw_run_turbo.test.cjs`; `tests/sdw_site.test.cjs`; `tests/sdw_site_interactions.test.cjs`.

## Acceptance Criteria

Parent AC5-AC8 of specification 00159 (issue #232), renumbered locally. Parent AC1-AC4 are delivered by companion 00170-a.

- AC1: While a batch runs from a manifest, the system shall apply the limits snapshotted at creation, ignore mid-batch config edits, and resume legacy manifests without the fields on the default limits.
- AC2: The system shall record the resolved limits in each item's `modeDecision` and in run state beside the recorded acceptance-criterion and target-file counts.
- AC3: When the guardrail limits become configurable, the system shall document them in `skills/sdw-batch/SKILL.md`, `skills/sdw-batch/references/batch_protocol.md`, the `skills/sdw-run` turbo docs, `FEATURES.md`, and `docs/index.html` with the skills-data island regenerated by `node scripts/build-site.cjs`.
- AC4: The system shall cover defaults, configured limits, invalid values, snapshot/resume, and legacy-manifest resume in `tests/sdw_batch_turbo.test.cjs`, `tests/sdw_run_turbo.test.cjs`, and the site tests.

Parent mapping (00159): AC1 ↔ parent AC5; AC2 ↔ parent AC6; AC3 ↔ parent AC7; AC4 ↔ parent AC8. Config-schema default and validation unit coverage (`tests/sdw_config.test.cjs`, `tests/sdw_config_defaults.test.cjs`) ships with companion 00170-a because it owns the config surface; the invalid-value cases here test downstream consumption (batch start fails closed, run consumption rejects).

## Invariants & Edge Cases

- Producers: the batch local reader in `batch_queue.cjs` (manifest `policy` snapshot and per-item `modeDecision`) and the Step 3 turbo block in `sdw_run.cjs` (step output and `state.turboFallback`). Companion 00170-a produces the resolved limit values; this split never produces a second default.
- Consumers: `resolveBatchTurboDecision` (batch `auto` selection and forced modes), the batch status renderer, the dry-run plan, the Step 3 guardrail branches (auto-fallback, unforced refusal, forced bypass), and the documentation listed in AC3.
- Ordering keys: the manifest `policy` snapshot taken at batch creation is authoritative for the life of the batch; the CLI `--turbo` switch outranks the snapshot, and the snapshot outranks live config. Each item's `modeDecision` is written before delegation and reused verbatim on resume, then finalized with post-run counts. No timestamp or mtime participates; the creation-time snapshot is the only ordering boundary. Run-state limit values are historical records of the Step 3 decision, not inputs to a resumed run, because `state.mode` is locked.
- Legacy data: a manifest `policy` without the limit fields resumes on 15 / 6; a run state without recorded limit fields stays readable because no schema requires them; legacy values are never rewritten into old manifests or states.
- Multi-attempt and failure-after-success: a turbo item that exceeds the guardrail at Step 3 finalizes `modeDecision` to `auto-fallback` and continues full; a resumed item keeps the recorded decision and never recomputes from edited config; a config edit mid-batch applies to the next batch only; a failed run followed by resume reuses the manifest snapshot and the recorded decision; the dry-run policy is a projection only and writes no manifest.

### Negative scenarios

- Legacy manifest without limit fields plus an edited config: expect resume to keep the 15 / 6 defaults, not the edited values.
- Manifest created with 20 / 4, then config edited to 5 / 1 mid-batch: expect the remaining items to keep 20 / 4.
- A resumed item that already has `modeDecision`: expect the recorded limits to be reused verbatim, never recomputed from live config.
- An `auto` item that exceeds the guardrail after Step 2: expect `modeDecision` finalized to `auto-fallback` with the applied limits retained, and the queue to continue full rather than halt.
- A run state written before this change (no `acLimit` / `targetFileLimit`): expect it to stay readable and resume without recomputation or rewrite.
- A document that still says "15 ACs and 6 files" without the config keys, or a hand-edited island: expect the docs/site assertion or the build-site consistency check to fail.
- Invalid configured limits: expect batch start to fail closed naming the key through companion 00170-a validation; this split asserts the failure surfaces but adds no validation of its own.

### Validation

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00171-turbo-guardrail-snapshot-docs-split-00159-b.md` exits 0.
- `node --test tests/sdw_batch_turbo.test.cjs tests/sdw_run_turbo.test.cjs` passes.
- `node scripts/build-site.cjs` then `node --test tests/sdw_site.test.cjs tests/sdw_site_interactions.test.cjs` passes after the docs update.
- `npm test` passes (full suite).
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor` exits 0.

## Memory Reconciliation

- Consulted: `node skills/sdw-memory/scripts/sdw_memory.cjs query "232 turbo guardrail snapshot manifest modeDecision" --backend auto` returned 5 hints: 0 memory-trap hints, 0 spec-memo hints, 3 constitution hints (`area-sdw-run.md` and `area-general.md` product constitution), and 2 history hits (the run 00159 Step 2 artifact and its `.state.json` under `.sdw/state/`). The memory-files backend reported `consult-skipped`. No trap record matched the guardrail limits, the manifest snapshot, or `modeDecision`.
- Fixed by this spec: n/a because no consulted trap describes a defect in the snapshot, recording, documentation, or test surfaces of this split.
- Not fixed: n/a because no consulted trap is in scope; the constitution and history hits are context for the area, not defects this specification changes.
```
