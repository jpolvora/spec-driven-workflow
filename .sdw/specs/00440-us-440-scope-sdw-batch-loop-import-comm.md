---
id: "440"
slug: 00440-us-440-scope-sdw-batch-loop-import-comm
title: "Scope sdw-batch --loop import commits to the imported spec and index only"
source: github
sourceIssue: 440
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/440
type: feature
status: draft
specDate: 2026-12-27
---

# Scope sdw-batch --loop import commits to the imported spec and index only

**Goal:** Ensure `--loop` import commits in `sdw-batch` contain only the newly imported specification and synced index path, even when the integration branch already has unrelated staged changes.

**Why:** Post-merge `sdw-watch-verify` probing of PR #438 (spec `00432`, merge `933e72df`) confirmed that `defaultCommitLoopImport` stages the imported spec and `.sdw/specs/index.specs.md` with `git add -- ...` and then runs `git commit -m ...` without path scoping. In an isolated temp git repository on `develop` with an unrelated file `staged-unrelated.txt` already staged, `runBatch({ loop: true })` imported issue `#2002` and created commit `0581eef` (`chore: import open SCM issue(s) for sdw-batch --loop`) containing both `.sdw/specs/02002-loop-2002.md` and `staged-unrelated.txt`. This violates the spec's clean-branch/surgical import commit invariant and can sweep unrelated staged work into loop-generated commits.

**User-visible change:** Loop import commits contain only loop-produced spec/index paths; unrelated staged changes remain untouched in the working index for the operator.

**Scope:** `skills/sdw-batch/scripts/batch_queue.cjs` (`defaultCommitLoopImport` commit scoping/verification) and `tests/sdw_batch_loop.test.cjs` regression coverage.

**Out of scope:** Changing import/validation behavior, loop discovery filters, queue ordering, or general git staging rules outside loop import commits.

**Human-owned decisions:** None — commit only the staged loop paths (for example via path-limited commit) and fail closed if the resulting commit includes unrelated paths.

## Implementation Plan

### Prior Work Sweep

Inspected `skills/sdw-batch/scripts/batch_queue.cjs` at merge `933e72df` (`defaultCommitLoopImport`, `runGit`) and `tests/sdw_batch_loop.test.cjs`; confirmed focused tests pass (100) and authoring validation passes (6 ACs). Probed an isolated git repository on `develop` with a pre-staged unrelated file; confirmed a loop import commit included `staged-unrelated.txt` alongside the imported spec. Queried memory through SDW memory: no conflicting spec or trap.

### Ordered Steps

1. Update `defaultCommitLoopImport` in `skills/sdw-batch/scripts/batch_queue.cjs` so the loop commit is limited to the imported spec and synced index paths (for example using path-scoped commit semantics that do not include other staged files), and verify the created commit's file list contains no unrelated paths; leave pre-existing unrelated staged changes intact.
2. Add regression tests in `tests/sdw_batch_loop.test.cjs` using a real temporary git repository with an unrelated pre-staged file; assert the loop commit contains only the imported spec and index, and that unrelated staged content survives in the index. Do not change unrelated batch tests.
   - Done when: the new scoping tests fail before the fix and pass after it.
3. Run the validation commands below.
   - Done when: all validation commands exit 0.

### Exact Files and Symbols

- `skills/sdw-batch/scripts/batch_queue.cjs` (`defaultCommitLoopImport`)
- `tests/sdw_batch_loop.test.cjs`

### Acceptance Criteria

- AC1: When unrelated changes are already staged on the integration branch, the system shall include only the imported spec and synced index path in the `--loop` import commit and shall not include any unrelated path.
- AC2: When unrelated staged changes exist, the system shall keep them staged/preserved after the loop import commit rather than committing or discarding them.
- AC3: When no unrelated staged changes exist, the system shall keep the existing loop import commit behavior successful and include the imported spec and index.
- AC4: When `node --test tests/sdw_batch_loop.test.cjs` and `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>` are run, the system shall pass with regression coverage for commit scoping.

## Invariants & Edge Cases

- **Producers & consumers:** `defaultCommitLoopImport` produces the integration-branch import commit; subsequent batch items and operators consume the committed spec and index; the git index must not absorb unrelated operator changes.
- **Ordering keys:** spec import, validation, index sync, index staging, and loop commit remain in the current order; only the set of paths included in the commit changes.
- **Legacy data:** existing repositories without staged changes keep normal loop import commits; non-git workspaces still skip commit as before.
- **Multi-attempt/failure-after-success sequences:** repeated loop imports with pre-existing staged changes commit only their own spec/index each time; previously staged unrelated files remain staged.

### Negative scenarios

- NS1 (AC1): A pre-staged `staged-unrelated.txt` must not appear in the loop import commit.
- NS2 (AC2): Removing/discarding the operator's unrelated staged change is forbidden.
- NS3 (AC3): A loop import without unrelated staged changes must still create the expected spec/index commit.
- NS4 (AC4): Focused loop tests or spec validation failing must block delivery.

### Validation commands

- `node --test tests/sdw_batch_loop.test.cjs tests/sdw_batch.test.cjs tests/sdw_batch_resume_reconcile.test.cjs`
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>`

## Memory Reconciliation

- Consulted: SDW memory query during watch-verify returned no conflicting records; evidence captured from isolated git-repository probe at merge `933e72df`.
- Fixed by this spec: n/a (newly filed watch-verify follow-up issue).
- Not fixed: n/a.
