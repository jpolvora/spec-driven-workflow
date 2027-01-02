---
id: "596"
slug: 00596-us-596-fix-sdw-batch-skip-already-autho
title: "fix(sdw-batch): skip already-authored untracked specs in --loop issue discovery"
source: github
sourceIssue: 596
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/596
type: bugfix
status: implemented
specDate: 2027-01-02
---
# fix(sdw-batch): skip already-authored untracked specs in --loop issue discovery

Goal: Prevent `sdw-batch --loop` from halting with `Overwrite rejected without --force` when an open SCM issue already has a matching specification file on disk (tracked or untracked), including after a prior `loopError` mentioned that issue number.
Why: In `batch-1798848272047`, `failedLoopIssueKeys()` caused `--loop` to retry importing issue `#584` even though a valid spec `.sdw/specs/00584-...md` already existed on disk, halting the loop on `sdw-spec import`'s overwrite refusal.
User-visible change: When an open GitHub or ADO issue already has a matching spec file on disk in `{specsDir}`, `sdw-batch --loop` skips re-importing it (or keeps it cleanly out of the overwrite-error path) and continues discovery without halting.
Scope: `skills/sdw-batch/scripts/batch_queue.cjs` (`knownLoopIssueKeys`, `failedLoopIssueKeys`, `discoverAndEnqueueOpenIssues`) and nested `await t.test(...)` regression subtests in `tests/sdw_batch.test.cjs`.
Out of scope: Changing `sdw-spec import` overwrite protection (`--force` refusal), deleting existing draft specs on disk, or changing non-loop batch queue behavior.
Human-owned decisions: Never auto-overwrite an existing specification file in `{specsDir}` during `--loop` discovery.

## Implementation Plan

### Prior Work Sweep

Inspected `skills/sdw-batch/scripts/batch_queue.cjs`:
- `knownLoopIssueKeys()` (lines 742–770) already scans all `.md` files in `config.specsDir` with `fs.readdirSync`, including untracked files.
- `failedLoopIssueKeys()` (lines 720–740, spec `00439`) extracts issue numbers from `manifest.loopError` and `manifest.loopFailedIssues` so a previously failed import can be retried on resume.
- When `failed.has(key)` is true, `knownLoopIssueKeys()` omits `key` from `known` (lines 767–769), so `discoverAndEnqueueOpenIssues()` calls `defaultImportLoopIssue()` (line 1089) even when a valid spec file for that issue already exists on disk (e.g., authored/refined manually between pause and resume). `spec_creator.cjs` line 1531 then throws `Specification for remote work item #<id> already exists on disk (...). Overwrite rejected without --force.`, halting `--loop`.

### Steps

1. Add a helper in `skills/sdw-batch/scripts/batch_queue.cjs` that locates an existing on-disk spec file in `config.specsDir` matching `(provider, numericId)` via `parseFrontmatterFields()`.
   Done when: The helper finds matching `.md` files in `config.specsDir` regardless of git tracking status and ignores `index.specs.md`.
2. In `discoverAndEnqueueOpenIssues()` (before calling `importIssue`), when an open issue is not in `known` (for example because `failedLoopIssueKeys()` flagged it for retry) AND a matching spec file already exists on disk in `config.specsDir`, skip calling `importIssue` instead of triggering an overwrite error, increment `skipped`, and preserve the existing spec file untouched. Keep the `00439` retry behavior when no matching spec file exists on disk.
   Done when: An open issue backed by an existing spec file on disk never invokes `importIssue`, while a previously failed issue with no file on disk still retries `importIssue`.
3. Add nested `await t.test(...)` regression subtests inside the existing `sdw-batch` loop test file under `tests/` covering: (a) untracked spec on disk with no `loopError` is skipped, (b) untracked spec on disk whose issue number also appears in `manifest.loopError` is skipped without calling `importIssue`, and (c) issue in `manifest.loopError` with no spec file on disk still retries `importIssue`.
   Done when: All new nested subtests pass and the existing `sdw-batch` test suite stays green within the top-level corpus ceiling.

Exact files and symbols: `skills/sdw-batch/scripts/batch_queue.cjs` (`knownLoopIssueKeys`, `failedLoopIssueKeys`, `discoverAndEnqueueOpenIssues`), `tests/sdw_batch.test.cjs`.

