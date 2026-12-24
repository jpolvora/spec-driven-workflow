# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00216-us-342-feat-sdw-run-brainstorm-native-h
- **Run ID:** run-1798106870092-00216-us-342-feat-sdw-run-brai
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-24T10:08:39.434Z

## Harness Reload

- **Previous Slug:** 00217-us-341-enhance-sdw-spec-collision-free
- **Changed Files:**
  - `skills/sdw-spec/references/scm_contract.md`
  - `skills/sdw-spec/references/spec_standard.md`
  - `skills/sdw-spec/scripts/sdw_spec.cjs`
  - `skills/sdw-spec/scripts/spec_creator.cjs`
  - `skills/sdw-spec/scripts/spec_index.cjs`
  - `skills/sdw-spec/scripts/spec_sync.cjs`
  - `skills/sdw-spec/scripts/validate_spec.cjs`
- **At Head:** 04bbaa6244240aca6fa131adbdf44d73b2d3e53f

## Decision Gaps & Resolutions

Clean check: all decision dimensions covered. No gaps required resolution.

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 4
- **Gaps Resolved:** 0

## Technical Blueprint

- **Architectural Approach:** Goal: Verify whether the host agent harness session driving an sdw-run or sdw-batch can be asked, natively, for its current context-window usage and, when usage exceeds a threshold (proposed default: above 50%), be requested to compact its session before the workflow advances to the next step or the next batch specification. This specification is the local refinement of GitHub issue #342 and records a feasibility study; it authorizes no feature implementation until the maintainer approves a go decision.
- **Test Plan:** If the host reports percent above threshold but compaction is unavailable, then the workflow must proceed unblocked and record unknown-capability, not loop asking.
- **Target Files:**
  - `skills/sdw-spec/scripts/validate_spec.cjs`
  - `skills/sdw-rules/scripts/sdw_rules.cjs`

## Refined Spec Snapshot

