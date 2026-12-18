---
id: "308"
slug: 00192-us-308-fix-sdw-run-stale-prompt-contrac
title: "fix(sdw-run): stale prompt-contract assertions outside task fence surface only after worker runs full suite"
source: github
sourceIssue: 308
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/308
type: feature
status: implemented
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
