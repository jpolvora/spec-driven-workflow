# Area — sdw-batch
<!-- sdw-constitution:managed area:sdw-batch -->
<!-- sdw-constitution:agent-state area:sdw-batch -->
<!-- synthesized-through: 305 -->
## Current state

`sdw-batch` coordinates a queue of specifications by delegating each item to `sdw-run` as an independent single-specification run. The batch validates all queued paths up front, persists a manifest before delegating the first item, runs exactly one `sdw-run` at a time, and records outcomes without duplicating implementation, scoring, review, commit, or shipping logic.

As items progress, `sdw-batch` manages pause/resume continuity, merge convergence, harness-change reload notices, retrospective follow-up queuing, and optional continuous loop discovery. Exit `0` advances the queue unless `automation.autoMerge` is enabled and the item's pull request is still open (recording `awaiting_merge`); exit `4` (dispatch) or `5` (judgment) pauses the queue with the item's `runId` preserved for `resume`. In `--loop` mode, open SCM issues are discovered, imported, validated, committed to the integration branch, and stably ordered into the pending queue tail by specification priority (`urgent` > `high` > `mid` > `low`).

Neighboring areas stay cleanly separated: `sdw-run` owns every pipeline step, `state.mode` lock, and run-state file; `sdw-spec` owns registry status and imports; `sdw-retro` produces candidate reports consumed by the follow-up stage; `sdw-ship-pr` owns pull-request shipping and merge evidence; `sdw-watch-verify` observes active and halted/finished batches read-only (inspecting merged PRs and open PRs of `failed` items via isolated `/tmp` head-commit archives without editing the watched tree, anchored by `skills/sdw-watch-verify/scripts/watch_verify.cjs` for `.sdw/verify/<batchId>.json` state tracking, read-only guard enforcement rejecting mutating `sdw-run`/`sdw-batch` calls, and contained `/tmp` archive cleanup); and `sdw-router` routes multi-spec requests here while presenting the Batch Queue Table ahead of the `sdw-run` Run Progress & Model Table during active batch sessions. For working-tree hygiene, `sdw-cleanup` reads batch manifests, ship-pr logs, runner dispatch records, and scm-created receipts as read-only evidence, classifying them `disposable` only when backed by terminal batch, run-state, dispatch, or registry evidence and failing safe to `keep` or `warn` otherwise.

## Architecture & stack

- **Binding observable contracts:** the `sdw-batch` CLI subcommands and flags, `.sdw/state/batch-{batchId}.json` manifest schema, item status values, pause exit codes (`4` and `5`), wall-clock timing display and `--json` raw output contract, and single-run delegation boundary with `sdw-run` must remain observable across rebuilds.
- Current stack choice: Node.js >=22.20.0 (replaceable); implemented using CommonJS `.cjs` modules and standard-library APIs.

## Business rules

- Every queued specification path is validated before creating a manifest or delegating work; a missing file rejects the entire batch cleanly.
- Before starting a new mutating batch or resuming a paused batch while another manifest in `stateDir` is `in_progress` (or `in_progress`/`paused` for `run`), `sdw-batch` refuses with a non-zero exit naming the holder `batchId`, status, and current item unless `--force` is supplied; `--dry-run` and read-only `status` remain unblocked.
- Exactly one delegated `sdw-run` executes at a time, and no `sdw-run` step logic is duplicated inside `sdw-batch`.
- Specifications already `completed` or `archived` in `index.specs.md` are skipped as `already_implemented` unless the item records an existing run whose state is `paused`, `in_progress`, `completed`, or `failed`—reconciling completed runs and re-delegating non-terminal runs with their recorded `runId` so paused or failed items are never masked as implemented.
- Delegation keys on recorded run-state status first, then on the locked `state.mode`; resuming a failed turbo run invokes `sdw-run resume --run-id <recordedId>` with its recorded turbo flags so Steps 3, 5, and 7 remain skipped as turbo and the judge is never dispatched.
- A failed item halts the queue unless `--continue-on-error` is supplied.
- When `automation.autoMerge` is enabled, exit `0` with an open pull request marks the item `awaiting_merge`, pauses the manifest, and blocks the next item until observed pull-request state reaches `MERGED`; failing checks, unresolved blocking review threads, a refused merge, or an unrecognized state keep the item paused with the blocking reason. When `MERGED` is observed, `sdw-batch` reconciles a stale `failed` or `awaiting_merge` run state to `completed` (preserving `steps[8].output` and recording `reconciledFrom`) without failing on unreadable, missing, or escaping run-state paths, and `sdw-retro` parses recorded Step 8 error counts when structured `reviewConvergence` is absent.
- When `automation.autoMerge` is disabled, exit `0` advances normally while recording the open pull request number and state.
- Follow-up items created from retrospective candidates carry `followUpDepth: 1`: their own candidates are summarized as `depth-exceeded` and never queued again, and follow-up failures are recorded without prompting or halting the queue.
- Status rendering and transition tables are pure and read-only: they never write the manifest or run state, and a transition-render failure never alters delegation outcomes or halts the queue.
- `sdw-batch` never refines specifications; refinement happens only via an explicit `sdw-run` second pass.