```markdown
---
id: "342"
slug: 00216-us-342-feat-sdw-run-brainstorm-native-h
title: "feat(sdw-run): brainstorm native harness auto-compaction between workflow steps (agent-agnostic context check)"
source: github
sourceIssue: 342
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/342
type: feature
status: ready-to-implement
specDate: 2026-12-23
---
# feat(sdw-run): brainstorm native harness auto-compaction between workflow steps (agent-agnostic context check)

Goal: Verify whether the host agent harness session driving an sdw-run or sdw-batch can be asked, natively, for its current context-window usage and, when usage exceeds a threshold (proposed default: above 50%), be requested to compact its session before the workflow advances to the next step or the next batch specification. This specification is the local refinement of GitHub issue #342 and records a feasibility study; it authorizes no feature implementation until the maintainer approves a go decision.

Why: Long sdw-run and sdw-batch executions are driven by a single host agent session across many CLI invocations (dispatch pauses, judge and review loops, ship polling, batch item turnover). As that session accumulates transcripts, diffs, and tool output, context fills and quality/continuity degrade, yet today nothing checks context size at step boundaries: a 2026-12-23 grep of skills/sdw-run, skills/sdw-batch, and skills/sdw-config found no compaction or context-window handling at all (the judge diff byte cap in score_evaluator.cjs bounds prompt size, not host session context). Several harnesses offer native session compaction in their interactive UI (for example /compact in OpenCode and Antigravity), but whether that capability is programmatically queryable, and what it costs, is unverified per harness.

User-visible change (if adopted): Before the workflow advances (next sdw-run step, next dispatched task after a finish, or next sdw-batch item), the host is asked for a structured context report; when the report says usage is above the configured threshold and native compaction is available, the host compacts its own session first, then the workflow proceeds from on-disk run state exactly as a resume would. When the host cannot report, the workflow proceeds unblocked and records the check as unknown.

Scope: Feasibility verification across harnesses, mapping of step-advance checkpoints in sdw-run/sdw-batch, an agent-agnostic response contract for host self-report, a one-harness spike, guardrails (fail-open, once-per-crossing, recorded evidence), and a go/no-go feature spec draft. No vendor-specific compaction command may be hardcoded in product skills code.

Out of scope: Implementing or enabling the feature in production before the maintainer approves the go decision; changing judge diff caps, prompt templates, or transcript handling; adopting a vendor-specific compaction integration not backed by a documented harness API.

Human-owned decisions:
- Threshold: proposed default is context usage above 50 percent, configurable per project; decide whether the trigger is percent, absolute tokens, or host-reported bands.
- Mechanism: because the CLI subprocess cannot observe the host agent's session context, the viable agent-agnostic path is an LLM query with a strict response contract (the host answers from its own harness introspection); deterministic probing is acceptable only where a harness documents a real query API. Decide probe-first/contract-fallback versus contract-only.
- Failure mode: recommended fail-open (unknown or malformed host answer never blocks step advance, mirroring the non-blocking Step 2 advisory precedent); fail-closed would let a chatty metadata question stall delivery.
- Checkpoint placement: every sdw-run step advance plus every sdw-batch item boundary, or only expensive long-running points (judge dispatch, review loops, ship polling, batch turnover)?
- Cost/latency budget: one structured self-report per checkpoint is an extra host turn; decide the maximum checks per run/batch and the once-per-threshold-crossing rule.

## Implementation Plan

### Design Intent

Keep the deterministic CLI as the source of truth (run state on disk, resume anchors, step machine) and treat compaction purely as a host-session hygiene question asked at step boundaries through a strict, harness-agnostic response contract. The host agent is the only component that can know its context usage and its native compaction command, so the contract asks for exactly that and nothing vendor-specific is baked into skills code. Unknown answers degrade to proceed-and-record, never to blocked delivery. This feasibility specification delivers evidence and a go/no-go decision package, not an enabled production feature.

### Prior Work Sweep

- No existing handling: grep (2026-12-23) over skills/sdw-run, skills/sdw-batch, skills/sdw-config, and .sdw/config.json for compact/contextWindow/context window/contextPercent found no matches; the 120000-byte judge diff cap (skills/sdw-run/scripts/score_evaluator.cjs DIFF_BYTE_LIMIT at line 14) bounds judge prompts, not host sessions.
- Step-advance points exist today but are host-driven in subagent mode: `cmdRun` (skills/sdw-run/scripts/sdw_run.cjs:1703), task dispatch pause via `cmdTaskNext` (:5211), task completion via `cmdTaskFinish` (:5379), resume re-entry via `cmdResume` (:5923), Step 5 judge dispatch (starts around :3030) and Step 8 ship delegation; sdw-batch advances its item loop in `skills/sdw-batch/scripts/batch_queue.cjs:1371` with `runBatch` (:1756) and `resumeBatch` (:1802). Exact host-side vs CLI-side hooks must be mapped in step 2.
- Harness identity is already diagnosable deterministically (skills/sdw-run/scripts/harness_adapters.cjs `diagnoseHarness()`:171, spec 00133: session evidence first, then markers), but adapter identity does not imply context size or compaction capability.
- Precedent for non-blocking host signals: the Step 2 already-satisfied advisory in the orchestrator protocol is recorded and shown but never blocks, pauses, or changes exit codes; run state on disk plus `resume` already reconstructs execution after any interruption, including a compacted session.
- Native compaction existence (to verify, not asserted): interactive harnesses such as OpenCode and Antigravity expose user-invoked compaction (for example /compact); programmatic query/command APIs, availability to a subagent or CLI-spawned context, and token accounting APIs are unverified and harness-specific.

### Ordered Steps

1. **Survey harness capability with sources.** For each supported harness (at minimum opencode, antigravity/agy, claude, cursor, codex), record from official docs or `--help` output only: how context usage can be queried (if at all), whether compaction can be requested programmatically or only interactively, what invoking it does to the session, and whether a subagent/headless invocation can access it. Do not assert a capability without a cited source; mark unknowns unknown.
   Done when: a capability matrix exists with a source per cell (docs path, help command output, or explicit unknown), and no cell relies on vendor folklore.

2. **Map step-advance checkpoints.** Enumerate every point where sdw-run advances to a new step (run/resume re-entry, task finish to next dispatch boundary, Step 5 judge dispatch, Step 7 review rounds, Step 8 entry) and where sdw-batch advances to the next item (`batch_queue.cjs` item loop), classifying each as CLI-side (inside sdw_run.cjs/batch_queue.cjs) or host-side (between host CLI invocations). Do not place checks where the CLI cannot observe or influence the host session.
   Done when: each checkpoint lists its file/function anchor, its owner (CLI or host agent), and whether a pre-advance question is even possible there.

3. **Design the agent-agnostic response contract.** Define the strict host self-report (fields: `contextPercent` number 0-100 or null, `compactionAvailable` boolean, `nativeCompactionCommand` string or null, `recommendation` `proceed|compact_then_proceed|unknown`), its prompt template home (skills/sdw-run/templates/), validation rules, and fail-open handling of missing/malformed/unknown answers. Do not hardcode any vendor command string in skills code; commands come from the host answer or from explicit per-adapter config if a documented API exists.
   Done when: the contract validates sample answers including malformed ones, every malformed answer maps to proceed-and-record, and the template contains no harness-specific command.

4. **Spike on one harness end to end.** On the development host harness first, wire the contract at the mapped checkpoints behind a config gate (proposed keys: contextCompaction enabled/thresholdPercent, schema and defaults only if the spike proceeds), compact above threshold, and prove the run continues correctly from on-disk state (resume, next dispatch, step advance) after compaction. Do not enable the gate by default in the spike.
   Done when: spike evidence shows one real discovery cycle: check recorded, threshold crossed, compaction requested natively, workflow advanced, and the next step/spec proceeded from on-disk state with no lost run context.

5. **Prove guardrails with tests.** Cover unknown/malformed host answers proceeding unblocked, at-most-once compaction per threshold crossing per run, recording every check in run state (state.contextChecks) and batch manifest, and unchanged behavior when the feature is disabled or absent. Do not let a context check alter step exit codes, scores, or delivery gates.
   Done when: targeted tests pass for unknown, malformed, above-threshold, below-threshold, and disabled cases, and `npm test` passes.

6. **Draft the go/no-go feature spec from findings.** Convert the matrix, checkpoint map, contract, spike evidence, and guardrail test results into a draft specification (remote issue first; local spec only on maintainer go) deciding deterministic probes per adapter only where a documented API exists, contract-only elsewhere, plus config keys (enabled, thresholdPercent default 50, mode) with schema/defaults in both .sdw/config.schema.json copies and skills/sdw-config/references/config_spec.md if adopted. Do not draft implementation ACs for harnesses marked unknown in the matrix.
   Done when: the draft names per-harness mechanism (probe, contract, or unsupported), the config surface, and the fail-open rule, and authoring validation passes on the draft body.

Exact files and symbols: skills/sdw-run/scripts/sdw_run.cjs (`cmdRun`:1703, `cmdTaskNext`:5211, `cmdTaskFinish`:5379, `cmdResume`:5923, Step 5 judge dispatch, Step 7 review rounds, Step 8 entry); skills/sdw-batch/scripts/batch_queue.cjs (`runBatch`:1756, `resumeBatch`:1802, item loop:1371); skills/sdw-run/scripts/harness_adapters.cjs (`diagnoseHarness()`:171); skills/sdw-run/templates/ (new response-contract template if adopted); skills/sdw-config/scripts/sdw_config.cjs and .sdw/config.schema.json plus skills/sdw-config/references/config.schema.json (contextCompaction keys only in the go-decision implementation); skills/sdw-run/references/orchestrator_protocol.md (checkpoint and recording contract in the go-decision implementation).

### Acceptance Criteria

- AC1: The feasibility study shall produce a per-harness capability matrix covering opencode, antigravity/agy, claude, cursor, and codex, with each context-query, programmatic-compaction, session-effect, and headless/subagent cell citing an official documentation path, `--help` output, or explicit unknown.
- AC2: The feasibility study shall map every sdw-run step-advance checkpoint and sdw-batch item boundary to its file/function anchor, owner (CLI or host agent), and whether a pre-advance host query is possible.
- AC3: The response contract shall define and validate `contextPercent` (number 0-100 or null), `compactionAvailable` (boolean), `nativeCompactionCommand` (string or null), and `recommendation` (`proceed`, `compact_then_proceed`, or `unknown`), and shall map missing, malformed, or contradictory answers to proceed-and-record.
- AC4: When the one-harness spike crosses the configured threshold and native compaction is available, the spike shall record the check, request native compaction through the host response contract, and continue the workflow from on-disk run state through the existing resume contract without lost task, score, or delivery progress.
- AC5: While the spike gate is disabled or absent, the system shall preserve existing sdw-run and sdw-batch behavior, exit codes, scores, and delivery gates unchanged.
- AC6: The go/no-go feature draft shall name each harness's mechanism (documented-API probe, response contract, or unsupported), the proposed config surface and fail-open rule, and shall contain no vendor-specific compaction command hardcoded in product skills code.

## Invariants & Edge Cases

- Producers: the host agent (sole source of context usage and native compaction capability, via the response contract), sdw-run step transitions in sdw_run.cjs, the sdw-batch item loop in batch_queue.cjs, and (for this feasibility spec) the survey, spike evidence, and go/no-go draft authors.
- Consumers: the next workflow step or batch item, resume/re-entry paths, and maintainers auditing spike evidence and run state records.
- Ordering keys: checks run strictly before advance at a checkpoint; within one threshold crossing at most one compaction is requested; a post-compaction re-check gates further requests until usage measurably drops or the step changes.
- Legacy data: in the spike, run states without contextChecks remain valid; disabled or absent configuration behaves byte-identically to today (no checks, no prompt cost); sandbox and turbo runs keep their existing step semantics.
- Multi-attempt and failure-after-success sequences: a failed or refused compaction is recorded and the workflow proceeds (fail-open); resuming a compacted session must never re-dispatch completed tasks or rewind scored steps; repeated unknown answers never escalate into a block.

### Negative scenarios

- If the host reports percent above threshold but compaction is unavailable, then the workflow must proceed unblocked and record unknown-capability, not loop asking.
- If the host answer is malformed, missing fields, or self-contradictory, then validation must fail open to proceed-and-record instead of failing the step.
- If compaction is requested repeatedly within one step or crossing, then the at-most-once guard must fail verification.
- If a compacted session loses track of run/task identity, then resume-from-disk verification must fail (state files are the source of truth, transcript memory is not).
- If any vendor-specific compaction command string appears hardcoded under skills/, then the harness-agnostic check must fail.
- If a capability matrix cell lacks a cited source or explicit unknown, then the survey deliverable must fail review.
- If the go/no-go draft proposes a mechanism for a harness marked unknown in the matrix, then the draft must fail validation.

### Validation commands

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00216-us-342-feat-sdw-run-brainstorm-native-h.md`
- `node skills/sdw-rules/scripts/sdw_rules.cjs audit-spec .sdw/specs/00216-us-342-feat-sdw-run-brainstorm-native-h.md`
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`
- `npm test`
- `grep -rn "compact" skills/sdw-run/scripts skills/sdw-batch/scripts skills/sdw-config/scripts`

## Memory Reconciliation

- Consulted: `sdw-memory query "harness compaction context window step advance sdw-run sdw-batch"` returned no compaction-specific vault records (only unrelated traps `ship-pr-needs-gh-json-checks` and `sdw-spec-import-duplicate-ac-section`), the general and sdw-run constitution areas, and related run history; code grep (2026-12-23) confirmed no existing context/compaction handling; prior-work records confirm `diagnoseHarness()` in spec 00133 and the non-blocking Step 2 advisory precedent.
- Fixed by this spec: n/a because this is a feasibility specification that produces evidence and a go/no-go draft rather than shipping the feature.
- Not fixed: long-session context growth during sdw-run/sdw-batch remains unhandled until the go/no-go feature spec is approved and implemented.
```

