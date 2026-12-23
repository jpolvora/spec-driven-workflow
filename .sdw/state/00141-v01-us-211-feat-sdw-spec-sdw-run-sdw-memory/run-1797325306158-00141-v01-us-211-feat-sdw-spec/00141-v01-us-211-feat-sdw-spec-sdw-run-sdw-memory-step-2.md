# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00141-v01-us-211-feat-sdw-spec-sdw-run-sdw-memory
- **Run ID:** run-1797325306158-00141-v01-us-211-feat-sdw-spec
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-15T09:01:47.061Z

## Harness Reload

- **Previous Slug:** 00140-v01-us-210-chore-verify-and-remove-stale-me
- **Changed Files:**
  - `skills/sdw-spec/scripts/spec_index.cjs`
- **At Head:** 4d0c7d51d27afed693238f5ac05ce432f7aaacce

## Decision Gaps & Resolutions

| Dimension | Question | Resolution | Source |
|---|---|---|---|
| state_persistence | Where should session state be persisted across runs? | (Recommended) Persist to .sdw/state/{runId}.state.json | Recommended default |

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 3
- **Gaps Resolved:** 1

## Technical Blueprint

- **Architectural Approach:** Goal: Add the standing rule that every specification ends with a memory reconciliation check. Each spec declares which consulted traps it fixes, and delivery forgets exactly those traps, on evidence from the delivering run, through `sdw-memory`.
- **Test Plan:** Draft without the Memory Reconciliation section: expect authoring validation failure.
- **Target Files:**
  - `skills/sdw-spec/references/spec_standard.md`
  - `skills/sdw-spec/scripts/spec_creator.cjs`
  - `skills/sdw-spec/scripts/validate_spec.cjs`
  - `skills/sdw-memory/scripts/sdw_memory.cjs`
  - `skills/sdw-memory/scripts/backends/traps.cjs`
  - `skills/sdw-memory/references/memory_protocol.md`
  - `skills/sdw-run/references/orchestrator_protocol.md`
  - `skills/sdw-rules/SKILL.md`
  - `skills/sdw-rules/scripts/sdw_rules.cjs`
  - `tests/sdw_spec.test.cjs`
  - `tests/sdw_memory.test.cjs`
  - `.sdw/specs/00141-v01-us-211-feat-sdw-spec-sdw-run-sdw-memory.md`
  - `.sdw/specs/constitution/area-sdw-run.md`

## Refined Spec Snapshot

```markdown
---
id: "211"
slug: 00141-v01-us-211-feat-sdw-spec-sdw-run-sdw-memory
title: "feat(sdw-spec, sdw-run, sdw-memory): every spec ends with memory reconciliation; forget traps fixed by the spec"
source: github
sourceIssue: 211
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/211
type: feature
status: draft
specDate: 2026-12-14
---
# Specification — feat(sdw-spec, sdw-run, sdw-memory): every spec ends with memory reconciliation; forget traps fixed by the spec

## Part 1 — For humans

Goal: Add the standing rule that every specification ends with a memory reconciliation check. Each spec declares which consulted traps it fixes, and delivery forgets exactly those traps, on evidence from the delivering run, through `sdw-memory`.

Why: A vault audit on 2026-12-14 found 70 active traps for this repository. The largest repeated clusters were already fixed by specs 00071, 00095, 00107, and 00109, yet stayed active until manually archived, because no spec section, run step, or gate asks which consulted traps a delivery fixed. Without a closing reconciliation, fixed traps accumulate as permanent bootstrap noise and every future consult pays for defects that no longer exist.

User-visible change: Spec authors see a final `## Memory Reconciliation` section (Consulted, Fixed by this spec, Not fixed) in every newly scaffolded spec. At delivery, the run report shows which listed traps were forgotten, skipped, or failed, and later memory consults stop returning the retired traps. Memory consumers also gain a `forget` operation that reports forgotten versus skipped slugs per backend.

Scope: Four surfaces change together. `sdw-spec` gains the section in its standard, scaffold, and authoring validator, with a frozen-history exemption for pre-rule approved or implemented specs. `sdw-memory` gains a per-backend `forget` capability that respects the configured backends. `sdw-run` gains a Step 8 reconciliation hook beside the constitution hook, failing open on backend errors. `sdw-rules` gains one MEMORY-FIRST obligation clause for end-of-delivery reconciliation.

Out of scope: Retroactive rewrite of existing specifications (frozen-history exemption; retrospective cleanup remains spec 00140), purging vault records (forget means backend archive or removal semantics), similarity-based auto-forgetting (run evidence is required), and changes to the spec 00136 input-side consult scope (consumed as an existing surface).

