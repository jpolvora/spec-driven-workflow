# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00180-us-280-fix-sdw-ship-pr-observe-existing
- **Run ID:** run-1797491560962-00180-us-280-fix-sdw-ship-pr-o
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-17T07:12:50.719Z

## Harness Reload

- **Previous Slug:** 00181-us-281-fix-sdw-spec-emit-the-invariants
- **Changed Files:**
  - `skills/sdw-spec/scripts/spec_creator.cjs`
- **At Head:** 006120737d4919fb8819d23984e1176f329edabf

## Decision Gaps & Resolutions

| Dimension | Question | Resolution | Source |
|---|---|---|---|
| state_persistence | Where should session state be persisted across runs? | (Recommended) Persist to .sdw/state/{runId}.state.json | Recommended default |

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 3
- **Gaps Resolved:** 1

## Technical Blueprint

- **Architectural Approach:** Re-running `sdw-ship-pr` (directly or via `sdw-run` Step 8 resume) for a spec whose pull request already exists shall observe that PR state first and exit cleanly when it is already merged, instead of failing in `createPullRequest` after redundant gate work.
- **Test Plan:** Branch with a CLOSED (unmerged) PR: expect existing behavior, not a false merged exit.
- **Target Files:**
  - `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs`
  - `skills/sdw-ship-pr/references/ship_protocol.md`
  - `skills/sdw-batch/scripts/batch_queue.cjs`
  - `tests/sdw_ship_pr.test.cjs`
  - `tests/sdw_ship_pr_merge_settle.test.cjs`
  - `skills/sdw-spec/scripts/validate_spec.cjs`
  - `.sdw/specs/constitution/area-sdw-run.md`

## Refined Spec Snapshot