## Features / behavior

- **Queue execution and pause/resume:** `run` validates paths, writes the manifest, prints the initial queue table, and delegates sequentially; `resume` continues paused or `awaiting_merge` items, reconciles completed runs without re-execution, and fast-forwards the work branch to the synchronized integration tip after a merge.
- **Status and dual-table reporting:** `status` auto-selects the newest manifest by mtime when no `batchId` is given, prints aligned `# | Spec | Status | Step | Mode | PR | Elapsed` columns with UTC `Started:`/`Ended:`/`Elapsed:` headers and human durations (`Ns`, `NmNNs`, `NhNNm`), truncates long slugs with an ellipsis, and renders `-` for missing values. Active batch sessions print the Batch Queue Table followed by the `sdw-run` Run Progress & Model Table. Missing manifests print `No batch running` guidance and exit `0`; an explicit unknown id exits non-zero.
- **Wall-clock timing:** manifest `startedAt` is stamped at creation and `endedAt` at terminal states (`completed`, `completed_with_errors`); each item stamps `startedAt` once on first delegation, clears `endedAt` on re-delegation, and stamps `endedAt` on terminal transitions. Legacy manifests without timestamps fall back to `durationMs` without migration.
- **Harness-change reload detection:** records a `harnessDigest` of `skills/`, `.agents/skills/`, and root instructions at HEAD per delegation; when changed since the previous completed item, prints a notice naming the previous slug and changed files and records `harnessReload` (`previousSlug`, `changedFiles`, `atHead`) for the next item's run state and Step 2 artifact.
- **Retro follow-up stage:** after each completed item with `state.retro.reportJson`, applies `retro.followUp` (`queue` creates draft specs for `critical`/`high` candidates and appends them; `record` writes `.sdw/state/batch-{batchId}.followups.md`; `none` skips reading).
- **Continuous loop mode:** when `--loop` is active (`policy.loop: true`), each post-merge iteration boundary queries open issues from `scmProvider`, skips issues already backed by a spec or queued/delivered, imports new issues in ascending numeric order, validates with `validate_spec.cjs --mode=authoring`, syncs `index.specs.md`, commits to the integration branch, and stably reorders only the pending tail by priority (`urgent` > `high` > `mid` > `low`, absent as `mid`, ties preserved; optional priority judge override via `_loopDeps`). An open issue whose matching `.md` spec file already exists on disk in `{specsDir}` (tracked or untracked) is skipped untouched even when `manifest.loopError` or `manifest.loopFailedIssues` references that issue; retries continue when no matching file exists on disk. Validation or provider failures pause the loop with `loopError` and leave queue order unchanged; zero new issues with no pending items completes with exit `0`.
- **Turbo selection:** snapshots `turboBatch` (`auto`, `on`, or `off`) and resolved guardrail limits (`acLimit`, `targetFileLimit`) into manifest `policy` at creation, ignoring mid-batch config edits on resume. Each item records `modeDecision` using the shared `dagPlanner.resolveDeclaredTargetFiles` count.
- **Sync integration:** runs `sdw-spec sync` after each completed item unless `--no-sync` is supplied.

## Data & state

- Persists `.sdw/state/batch-{batchId}.json` containing `policy` (including `loop`, `acLimit`, `targetFileLimit`), timing fields (`startedAt`, `endedAt`, `updatedAt`), and `queue[]` items (`index`, `spec`, `slug`, `status`, `runId`, `deliveryCommit`, `durationMs`, `startedAt`, `endedAt`, `error`, `modeDecision`, `harnessDigest`, `harnessReload`, `retroFollowUp`).
- Batch item statuses render verbatim: `pending`, `in_progress`, `awaiting_implementation`, `awaiting_judgment`, `awaiting_merge`, `completed`, `already_implemented`, and `failed`.
- Writes `.sdw/state/batch-{batchId}.followups.md` when `retro.followUp` is `"record"`.
- Reads run state produced by `sdw-run` and `index.specs.md` produced by `sdw-spec` without mutating either directly.