Human-owned decisions: Three choices still need maintainer sign-off before implementation settles them. Section placement defaults to a standalone final section 13 after Validation & Observation Notes. Delivery failure defaults to fail open with the failure recorded, mirroring the constitution hook. Validator strictness for local specs defaults to a hard authoring failure for tracker specs in draft, with local-spec treatment settled during grilling. Workspace directory standards are already confirmed.

## Part 2 — For the implementing agent

### Steps

1. Add final section 13 `## Memory Reconciliation` (Consulted / Fixed by this spec / Not fixed, each part allowed `n/a because <reason>`) to the hierarchy in `skills/sdw-spec/references/spec_standard.md` section 3, scaffold it from `synthesizeCanonicalSpec()` in `skills/sdw-spec/scripts/spec_creator.cjs` for `sdw-spec new` and `sdw-spec import`, and require it in authoring mode in `validate()` in `skills/sdw-spec/scripts/validate_spec.cjs`; do not fail pre-rule approved or implemented specifications, which stay valid as frozen authoring history.
   Done when: a newly scaffolded spec ends with `## Memory Reconciliation`; `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>` fails a draft missing the section and passes a pre-rule implemented fixture without it.
2. Add a `forget` subcommand to `skills/sdw-memory/scripts/sdw_memory.cjs` over the backends in `skills/sdw-memory/scripts/backends/traps.cjs`, `files.cjs`, and `wsmemo.cjs` (traps entry removal, files stanza removal, ws-memo soft-archive delegation through the vault executor, never purge), respecting `memory.backends` and reporting forgotten versus skipped per slug, and document the contract in `skills/sdw-memory/references/memory_protocol.md`.
   Done when: `node skills/sdw-memory/scripts/sdw_memory.cjs forget <slug>` removes or archives the record on each enabled backend, soft-archives vault records, reports forgotten versus skipped, and exits 0 with skipped recorded when every backend is disabled or noop.
3. Add the Step 8 reconciliation hook in `skills/sdw-run/references/orchestrator_protocol.md` beside the constitution hook (section 7): forget only traps listed as fixed by the spec with passing criterion or test evidence from the delivering run, not on topic similarity alone; record `memoryReconciliation` in `steps[8].output` and the delivery report, fail open on backend error, and exit 0 as `consult-skipped` when backends are disabled or noop; for pre-rule specs, derive candidates through the same `query` surface in the section's declared order.
   Done when: a delivered run that fixes a listed trap records it forgotten in Step 8 `memoryReconciliation` and later `query` calls omit it, a backend failure is recorded with the delivery outcome unchanged, and a listed trap without run evidence stays active.
4. Add one end-of-delivery reconciliation obligation clause to the MEMORY-FIRST section of `skills/sdw-rules/SKILL.md`; do not exceed its 80-line budget.
   Done when: `node skills/sdw-rules/scripts/sdw_rules.cjs doctor` passes and `skills/sdw-rules/SKILL.md` stays within 80 lines.
5. Add fixtures and tests beside the existing suites (`tests/sdw_spec.test.cjs`, `tests/sdw_memory.test.cjs`) proving the authoring gate, the frozen-history exemption, per-backend forget on traps, files, and a mocked vault executor, and the negative scenarios below; do not weaken existing test assertions to make them pass.
   Done when: `node --test tests/sdw_spec.test.cjs tests/sdw_memory.test.cjs` passes and `npm test` passes.

Exact files and symbols: `skills/sdw-spec/references/spec_standard.md` section 3 hierarchy; `skills/sdw-spec/scripts/spec_creator.cjs` `synthesizeCanonicalSpec()`; `skills/sdw-spec/scripts/validate_spec.cjs` `validate()` authoring mode; `skills/sdw-memory/scripts/sdw_memory.cjs` subcommands (`query`, `record`, `consolidate`, `classify`, `doctor`, plus new `forget`) and `scripts/backends/{traps,files,wsmemo}.cjs`; `skills/sdw-memory/references/memory_protocol.md` forget contract; `skills/sdw-run/references/orchestrator_protocol.md` section 7 Step 8 constitution hook; `skills/sdw-rules/SKILL.md` MEMORY-FIRST section.

### Validation commands

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00141-v01-us-211-feat-sdw-spec-sdw-run-sdw-memory.md`
- `node skills/sdw-memory/scripts/sdw_memory.cjs forget <slug>`
- `node --test tests/sdw_spec.test.cjs tests/sdw_memory.test.cjs`
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`
- `npm test`

