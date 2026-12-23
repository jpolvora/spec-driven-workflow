# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00168-us-251-feat-sdw-run-pre-flight-stalenes
- **Run ID:** run-1797425880663-00168-us-251-feat-sdw-run-pre-
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-16T12:58:01.592Z

## Harness Reload

- **Previous Slug:** 00169-us-254-fix-sdw-run-dag-task-fences-can
- **Changed Files:**
  - `skills/sdw-run/references/orchestrator_protocol.md`
  - `skills/sdw-run/scripts/artifact_writer.cjs`
  - `skills/sdw-run/scripts/dag_planner.cjs`
  - `skills/sdw-run/scripts/evidence_validator.cjs`
  - `skills/sdw-run/scripts/implementation_runner.cjs`
  - `skills/sdw-run/scripts/sdw_run.cjs`
  - `skills/sdw-run/templates/fixer-scope-fence.md`
  - `skills/sdw-run/templates/implementation-rules.md`
  - `skills/sdw-run/templates/test-author-instructions.md`
- **At Head:** a222bc1af8f59efe8611c1bceb27f80572d64f4a

## Decision Gaps & Resolutions

| Dimension | Question | Resolution | Source |
|---|---|---|---|
| state_persistence | Where should session state be persisted across runs? | (Recommended) Persist to .sdw/state/{runId}.state.json | Recommended default |

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 3
- **Gaps Resolved:** 1

## Technical Blueprint

- **Architectural Approach:** Stop a normal `sdw-run` from re-implementing a specification that is already delivered, warn at Step 2 when a pending spec looks already satisfied by earlier work, and make a batch-delegated run that detects prior delivery mark the queue item already implemented and continue with the next spec.
- **Test Plan:** Registry `completed`, no flags, interactive: expect refusal naming `--second-pass` and `--force`, no blueprint artifact, no new run state.
- **Target Files:**
  - `skills/sdw-run/scripts/sdw_run.cjs`
  - `skills/sdw-batch/scripts/batch_queue.cjs`
  - `skills/sdw-run/scripts/dag_planner.cjs`
  - `skills/sdw-spec/scripts/spec_creator.cjs`
  - `skills/sdw-batch/references/batch_protocol.md`
  - `skills/sdw-run/references/orchestrator_protocol.md`
  - `skills/sdw-spec/scripts/validate_spec.cjs`
  - `.sdw/specs/00168-us-251-feat-sdw-run-pre-flight-stalenes.md`
  - `skills/sdw-rules/scripts/sdw_rules.cjs`
  - `.sdw/specs/constitution/area-general.md`

## Refined Spec Snapshot

