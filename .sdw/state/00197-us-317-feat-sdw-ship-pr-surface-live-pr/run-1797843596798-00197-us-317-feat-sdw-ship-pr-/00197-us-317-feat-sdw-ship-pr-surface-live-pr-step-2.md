# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00197-us-317-feat-sdw-ship-pr-surface-live-pr
- **Run ID:** run-1797843596798-00197-us-317-feat-sdw-ship-pr-
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-21T09:00:14.409Z

## Decision Gaps & Resolutions

Clean check: all decision dimensions covered. No gaps required resolution.

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 4
- **Gaps Resolved:** 0

## Technical Blueprint

- **Architectural Approach:** Make the Step 8 delivery wait observable: when `sdw-run` delegates to `sdw-ship-pr` with SCM review polling, the operator sees ship-pr progress live on the terminal and can poll the same lines from a documented log file, with start, elapsed, and completion evidence for every long wait and long-running command.
- **Test Plan:** Delegated ship-pr fails with empty stdout: stderr progress is already visible live, the completion line names the exit status, and Step 8 records the same failure state and return code as today.
- **Target Files:**
  - `skills/sdw-run/scripts/sdw_run.cjs`
  - `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs`
  - `skills/sdw-ship-pr/references/ship_protocol.md`
  - `skills/sdw-run/references/orchestrator_protocol.md`
  - `skills/sdw-code-review/scripts/sdw_code_review.cjs`
  - `skills/sdw-fixer/scripts/sdw_fixer.cjs`
  - `skills/sdw-run/scripts/review_evaluator.cjs`
  - `skills/sdw-batch/scripts/batch_queue.cjs`
  - `tests/sdw_ship_pr_wait_progress.test.cjs`
  - `tests/sdw_ship_pr.test.cjs`
  - `tests/sdw_ship_pr_convergence_checks.test.cjs`
  - `tests/sdw_run_ack_prepare.test.cjs`
  - `tests/sdw_run_resume_review_pending.test.cjs`
  - `tests/sdw_00197_ship_pr_live_progress.test.cjs`
  - `skills/sdw-run/scripts/state_manager.cjs`
  - `tests/sdw_ship_pr_merge_settle.test.cjs`
  - `skills/sdw-spec/scripts/validate_spec.cjs`

## Refined Spec Snapshot

