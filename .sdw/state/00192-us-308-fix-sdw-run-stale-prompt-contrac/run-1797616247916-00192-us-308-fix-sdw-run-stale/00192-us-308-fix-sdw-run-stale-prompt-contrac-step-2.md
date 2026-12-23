# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00192-us-308-fix-sdw-run-stale-prompt-contrac
- **Run ID:** run-1797616247916-00192-us-308-fix-sdw-run-stale
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-18T17:50:56.356Z

## Harness Reload

- **Previous Slug:** 00191-us-307-fix-sdw-run-command-mode-prompt
- **Changed Files:**
  - `skills/sdw-run/scripts/implementation_runner.cjs`
- **At Head:** b6b4b58d7bd6ce949b0c309b14e31c5d0037e634

## Decision Gaps & Resolutions

Clean check: all decision dimensions covered. No gaps required resolution.

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 4
- **Gaps Resolved:** 0

## Technical Blueprint

- **Architectural Approach:** Before a task is dispatched, the orchestrator surfaces test files outside the task fence that already fail against earlier checkpoints on the branch, so stale assertions are reconciled by the host before a worker burns a round-trip discovering them.
- **Test Plan:** Probe child process crashes or times out: recorded as `probe-error` warning (AC4); dispatch proceeds and the worker still owns its in-fence verification.
- **Target Files:**
  - `skills/sdw-run/scripts/implementation_runner.cjs`
  - `tests/sdw_step_artifacts.test.cjs`
  - `skills/sdw-run/scripts/sdw_run.cjs`
  - `tests/sdw_run_implementation.test.cjs`
  - `skills/sdw-spec/scripts/validate_spec.cjs`

## Refined Spec Snapshot

