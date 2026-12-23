# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00206-us-331-feat-sdw-monitor-add-read-only-r
- **Run ID:** run-1798017120153-00206-us-331-feat-sdw-monitor-
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-23T09:12:16.228Z

## Decision Gaps & Resolutions

Clean check: all decision dimensions covered. No gaps required resolution.

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 4
- **Gaps Resolved:** 0

## Technical Blueprint

- **Architectural Approach:** **Goal:** Extend `sdw-retro` to ingest captured `sdw-monitor` `.ndjson` error-event logs passed explicitly via `--events <path>` or configured via `retro.events`, surfacing grouped transient error and skill-anomaly signals in retrospective reports without weakening host-log exclusions or adding auto-discovery.
- **Test Plan:** Unconfigured `retro.cjs run` with a `.jsonl` host session log and an unreferenced `.sdw/state/monitor-events/foo.ndjson` present: reads neither file.
- **Target Files:**
  - `skills/sdw-retro/scripts/retro.cjs`
  - `.sdw/config.schema.json`
  - `.sdw/config.json`
  - `skills/sdw-retro/SKILL.md`
  - `skills/sdw-retro/references/retro_protocol.md`
  - `skills/sdw-config/references/config.schema.json`
  - `skills/sdw-config/references/config_spec.md`
  - `skills/sdw-config/scripts/sdw_config.cjs`
  - `tests/sdw_retro_events.test.cjs`
  - `skills/sdw-memory/scripts/sdw_memory.cjs`
  - `skills/sdw-retro/scripts/validate_candidates.cjs`
  - `tests/sdw_retro.test.cjs`
  - `tests/sdw_config_defaults.test.cjs`
  - `skills/sdw-rules/scripts/sdw_rules.cjs`
  - `.sdw/state/monitor-events/foo.ndjson`
  - `skills/sdw-spec/scripts/validate_spec.cjs`
  - `.sdw/specs/constitution/area-sdw-run.md`

## Refined Spec Snapshot

```markdown
---
id: "331"
slug: 00206-us-331-feat-sdw-monitor-add-read-only-r
title: "feat(sdw-retro,sdw-config): ingest explicit --events and retro.events monitor logs (closes #331)"
source: github
sourceIssue: 331
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/331
type: feature
status: ready-to-implement
specDate: 2026-12-23
---
# feat(sdw-retro,sdw-config): ingest explicit --events and retro.events monitor logs (closes #331)

**Goal:** Extend `sdw-retro` to ingest captured `sdw-monitor` `.ndjson` error-event logs passed explicitly via `--events <path>` or configured via `retro.events`, surfacing grouped transient error and skill-anomaly signals in retrospective reports without weakening host-log exclusions or adding auto-discovery.

**Why:** Even after sibling spec `00205` captures transient failures and superseded `state.errors` entries into append-only `.ndjson` logs, `skills/sdw-retro/scripts/retro.cjs` currently reads only surviving run state, declared artifacts, and explicitly named transcripts (`--transcript` / `retro.transcripts`). Moreover, `.sdw/config.schema.json` sets `additionalProperties: false` on `retro` and omits `retro.events`. This final slice of issue #331 completes the loop and carries `sourceIssue: 331` so `#331` closes only after `00204`, `00205`, and `00206` have all landed.

**User-visible change:** Operators can pass repeatable `--events <path>` to `retro.cjs run` or list explicit paths (supporting `{projectRoot}`) in `retro.events` inside `.sdw/config.json`. Retrospective reports (`<runId>.retro.md` and `<runId>.retro.json`) emit deterministic grouped captured-error signals citing path and line numbers only, keeping host transcripts excluded and keeping `sdw-retro` advisory.

