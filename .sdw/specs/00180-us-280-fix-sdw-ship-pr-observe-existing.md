---
id: "280"
slug: 00180-us-280-fix-sdw-ship-pr-observe-existing
title: "fix(sdw-ship-pr): observe existing PR state before pre-PR gates so resume after merge exits cleanly"
source: github
sourceIssue: 280
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/280
type: feature
status: implemented
specDate: 2026-12-17
---
# fix(sdw-ship-pr): observe existing PR state before pre-PR gates so resume after merge exits cleanly

### Goal

Re-running `sdw-ship-pr` (directly or via `sdw-run` Step 8 resume) for a spec whose pull request already exists shall observe that PR state first and exit cleanly when it is already merged, instead of failing in `createPullRequest` after redundant gate work.

### Why

During batch `batch-1797409623403` item 6 (spec 00166), ship-pr ran its pre-PR verification gates before any PR-state read, and its PR reuse lookup only finds OPEN pull requests. On resume after PR #274 had already merged, it failed with `GraphQL: No commits between develop and feature/00166-us-246-spec-template-full-title-on-top (createPullRequest)` because the merged branch has no new commits. The host had to close the item through the batch `awaiting_merge` reconciliation path (observe MERGED, sync develop, no re-execution) instead of ship-pr exiting cleanly.

### User-visible change

- `sdw-ship-pr` on a branch whose PR is already MERGED reports the merged PR and succeeds without running redundant gates or attempting `createPullRequest`.
- Resume-after-merge no longer needs the manifest reconciliation workaround for ship-pr itself.

### Scope

Reading existing PR state at ship start (all states) before pre-PR gates, and the already-merged early exit including run-state recording.

### Out of scope

Changing gate definitions, open-PR reuse behavior, or merge automation policy.

### Human-owned decisions

No open human-owned decision; CLOSED-unmerged PR handling stays on the existing path unless refinement decides otherwise.

## Implementation Plan

### Prior Work Sweep

Reviewed `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs` pipeline order (Step 1/2 gates around line 1548 before Step 3 PR reuse around line 1948; `findActivePullRequest` open-only semantics; `createPullRequest` failure verbatim above), `skills/sdw-ship-pr/references/ship_protocol.md`, and the batch `awaiting_merge` reconciliation in `skills/sdw-batch/scripts/batch_queue.cjs`. No tracker item covers merged-PR early exit in ship-pr (searched for the verbatim GraphQL error).

### Evidence (verified in this repository, 2026-12-16)

- Ship order: verification gates execute before any PR-state read; reuse lookup matches only OPEN PRs.
- Resume of spec 00166 after PR #274 merged failed with the verbatim GraphQL error above; workaround was batch-level `awaiting_merge` reconciliation observing MERGED PR #274.
- The batch manifest reconciliation path proves the desired end state (observe MERGED, sync, advance) already exists one layer up.

### Ordered steps

1. **Read existing PR state before pre-PR gates.** At ship start (after branch/base resolution), query PRs for head into base in all states; when a MERGED PR exists for the exact head, record it and exit success with the merged PR identity (still honoring run-state recording when `--run-id` is supplied).
   Done when: a fixture with a merged PR exits 0 without create calls and reports the PR number/URL.

2. **Keep open-PR reuse and fresh-create behavior unchanged.** OPEN PR reuse, dry-run reporting, and gate enforcement for branches without PRs stay as they are.
   Done when: existing `sdw_ship_pr` suites pass, including dry-run and convergence fixtures.

### Exact files and symbols

`skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs` (pipeline order, `findActivePullRequest`-equivalent lookup, Step 3 create/reuse), `skills/sdw-ship-pr/references/ship_protocol.md`, `tests/sdw_ship_pr.test.cjs`, `tests/sdw_ship_pr_merge_settle.test.cjs`.

### Acceptance Criteria

- AC1: When a MERGED pull request already exists for the head branch into the base branch, the system shall report that PR and complete successfully without attempting `createPullRequest`.
- AC2: When no pull request exists for the head branch, the system shall run the existing pre-PR gates and create/reuse flow unchanged.
- AC3: When `--run-id` is supplied on the already-merged path, the system shall persist the merged PR identity in run state (Step 8 output) as on the normal delivery path.

## Invariants & Edge Cases

- Producers: SCM provider PR lookup (`gh`/`az` adapters) produces PR state; ship pipeline consumes it before gates.
- Consumers: `sdw-run` Step 8 resume, direct `sdw-ship-pr` CLI, batch delegation waiting on ship exit codes.
- Ordering: PR-state read happens after head/base resolution and before gate execution; dry-run still performs no remote mutation and reports the merged PR.
- Legacy data: closed-unmerged PRs are not treated as merged; behavior for CLOSED without merge stays on the existing path.
- Multi-attempt and failure-after-success sequences: a ship re-run after its PR merged resolves head/base first, observes the MERGED PR, and exits 0 without re-running gates or calling `createPullRequest` (idempotent resume); the current defect is a failure after gates pass but `createPullRequest` fails because the merged branch has no new commits, which this spec removes; a CLOSED-unmerged PR keeps the existing path on every attempt.

### Negative scenarios

- Branch with a CLOSED (unmerged) PR: expect existing behavior, not a false merged exit.
- Resume with `--run-id` whose run state is missing: expect the existing fail-closed run-state check, not a silent success.

### Validation

- `node --test tests/sdw_ship_pr.test.cjs tests/sdw_ship_pr_merge_settle.test.cjs` passes under Node 22.
- `npm test` passes with 0 failures.
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/<issue-slug>.md` exits 0 and prints `PASS` for the imported specification.

## Memory Reconciliation

- Consulted: `memo bootstrap` returned active decisions (`llmconfig-unavailable-model-fallback-current-session`, `dual-layer-spec-legacy-compat`, `branch-deletion-never-touches-long-lived-branches`, `refine-model-subq-savant-adequate`) and no active traps, and `sdw_memory query "00180 ship-pr merged PR early exit" --backend auto` returned 5 hints: the trap `ship-pr-needs-gh-json-checks` (ship-pr review polling needs gh >= 2.60), the constitution file `.sdw/specs/constitution/area-sdw-run.md`, and run-state history for specs 00175 and 00108; none cover observing an already-merged PR before gates.
- Fixed by this spec: n/a because no consulted trap describes the merged-PR resume failure in `sdw-ship-pr`.
- Not fixed: `ship-pr-needs-gh-json-checks` (ship-pr review polling needs gh >= 2.60) because this spec does not change review polling or its gh version requirement.
