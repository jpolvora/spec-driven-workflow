---
id: "432"
slug: 00432-us-432-add-loop-flag-to-sdw-batch-for-c
title: "Add --loop flag to sdw-batch for continuous SCM issue import and enqueue"
source: github
sourceIssue: 432
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/432
type: feature
status: implemented
specDate: 2026-12-27
---
# Add --loop flag to sdw-batch for continuous SCM issue import and enqueue

**Goal:** Add an explicit `--loop` switch (default `false`) to `sdw-batch run` and `sdw-batch resume` that polls the configured SCM tracker (`github` / `azure-devops`) at each queue iteration for newly filed open issues, imports and refines them into local specs, commits them to the integration branch, and appends them to the active batch queue until no unimported open issues remain.

**Why:** When running `sdw-batch` alongside a parallel `sdw-watch-verify --auto` session, the verifier inspects each merged PR and files new GitHub issues for any findings. Without a continuous loop mode, `sdw-batch` finishes after its initial queue and misses the newly filed issues, forcing manual re-import and a second batch run.

**User-visible change:** Passing `--loop` to `sdw-batch run <specPath...> --loop` (or `sdw-batch resume <batchId> --loop`, or setting `loop: true` in the batch manifest policy) enables continuous issue discovery between queue items. When `--loop` is omitted, `loop` defaults to `false` and `sdw-batch` preserves its existing finite-queue behavior.

**Scope:** `sdw-batch` CLI argument parsing (`parseArgs`), batch manifest policy (`loop: boolean`), per-iteration open-issue discovery via the unified SCM provider (`github` / `azure-devops`), duplicate/already-delivered filtering, `sdw-spec import` + `validate_spec.cjs --mode=authoring` + `sdw-spec sync` + surgical commit on the integration branch before advancing, `sdw-batch` skill/protocol docs, and unit/integration tests with mocked SCM/spec runners.

**Out of scope:** Modifying `sdw-watch-verify`, changing `sdw-run` single-spec pipeline steps, auto-closing issues without PRs, or polling when `scmProvider` is disabled (`none`).

**Human-owned decisions:** None — `--loop` defaults to `false`, stores `policy.loop` in `.sdw/state/batch-{batchId}.json` so `resume` preserves it, and stops with a clear diagnostic if an imported issue fails authoring validation or SCM authentication.

## Implementation Plan

### Prior Work Sweep

Inspected `skills/sdw-batch/scripts/sdw_batch.cjs` (`parseArgs`, `main`), `skills/sdw-batch/scripts/batch_queue.cjs` (manifest creation, `runBatch`, `resumeBatch`, item advance and `followUp` queue insertion), `skills/sdw-spec/scripts/sdw_spec.cjs` (`import`, `sync`), `skills/sdw-spec/references/scm_contract.md` (provider list/view commands), and `skills/sdw-batch/SKILL.md`. Existing `retro.followUp` already appends follow-up specs to `manifest.queue`; `--loop` extends queue replenishment to open SCM issues between iterations using the same queue-append model.

### Ordered Steps

1. **Add `--loop` flag and manifest policy field.**
   In `skills/sdw-batch/scripts/sdw_batch.cjs` (`parseArgs`) and `skills/sdw-batch/scripts/batch_queue.cjs` (manifest initialization and resume), parse `--loop` (default `false`) and persist `policy.loop` in `.sdw/state/batch-{batchId}.json`, honoring `--loop` on `resume` or reading `manifest.policy.loop`.
   - Done when: `sdw-batch run ... --loop` records `policy.loop: true` and omits/defaults `false` when `--loop` is absent.

2. **Discover, filter, import, validate, and enqueue new SCM issues at each iteration.**
   In `skills/sdw-batch/scripts/batch_queue.cjs`, between item completion/sync and selecting the next pending item (and when the queue becomes empty while `policy.loop === true`), query open issues from `scmProvider` (`gh issue list --state open --json number,title,url` or `az` equivalent), exclude issues whose `id` is already present in `.sdw/specs/*.md` frontmatter (`source` + `id`) or in `manifest.queue` or recorded as delivered in `.sdw/state/`, import each new issue via `sdw-spec import`, validate with `validate_spec.cjs --mode=authoring`, run `sdw-spec sync`, commit the new spec files cleanly on the integration branch (`develop` / `baseBranch`), and append the new spec path to `manifest.queue`.
   - Done when: each iteration discovers newly filed open issues, enqueues them without duplicating existing specs, and exits the loop cleanly when zero new open issues remain.