## Acceptance Criteria

- AC1: When `sdw-batch --loop` discovers an open GitHub or Azure DevOps issue that already has a matching `.md` specification file (tracked or untracked) in `{specsDir}`, the system shall not call `sdw-spec import` for that issue and shall not halt with an overwrite error.
- AC2: While `manifest.loopError` or `manifest.loopFailedIssues` references an issue number whose specification file already exists on disk in `{specsDir}`, the system shall preserve that existing file untouched and skip re-import instead of halting on overwrite refusal.
- AC3: When `manifest.loopError` or `manifest.loopFailedIssues` references an issue number that has no specification file on disk in `{specsDir}`, the system shall still retry importing that issue on resume.

## Invariants & Edge Cases

- Producers: `sdw-spec import`, manual authoring, and `sdw-batch --loop` write `.sdw/specs/*.md` files with `source`, `sourceIssue`, and `id` frontmatter; `discoverAndEnqueueOpenIssues()` sets `manifest.loopError` on failed import/validation (AC1, AC2, AC3).
- Consumers: `discoverAndEnqueueOpenIssues()` consumes both `knownLoopIssueKeys()` and on-disk spec presence before invoking `importIssue` (AC1, AC2, AC3).
- Ordering keys: Issues remain processed in ascending numeric `issue.numericId` order (AC1, AC3).
- Legacy data: Manifests without `loopFailedIssues` or `loopError` keep existing behavior; specs using either `sourceIssue` or `id` frontmatter keys match (AC1, AC2).
- Multi-attempt and failure-after-success sequences: If attempt 1 fails with `loopError` mentioning `#584`, the user authors `.sdw/specs/00584-...md`, and attempt 2 resumes `--loop`, attempt 2 skips re-import cleanly rather than looping forever on overwrite rejection (AC2).

## Notes

- Imported from github as item #596.
- Zero runtime npm dependencies; Node.js 22.20+ CommonJS (`.cjs`).
- Keep top-level `tests/` at or below 100 files and 1,938 `test()` calls by adding nested `await t.test(...)` subtests.

## Out of Scope

| Feature | Reason |
|---------|--------|
| Weakening `sdw-spec import` overwrite guard | Existing `--force` protection prevents accidental clobbering of authored specs |
| Changing non-loop `sdw-batch` execution | Only `--loop` issue discovery interacts with `failedLoopIssueKeys` |

## Assumptions & Open Questions

| Assumption | Chosen default | Rationale | Confirmed |
|------------|----------------|-----------|-----------|
| Retry vs skip when spec exists | Skip import when file exists on disk | Never clobber an authored spec; `00439` retry still applies when no file exists | y |

## Definition of Ready (DoR)

| Readiness Item | Requirement | Verification Method |
|----------------|-------------|---------------------|
| Specification schema | YAML frontmatter and EARS acceptance criteria valid | Run `validate_spec.cjs --mode=authoring` |
| Regression coverage | Nested subtests in existing `sdw-batch` test file | Run `node --test` on the touched test file |

## Validation & Observation Notes

### Telemetry & Observable Signals

- `discoverAndEnqueueOpenIssues()` increments `skipped` and returns without throwing when an existing spec file matches the open issue.
- Previously failed issues with no file on disk still call `importIssue`.

### Negative & Failing Test Scenarios

- An open issue matching an untracked spec file in `{specsDir}` whose number also appears in `manifest.loopError` never invokes `importIssue` (AC2).
- An open issue with no spec file in `{specsDir}` and present in `manifest.loopError` still invokes `importIssue` on resume (AC3).
- `index.specs.md` is never treated as a backing spec file for an issue (AC1).

### Validation commands

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00596-us-596-fix-sdw-batch-skip-already-autho.md`
- `node --test tests/sdw_batch*.test.cjs`
- `node skills/sdw-run/scripts/conformance_tests.cjs audit --check`

## Memory Reconciliation

- Consulted: `sdw-memory` query returned no blocking trap for `batch_queue.cjs` `failedLoopIssueKeys`.
- Fixed by this spec: n/a because no tracked trap entry covers the `failedLoopIssueKeys` vs existing-spec overwrite loop.
- Not fixed: n/a because no related trap was left unaddressed in this scope.
