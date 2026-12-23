---
id: null
slug: 00212-test-memo-vault-isolation
title: "fix(tests): keep sdw-fixer memo tests from minting vault projects"
source: local
type: bugfix
status: implemented
specDate: 2026-12-23
---
# fix(tests): keep sdw-fixer memo tests from minting vault projects

## Description

Running `tests/sdw_fixer.test.cjs` creates a new `local-sdw-fixer-test-*` project in the shared spec-memo vault. The file sets `SDW_FIXER_NO_MEMO=1` and `SDW_MEMORY_NO_MEMO=1`, but the test `sdw-fixer - records spec-memo consult status before fixing` deletes both variables to observe a live vault consult and then calls `fixer.cmdRun()` with the default `learn: true`; the learn path records `no-debugger-statements` through the `ws-memo` backend using the temporary test root, minting a new vault project on every run.

## Goal

Keep the consult test able to observe live vault consult status while guaranteeing it never writes to the shared vault, and add a regression assertion that running `tests/sdw_fixer.test.cjs` leaves the vault project set unchanged.

## Why

Every full-suite run currently adds a permanent `local-sdw-fixer-test-*` project to `~/.spec-memo/projects` (the audit found 707+ such directories). That pollutes the shared vault, creates git churn in the vault, and makes `memo rank`/bootstrap context noisy for unrelated projects.

## User-visible change

`node --test tests/sdw_fixer.test.cjs` no longer mints any vault project. The consult-status test still asserts that spec-memo consult reports either hints or `consult-skipped` and that `specMemoHints` is an array.

## Scope

`tests/sdw_fixer.test.cjs` (especially the consult-status test and its setup/teardown) and, if needed, a small test helper or environment guard in `skills/sdw-fixer/scripts/sdw_fixer.cjs` / `skills/sdw-memory/scripts/sdw_memory.cjs` so write paths cannot run during that consult-only assertion. Add a regression test or assertion proving the vault project count is unchanged.

## Out of scope

Deleting or consolidating the 707+ already-minted `local-sdw-fixer-test-*` vault projects (a separate maintainer cleanup decision); changing production fixer learn behavior for normal non-test runs; touching unrelated memory contracts.

## Human-owned decisions

- Existing minted vault projects are not removed by this spec; cleanup scope remains a separate maintainer decision.
- The test keeps exercising the live vault consult path (rather than turning the whole file into a mock); only its write/learn path is disabled for that assertion or isolated to a temporary vault root.

## Implementation Plan

### Design Intent

Separate read from write in the consult test: keep the live consult (so it can observe vault behavior), disable learning for that call (or point it at an isolated vault/project id), and assert the shared vault project count is identical before and after. Preserve the file-wide hermetic defaults for every other test.

### Prior Work Sweep

- `tests/sdw_fixer.test.cjs` lines 9-11 set `SDW_FIXER_NO_MEMO=1` and `SDW_MEMORY_NO_MEMO=1` globally; the consult-status test deletes both variables, calls `fixer.cmdRun({ root, findings, report: reportPath })` without `learn: false`, and restores both variables in `finally`.
- `skills/sdw-fixer/scripts/sdw_fixer.cjs` `consultKnowledge()` honors `SDW_FIXER_NO_MEMO` by consulting only `traps`/`files`, while `cmdRun()` defaults `learn` to `true` and calls `recordTrap()` at the end when verification is not failed; `recordTrap()` calls `sdwMemory.recordTrap()` which uses `recordMemory()` with backend `auto`, selecting `ws-memo` when the vault is reachable.
- Reproduced on 2026-12-23: running `node --test tests/sdw_fixer.test.cjs` changed the `local-sdw-fixer-test-*` project count from 707 to 708 and created `~/.spec-memo/projects/local-sdw-fixer-test-G8q66Y-85426c33` with a `traps/no-debugger-statements.md` file.
- `tests/sdw_memory_history_workflows.test.cjs` and `tests/sdw_memory.test.cjs` delete `SDW_MEMORY_NO_MEMO` only for read/help paths or pass `dryRun:true, learn:false`; testing them did not mint projects.

### Ordered Steps

1. **Disable learning in the consult-status test and keep the env guard explicit.** In `tests/sdw_fixer.test.cjs`, pass `learn: false` to `fixer.cmdRun()` inside `sdw-fixer - records spec-memo consult status before fixing` (or otherwise isolate its vault root), while still deleting the no-memo variables only for that call and restoring them in `finally`. Keep the existing assertions on `sourcesConsulted` and `specMemoHints` intact; do not weaken them.
   Done when: the consult-status test still observes `spec-memo:(consult-skipped|N hints)` and an array `specMemoHints`, and no `recordTrap`/`recordMemory` write occurs during that test.