```markdown
---
id: "317"
slug: 00197-us-317-feat-sdw-ship-pr-surface-live-pr
title: "feat(sdw-ship-pr): surface live progress while the code-review subagent runs (verbosity + pollable output)"
source: github
sourceIssue: 317
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/317
type: feature
status: ready-to-implement
specDate: 2026-12-21
---
# feat(sdw-ship-pr): surface live progress while the code-review subagent runs (verbosity + pollable output)

### Goal

Make the Step 8 delivery wait observable: when `sdw-run` delegates to `sdw-ship-pr` with SCM review polling, the operator sees ship-pr progress live on the terminal and can poll the same lines from a documented log file, with start, elapsed, and completion evidence for every long wait and long-running command.

### Why

Verified in this repository on 2026-12-21 (issue context: observed during PR #316 for spec 00195, sdw-run 0.16.5):

- There is no synchronous code-review subagent on the observed path. Step 7 subagent mode (`codeReview.mode: "subagent"`, `skills/sdw-run/scripts/sdw_run.cjs` lines 3634-3789) writes the reviewer prompt and envelope and returns 5 (`awaiting_review`) for the host harness to spawn; Step 7 command mode (line 3622) already runs with `stdio: 'inherit'`.
- The stall is the Step 8 delegation. `sdw_run.cjs` logs `[Step 8: PR Preparation] SCM code review loop enabled via github (gh). Polling for reviewer feedback...` (line 4166) and `[sdw-run Step 8] Delegating delivery to sdw-ship-pr...` (line 4177), then blocks in `spawnSync(..., { stdio: ['ignore', 'pipe', 'pipe'] })` (lines 4206-4210), capturing ship-pr stderr unread until exit and parsing only the final stdout JSON (lines 4218-4230).
- In `--json` mode ship-pr routes `log`/`warn` to `console.error` and emits JSON only at the end (lines 1564-1565, 3606-3607), so the spec 00132 progress lines (`sleepWithProgress` line 2187, checks-start progress line 2402, segmented native-watch heartbeat line 2443) are produced but trapped in the pipe for the whole delegation: minutes of terminal silence indistinguishable from a hang.
- Standalone ship-pr reaches the terminal, but its long synchronous `executor` calls (default `execSync` with piped stdio, line 1443) still hide duration: the pre-PR test gate announces at line 1894 with no elapsed completion, the failing-check fix command logs a start at line 2795 before `executor(reviewFixCommand)` at line 2802, and the thread-fix path delegates to sdw-fixer (`buildDefaultFixerCommand` lines 563-600) and runs `executor(effectiveFixCommand)` at line 2889 plus review-fix test commands at lines 2806 and 2895, none with elapsed completion lines.

### User-visible change

- A delegated Step 8 terminal streams every ship-pr progress line as it is produced, starting with a delegation line that names the pollable log path and ending with an sdw-run completion line carrying elapsed time and the child status or signal.
- The same progress lines append to `{stateDir}/ship-pr-<runId>.log` (delegated runs) or `{stateDir}/ship-pr-<specSlug>.log` (standalone runs with `--spec`), so an operator or host agent can `tail -f` one documented file mid-wait.
- The pre-PR test gate, the review-fix commands, the sdw-fixer delegation, and the review-fix test commands each gain a `finished after <ms>` or `failed after <ms>` line beside their existing start lines.
- `--json` stdout stays strictly parseable JSON, and exit codes, convergence rounds, settle bounds, and the ship report shape stay exactly as they are.

### Scope

The change stays inside the Step 8 delegation edge and ship-pr logging: the spawn and announce block in `skills/sdw-run/scripts/sdw_run.cjs`, the `log`/`warn` wrappers and the long `executor` call sites in `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs`, the logging contract in `skills/sdw-ship-pr/references/ship_protocol.md` and `skills/sdw-run/references/orchestrator_protocol.md` section 7, and the ship-pr and sdw-run test suites that already cover those surfaces. Node 22 standard library only; no new dependency and no new configuration key.

### Out of scope

| Feature | Reason |
|---|---|
| Asynchronous conversion of `cmdRun` or of the ship-pr `executor` | `cmdRun` returns exit codes synchronously to `main` (line 7319), resume paths (lines 5955, 6096), and in-process tests; OS-level stderr forwarding gives live output without changing that contract, and during a single synchronous command the event loop stays blocked either way |
| Step 7 reviewer subagent dispatch changes | The prompt-file dispatch already returns 5 and the reviewer runs in the host harness; the observed silence lives in Step 8 |
| Tailing raw fixer or test-command child output inside ship-pr | The piped `executor` return value feeds existing gates; start plus elapsed-completion lines surface duration without changing gate inputs |
| New configuration keys for verbosity or log location | The documented state-dir template is the contract; one fixed behavior beats a second switch |
| Convergence round, settle-bound, exit-code, or JSON report changes | Spec 00132 already pinned those bounds; this specification only changes where lines are observable |

### Human-owned decisions

- Preferred default: forward ship-pr stderr live at the OS level in sdw-run Step 8, tee the same lines to a documented pollable file inside ship-pr, and add elapsed-completion lines at the long synchronous call sites. Rejected alternatives: converting `cmdRun` to asynchronous spawn (synchronous contract ripple across callers and tests for the same visible result); file-only output (a terminal operator sees another silent wait); terminal-only forwarding (a headless or host-agent operator loses the pollable artifact the issue asks for).
- Log identity: preferred default is `runId` when present, else the spec slug, matching the delegation shape (`--run-id` plus `--spec`); one stable path per run, appended across resume re-drives. Per-attempt timestamped files are the rejected alternative because the poll path must stay discoverable before the attempt starts.
- Granularity inside one long synchronous test or fixer command: preferred default is the existing start line plus a new elapsed-completion line. Elapsed ticks during such a call need an asynchronous executor conversion, the same blocker spec 00132 worked around by segmenting the native watch; the maintainer may commission that as a separate specification.
- The status stays `draft` until the maintainer confirms these defaults.

### Design Intent

Forward at the OS level, tee at the producer: sdw-run stops capturing ship-pr stderr into invisibility, ship-pr remains the single producer of progress lines and mirrors them to one documented file, and every synchronous contract (exit codes, JSON stdout, rounds, settle bounds) is preserved.

## Implementation Plan

### Prior Work Sweep

- Prior specifications read: 00132 (`.sdw/specs/00132-us-197-sdw-ship-pr-convergence-waits-lo.md`, elapsed progress lines and settle-bound preservation in ship-pr waits), 00179/00180/00193 (index rows and `ship_protocol.md` sections 3-4: PR body regeneration on reuse, already-merged observation, merged-PR shadowing), and 00195 (the run during which issue #317 was observed). Index rows 00170/00171 were checked and cover turbo guardrail limits, unrelated to wait logging.
- Code read: `skills/sdw-run/scripts/sdw_run.cjs` (Step 7 command mode line 3622, subagent dispatch lines 3634-3789, Step 7 CLI `spawnSync` line 3832, Step 8 announce lines 4166-4177, delegation spawn lines 4192-4230, `main` line 7319); `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs` (`buildDefaultFixerCommand` lines 563-600, `resolveStateDir` lines 602-610, `parseArgs` `--poll-pr` line 702, default `executor` line 1443, `log`/`warn` routing lines 1564-1565, test gate lines 1894-1899, `sleepWithProgress`/`summarizeChecks` lines 2174-2200, convergence round loop lines 2687-3029, fix executor calls lines 2802, 2806, 2889, 2895, `--json` emission lines 3606-3637); `skills/sdw-code-review/scripts/sdw_code_review.cjs` (git-only `spawnSync`/`execSync` calls, no long-running child); `skills/sdw-fixer/scripts/sdw_fixer.cjs` (`runVerification` line 284, `cmdRun` scoring log line 307); `skills/sdw-run/scripts/review_evaluator.cjs` (`resolveReviewConfig` lines 87-138); `skills/sdw-batch/scripts/batch_queue.cjs` line 727 (batch already inherits sdw-run stdio, so the fix reaches batch terminals unchanged).
- Tests read: `tests/sdw_ship_pr_wait_progress.test.cjs` (00132 progress, cadence, native-watch segmentation, test-gate announcement), `tests/sdw_ship_pr.test.cjs` (line 308 strictly parseable `--json` stdout, active-thread fixer paths from line 332), `tests/sdw_ship_pr_convergence_checks.test.cjs`, `tests/sdw_run_ack_prepare.test.cjs` (fake skills-root ship-pr stub harness, lines 71-137, reused for the delegation arrival test), `tests/sdw_run_resume_review_pending.test.cjs`.
- Tracker check on 2026-12-21: source `github/jpolvora/spec-driven-workflow#317`; no open duplicate covers delegated Step 8 output forwarding.