```markdown
---
id: "280"
slug: 00180-us-280-fix-sdw-ship-pr-observe-existing
title: "fix(sdw-ship-pr): observe existing PR state before pre-PR gates so resume after merge exits cleanly"
source: github
sourceIssue: 280
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/280
type: feature
status: draft
specDate: 2026-12-17
---

# fix(sdw-ship-pr): observe existing PR state before pre-PR gates so resume after merge exits cleanly

### Goal

Re-running `sdw-ship-pr` (directly or via `sdw-run` Step 8 resume) for a spec whose pull request already exists shall observe that PR state first and exit cleanly when it is already merged, instead of failing in `createPullRequest` after redundant gate work.

### Why

During batch `batch-1797409623403` item 6 (spec 00166), ship-pr ran its pre-PR verification gates before any PR-state read, and its PR reuse lookup only finds OPEN pull requests. On resume after PR #274 had already merged, it failed with `GraphQL: No commits between develop and feature/00166-us-246-spec-template-full-title-on-top (createPullRequest)` because the merged branch has no new commits. The host had to close the item through the batch `awaiting_merge` reconciliation path (observe MERGED, sync develop, no re-execution) instead of ship-pr exiting cleanly.

### User-visible change

- `sdw-ship-pr` on a branch whose PR is already MERGED reports the merged PR and succeeds without running redundant gates or attempting `createPullRequest`.
- Resume-after-merge no longer needs the manifest reconciliation workaround for ship-pr itself.

### Scope

Reading existing PR state at ship start (all states) before pre-PR gates, and the already-merged early exit including run-state recording.

### Out of scope

Changing gate definitions, open-PR reuse behavior, or merge automation policy.

### Human-owned decisions

No open human-owned decision; CLOSED-unmerged PR handling stays on the existing path unless refinement decides otherwise.

## Implementation Plan

### Prior Work Sweep

Reviewed `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs` pipeline order (Step 1/2 gates around line 1548 before Step 3 PR reuse around line 1948; `findActivePullRequest` open-only semantics; `createPullRequest` failure verbatim above), `skills/sdw-ship-pr/references/ship_protocol.md`, and the batch `awaiting_merge` reconciliation in `skills/sdw-batch/scripts/batch_queue.cjs`. No tracker item covers merged-PR early exit in ship-pr (searched for the verbatim GraphQL error).

### Evidence (verified in this repository, 2026-12-16)

- Ship order: verification gates execute before any PR-state read; reuse lookup matches only OPEN PRs.
- Resume of spec 00166 after PR #274 merged failed with the verbatim GraphQL error above; workaround was batch-level `awaiting_merge` reconciliation observing MERGED PR #274.
- The batch manifest reconciliation path proves the desired end state (observe MERGED, sync, advance) already exists one layer up.

### Ordered steps

1. **Read existing PR state before pre-PR gates.** At ship start (after branch/base resolution), query PRs for head into base in all states; when a MERGED PR exists for the exact head, record it and exit success with the merged PR identity (still honoring run-state recording when `--run-id` is supplied).
   Done when: a fixture with a merged PR exits 0 without create calls and reports the PR number/URL.

2. **Keep open-PR reuse and fresh-create behavior unchanged.** OPEN PR reuse, dry-run reporting, and gate enforcement for branches without PRs stay as they are.
   Done when: existing `sdw_ship_pr` suites pass, including dry-run and convergence fixtures.

### Exact files and symbols

`skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs` (pipeline order, `findActivePullRequest`-equivalent lookup, Step 3 create/reuse), `skills/sdw-ship-pr/references/ship_protocol.md`, `tests/sdw_ship_pr.test.cjs`, `tests/sdw_ship_pr_merge_settle.test.cjs`.

### Acceptance Criteria

- AC1: When a MERGED pull request already exists for the head branch into the base branch, the system shall report that PR and complete successfully without attempting `createPullRequest`.
- AC2: When no pull request exists for the head branch, the system shall run the existing pre-PR gates and create/reuse flow unchanged.
- AC3: When `--run-id` is supplied on the already-merged path, the system shall persist the merged PR identity in run state (Step 8 output) as on the normal delivery path.

## Invariants & Edge Cases

- Producers: SCM provider PR lookup (`gh`/`az` adapters) produces PR state; ship pipeline consumes it before gates.
- Consumers: `sdw-run` Step 8 resume, direct `sdw-ship-pr` CLI, batch delegation waiting on ship exit codes.
- Ordering: PR-state read happens after head/base resolution and before gate execution; dry-run still performs no remote mutation and reports the merged PR.
- Legacy data: closed-unmerged PRs are not treated as merged; behavior for CLOSED without merge stays on the existing path.
- Multi-attempt and failure-after-success sequences: a ship re-run after its PR merged resolves head/base first, observes the MERGED PR, and exits 0 without re-running gates or calling `createPullRequest` (idempotent resume); the current defect is a failure after gates pass but `createPullRequest` fails because the merged branch has no new commits, which this spec removes; a CLOSED-unmerged PR keeps the existing path on every attempt.

### Negative scenarios

- Branch with a CLOSED (unmerged) PR: expect existing behavior, not a false merged exit.
- Resume with `--run-id` whose run state is missing: expect the existing fail-closed run-state check, not a silent success.

### Validation

- `node --test tests/sdw_ship_pr.test.cjs tests/sdw_ship_pr_merge_settle.test.cjs` passes under Node 22.
- `npm test` passes with 0 failures.
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/<issue-slug>.md` exits 0 and prints `PASS` for the imported specification.

## Memory Reconciliation

- Consulted: `memo bootstrap` returned active decisions (`llmconfig-unavailable-model-fallback-current-session`, `dual-layer-spec-legacy-compat`, `branch-deletion-never-touches-long-lived-branches`, `refine-model-subq-savant-adequate`) and no active traps, and `sdw_memory query "00180 ship-pr merged PR early exit" --backend auto` returned 5 hints: the trap `ship-pr-needs-gh-json-checks` (ship-pr review polling needs gh >= 2.60), the constitution file `.sdw/specs/constitution/area-sdw-run.md`, and run-state history for specs 00175 and 00108; none cover observing an already-merged PR before gates.
- Fixed by this spec: n/a because no consulted trap describes the merged-PR resume failure in `sdw-ship-pr`.
- Not fixed: `ship-pr-needs-gh-json-checks` (ship-pr review polling needs gh >= 2.60) because this spec does not change review polling or its gh version requirement.

