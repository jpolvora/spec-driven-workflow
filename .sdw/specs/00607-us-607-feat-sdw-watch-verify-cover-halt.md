---
id: "607"
slug: 00607-us-607-feat-sdw-watch-verify-cover-halt
title: "feat(sdw-watch-verify): cover halted-batch open PRs, not only merged PRs"
source: github
sourceIssue: 607
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/607
type: feature
status: implemented
specDate: 2027-01-02
---
# feat(sdw-watch-verify): cover halted-batch open PRs, not only merged PRs

Goal: Extend `sdw-watch-verify` protocol and references so that when a batch halts or finishes with a `failed` item referencing an open PR, the watcher inspects that open PR read-only and includes its checks, threads, and verdict in the consolidated summary.
Why: During `batch-1798858874868`, `00597` halted on open PR #604 with failing checks and active review threads, leaving no watch-verify record because `sdw-watch-verify` only documented merged-PR triggers.
User-visible change: `sdw-watch-verify` enumerates failed items with open PRs at batch halt/end, probes them read-only in isolation, and reports both merged-PR and open-PR verdicts in one consolidated summary.
Scope: `skills/sdw-watch-verify/SKILL.md` (and any existing reference under `skills/sdw-watch-verify/references/`) plus nested `await t.test(...)` contract subtests in `tests/sdw_router.test.cjs` or existing `sdw-watch-verify` test coverage.
Out of scope: Auto-editing the watched working tree, auto-merging open PRs, or changing `sdw-batch` execution logic.
Human-owned decisions: Keep all probes read-only and isolated, and file validated defect issues only through existing manual/auto gates.

## Implementation Plan

### Prior Work Sweep

`skills/sdw-watch-verify/` is a prompt/protocol skill (`SKILL.md` + `references/`, zero `scripts/`). Its current Steps 3–4 cover merged PRs only; halted batches with open failing PRs are not named.

### Steps

1. Inspect `skills/sdw-watch-verify/SKILL.md` and `skills/sdw-watch-verify/references/` to check line budget (<= 150 lines) and existing probe/issue-filing contracts.
   Done when: Exact sections for halted-batch open-PR inspection are mapped without exceeding the 150-line budget.
2. Update `skills/sdw-watch-verify/SKILL.md` (and its reference doc if present) to cover halted/finished batch `failed` items with open PRs: inspect checks, active review threads, and diff vs spec ACs read-only in an isolated temp checkout, record the open-PR section in the consolidated batch-end report, and route confirmed defects through existing approval/auto issue-filing gates while preserving merged-PR behavior unchanged.
   Done when: `sdw-watch-verify/SKILL.md` stays within 150 lines, passes `sdw-rules doctor`, and documents both merged-PR and halted open-PR paths clearly.
3. Add nested `await t.test(...)` contract subtests in `tests/sdw_router.test.cjs` verifying `skills/sdw-watch-verify/SKILL.md` names halted-batch open-PR coverage, read-only isolation, and merged-PR preservation.
   Done when: `node --test tests/sdw_router.test.cjs`, `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`, and `conformance_tests.cjs audit --check` all exit `0`.

Exact files and symbols: `skills/sdw-watch-verify/SKILL.md`, `skills/sdw-watch-verify/references/watch_verify_protocol.md`, `tests/sdw_router.test.cjs`.

## Acceptance Criteria

- AC1: While documenting batch-end verification, the system shall instruct `sdw-watch-verify` to inspect `failed` items that reference an open pull request (checks, active review threads, and diff vs specification criteria) read-only in an isolated temp checkout.
- AC2: When summarizing a halted or finished batch, the system shall include a report section for each open pull request alongside merged pull request verdicts so halted failures are never silently skipped.
- AC3: While routing findings from an open pull request, the system shall preserve existing manual/auto validation gates and never edit the watched working tree.

## Invariants & Edge Cases

- Producers: `sdw-batch` writes `batch-*.json` with `status: halted` and item `prNumber`/`status: failed` (AC1, AC2).
- Consumers: `sdw-watch-verify` reads the batch manifest and PR state read-only (AC1, AC2, AC3).
- Ordering keys: n/a because the skill contract specifies read-only enumeration in queue order.
- Legacy data: Merged-PR probing remains unchanged for completed batches (AC2, AC3).
- Multi-attempt and failure-after-success sequences: Re-running the watcher over a halted batch remains read-only and idempotent (AC1, AC3).

## Notes

- Imported from github as item #607.
- Prompt-only skill; keep `SKILL.md` <= 150 lines and self-contained.

## Out of Scope

| Feature | Reason |
|---------|--------|
| Adding runtime scripts to `sdw-watch-verify` | Skill is intentionally prompt-only with zero `scripts/` |
| Editing PR #604 | Already merged in `v0.32.2` |

## Assumptions & Open Questions

| Assumption | Chosen default | Rationale | Confirmed |
|------------|----------------|-----------|-----------|
| Probe isolation | Keep read-only `/tmp`-isolated checkouts | Matches existing `sdw-watch-verify` contract | y |

## Definition of Ready (DoR)

| Readiness Item | Requirement | Verification Method |
|----------------|-------------|---------------------|
| Specification schema | YAML frontmatter and EARS criteria valid | Run `validate_spec.cjs --mode=authoring` |
| Skill doctor | Line budget and purity pass | Run `sdw-rules doctor` |

## Validation & Observation Notes

### Telemetry & Observable Signals

- `sdw-watch-verify/SKILL.md` documents halted-batch open-PR inspection and consolidated reporting.

### Negative & Failing Test Scenarios

- Open-PR probing must not edit the watched working tree or bypass issue-filing approval gates (AC3).
- `sdw-watch-verify/SKILL.md` must stay at or below 150 lines (AC1).

### Validation commands

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00607-us-607-feat-sdw-watch-verify-cover-halt.md`
- `node --test tests/sdw_router.test.cjs`
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`

## Memory Reconciliation

- Consulted: `sdw-memory` query returned no blocking trap for `sdw-watch-verify`.
- Fixed by this spec: n/a because no tracked trap matches halted-batch open-PR coverage.
- Not fixed: n/a because no related trap was left unaddressed.