### Steps

1. **Forward ship-pr stderr live in sdw-run Step 8.** In `sdw_run.cjs` (Step 8 delegation block, lines 4175-4230): record `startedAt` before the spawn; extend the existing `Delegating delivery to sdw-ship-pr...` line with the pollable path `{stateDir}/ship-pr-{runId}.log` on the non-dry-run path (dry-run shares the `--dry-run` condition at line 4200), computed through `stateManager.resolveStateDir(targetRoot)`; change the spawn stdio from `['ignore', 'pipe', 'pipe']` to `['ignore', 'pipe', 'inherit']` so child stderr reaches the operator terminal as produced; keep stdout piped and the JSON parse at lines 4218-4230 unchanged; drop the dead `shipProc.stderr` read in the empty-stdout branch (lines 4213-4215) in favour of the existing exit-code fallback message; after `spawnSync` returns, log `[sdw-run Step 8] sdw-ship-pr finished after <elapsed>ms (exit <status or signal>); progress log: <path>` before the existing result handling.
   Done when: `node --test tests/sdw_00197_ship_pr_live_progress.test.cjs tests/sdw_run_ack_prepare.test.cjs` passes, with the new suite's CLI-level arrival test (fake ship-pr stub under a fake skills root, following the ack-prepare harness) showing a stub stderr progress chunk arriving at least 300ms before process exit, the delegation line naming the log path, and the completion line carrying elapsed time and status.

2. **Tee ship-pr log lines to the pollable file.** In `runShipPr` (`sdw_ship_pr.cjs`), after `config` and the `log`/`warn` definitions (lines 1445, 1564-1565): resolve the tee path once through the existing `resolveStateDir(projectRoot, config)` as `ship-pr-<runId or specSlug>.log`, active only when an identity exists and `dryRun` is false; wrap `log` and `warn` so each line still goes to its current destination (`console.error` under `--json`, otherwise `console.log`/`console.warn`) and is then appended to the file with `fs.appendFileSync` inside a try/catch that swallows write failures; create the state directory lazily on first append; export a `resolveShipPrLogPath(projectRoot, config, identity)` helper so tests pin the template, and emit one opening line naming the active log path. The filename template is the documented contract shared with Step 1; sdw-run computes the same template from its own `stateManager.resolveStateDir`.
   Done when: new unit tests in `tests/sdw_00197_ship_pr_live_progress.test.cjs` show the file at the documented path containing the opening line, a `Waiting for checks: elapsed` line, and the convergence completion line for a runId ship; a specSlug-only standalone ship tees to the slug path; no file appears without an identity or under dry-run; and a ship whose state directory cannot be written still completes with unchanged console routing.

