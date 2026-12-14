---
id: "210"
slug: 00140-us-210-chore-verify-and-remove-stale-me
title: "chore: verify and remove stale memo traps already fixed (batch, DAG, spec-index, gh, delivery)"
source: github
sourceIssue: 210
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/210
type: task
status: draft
specDate: 2026-12-14
---

# Specification — chore: verify and remove stale memo traps already fixed (batch, DAG, spec-index, gh, delivery)

## Description

Verify the remaining stale memo traps against current code, fix any defect that is still live, and forget each trap only after its verification passes. This is the retrospective cleanup counterpart to specs 00136-00139 and 00141.

## Evidence

- Vault audit 2026-12-14: 53 active traps remained after 17 verified-fixed traps were soft-archived via `memo forget` (full archived table with fixed-by evidence is recorded in issue #210).
- Eight traps still need a verify-first pass: `stale-paused-run-blocks-batch-delegation`, `dag-slices-omit-shared-surfaces`, `derived-dag-target-files-fall-back-to-slug-template`, `report-companion-registers-as-spec`, `line-based-transcript-scanners-match-prose-not-commands`, `worker-commits-break-orchestrator-scoping`, `delivery-report-snapshot-predates-delivery`, and `gh-pr-checks-wait-empty-bucket-loop` (gated on spec 00137).
- Suspected live defect among them: `spec_index.cjs` filename parsing still matches a `NNNNN-<slug>-report.md` companion as a specification, with no suffix exclusion in the directory scan.

## Impact

Bootstrap keeps injecting fixed-defect traps as if live, which misdirects every future authoring and dispatch consult until each record is verified and removed.

## Proposed fix

For each of the eight slugs: reproduce or falsify against current code on `develop`; if the defect is still live, deliver the fix (or link the covering spec) before removal; if already fixed, forget via soft-archive after verification. The `gh-pr-checks-wait-empty-bucket-loop` row stays active until spec 00137 lands.

### Design Intent

Verify-then-forget per trap, never bulk deletion: each slug gets its own verdict, evidence pointer, and removal, so a still-live defect is fixed or explicitly carried instead of archived blind. Soft-archive (`memo forget`) semantics only, never purge.

### Prior Work Sweep

Issue #210 carries the 17 already-archived traps with fixed-by evidence (specs 00071, 00095, 00107, 00109, 00029; commits and file:line evidence) and the per-row verify notes reused in the Memory Reconciliation section below. Targeted Node 22 test evidence at filing: `tests/sdw_batch*.test.cjs`, `tests/sdw_dag_*.test.cjs`, `tests/sdw_scm_check_fallback.test.cjs`, `tests/sdw_run_spec_sync.test.cjs` (82 tests pass).

## Acceptance Criteria

- AC1: When each of the eight remaining trap slugs is verified, the system shall record a falsified or confirmed verdict with current code or test evidence.
- AC2: If a trap describes a defect already fixed in code, then the system shall forget the trap by soft-archive only after its verification verdict passes.
- AC3: If a trap describes a defect still live in code, then the system shall link a covering fix specification or issue and shall not forget the trap before that fix delivers.
- AC4: While spec 00137 has not landed, the system shall keep `gh-pr-checks-wait-empty-bucket-loop` active and shall exclude it from removal.
- AC5: When cleanup completes, the system shall show in an active-trap rank listing none of the verified slugs active, except the gated `gh-pr-checks-wait-empty-bucket-loop` row.

## Invariants & Edge Cases

- Producers: current code on `develop` and its tests are the evidence producers; `memo forget` soft-archive is the only removal producer, routed through `sdw-memory` once spec 00141 lands.
- Consumers: `memo bootstrap` and `sdw-memory query` consumers stop receiving retired traps; future specs under 00141 reconcile their own lists.
- Ordering keys: per-trap order is mandatory: verify first, fix if live, only then forget; the gated gh row additionally orders after spec 00137 delivery.
- Legacy data: the 17 traps archived at filing time stay archived and are out of scope here; archived records are soft-archived and reversible, never purged.
- Multi-attempt and failure-after-success sequences: a verification that fails or a fix that regresses leaves the trap active for the next attempt; no partial bulk removal is performed.

## Notes

- Imported from github as item #210; rewritten 2026-12-14 to the current spec standard.
- Cross-link: spec 00141 (#211) makes this verify-then-forget pass mechanical for every future spec; this spec remains the one-off retrospective pass for pre-rule traps.
- All helper scripts and tooling anchors must use Node.js CommonJS (.cjs) using standard library modules only.
- Adhere strictly to the 3-Tier skill authoring standard and EARS acceptance criteria conventions.
- Zero new runtime dependencies (Node 22 standard library only); portable `/` paths.

## Out of Scope

| Feature | Reason |
|---------|--------|
| Re-verifying the 17 traps already archived at filing time | Their fixed-by evidence is recorded in issue #210; re-doing the pass adds no signal |
| Purging vault records | Removal means soft-archive only, reversible where the backend supports it |
| Similarity-based bulk forgetting | Topic overlap never retires a trap; each slug needs its own verdict |

## Assumptions & Open Questions

| Assumption | Chosen default | Rationale | Confirmed |
|------------|----------------|-----------|-----------|
| Workspace directory standards | Follow canonical .sdw workspace guidelines | Consistent developer ergonomics across projects | y |
| Removal semantics | `memo forget` soft-archive per slug, confirmed by rank listing | Mirrors the 17 archivings already performed; reversible | y |
| Live-defect path | A confirmed-live defect gets a linked covering spec before its trap is forgotten | Prevents archiving the only record of a real defect | y |

## Definition of Ready (DoR)

| Readiness Item | Requirement | Verification Method |
|----------------|-------------|---------------------|
| Specification schema | YAML frontmatter and EARS acceptance criteria valid | Run validate_spec.cjs in authoring mode |
| Directory layout | Target workspace directories exist and are writable | File system check |
| Per-trap evidence | Every slug carries a verdict with a code or test pointer | Verification table completed in the delivery report |

## Validation & Observation Notes

### Telemetry & Observable Signals

- Per-slug verdict line: slug, falsified or confirmed, evidence pointer, forgotten or kept.
- Final rank listing output showing verified slugs absent from active traps.

### Negative & Failing Test Scenarios

- A trap whose defect reproduces on current code: expect the trap to stay active with a linked fix, not removal.
- The gated gh trap before spec 00137 lands: expect it to remain active.
- A rank listing still showing a forgotten slug: expect cleanup to be reported incomplete.

## Memory Reconciliation

- Consulted: the eight remaining slugs, all active on the `ws-memo` backend at authoring time (2026-12-14), confirmed by `memo rank` (53 active) and by the per-spec `sdw-memory query "00140 stale trap verify forget"` consult, which returned consult-skipped with 0 hints (the wrapper has no forget or verify surface today, consistent with `area-sdw-memory.md`: vault records are never auto-deleted): `stale-paused-run-blocks-batch-delegation`, `dag-slices-omit-shared-surfaces`, `derived-dag-target-files-fall-back-to-slug-template`, `report-companion-registers-as-spec`, `line-based-transcript-scanners-match-prose-not-commands`, `worker-commits-break-orchestrator-scoping`, `delivery-report-snapshot-predates-delivery`, `gh-pr-checks-wait-empty-bucket-loop`.
- Fixed by this spec: the seven non-gated slugs, each only after its AC1-AC3 verification passes at delivery (none pre-forgotten at authoring).
- Not fixed: `gh-pr-checks-wait-empty-bucket-loop` remains active on purpose until spec 00137 lands (AC4); the 17 traps archived before this spec existed are provenance recorded in issue #210, not fixes claimed here.