<!-- Decision Gate: [state_persistence] -> (Recommended) Persist to .sdw/state/{runId}.state.json -->
```

## Already-Satisfied Advisory

Non-blocking signals that this pending specification may already be satisfied by earlier work:

- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Current state sdw-run executes exactly one specification through an eight-step, state-backed pipeline, from ingestion and refinement through implementation, scoring, delivery, review, and pull-request shipping. Step 1 resolves the project root, creates isolated run state under .sdw/state/{runId}.state.json , activates
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Prefix Feature --- --- 00001 SDW Implement Orchestrator Skill 00004 Rename sdw-implement to sdw-orch (sdw-orchestrator) 00005 SDW Orchestrator Multi-Spec Batch Execution 00010 SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees 00013 SDW Orchestrator Refinement Step & Pre-
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-general.md] area:general: Current state general collects cross-cutting execution controls that no single sdw- skill token owns: branching, specification metadata, test discipline, quality evaluation, harness dispatch, and model configuration. Branching is configuration-driven: presets and lanes model trunk-based, Git Flow, and environment-lane
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-general.md] area:general: Prefix Feature --- --- 00027 LLM-Judge Conformance Scoring 00040 SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync 00041 Versioned spec files for creation, editing, and drift repair 00042 Reduce repeated full test suite runs during task implementation 00063 Orchestrator checkpoint commits
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-batch.md] area:sdw-batch: Current state sdw-batch coordinates a queue of specifications by delegating each item to sdw-run as an independent single-specification run; the batch only queues, waits, and records outcomes. run <specPath...> validates every specification path before creating anything, then writes the queue manifest at .sdw/state/bat
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-batch.md] area:sdw-batch: Prefix Feature --- --- 00039 SDW Batch Skill — Multi-Spec Queue Delegating to Single sdw-orch Runs 00046 Unattended Batch Retro Follow-Up — Queued Specs From Retrospective Candidates 00095 fix: sdw-batch shall await pull-request convergence and merge before starting the next queued spec 00107 Retro RETRO-001: sdw-batch
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-ship-pr.md] area:sdw-ship-pr: Current state sdw-ship-pr owns the delivery tail: pre-PR verification gates, branch publishing, pull-request creation or reuse, check polling, review-thread convergence, and merge handoff. It runs standalone or as the sdw-run Step 8 delegate, carrying the active run id and specification slug into its gates and evidence
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-ship-pr.md] area:sdw-ship-pr: Prefix Feature --- --- 00024 SDW Ship PR Skill — Standalone Delivery, SCM Submission, and Review Convergence 00050 sdw-ship-pr native pre-PR enforcement: gate shipping on run-state evidence and discovered consumer prepare obligations 00059 SDW Review Thread Fidelity — Full Thread Content in list-threads and the Fixer I
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-retro.md] area:sdw-retro: Current state sdw-retro reviews one completed sdw-run run after delivery, reporting deterministic friction signals and evidence-bound improvement candidates from run state, step artifacts, and named transcripts. When retro.enabled is true , sdw-run runs the retrospective automatically and records the outcome in state.r
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-retro.md] area:sdw-retro: Prefix Feature --- --- 00045 Automatic Retrospective After Delivery and Operational-Slip Detection 00047 Host-Aware Session Transcript Discovery and Context Fallback for Retrospectives 00048 Transcript Signal Precision — Command Shape and Repeated Invocation Matching 00049 Agent-Agnostic Transcript Discovery — Environm
