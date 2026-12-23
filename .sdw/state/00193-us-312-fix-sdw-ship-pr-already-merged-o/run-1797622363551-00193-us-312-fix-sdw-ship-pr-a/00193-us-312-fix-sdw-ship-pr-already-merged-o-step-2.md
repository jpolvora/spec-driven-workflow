# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00193-us-312-fix-sdw-ship-pr-already-merged-o
- **Run ID:** run-1797622363551-00193-us-312-fix-sdw-ship-pr-a
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-18T19:32:50.255Z

## Decision Gaps & Resolutions

| Dimension | Question | Resolution | Source |
|---|---|---|---|
| state_persistence | Where should session state be persisted across runs? | (Recommended) Persist to .sdw/state/{runId}.state.json | Recommended default |

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 3
- **Gaps Resolved:** 1

## Technical Blueprint

- **Architectural Approach:** Re-running `sdw-ship-pr` for a head branch that carries both a historical merged pull request and a current open pull request into the same base converges the open pull request, so recurring lanes such as `develop` into `master` releases can be driven through the skill adapter end to end.
- **Test Plan:** Active-PR lookup throws: treated as no active observation and the existing catch fall-through sends the run through the gates, matching today failure posture.
- **Target Files:**
  - `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs`
  - `skills/sdw-spec/scripts/providers/github.cjs`
  - `skills/sdw-spec/scripts/providers/ado.cjs`
  - `tests/sdw_scm_provider.test.cjs`
  - `tests/sdw_ship_pr.test.cjs`
  - `tests/sdw_ship_pr_merge_settle.test.cjs`
  - `skills/sdw-spec/scripts/validate_spec.cjs`

## Refined Spec Snapshot

```markdown
---
id: "312"
slug: 00193-us-312-fix-sdw-ship-pr-already-merged-o
title: "fix(sdw-ship-pr): already-merged observation shadows an open PR on reused head branches"
source: github
sourceIssue: 312
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/312
type: feature
status: draft
specDate: 2026-12-18
---

# fix(sdw-ship-pr): already-merged observation shadows an open PR on reused head branches

### Goal

Re-running `sdw-ship-pr` for a head branch that carries both a historical merged pull request and a current open pull request into the same base converges the open pull request, so recurring lanes such as `develop` into `master` releases can be driven through the skill adapter end to end.

### Why

Verified empirically during the v0.16.3 release promotion on 2026-12-18:

- Running `sdw-ship-pr --head develop --base master --title "chore(release): release v0.16.3" --push --poll-pr --merge` printed `Pull request #306 is already MERGED ...; reporting it without pre-PR gates or createPullRequest` and exited 0, while open release PR #311 for the same `develop` into `master` pair existed untouched.
- Root cause: the spec 00180 observation block in `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs` (lines 1673-1726) queries `findMergedPullRequest` and early-exits on the first MERGED row for the head/base pair before any active-PR read. The GitHub adapter (`skills/sdw-spec/scripts/providers/github.cjs` lines 204-236) filters `gh pr list --state all` rows to the first MERGED match, and every historical release shares the `develop` into `master` pair, so the previous release always shadows the current one.
- The merged row carries `mergedAt` but the caller compares nothing against current HEAD, so a branch advanced with new commits after an old merge also reads as delivered.
- Adapter check polling itself is sound: provider `checkPrStatus` on PR #311 returned `allPassed: true` through the older-gh `statusCheckRollup` fallback (local gh 2.46.0 lacks `pr checks --json`), and `watchPrChecks` resolved all four run ids. The defect is observation precedence, and its impact is that hosts fall back to hand-rolled `gh` polling and merge scripts for release promotions instead of the skill adapter.

### User-visible change

- `sdw-ship-pr` on a reused head branch with an open PR reuses and converges that open PR.
- Re-running ship after a genuine merge still reports the merged delivery and exits 0, preserving spec 00180 resume-after-merge behavior when the head commit is unchanged.
- A head branch advanced beyond the merged PR head commit proceeds through the normal gates and create/reuse flow.

### Scope

- Active-over-merged precedence plus a head-commit guard in the `sdw-ship-pr` observation block (`skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs` lines 1673-1726).
- `headRefOid` passthrough and latest-merged selection in the GitHub adapter `findMergedPullRequest` (`skills/sdw-spec/scripts/providers/github.cjs` lines 204-236).
- Tests in the SCM provider suite and whichever ship-pr suite carries the spec 00180 observation tests.

### Out of scope

