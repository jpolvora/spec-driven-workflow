# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00140-v01-us-210-chore-verify-and-remove-stale-me
- **Run ID:** run-1797324397238-00140-v01-us-210-chore-verify-
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-15T08:46:38.147Z

## Decision Gaps & Resolutions

| Dimension | Question | Resolution | Source |
|---|---|---|---|
| state_persistence | Where should session state be persisted across runs? | (Recommended) Persist to .sdw/state/{runId}.state.json | Recommended default |

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 3
- **Gaps Resolved:** 1

## Technical Blueprint

- **Architectural Approach:** Goal: Verify the eight remaining stale memo traps against current code, fix any defect that is still live, and forget each trap only after its verification passes. This is the retrospective cleanup counterpart to specs 00136-00139 and 00141.
- **Test Plan:** A trap whose defect reproduces on current code: expect the trap to stay active with a linked fix, not removal.
- **Target Files:**
  - `skills/sdw-spec/scripts/spec_index.cjs`
  - `tests/sdw_scm_check_fallback.test.cjs`
  - `tests/sdw_run_spec_sync.test.cjs`
  - `skills/sdw-memory/scripts/sdw_memory.cjs`
  - `skills/sdw-spec/scripts/validate_spec.cjs`
  - `.sdw/specs/00140-v01-us-210-chore-verify-and-remove-stale-me.md`

## Refined Spec Snapshot