```markdown
---
id: "251"
slug: 00168-us-251-feat-sdw-run-pre-flight-stalenes
title: "feat(sdw-run): pre-flight staleness gate (block normal runs on registry-completed; Step 2 already-satisfied advisory)"
source: github
sourceIssue: 251
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/251
type: feature
status: ready-to-implement
specDate: 2026-12-15
---
# Specification — feat(sdw-run): pre-flight staleness gate (block normal runs on registry-completed; Step 2 already-satisfied advisory)

## Part 1 — For humans

### Goal

Stop a normal `sdw-run` from re-implementing a specification that is already delivered, warn at Step 2 when a pending spec looks already satisfied by earlier work, and make a batch-delegated run that detects prior delivery mark the queue item already implemented and continue with the next spec.

### Why

Specs often sit in the backlog while sibling specs merge. When the stale spec finally runs, today only the registry remembers delivery: `sdw-batch` skips registry-`completed` items, but a single normal `sdw-run` does not block on `completed` (only on `archived`), and no step probes whether the described work already exists in the tree. The run then burns the full pipeline, or worse, re-implements or conflicts with the landed fix. Indirect signals exist (constitution and history hints in dispatch prompts, test-author tests arriving green, judge verifying ACs post-hoc) but none of them can stop or warn before implementation spend.

The batch case has a drift gap on top: batch pre-delegation re-checks read the registry, so a spec delivered by other means while the registry still says `pending` (prior delivery commit or run exists, registry not yet synced) is delegated anyway. The detection therefore belongs in `sdw-run` itself, the one layer every execution path passes through: when the run detects prior delivery, it informs the batch through a structured already-implemented outcome, and the batch marks the item `already_implemented` by the delivering spec and continues with the next spec instead of pausing or halting.

### User-visible change

- A normal `sdw-run` on a spec recorded `completed` in `index.specs.md` refuses before blueprint generation, naming the two legitimate paths: `--second-pass` (refine the delivered implementation) or `--force` (explicit rerun).
- A batch-delegated `sdw-run` that detects prior delivery (registry `completed`, or a prior delivery for the same slug or source id while the registry still says `pending`) exits with a structured already-implemented outcome naming the delivering spec or run; the batch records the item `already_implemented` by that spec and continues with the next queue item. No pause, no halt, no `--continue-on-error` needed for this outcome.
- Step 2 prints and records an advisory when prior-delivery or constitution delivered-feature signals match the spec, so the maintainer or host can stop or abandon before task dispatch. The advisory does not block by itself.

### Scope

In scope: the run-startup registry/delivery check in `skills/sdw-run/scripts/sdw_run.cjs` (completed-state block with remedies for interactive runs, structured already-implemented outcome for batch-delegated runs, preserving archived and `--second-pass` semantics), the batch delegation result mapping in `skills/sdw-batch/scripts/batch_queue.cjs` (recognize the run-level outcome, mark `already_implemented` by the delivering spec, continue the queue), a read-only Step 2 already-satisfied advisory reusing `findPriorDeliveryCommit` and the `sdw-memory` constitution/history consultation, state recording of forced/advisory/outcome details, and tests including batch-continuation coverage.

### Out of scope

| Feature | Reason |
|---------|--------|
| Semantic duplicate detection over code diffs (proving ACs satisfied by the current tree) | Fuzzy and expensive; detection uses deterministic registry/run-history signals only |
| Batch queue ordering or policy changes beyond recognizing the run-level already-implemented outcome | Batch registry-skip exists; the gap is run-level drift detection mapped to skip-and-continue |
| Remote SCM issue state checks (open/closed) at run start | Registry and run history are the local delivery truth; remote state is reconciliation territory |
| Auto-abandoning or auto-skipping stale pending specs outside an actual run/batch delegation | The gate refuses (interactive), skips (batch item), or advises (Step 2); abandoning stays a maintainer decision via `sdw-spec status` |
| Step 4 test-task gating on green-on-arrival tests | Noted as a human/host signal only; changing Step 4 evidence rules is separate work |

### Human-owned decisions

- Registry-`completed` is a hard block for normal interactive runs (parity with batch `already_implemented`), with `--force` as the explicit override and `--second-pass` remaining the sanctioned refinement path. Confirmed by maintainer direction, 2026-12-15.
- The check lives in `sdw-run`, not only in the batch layer, so single runs and batch delegations share one detection. A batch-delegated detection surfaces as a structured already-implemented outcome (delivering spec/run reference), which the batch maps to `already_implemented` plus a skip reason and continues the queue; it is not a pause (exit 4/5) or a failure (exit 1).
- `--force` reruns record the forced reason in run state (following the `turboFallback`/bypassed-warning precedent) so a deliberate rerun is auditable.
- The Step 2 probe is advisory-only: false positives cannot strand a legitimate run; hard refusal and skipping stay with the registry and delivery signals.

### Prior Work Sweep

- Spec 00136 added the bounded `## Project context (sdw-memory)` hint block (`buildProjectContextSection`, `consultMemory` with constitution and history backends); the Step 2 advisory reuses that read-only consultation path.
- Spec 00071 made Step 6 sync the specification header to `implemented` and the registry entry to `completed` before the delivery commit; that write is the delivery truth this gate reads.
- `--second-pass` refinement already exists and qualifies on registry `completed`/`archived` or a prior delivery commit (`findPriorDeliveryCommit`), so its semantics are preserved rather than redesigned.
- Batch registry skipping already exists (`implementedStatuses`, `already_implemented` at manifest creation and per-item re-check); this work closes the drift gap between the registry and actual delivery.
- Spec 00149 defined the dual-layer specification format and spec 00141 defined the Memory Reconciliation authoring gate; this file follows both.

