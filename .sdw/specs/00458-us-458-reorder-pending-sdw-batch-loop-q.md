---
id: "458"
slug: 00458-us-458-reorder-pending-sdw-batch-loop-q
title: "Reorder pending sdw-batch --loop queue items by verification priority"
source: github
sourceIssue: 458
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/458
type: feature
status: draft
specDate: 2026-12-27
---

# Reorder pending sdw-batch --loop queue items by verification priority

**Goal:** When `sdw-batch --loop` discovers and enqueues new issues at an iteration boundary, stably reorder only the pending queue tail by specification frontmatter `priority` (`urgent` > `high` > `mid` > `low`, absent as `mid`) so orchestrator-judged urgent and high findings move ahead of lower-priority pending items before the next delegation.

**Why:** `sdw-batch --loop` currently appends newly imported issues in ascending numeric order after existing queued items. When a parallel `sdw-watch-verify` session files an urgent or high regression after a merged PR, the pending queue still runs older mid- and low-priority items first. The optional four-level priority field is defined in #459; this issue adds the queue reordering behavior that consumes it.

**User-visible change:** After loop discovery enqueues new verification issues, pending queue items run in priority order `urgent`, `high`, `mid`, `low`; completed and in-progress items never move; ties keep their prior order; queue status shows the reordered pending tail.

**Scope:** Add pending-tail stable priority ordering to `skills/sdw-batch/scripts/batch_queue.cjs` at loop boundaries, preserve queue indexes/`currentIndex`/manifest checkpoints and fail-closed behavior, update `skills/sdw-batch/SKILL.md` and `references/batch_protocol.md`, update the `sdw-batch` constitution area prose/marker and regenerated site, and add focused `tests/sdw_batch_loop.test.cjs` coverage.

**Out of scope:** None - topics outside loop boundary pending-tail priority reordering scope.

**Human-owned decisions:** Reorder only pending entries after the active or terminal prefix; rank `urgent` > `high` > `mid` > `low` with absent priority treated as `mid`; stable ties preserve prior relative order; orchestrator judgment uses imported and pending specification frontmatter plus an optional loop dependency seam for overrides; a failed import or validation pauses without any reorder. Priority validation, issue markers, and verification skill emission stay in #459; skill promotion, router, docs site, and skill counts stay in #456.

## Implementation Plan

### Prior Work Sweep

Inspected `skills/sdw-batch/scripts/batch_queue.cjs` (`discoverAndEnqueueOpenIssues`, `executeQueue`, `runLoopDiscovery`, `saveManifest`, `parseFrontmatterFields`, `readSpecFrontmatterAt`, `knownLoopIssueKeys`), `skills/sdw-batch/SKILL.md`, `skills/sdw-batch/references/batch_protocol.md` section 9, `tests/sdw_batch_loop.test.cjs`, and `.sdw/specs/constitution/area-sdw-batch.md`. Confirmed loop discovery imports each new issue in ascending numeric id, pushes its queue entry at the end of `manifest.queue`, and never sorts pending items; `executeQueue` iterates by array position from `manifest.currentIndex`, so reordering must keep `index` and `currentIndex` consistent. Queried memory through SDW memory: no conflicting spec or trap.

### Ordered Steps

1. **Implement pending-tail priority reordering in batch loop mode.** Add a deterministic helper in `skills/sdw-batch/scripts/batch_queue.cjs` (for example `reorderPendingQueueByPriority`) that reads each pending item's specification frontmatter `priority` via the shared `normalizePriority` resolution (absent reads as `mid`), stable-sorts only pending entries after the active/terminal prefix by `urgent` > `high` > `mid` > `low`, keeps non-pending items in place, updates pending item `index` values to match array positions, sets `manifest.currentIndex` to the next pending item, and checkpoints the manifest. Call it after `discoverAndEnqueueOpenIssues` enqueues new issues at a boundary; support an optional `_loopDeps` override (`judgePriority` or `priorityForItem`) so orchestrator-judged priorities can drive the order without changing deterministic defaults.
   - Done when: new urgent/high issues move ahead of pending mid/low items, a new low issue stays behind mid items, missing priority ranks as mid, and completed or in-progress entries keep their position and indexes.

2. **Preserve failure and duplicate invariants.** Keep duplicate-issue skipping, ascending numeric import order before sorting, fail-closed validation/commit errors with no reorder, and idempotent repeated ordering at subsequent boundaries.
   - Done when: an invalid import pauses with `loopError` and leaves `manifest.queue` order and indexes unchanged; repeating discovery with unchanged priorities produces the same order.

3. **Update documentation and constitution.** Document the priority ranking, absent-as-mid rule, stable tie behavior, non-pending preservation, and orchestrator judgment in `skills/sdw-batch/SKILL.md` and `skills/sdw-batch/references/batch_protocol.md` section 9, and cross-reference the `sdw-watch-verify` companion feed. Update `.sdw/specs/constitution/area-sdw-batch.md` current-state prose and `synthesized-through` marker for the folded behavior, and regenerate `docs/constitution.html` with `node scripts/build-site.cjs`.
   - Done when: `node skills/sdw-project/scripts/sdw_project.cjs check --root .` exits `0` with no drift and a second build-site run is unchanged.

