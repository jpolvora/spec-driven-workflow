# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00146-v01-us-220-feat-sdw-batch-status-auto-shows
- **Run ID:** run-1797329933932-00146-v01-us-220-feat-sdw-batc
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-15T10:18:55.041Z

## Harness Reload

- **Previous Slug:** 00141-v01-us-211-feat-sdw-spec-sdw-run-sdw-memory
- **Changed Files:**
  - `skills/sdw-memory/references/memory_protocol.md`
  - `skills/sdw-memory/scripts/backends/traps.cjs`
  - `skills/sdw-memory/scripts/backends/wsmemo.cjs`
  - `skills/sdw-memory/scripts/sdw_memory.cjs`
  - `skills/sdw-run/references/orchestrator_protocol.md`
  - `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs`
  - `skills/sdw-spec/references/spec_standard.md`
  - `skills/sdw-spec/scripts/spec_creator.cjs`
  - `skills/sdw-spec/scripts/validate_spec.cjs`
- **At Head:** 12290a8289dc53ff45e4714258d7dff5df32a47c

## Decision Gaps & Resolutions

| Dimension | Question | Resolution | Source |
|---|---|---|---|
| state_persistence | Where should session state be persisted across runs? | (Recommended) Persist to .sdw/state/{runId}.state.json | Recommended default |

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 3
- **Gaps Resolved:** 1

## Technical Blueprint

- **Architectural Approach:** Goal: Make `sdw-batch status` readable at a glance mid-run. Running `status` without an id shows the newest batch as an aligned queue table with a plain header sentence, and during `run` and `resume` the same table appears automatically when the batch starts and whenever an item changes state, so operators see progress and the next action without a separate manual `status` call or reformatting output in chat.
- **Test Plan:** Forced transition-render throw during a multi-item run: expect queue advancement and delegation outcome unchanged.
- **Target Files:**
  - `skills/sdw-batch/scripts/batch_queue.cjs`
  - `skills/sdw-batch/scripts/sdw_batch.cjs`
  - `skills/sdw-batch/SKILL.md`
  - `skills/sdw-batch/references/batch_protocol.md`
  - `tests/sdw_batch.test.cjs`
  - `skills/sdw-spec/scripts/validate_spec.cjs`
  - `.sdw/specs/00146-v01-us-220-feat-sdw-batch-status-auto-shows.md`
  - `references/batch_protocol.md`
  - `skills/sdw-memory/scripts/sdw_memory.cjs`
  - `.sdw/specs/constitution/area-sdw-run.md`

## Refined Spec Snapshot

```markdown
---
id: "220"
slug: 00146-v01-us-220-feat-sdw-batch-status-auto-shows
title: "feat(sdw-batch): status auto-shows a queue table with batch state (or clear no-batch/paused messaging)"
source: github
sourceIssue: 220
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/220
type: feature
status: draft
specDate: 2026-12-15
---
# Specification — feat(sdw-batch): status auto-shows a queue table with batch state (or clear no-batch/paused messaging)

## Part 1 — For humans

Goal: Make `sdw-batch status` readable at a glance mid-run. Running `status` without an id shows the newest batch as an aligned queue table with a plain header sentence, and during `run` and `resume` the same table appears automatically when the batch starts and whenever an item changes state, so operators see progress and the next action without a separate manual `status` call or reformatting output in chat.

Why: Live use during batch `batch-1797292672465` showed the current plain line list overflowing terminals on long slugs and runIds, with columns unaligned, `Progress: 3/9` not saying how many items completed, and no counts or next-action summary. Operators repeatedly needed a queue table mid-run and had to reformat the output by hand. This file is a dual-layer revision of the legacy specification, rewritten on explicit request with the original file left untouched.

User-visible change: `status` prints an aligned `#`, `Spec`, `Status`, `Mode`, `PR`, `Duration` table for the current batch. A paused batch header names the item it stopped at and gives the exact resume command; halted, in-progress, completed, and completed-with-errors headers say the same in one line. With no manifest at all, `status` prints a `No batch running` line plus how to start a batch (`sdw-batch run <specPath...>`) and exits 0, while an explicit unknown `--batch-id` still exits non-zero naming that id. The table also auto-shows during `run` and `resume` at batch initialization, at every item transition, and as the closing table at terminal states. `--json` output stays the raw manifest, unchanged.