3. **Add elapsed completion to long synchronous executor calls.** Add one local helper inside `runShipPr` beside the `log` definitions that runs an executor command, logs `[sdw-ship-pr] <label> finished after <ms>ms.` on success or `[sdw-ship-pr] <label> failed after <ms>ms: <message>` on throw, and rethrows unchanged. Route the four long call sites through it: the runAllTests test gate (line 1896, inside its existing try so the `tests` board row still records pass/fail), the failing-checks `reviewFixCommand` (line 2802) and its verification test command (line 2806), and the thread-fix effective command covering the sdw-fixer delegation (line 2889) and its verification test command (line 2895). Existing start lines at lines 1894, 2795, 2862/2882, and 2893 stay as the start evidence; `recordReviewTestSelection` duration recording is unchanged.
   Done when: `node --test tests/sdw_00197_ship_pr_live_progress.test.cjs tests/sdw_ship_pr_wait_progress.test.cjs tests/sdw_ship_pr.test.cjs tests/sdw_ship_pr_convergence_checks.test.cjs` passes, with ordered-event assertions showing each `finished after <ms>` line after its start line and the test-gate failure case still recording a failed board row.

4. **Document the observability contract.** In `ship_protocol.md` section 4.2, add the pollable log template, the runId-then-specSlug identity rule, append-across-resume behaviour, the dry-run and no-identity cases, and the `--json` stdout purity rule. In `orchestrator_protocol.md` section 7 (Delegation Contract, lines 273-293), add that Step 8 forwards ship-pr stderr live, announces the log path before spawning, and logs an elapsed completion line after, with stdout JSON consumption unchanged.
   Done when: both protocol files name the `ship-pr-<runId>.log` template and the live-forwarding behaviour, and `grep -n "ship-pr-" skills/sdw-ship-pr/references/ship_protocol.md skills/sdw-run/references/orchestrator_protocol.md` returns both.

5. **Regression sweep.** Run the focused sdw-run and sdw-ship-pr suites plus the full suite on Node 22; confirm the 00132 wait-progress assertions, the strict `--json` stdout test, the ack-prepare forwarding tests, and the review-pending resume tests stay green with no assertion weakened.
   Done when: the validation commands below pass and `npm test` passes on Node 22.

Exact files and symbols:

- `skills/sdw-run/scripts/sdw_run.cjs` (Step 8 delegation block lines 4175-4230: announce line 4177, `spawnSync` lines 4206-4210, JSON parse lines 4218-4230; `stateManager.resolveStateDir` from `skills/sdw-run/scripts/state_manager.cjs` line 10)
- `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs` (`runShipPr`, `log`/`warn` definitions lines 1564-1565, `resolveStateDir` lines 602-610, new `resolveShipPrLogPath`, new local logged-executor helper, call sites lines 1896, 2802, 2806, 2889, 2895)
- `skills/sdw-ship-pr/references/ship_protocol.md` (section 4.2 settle and polling)
- `skills/sdw-run/references/orchestrator_protocol.md` (section 7 Delegation Contract, lines 273-293)
- `tests/sdw_00197_ship_pr_live_progress.test.cjs` (new)
- Existing suites kept green: `tests/sdw_ship_pr_wait_progress.test.cjs`, `tests/sdw_ship_pr.test.cjs`, `tests/sdw_ship_pr_convergence_checks.test.cjs`, `tests/sdw_ship_pr_merge_settle.test.cjs`, `tests/sdw_run_ack_prepare.test.cjs`, `tests/sdw_run_resume_review_pending.test.cjs`

### Acceptance Criteria