## Part 2 — For the implementing agent

### Evidence (verified in this repository, 2026-12-15)

- Run startup registry check (`skills/sdw-run/scripts/sdw_run.cjs` lines 1554-1578): an `archived` entry blocks execution unless `--force`/`--allow-archived` (line 1565); a non-completed/non-archived entry is updated to `pending` (lines 1570-1573); a `completed` entry is not blocked and falls through to a normal run.
- `--second-pass` gate (`sdw_run.cjs` lines 1580-1592): refinement requires registry `completed`/`archived` or a prior delivery commit from `findPriorDeliveryCommit` (line 280), which finds completed runs with a `deliveryCommit` for the slug by `updatedAt` ordering.
- Batch parity already exists for the registry-clean case (`skills/sdw-batch/scripts/batch_queue.cjs`): `implementedStatuses` (line 175) reads `completed`/`archived`; items are marked `already_implemented` at manifest creation (line 202) and re-checked per item at delegation (lines 1282-1299, skip reason `already implemented (index.specs.md status: ...)` at line 1297) unless an open run exists. Registry drift and mid-batch external completion are not covered by this re-check.
- Batch delegation result contract (`batch_queue.cjs`): exit `0` advances, pause statuses (4/5, `PAUSE_STATUS` line 19) pause (line 1497), anything else halts via `finishFailure` (line 1508); the code documents "Batch exit codes stay unambiguous: 0 completed, 1 failure, 4/5 pause" (line 1155). The already-implemented outcome needs an unambiguous place in this contract (a distinct reserved exit code or a structured run-result the batch reads before generic failure handling), and the line-1155 contract comment must be updated to match.
- No satisfaction probe exists in Step 2: blueprint/target resolution is text extraction (`resolveDeclaredTargetFiles`, `skills/sdw-run/scripts/dag_planner.cjs` line 177) plus AC parsing; the only current-state input to workers is the bounded constitution/history hint block (`sdw_run.cjs` lines 3862-3880, spec 00136), which is advisory prose in prompts, not a recorded signal.
- Import-time duplicate guard precedent: same provider+id match refuses duplicate imports (`skills/sdw-spec/scripts/spec_creator.cjs` lines 649-655).
- Delivery writes the truth this gate reads: Step 6 syncs the registry entry to `completed` and the spec header to `implemented` before the delivery commit (`sdw_run.cjs` lines 2926-2960).

### Ordered steps

1. **Run-level already-implemented detection with hard block.** In the run-startup registry check in `skills/sdw-run/scripts/sdw_run.cjs`, detect prior delivery before blueprint/run creation: registry entry `completed`, or a prior delivery for the same slug or same frontmatter `id`+`source` (`findPriorDeliveryCommit`/completed-run scan) while the registry still says `pending`. On detection, produce a structured already-implemented outcome carrying the delivering reference (spec slug, prior run id and/or delivery commit). For an interactive run without `--second-pass`/`--force`, refuse mirroring the archived-refusal shape (`options._runResult` error + exit 1) naming both remedies. For `--force`, proceed and record the forced reason. Keep archived precedence/semantics and the `--second-pass` qualification unchanged. For a batch-delegated run, exit with the distinct already-implemented outcome of step 2 instead of the interactive refusal.
   Done when: a normal run against a registry-`completed` fixture refuses naming `--second-pass` and `--force`; a drift fixture (`pending` registry plus prior delivery) is also detected with the delivering reference named; `--force` proceeds with reason recorded; `--second-pass` and archived behavior are unchanged.