Scope: Presentation over the existing batch manifest only. The work covers the human renderer and header wording in `skills/sdw-batch/scripts/batch_queue.cjs` (`formatStatus`, `printSummary`, `loadManifest`, `createManifest`, `executeQueue`, `resumeBatch`, `saveManifest`), the `status` case in `skills/sdw-batch/scripts/sdw_batch.cjs`, transition renders during `run` and `resume`, `formatStatus` unit tests, and the two docs sync targets `skills/sdw-batch/SKILL.md` and `skills/sdw-batch/references/batch_protocol.md`. Discovery is unchanged: without an id, `loadManifest` already selects the newest `batch-*.json` by mtime.

Out of scope:
- New persisted queue history, activity reports, or standup artifacts. This is one live, read-only queue view over the existing manifest; the spec 00105-era reporting scope was cut from the lean baseline and archived 00023 covered activity and standup reports.
- New manifest fields, new persisted state, or migration of legacy manifests. Every column and header sentence comes from fields the queue already writes.
- A change to the `--json` output schema or a separate machine format. `--json` remains the stable exact-data path.
- A separate render at delegation start. The table printed for the previous transition already carries the delegated item as current, and the delegation line may remain.

Human-owned decisions: Four defaults below are parked unconfirmed (`Confirmed: n`) and need a human decision before or during implementation: the exact bounded Spec column width (implementation-chosen terminal-safe width, ellipsis past it), whether to include the optional ASCII progress bar (`[###-------] N/total`) where it fits, rendering `-` for an absent `modeDecision`, and unifying `printSummary` onto the shared renderer while retaining the existing Retro Follow-Ups block after the closing table. The workspace-directory-standards row is confirmed. Implementation itself still needs a separate explicit order; this draft status is not that order.

## Part 2 — For the implementing agent

### Steps

1. Rework `formatStatus(manifest)` in `skills/sdw-batch/scripts/batch_queue.cjs` into the single human queue renderer, deriving aligned `#`, `Spec`, `Status`, `Mode`, `PR`, and `Duration` columns from existing manifest item fields, not from any new persisted state. Sub-details: Spec shows the full slug inside the bounded width and truncates with an ellipsis past it; Mode shows `mode:basis` from `modeDecision` when recorded and `-` when absent (parked default below); PR shows `#n STATE` via `prNumberOf(item)` or `-`; Duration shows humanized `durationMs` or `-` when null. Build the header state sentence from manifest status plus the first non-completed item: `paused at item N/total (slug: itemStatus)` with the exact resume command, `in progress: item N/total`, `halted: item N failed: <error>`, `completed N/N`, and `completed with errors`; include the optional `[###-------] N/total` bar only where it fits without displacing that sentence or the resume command.
   Done when: snapshot-style `formatStatus` assertions render paused, in_progress, halted-failed, awaiting_merge-item, completed, and completed_with_errors fixtures as aligned tables with correct headers, placeholders, and truncation (AC1, AC12, AC13, AC14, AC15, AC16).
2. Fix the `status` case in `main()` in `skills/sdw-batch/scripts/sdw_batch.cjs`: keep `queue.loadManifest(config, options.batchId)` newest-by-mtime selection without an id and keep `--json` printing `JSON.stringify(manifest, null, 2)` unchanged; when no manifest exists and no explicit id was given, print the `No batch running` guidance with `sdw-batch run <specPath...>` to stdout and return exit 0; when an explicit `--batch-id` names no manifest, exit non-zero with an error naming that id, and tell the two cases apart instead of sharing one message.
   Done when: no-manifest `status` exits 0 with guidance, unknown explicit id exits non-zero naming the id, paused `status` prints the table plus resume command, and `status --json` is byte-identical to the raw manifest (AC1, AC2, AC3, AC4).
3. Auto-show the table at batch initialization during `run`: in `runBatch()` in `batch_queue.cjs`, immediately after `createManifest(...)` saves the manifest and before `executeQueue(...)` starts delegating, print the full queue table with every item `pending` to stdout.
   Done when: captured `run` stdout opens with the all-pending table before the first delegation line, with no manual `status` call (AC6).