- AC1: When sdw-run Step 8 delegates delivery to sdw-ship-pr, the system shall stream the child process stderr progress lines to the operator terminal as they are produced.
- AC2: When a non-dry-run Step 8 delegation starts, the system shall announce the pollable ship-pr log path before the child process starts.
- AC3: When sdw-ship-pr runs with a run id or a spec slug and dry-run is off, the system shall append every log and warning line to the documented `ship-pr-<identity>.log` file under the resolved state directory.
- AC4: When the delegated sdw-ship-pr process exits, the system shall log an sdw-run Step 8 completion line carrying the elapsed time and the child exit status or signal.
- AC5: When a long synchronous ship-pr command (test gate, review-fix command, sdw-fixer delegation, or review-fix test command) returns or throws, the system shall log a finished-after or failed-after line carrying its elapsed time.
- AC6: While sdw-ship-pr waits in the native check watch, the poll sleep, or the checks-start poll during a delegated run, the system shall show the existing elapsed progress lines on the operator terminal.
- AC7: The system shall keep sdw-ship-pr `--json` stdout strictly parseable as the single JSON report, with progress confined to stderr and the log file.
- AC8: The system shall preserve existing exit codes, convergence rounds, settle bounds, and the ship report shape.
- AC9: If the ship-pr log file cannot be written, then the system shall continue the ship with console routing unchanged.
- AC10: While a ship-pr run is dry-run or carries no run id and no spec slug, the system shall write no log file.
- AC11: The system shall pass the full `npm test` suite on Node 22.

## Invariants & Edge Cases

- Producers: ship-pr `log`/`warn` inside `runShipPr` produce every progress line (including `sleepWithProgress`, checks-start, native-watch, and merge-settle lines from spec 00132); the new logged-executor helper produces elapsed-completion lines; sdw-run Step 8 produces the delegation announce and completion lines.
- Consumers: the operator terminal and any host-agent poller consume the live stderr stream and the log file; sdw-run consumes only the child's piped stdout JSON (lines 4218-4230); sdw-batch already inherits sdw-run stdio (line 727), so batch terminals gain the same stream with no batch change; the ship report JSON shape is unchanged for programmatic consumers.
- Ordering keys: stderr inheritance preserves production order at the OS level, so the terminal and the log file both read in emission order; tee appends happen in log-call order; stdout JSON still arrives after process exit, exactly as today.
- Legacy data: run states, ship reports, and Step 8 outputs written before this change carry no log-file field and read unchanged; log files under `.sdw/state` are mutable state (gitignored in this repository) and never enter delivery commits, because `collectRunFiles` selects run files explicitly and state paths are excluded from gate hashing.
- Multi-attempt and failure-after-success sequences: resume re-drives Step 8 for the same run id append to the same log file, with each attempt's announce and opening lines separating attempts; a child failure still flows through the existing throw path to the failed Step 8 state and return code 1; a log-write failure at any point is swallowed and delivery continues.
- Dry-run and sandbox delegation: sdw-run forwards `--dry-run` to ship-pr under `--dry-run`/`--sandbox` (line 4200); the announce then carries no log path and ship-pr writes no file, while forwarded simulated lines still stream.
- No-identity standalone ships: terminal routing is byte-identical to today and no file is created.
- Concurrent ships for the same run id append line-wise and can interleave, matching the existing shared run-state racing assumption; concurrent different-run ships use different files.
- Custom `stateDir` values are honoured through the existing resolvers on both sides; the template is the only shared convention, documented in both protocols.
- Step 7 is untouched: subagent mode still returns 5 with the prompt-file contract, and command mode still inherits stdio.

### Negative Scenarios

- Delegated ship-pr fails with empty stdout: stderr progress is already visible live, the completion line names the exit status, and Step 8 records the same failure state and return code as today.
- Ship-pr log path unwritable (state directory is a file or read-only): the ship completes, terminal lines are unchanged, and stdout carries no extra output.
- Dry-run delegated ship: no log file is created and no log path is announced.
- Standalone ship without run id or spec slug: no log file, terminal progress unchanged.
- `--json` consumer: stdout still parses as one JSON document (pinned by `tests/sdw_ship_pr.test.cjs` line 308).
- Long fix or test command throws: a `failed after <ms>` line precedes the existing rethrow or gate failure, with rounds and exit codes unchanged.
- Resume after `review_pending`: the same log file gains the new attempt's lines by append; earlier attempts stay readable above them.
- Step 7 subagent dispatch: still pauses with exit 5 and the reviewer prompt file; no Step 8 forwarding is involved.

### Validation commands

