# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00184-us-288-fix-sdw-run-sdw-config-detect-ll
- **Run ID:** run-1797522375994-00184-us-288-fix-sdw-run-sdw-c
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-17T15:46:30.561Z

## Harness Reload

- **Previous Slug:** 00183-us-287-fix-sdw-run-turbo-runs-persist-r
- **Changed Files:**
  - `skills/sdw-run/scripts/evidence_validator.cjs`
  - `skills/sdw-run/scripts/sdw_run.cjs`
- **At Head:** 007e21880f4968fdd4f48727fb475233b0501413

## Decision Gaps & Resolutions

| Dimension | Question | Resolution | Source |
|---|---|---|---|
| state_persistence | Where should session state be persisted across runs? | (Recommended) Persist to .sdw/state/{runId}.state.json | Recommended default |

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 3
- **Gaps Resolved:** 1

## Technical Blueprint

- **Architectural Approach:** Every dispatch shall resolve its role model and effort from `.sdw/config.json` as it reads at dispatch start, so changing `llmConfig` mid-session applies cleanly from the next dispatch of that role.
- **Test Plan:** Config file becomes invalid JSON mid-session: expect the existing fail-closed config load error at the next dispatch, with no silent reuse of a stale snapshot.
- **Target Files:**
  - `.sdw/config.json`
  - `skills/sdw-run/scripts/sdw_run.cjs`
  - `skills/sdw-run/scripts/score_evaluator.cjs`
  - `skills/sdw-run/scripts/review_evaluator.cjs`
  - `skills/sdw-batch/scripts/batch_queue.cjs`
  - `skills/sdw-run/references/orchestrator_protocol.md`
  - `tests/sdw_run_turbo.test.cjs`
  - `tests/sdw_run_runtime.test.cjs`
  - `tests/sdw_run_scoring.test.cjs`
  - `skills/sdw-spec/scripts/validate_spec.cjs`

## Refined Spec Snapshot