4. Re-render the full table at every item transition during `run` and `resume`: in `executeQueue(manifest, config, options)` and the `resumeBatch(batchId, options)` path, after each existing `saveManifest(config, manifest)` that records an item outcome (completed, failed, halted, `awaiting_merge`, `awaiting_implementation`, `awaiting_judgment`, skip) and before advancing, pausing, or exiting, print the table with updated statuses, counts, and header from the in-memory manifest. Add no separate render at delegation start; the previous transition table already carries the delegated item as current.
   Done when: captured multi-item `run`/`resume` stdout shows a refreshed table after each transition and before pause or exit (AC7, AC11).
5. Unify the closing table onto the same renderer, not a second summary format: rework `printSummary(manifest, options)` in `batch_queue.cjs` so terminal states (`completed`, `completed_with_errors`, `halted`, paused) close with the final transition render through the shared `formatStatus` renderer and column vocabulary, retaining the existing Retro Follow-Ups block after the closing table where present (parked default below); keep its `--json` branch printing only raw manifest JSON.
   Done when: every `printSummary` caller path (including `finishFailure` and already-finished `resumeBatch`) ends with the same table format as `status`, and `--json` runs emit JSON only (AC8, AC10).
6. Guard every transition render for determinism and isolation: render only from the in-memory manifest at that moment, with no extra manifest reads and no writes beyond the `saveManifest` calls the queue already performs; suppress human renders when `options.json` is active, exactly as other human lines are suppressed today via `say(options, ...)`; wrap the print best-effort so a throwing render is caught, the delegation outcome stays unchanged, and queue advancement continues.
   Done when: a forced render-throw fixture during a multi-item run completes with the item outcome recorded and the queue advancing, and `--json` run/resume stdout carries no human tables (AC9, AC10, AC11).
7. Keep `status` read-only while a batch or run is in flight: `status` in `sdw_batch.cjs` and the transition renders only read or render state, so a status call writes neither the batch manifest nor run state.
   Done when: manifest and run-state content and mtime are byte-identical before and after a `status` call against an in-flight batch (AC5).
8. Add or extend unit tests in `tests/sdw_batch.test.cjs` for `formatStatus` fixtures per state (none, paused, in_progress, halted-failed, awaiting_merge item, completed, completed_with_errors), plus captured-stdout cases for transition auto-show, `--json` suppression and stability, render-failure isolation, and read-only status; cover the long-slug ellipsis, missing PR/`modeDecision`/`durationMs` placeholders, and halted/completed-with-errors headers from the negative scenarios below.
   Done when: `node --test tests/sdw_batch.test.cjs` passes with the new table, transition, and isolation assertions (AC16, AC4, AC9, AC10).
9. Sync docs: describe the queue table, the no-batch exit-0 behavior, the unknown-id error, transition auto-show, and `--json` as the machine path in `skills/sdw-batch/SKILL.md` (status subcommand) and `skills/sdw-batch/references/batch_protocol.md` (summary/status section).
   Done when: both docs match the implemented output and AC17 by review against the rendered table.
10. Run the validation commands below and fix failures in production code; do not weaken tests to pass.
    Done when: authoring validation passes on this revision, the `sdw-batch` test files pass, and the full suite passes.

Exact files and symbols: `skills/sdw-batch/scripts/batch_queue.cjs` (`formatStatus`, `printSummary`, `loadManifest`, `createManifest`, `saveManifest`, `executeQueue`, `resumeBatch`, `runBatch`, `finishFailure`, `prNumberOf`, `say`), `skills/sdw-batch/scripts/sdw_batch.cjs` (`main()` `status` case, `parseArgs()` `--batch-id`/`--json`), `tests/sdw_batch.test.cjs`, `skills/sdw-batch/SKILL.md`, `skills/sdw-batch/references/batch_protocol.md`. Parked defaults the steps above pin: implementation-chosen bounded Spec width with ellipsis, optional ASCII progress bar where it fits, `-` for absent `modeDecision`, and `printSummary` unification retaining the Retro Follow-Ups block (see `## Assumptions & Open Questions
| state_persistence | Persist to .sdw/state/{runId}.state.json | Grilling decision confirmed | y |
`, all `Confirmed: n`).

