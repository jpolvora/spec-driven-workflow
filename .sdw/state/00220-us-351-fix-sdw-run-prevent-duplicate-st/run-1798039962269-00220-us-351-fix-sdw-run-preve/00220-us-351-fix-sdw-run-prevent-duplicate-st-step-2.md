# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00220-us-351-fix-sdw-run-prevent-duplicate-st
- **Run ID:** run-1798039962269-00220-us-351-fix-sdw-run-preve
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-23T15:33:06.207Z

## Harness Reload

- **Previous Slug:** 00222-us-353-chore-specs-retire-or-migrate-le
- **Changed Files:**
  - `AGENTS.md`
  - `skills/sdw-doctor/references/checks.md`
  - `skills/sdw-doctor/scripts/sdw_doctor.cjs`
- **At Head:** 5e652862960243e8f84b638dee41bddc06c5887f

## Decision Gaps & Resolutions

Clean check: all decision dimensions covered. No gaps required resolution.

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 4
- **Gaps Resolved:** 0

## Technical Blueprint

- **Architectural Approach:** Goal: Step 7 shall record at most one entry per local review round and shall never overwrite an earlier round's report artifact when a review round is retried or resumed.
- **Test Plan:** If a resumed same-round dispatch resolves the unsuffixed existing report path, then AC1 verification fails.
- **Target Files:**
  - `skills/sdw-run/scripts/sdw_run.cjs`
  - `skills/sdw-run/scripts/review_evaluator.cjs`
  - `.sdw/state/run-1798023891108-00218-feat-sdw-yolo-add-sdw-yo.state.json`
  - `skills/sdw-retro/scripts/retro.cjs`
  - `tests/sdw_fresh_context_code_review.test.cjs`
  - `tests/sdw_review_loop_exhaustion_recovery.test.cjs`
  - `tests/sdw_step7_review_round_integrity.test.cjs`
  - `skills/sdw-run/scripts/sandbox.cjs`
  - `skills/sdw-spec/scripts/validate_spec.cjs`
  - `skills/sdw-rules/scripts/sdw_rules.cjs`

## Refined Spec Snapshot