**Scope:** Adding repeatable `--events <path>` and `readConfiguredEvents(root)` to `skills/sdw-retro/scripts/retro.cjs` (keeping `HOST_LOG_PATTERNS` intact with zero auto-discovery of `{stateDir}/monitor-events/`), grouped signal emission with secret-safe line-ref citations, updating `skills/sdw-retro/SKILL.md` and `skills/sdw-retro/references/retro_protocol.md`, publishing `retro.events` across `.sdw/config.schema.json`, `skills/sdw-config/references/config.schema.json`, `skills/sdw-config/references/config_spec.md`, `skills/sdw-config/scripts/sdw_config.cjs` (`DEFAULT_CONFIG` and `DEFAULT_SCHEMA`), and `.sdw/config.json`, plus unit tests in `tests/sdw_retro_events.test.cjs`.

**Out of scope:**
- Auto-discovering or implicitly scanning `{stateDir}/monitor-events/*.ndjson` without explicit `--events` or `retro.events`.
- Weakening `HOST_LOG_PATTERNS` (`/\.(jsonl|chat|transcript)$/i`) for unconfigured host session logs.
- Read-only `sdw-monitor` core and `sdw-router` wiring (owned by sibling spec `00204`).
- `--capture-errors`, `error_event_emitter.cjs`, and cross-skill error hooks (owned by sibling spec `00205`).
- Silently auto-editing `skills/` or auto-filing GitHub issues from `sdw-retro`, or adding runtime npm dependencies.

**Human-owned decisions:** Use explicit `--events <path>` and `retro.events` only (no auto-discovery); publish `retro.events` in both `config.schema.json` copies, `config_spec.md`, `sdw_config.cjs`, and `.sdw/config.json` (default `[]`); reuse `redactHistorySecrets` from `skills/sdw-memory/scripts/sdw_memory.cjs` fail-open if any event summary field is referenced; keep `sdw-retro` advisory; carry `sourceIssue: 331` on this final spec only so issue #331 closes after `00204` and `00205` land; set `status: awaiting-approval`.

## Implementation Plan

### Design Intent

This spec modifies `skills/sdw-retro/` and the `retro` config contract in `sdw-config`/`.sdw/` following the exact explicit-opt-in precedent established for `retro.transcripts` (specs `00045` and `00165`). No implicit filesystem scanning is introduced, and unconfigured host logs stay excluded.

### Prior Work Sweep