3. **Document `--loop` and add regression tests.**
   Update `skills/sdw-batch/SKILL.md` and `skills/sdw-batch/references/batch_protocol.md` to document `--loop` (default `false`), manifest `policy.loop`, and co-working with `sdw-watch-verify --auto`. Add focused tests in `tests/sdw_batch_loop.test.cjs` covering default `false`, `--loop` discovery and enqueueing across iterations, duplicate-issue skipping, and clean termination when no open issues remain.
   - Done when: `node --test tests/sdw_batch_loop.test.cjs` and existing `tests/sdw_batch*.test.cjs` pass with exit code `0`.

### Exact Files and Symbols

- `skills/sdw-batch/scripts/sdw_batch.cjs` (`parseArgs`, `main`)
- `skills/sdw-batch/scripts/batch_queue.cjs` (`createManifest`, `runBatch`, `resumeBatch`, new `discoverAndEnqueueOpenIssues` helper)
- `skills/sdw-batch/SKILL.md` (Subcommands, Behavior)
- `skills/sdw-batch/references/batch_protocol.md` (Manifest schema, `--loop` queue replenishment)
- `tests/sdw_batch_loop.test.cjs`

### Acceptance Criteria

- AC1: When `--loop` is omitted, the system shall default `policy.loop` to `false` and terminate after all initial (and retro follow-up) queue items complete without querying open SCM issues.
- AC2: When `--loop` is passed to `sdw-batch run` or `sdw-batch resume`, the system shall record `policy.loop: true` in the batch manifest and preserve it across pauses and resumes.
- AC3: While `policy.loop` is `true`, at each iteration boundary after an item completes and the integration branch is synchronized, the system shall query open issues from the configured `scmProvider` and skip any issue already backed by a spec in `{specsDir}` or already queued/delivered.
- AC4: When new unimported open issues are found during a `--loop` iteration, the system shall import each issue via `sdw-spec import`, validate it with `validate_spec.cjs --mode=authoring`, sync `index.specs.md`, commit the imported spec(s) to the integration branch, and append them to `manifest.queue`.
- AC5: When a `--loop` iteration finds zero new unimported open issues and no pending items remain in `manifest.queue`, the system shall mark the batch `completed` and exit `0`.
- AC6: When `scmProvider` is unavailable or unauthenticated while `--loop` is active, the system shall fail closed with an explicit diagnostic rather than silently dropping `--loop`.

## Invariants & Edge Cases

- **Producers & consumers:** `batch_queue.cjs` produces `policy.loop` and appends imported specs to `manifest.queue`; `sdw-batch status` and `resume` consume the updated queue without special-casing loop-added items.
- **Ordering keys:** open issues are appended in stable ascending numeric issue-id order after existing queued and retro follow-up items.
- **Legacy data:** existing batch manifests without `policy.loop` default to `false` and preserve their finite-queue behavior.
- **Multi-attempt/failure-after-success sequences:** resuming a paused or failed `--loop` batch preserves `policy.loop` and never re-imports already imported issue IDs.
- **INV1 (AC3) Idempotency & duplicate prevention:** Issue IDs are matched against existing spec frontmatter (`source` + `id`) and current `manifest.queue` entries so an issue already imported or in-flight is never imported twice.
- **INV2 (AC4) Clean branch invariant:** Issue import and commit happen only on the synchronized integration branch between runs, never on a dirty feature branch.

### Negative scenarios

- NS1 (AC1): Omitting `--loop` must never query `gh issue list` or enqueue external open issues after the initial queue finishes.
- NS2 (AC3): An open issue whose `id` is already present in `.sdw/specs/*.md` frontmatter must not be re-imported or duplicated in `manifest.queue`.
- NS3 (AC6): When `gh` is unauthenticated or `scmProvider` is `none` with `--loop`, `sdw-batch` must exit non-zero with a clear error instead of silently completing as if zero issues existed.
- NS4 (AC4): When `validate_spec.cjs --mode=authoring` fails on a newly imported issue, `sdw-batch` must halt/pause with a clear validation error rather than delegating an invalid spec to `sdw-run`.

### Validation commands

- `node --test tests/sdw_batch_loop.test.cjs tests/sdw_batch.test.cjs tests/sdw_batch_resume_reconcile.test.cjs`
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>`

## Memory Reconciliation

- Consulted: `sdw-memory.cjs` / vault query checked during authoring; no conflicting loop spec exists (`retro.followUp` provides the queue-append precedent).
- Fixed by this spec: n/a (new feature spec).
- Not fixed: n/a.