```markdown
---
id: "210"
slug: 00140-v01-us-210-chore-verify-and-remove-stale-me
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

## Part 1 — For humans

Goal: Verify the eight remaining stale memo traps against current code, fix any defect that is still live, and forget each trap only after its verification passes. This is the retrospective cleanup counterpart to specs 00136-00139 and 00141.

Why: Bootstrap keeps injecting fixed-defect traps as if live, which misdirects every future authoring and dispatch consult. A vault audit on 2026-12-14 found 53 active traps after 17 verified-fixed traps were soft-archived via `memo forget`; eight still need a verify-first pass, and one suspected live defect remains in `skills/sdw-spec/scripts/spec_index.cjs` filename parsing, where a `NNNNN-<slug>-report.md` companion may still register as a specification with no suffix exclusion in the directory scan. Design intent: verify-then-forget per trap, each slug with its own verdict and evidence pointer, so a still-live defect is fixed or explicitly carried instead of archived blind.

User-visible change: People consulting memory stop receiving retired traps once each verdict is recorded and the trap is soft-archived. If a suspected defect proves live, users of the spec index instead see that defect fixed or tracked by a linked covering spec. No other product behaviour changes.

Scope: The eight slugs `stale-paused-run-blocks-batch-delegation`, `dag-slices-omit-shared-surfaces`, `derived-dag-target-files-fall-back-to-slug-template`, `report-companion-registers-as-spec`, `line-based-transcript-scanners-match-prose-not-commands`, `worker-commits-break-orchestrator-scoping`, `delivery-report-snapshot-predates-delivery`, and `gh-pr-checks-wait-empty-bucket-loop`, with a per-slug verdict, a fix or a linked covering spec where a defect is live, soft-archive where a defect is already fixed, and a final active-trap rank listing.

Out of scope: Re-verifying the 17 traps already archived at filing time (their fixed-by evidence is recorded in issue #210); purging vault records; similarity-based bulk forgetting, because topic overlap alone never retires a trap and each slug needs its own verdict.

Human-owned decisions: Confirmed defaults carried over from the legacy specification: removal means `memo forget` soft-archive per slug, confirmed by a rank listing, mirroring the 17 archivings already performed; a confirmed-live defect gets a linked covering spec before its trap is forgotten; workspace directory standards follow the canonical `.sdw` workspace guidelines. The maintainer owns the falsified-or-confirmed verdict call for any slug whose evidence is ambiguous.

## Part 2 — For the implementing agent

### Steps

Exact files and symbols: `skills/sdw-spec/scripts/spec_index.cjs` (the filename parsing and directory scan named in the evidence, for the suspected companion-registration defect); targeted tests `tests/sdw_batch*.test.cjs`, `tests/sdw_dag_*.test.cjs`, `tests/sdw_scm_check_fallback.test.cjs`, and `tests/sdw_run_spec_sync.test.cjs`; removal via `memo forget <slug>`; memory routing via `skills/sdw-memory/scripts/sdw_memory.cjs` (`query`) once spec 00141 lands.

1. Verify each of the eight remaining slugs individually against current code on `develop`, reproducing or falsifying its defect with code or test evidence, and do not assign any slug a shared or bulk verdict. Record one verdict line per slug: slug, falsified or confirmed, evidence pointer, forgotten or kept.
   Done when: each of the eight slugs (`stale-paused-run-blocks-batch-delegation`, `dag-slices-omit-shared-surfaces`, `derived-dag-target-files-fall-back-to-slug-template`, `report-companion-registers-as-spec`, `line-based-transcript-scanners-match-prose-not-commands`, `worker-commits-break-orchestrator-scoping`, `delivery-report-snapshot-predates-delivery`, `gh-pr-checks-wait-empty-bucket-loop`) carries a falsified-or-confirmed verdict with a current code or test pointer, using the targeted tests named above where they apply.
2. For any slug confirmed live, including the suspected `skills/sdw-spec/scripts/spec_index.cjs` companion-registration defect, deliver the fix in the owning code or link a covering fix specification or issue, and do not forget that trap before the fix delivers.
   Done when: each confirmed-live slug points to a delivered fix or a linked covering spec or issue, and its trap is recorded as kept and stays active until that fix delivers.
3. For each slug falsified as already fixed, forget the trap with `memo forget <slug>` soft-archive only after its verification verdict passes, routed through `sdw-memory` once spec 00141 lands, and never purge the vault record.
   Done when: each falsified slug is soft-archived per slug (no purge, no bulk removal) and its verdict line records the evidence pointer and the forgotten outcome.
4. Keep `gh-pr-checks-wait-empty-bucket-loop` active while spec 00137 has not landed and do not remove it in this pass, regardless of its verdict line.
   Done when: the gated slug is recorded as kept, is excluded from every `memo forget` call in this pass, and remains active in the final rank listing.
5. Do not re-verify the 17 traps archived at filing time, do not purge vault records, and do not retire any trap by similarity-based bulk forgetting; topic overlap without a per-slug verdict retires nothing.
   Done when: the delivery report touches only the eight in-scope slugs, contains no purge action, and shows a separate verdict for every forgotten slug.
6. Finish with `memo rank` and confirm the final active-trap listing does not show any verified slug as active, except the gated `gh-pr-checks-wait-empty-bucket-loop` row.
   Done when: the final rank listing output is recorded in the delivery report, shows none of the verified slugs active except the gated row, and cleanup is reported incomplete if a forgotten slug still appears.

### Validation commands

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00140-v01-us-210-chore-verify-and-remove-stale-me.md`
- `node --test tests/sdw_batch*.test.cjs tests/sdw_dag_*.test.cjs tests/sdw_scm_check_fallback.test.cjs tests/sdw_run_spec_sync.test.cjs` (targeted evidence set named in the Prior Work Sweep; 82 tests passed at filing)
- `memo rank` (final active-trap listing, per Step 6)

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

- Cross-link: spec 00141 (#211) makes this verify-then-forget pass mechanical for every future spec; this spec remains the one-off retrospective pass for pre-rule traps.
- Chosen defaults for execution: `memo forget` soft-archive per slug, confirmed by rank listing; a confirmed-live defect gets a linked covering spec before its trap is forgotten; workspace directory standards follow canonical `.sdw` workspace guidelines.
- All helper scripts and tooling anchors must use Node.js CommonJS (.cjs) using standard library modules only.
- Adhere strictly to the 3-Tier skill authoring standard and EARS acceptance criteria conventions.
- Zero new runtime dependencies (Node 22 standard library only); portable `/` paths.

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
- Dual-layer rewrite consult (2026-12-15): `node skills/sdw-memory/scripts/sdw_memory.cjs query "00140 stale memo traps dual-layer rewrite" --backend auto` returned 5 hints (memory-traps: 0 hints, memory-files: consult-skipped, constitution: 3 hints, history: 2 hints); none named the eight slugs above or changed the verdict, gating, or soft-archive rules, so no step or criterion changed on its account.

<!-- Decision Gate: [state_persistence] -> (Recommended) Persist to .sdw/state/{runId}.state.json -->
```