## Configuration

- `retro.followUp`: `"queue"` (default), `"record"`, or `"none"`.
- `automation.autoMerge`: boolean enabling `awaiting_merge` pausing until pull-request merge is observed.
- `turboBatch`: `"auto"`, `"on"`, or `"off"` (absent reads `"off"`), overridden by `--turbo`.
- `turboGuardrailMaxAcs`: default `15`; `turboGuardrailMaxTargetFiles`: default `6`.
- `scmProvider`: used by `--loop` mode to discover open issues; `none`, unsupported, missing, or unauthenticated fails closed paused with a non-zero exit.

## Interfaces

- `node skills/sdw-batch/scripts/sdw_batch.cjs run <specPath...> [--dry-run] [--turbo] [--loop] [--root <path>] [--batch-id <id>] [--continue-on-error] [--no-sync] [--json]`
- `node skills/sdw-batch/scripts/sdw_batch.cjs resume [batchId] [--loop] [--root <path>] [--continue-on-error] [--no-sync] [--json]`
- `node skills/sdw-batch/scripts/sdw_batch.cjs status [batchId] [--root <path>] [--json]`
- Exit codes: `0` (completed or no-batch `status`), `4` (awaiting implementation dispatch), `5` (awaiting judgment), non-zero on invalid paths, unknown explicit id, or halted failure.

## Constraints

- Node.js >=22.20.0 with CommonJS `.cjs` modules and standard-library APIs only.
- Zero runtime npm dependencies and portable paths inside the project root.
- Multi-spec execution lives exclusively here; `sdw-run` accepts only a single specification path.
- Clock skew (`now` before `startedAt`) clamps displayed elapsed time to `0s`.

## Vocabulary

- **Queue manifest**: `.sdw/state/batch-{batchId}.json`, the durable record of queued items, policy snapshot, timing, and outcomes.
- **awaiting_merge**: paused item state indicating a delegated run completed with an open pull request under `automation.autoMerge`.
- **followUpDepth**: integer depth bound (`1` for retro-generated draft specs) preventing recursive follow-up queuing.
- **Loop mode**: continuous `--loop` operation importing newly opened SCM issues between completed items.

<!-- /sdw-constitution:agent-state -->

## Delivered features

| Prefix | Feature |
|---|---|
| 00039 | SDW Batch Skill — Multi-Spec Queue Delegating to Single sdw-orch Runs |
| 00046 | Unattended Batch Retro Follow-Up — Queued Specs From Retrospective Candidates |
| 00095 | fix: sdw-batch shall await pull-request convergence and merge before starting the next queued spec |
| 00107 | Retro RETRO-001: sdw-batch resume must reconcile paused run before already-implemented registry skip |
| 00113 | sdw-batch: guarantee next run reloads harness changed by previous spec (harness-change notice + reload record) |
| 00143 | fix(sdw-batch, sdw-run): re-delegating a failed turbo run re-enters full DAG/judge path while mode stays locked turbo |
| 00146 | feat(sdw-batch): status auto-shows a queue table with batch state (or clear no-batch/paused messaging) |
| 00163 | feat(sdw-batch): queue table shows start/end/elapsed timing per item and whole queue |
| 00432 | Add --loop flag to sdw-batch for continuous SCM issue import and enqueue |
| 00424 | Docs-only launch polish: highlight delivered batch features and add a top-10 home-page power list |
| 00451 | Fix stale sdw-batch constitution marker so sdw_project check passes |
| 00440 | Scope sdw-batch --loop import commits to the imported spec and index only |
| 00458 | Reorder pending sdw-batch --loop queue items by verification priority |
| 00501 | feat(sdw-batch,sdw-run,sdw-router): Dual status/progress tables for sdw-batch and sdw-run sessions |
| 00488 | Sync area-sdw-batch constitution marker after 00440 fold reintroduces drift |
| 00535 | fix(sdw-cleanup): classify completed batch manifests, ship logs, runner payloads, and scm-created receipts |
| 00596 | fix(sdw-batch): skip already-authored untracked specs in --loop issue discovery |
| 00605 | fix(sdw-batch,sdw-run): reconcile run-state terminal status with batch item status (00598 divergence) |
| 00609 | feat(sdw-batch): concurrent-session guard at batch/working-tree level |
| 00607 | feat(sdw-watch-verify): cover halted-batch open PRs, not only merged PRs |
| 00618 | fix(sdw-watch-verify): --auto produced no probes or issues (collapse into sdw-batch); add deterministic runner anchor |
<!-- /sdw-constitution:managed -->