## Already-Satisfied Advisory

Non-blocking signals that this pending specification may already be satisfied by earlier work:

- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-general.md] area:general: Current state general collects cross-cutting execution controls that no single sdw- skill token owns: branching, specification metadata, test discipline, quality evaluation, harness dispatch, and model configuration. Branching is configuration-driven: presets and lanes model trunk-based, Git Flow, and environment-lane
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-general.md] area:general: Prefix Feature --- --- 00027 LLM-Judge Conformance Scoring 00040 SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync 00041 Versioned spec files for creation, editing, and drift repair 00042 Reduce repeated full test suite runs during task implementation 00063 Orchestrator checkpoint commits
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Current state sdw-run executes exactly one specification through an eight-step, state-backed pipeline, from ingestion and refinement through implementation, scoring, delivery, review, and pull-request shipping. Step 1 resolves the project root, creates isolated run state under .sdw/state/{runId}.state.json , activates
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Prefix Feature --- --- 00001 SDW Implement Orchestrator Skill 00004 Rename sdw-implement to sdw-orch (sdw-orchestrator) 00005 SDW Orchestrator Multi-Spec Batch Execution 00010 SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees 00013 SDW Orchestrator Refinement Step & Pre-
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-scm.md] area:scm: Current state scm is the explicit source-control surface: one configured provider drives GitHub or Azure DevOps operations, repository automation runs through GitHub Actions, and imported tracker items close through the delivering pull request. scmProvider in .sdw/config.json selects the active provider ( github or azu
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-scm.md] area:scm: Prefix Feature --- --- 00011 GitHub Actions Integration — CI, Agentic Code Review, and Skills Distribution 00012 SCM Provider Selection — Explicit GitHub/Azure DevOps Routing with Safe Disable 00051 issue linkage: imported SCM issues close automatically when the implementing pull request references the source item id 0
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-ship-pr.md] area:sdw-ship-pr: Current state sdw-ship-pr owns the delivery tail: pre-PR verification gates, branch publishing, pull-request creation or reuse, check polling, review-thread convergence, and merge handoff. It runs standalone or as the sdw-run Step 8 delegate, carrying the active run id and specification slug into its gates and evidence
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-ship-pr.md] area:sdw-ship-pr: Prefix Feature --- --- 00024 SDW Ship PR Skill — Standalone Delivery, SCM Submission, and Review Convergence 00050 sdw-ship-pr native pre-PR enforcement: gate shipping on run-state evidence and discovered consumer prepare obligations 00059 SDW Review Thread Fidelity — Full Thread Content in list-threads and the Fixer I
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-retro.md] area:sdw-retro: Current state sdw-retro reviews one completed sdw-run run after delivery, reporting deterministic friction signals and evidence-bound improvement candidates from run state, step artifacts, and named transcripts. When retro.enabled is true , sdw-run runs the retrospective automatically and records the outcome in state.r
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-retro.md] area:sdw-retro: Prefix Feature --- --- 00045 Automatic Retrospective After Delivery and Operational-Slip Detection 00047 Host-Aware Session Transcript Discovery and Context Fallback for Retrospectives 00048 Transcript Signal Precision — Command Shape and Repeated Invocation Matching 00049 Agent-Agnostic Transcript Discovery — Environm