```bash
node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00197-us-317-feat-sdw-ship-pr-surface-live-pr.md
node --test tests/sdw_00197_ship_pr_live_progress.test.cjs tests/sdw_ship_pr_wait_progress.test.cjs tests/sdw_ship_pr.test.cjs tests/sdw_ship_pr_convergence_checks.test.cjs tests/sdw_ship_pr_merge_settle.test.cjs tests/sdw_run_ack_prepare.test.cjs tests/sdw_run_resume_review_pending.test.cjs
npm test
```

## Memory Reconciliation

- Consulted: `sdw-memory` query on 2026-12-21 for "spec generator synthesizeCanonicalSpec validation fails area-conflict scaffold" returned constitution/history hints and the trap `single-use-abstractions`; prior specifications 00132, 00179, 00180, 00193, and 00195 plus the code and tests named in the Prior Work Sweep were read.
- Fixed by this spec: n/a because no consulted trap describes the pipe-captured stderr defect; the constitution and history hints are applied through the file-based log contract and the preserved synchronous interfaces.
- Not fixed: the consulted trap `single-use-abstractions` stays a general design discipline. This specification honours it by adding one tee wrapper around the existing `log`/`warn` pair and one logged-executor helper reused at four call sites instead of per-site logging helpers.
```

## Already-Satisfied Advisory

Non-blocking signals that this pending specification may already be satisfied by earlier work:

- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-general.md] area:general: Current state general collects cross-cutting execution controls that no single sdw- skill token owns: branching, specification metadata, test discipline, quality evaluation, harness dispatch, and model configuration. Branching is configuration-driven: presets and lanes model trunk-based, Git Flow, and environment-lane
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-general.md] area:general: Prefix Feature --- --- 00027 LLM-Judge Conformance Scoring 00040 SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync 00041 Versioned spec files for creation, editing, and drift repair 00042 Reduce repeated full test suite runs during task implementation 00063 Orchestrator checkpoint commits
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Current state sdw-run executes exactly one specification through an eight-step, state-backed pipeline, from ingestion and refinement through implementation, scoring, delivery, review, and pull-request shipping. Step 1 resolves the project root, creates isolated run state under .sdw/state/{runId}.state.json , activates
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Prefix Feature --- --- 00001 SDW Implement Orchestrator Skill 00004 Rename sdw-implement to sdw-orch (sdw-orchestrator) 00005 SDW Orchestrator Multi-Spec Batch Execution 00010 SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees 00013 SDW Orchestrator Refinement Step & Pre-
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-ship-pr.md] area:sdw-ship-pr: Current state sdw-ship-pr owns the delivery tail: pre-PR verification gates, branch publishing, pull-request creation or reuse, check polling, review-thread convergence, and merge handoff. It runs standalone or as the sdw-run Step 8 delegate, carrying the active run id and specification slug into its gates and evidence
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-ship-pr.md] area:sdw-ship-pr: Prefix Feature --- --- 00024 SDW Ship PR Skill — Standalone Delivery, SCM Submission, and Review Convergence 00050 sdw-ship-pr native pre-PR enforcement: gate shipping on run-state evidence and discovered consumer prepare obligations 00059 SDW Review Thread Fidelity — Full Thread Content in list-threads and the Fixer I
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-batch.md] area:sdw-batch: Current state sdw-batch coordinates a queue of specifications by delegating each item to sdw-run as an independent single-specification run; the batch only queues, waits, and records outcomes. run <specPath...> validates every specification path before creating anything, then writes the queue manifest at .sdw/state/bat
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-batch.md] area:sdw-batch: Prefix Feature --- --- 00039 SDW Batch Skill — Multi-Spec Queue Delegating to Single sdw-orch Runs 00046 Unattended Batch Retro Follow-Up — Queued Specs From Retrospective Candidates 00095 fix: sdw-batch shall await pull-request convergence and merge before starting the next queued spec 00107 Retro RETRO-001: sdw-batch
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-scm.md] area:scm: Current state scm is the explicit source-control surface: one configured provider drives GitHub or Azure DevOps operations, repository automation runs through GitHub Actions, and imported tracker items close through the delivering pull request. scmProvider in .sdw/config.json selects the active provider ( github or azu
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-scm.md] area:scm: Prefix Feature --- --- 00011 GitHub Actions Integration — CI, Agentic Code Review, and Skills Distribution 00012 SCM Provider Selection — Explicit GitHub/Azure DevOps Routing with Safe Disable 00051 issue linkage: imported SCM issues close automatically when the implementing pull request references the source item id 0
