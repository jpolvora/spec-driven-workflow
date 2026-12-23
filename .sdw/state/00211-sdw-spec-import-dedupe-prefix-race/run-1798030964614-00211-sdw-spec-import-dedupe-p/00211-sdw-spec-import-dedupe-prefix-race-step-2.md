# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00211-sdw-spec-import-dedupe-prefix-race
- **Run ID:** run-1798030964614-00211-sdw-spec-import-dedupe-p
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-23T13:03:00.244Z

## Harness Reload

- **Previous Slug:** 00213-sdw-run-task-finish-error-surface
- **Changed Files:**
  - `AGENTS.md`
  - `skills/sdw-doctor/scripts/sdw_doctor.cjs`
  - `skills/sdw-router/SKILL.md`
  - `skills/sdw-router/references/routing_table.md`
  - `skills/sdw-router/scripts/sdw_router.cjs`
  - `skills/sdw-run/scripts/implementation_runner.cjs`
  - `skills/sdw-run/scripts/sdw_run.cjs`
  - `skills/sdw-yolo/SKILL.md`
  - `skills/sdw-yolo/evals/evals.json`
  - `skills/sdw-yolo/references/yolo_protocol.md`
  - `skills/sdw-yolo/scripts/sdw_yolo.cjs`
- **At Head:** 27405727b447fd210a41ba8a4830cdfae0440283

## Decision Gaps & Resolutions

Clean check: all decision dimensions covered. No gaps required resolution.

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 4
- **Gaps Resolved:** 0

## Technical Blueprint

- **Architectural Approach:** `sdw-spec import` only checks specification files currently present under `{specsDir}` before creating a new draft. When a completed or pending delivery for the same tracker item exists only in `.sdw/state` (its spec file lives on an unmerged feature branch), import reuses the stale prefix and creates a duplicate delivery; `sync` can then mark the fresh draft completed from the stale run state. Separately, `getNextPrefix()` computes the next prefix from a directory read and both `new` and `import` write the target file with a non-exclusive write, so concurrent or slow-filesystem invocations can allocate the same prefix and overwrite or collide on the file.
- **Test Plan:** If a completed run state exists for the item and import still writes a new draft, then AC1/AC2 verification fails.
- **Target Files:**
  - `skills/sdw-spec/scripts/spec_creator.cjs`
  - `skills/sdw-spec/SKILL.md`
  - `skills/sdw-spec/scripts/spec_sync.cjs`
  - `tests/sdw_spec.test.cjs`
  - `tests/sdw_spec_import_prefix_guard.test.cjs`
  - `skills/sdw-spec/scripts/validate_spec.cjs`

## Refined Spec Snapshot