Invariants & edge cases and negative scenarios: the preserved `## Invariants & Edge Cases` and `### Negative & Failing Test Scenarios` sections below are normative for this brief. Load-bearing points: producers are `run`/`resume` plus existing `saveManifest` calls, while `status` and transition renders are read-only non-producers; ordering keys are newest `batch-*.json` by mtime, then manifest item order (`index`, `currentIndex`, `total`) keyed on the first non-completed item; legacy manifests read through `loadManifest` unchanged, with missing optional fields rendering `-`; a render failure after an item outcome never halts the queue, and pause-then-resume re-renders from the current in-memory manifest.

### Validation commands

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00146-v01-us-220-feat-sdw-batch-status-auto-shows.md`
- `node --test tests/sdw_batch.test.cjs`
- `npm test`

## Description

`sdw-batch status` should auto-show a well-designed queue table for the current (latest) batch, or a clear human state line when no batch is running or the batch is paused, halted, or finished, instead of today's plain, unaligned line list. During `run` and `resume`, the same table should be shown automatically at every queue transition, without requiring a separate manual `status` call.

## Evidence

- Observed live during batch `batch-1797292672465`: operators repeatedly need "show batch queue table progress status" mid-run, and the current output forces manual reformatting in chat. Long slugs and runIds overflow any terminal, columns do not align, `Progress: currentIndex+1/total` does not say how many items completed, and there is no counts or next-action summary:

  ```
  Batch ID: batch-1797292672465
  Status:   paused
  Progress: 3/9
  Queue:
    [1] 00138-us-208-fix-fail-fast-when-test-and-sdw: completed PR #213 MERGED [turbo:config-auto] (run-1797292672519-00138-us-208-fix-fail-fast-whe)
    [2] 00137-us-207-fix-pr-check-wait-job-must-termi: completed PR #216 MERGED [turbo:config-auto] (run-...)
  ```

- `skills/sdw-batch/scripts/batch_queue.cjs` `formatStatus` emits `Batch ID / Status / Progress: currentIndex+1/total` plus one unaligned line per item: `[index] slug: status PR #n STATE [mode:basis] (runId)`.
- `skills/sdw-batch/scripts/sdw_batch.cjs` `status` case: no manifest prints `No batch manifest found.` on stderr and exits `1`. An explicit unknown `--batch-id` hits the same message, so "never ran a batch" and "typo'd id" are indistinguishable.
- `loadManifest` without an id already auto-selects the newest `batch-*.json` by mtime; the gap is presentation and state messaging, not discovery.
- `printSummary` in the same `batch_queue.cjs` file is the closest existing rendering (aligned summary table at end of invocation); align column vocabulary with it where practical.

## Impact

Mid-run, operators cannot read batch progress, counts, paused or halted next action, or per-item PR, mode, and duration at a glance, and must manually reformat status output in chat or re-run a separate status call at every transition.

## Proposed fix

1. **Human table by default.** `sdw-batch status [batchId]` renders aligned columns `#`, `Spec`, `Status`, `Mode`, `PR`, and `Duration`:
   - Spec column: full slug when it fits a bounded width; truncate with ellipsis past it. `--json` remains the exact-data path.
   - Status, Mode (`mode:basis` when recorded), PR (`#n STATE` or `-`), and Duration (`durationMs` humanized, `-` when null) columns come from existing manifest item fields; no new state.
   - Header state sentence derived from manifest status plus the first non-completed item: `paused at item N/total (slug: itemStatus)` with the exact resume command; `in progress: item N/total`; `halted: item N failed: <error>`; `completed N/N`; `completed with errors`.
   - Optional simple ASCII progress bar (`[###-------] 3/9`) in the header.