2. **Batch continuation contract.** In the batch delegation result handling in `skills/sdw-batch/scripts/batch_queue.cjs`, recognize the run-level already-implemented outcome before generic pause/failure mapping (distinct reserved exit code updated into the line-1155 contract, or structured run-result read), then set the item to `already_implemented` with a skip reason naming the delivering spec/run (for example `already implemented by <slug> (run <runId>)`), persist the manifest, and continue with the next queue item. This outcome must not pause, halt, or require `--continue-on-error`. Items with an open run keep today's delegation/reconciliation rules.
   Done when: a batch delegating a drift spec (registry `pending`, prior delivery exists) marks the item `already_implemented` by the delivering spec and delegates the next item in the same invocation; a registry-clean `completed` item is still skipped without delegation; a genuine run failure still halts/pauses exactly as today.
3. **Step 2 already-satisfied advisory.** After blueprint/target resolution in Step 2, compute read-only signals for specs that passed startup detection (for example a constitution delivered-feature hint matching the slug or AC keywords, via the bounded `consultMemory` path with no prompt changes). When a signal fires, print an advisory naming each signal, persist it in the Step 2 artifact and in run state (for example `state.step2.advisory`), and continue. When no signal fires, emit nothing and keep prompt shapes and hashes byte-identical (spec 00136 precedent).
   Done when: a fixture with a matching constitution hint shows the advisory in console, artifact, and state; a clean fixture shows no advisory and identical prompts; exit codes and step flow are unchanged in both cases.
4. **Docs and contract sync.** Update the exit-code/result contract wherever batch delegation outcomes are documented (batch protocol, orchestrator protocol, run help text) so the already-implemented outcome, its batch mapping, and the interactive remedies are stated in one consistent place each.
   Done when: protocol/help text names the run-level detection, the batch skip-and-continue mapping, and the `--second-pass`/`--force` remedies; `sdw-rules doctor` stays clean.

Exact files and symbols: `skills/sdw-run/scripts/sdw_run.cjs` (startup registry check 1554-1592, `findPriorDeliveryCommit` :280, Step 2 blueprint/advisory insertion point, `buildProjectContextSection`/`consultMemory` :3862-3880), `skills/sdw-batch/scripts/batch_queue.cjs` (`implementedStatuses` :175, `PAUSE_STATUS` :19, per-item re-check 1282-1299, delegation exit handling 1488-1515 and contract comment :1155), `skills/sdw-batch/references/batch_protocol.md`, `skills/sdw-run/references/orchestrator_protocol.md`, tests under `tests/sdw_run*.test.cjs` and `tests/sdw_batch*.test.cjs` as the existing fixtures dictate.

### Acceptance Criteria

- AC1: When a specification is recorded completed in index.specs.md, the sdw-run command shall refuse before blueprint generation with an error naming --second-pass and --force as remedies.
- AC2: If the run detects prior delivery for the same slug or frontmatter id and source while index.specs.md still records the specification pending, then the sdw-run command shall exit with a structured already-implemented outcome naming the delivering specification and run instead of starting implementation.
- AC3: Where --force or --second-pass is passed on a specification recorded completed, the sdw-run command shall proceed under that flag's existing contract (forced reason recorded in run state for --force), and shall keep archived specifications' current refusal and override behavior.
- AC4: When a batch-delegated run exits with the already-implemented outcome, the sdw-batch command shall mark the queue item already_implemented with a skip reason naming the delivering specification and continue with the next item in the same invocation without pausing or halting, while registry-completed items stay skipped and genuine failures keep their pause/halt behavior.
- AC5: While a constitution delivered-feature hint matches a pending specification at Step 2, the sdw-run command shall record an advisory naming each signal in console output, the Step 2 artifact, and run state.
- AC6: While no already-satisfied signal fires at Step 2, the sdw-run command shall emit no advisory and keep dispatch prompts byte-identical to the hint-free shape.
- AC7: The Step 2 advisory shall never block, pause, or change the exit code of a run.
- AC8: The sdw-run and sdw-batch registry, outcome, continuation, and skip regression tests and the full npm test suite shall pass on Node 22.

