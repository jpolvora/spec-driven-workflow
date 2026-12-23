# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00214-sdw-run-review-fix-dirty-baseline
- **Run ID:** run-1798033331456-00214-sdw-run-review-fix-dirty
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-23T13:42:27.679Z

## Harness Reload

- **Previous Slug:** 00211-sdw-spec-import-dedupe-prefix-race
- **Changed Files:**
  - `skills/sdw-spec/SKILL.md`
  - `skills/sdw-spec/scripts/spec_creator.cjs`
- **At Head:** f4efa24be9de479129a3a8a90f4d28ca8be70844

## Decision Gaps & Resolutions

| Dimension | Question | Resolution | Source |
|---|---|---|---|
| state_persistence | Where should session state be persisted across runs? | (Recommended) Persist to .sdw/state/{runId}.state.json | Recommended default |

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 3
- **Gaps Resolved:** 1

## Technical Blueprint

- **Architectural Approach:** `sdw-run review fix-finish` validates `evidence.modifiedFiles` (or all git-status files when that list is absent) against the fixer target fence, so unrelated dirty files that existed before the fixer ran, such as an operator-owned `.sdw/config.json` or a pending specification edit, are rejected as out-of-scope fixer edits. The gate cannot distinguish pre-existing unowned dirt from files the fixer actually changed, forcing operators to stash unrelated work before every fix-finish.
- **Test Plan:** If an unchanged pre-existing dirty file is still rejected or staged/committed, then AC2/AC5 verification fails.
- **Target Files:**
  - `.sdw/config.json`
  - `skills/sdw-run/scripts/sdw_run.cjs`
  - `skills/sdw-run/references/orchestrator_protocol.md`
  - `skills/sdw-run/scripts/implementation_runner.cjs`
  - `tests/sdw_run_review_fix_dirty_baseline.test.cjs`
  - `tests/sdw_review_fix_fence_regression_tests.test.cjs`
  - `tests/sdw_fresh_context_code_review.test.cjs`
  - `skills/sdw-spec/scripts/validate_spec.cjs`

## Refined Spec Snapshot

