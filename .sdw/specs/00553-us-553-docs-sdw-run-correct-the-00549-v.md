---
id: "553"
slug: 00553-us-553-docs-sdw-run-correct-the-00549-v
title: "docs(sdw-run): correct the 00549 validation command naming the deleted tests/sdw_runner.test.cjs"
source: github
sourceIssue: 553
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/553
type: feature
status: implemented
specDate: 2026-12-30
---
# docs(sdw-run): correct the 00549 validation command naming the deleted tests/sdw_runner.test.cjs

Goal: Keep every delivered specification's validation commands runnable verbatim against the merged tree.

Why: Post-merge watch-verify isolation of PR #552 (merge `77f8c3cb`) extracted the exact merged commit to `/tmp` and ran the validation commands listed in `.sdw/specs/00549-us-549-fix-sdw-run-deduplicate-multi-ag.md`. The listed command `node --test tests/sdw_runner.test.cjs` exits 1 with `Could not find 'tests/sdw_runner.test.cjs'` because that file was deleted in an earlier spec (last present around `00448`) and the durable runner coverage now lives in `tests/sdw_run_dispatch.test.cjs`, which is the file PR #552 actually changed and which the same spec names under Exact files and symbols.

User-visible change: Anyone copying a delivered spec's validation commands gets green runs instead of a missing-file error, and spec review can trust the listed commands as executable evidence.

Scope: The Validation commands section of `.sdw/specs/00549-us-549-fix-sdw-run-deduplicate-multi-ag.md` plus any index or constitution mirror text that repeats that command.

Out of scope: production behavior changes and historical spec files that are already frozen as implemented.

Human-owned decisions: Correct the pointer to the surviving durable test file instead of recreating the deleted `tests/sdw_runner.test.cjs` shell.

## Description

Watch-verify probing of merged PR #552 confirmed all four `00549` acceptance criteria pass on merge commit `77f8c3cb` (probe deduplication, one `ETIMEDOUT` retry at the `15000ms` default, fail-closed error codes, nested subtests with conformance audit at 87 files and 1938 test calls). The only confirmed defect is documentary: the spec's Validation commands section still lists `node --test tests/sdw_runner.test.cjs`, a path absent from the merged tree (`git ls-tree` at the merge commit shows no such file, and running the command exits 1). The spec's own Exact files and symbols line already names the correct file, `tests/sdw_run_dispatch.test.cjs`.

### Design Intent

Delivered specs remain executable records: every listed validation command runs against the tree it describes.

## Implementation Plan

### Prior Work Sweep

Reviewed `.sdw/specs/00549-us-549-fix-sdw-run-deduplicate-multi-ag.md` (Validation commands and Exact files and symbols sections), the PR #552 file list, and `git log --all -- tests/sdw_runner.test.cjs` showing the file's last presence in the `00448` era.

### Steps

1. Replace `tests/sdw_runner.test.cjs` with `tests/sdw_run_dispatch.test.cjs` in the Validation commands section of `.sdw/specs/00549-us-549-fix-sdw-run-deduplicate-multi-ag.md`.
   Done when: every command listed in the section resolves to an existing path at the corrected tree.
2. Search the repository for other live references to `tests/sdw_runner.test.cjs` in non-historical files and correct or remove each stale pointer.
   Done when: `git grep -n "tests/sdw_runner.test.cjs"` returns only historical spec records.
3. Run the corrected commands.
   Done when: the corrected validation commands exit 0 when run from the repository root.

Exact files and symbols: `.sdw/specs/00549-us-549-fix-sdw-run-deduplicate-multi-ag.md` Validation commands section, `tests/sdw_run_dispatch.test.cjs`.

### Acceptance Criteria

- AC1: When the validation commands of spec `00549` run verbatim from the repository root, the system shall execute the existing durable runner test file `tests/sdw_run_dispatch.test.cjs` without a missing-file error.
- AC2: The repository shall contain no live reference to the deleted path `tests/sdw_runner.test.cjs` outside historical spec records.

## Invariants & Edge Cases

- Producers: delivered specification files list their validation commands. (AC1)
- Consumers: reviewers and watch-verify probes copy those commands verbatim. (AC1, AC2)
- Ordering keys: n/a because the correction is purely textual. (AC1, AC2)
- Legacy data: frozen historical specs stay untouched even where they mention the deleted path. (AC2)
- Multi-attempt and failure-after-success sequences: rerunning the corrected commands stays green. (AC1)

### Negative scenarios

- Running the pre-correction command `node --test tests/sdw_runner.test.cjs` at the merged tree exits 1 with a missing-file error. (AC1)
- Recreating an empty `tests/sdw_runner.test.cjs` shell to satisfy the stale pointer would violate the corpus ceiling goal of AC2. (AC2)

### Validation commands

- `node --test tests/sdw_run_dispatch.test.cjs`
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00553-us-553-docs-sdw-run-correct-the-00549-v.md`

## Memory Reconciliation

- Consulted: `.sdw/specs/00549-us-549-fix-sdw-run-deduplicate-multi-ag.md` and `tests/sdw_run_dispatch.test.cjs` from the PR #552 watch-verify finding.
- Fixed by this spec: corrects the stale `tests/sdw_runner.test.cjs` pointer in `00549`'s Validation commands section.
- Not fixed: n/a because PR #552 already passed all four `00549` acceptance criteria.