2. **No-batch state is a normal answer, not an error.** With no manifest at all, print a clear `No batch running` line plus how to start one (`sdw-batch run <specPath...>`) and exit `0`. An explicit unknown `--batch-id` still fails non-zero naming the id.
3. **Keep machine output stable.** `--json` continues to print the raw manifest unchanged. Default table formatting is covered by `formatStatus` unit tests with snapshot-style assertions per manifest state: none, paused, in_progress, halted-failed, awaiting_merge item, completed, and completed_with_errors.
4. **Docs sync.** `skills/sdw-batch/SKILL.md` status subcommand description and `references/batch_protocol.md` summary/status section describe the table, the no-batch exit-0 behaviour, and `--json` as the machine path.
5. **Auto-show the table at every queue transition during `run` and `resume`:**
   - Batch initialized: the full queue table (all items `pending`) right after manifest creation.
   - Item delegated: the table already printed for the previous transition carries the item as current; the delegation line may remain, but no separate render is required at delegation start.
   - Item transition (completed, failed, halted, awaiting_merge, awaiting_implementation, awaiting_judgment, skip): the full table re-rendered with updated per-item statuses, counts, and header state sentence, automatically on stdout, before advancing to the next item or pausing or exiting.
   - Batch terminal states (`completed`, `completed_with_errors`, `halted`, paused): the final transition render is the closing table; the existing end-of-invocation summary (`printSummary`) is unified onto this same renderer so there is exactly one table format in the product.
6. **Determinism and isolation for transition renders:** renders use the in-memory manifest at that moment (no extra manifest reads, no writes beyond the saves the queue already performs); `--json` invocation mode suppresses human table renders exactly as it suppresses other human lines today; a render failure must never fail or halt the queue (best-effort print, delegation outcome unchanged).

### Design Intent

One live, read-only queue view over the existing batch manifest, rendered by one unified table renderer, shown on demand by `status` and automatically at each queue transition during `run` and `resume`. This is deliberately the opposite shape from the spec 00105-era reporting scope that was cut from the lean baseline (archived 00023 activity and standup reports): no new artifacts or history, only presentation of state the queue already persists.

### Prior Work Sweep

Existing surfaces reviewed: `skills/sdw-batch/scripts/sdw_batch.cjs` (`status` case, no-manifest exit 1, unknown-id ambiguity), `skills/sdw-batch/scripts/batch_queue.cjs` (`formatStatus` plain line list, `loadManifest` newest-by-mtime auto-selection, `printSummary` end-of-invocation summary table to unify onto the new renderer and align column vocabulary with), plus the docs sync targets `skills/sdw-batch/SKILL.md` and `references/batch_protocol.md`. Related history: spec 00105-era reporting scope was cut from the lean baseline and archived 00023 covered activity and standup reports; this spec adds no such artifacts, only a read-only view over the existing manifest.

## Acceptance Criteria

- AC1: When `sdw-batch status` runs without an id against a paused batch, the system shall auto-select the newest manifest by mtime and print an aligned table with a `paused at item N/total` header and the exact resume command.
- AC2: When `sdw-batch status` runs and no batch manifest exists, the system shall print `No batch running` guidance with `sdw-batch run <specPath...>` and exit 0.
- AC3: If an explicit batch id names no manifest, then the system shall exit non-zero with an error naming that id.
- AC4: Where `--json` is passed to `sdw-batch status`, the system shall print byte-identical raw manifest JSON unchanged from current behavior.
- AC5: When `sdw-batch status` runs while a batch or run is in flight, the system shall not write the batch manifest or run state.
- AC6: When batch manifest creation completes during `run`, the system shall print the full queue table with every item pending to stdout immediately after creation, without a manual `status` call.
- AC7: When an item transitions to completed, failed, halted, awaiting_merge, awaiting_implementation, awaiting_judgment, or skip during `run` or `resume`, the system shall re-render the full table with updated statuses, counts, and header before advancing, pausing, or exiting.
- AC8: While a batch reaches completed, completed_with_errors, halted, or paused, the system shall print the final transition render as the closing table through the unified renderer shared with `printSummary`, leaving exactly one table format.
- AC9: If a transition table render throws, then the system shall continue queue advancement with the delegation outcome unchanged.
- AC10: Where `--json` mode is active during `run` or `resume`, the system shall suppress human transition table renders.
- AC11: When a transition renders during `run` or `resume`, the system shall render from the in-memory manifest without extra manifest reads or writes beyond existing queue saves.
- AC12: Where the human queue table is rendered, the system shall derive aligned `#`, Spec, Status, Mode, PR, and Duration columns from existing manifest item fields with no new persisted state.
- AC13: Where a slug exceeds the bounded Spec column width, the system shall truncate it with an ellipsis while `--json` retains exact data.
- AC14: Where PR text or `durationMs` is missing, the system shall render `-` in the PR or Duration column respectively.
- AC15: While rendering the header state sentence, the system shall derive paused, in-progress, halted-with-error, completed, and completed-with-errors wording from manifest status and the first non-completed item.
- AC16: The system shall cover default table formatting with `formatStatus` unit tests for none, paused, in_progress, halted-failed, awaiting_merge item, completed, and completed_with_errors manifests.
- AC17: The system shall document the queue table, the no-batch exit-0 behavior, and `--json` as the machine path in `skills/sdw-batch/SKILL.md` and `references/batch_protocol.md`.