```markdown
---
id: "351"
slug: 00220-us-351-fix-sdw-run-prevent-duplicate-st
title: "fix(sdw-run): prevent duplicate Step 7 review round records and overwritten reports"
source: github
sourceIssue: 351
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/351
type: bugfix
status: draft
specDate: 2026-12-23
---

# fix(sdw-run): prevent duplicate Step 7 review round records and overwritten reports

Goal: Step 7 shall record at most one entry per local review round and shall never overwrite an earlier round's report artifact when a review round is retried or resumed.

Why: In run `run-1798023891108-00218-feat-sdw-yolo-add-sdw-yo`, `steps.7.output.codeReview.rounds[4]` and `rounds[5]` both recorded `round: 5` and both pointed at `step-7-review-round-5.report.json`. The second report overwrote the first, leaving the first report's findings only inside state JSON; `rounds.length` became 7 while `codeReview.round` ended at 6. The monitor timeline shows `run_failed` at `12:08:43Z` and `run_paused` at `12:34:54Z` during the loop, so an interrupted/resumed retry path is a likely trigger.

User-visible change: Review round history in run state has one entry per round, every retry gets its own report file, and duplicate submissions are refused instead of corrupting the review audit trail.

Scope: `skills/sdw-run/scripts/sdw_run.cjs` Step 7 dispatch, review submit, and review fix-finish paths; `skills/sdw-run/scripts/review_evaluator.cjs` path/envelope helpers; regression tests. It does not change review verdict rules, max iteration policy, or final pass/fail semantics.

Out of scope: Changing Step 7 reviewer or fixer prompts, changing review severity rules, modifying CI review convergence, or rewriting already-saved historical run states.

Human-owned decisions: None. Existing first-attempt filenames and state fields stay compatible; retries receive additive attempt-suffixed artifacts while round numbers remain unique.

## Implementation Plan

### Design Intent

Make round identity and artifact identity explicit. A round number is recorded once in `codeReview.rounds`; a redispatch at the same round number is a new attempt with a new artifact path (`step-7-review-round-N-attempt-K.*`), so no prior file can be overwritten. `review submit` refuses any submission that would append a second entry for an existing round. Normal first attempts keep today's unsuffixed paths and schema.

### Prior Work Sweep

- `skills/sdw-run/scripts/sdw_run.cjs:6545-6618` `cmdReviewSubmit()` checks `step7.status === 'awaiting_review'`, then pushes an entry for `currentRound` into `codeReviewState.rounds` with `reportFile` derived from `step-7-review-round-${iteration}.report.json`; there is no check for an existing entry for the same round or for overwriting an existing report file.
- `skills/sdw-run/scripts/sdw_run.cjs:3665-3710` handles `awaiting_review` resume and fresh reviewer dispatch; both resolve the same unsuffixed report path for the current round. `cmdReviewFixFinish()` at `:6836-7005` advances `round` to `currentRound + 1` after a verified fix commit and resolves next-round paths.
- `skills/sdw-run/scripts/review_evaluator.cjs:143-165` `resolveReviewPaths()` derives prompt/report/fix files solely from `iteration`, so re-dispatching the same iteration reuses and overwrites the same report path. `buildReviewerEnvelope()` and `buildFixerEnvelope()` embed those paths in submit commands.
- Run 00218 state `.sdw/state/run-1798023891108-00218-feat-sdw-yolo-add-sdw-yo.state.json` has duplicate round-5 entries with the same `reportFile`; the file now holds only the second report (`option-propagation-dropped-test-isolation`), while the first entry's `ignored-scan-options` and `incomplete-intent-negation-guard` findings exist only in state.
- Consumers: `skills/sdw-run/scripts/sandbox.cjs:1197-1208` reads the last entry of `codeReview.rounds`; `skills/sdw-retro/scripts/retro.cjs` reads round reports; both rely on unique ordered entries and stable report files.
- Existing tests `tests/sdw_fresh_context_code_review.test.cjs` cover submit/fix-finish path selection and status guards but not duplicate submission or same-round resume artifact preservation; `tests/sdw_review_loop_exhaustion_recovery.test.cjs` covers ceiling recovery.
- Memory consult (2026-12-23): `sdw-memory query "sdw-run review submit duplicate round report overwrite Step 7"` returned general constitution and review history hints plus unrelated traps `ship-pr-needs-gh-json-checks` and `sdw-spec-import-duplicate-ac-section`; no active record conflicts.

### Ordered Steps

1. **Add attempt-aware review paths.** Extend `review_evaluator.resolveReviewPaths(options)` with optional `attempt` (default 1): attempt 1 keeps current filenames exactly; attempt 2+ uses `step-7-review-round-${iteration}-attempt-${attempt}.report.json` (and matching attempt suffix on prompt/fix-prompt/fix-evidence filenames). Thread `attempt` through `buildReviewerEnvelope()` and `buildFixerEnvelope()` so submit/fix commands point to the exact attempt artifact. Do not change existing callers that omit `attempt`.
   Done when: calling `resolveReviewPaths` with attempt 1 returns the existing names byte-for-byte, and attempt 2 returns distinct report and prompt paths without touching attempt 1 files.

2. **Allocate a new attempt when re-dispatching an existing round.** In `sdw_run.cjs` Step 7 dispatch/resume (`cmdRun` around `:3665-3710`), compute the next attempt for `currentRound` from existing `codeReview.rounds` entries for that round and existing report files on disk (highest existing attempt + 1; attempt 1 when none). Store `attempt` on the code review state/envelope for the dispatch, write the prompt with the attempt-aware paths, and print the matching report path. Never reuse an existing `step-7-review-round-N.report.json` path for a redispatch.
   Done when: a fixture with a recorded round-5 report and state resumes/dispatches round 5 using `step-7-review-round-5-attempt-2.*`; the original report bytes and state entry remain unchanged.

3. **Enforce unique rounds in review submit.** In `cmdReviewSubmit()`, before pushing a new entry, reject with exit code 1 and an actionable message naming the duplicate round and report path when `codeReview.rounds` already contains an entry with `entry.round === currentRound`. Do not append, do not overwrite the existing report file, and do not save mutated state on refusal. Record the resolved attempt on the accepted entry (`attempt`, `round`, `report`, `reportFile`).
   Done when: submitting a second report for an already-recorded round exits non-zero, leaves `rounds.length`, state bytes, and the existing report file unchanged; a first submit still records one entry.

4. **Keep round advancement single-step and compatible.** Verify `cmdReviewFixFinish()` advances to `currentRound + 1` once per verified fix commit and that a subsequent submit records the next round exactly once. Ensure `sandbox.cjs` latest-round inspection and `sdw-retro` continue to read the latest entry while earlier entries and attempt files remain intact. Do not overwrite prior reports or mutate historical state files.
   Done when: an interrupted/resumed round has unique round entries, a normal multi-round flow ends with one entry per round, and sandbox/retro checks read the final report.

5. **Add regression tests.** Add `tests/sdw_step7_review_round_integrity.test.cjs` covering: first-attempt path compatibility; same-round redispatch creates attempt-2 paths and preserves the original report bytes; duplicate `review submit` for a recorded round is refused without state mutation; fix-finish advances once to round N+1; duplicate legacy round entries do not break sandbox latest-round reading. Keep existing Step 7 tests green.
   Done when: `node --test tests/sdw_step7_review_round_integrity.test.cjs tests/sdw_fresh_context_code_review.test.cjs tests/sdw_review_loop_exhaustion_recovery.test.cjs` passes under Node 22 and `npm test` passes.

### Exact files and symbols

- `skills/sdw-run/scripts/review_evaluator.cjs` (`resolveReviewPaths()`:143, `buildReviewerEnvelope()`, `buildFixerEnvelope()`)
- `skills/sdw-run/scripts/sdw_run.cjs` (`cmdRun()` Step 7 dispatch/resume around `:3665-3710`, `cmdReviewSubmit()`:6545, `cmdReviewFixFinish()`:6836)
- `skills/sdw-run/scripts/sandbox.cjs` (latest-round check around `:1197`, verified unchanged)
- `tests/sdw_step7_review_round_integrity.test.cjs` (new), `tests/sdw_fresh_context_code_review.test.cjs`, `tests/sdw_review_loop_exhaustion_recovery.test.cjs`

### Acceptance Criteria

- AC1: When Step 7 dispatches or resumes a review round that already has a recorded entry or existing report artifact for that round number, the system shall allocate a new attempt-suffixed artifact path and shall not overwrite the existing report file.
- AC2: If `review submit` receives a report for a round number already recorded in `codeReview.rounds`, then the system shall exit non-zero with an actionable error and leave run state and report files unchanged.
- AC3: When a first-attempt review round runs with no prior entry or artifact, the system shall preserve existing unsuffixed filenames and `round`/`report`/`reportFile` state shape.
- AC4: When a verified fix advances Step 7, the system shall record the next round exactly once and preserve every earlier round entry and report file.
- AC5: The system shall include regression tests covering duplicate submission refusal, same-round resume artifact preservation, single-step round advancement, and downstream latest-round consumers.

## Invariants & Edge Cases

- Producers: `sdw-run` Step 7 dispatch writes prompt paths, `review submit` writes `codeReview.rounds` entries, and `review fix-finish` advances the round; `review_evaluator` resolves paths and envelopes.
- Consumers: `sandbox.cjs` latest-round validation, `sdw-retro` round aggregation, Step 7 resume status messages, and operators reading artifacts.
- Ordering keys: `codeReview.round` is the current round number; `codeReview.rounds` is ordered append-only history with unique round numbers and per-entry `attempt`; attempt files sort by round then attempt and never overwrite lower attempts.
- Legacy data: run states with existing duplicate round entries remain readable; no historical state or report file is rewritten, and latest-round consumers keep reading the last array entry.
- Multi-attempt and failure-after-success sequences: a failed submit/refusal leaves state and files unchanged; a resumed round gets a new attempt; after a verified fix the next round starts at `N+1`; repeated resumes do not create duplicate round entries or report paths.

### Negative scenarios

- If a resumed same-round dispatch resolves the unsuffixed existing report path, then AC1 verification fails.
- If a duplicate `review submit` appends a second entry or overwrites the prior report, then AC2 verification fails.
- If a first-attempt round changes its filename or state field shape, then AC3 verification fails.
- If fix-finish skips a round or records `N+1` twice, then AC4 verification fails.
- If sandbox latest-round validation breaks on a multi-round state or intact attempt files, then AC5 verification fails.

### Validation commands

- `node --test tests/sdw_step7_review_round_integrity.test.cjs tests/sdw_fresh_context_code_review.test.cjs tests/sdw_review_loop_exhaustion_recovery.test.cjs`
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00220-us-351-fix-sdw-run-prevent-duplicate-st.md`
- `node skills/sdw-rules/scripts/sdw_rules.cjs audit-spec .sdw/specs/00220-us-351-fix-sdw-run-prevent-duplicate-st.md`
- `npm test`