```markdown
---
id: "308"
slug: 00192-us-308-fix-sdw-run-stale-prompt-contrac
title: "fix(sdw-run): stale prompt-contract assertions outside task fence surface only after worker runs full suite"
source: github
sourceIssue: 308
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/308
type: feature
status: draft
specDate: 2026-12-18
---

# fix(sdw-run): stale prompt-contract assertions outside task fence surface only after worker runs full suite

### Goal

Before a task is dispatched, the orchestrator surfaces test files outside the task fence that already fail against earlier checkpoints on the branch, so stale assertions are reconciled by the host before a worker burns a round-trip discovering them.

### Why

Verified during run `run-1797581501853-00190-us-301-fix-sdw-run-gener` (spec 00190, 2026-12-18), recorded in the task-2-test evidence:

- Task-1 implementation checkpoints changed mode-aware prompt rendering in `skills/sdw-run/scripts/implementation_runner.cjs`. The stale spec-00126 assertion in `tests/sdw_step_artifacts.test.cjs` (outside task-2-test's fence, expecting a runnable command-mode finish command) then failed the full suite.
- The task-2-test worker ran `npm test` per its acceptance criteria, got 1 failure in a file outside its fence, and had to close evidence as `partial`; the host reconciled the assertion in dedicated commit `f29f0c1`, after which the worker re-ran the full suite and amended evidence to success. Correct outcome, but discovered late, via a full-suite run inside a worker round-trip.
- The same pattern already occurred in spec 00189 (golden prompt hash pins outside the worker fence, reconciled by host commit `dc16931`). The 00190 retro recorded it as validated candidate RETRO-002 (medium, automated-check): detection belongs before dispatch, when the host can still reconcile cheaply.

### User-visible change

- Dispatch envelopes for later tasks on a branch carry an `outOfFenceTestReferences` warning when test files outside the task fence already fail against earlier checkpoints, naming the files and failing test names before the worker starts.
- Dispatch proceeds with the warning attached: warnings are host-reconciliation signals, and workers keep their existing immutable-assertion fence rules unchanged.

### Scope

- A pure candidate-selection helper plus a pre-dispatch probe in `skills/sdw-run/scripts/sdw_run.cjs`, wired into both dispatch envelope sites (task-next dispatch and resume re-dispatch) so every dispatched task gets the same warning.
- Focused tests for selection determinism and probe recording in `tests/sdw_run_implementation.test.cjs`, plus a dedicated probe test file only if the implementation proves the logic needs its own home.

### Out of scope

| Feature | Reason |
|---|---|
| Blocking or failing dispatch on out-of-fence failures | The probe is a warning; host reconciliation stays a human/host decision and a blocking probe could stall a queue |
| Letting workers edit out-of-fence test files | Fence immutability is unchanged; hosts reconcile in dedicated commits (precedent `dc16931`, `f29f0c1`) |
| Scanning non-test consumers (docs, templates, other specs) | This candidate covers test files under `tests/` only; other consumers keep existing gates |
| Running the full suite at dispatch | The probe runs only candidate files (capped); whole-suite gating stays at the existing Step 4 gate |

### Human-owned decisions

- Probe posture: preferred default is warning-only at dispatch. Blocking dispatch until the host reconciles was considered and rejected for this candidate, because a queue could stall behind an out-of-fence file.
- Candidate cap: preferred default is recording names without running them beyond 10 candidates, so a wide refactor cannot turn every dispatch into a multi-minute probe.

## Implementation Plan

### Prior Work Sweep

Reviewed spec 00190 run artifacts: task-2-test evidence (pre-reconciliation full-suite failure isolated to `tests/sdw_step_artifacts.test.cjs`, host commit `f29f0c1`), spec 00189 host pin reconciliation (`dc16931`), both dispatch envelope sites in `skills/sdw-run/scripts/sdw_run.cjs` (task-next subagent dispatch around line 4987 and resume re-dispatch around line 5879), run state fields available at dispatch (`baseCommit`, task Exact-files/write sets), and retro candidate RETRO-002 in the 00190 retro report. No open duplicate issue for pre-dispatch out-of-fence stale assertion detection (searched 2026-12-18).

### Design Intent

Move stale-assertion discovery from inside a worker round-trip to the dispatch boundary: one pure selection rule over committed checkpoint changes, one shared probe feeding both envelope sites, warnings only. The fence itself and host reconciliation practice stay exactly as they are; only the timing and visibility of the signal change.

### Steps

1. Add the exported pure helper `selectOutOfFenceTestCandidates` to `skills/sdw-run/scripts/sdw_run.cjs`, implementing the AC1 selection rule exactly as written there.
   Done when: unit tests pin fence exclusion, already-changed exclusion, basename matching, and sorted deterministic output.
2. Add the pre-dispatch probe: at both dispatch envelope sites, compute changed files versus the run `baseCommit` (checkpoint history on the feature branch), select candidates through the helper with the dispatched task fence, and when the candidate count is 1-10 run them with `node --test` (with `NODE_TEST_CONTEXT` removed from the child environment); record the outcome on the envelope as `outOfFenceTestReferences` entries `{ file, status, failures }` where status is `failed`, `passed`, or `probe-error`. When candidates exceed 10, record each candidate with status `skipped-too-many` without running them. Probe errors never block dispatch.
   Done when: both dispatch sites attach the same field through one shared helper, a failing out-of-fence candidate produces a warning entry while dispatch still returns its envelope, and the 00190-shaped fixture (changed `implementation_runner.cjs`, stale `tests/sdw_step_artifacts.test.cjs`, task fence excluding it) selects and reports that file.
3. Regression sweep: dispatch output for tasks with no candidates is unchanged (no field or empty list), existing dispatch/resume/evidence suites pass, and the probe adds no run when the branch has no checkpoint changes yet.
   Done when: named suites and `npm test` pass on Node 22.

Exact files and symbols:

- `skills/sdw-run/scripts/sdw_run.cjs` (new selection helper `selectOutOfFenceTestCandidates` and shared probe helper; dispatch envelope sites around lines 4987 and 5879; run `baseCommit` from the state file)
- `tests/sdw_run_implementation.test.cjs` (selection helper unit tests; dispatch envelope warning assertions)
- `tests/sdw_step_artifacts.test.cjs` (read-only reference fixture shape: a test file referencing changed production basenames outside a task fence)

### Acceptance Criteria

- AC1: When the orchestrator dispatches a task, the system shall select candidate test files under `tests/` that reference by basename a non-test file changed since the run base commit, excluding files inside the dispatched task fence and files already changed since the base commit, sorted deterministically.
- AC2: When between 1 and 10 candidates are selected, the orchestrator shall run them with `node --test` before dispatch and record failures in the envelope `outOfFenceTestReferences` field naming the file and failing test names, without blocking dispatch.
- AC3: When more than 10 candidates are selected, the orchestrator shall record each candidate as skipped without running it at dispatch, and dispatch shall proceed.
- AC4: When no candidates are selected or the probe cannot run, the orchestrator shall proceed with dispatch unchanged, with probe errors recorded as warnings and never raised as dispatch failures.
- AC5: The full `npm test` suite shall pass on Node 22.

## Invariants & Edge Cases

- Selection rule: a candidate path sits under `tests/`, its content contains the basename of a changed non-test file, and it is absent from both the dispatched task fence and the changed-since-base set; duplicates collapse and paths sort lexicographically.
- Producers: one shared probe helper in `skills/sdw-run/scripts/sdw_run.cjs` feeds both dispatch envelope sites; neither site may hand-roll its own candidate selection.
- Consumers: the host agent reads `outOfFenceTestReferences` from the dispatch envelope; workers never edit files named there.
- Ordering keys: candidate paths sort lexicographically; checkpoint order (base commit to HEAD) defines changed files, never working-tree dirt.
- Legacy data: runs already in flight keep their recorded state; the probe reads `baseCommit` from state and tolerates a missing base by selecting no candidates.
- Multi-attempt sequences: a re-dispatched task probes again against the same unchanged tree and reports the same warning; abandoning a dispatch never hides an out-of-fence failure.
- Child test processes must run with `NODE_TEST_CONTEXT` removed so nested test files do not inherit the parent runner context.
- A candidate that passes is not recorded as a failure; only `failed`, `skipped-too-many`, and `probe-error` entries appear in `outOfFenceTestReferences`.

### Negative Scenarios

- Probe child process crashes or times out: recorded as `probe-error` warning (AC4); dispatch proceeds and the worker still owns its in-fence verification.
- Candidate set explodes past 10 on a wide refactor: names are recorded skipped (AC3) instead of turning every dispatch into a multi-minute suite run.
- Stale assertion lives in a file without the changed basename in its content: selection misses it by design; the existing Step 4 gate remains the backstop, and this probe never claims full coverage.
- Working tree has uncommitted production edits at dispatch: selection uses committed checkpoint diffs only, so uncommitted dirt neither creates nor hides candidates.

### Validation commands

```bash
node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00192-us-308-fix-sdw-run-stale-prompt-contrac.md
node --test tests/sdw_run_implementation.test.cjs tests/sdw_step_artifacts.test.cjs
npm test
```

## Memory Reconciliation

- Consulted: spec 00190 task-2-test evidence and host reconciliation commit `f29f0c1`, spec 00189 host pin reconciliation commit `dc16931`, both `sdw_run.cjs` dispatch envelope sites, and retro candidate RETRO-002. No prior vault trap or decision on pre-dispatch fence probing was provided to this authoring session (`memo` absent from PATH on the authoring host).
- Fixed by this issue: late discovery of out-of-fence stale assertions inside worker round-trips, moved to a cheap pre-dispatch warning.
- Not fixed: worker fence immutability, host reconciliation precedent (already documented practice), or full-suite gating at Step 4.
```