```markdown
---
id: null
slug: 00214-sdw-run-review-fix-dirty-baseline
title: "fix(sdw-run): ignore pre-existing unowned dirt in review fix-finish fence"
source: local
type: bugfix
status: draft
specDate: 2026-12-23
---

# fix(sdw-run): ignore pre-existing unowned dirt in review fix-finish fence

## Description

`sdw-run review fix-finish` validates `evidence.modifiedFiles` (or all git-status files when that list is absent) against the fixer target fence, so unrelated dirty files that existed before the fixer ran, such as an operator-owned `.sdw/config.json` or a pending specification edit, are rejected as out-of-scope fixer edits. The gate cannot distinguish pre-existing unowned dirt from files the fixer actually changed, forcing operators to stash unrelated work before every fix-finish.

## Goal

Record the dirty-tree baseline when the fixer is dispatched and use it at `review fix-finish` to exclude unchanged pre-existing dirty files from scope validation and staging, while still rejecting any file the fixer changed outside the target fence.

## Why

Unrelated working-tree changes are explicitly tolerated by `sdw-run` elsewhere (dispatch baselines preserve inherited dirt). Rejecting them at fix-finish, or worse staging them if they fall inside a target list, violates zero-work-loss and makes review remediation fragile. The two-run incident in the trap record showed two permanently stuck rounds caused solely by pre-existing operator dirt.

## User-visible change

`review fix-finish` succeeds when unrelated files were already dirty before the fixer was dispatched and the fixer did not change them. Those files remain untouched in the working tree and are never staged or committed. If the fixer actually edits a file outside the target fence, the gate still rejects it.

## Scope

`skills/sdw-run/scripts/sdw_run.cjs` (`cmdReviewSubmit` baseline capture, `cmdReviewFixFinish` filtering of scope validation and commit file list), a protocol note in `skills/sdw-run/references/orchestrator_protocol.md`, and focused regression tests.

## Out of scope

Ignoring files the fixer actually modified, changing `validateFixScope()` semantics, changing task-finish dispatch baselines, auto-stashing or cleaning dirty files, or altering security scanning behavior.

## Human-owned decisions

- Pre-existing dirt stays untouched in the working tree; it is never stashed, deleted, staged, or committed by this path.
- The baseline uses the same content-hash approach as task dispatch baselines (`captureDispatchBaseline`/`hashFile`) so stat noise cannot masquerade as an edit.

## Implementation Plan

### Design Intent

Capture `captureDispatchBaseline(targetRoot)` at `cmdReviewSubmit()` when the fixer envelope is created and persist it in Step 7 output (for example `fixerBaseline` beside `fixerEnvelope`). At `cmdReviewFixFinish()`, derive candidate fixer files from evidence/status and subtract files that still match the baseline dirty set (unchanged inherited dirt) before `validateFixScope()` and before `stageAndCommitOnly()`. If a baseline-dirty file changed hash since capture, it remains a fixer candidate and is scope-checked normally. States without a baseline keep today's behavior.

### Prior Work Sweep

- `cmdReviewSubmit()` in `skills/sdw-run/scripts/sdw_run.cjs` builds the fixer envelope and stores `step7.output = { ...validation.data, codeReview: codeReviewState, fixerEnvelope }`; it does not record the working-tree dirty state.
- `cmdReviewFixFinish()` computes `let modifiedFiles = Array.isArray(evidence.modifiedFiles) && evidence.modifiedFiles.length > 0 ? evidence.modifiedFiles : getStatusFiles(targetRoot);` then calls `reviewEvaluator.validateFixScope(modifiedFiles, targetFiles, ...)` and `stageAndCommitOnly(targetRoot, modifiedFiles, commitMsg)`. Any pre-existing dirty file outside the fence rejects the round; a pre-existing dirty file inside a target list would be staged.
- `skills/sdw-run/scripts/implementation_runner.cjs` already exports `captureDispatchBaseline(root)` (dirty paths plus SHA-256 hashes and HEAD), `hashFile(root, rel)`, and `hasNewTrackedChanges`; the same baseline shape can be stored in Step 7 output.
- `reviewEvaluator.validateFixScope()` is intentionally policy-only over a supplied file list; its semantics stay unchanged.
- Vault trap `sdw-run-review-fix-finish-blocks-on-unowned-dirty-files` documents the `.sdw/config.json` + spec-amendment incident.

### Ordered Steps

1. **Capture the fixer dirty baseline at review submit.** In `cmdReviewSubmit()` before saving the awaiting-fix state, compute `implementationRunner.captureDispatchBaseline(targetRoot)` and store its `dirty` list and `hashes` map as `fixerBaseline` in `state.steps[7].output` (always writable JSON; do not store functions). Keep the existing fixer envelope and console output unchanged except for any additive field the implementation chooses to expose.
   Done when: after `review submit` with a dirty working tree, the saved run state contains a `fixerBaseline` capturing every pre-existing dirty non-scoped file and its hash.

2. **Filter inherited dirt in `cmdReviewFixFinish`.** Before scope validation, remove from `modifiedFiles` every path that appears in `fixerBaseline.dirty` with a hash that still equals the current `hashFile(targetRoot, path)` (including unchanged deleted entries represented by null). Do not remove a path whose hash changed or that is absent from the baseline. Use the filtered list for `validateFixScope()` and later for `stageAndCommitOnly()` so pre-existing dirt is neither rejected nor committed; do not stage or commit a pre-existing dirty path. When `fixerBaseline` is absent (legacy states), keep the current list behavior.
   Done when: a pre-existing dirty `.sdw/config.json` listed in evidence or returned by git status no longer causes a scope violation and is not present in the recorded fix commit; a file edited by the fixer outside the fence still fails scope validation; a baseline-dirty file changed by the fixer inside the fence is committed normally.

3. **Document the gate and add regression tests.** Update `skills/sdw-run/references/orchestrator_protocol.md` fix-finish gate bullet to state that pre-existing unchanged dirty files are excluded from the fence and staging while actual out-of-fence edits are rejected. Add `tests/sdw_run_review_fix_dirty_baseline.test.cjs` using a temp git repo and run state covering: unchanged pre-existing dirt ignored; fixed target committed; changed out-of-fence dirt rejected; legacy state without baseline preserves prior rejection; working-tree dirty file remains after finish. Do not alter validateFixScope semantics or gate outcomes beyond this exclusion.
   Done when: the new tests fail on pre-change code for the ignored-dirt case and pass after; existing review-fix/fence suites stay green.

### Exact files and symbols

`skills/sdw-run/scripts/sdw_run.cjs` (`cmdReviewSubmit`, `cmdReviewFixFinish`, `getStatusFiles`/`hashFile` usage), `skills/sdw-run/scripts/implementation_runner.cjs` (`captureDispatchBaseline`, `hashFile` reused), `skills/sdw-run/references/orchestrator_protocol.md` (fix-finish gate note), `tests/sdw_run_review_fix_dirty_baseline.test.cjs` (new), alongside existing `tests/sdw_review_fix_fence_regression_tests.test.cjs`.

### Acceptance Criteria

- AC1: When `review submit` dispatches a fixer while the working tree has pre-existing dirty files, the system shall record each dirty file's path and content hash in the run state as the fixer baseline.
- AC2: When `review fix-finish` evaluates a file that is in the fixer baseline with an unchanged hash, the system shall exclude it from scope validation and from the fix commit while leaving it dirty in the working tree.
- AC3: When the fixer modifies a baseline-dirty file outside the target fence or adds any new out-of-fence file, the system shall reject the evidence with the existing scope-fence error.
- AC4: When the run state has no fixer baseline (legacy state), the system shall preserve the existing `modifiedFiles` scope-validation behavior.
- AC5: When `review fix-finish` succeeds, the recorded fix commit shall contain only in-scope changed files and shall not stage pre-existing unchanged dirt.

### Invariants & Edge Cases

- Producers: `captureDispatchBaseline(root)` produces `{ dirty, hashes, head }` at review submit; `hashFile(root, rel)` produces current content hashes; `cmdReviewFixFinish()` consumes both.
- Consumers: the fixer subagent evidence, `reviewEvaluator.validateFixScope()`, `stageAndCommitOnly()`, and the recorded fix commit; operators relying on zero-work-loss for unowned changes.
- Ordering keys: baseline capture runs before the fixer subagent is spawned; filtering runs before scope validation and before staging; staging runs before commit and includes only remaining candidates.
- Legacy data: states created before this change have no `fixerBaseline` and must follow the prior path; baseline entries with null hashes represent deleted files and match only when still absent; untracked new files created by the fixer are not in the baseline and remain scope-checked.
- Multi-attempt and failure-after-success sequences: after a refused fix-finish the fixer baseline stays the original dispatch baseline while the working tree keeps dirt; a retry with in-scope edits uses the same baseline; an unowned file edited between attempts changes hash and is then treated as fixer-modified; a successful finish leaves pre-existing dirty files intact.

### Negative scenarios

- If an unchanged pre-existing dirty file is still rejected or staged/committed, then AC2/AC5 verification fails.
- If a fixer's out-of-fence edit is ignored because the path was dirty at dispatch, then AC3 verification fails.
- If a legacy run state without baseline starts accepting out-of-fence dirt or rejecting previous fixtures differently, then AC4 verification fails.
- If the fix commit includes an unchanged operator-owned `.sdw/config.json`, then AC5 fails.
- If the baseline is stored as a non-JSON structure or recomputed at fix-finish instead of dispatch, then inherited dirt detection is unreliable and AC1 fails.

### Validation commands

- `node --test tests/sdw_run_review_fix_dirty_baseline.test.cjs tests/sdw_review_fix_fence_regression_tests.test.cjs`
- `node --test tests/sdw_fresh_context_code_review.test.cjs`
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00214-sdw-run-review-fix-dirty-baseline.md`
- `npm test`