## Invariants & Edge Cases

- Producers: `sdw-batch run` and `sdw-batch resume` in `skills/sdw-batch/scripts/batch_queue.cjs` (`createManifest`, `executeQueue`, `resumeBatch`, existing `saveManifest` calls) produce and persist the batch manifest and per-item fields (status, `modeDecision`, PR number and state, `durationMs`, error); the `status` subcommand and transition renders are non-producers that only read or render the in-memory manifest.
- Consumers: operators reading `sdw-batch status` stdout and `run`/`resume` stdout transition tables; `printSummary` callers, which consume the same unified renderer as the closing table; `--json` consumers, which parse the unchanged raw manifest from `status` and receive no human table renders during `run` or `resume`.
- Ordering keys: without an id, `loadManifest` auto-selects the newest `batch-*.json` by mtime, unchanged by this spec, including its existing tie and stale-value handling; queue order is the manifest item order (`index`, `currentIndex`, `total`), and the header sentence keys on the first non-completed item in that order.
- Legacy data: manifests written before this change are read through the existing `loadManifest` path with no migration and no new persisted fields; items missing optional fields (`modeDecision`, PR number or state, `durationMs`, runId) render with the specified `-` placeholders or omitted mode text, and `--json` still returns the raw legacy manifest unchanged.
- Multi-attempt and failure-after-success sequences: repeated `run`/`resume` invocations and pause-then-resume cycles re-render from the current in-memory manifest after the saves the queue already performs, so each transition render reflects the latest item outcome; a render failure after an item outcome is determined leaves that outcome unchanged and never halts the queue (AC9); `status` while a batch or run is in flight is read-only and writes neither manifest nor run state (AC5).

## Notes

- Imported from github as item #220; rewritten to the current spec standard (EARS criteria, filled invariants, final Memory Reconciliation section).
- No separate render is required at delegation start: the previous transition table already carries the delegated item as current, and the delegation line may remain.
- Exactly one table format in the product: `formatStatus` output, transition renders, and the unified `printSummary` closing table share one renderer and one column vocabulary.
- All helper scripts and tooling anchors must use Node.js CommonJS (.cjs) using standard library modules only.
- Adhere strictly to the 3-Tier skill authoring standard and EARS acceptance criteria conventions.
- Zero new runtime dependencies (Node 22 standard library only); portable `/` paths.

## Out of Scope

| Feature | Reason |
|---------|--------|
| New persisted queue history, activity reports, or standup artifacts | Deliberately one live, read-only queue view over the existing manifest; no new artifacts or history (spec 00105-era reporting scope was cut, archived 00023) |
| New manifest fields, persisted state, or legacy manifest migration | Rendering derives every column and header sentence from existing manifest fields; no new state |
| Changing the `--json` output schema or adding a separate machine format | `--json` is the stable exact-data path and must stay byte-identical raw manifest JSON |
| A separate manual `status` call requirement at delegation start | The previous transition table already carries the delegated item as current; no separate render is required there |

## Assumptions & Open Questions