| Feature | Reason |
|---|---|
| Check polling and native-watch fallbacks | Verified working on gh 2.46.0 through the statusCheckRollup path; unrelated to observation precedence |
| Release tagging automation | Tagging stays with the release flow; this issue covers PR observation only |
| ADO adapter head-commit fields | Caller-side precedence is provider-agnostic; ADO rows keep their current shape and 00180 behavior |

### Human-owned decisions

- Preferred default: active-PR precedence first, then the merged early exit only when the merged head commit still equals current HEAD.
- Providers or mocks whose rows carry no head oid keep the spec 00180 behavior behind the precedence fix, so existing ADO and mock contracts stay intact.

## Implementation Plan

### Prior Work Sweep

Reviewed spec 00180 (implemented merged-state observation for resume-after-merge), the observation block in `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs` lines 1673-1726, GitHub adapter `findActivePullRequest`/`findMergedPullRequest`/`checkPrStatus`/`watchPrChecks` in `skills/sdw-spec/scripts/providers/github.cjs`, ADO parity methods in `skills/sdw-spec/scripts/providers/ado.cjs`, and empirically reproduced the shadowing on 2026-12-18 with PRs #306 (MERGED) and #311 (OPEN) sharing `develop` into `master`. No open duplicate issue for observation precedence (searched 2026-12-18).

### Steps

1. GitHub adapter: add `headRefOid` to the `gh pr list` JSON fields in `findMergedPullRequest`, include it in the returned object, and when several merged rows match head/base return the row with the latest `mergedAt`.
   Done when: adapter tests pin headRefOid passthrough and latest-merged selection among multiple merged rows.
2. Ship-pr observation: query the active pull request through the same provider before honoring a merged observation; skip the merged early exit when an active PR exists. When no active PR exists and the merged row `headRefOid` is present, resolve current HEAD through the existing executor (`git rev-parse HEAD`) and skip the merged early exit unless the oids match. Log which branch of the decision fired.
   Done when: tests cover open-plus-merged (proceeds to gates/reuse), merged-only with matching head (early exit 0, spec 00180 preserved), and merged-only with advanced head (proceeds to gates).
3. Regression sweep: CLOSED-unmerged and no-PR paths keep their existing behavior, observation read failures fall through to the existing fail-closed gates, and ADO/base provider contracts stay unchanged.
   Done when: named suites and `npm test` pass on Node 22.

Exact files and symbols:

- `skills/sdw-spec/scripts/providers/github.cjs` (`findMergedPullRequest` lines 204-236; `findActivePullRequest` lines 178-200 for the precedence read)
- `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs` (merged observation block lines 1673-1726, `findMergedPullRequest` call site line 1684, existing `executor` for `git rev-parse HEAD`)
- `tests/sdw_scm_provider.test.cjs` (adapter mapping and selection tests)
- `tests/sdw_ship_pr.test.cjs` and `tests/sdw_ship_pr_merge_settle.test.cjs` (ship observation tests; refinement confirms which suite carries the spec 00180 cases)

### Acceptance Criteria

- AC1: When an OPEN pull request and a MERGED pull request both exist for the same head and base, the system shall reuse and converge the OPEN pull request instead of reporting the MERGED pull request as delivered.
- AC2: When no OPEN pull request exists and the merged pull request head commit equals current HEAD, the system shall report the merged delivery and exit 0 without calling createPullRequest.
- AC3: When current HEAD differs from the merged pull request head commit, the system shall continue through the pre-PR gates and the create/reuse flow instead of reporting delivered.
- AC4: When multiple MERGED rows match the head and base, the GitHub adapter `findMergedPullRequest` shall return the row with the latest `mergedAt`, including its `headRefOid`.
- AC5: The full `npm test` suite shall pass on Node 22.

## Invariants & Edge Cases

