---
id: "609"
slug: 00609-us-609-feat-sdw-batch-concurrent-sessio
title: "feat(sdw-batch): concurrent-session guard at batch/working-tree level"
source: github
sourceIssue: 609
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/609
type: feature
status: implemented
specDate: 2027-01-02
---
# feat(sdw-batch): concurrent-session guard at batch/working-tree level

Goal: Prevent two mutating `sdw-batch` sessions from silently racing in the same checkout by checking for an existing active (`in_progress` / `paused`) batch manifest before starting a new batch, while leaving read-only watchers/monitors/retros allowed and offering an explicit `--force` override.
Why: During `batch-1798858874868`, a concurrent agent session edited `.sdw/specs/` and `index.specs.md` in the same tree, causing `sdw-doctor` failures and index churn.
User-visible change: Starting a second `sdw-batch run` in a checkout that already has a non-terminal batch exits non-zero naming the active batch id, status, and current item unless `--force` is supplied.
Scope: `skills/sdw-batch/scripts/batch_queue.cjs` and nested `await t.test(...)` regression subtests in `tests/sdw_batch.test.cjs`.
Out of scope: Replacing the per-spec `sdw-run` start guard, adding a daemon, or blocking read-only commands (`status`, `sdw-monitor`, `sdw-retro`, `sdw-watch-verify`).
Human-owned decisions: Use existing batch manifest state files (no new lockfile daemon) and provide an explicit `--force` escape hatch for stale-batch recovery.

## Implementation Plan

### Prior Work Sweep

`skills/sdw-batch/scripts/batch_queue.cjs` creates `.sdw/state/batch-{batchId}.json` in `cmdRun` / `createBatchManifest` without checking whether another manifest in `config.stateDir` currently has `status: 'in_progress'` or `'paused'`.

### Steps

1. In `skills/sdw-batch/scripts/batch_queue.cjs`, add a helper `findActiveBatchManifest(config)` that scans `config.stateDir` for `batch-*.json` files whose `status` is `'in_progress'` or `'paused'`.
   Done when: Returns the active manifest summary (`batchId`, `status`, `currentIndex`, current item slug) or `null` when all existing manifests are terminal (`completed`, `completed_with_errors`, `halted`).
2. Before creating a new batch manifest on `run` (when not `--dry-run` and not `--force`), refuse with non-zero exit if `findActiveBatchManifest()` returns an active batch, printing the holder's `batchId`, `status`, current item, and recovery options (`sdw-batch resume <id>` or `--force`).
   Done when: Starting a new batch alongside an `in_progress`/`paused` batch fails closed with actionable evidence, while `--force` and read-only `status` remain permitted.
3. Add nested `await t.test(...)` regression subtests in `tests/sdw_batch.test.cjs` covering refusal on `in_progress`/`paused` manifests, allowance on terminal manifests, `--force` override, and read-only `status` continuing to work.
   Done when: All new nested subtests pass and `conformance_tests.cjs audit --check` exits `0`.

Exact files and symbols: `skills/sdw-batch/scripts/batch_queue.cjs`, `skills/sdw-batch/scripts/sdw_batch.cjs`, `tests/sdw_batch.test.cjs`.

## Acceptance Criteria

- AC1: When `sdw-batch run` is invoked without `--force` or `--dry-run` while another `batch-*.json` manifest in `stateDir` has status `in_progress` or `paused`, the system shall exit non-zero without creating a new manifest and print the active `batchId`, status, and current item.
- AC2: Where `--force` is passed to `sdw-batch run`, the system shall allow starting a new batch even when a prior non-terminal manifest exists.
- AC3: While another batch manifest is `in_progress` or `paused`, the system shall allow read-only `sdw-batch status` to continue to succeed without being blocked.
- AC4: When all existing `batch-*.json` manifests are terminal (`completed`, `completed_with_errors`, `halted`), the system shall allow starting a new batch without `--force`.

## Invariants & Edge Cases

- Producers: `sdw-batch` writes `.sdw/state/batch-*.json` manifests (AC1, AC2, AC4).
- Consumers: `sdw-batch run`, `sdw-batch status`, `sdw-monitor`, and `sdw-watch-verify` read batch manifests (AC1, AC3).
- Ordering keys: Scan ignores unreadable/malformed JSON files and inspects deterministic sorted filenames (AC1).
- Legacy data: Existing manifests without `currentIndex` still trigger refusal when `status` is `in_progress`/`paused` (AC1).
- Multi-attempt and failure-after-success sequences: Running `sdw-batch run --dry-run` never creates a manifest and is never blocked by an active batch (AC1).

## Notes

- Imported from github as item #609.
- Zero runtime npm dependencies; Node.js 22.20+ CommonJS (`.cjs`).

## Out of Scope

| Feature | Reason |
|---------|--------|
| Replacing per-spec `sdw-run` start guard | Both guards protect different scopes |
| Background lock daemon | Zero-daemon guarantee |

## Assumptions & Open Questions

| Assumption | Chosen default | Rationale | Confirmed |
|------------|----------------|-----------|-----------|
| Override flag | Reuse `--force` | Matches existing CLI convention for stale-holder recovery | y |

## Definition of Ready (DoR)

| Readiness Item | Requirement | Verification Method |
|----------------|-------------|---------------------|
| Specification schema | YAML frontmatter and EARS criteria valid | Run `validate_spec.cjs --mode=authoring` |
| Regression coverage | Nested subtests in `tests/sdw_batch.test.cjs` | Run `node --test` on touched file |

## Validation & Observation Notes

### Telemetry & Observable Signals

- Refusal message names the active `batchId`, status, current item, and `--force` / `resume` recovery hint.

### Negative & Failing Test Scenarios

- Starting a batch alongside an `in_progress` manifest exits non-zero and writes no new manifest (AC1).
- Starting a batch alongside a `completed` manifest succeeds without `--force` (AC4).

### Validation commands

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00609-us-609-feat-sdw-batch-concurrent-sessio.md`
- `node --test tests/sdw_batch.test.cjs`
- `node skills/sdw-run/scripts/conformance_tests.cjs audit --check`

## Memory Reconciliation

- Consulted: `sdw-memory` query returned no blocking trap for batch start guards.
- Fixed by this spec: n/a because no tracked trap matches concurrent batch manifests.
- Not fixed: n/a because no related trap was left unaddressed.