## Invariants & Edge Cases

- Producers: Step 6 delivery sync writes registry `completed` plus header `implemented` (`sdw_run.cjs` 2926-2960); batch `sync` reconciles the registry from run states. Consumers: this gate (single run), batch `implementedStatuses` and delegation mapping, and the `--second-pass` qualification.
- Ordering keys: registry status and the prior-delivery scan are read at run startup before branch/run creation; the per-item batch re-check remains the cheaper first line inside a queue, and run-level detection is the backstop for registry drift and specs completed externally mid-batch. A spec completed mid-batch by an earlier item is skipped by batch re-check or by run detection, consistently marked `already_implemented`.
- Legacy data: run states and registry rows written before this change carry no forced/advisory/outcome fields; they read as absent and resume normally. Specs completed before registry sync existed may show `pending` with a prior delivery commit; interactive runs refuse with remedies on that detection, batch runs skip-and-continue.
- Multi-attempt and failure-after-success: an interactive refusal creates no run state and no branch side effects beyond today's archived-refusal shape; a batch already-implemented outcome advances the queue exactly once (re-resume reconciles the recorded item without re-delegation); a `--force` rerun that fails midway leaves the registry `completed` entry intact (Step 6 of the rerun rewrites it only on its own delivery).
- Sandbox mode: the startup check runs against the sandbox clone config/index after clone creation, following the existing archived-check position; advisory signals read the clone's run history only.

### Negative scenarios

- Registry `completed`, no flags, interactive: expect refusal naming `--second-pass` and `--force`, no blueprint artifact, no new run state.
- Registry `pending` with prior delivery, batch-delegated: expect the run's already-implemented outcome, batch item marked `already_implemented` by the delivering spec, next item delegated in the same invocation, queue neither paused nor halted.
- Registry `completed` with `--second-pass` but no prior delivery commit and registry drift: expect today's existing `--second-pass` refusal (unchanged).
- Advisory false positive (constitution hint matches keywords but work is genuinely undone): expect the run to proceed normally with the advisory recorded; no pause, no exit-code change.
- Batch item recorded `completed` with an open (paused/in-progress) run: expect existing delegation/reconciliation, never the new hard block or skip outcome.

### Validation

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00168-us-251-feat-sdw-run-pre-flight-stalenes.md` exits 0.
- Targeted registry-gate, outcome, advisory, and batch-continuation fixtures pass (completed refusal, drift detection, `--force` with recorded reason, `--second-pass` path, archived precedence, batch skip-and-continue marking, advisory present/absent, prompt-hash stability when absent).
- `npm test` full suite passes on Node 22; `node skills/sdw-rules/scripts/sdw_rules.cjs doctor` exits 0.

## Memory Reconciliation

- Consulted: `sdw_memory.cjs query "251 pre-flight staleness registry completed already implemented" --backend auto` returned the vault trap `sdw-spec-import-duplicate-ac-section` (avoid duplicating the source issue's acceptance list during import authoring), a constitution hint (`.sdw/specs/constitution/area-general.md`), and history hints (run prompts and a judge diff). No trap describes the pre-flight staleness defect itself.
- Fixed by this spec: n/a because no consulted trap describes the registry-drift or re-implementation defect; the duplicate-AC trap is an authoring-process guard honored here by keeping exactly one acceptance list, not a behavior this specification changes.
- Not fixed: `sdw-spec-import-duplicate-ac-section` is avoided in this authoring (single AC list in Area 2) but is not a product defect this spec fixes; the constitution and history hints are context, not defects.

<!-- Decision Gate: [state_persistence] -> (Recommended) Persist to .sdw/state/{runId}.state.json -->
```