- `skills/sdw-retro/scripts/retro.cjs`: `USAGE` (line 27), `HOST_LOG_PATTERNS` (lines 59-63, including `/\.(jsonl|chat|transcript)$/i` at line 62), `readConfiguredTranscripts` (line 375), `collectSignals` (line 657), and `parseArgs` (line 1146, `--transcript` handling lines 1177-1196).
- `skills/sdw-retro/scripts/validate_candidates.cjs`: enforces severity/category/evidence contracts and rejects direct `skills/` edits with `skills-requires-spec`.
- `.sdw/config.schema.json` (line 166) and `skills/sdw-config/references/config.schema.json` (line 166): both define `retro.transcripts` under `additionalProperties: false`.
- `skills/sdw-config/references/config_spec.md` (line 80), `skills/sdw-config/scripts/sdw_config.cjs` (`DEFAULT_CONFIG` line 588, `DEFAULT_SCHEMA` line 1059), and `.sdw/config.json` (line 311): mirror `retro.transcripts: []`.
- `skills/sdw-memory/scripts/sdw_memory.cjs`: exports `redactHistorySecrets`.
- Archived `.sdw/specs/00021-sdw-monitor-telemetry.md`: unrelated earlier `telemetry.jsonl` proposal.
- Prerequisite sibling specs: `00204-sdw-monitor-readonly-core-and-router` and `00205-sdw-monitor-error-event-capture-hooks` (both `source: local`, no `sourceIssue` so only this PR closes issue #331).

### Ordered Steps

1. **Publish `retro.events` in schema, defaults, and docs**
   Add `events` (array of strings, default `[]`, supporting `{projectRoot}` token, empty by default with no auto-discovery) next to `transcripts` in `.sdw/config.schema.json` (line 166), `skills/sdw-config/references/config.schema.json` (line 166), `skills/sdw-config/references/config_spec.md` (line 80), `skills/sdw-config/scripts/sdw_config.cjs` (`DEFAULT_CONFIG` line 588 and `DEFAULT_SCHEMA` line 1059), and `.sdw/config.json` (line 311).
   - Done when: `node skills/sdw-config/scripts/sdw_config.cjs check` exits `0` and both `config.schema.json` copies remain identical for `retro.events`.

2. **Add explicit `--events` and `readConfiguredEvents` in `skills/sdw-retro/scripts/retro.cjs`**
   Update `USAGE` (line 27) and `parseArgs` (line 1146) to accept repeatable `--events <path>` / `--events=<path>` (rejecting empty values with exit `1`). Add `readConfiguredEvents(root)` mirroring `readConfiguredTranscripts(root)` (line 375). Keep `HOST_LOG_PATTERNS` (lines 59-63) unchanged and perform zero directory discovery under `{stateDir}/monitor-events/`. Resolve `{projectRoot}` and keep relative paths inside the project root. Read each declared `.ndjson` file line by line, skipping malformed lines with a structured warning signal rather than aborting `retro.cjs run`.
   - Done when: `retro.cjs run` ingests only explicitly named `--events` / `retro.events` paths and continues to exclude unconfigured host logs.

3. **Emit grouped captured-error signals and update `sdw-retro` documentation**
   Extend `collectSignals` (line 657) and report serialization to group ingested `.ndjson` events by `skill`, `category`, `step`, `runId`, and `count`, citing capture path and 1-based line numbers only (never dumping raw secret values or unredacted message bodies; apply fail-open `redactHistorySecrets` from `skills/sdw-memory/scripts/sdw_memory.cjs` if any summary text is emitted). Keep `sdw-retro` strictly advisory (`validate_candidates.cjs` still rejects direct `skills/` edits and nothing auto-files GitHub issues). Update `skills/sdw-retro/SKILL.md` and `skills/sdw-retro/references/retro_protocol.md` to document `--events <path>` and `retro.events`.
   - Done when: `retro.cjs run --run-id <id> --events <capture.ndjson>` surfaces grouped error/anomaly signals in `<runId>.retro.md` and `<runId>.retro.json` even when `state.errors` is empty.

4. **Add unit tests in `tests/sdw_retro_events.test.cjs`**
   Cover repeatable `--events`, `retro.events` config loading with `{projectRoot}`, grouped signal output in `.retro.md`/`.retro.json` for runs with empty `state.errors`, malformed `.ndjson` line tolerance, missing/unreadable `--events` path reporting without failing retro, zero auto-discovery of `{stateDir}/monitor-events/*.ndjson`, unchanged exclusion of unconfigured `.jsonl` host logs, secret-safe path/line citations, empty `--events` CLI rejection, and `retro.events` schema consistency across both schema copies and `sdw_config.cjs`.
   - Done when: `node --test tests/sdw_retro_events.test.cjs`, `node --test tests/sdw_retro.test.cjs`, `node --test tests/sdw_config_defaults.test.cjs`, and `node skills/sdw-rules/scripts/sdw_rules.cjs doctor` all exit `0`.

### Exact Files

- `skills/sdw-retro/scripts/retro.cjs`
- `skills/sdw-retro/SKILL.md`
- `skills/sdw-retro/references/retro_protocol.md`
- `.sdw/config.schema.json`
- `skills/sdw-config/references/config.schema.json`
- `skills/sdw-config/references/config_spec.md`
- `skills/sdw-config/scripts/sdw_config.cjs`
- `.sdw/config.json`
- `tests/sdw_retro_events.test.cjs`

### Acceptance Criteria

- AC1: When `sdw-retro run` receives `--events <path>` or `retro.events` entries, the system shall ingest only those explicitly declared `.ndjson` files and perform no auto-discovery of `{stateDir}/monitor-events/`.
- AC2: While no `--events` flag and no `retro.events` config entries are supplied, the system shall leave unconfigured host logs matching `HOST_LOG_PATTERNS` excluded and unread.
- AC3: When declared event logs contain captured error records, the system shall emit grouped signals by `skill`, `category`, `step`, `runId`, and `count` in `<runId>.retro.md` and `<runId>.retro.json` even when `state.errors` is empty.
- AC4: The system shall cite only capture file paths and line numbers for ingested events and redact any emitted summary text via `redactHistorySecrets` (or omit raw payload bodies) so secrets never leak into retro reports.
- AC5: If `--events` is passed with an empty value, then the system shall reject the invocation with exit code `1`.
- AC6: If a declared `--events` file is unreadable or contains malformed `.ndjson` lines, then the system shall report a structured warning signal without failing the retrospective command.
- AC7: The system shall define `retro.events` (default `[]`) consistently in `.sdw/config.schema.json`, `skills/sdw-config/references/config.schema.json`, `skills/sdw-config/references/config_spec.md`, `skills/sdw-config/scripts/sdw_config.cjs`, and `.sdw/config.json`.

## Invariants & Edge Cases

- Explicit-only invariant: `sdw-retro` never scans `{stateDir}/monitor-events/` implicitly; ingestion requires `--events <path>` or `retro.events`.
- Host-log exclusion invariant: `HOST_LOG_PATTERNS` (including `/\.(jsonl|chat|transcript)$/i`) remains intact for unconfigured files.
- Advisory invariant: `sdw-retro` emits grouped friction signals and candidate context only; it never auto-edits `skills/` or auto-files GitHub issues.
- Secret safety invariant: reports cite path and line numbers only and never emit raw token/key values from event payloads.
- Config parity invariant: `.sdw/config.schema.json`, `skills/sdw-config/references/config.schema.json`, `skills/sdw-config/scripts/sdw_config.cjs`, and `.sdw/config.json` must agree on `retro.events: []`.
- Legacy config tolerance: existing `.sdw/config.json` files omitting `retro.events` read cleanly as `[]`.
- Producers/consumers: consumes `.ndjson` files produced by sibling spec `00205` (`error_event_emitter.cjs` and `sdw-monitor --capture-errors`); outputs `<runId>.retro.md` and `<runId>.retro.json`.
- Ordering keys: grouped signals sort deterministically by `count` descending, then `skill`, `category`, `step`, and `runId` ascending; line citations sort ascending.
- Multi-attempt / failure-after-success sequences: multiple captured events for the same `(skill, category, step, runId)` increment `count` and retain all line-number references even when later steps cleared `state.errors` or a failure occurred after Step 8 completed.

### Negative scenarios

- Unconfigured `retro.cjs run` with a `.jsonl` host session log and an unreferenced `.sdw/state/monitor-events/foo.ndjson` present: reads neither file.
- `retro.cjs run --events ""`: exits `1` with `missing value for --events`.
- Declared `--events` path missing or containing corrupt JSON lines: emits a warning signal and completes with exit `0`.
- Captured event containing `GITHUB_TOKEN=ghp_...` or `Bearer ...`: secret never appears in `<runId>.retro.md` or `<runId>.retro.json`.

### Validation Commands

- `node --test tests/sdw_retro_events.test.cjs`
- `node --test tests/sdw_retro.test.cjs`
- `node --test tests/sdw_config_defaults.test.cjs`
- `node skills/sdw-config/scripts/sdw_config.cjs check`
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00206-us-331-feat-sdw-monitor-add-read-only-r.md`

## Memory Reconciliation

- Consulted: `memo bootstrap` (`node-supported-range-ge-22-20-no-upper-bound`, `dual-layer-spec-legacy-compat`, `llmconfig-mid-session-changes-honored-next-dispatch`, `llmconfig-unavailable-model-fallback-current-session`); `sdw-memory query` returned `.sdw/specs/constitution/area-sdw-run.md`, `ship-pr-needs-gh-json-checks`, and history artifacts; verified `retro.cjs` lines 27, 59-63, 375, 657, 1146-1196, both `config.schema.json` copies (spec `00165` pattern), and `redactHistorySecrets` export in `sdw_memory.cjs`.
- Fixed by this spec: n/a because this spec is in `awaiting-approval` authoring state and has not changed repository code.
- Not fixed: n/a because no existing defect is remediated by authoring this specification.
```

## Already-Satisfied Advisory

Non-blocking signals that this pending specification may already be satisfied by earlier work:

- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Current state sdw-run executes exactly one specification through an eight-step, state-backed pipeline, from ingestion and refinement through implementation, scoring, delivery, review, and pull-request shipping. Step 1 resolves the project root, creates isolated run state under .sdw/state/{runId}.state.json , activates
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Prefix Feature --- --- 00001 SDW Implement Orchestrator Skill 00004 Rename sdw-implement to sdw-orch (sdw-orchestrator) 00005 SDW Orchestrator Multi-Spec Batch Execution 00010 SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees 00013 SDW Orchestrator Refinement Step & Pre-
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-general.md] area:general: Current state general collects cross-cutting execution controls that no single sdw- skill token owns: branching, specification metadata, test discipline, quality evaluation, harness dispatch, and model configuration. Branching is configuration-driven: presets and lanes model trunk-based, Git Flow, and environment-lane
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-general.md] area:general: Prefix Feature --- --- 00027 LLM-Judge Conformance Scoring 00040 SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync 00041 Versioned spec files for creation, editing, and drift repair 00042 Reduce repeated full test suite runs during task implementation 00063 Orchestrator checkpoint commits
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-retro.md] area:sdw-retro: Current state sdw-retro reviews one completed sdw-run run after delivery, reporting deterministic friction signals and evidence-bound improvement candidates from run state, step artifacts, and named transcripts. When retro.enabled is true , sdw-run runs the retrospective automatically and records the outcome in state.r
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-retro.md] area:sdw-retro: Prefix Feature --- --- 00045 Automatic Retrospective After Delivery and Operational-Slip Detection 00047 Host-Aware Session Transcript Discovery and Context Fallback for Retrospectives 00048 Transcript Signal Precision — Command Shape and Repeated Invocation Matching 00049 Agent-Agnostic Transcript Discovery — Environm
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-scm.md] area:scm: Current state scm is the explicit source-control surface: one configured provider drives GitHub or Azure DevOps operations, repository automation runs through GitHub Actions, and imported tracker items close through the delivering pull request. scmProvider in .sdw/config.json selects the active provider ( github or azu
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-scm.md] area:scm: Prefix Feature --- --- 00011 GitHub Actions Integration — CI, Agentic Code Review, and Skills Distribution 00012 SCM Provider Selection — Explicit GitHub/Azure DevOps Routing with Safe Disable 00051 issue linkage: imported SCM issues close automatically when the implementing pull request references the source item id 0
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-ship-pr.md] area:sdw-ship-pr: Current state sdw-ship-pr owns the delivery tail: pre-PR verification gates, branch publishing, pull-request creation or reuse, check polling, review-thread convergence, and merge handoff. It runs standalone or as the sdw-run Step 8 delegate, carrying the active run id and specification slug into its gates and evidence
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-ship-pr.md] area:sdw-ship-pr: Prefix Feature --- --- 00024 SDW Ship PR Skill — Standalone Delivery, SCM Submission, and Review Convergence 00050 sdw-ship-pr native pre-PR enforcement: gate shipping on run-state evidence and discovered consumer prepare obligations 00059 SDW Review Thread Fidelity — Full Thread Content in list-threads and the Fixer I