- Producers: the observation block in `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs` is the only caller combining active and merged observations; adapter methods stay single-purpose reads.
- Consumers: `sdw-run` Step 8 resume and standalone `sdw-ship-pr` invocations both consume the observation result; a wrong merged report ends delivery reporting with the real PR still open.
- Ordering keys: active state outranks merged state; among merged rows, latest `mergedAt` wins; head commit equality decides whether the merged observation still describes current HEAD.
- Legacy data: historical merged release PRs (#298, #303, #306, #311 and successors) remain valid GitHub history; the fix reads them without modifying them.
- Multi-attempt sequences: each `develop` into `master` release reuses the same head/base pair, and each feature branch is normally used once; precedence must hold for both shapes.
- Providers whose merged rows lack `headRefOid` (ADO today, test mocks) keep the spec 00180 early exit behind the active-precedence check.
- Observation read failures keep the current fall-through behavior: the existing fail-closed pre-PR gates run and decide.

### Negative Scenarios

- Active-PR lookup throws: treated as no active observation and the existing catch fall-through sends the run through the gates, matching today failure posture.
- Merged row headRefOid present but HEAD resolution fails: treated as oid mismatch, so delivery proceeds through gates instead of a false delivered report.
- A CLOSED-unmerged PR plus an older MERGED PR on the same pair: active lookup finds nothing open, head comparison decides, and CLOSED handling stays on its existing path.

### Validation commands

```bash
node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00193-us-312-fix-sdw-ship-pr-already-merged-o.md
node --test tests/sdw_scm_provider.test.cjs tests/sdw_ship_pr.test.cjs tests/sdw_ship_pr_merge_settle.test.cjs
npm test
```

## Memory Reconciliation

- Consulted: spec 00180 observation design, ship-pr observation block, GitHub and ADO adapter merged/active lookups, and the empirical PR #306/#311 reproduction from the v0.16.3 release. No prior vault trap or decision on observation precedence was provided to this authoring session.
- Fixed by this issue: merged-PR shadowing of open PRs on reused head branches, plus stale merged observations after head advancement.
- Not fixed: check polling fallbacks (verified working), release tagging, or CLOSED-unmerged PR policy.

<!-- Decision Gate: [state_persistence] -> (Recommended) Persist to .sdw/state/{runId}.state.json -->
```

## Already-Satisfied Advisory

Non-blocking signals that this pending specification may already be satisfied by earlier work:

- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-general.md] area:general: Current state general collects cross-cutting execution controls that no single sdw- skill token owns: branching, specification metadata, test discipline, quality evaluation, harness dispatch, and model configuration. Branching is configuration-driven: presets and lanes model trunk-based, Git Flow, and environment-lane
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-general.md] area:general: Prefix Feature --- --- 00027 LLM-Judge Conformance Scoring 00040 SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync 00041 Versioned spec files for creation, editing, and drift repair 00042 Reduce repeated full test suite runs during task implementation 00063 Orchestrator checkpoint commits
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Current state sdw-run executes exactly one specification through an eight-step, state-backed pipeline, from ingestion and refinement through implementation, scoring, delivery, review, and pull-request shipping. Step 1 resolves the project root, creates isolated run state under .sdw/state/{runId}.state.json , activates
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Prefix Feature --- --- 00001 SDW Implement Orchestrator Skill 00004 Rename sdw-implement to sdw-orch (sdw-orchestrator) 00005 SDW Orchestrator Multi-Spec Batch Execution 00010 SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees 00013 SDW Orchestrator Refinement Step & Pre-
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-ship-pr.md] area:sdw-ship-pr: Current state sdw-ship-pr owns the delivery tail: pre-PR verification gates, branch publishing, pull-request creation or reuse, check polling, review-thread convergence, and merge handoff. It runs standalone or as the sdw-run Step 8 delegate, carrying the active run id and specification slug into its gates and evidence
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-ship-pr.md] area:sdw-ship-pr: Prefix Feature --- --- 00024 SDW Ship PR Skill — Standalone Delivery, SCM Submission, and Review Convergence 00050 sdw-ship-pr native pre-PR enforcement: gate shipping on run-state evidence and discovered consumer prepare obligations 00059 SDW Review Thread Fidelity — Full Thread Content in list-threads and the Fixer I
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-scm.md] area:scm: Current state scm is the explicit source-control surface: one configured provider drives GitHub or Azure DevOps operations, repository automation runs through GitHub Actions, and imported tracker items close through the delivering pull request. scmProvider in .sdw/config.json selects the active provider ( github or azu
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-scm.md] area:scm: Prefix Feature --- --- 00011 GitHub Actions Integration — CI, Agentic Code Review, and Skills Distribution 00012 SCM Provider Selection — Explicit GitHub/Azure DevOps Routing with Safe Disable 00051 issue linkage: imported SCM issues close automatically when the implementing pull request references the source item id 0
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-batch.md] area:sdw-batch: Current state sdw-batch coordinates a queue of specifications by delegating each item to sdw-run as an independent single-specification run; the batch only queues, waits, and records outcomes. run <specPath...> validates every specification path before creating anything, then writes the queue manifest at .sdw/state/bat
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-batch.md] area:sdw-batch: Prefix Feature --- --- 00039 SDW Batch Skill — Multi-Spec Queue Delegating to Single sdw-orch Runs 00046 Unattended Batch Retro Follow-Up — Queued Specs From Retrospective Candidates 00095 fix: sdw-batch shall await pull-request convergence and merge before starting the next queued spec 00107 Retro RETRO-001: sdw-batch