## Evidence

- Vault audit 2026-12-14 found 70 active traps for this repository; the largest repeated clusters (sdw-batch lifecycle, DAG target files, spec-index writers, gh checks fallback) were already fixed by specs 00071, 00095, 00107, and 00109 yet stayed active until manually archived, because no spec section, run step, or gate ever asks which consulted traps a delivery fixed.
- `sdw-memory` exposes `query`, `record`, `consolidate`, `classify`, and `doctor` only; `consolidate` refuses vault deletion. Product skills must never raw-call `memo`, so today no spec or run can legally forget a vault trap.
- The required hierarchy in `skills/sdw-spec/references/spec_standard.md` section 3 ends at `Validation & Observation Notes`, and the `spec_creator.cjs` scaffold mirrors it; nothing names trap intent. Issues #208 and #209 carry hand-written per-fix forget commands as the manual precedent.

## Impact

Without a closing reconciliation, fixed traps accumulate as permanent bootstrap noise and every future consult pays for defects that no longer exist.

### Design Intent

Prospective counterpart to #206 (input-side consult, spec 00136) and #210 (retrospective cleanup, spec 00140). Evidence-gated forgetting mirrors the constitution hook's fail-open contract; similarity alone never retires a trap.

### Prior Work Sweep

Enforcement points verified in current code: `spec_standard.md` section 3 hierarchy and its frozen-history precedent (`Invariants & Edge Cases` gate), `skills/sdw-spec/scripts/spec_creator.cjs` scaffold and `validate_spec.cjs` authoring mode, `skills/sdw-memory/scripts/sdw_memory.cjs` subcommands and `scripts/backends/{traps,files,wsmemo}.cjs`, `skills/sdw-run/references/orchestrator_protocol.md` section 7 Step 8 constitution hook, and `skills/sdw-rules/SKILL.md` MEMORY-FIRST line budget. Constitution current state confirms the hook pattern this spec mirrors: `area-sdw-ship-pr.md` (synthesized-through 102) runs `sdw-project update --spec <slug>` at delivery when `constitution.enabled` is true, and `area-sdw-memory.md` states vault records are never auto-deleted by `consolidate`.

## Acceptance Criteria

- AC1: When `sdw-spec new` or `sdw-spec import` scaffolds a specification, the final section shall be `## Memory Reconciliation` with Consulted, Fixed by this spec, and Not fixed parts.
- AC2: If a draft in authoring mode lacks the Memory Reconciliation section, then the system shall fail authoring validation, while a pre-rule approved or implemented specification shall still pass validation.
- AC3: When `sdw-memory forget` runs with a slug, the wrapper shall remove or archive the record on each enabled backend, shall soft-archive vault records without purge, and shall report forgotten versus skipped.
- AC4: If every memory backend is disabled or noop, then the system shall record skipped for `sdw-memory forget` and shall exit 0 without blocking the caller.
- AC5: When a delivered run fixes a listed trap with run evidence, the system shall record the trap as forgotten in Step 8 `memoryReconciliation` and later queries shall not return the trap.
- AC6: If a memory backend fails during Step 8 reconciliation, then the system shall continue delivery with the failure recorded on the run state and the delivery outcome unchanged.
- AC7: The system shall forget no trap on topic similarity alone, because forgetting requires passing criterion or test evidence from the delivering run.

## Invariants & Edge Cases

- Producers: spec authors declare trap intent in the Memory Reconciliation section; `sdw-run` Step 8 produces forget decisions; `sdw-memory` backends (`traps`, `files`, `ws-memo`) execute removal or soft-archive per backend semantics.
- Consumers: `validate_spec.cjs` authoring gates, `sdw-memory query` readers (retired traps stop appearing), delivery reports, and `sdw-batch` summaries by delegation inheritance.
- Ordering keys: reconciliation runs at Step 8 after delivery evidence exists; candidate derivation for pre-rule specs uses the same query surface, ordered by the section's declared order.
- Legacy data: pre-rule specifications are frozen authoring history and stay valid; their traps reconcile at delivery by query-derived candidates, not by retroactive rewrite.
- Multi-attempt and failure-after-success sequences: a failed backend forget is recorded and retried only on a later run or manual invocation; a trap forgotten without evidence is a defect, guarded by AC7 tests.

## Notes