| Assumption | Chosen default | Rationale | Confirmed |
|------------|----------------|-----------|-----------|
| Workspace directory standards | Follow canonical .sdw workspace guidelines | Consistent developer ergonomics across projects | y |
| Bounded Spec column width | Implementation-chosen terminal-safe width, ellipsis truncation past it | Source requires a bounded width with ellipsis but gives no number; `--json` remains the exact-data path | n |
| Optional ASCII progress bar | Include a simple `[###-------] N/total` bar in the header where it fits without displacing the state sentence or resume command | Source labels the bar optional; header counts already carry the same information | n |
| Absent `modeDecision` rendering | Render `-` in the Mode column | Source specifies `mode:basis` when recorded and `-` only for PR and Duration; a deterministic cell keeps columns aligned | n |
| `printSummary` unification scope | Unify the summary table onto the shared renderer; retain the existing Retro Follow-Ups block after the closing table where present | Preserves the existing operator follow-up signal; source is silent on that block | n |

## Definition of Ready (DoR)

| Readiness Item | Requirement | Verification Method |
|----------------|-------------|---------------------|
| Specification schema | YAML frontmatter and EARS acceptance criteria valid | Run validate_spec.cjs in authoring mode |
| Directory layout | Target workspace directories exist and are writable | File system check |
| Rendering states | Snapshot-style `formatStatus` fixtures cover none, paused, in_progress, halted-failed, awaiting_merge item, completed, and completed_with_errors | `formatStatus` unit tests per manifest state (AC16) |
| JSON stability | `status --json` output byte-identical to raw manifest; `--json` run/resume emits no human transition tables | Fixture comparison and captured-stdout assertions (AC4, AC10) |
| Transition isolation | A throwing transition render leaves delegation outcome unchanged and the queue advancing | Forced render-failure fixture during run/resume (AC9) |
| Read-only status | Status during an in-flight batch writes neither manifest nor run state | Before/after content and mtime comparison around a status call (AC5) |
| Docs sync | SKILL.md and batch_protocol.md describe table, no-batch exit-0, and `--json` machine path | Documentation review against AC17 |

## Validation & Observation Notes

### Telemetry & Observable Signals

- `sdw-batch status` stdout shows the aligned table with header state sentence, counts, and resume command for a paused batch; `No batch running` guidance with exit 0 when no manifest exists; non-zero exit naming an explicit unknown id.
- `sdw-batch run` and `resume` stdout show the table automatically at batch initialization, at every item transition, and as the unified closing table at terminal states, with no manual `status` call.
- `--json` stdout carries only the raw manifest JSON for `status` and no human transition renders during `run` or `resume`.

### Negative & Failing Test Scenarios

- Forced transition-render throw during a multi-item run: expect queue advancement and delegation outcome unchanged.
- Long slug past the bounded Spec width: expect ellipsis truncation in the human table and exact slug data under `--json`.
- Items missing PR text, `modeDecision`, or `durationMs`: expect `-` placeholders in PR and Duration columns and aligned Mode cells.
- Halted batch with a failed item: expect the `halted: item N failed: <error>` header; completed-with-errors batch: expect the completed-with-errors closing header.
- `status` invoked while a batch is in flight: expect manifest and run state byte-identical before and after.

## Memory Reconciliation

- Consulted: `sdw-memory query "00146 sdw-batch status queue table dual-layer rewrite" --backend auto` on 2026-12-15 via `node skills/sdw-memory/scripts/sdw_memory.cjs query` (PATH pinned to Node v22.23.5, `NODE_TEST_CONTEXT` unset). It returned 5 hints (`memory-traps:1`, `memory-files:consult-skipped`, `spec-memo:0`, `constitution:2`, `history:2`): the local trap `ship-pr-needs-gh-json-checks`, constitution hints from `.sdw/specs/constitution/area-sdw-run.md`, and history hints for spec 00101 run-state remediation rounds. No returned hint describes this spec's queue-table rendering, no-batch messaging, or transition auto-show gap.
- Fixed by this spec: n/a because no active trap records this gap; the gap is absent rendering behavior in `formatStatus`, the `status` subcommand exit behavior, and missing transition renders, addressed by the unified renderer and auto-show rules above.
- Not fixed: the generic `ship-pr-needs-gh-json-checks` trap and the constitution and history hints remain active on their own backends as context only; none is retired or altered by this spec.
```