```markdown
---
id: null
slug: 00211-sdw-spec-import-dedupe-prefix-race
title: "fix(sdw-spec): refuse duplicate imports from unmerged deliveries and allocate prefixes atomically"
source: local
type: bugfix
status: draft
specDate: 2026-12-23
---

# fix(sdw-spec): refuse duplicate imports from unmerged deliveries and allocate prefixes atomically

## Description

`sdw-spec import` only checks specification files currently present under `{specsDir}` before creating a new draft. When a completed or pending delivery for the same tracker item exists only in `.sdw/state` (its spec file lives on an unmerged feature branch), import reuses the stale prefix and creates a duplicate delivery; `sync` can then mark the fresh draft completed from the stale run state. Separately, `getNextPrefix()` computes the next prefix from a directory read and both `new` and `import` write the target file with a non-exclusive write, so concurrent or slow-filesystem invocations can allocate the same prefix and overwrite or collide on the file.

## Goal

Refuse imports when an existing run state proves the tracked item was already delivered or is still waiting on an unmerged pull request, and make spec-file allocation exclusive with retry so two invocations can never share or overwrite a prefix.

## Why

Importing a delivered issue whose spec was never merged to the work branch silently duplicates delivery work and links the new draft to the old run state. A shared prefix also breaks filename uniqueness, registry rows, and artifact references.

## User-visible change

`sdw-spec import` stops with an actionable message when `.sdw/state` already contains a matching delivery for that tracker item. `sdw-spec new` and `sdw-spec import` allocate unique prefixes atomically and never overwrite an existing spec file.

## Scope

`skills/sdw-spec/scripts/spec_creator.cjs` (`importRemoteSpec`, `createNewSpec`, `getNextPrefix`, and a small exclusive-write helper if needed), matching documentation in `skills/sdw-spec/SKILL.md`, and focused regression tests.

## Out of scope

Deleting or rewriting historical specs, automatically restoring a spec file from a feature branch, querying GitHub pull requests by tracking keyword beyond local run-state evidence, and changing the `--force` overwrite contract for an already-present spec file.

## Human-owned decisions

- The guard relies on `.sdw/state` run-state evidence as the authoritative local record of an unmerged delivery; restoring the spec from the branch or converging the open pull request remains a manual operator action named in the error.
- Existing historical spec files are never rewritten by this change, even when earlier local specs carry numeric ids that predate source-aware dedupe.

## Implementation Plan

### Design Intent

Add a fail-closed preflight next to the existing on-disk dedupe: before allocating a prefix, scan `.sdw/state/*.state.json` for a run whose `specSlug` or `specPath` identifies the same tracker item id, and refuse when that state records a completed run, a delivery commit, a pull request, or a pending `shipStatus`. Then replace the check-then-write allocation with an exclusive file reservation (`wx` or equivalent) and deterministic retry to the next unused prefix.

### Prior Work Sweep

- `skills/sdw-spec/scripts/spec_creator.cjs` `importRemoteSpec()` currently checks only specs on disk (frontmatter id plus matching provider source), then calls `getNextPrefix(specsDir)`, computes the slug, and writes `targetFile` with `fs.writeFileSync(targetFile, specContent, 'utf8')` (overwriting if a concurrent writer created the same path).
- `getNextPrefix()` reads `readdirSync(specsDir)` and returns `highest + 1`; there is no reservation or lock. `createNewSpec()` uses the same `getNextPrefix()` then writes its target file non-exclusively.
- `skills/sdw-spec/scripts/spec_sync.cjs` matches a registry entry to a run state by exact slug or substring inclusion; a re-imported item keeps the old slug shape and can therefore inherit completed status from a stale state. Current state records expose `specSlug`, `specPath`, `status`, `deliveryCommit`, `pullRequest`, and `shipStatus`.
- Tests in `tests/sdw_spec.test.cjs` cover prefix increments and source-aware on-disk dedupe, including a local spec whose sequential id collides with a tracker number; no test covers unmerged-delivery state or concurrent allocation.
- Vault traps `import-duplicates-unmerged-delivery` and `spec-prefix-allocation-races-directory-visibility` describe both defects; `spec-id-collides-with-issue-number` was already fixed by source-aware dedupe.

### Ordered Steps

1. **Add the run-state delivery guard to import.** Add a helper (for example `findMatchingDeliveryState(root, itemId)`) that scans `{stateDir}/*.state.json`, rejects or skips unreadable JSON without crashing, and matches records whose `specSlug` or basename of `specPath` contains `-us-${itemId}-`. Treat as existing delivery when the state has `status === 'completed'`, `deliveryCommit`, `pullRequest`, `shipStatus` of `review_pending`/`awaiting_merge`, or `steps[8].status === 'completed'`. In `importRemoteSpec()`, after fetching the item and before `getNextPrefix()` or any write, throw an actionable error naming the state file, slug, and branch or PR when present and advising restore/converge instead of re-import. Do not write a spec file or registry row on refusal. Skip only states whose item id differs or that are failed/abandoned without delivery evidence.
   Done when: a fixture with a completed delivery state for item `#N` and no spec file makes import exit non-zero with the state file named and leaves `specsDir` and `index.specs.md` unchanged; a fixture with no matching state imports normally; a matching failed/abandoned state without delivery evidence does not block.

2. **Make prefix allocation exclusive with retry.** Add an internal helper (for example `writeNewSpecExclusive(specsDir, prefix, makeSpec)`) that reserves the target path with exclusive create (`wx`), writes the rendered content, and removes the partial file if writing fails. On `EEXIST`, advance to the next prefix (`parseInt(prefix,10)+1`, zero-padded to five digits) and retry from the same base slug; do not overwrite the existing file. Use it in both `createNewSpec()` and `importRemoteSpec()` so their content/slug are rebuilt for each attempted prefix. Keep `--force` overwrite semantics for the existing same-id/provider dedupe check unchanged.
   Done when: a test that pre-creates the candidate target path (or starts two concurrent `new` invocations) yields two distinct spec files with distinct sequential prefixes and neither overwrites the other; a failed write leaves no partial file or deleted existing spec.

3. **Update the skill surface and add regression tests.** Document in `skills/sdw-spec/SKILL.md` that import refuses when a matching unmerged delivery state exists and that allocation is exclusive. Add `tests/sdw_spec_import_prefix_guard.test.cjs` (or extend `tests/sdw_spec.test.cjs`) covering the state guard, normal import, failed-state non-block, exclusive retry, and concurrent creation. Do not weaken existing import/dedupe/prefix assertions while keeping them green.
   Done when: new tests fail on the pre-change code for both defects and pass after; `node --test tests/sdw_spec.test.cjs tests/sdw_spec_import_prefix_guard.test.cjs` passes under Node 22.

### Exact files and symbols

`skills/sdw-spec/scripts/spec_creator.cjs` (`importRemoteSpec`, `createNewSpec`, `getNextPrefix`, new exclusive-write and delivery-state helpers), `skills/sdw-spec/SKILL.md` (import/prefix notes), `tests/sdw_spec_import_prefix_guard.test.cjs` (new) and `tests/sdw_spec.test.cjs`.

### Acceptance Criteria

- AC1: When a matching completed or unmerged-delivery run state exists for the imported tracker item in `.sdw/state`, the system shall refuse the import with a non-zero exit and an actionable error naming the state file.
- AC2: If import is refused by the delivery-state guard, then the system shall write no specification file, register no specification row, and allocate no prefix.
- AC3: When no matching delivery state exists, the system shall import the item using the existing frontmatter, source-aware dedupe, and registry behavior.
- AC4: When `new` or `import` allocates a prefix and the target path already exists, the system shall reserve the next unused prefix exclusively and retry without overwriting any existing file.
- AC5: If writing a reserved specification file fails, then the system shall remove the partial reservation and leave no dangling spec file.
- AC6: When concurrent or back-to-back `new`/`import` invocations run, the system shall produce distinct non-overlapping specification files with unique sequential prefixes.

### Invariants & Edge Cases

- Producers: `sdw-spec import` scans `.sdw/state` state JSON and reads tracker items through the SCM provider; `new`/`import` allocate spec files under `{specsDir}`; `spec_sync` consumes the resulting files and states.
- Consumers: the specification registry (`index.specs.md`), `sdw-run` scheduling, and operators restoring an unmerged delivery from a feature branch.
- Ordering keys: delivery-state check runs after item fetch and before prefix allocation; exclusive file reservation runs before registry registration; retries increase the numeric prefix monotonically.
- Legacy data: historical specs and existing state files are read-only inputs; failed or abandoned states without delivery evidence do not block import; existing local specs with colliding numeric ids remain ignored by source-aware dedupe.
- Multi-attempt and failure-after-success sequences: a second import after refusal still refuses while the delivery state exists; after the operator delivers or archives/cleans the stale state the import succeeds; a retry after a failed exclusive write reuses the same starting logic without leaving partial files or duplicate registry rows.

### Negative scenarios

- If a completed run state exists for the item and import still writes a new draft, then AC1/AC2 verification fails.
- If a matching state with no delivery evidence (failed or abandoned) blocks import, then the legacy/retry behavior is too strict and AC3 verification fails.
- If two concurrent `new` calls return the same prefix or one overwrites the other file, then AC4/AC6 verification fails.
- If a write failure leaves a zero-byte or partial spec file behind, then AC5 verification fails.
- If on-disk source-aware dedupe or `--force` behavior regresses, then existing `tests/sdw_spec.test.cjs` cases fail.

### Validation commands

- `node --test tests/sdw_spec.test.cjs tests/sdw_spec_import_prefix_guard.test.cjs`
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00211-sdw-spec-import-dedupe-prefix-race.md`
- `npm test`

## Memory Reconciliation

- Consulted: `sdw-memory query "spec import duplicate unmerged prefix allocation collision"` returned the `single-use-abstractions` trap (kept implementation small, no speculative abstractions), the `sdw-spec` constitution area, and history hints for spec 00131; `memo get --id import-duplicates-unmerged-delivery`, `memo get --id spec-prefix-allocation-races-directory-visibility`, and `memo get --id spec-id-collides-with-issue-number` supplied the trap bodies. `sdw-spec` constitution area confirms import is preparation-only and sync matches completed runs to registry rows.
- Fixed by this spec: traps `import-duplicates-unmerged-delivery` (issue #340 trap 22) and `spec-prefix-allocation-races-directory-visibility` (trap 28).
- Not fixed: `spec-id-collides-with-issue-number` remains already fixed by source-aware import dedupe; this spec preserves that behavior and does not rewrite historical local specs.
```

## Already-Satisfied Advisory

Non-blocking signals that this pending specification may already be satisfied by earlier work:

- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-general.md] area:general: Current state general collects cross-cutting execution controls that no single sdw- skill token owns: branching, specification metadata, test discipline, quality evaluation, harness dispatch, and model configuration. Branching is configuration-driven: presets and lanes model trunk-based, Git Flow, and environment-lane
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-general.md] area:general: Prefix Feature --- --- 00027 LLM-Judge Conformance Scoring 00040 SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync 00041 Versioned spec files for creation, editing, and drift repair 00042 Reduce repeated full test suite runs during task implementation 00063 Orchestrator checkpoint commits
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Current state sdw-run executes exactly one specification through an eight-step, state-backed pipeline, from ingestion and refinement through implementation, scoring, delivery, review, and pull-request shipping. Step 1 resolves the project root, creates isolated run state under .sdw/state/{runId}.state.json , activates
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Prefix Feature --- --- 00001 SDW Implement Orchestrator Skill 00004 Rename sdw-implement to sdw-orch (sdw-orchestrator) 00005 SDW Orchestrator Multi-Spec Batch Execution 00010 SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees 00013 SDW Orchestrator Refinement Step & Pre-
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-scm.md] area:scm: Current state scm is the explicit source-control surface: one configured provider drives GitHub or Azure DevOps operations, repository automation runs through GitHub Actions, and imported tracker items close through the delivering pull request. scmProvider in .sdw/config.json selects the active provider ( github or azu
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-scm.md] area:scm: Prefix Feature --- --- 00011 GitHub Actions Integration — CI, Agentic Code Review, and Skills Distribution 00012 SCM Provider Selection — Explicit GitHub/Azure DevOps Routing with Safe Disable 00051 issue linkage: imported SCM issues close automatically when the implementing pull request references the source item id 0
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: Current state sdw-spec owns the specification lifecycle: authoring, validation, registry synchronization, status transitions, import, archival, and drift repair. init bootstraps {specsDir}/index.specs.md ; list shows registered specifications with statuses and validation health; sync reconciles the registry against on-
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: Prefix Feature --- --- 00002 SDW Spec Management Skill 00038 SDW Spec Drift Repair 00077 Bugfix Specification Type and Router Intent Support 00082 sdw-spec: index.specs.md round-trip corrupts rows when a spec title contains a pipe (parse ignores escaped pipes) 00131 sdw-spec import: synthesized acceptance criteria are
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-ship-pr.md] area:sdw-ship-pr: Current state sdw-ship-pr owns the delivery tail: pre-PR verification gates, branch publishing, pull-request creation or reuse, check polling, review-thread convergence, and merge handoff. It runs standalone or as the sdw-run Step 8 delegate, carrying the active run id and specification slug into its gates and evidence
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-ship-pr.md] area:sdw-ship-pr: Prefix Feature --- --- 00024 SDW Ship PR Skill — Standalone Delivery, SCM Submission, and Review Convergence 00050 sdw-ship-pr native pre-PR enforcement: gate shipping on run-state evidence and discovered consumer prepare obligations 00059 SDW Review Thread Fidelity — Full Thread Content in list-threads and the Fixer I