```markdown
---
id: "288"
slug: 00184-us-288-fix-sdw-run-sdw-config-detect-ll
title: "fix(sdw-run,sdw-config): resolve llmConfig at each dispatch so mid-session model changes apply to the next dispatch"
source: github
sourceIssue: 288
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/288
type: feature
status: draft
specDate: 2026-12-17
---

# fix(sdw-run,sdw-config): resolve llmConfig at each dispatch so mid-session model changes apply to the next dispatch

### Goal

Every dispatch shall resolve its role model and effort from `.sdw/config.json` as it reads at dispatch start, so changing `llmConfig` mid-session applies cleanly from the next dispatch of that role.

### Why

Maintainer decision (2026-12-17): changing `llmConfig` mid-session is expected behavior, used to try different models at any time. This supersedes the earlier framing of mid-session changes as drift to refuse. The observed episodes behind that framing (batch `batch-1797489296767` item 1, where `test`/`reviewer`/`fixer` values and the subagent default effort changed during the session, and similar earlier episodes) are exactly such mid-session changes surfacing. Dispatch sites today load config at command entry (`loadProjectConfig` call sites in `skills/sdw-run/scripts/sdw_run.cjs`) and pass that one object through loops inside a single invocation, so a loop or host session can keep honoring entry-time values instead of the newest config for the role being dispatched next.

### User-visible change

- Editing `.sdw/config.json` mid-session takes effect at the next dispatch for that role, with no restart, refusal, or restore step.
- Each dispatch envelope names the model and effort resolved from the config as it read at that dispatch start.

### Scope

Per-dispatch `llmConfig` resolution for every dispatching role (implementation, test, judge, reviewer, fixer, ship, refine): the dispatch reads the current config at its start, long-lived loops re-resolve per round, and batch delegation between items re-reads config for the next item.

### Out of scope

Refusing, restoring, or snapshot-gating mid-session config changes (superseded by the maintainer decision above). The batch manifest policy snapshot for turbo guardrail limits stays as designed; only model resolution follows the newest config.

### Human-owned decisions

Decided 2026-12-17 by the maintainer: mid-session `llmConfig` changes are allowed and expected at any time, and the next dispatch honors the most recent config for the role being dispatched. No open human-owned decision remains.

## Implementation Plan

### Prior Work Sweep

Reviewed `loadProjectConfig` call sites and envelope construction in `skills/sdw-run/scripts/sdw_run.cjs` (judge resolution via `scoreEvaluator.resolveJudgeConfig` at lines 2965 and 6176 from the passed-in config, fixer envelope at line 6413), the in-repo config writers (`sdw_config.cjs:2541` sync fills missing keys only; `sdw_doctor.cjs:550` is its smoke scaffold), and the earlier #288 draft, which this body supersedes. No run-state `llmConfig` snapshot override exists today; the stale-capture risk sits in config objects loaded once per CLI invocation and reused across rounds inside that invocation, plus host sessions that cache values between dispatches.

### Evidence (verified in this repository, 2026-12-17)

- Maintainer decision recorded in this issue update: mid-session `llmConfig` changes are expected to try different models anytime.
- Dispatch entry points load config once per invocation (`loadProjectConfig` at the run, dispatch, score, review, and fixer sites) and pass `config.llmConfig` into judge and fixer envelopes; rounds inside one invocation share that entry-time object.
- Mid-session changes were observed twice (batch `batch-1797489296767` item 1 diff preserved by the host; refine sessions for specs 00183-00185), confirming changes arrive while runs and loops are live.

### Ordered steps

1. **Resolve llmConfig at every dispatch.** Each dispatch (implementation, test, judge, reviewer, fixer, ship, refine) reads the current `.sdw/config.json` at its start; loops that dispatch multiple rounds inside one invocation, notably the Step 7 review/fix loop, re-resolve per round instead of reusing the entry-time config object.
   Done when: a fixture that mutates a role value between two rounds inside one invocation shows the second dispatch envelope carrying the new model and effort.

2. **Keep batch and host delegation current between items.** Batch delegation for the next item and host subagent spawns resolve from the config as it reads at that delegation; turbo policy snapshot behavior in the manifest stays unchanged.
   Done when: a batch fixture with a config change between items dispatches the next item under the new implement model while its recorded turbo policy snapshot is unchanged.

### Exact files and symbols

`skills/sdw-run/scripts/sdw_run.cjs` (`loadProjectConfig` sites, Step 4 dispatch, Step 7 review loop, `cmdTaskFinish`, score submit), `skills/sdw-run/scripts/score_evaluator.cjs` (`resolveJudgeConfig`), `skills/sdw-run/scripts/review_evaluator.cjs` (fixer/reviewer envelopes), `skills/sdw-batch/scripts/batch_queue.cjs` (delegation), `skills/sdw-run/references/orchestrator_protocol.md` (host dispatch contract), `tests/sdw_run_turbo.test.cjs`, `tests/sdw_run_runtime.test.cjs`, `tests/sdw_run_scoring.test.cjs`.

### Acceptance Criteria

- AC1: When `llmConfig` for a role changes mid-session before a dispatch for that role, the system shall dispatch that role with the newest model and effort from `.sdw/config.json` as it reads at dispatch start.
- AC2: When a dispatch is in flight and `llmConfig` changes, the system shall keep the in-flight dispatch model and apply the change from the next dispatch.
- AC3: When `llmConfig` is unchanged, the system shall resolve every role exactly as it does today.
- AC4: When the newest configured model for a role is unavailable at dispatch, the system shall apply the existing fallback to the current session model.

## Invariants & Edge Cases

- Producers: the operator or host tooling edits `.sdw/config.json` mid-session; config loading produces the parsed `llmConfig` each dispatch reads.
- Consumers: per-role dispatch envelopes (implementation, test, judge, reviewer, fixer, ship, refine) and the host spawns that follow them.
- Ordering keys: dispatch start per role is the ordering key; later dispatches see newer config, earlier and in-flight dispatches keep their resolved values. Completed steps are never re-dispatched under newer models retroactively.
- Legacy data: run states and batch manifests written before this change keep their recorded dispatch results; turbo guardrail policy snapshots in manifests keep their creation-time values by design.
- Multi-attempt and failure-after-success sequences: resume after a failure dispatches remaining steps under the config as it reads at resume; a failed dispatch attempt does not pin its model for the retry if the config changed between attempts.

### Negative scenarios

- Config file becomes invalid JSON mid-session: expect the existing fail-closed config load error at the next dispatch, with no silent reuse of a stale snapshot.
- Config changes during a long subagent execution: expect that subagent to finish on its dispatch-time model and the next dispatch to use the new values.

### Validation

- `node --test tests/sdw_run_turbo.test.cjs tests/sdw_run_runtime.test.cjs tests/sdw_run_scoring.test.cjs` passes under Node 22.
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/<issue-slug>.md` exits 0 and prints `PASS` for the imported specification.
- `npm test` passes with 0 failures.