2. **Guard the write path against test re-entry.** If a future edit restores default `learn`, add a minimal guard so the consult test cannot write to the shared vault: for example, use an isolated vault root/project id through the memo backend environment or a local test-only opt-out that causes `learn` to skip or write only to the local traps file. Do not change normal non-test production learning.
   Done when: a test run that exercises the live consult path leaves the shared vault projects directory byte-identical.

3. **Add the regression assertion.** Capture the vault project count (for example the number of `local-sdw-fixer-test-*` entries under the memo projects directory, or a `memo status --json` project count) before and after the consult-status test / test file and assert equality. Ensure the assertion is hermetic and does not itself create a project.
   Done when: the assertion fails if `learn:true` is reintroduced in the consult test and passes with the fix.

4. **Run both green and re-run counts.** Verify `node --test tests/sdw_fixer.test.cjs` passes and run it twice, checking that the `local-sdw-fixer-test-*` project count does not grow. Also run the related memory suites to ensure the env guard change did not affect them.
   Done when: before/after counts match on both runs and all related tests pass.

### Exact files and symbols

`tests/sdw_fixer.test.cjs` (`sdw-fixer - records spec-memo consult status before fixing`, file-level env setup), optionally `skills/sdw-memory/scripts/sdw_memory.cjs` (`recordMemory`) or `skills/sdw-fixer/scripts/sdw_fixer.cjs` (`recordTrap`) only if an explicit test isolation seam is required; new assertion/test helper in `tests/sdw_fixer.test.cjs`.

### Acceptance Criteria

- AC1: When `tests/sdw_fixer.test.cjs` exercises the spec-memo consult-status test, the test shall not execute the fixer learn write path against the shared vault.
- AC2: When the fixer learns from a normal non-dry-run call outside the consult test, the system shall preserve its existing learn-to-traps/vault behavior.
- AC3: The consult-status test shall still assert that spec-memo consult reports either hints or `consult-skipped` and that `specMemoHints` is an array.
- AC4: When `node --test tests/sdw_fixer.test.cjs` runs repeatedly, the count of vault projects shall remain unchanged.
- AC5: If the no-memo environment variables are deleted for the consult test, then the system shall restore them in the test teardown so later tests keep hermetic defaults.

### Invariants & Edge Cases

- Producers: `fixer.cmdRun()` builds consult and learn calls; `sdwMemory.recordMemory()` routes writes to `ws-memo` when the vault is reachable; the memo CLI creates a project for an unknown temporary working directory.
- Consumers: the full test suite, the developers' shared spec-memo vault, and future agents whose bootstrap/rank results read vault projects.
- Ordering keys: the env guard is installed before tests load; the consult-status test restores guards in `finally`; learn runs only after verification in `cmdRun`; the count assertion runs after the consult invocation.
- Legacy data: the 707+ existing `local-sdw-fixer-test-*` vault projects are untouched by this spec; already-recorded vault traps/decisions are not rewritten or archived here.
- Multi-attempt and failure-after-success sequences: repeated test runs leave the vault unchanged; a failing consult test still restores env vars in `finally`; a later test requiring live consult can opt in without leaking a write.

### Negative scenarios

- If running `tests/sdw_fixer.test.cjs` still increases `local-sdw-fixer-test-*` project count, then AC1/AC4 verification fails.
- If the fix disables the live consult assertion entirely or accepts `spec-memo:consult-skipped` without checking the sources line, then AC3 is weakened and fails review.
- If restoring the test file stops `SDW_FIXER_NO_MEMO`/`SDW_MEMORY_NO_MEMO` from applying to the other tests, then the hermetic default regresses.
- If a normal non-test fixer learn call stops recording to the local traps file or vault, then AC2 verification fails.

### Validation commands

- `node --test tests/sdw_fixer.test.cjs`
- `node --test tests/sdw_memory.test.cjs tests/sdw_memory_history_workflows.test.cjs`
- `ls ~/.spec-memo/projects | grep -c '^local-sdw-fixer-test-'`
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00212-test-memo-vault-isolation.md`
- `npm test`

## Memory Reconciliation

- Consulted: `sdw-memory query "tests memo vault isolation temp project mint"` returned the vault trap `tests-that-write-memo-mint-vault-projects`, the `node22-pin-for-sdw-run-gates` trap, the `sdw-memory` constitution area, and related history hints; `memo get --id tests-that-write-memo-mint-vault-projects` confirmed the temp-cwd minting mechanism. Empirical probe on 2026-12-23 confirmed `tests/sdw_fixer.test.cjs` increased the `local-sdw-fixer-test-*` count by one while `sdw_memory`/`sdw_memory_history_workflows` did not.
- Fixed by this spec: trap `tests-that-write-memo-mint-vault-projects` (issue #340 trap 26).
- Not fixed: cleanup of the 707+ already-minted vault projects is out of scope and remains a maintainer decision; no other consulted trap is changed.