## Memory Reconciliation

- Consulted: `sdw-memory query "sdw-run review submit duplicate round report overwrite Step 7"` returned general constitution and review history hints plus unrelated traps `ship-pr-needs-gh-json-checks` and `sdw-spec-import-duplicate-ac-section`; no active record conflicts.
- Fixed by this spec: duplicate Step 7 round records and overwritten review report artifacts observed in run 00218.
- Not fixed: retro aggregation of local review rounds remains issue #350, and fixing historic corrupted run-state files is out of scope.
```

## Already-Satisfied Advisory

Non-blocking signals that this pending specification may already be satisfied by earlier work:

- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-general.md] area:general: Current state general collects cross-cutting execution controls that no single sdw- skill token owns: branching, specification metadata, test discipline, quality evaluation, harness dispatch, and model configuration. Branching is configuration-driven: presets and lanes model trunk-based, Git Flow, and environment-lane
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-general.md] area:general: Prefix Feature --- --- 00027 LLM-Judge Conformance Scoring 00040 SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync 00041 Versioned spec files for creation, editing, and drift repair 00042 Reduce repeated full test suite runs during task implementation 00063 Orchestrator checkpoint commits
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Current state sdw-run executes exactly one specification through an eight-step, state-backed pipeline, from ingestion and refinement through implementation, scoring, delivery, review, and pull-request shipping. Step 1 resolves the project root, creates isolated run state under .sdw/state/{runId}.state.json , activates
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Prefix Feature --- --- 00001 SDW Implement Orchestrator Skill 00004 Rename sdw-implement to sdw-orch (sdw-orchestrator) 00005 SDW Orchestrator Multi-Spec Batch Execution 00010 SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees 00013 SDW Orchestrator Refinement Step & Pre-
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-batch.md] area:sdw-batch: Current state sdw-batch coordinates a queue of specifications by delegating each item to sdw-run as an independent single-specification run; the batch only queues, waits, and records outcomes. run <specPath...> validates every specification path before creating anything, then writes the queue manifest at .sdw/state/bat
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-batch.md] area:sdw-batch: Prefix Feature --- --- 00039 SDW Batch Skill — Multi-Spec Queue Delegating to Single sdw-orch Runs 00046 Unattended Batch Retro Follow-Up — Queued Specs From Retrospective Candidates 00095 fix: sdw-batch shall await pull-request convergence and merge before starting the next queued spec 00107 Retro RETRO-001: sdw-batch
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-scm.md] area:scm: Current state scm is the explicit source-control surface: one configured provider drives GitHub or Azure DevOps operations, repository automation runs through GitHub Actions, and imported tracker items close through the delivering pull request. scmProvider in .sdw/config.json selects the active provider ( github or azu
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-scm.md] area:scm: Prefix Feature --- --- 00011 GitHub Actions Integration — CI, Agentic Code Review, and Skills Distribution 00012 SCM Provider Selection — Explicit GitHub/Azure DevOps Routing with Safe Disable 00051 issue linkage: imported SCM issues close automatically when the implementing pull request references the source item id 0
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-ship-pr.md] area:sdw-ship-pr: Current state sdw-ship-pr owns the delivery tail: pre-PR verification gates, branch publishing, pull-request creation or reuse, check polling, review-thread convergence, and merge handoff. It runs standalone or as the sdw-run Step 8 delegate, carrying the active run id and specification slug into its gates and evidence
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-ship-pr.md] area:sdw-ship-pr: Prefix Feature --- --- 00024 SDW Ship PR Skill — Standalone Delivery, SCM Submission, and Review Convergence 00050 sdw-ship-pr native pre-PR enforcement: gate shipping on run-state evidence and discovered consumer prepare obligations 00059 SDW Review Thread Fidelity — Full Thread Content in list-threads and the Fixer I