- Imported from github as item #211; rewritten 2026-12-14 to the current spec standard. This v01 revision rewrites the legacy spec into dual-layer format on explicit user request, leaving the original file untouched. The six specs imported in the same batch (00136-00141) already carry the final Memory Reconciliation section manually, ahead of the validator gate this spec adds.
- Related: spec 00136 (#206) input-side consult consumed if it lands first, degrading to today's `queryTraps` surface otherwise; spec 00140 (#210) retrospective cleanup stays its own chore.
- All helper scripts and tooling anchors must use Node.js CommonJS (.cjs) using standard library modules only.
- Adhere strictly to the 3-Tier skill authoring standard and EARS acceptance criteria conventions.
- Zero new runtime dependencies (Node 22 standard library only); portable `/` paths.

## Out of Scope

| Feature | Reason |
|---------|--------|
| Retroactive rewrite of existing specifications | Frozen-history exemption; retrospective cleanup remains spec 00140 |
| Purging vault records | Forget means backend archive/remove semantics, reversible where supported |
| Similarity-based auto-forgetting | Evidence from the delivering run is required, never topic overlap alone |
| Changes to #206 input-side consult scope | Consumed as an existing surface, not modified here |

## Assumptions & Open Questions
| state_persistence | Persist to .sdw/state/{runId}.state.json | Grilling decision confirmed | y |


| Assumption | Chosen default | Rationale | Confirmed |
|------------|----------------|-----------|-----------|
| Workspace directory standards | Follow canonical .sdw workspace guidelines | Consistent developer ergonomics across projects | y |
| Section placement | Standalone final section 13 after Validation & Observation Notes | Keeps the obligation visible at the exact point delivery reconciles it; subsection placement would bury it | n |
| Delivery failure mode | Fail open with recorded failure, mirroring the constitution hook | A memory backend outage must never block an otherwise valid delivery | n |
| Validator strictness for local specs | Hard authoring failure for tracker specs in draft; local-spec treatment settled during grilling | Mirrors the imported Invariants gate precedent | n |

## Definition of Ready (DoR)

| Readiness Item | Requirement | Verification Method |
|----------------|-------------|---------------------|
| Specification schema | YAML frontmatter and EARS acceptance criteria valid | Run validate_spec.cjs in authoring mode |
| Directory layout | Target workspace directories exist and are writable | File system check |
| Frozen-history check | Pre-rule implemented specs still pass authoring validation after the gate lands | Fixture validation of a frozen spec |
| Forget fixtures | Per-backend forget proven on traps, files, and mocked vault executor | Backend tests beside existing `sdw-memory` suites |

## Validation & Observation Notes

### Telemetry & Observable Signals

- Step 8 output records `memoryReconciliation` with forgotten, skipped, and failed entries per backend.
- `sdw-memory forget` CLI reports forgotten versus skipped slugs and exits 0 on fully skipped runs.

### Negative & Failing Test Scenarios

- Draft without the Memory Reconciliation section: expect authoring validation failure.
- Frozen implemented spec without the section: expect validation to still pass.
- Memory backend error during Step 8: expect delivery success with the failure recorded, outcome unchanged.
- Trap listed but lacking run evidence: expect the trap to stay active.

## Memory Reconciliation

- Consulted: the 2026-12-14 vault audit evidence (70 active traps at audit time, 53 remaining after the verified archivings in issue #210), including the already-fixed clusters in specs 00071, 00095, 00107, and 00109 that motivated this rule; per-spec enrichment consult on 2026-12-14 (`sdw-memory query "00141 memory reconciliation forget trap step 8"`) returned consult-skipped with 0 hints and `memo search` returned no trap, confirming no forget surface exists today. Dual-layer rewrite consult on 2026-12-15 (`node skills/sdw-memory/scripts/sdw_memory.cjs query "00141 memory reconciliation every spec dual-layer rewrite" --backend auto`, exit 0) returned 5 hints: `memory-traps:1` (`single-use-abstractions`, prohibit speculative class factories), `memory-files:consult-skipped`, `spec-memo:0`, `constitution:2` (both pointing at `.sdw/specs/constitution/area-sdw-run.md`), and `history:2` (the 00149 run state and the 00131 fix-round prompt). No returned hint records the missing forget surface this spec builds, so nothing in the consult outcome changes the requirements above.
- Fixed by this spec: n/a because this spec builds the forgetting mechanism; it retires no named trap itself. Traps become forgettable under future specs that list them with evidence, starting with the manual precedents in specs 00138 and 00139.
- Not fixed: n/a because the consulted clusters were already archived under spec 00140's issue (#210) or remain gated on their own fix specs (for example `gh-pr-checks-wait-empty-bucket-loop` on spec 00137); the `single-use-abstractions` trap returned by the 2026-12-15 consult likewise stays active on its own backend, unrelated to this mechanism.
```