4. **Add focused tests and run validation.** Extend `tests/sdw_batch_loop.test.cjs` with boundary ordering cases for urgent/high/mid/low, absent priority, stable ties, fixed non-pending items, index/`currentIndex` consistency, idempotency, and fail-closed no-reorder; then run all validation commands.
   - Done when: every validation command exits `0`.

### Exact Files and Symbols

- `skills/sdw-batch/scripts/batch_queue.cjs` (`discoverAndEnqueueOpenIssues`, `executeQueue`, `reorderPendingQueueByPriority`, `_loopDeps`, `parseFrontmatterFields`, `readSpecFrontmatterAt`)
- `skills/sdw-batch/SKILL.md`, `skills/sdw-batch/references/batch_protocol.md`
- `.sdw/specs/constitution/area-sdw-batch.md`, `docs/constitution.html`
- `tests/sdw_batch_loop.test.cjs`

### Acceptance Criteria

- AC1: When `sdw-batch --loop` discovers and enqueues new issues at an iteration boundary, the system shall stably reorder only pending queue items after the active or terminal prefix by specification `priority` rank `urgent` > `high` > `mid` > `low`, treating an absent priority as `mid` and preserving prior relative order for ties.
- AC2: While reordering pending queue items, the system shall leave completed, in-progress, failed, and other non-pending items in place, keep item `index` values consistent with array order, point `manifest.currentIndex` at the next pending item, and checkpoint the manifest before the next delegation.
- AC3: When the orchestrator judges a new issue's priority relative to pending queue items, the system shall use the judged priority values from imported and pending specification frontmatter and the optional loop dependency override to order the pending tail, allowing urgent and high issues to move ahead of mid and low pending items.
- AC4: If loop discovery, import, validation, or commit fails, then the system shall halt paused with `loopError` and leave the queue order unchanged.
- AC5: The system shall document the priority-aware reordering and companion `sdw-watch-verify` feed in `skills/sdw-batch/SKILL.md` and `skills/sdw-batch/references/batch_protocol.md`, update `.sdw/specs/constitution/area-sdw-batch.md` current-state prose and `synthesized-through` marker, regenerate `docs/constitution.html`, and pass `node skills/sdw-project/scripts/sdw_project.cjs check --root .`.
- AC6: When focused batch loop, site, doctor, audit-skills, and authoring validation commands run, the system shall pass with exit code `0`.

## Invariants & Edge Cases

- **Producers & consumers:** `reorderPendingQueueByPriority` in `batch_queue.cjs` consumes specification frontmatter `priority` produced by #459 and produces reordered `manifest.queue` entries and `index`/`currentIndex` values; `executeQueue` consumes the reordered queue; queue table and `--json` status render the reordered manifest; documentation and constitution consumers read the documented contract.
- **Ordering keys:** Priority ranking is `urgent` > `high` > `mid` > `low`; absent priority ranks as `mid`; pending ordering is stable so equal ranks preserve prior manifest order; loop issue import remains ascending numeric id before priority sorting; non-pending entries keep their array positions; item `index` matches its array position.
- **Legacy data:** Existing queue manifests without priority-bearing specs keep their prior order because every absent item ranks `mid`; legacy specs without `priority` normalize to `mid`; existing completed/failed/awaiting_merge entries keep their positions and display unchanged.
- **Multi-attempt/failure-after-success sequences:** Repeating reorder with unchanged priorities is idempotent; resuming a paused loop preserves completed prefixes and sorts only the pending tail; invalid import or validation fails closed with no reorder; a fixed retry then enqueues and orders deterministically.

### Negative scenarios

- NS1 (AC1/AC2): Reordering must not move completed or in-progress items or change their indexes; an urgent new issue must move ahead of pending `mid` and `low` items while a `low` new issue stays behind `mid` items.
- NS2 (AC2): After sorting, `manifest.currentIndex` must point at the first pending item and every pending item's `index` must match its array position.
- NS3 (AC3): An orchestrator override marking a pending item `urgent` must move it ahead of a `high` pending item; an absent override leaves the frontmatter priority unchanged.
- NS4 (AC4): A failed import or validation at a loop boundary must pause with `loopError` and leave queue order byte-identical.
- NS5 (AC5): A stale constitution marker or unregenerated `docs/constitution.html` must fail `sdw_project check` or site freshness.
- NS6 (AC6): Any failing focused test, doctor, audit-skills, or authoring validation must block delivery.

### Validation commands

- `node --test tests/sdw_batch_loop.test.cjs tests/sdw_site.test.cjs tests/sdw_site_interactions.test.cjs`
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`
- `node skills/sdw-rules/scripts/sdw_rules.cjs audit-skills`
- `node skills/sdw-project/scripts/sdw_project.cjs check --root .`
- `node scripts/build-site.cjs`
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>`

## Memory Reconciliation

- Consulted: SDW memory query returned no conflicting records; evidence captured from repository inspection of batch loop discovery, queue iteration/index handling, protocol docs, constitution area, and loop tests.
- Fixed by this spec: n/a because this is a newly filed enhancement issue.
- Not fixed: n/a.
