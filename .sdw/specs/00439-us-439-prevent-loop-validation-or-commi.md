---
id: "439"
slug: 00439-us-439-prevent-loop-validation-or-commi
title: "Prevent --loop validation or commit failures from leaving orphan specs that are silently skipped on resume"
source: github
sourceIssue: 439
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/439
type: feature
status: draft
specDate: 2026-12-27
---

# Prevent --loop validation or commit failures from leaving orphan specs that are silently skipped on resume

**Goal:** Make `sdw-batch --loop` failure and resume handling transactional per imported issue so a spec created by `sdw-spec import` that fails validation, sync, or commit before enqueue is not treated as an already-known issue on the next resume, and clear stale `loopError` state after recovery.

**Why:** Post-merge `sdw-watch-verify` probing of PR #438 (spec `00432`, merge `933e72df`) confirmed that a failed loop import can silently drop an issue on resume. In an isolated `/tmp` fixture, `listOpenIssues` returned issue `#2001`; the stubbed `importIssue` wrote `.sdw/specs/02001-loop-2001.md` with `source: github` and `sourceIssue: 2001`; `validateSpec` returned `{ ok: false, error: 'missing acceptance criteria' }`; the batch paused with `manifest.loopError` and queue length 1. After changing `validateSpec` to pass and calling `resumeBatch`, `knownLoopIssueKeys` scanned `specsDir`, found the orphan spec frontmatter, and skipped issue `#2001` without re-importing it; the resumed batch exited `0` with `status: completed` and only the original item in the queue. `loopError` also remained set after completion. The same orphan path occurs when sync or commit fails after import writes the spec file.

**User-visible change:** Operators resuming a paused `--loop` batch after resolving a validation, sync, or commit failure see the affected issue retried and enqueued (or still failing closed until resolved), never silently dropped as completed; recovered manifests no longer keep stale `loopError` text.

**Scope:** `skills/sdw-batch/scripts/batch_queue.cjs` (`discoverAndEnqueueOpenIssues`, `knownLoopIssueKeys`, loop failure/recovery state, `manifest.loopError` lifecycle) and `tests/sdw_batch_loop.test.cjs`.

**Out of scope:** Changing `sdw-spec import` output format, SCM open-issue query behavior, normal duplicate skipping for already-validated specs, or changing batch queue ordering rules.

**Human-owned decisions:** None — roll back or record the failed import so it is retryable, keep real enqueued/delivered specs duplicate-safe, and clear `loopError` after a successful loop boundary completes.

## Implementation Plan

### Prior Work Sweep

Inspected `skills/sdw-batch/scripts/batch_queue.cjs` at merge `933e72df` (`discoverAndEnqueueOpenIssues`, `knownLoopIssueKeys`, `defaultImportLoopIssue`, `defaultCommitLoopImport`, `runLoopDiscovery`/`failLoopDiscovery`) and `tests/sdw_batch_loop.test.cjs` (NS4 test only asserts the first pause and does not resume). Ran focused loop/batch/resume tests (100 pass), spec authoring validation (6 ACs pass), and isolated Node probes confirming the orphan-skip and stale-`loopError` behavior. Queried memory through SDW memory: no conflicting spec or trap.

### Ordered Steps

1. Make per-issue import/enqueue transactional in `discoverAndEnqueueOpenIssues`: if validation, sync, or commit fails after `importIssue` created spec/index changes but before manifest enqueue, remove/revert the partial spec and index changes or persist an explicit retry marker not treated as known; keep the existing fail-closed paused diagnostic. Do not skip a failed issue on the next resume.
   - Done when: a failed apply leaves no orphan known spec or preserves an explicit retry path, and the batch still pauses with the existing diagnostic.
2. Update `knownLoopIssueKeys` and resume flow so only validated, enqueued, or deliberately delivered issue/spec identities are considered known; make a retried issue enqueue exactly once after recovery, and clear `manifest.loopError` when a loop boundary succeeds or the resumed batch completes. Do not alter enqueued-item ordering or normal duplicate filtering.
   - Done when: resume after a resolved failure enqueues the issue exactly once and clears stale loopError.
3. Add regression tests in `tests/sdw_batch_loop.test.cjs`: validation failure then resume after fix, sync/commit failure then resume, exactly-once enqueue after recovery, no orphan spec left or retried correctly, and stale `loopError` cleared.
   - Done when: the focused loop test suite passes with the new failure-resume cases.
4. Run focused and validation commands.
   - Done when: all validation commands exit 0.

### Exact Files and Symbols

- `skills/sdw-batch/scripts/batch_queue.cjs` (`discoverAndEnqueueOpenIssues`, `knownLoopIssueKeys`, `executeQueue` loop error state)
- `tests/sdw_batch_loop.test.cjs`

### Acceptance Criteria

- AC1: When a loop-imported spec fails validation, sync, or commit before enqueue, the system shall not treat the orphan spec as an already-known issue on the next resume; resuming after the failure is resolved shall retry and enqueue the issue exactly once, or keep failing closed until resolved.
- AC2: When import, validation, sync, or commit fails before enqueue, the system shall clean up or durably mark the partial spec/index state so no unvalidated orphan spec remains that could suppress later discovery.
- AC3: When a loop boundary or resumed loop batch completes successfully, the system shall clear any stale `manifest.loopError` from an earlier failed attempt.
- AC4: When an issue is validly enqueued or already backed by a delivered spec, the system shall still skip it on later loop boundaries and resumes without duplicate queue entries.
- AC5: When `node --test tests/sdw_batch_loop.test.cjs` and `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>` are run, the system shall pass with regression coverage for the failure-resume sequence.

## Invariants & Edge Cases

- **Producers & consumers:** `discoverAndEnqueueOpenIssues` produces manifest queue entries and loop diagnostics; `resumeBatch` and operators consume the manifest status and queue; `knownLoopIssueKeys` remains the duplicate-prevention consumer.
- **Ordering keys:** imported issues are still appended ascending by issue id; failed issues retry before newer issues on resume; no issue is enqueued twice.
- **Legacy data:** valid existing specs with matching frontmatter remain duplicate skips; manifests without `policy.loop` remain finite-queue default false.
- **Multi-attempt/failure-after-success sequences:** pause after validation/commit failure followed by resume after fix converges to one enqueued item; repeated resumes are idempotent.

### Negative scenarios

- NS1 (AC1): A validation-failed issue whose spec file remains in `specsDir` must not be silently skipped and marked completed on resume.
- NS2 (AC2): A partial imported spec or stale index entry must not remain as an orphan that prevents retry.
- NS3 (AC3): Successful recovery must not leave old `loopError` text in the manifest.
- NS4 (AC4): A validly enqueued issue must still be skipped on later boundaries without duplication.
- NS5 (AC5): Focused loop tests or spec validation failing must block delivery.

### Validation commands

- `node --test tests/sdw_batch_loop.test.cjs tests/sdw_batch.test.cjs tests/sdw_batch_resume_reconcile.test.cjs`
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>`

## Memory Reconciliation

- Consulted: SDW memory query during watch-verify returned no conflicting records; evidence captured from isolated probes at merge `933e72df`.
- Fixed by this spec: n/a (newly filed watch-verify follow-up issue).
- Not fixed: n/a.