## Memory Reconciliation

- Consulted: `memo bootstrap` returned active decisions including `llmconfig-unavailable-model-fallback-current-session`; the stored trap `llmconfig-drift-during-run-unowned-writer` was retrieved directly and describes the mid-session change episodes behind the earlier framing.
- Fixed by this spec: trap `llmconfig-drift-during-run-unowned-writer`, revised by the maintainer decision of 2026-12-17: mid-session `llmConfig` changes are expected when trying different models, and per-dispatch resolution replaces the manual preserve-and-restore workaround.
- Not fixed: decision `llmconfig-unavailable-model-fallback-current-session` is consulted and relied on by AC4, but this spec does not change that fallback behavior.

<!-- Decision Gate: [state_persistence] -> (Recommended) Persist to .sdw/state/{runId}.state.json -->
```

## Already-Satisfied Advisory

Non-blocking signals that this pending specification may already be satisfied by earlier work:

- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-general.md] area:general: Current state general collects cross-cutting execution controls that no single sdw- skill token owns: branching, specification metadata, test discipline, quality evaluation, harness dispatch, and model configuration. Branching is configuration-driven: presets and lanes model trunk-based, Git Flow, and environment-lane
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-general.md] area:general: Prefix Feature --- --- 00027 LLM-Judge Conformance Scoring 00040 SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync 00041 Versioned spec files for creation, editing, and drift repair 00042 Reduce repeated full test suite runs during task implementation 00063 Orchestrator checkpoint commits
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Current state sdw-run executes exactly one specification through an eight-step, state-backed pipeline, from ingestion and refinement through implementation, scoring, delivery, review, and pull-request shipping. Step 1 resolves the project root, creates isolated run state under .sdw/state/{runId}.state.json , activates
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Prefix Feature --- --- 00001 SDW Implement Orchestrator Skill 00004 Rename sdw-implement to sdw-orch (sdw-orchestrator) 00005 SDW Orchestrator Multi-Spec Batch Execution 00010 SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees 00013 SDW Orchestrator Refinement Step & Pre-
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: Current state sdw-spec owns the specification lifecycle: authoring, validation, registry synchronization, status transitions, import, archival, and drift repair. init bootstraps {specsDir}/index.specs.md ; list shows registered specifications with statuses and validation health; sync reconciles the registry against on-
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: Prefix Feature --- --- 00002 SDW Spec Management Skill 00038 SDW Spec Drift Repair 00077 Bugfix Specification Type and Router Intent Support 00082 sdw-spec: index.specs.md round-trip corrupts rows when a spec title contains a pipe (parse ignores escaped pipes) 00131 sdw-spec import: synthesized acceptance criteria are
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-ship-pr.md] area:sdw-ship-pr: Current state sdw-ship-pr owns the delivery tail: pre-PR verification gates, branch publishing, pull-request creation or reuse, check polling, review-thread convergence, and merge handoff. It runs standalone or as the sdw-run Step 8 delegate, carrying the active run id and specification slug into its gates and evidence
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-ship-pr.md] area:sdw-ship-pr: Prefix Feature --- --- 00024 SDW Ship PR Skill — Standalone Delivery, SCM Submission, and Review Convergence 00050 sdw-ship-pr native pre-PR enforcement: gate shipping on run-state evidence and discovered consumer prepare obligations 00059 SDW Review Thread Fidelity — Full Thread Content in list-threads and the Fixer I
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-scm.md] area:scm: Current state scm is the explicit source-control surface: one configured provider drives GitHub or Azure DevOps operations, repository automation runs through GitHub Actions, and imported tracker items close through the delivering pull request. scmProvider in .sdw/config.json selects the active provider ( github or azu
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-scm.md] area:scm: Prefix Feature --- --- 00011 GitHub Actions Integration — CI, Agentic Code Review, and Skills Distribution 00012 SCM Provider Selection — Explicit GitHub/Azure DevOps Routing with Safe Disable 00051 issue linkage: imported SCM issues close automatically when the implementing pull request references the source item id 0