## Already-Satisfied Advisory

Non-blocking signals that this pending specification may already be satisfied by earlier work:

- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Current state sdw-run executes exactly one specification through an eight-step, state-backed pipeline, from ingestion and refinement through implementation, scoring, delivery, review, and pull-request shipping. Step 1 resolves the project root, creates isolated run state under .sdw/state/{runId}.state.json , activates
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Prefix Feature --- --- 00001 SDW Implement Orchestrator Skill 00004 Rename sdw-implement to sdw-orch (sdw-orchestrator) 00005 SDW Orchestrator Multi-Spec Batch Execution 00010 SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees 00013 SDW Orchestrator Refinement Step & Pre-
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-general.md] area:general: Current state general collects cross-cutting execution controls that no single sdw- skill token owns: branching, specification metadata, test discipline, quality evaluation, harness dispatch, and model configuration. Branching is configuration-driven: presets and lanes model trunk-based, Git Flow, and environment-lane
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-general.md] area:general: Prefix Feature --- --- 00027 LLM-Judge Conformance Scoring 00040 SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync 00041 Versioned spec files for creation, editing, and drift repair 00042 Reduce repeated full test suite runs during task implementation 00063 Orchestrator checkpoint commits
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-batch.md] area:sdw-batch: Current state sdw-batch coordinates a queue of specifications by delegating each item to sdw-run as an independent single-specification run; the batch only queues, waits, and records outcomes. run <specPath...> validates every specification path before creating anything, then writes the queue manifest at .sdw/state/bat
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-batch.md] area:sdw-batch: Prefix Feature --- --- 00039 SDW Batch Skill — Multi-Spec Queue Delegating to Single sdw-orch Runs 00046 Unattended Batch Retro Follow-Up — Queued Specs From Retrospective Candidates 00095 fix: sdw-batch shall await pull-request convergence and merge before starting the next queued spec 00107 Retro RETRO-001: sdw-batch
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-scm.md] area:scm: Current state scm is the explicit source-control surface: one configured provider drives GitHub or Azure DevOps operations, repository automation runs through GitHub Actions, and imported tracker items close through the delivering pull request. scmProvider in .sdw/config.json selects the active provider ( github or azu
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-scm.md] area:scm: Prefix Feature --- --- 00011 GitHub Actions Integration — CI, Agentic Code Review, and Skills Distribution 00012 SCM Provider Selection — Explicit GitHub/Azure DevOps Routing with Safe Disable 00051 issue linkage: imported SCM issues close automatically when the implementing pull request references the source item id 0
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: Current state sdw-spec owns the specification lifecycle: authoring, validation, registry synchronization, status transitions, import, archival, and drift repair. init bootstraps {specsDir}/index.specs.md ; list shows registered specifications with statuses and validation health; sync reconciles the registry against on-
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: Prefix Feature --- --- 00002 SDW Spec Management Skill 00038 SDW Spec Drift Repair 00077 Bugfix Specification Type and Router Intent Support 00082 sdw-spec: index.specs.md round-trip corrupts rows when a spec title contains a pipe (parse ignores escaped pipes) 00131 sdw-spec import: synthesized acceptance criteria are