## Memory Reconciliation

- Consulted: `sdw-memory query "review fix-finish unowned dirty files fence baseline"` returned the `sdw-run` constitution area, the `ship-pr-needs-gh-json-checks` trap (not relevant), and related history hints; `memo get --id sdw-run-review-fix-finish-blocks-on-unowned-dirty-files` supplied the two-run `.sdw/config.json` and spec-amendment incident. Code inspection confirmed `cmdReviewFixFinish` uses evidence/status files without a dispatch-time dirty baseline while `implementation_runner.captureDispatchBaseline` already exists.
- Fixed by this spec: trap `sdw-run-review-fix-finish-blocks-on-unowned-dirty-files` (issue #340 trap 19).
- Not fixed: no other consulted trap is changed; task dispatch baseline semantics remain untouched.

<!-- Decision Gate: [state_persistence] -> (Recommended) Persist to .sdw/state/{runId}.state.json -->
```

## Already-Satisfied Advisory

Non-blocking signals that this pending specification may already be satisfied by earlier work:

- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Current state sdw-run executes exactly one specification through an eight-step, state-backed pipeline, from ingestion and refinement through implementation, scoring, delivery, review, and pull-request shipping. Step 1 resolves the project root, creates isolated run state under .sdw/state/{runId}.state.json , activates
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Prefix Feature --- --- 00001 SDW Implement Orchestrator Skill 00004 Rename sdw-implement to sdw-orch (sdw-orchestrator) 00005 SDW Orchestrator Multi-Spec Batch Execution 00010 SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees 00013 SDW Orchestrator Refinement Step & Pre-
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-general.md] area:general: Current state general collects cross-cutting execution controls that no single sdw- skill token owns: branching, specification metadata, test discipline, quality evaluation, harness dispatch, and model configuration. Branching is configuration-driven: presets and lanes model trunk-based, Git Flow, and environment-lane
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-general.md] area:general: Prefix Feature --- --- 00027 LLM-Judge Conformance Scoring 00040 SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync 00041 Versioned spec files for creation, editing, and drift repair 00042 Reduce repeated full test suite runs during task implementation 00063 Orchestrator checkpoint commits
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: Current state sdw-spec owns the specification lifecycle: authoring, validation, registry synchronization, status transitions, import, archival, and drift repair. init bootstraps {specsDir}/index.specs.md ; list shows registered specifications with statuses and validation health; sync reconciles the registry against on-
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: Prefix Feature --- --- 00002 SDW Spec Management Skill 00038 SDW Spec Drift Repair 00077 Bugfix Specification Type and Router Intent Support 00082 sdw-spec: index.specs.md round-trip corrupts rows when a spec title contains a pipe (parse ignores escaped pipes) 00131 sdw-spec import: synthesized acceptance criteria are
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-scm.md] area:scm: Current state scm is the explicit source-control surface: one configured provider drives GitHub or Azure DevOps operations, repository automation runs through GitHub Actions, and imported tracker items close through the delivering pull request. scmProvider in .sdw/config.json selects the active provider ( github or azu
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-scm.md] area:scm: Prefix Feature --- --- 00011 GitHub Actions Integration — CI, Agentic Code Review, and Skills Distribution 00012 SCM Provider Selection — Explicit GitHub/Azure DevOps Routing with Safe Disable 00051 issue linkage: imported SCM issues close automatically when the implementing pull request references the source item id 0
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-retro.md] area:sdw-retro: Current state sdw-retro reviews one completed sdw-run run after delivery, reporting deterministic friction signals and evidence-bound improvement candidates from run state, step artifacts, and named transcripts. When retro.enabled is true , sdw-run runs the retrospective automatically and records the outcome in state.r
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-retro.md] area:sdw-retro: Prefix Feature --- --- 00045 Automatic Retrospective After Delivery and Operational-Slip Detection 00047 Host-Aware Session Transcript Discovery and Context Fallback for Retrospectives 00048 Transcript Signal Precision — Command Shape and Repeated Invocation Matching 00049 Agent-Agnostic Transcript Discovery — Environm
