# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00194-us-315-sdw-run-dag-planner-task-write-s
- **Run ID:** run-1797838920280-00194-us-315-sdw-run-dag-plann
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-21T07:42:09.896Z

## Harness Reload

- **Previous Slug:** 00195-fix-sdw-spec-generator-generated-specs-m
- **Changed Files:**
  - `skills/sdw-spec/references/spec_standard.md`
  - `skills/sdw-spec/scripts/spec_creator.cjs`
  - `skills/sdw-spec/scripts/validate_spec.cjs`
- **At Head:** 23872367dec6c79bed4b565f65ff1ff741257be3

## Decision Gaps & Resolutions

Clean check: all decision dimensions covered. No gaps required resolution.

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 4
- **Gaps Resolved:** 0

## Technical Blueprint

- **Architectural Approach:** Make sdw-run's DAG task write sets cover the files a specification actually requires, and give `task finish` a bounded, recorded way to accept a genuinely needed file that the specification references and the worker declares, while the fence for unrelated files stays hard.
- **Test Plan:** Out-of-set file the specification never names, declared with a reason: rejected by name, `writeSetViolations` recorded, task stays dispatched.
- **Target Files:**
  - `src/coordinator.ts`
  - `src/spec-drafter.ts`
  - `src/worker/agent-runner.ts`
  - `src/db.ts`
  - `src/types.ts`
  - `src/server.ts`
  - `web/app.js`
  - `test/spec-drafts.test.mjs`
  - `skills/sdw-run/scripts/dag_planner.cjs`
  - `skills/sdw-run/scripts/evidence_validator.cjs`
  - `skills/sdw-run/scripts/sdw_run.cjs`
  - `skills/sdw-run/scripts/implementation_runner.cjs`
  - `skills/sdw-run/references/orchestrator_protocol.md`
  - `skills/sdw-run/scripts/spec_grilling.cjs`
  - `tests/sdw_dag_spec_named_target_files.test.cjs`
  - `tests/sdw_dag_target_files.test.cjs`
  - `tests/sdw_dag_ordered_steps.test.cjs`
  - `tests/sdw_00169_task_write_set.test.cjs`
  - `tests/sdw_00169_write_set_coverage.test.cjs`
  - `tests/sdw_run_evidence_schema.test.cjs`
  - `tests/sdw_run_implementation.test.cjs`
  - `skills/sdw-run/templates/evidence-notes.md`
  - `tests/sdw_315_write_set_extension.test.cjs`
  - `src/legacy.js`
  - `skills/sdw-spec/scripts/validate_spec.cjs`

## Refined Spec Snapshot

```markdown
---
id: "315"
slug: 00194-us-315-sdw-run-dag-planner-task-write-s
title: "sdw-run dag_planner: task write-sets omit files the implementation actually needs"
source: github
sourceIssue: 315
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/315
type: feature
status: ready-to-implement
specDate: 2026-12-21
---
# sdw-run dag_planner: task write-sets omit files the implementation actually needs

### Goal

Make sdw-run's DAG task write sets cover the files a specification actually requires, and give `task finish` a bounded, recorded way to accept a genuinely needed file that the specification references and the worker declares, while the fence for unrelated files stays hard.

### Why

During a real run in another repository (orchestrator spec 00009, sdw-run 0.16.4), the DAG planner produced task write sets that excluded files the implementation necessarily modified. The worker changed them anyway, `task finish` rejected the evidence with "modified files outside its task write set", and the only way forward was to trim the evidence by hand. The trimmed changes then fell out of the checkpoint commit, and review saw a task record that no longer matched the tree.

Two separable defects produced that outcome: the planner under-declares targets, and the finish gate has no bounded path for a needed file the specification itself justifies. Making the gate purely advisory would remove the protection 00169 added. Leaving it purely blocking keeps forcing dishonest evidence.

Evidence from the issue:

- Run: `run-1797814409854-00009-ai-assisted-task-authori` (orchestrator repo).
- Task-1 write set: `src/coordinator.ts`, `src/spec-drafter.ts`, `src/worker/agent-runner.ts`; the implementation needed `src/db.ts`, `src/types.ts`, `src/server.ts`.
- Task-2 write set: `PRODUCT.PRD.md`, `README.md`; the implementation needed `src/spec-drafter.ts`, `src/server.ts`, `web/app.js`.
- Task-3 write set: `AGENTS.md`; the implementation needed `src/spec-drafter.ts`, `src/server.ts`, `test/spec-drafts.test.mjs`.
- Impact: evidence submission was blocked until out-of-set files were removed from `filesChanged`; orphaned changes were not captured by checkpoint commits and needed manual commits; review found additional defects that slipped through because the task fencing did not match reality.

### User-visible change

- A specification that names a file in a normative section (an endpoint, a schema field, a test file, or a similar reference) sees that path in the resolved target-file union, so the relevant task write set carries it.
- A worker that changed a specification-referenced file outside its write set can declare it with a non-empty reason. `task finish` records the extension, accepts the evidence, and the checkpoint commit includes the file.
- A file outside the task write set that the specification does not reference in a normative section, or that lacks a declaration with a non-empty reason, is still rejected by name, and the task stays dispatched.
- Exact-file waivers and role segregation behave exactly as today.

### Scope

The change stays inside sdw-run's planning and finish gates: target-file derivation in `skills/sdw-run/scripts/dag_planner.cjs`, write-set classification in `skills/sdw-run/scripts/evidence_validator.cjs`, the finish orchestration and checkpoint record in `skills/sdw-run/scripts/sdw_run.cjs`, the worker evidence schema in `skills/sdw-run/scripts/implementation_runner.cjs`, the protocol text in `skills/sdw-run/references/orchestrator_protocol.md`, and the tests that already cover those surfaces.

### Out of scope

| Feature | Reason |
|---|---|
| Making the write-set check purely advisory | It would drop 00169's hard fence for unrelated files; the extension path is bounded by a specification reference instead |
| Letting a worker widen its own fence without a specification anchor | 00169 keeps waiver authority outside the worker; the specification reference is the anchor |
| Relaxing role segregation so an implementation task may write test files | Test files belong to test-author tasks; routing specification-named test files into the test-author write set serves the issue without weakening the role rule |
| Re-planning or re-dispatching tasks after a worker discovers a missing file | The plan stays fixed; a recorded extension covers the residual miss in the same attempt |
| Rewriting completed runs, old evidence, or old prompts | Legacy records are read as they are |

### Human-owned decisions

- Preferred default: widen derivation first, then add a bounded extension at finish that needs both a specification reference and an explicit declaration with a non-empty reason. This resolves the issue's either/or: the check stays blocking for unrelated files, and the advisory alternative is rejected.
- Rejected alternatives: planner-only derivation (a residual miss still forces evidence trimming); a pure advisory check (00169 protection is lost); unbounded worker declaration or waiver (the worker widens its own fence).
- Extension field: preferred default is a new `writeSetDeclarations` evidence field rather than overloading `exactFileWaivers`, because an exact-file waiver means "unchanged" while this declares "changed". The maintainer may prefer reusing the existing field.
- Specification-referenced set: preferred default is the same normative scan used for planning, so a path quoted only in historical evidence or an illustrative fence does not authorize an extension. The maintainer may widen finish to any mention in the specification.
- Test-file handling: preferred default keeps role segregation and routes specification-named test files to test-author tasks. Relaxing it needs a separate decision.
- The status stays `draft` until the maintainer confirms these defaults.

## Implementation Plan

### Prior Work Sweep

- Prior specifications read: 00069 (`.sdw/specs/00069-dag-planning-must-not-invent-target-files.md`, real-file target resolution), 00169 (`.sdw/specs/00169-us-254-fix-sdw-run-dag-task-fences-can.md`, write fence, Exact-files coverage, `validateWriteSet`), 00186 (`.sdw/specs/00186-us-293-fix-sdw-run-turbo-target-file-re.md`, turbo declared-target resolution), and 00189 (`.sdw/specs/00189-us-300-fix-sdw-run-task-prompt-evidence.md`, worker evidence schema completeness).
- Code read: `skills/sdw-run/scripts/dag_planner.cjs` (`extractSpecNamedTargetFiles` scans only acceptance-criterion text today, `isProhibitedByClause`, `extractExactFiles`, `resolveDeclaredTargetFiles`, `generateDagPlan` partitioning `prodTargetFiles` across units); `skills/sdw-run/scripts/spec_grilling.cjs` (`extractTargetFiles`, `looksLikeProjectPath`, `isCommandLikeSpan`, `isSpecFilePath`); `skills/sdw-run/scripts/evidence_validator.cjs` (`validateWriteSet` line 61, `normalizeWriteSetPath`, `isTestFile`, role segregation in `validateEvidence` lines 277-282); `skills/sdw-run/scripts/sdw_run.cjs` (`cmdTaskFinish` write-set block lines 5552-5577, exact-file block lines 5578-5632, `checkpointTask` lines 661-678, checkpoint call lines 5769-5791, completed record lines 5799-5824); `skills/sdw-run/scripts/implementation_runner.cjs` (`evidenceExample` around line 340); `skills/sdw-run/references/orchestrator_protocol.md` lines 184-192.
- Tests read: `tests/sdw_dag_spec_named_target_files.test.cjs` (the PR150 thread A regression pins that paths outside acceptance criteria do not seed the union), `tests/sdw_dag_target_files.test.cjs`, `tests/sdw_dag_ordered_steps.test.cjs`, `tests/sdw_00169_task_write_set.test.cjs` (write-set rejection, Exact-file waiver, stale-marker clearing), `tests/sdw_00169_write_set_coverage.test.cjs`, `tests/sdw_run_evidence_schema.test.cjs` (its inventory greps `evidenceData.<field>` from source), and `tests/sdw_run_implementation.test.cjs`.
- Tracker check on 2026-12-21: index rows for 00069, 00169, 00186, and 00189 reviewed; no open duplicate covers this write-set omission.

### Steps

1. **Widen specification-referenced derivation.** In `dag_planner.cjs`, add `extractSpecReferencedTargetFiles(specContent, targetRoot)`. It keeps the existing acceptance-criterion scan and `isProhibitedByClause` handling, then adds backticked project paths from other normative sections (prose and tables that name endpoints, schema fields, test files, and similar references), reusing `specGrilling.extractTargetFiles` per section. Exclude command-like spans, the specification's own path, `.sdw/state` paths, and non-normative sections (`Evidence`, `Why`, `Description`, `Out of scope`, `Negative scenarios`, `Memory Reconciliation`, `Validation commands`) plus their fenced examples. Use the widened set only for the `defaultTargetFiles` fence union and in `resolveDeclaredTargetFiles`; keep the acceptance-criterion-only set for `acDerivedTargetFiles` so ordered-step coverage (00176) is unchanged. `extractExactFiles` coverage refusal stays.
   Done when: new planner tests show an endpoint, a schema field, and a test file named in normative prose enter the write set (the test file in the test-author write set under `segregateTests: true`), while a path named only in `## Evidence` or a fenced example does not, and `node --test tests/sdw_dag_spec_named_target_files.test.cjs tests/sdw_dag_target_files.test.cjs tests/sdw_dag_ordered_steps.test.cjs` passes.

2. **Classify bounded extensions at finish.** In `evidence_validator.cjs`, extend `validateWriteSet(filesChanged, writeSet, options)` with `options.specReferencedFiles` and `options.writeSetDeclarations`, returning `{ allowed, violations, extensions }`. A file outside the write set is an extension only when its normalized path is in `specReferencedFiles` and a declaration for it carries a non-empty reason; every other out-of-set file stays a violation. Keep the implementation-task test-file violation and the test-author allowance unchanged. In `sdw_run.cjs` `cmdTaskFinish`, read `evidenceData.writeSetDeclarations`, compute the referenced set through the shared `dagPlanner` helper when `specContent` is available, and pass both into the validator.
   Done when: unit tests cover an accepted extension, an unrelated file, a missing declaration, and an empty reason; only the unrelated, undeclared, and empty-reason cases populate `writeSetViolations`, and a missing `specContent` accepts no extension.

3. **Record and checkpoint the extension.** In `cmdTaskFinish`, on acceptance record `writeSetExtensions: [{ path, reason }]` on the completed task record and keep the existing stale-marker clearing (`delete previousTaskRecord.writeSetViolations` and `delete previousTaskRecord.exactFileFlags`). `checkpointTask` already stages `evidenceData.filesChanged`, so the declared file enters the checkpoint commit; pin that with a temp-git test rather than changing staging.
   Done when: a task finish in a temp git repository creates a checkpoint commit whose file list contains the declared extension, the completed task record carries the extension, and a rejected attempt records none.

4. **Document the worker field.** Add `writeSetDeclarations: [{ path, reason }]` to `evidenceExample` in `implementation_runner.cjs` and to `skills/sdw-run/templates/evidence-notes.md`, with when-to-use guidance: only a specification-referenced file, always a non-empty truthful reason, never a fence widening for an unrelated file. Update `orchestrator_protocol.md` lines 184-185 and the checkpoint sentence at line 192. The inventory guard in `tests/sdw_run_evidence_schema.test.cjs` greps `evidenceData.<field>` from source, so it starts requiring the field once step 2 lands.
   Done when: `node --test tests/sdw_run_evidence_schema.test.cjs tests/sdw_run_implementation.test.cjs` passes with the field documented in both test-author and implementation prompts.

5. **Regression sweep.** Keep the 00169 fence tests green: unrelated out-of-set files rejected, Exact-file waivers unchanged, role segregation unchanged, stale markers cleared after a waived retry. Run the full suite.
   Done when: `npm test` passes on Node 22.

Exact files and symbols:

- `skills/sdw-run/scripts/dag_planner.cjs` (`extractSpecNamedTargetFiles`, `isProhibitedByClause`, `extractExactFiles`, `resolveDeclaredTargetFiles`, `generateDagPlan`; new `extractSpecReferencedTargetFiles`)
- `skills/sdw-run/scripts/spec_grilling.cjs` (`extractTargetFiles`, `looksLikeProjectPath`, `isCommandLikeSpan`, `isSpecFilePath`; read-only unless a helper moves)
- `skills/sdw-run/scripts/evidence_validator.cjs` (`validateWriteSet`, `normalizeWriteSetPath`, `isTestFile`, `validateEvidence` role checks)
- `skills/sdw-run/scripts/sdw_run.cjs` (`cmdTaskFinish` write-set block lines 5552-5577 and exact-file block lines 5578-5632, `checkpointTask` lines 661-678, checkpoint call lines 5769-5791, completed record lines 5799-5824)
- `skills/sdw-run/scripts/implementation_runner.cjs` (`evidenceExample`, around line 340)
- `skills/sdw-run/templates/evidence-notes.md`
- `skills/sdw-run/references/orchestrator_protocol.md` (evidence contract lines 184-185, checkpoint sentence line 192)
- `tests/sdw_dag_spec_named_target_files.test.cjs`
- `tests/sdw_dag_target_files.test.cjs`
- `tests/sdw_dag_ordered_steps.test.cjs`
- `tests/sdw_00169_task_write_set.test.cjs`
- `tests/sdw_00169_write_set_coverage.test.cjs`
- `tests/sdw_run_evidence_schema.test.cjs`
- `tests/sdw_run_implementation.test.cjs`
- `tests/sdw_315_write_set_extension.test.cjs` (new)

### Acceptance Criteria

- AC1: When the DAG planner derives target files for a specification, the system shall include each project-relative path the specification names in a normative section, including endpoint, schema, and test-file references, in the resolved target-file union.
- AC2: The system shall not add a path to the target-file union only because it appears in historical evidence, an illustrative fenced example, or a non-goal section.
- AC3: When a task's evidence declares an out-of-set changed file with a non-empty reason and the specification references that path, the system shall accept the file as a write-set extension and record the path and reason on the completed task.
- AC4: If a changed file outside the task write set is not referenced by the specification, then the system shall reject the evidence naming the path and leave the task dispatched.
- AC5: If a declared extension carries a missing or empty reason, then the system shall reject the evidence naming the path and leave the task dispatched.
- AC6: When task finish accepts a declared extension and task checkpoints are enabled, the system shall include the declared file in the checkpoint commit.
- AC7: The system shall keep the 00169 write-set rejection and Exact-file waiver behavior unchanged for unrelated files, including rejecting test-pattern files from an implementation task.
- AC8: The system shall pass the full `npm test` suite on Node 22.

## Invariants & Edge Cases

- Producers: `dagPlanner.extractSpecReferencedTargetFiles` produces the specification-referenced set; `dagPlanner.generateDagPlan` produces each task's `targetFiles` write set; the worker produces `filesChanged` and `writeSetDeclarations`; `cmdTaskFinish` produces `writeSetExtensions` or `writeSetViolations` on the task record and the checkpoint commit through `checkpointTask`.
- Consumers: `implementation_runner.renderTaskPrompt` consumes `targetFiles` for the Target Files and Scope Fence sections and renders the evidence schema; `evidenceValidator.validateWriteSet` consumes the write set, the specification-referenced set, and the declarations; `checkpointTask` consumes `evidenceData.filesChanged`; the Step 5 judge, Step 7 review, and Step 6 delivery consume the completed task record and its checkpoint.
- Ordering keys: paths are normalized project-relative (forward slashes, no leading `./`, case-sensitive) and deduplicated in first-seen specification order; declarations are evaluated in evidence array order; tasks order by `level` then id; the completed record preserves declaration order.
- Legacy data: task records written before this change have no `writeSetExtensions` and read as empty; evidence without `writeSetDeclarations` behaves exactly as today (hard rejection on an out-of-set file); completed runs and previously generated prompt files are never migrated or rewritten.
- Multi-attempt and failure-after-success: a rejection leaves the task dispatched, and each attempt is evaluated against the unchanged write set plus only that attempt's declarations, so a rejected attempt never widens the fence for a later one; a successful retry clears stale `writeSetViolations` and `exactFileFlags` (existing lines 5799-5802) and records the extensions; after completion the task accepts no further finish.
- Empty write set: when the dispatched task's `targetFiles` is empty the existing gate is skipped, and this change adds no enforcement there.
- Role segregation: a test-pattern file stays a violation for an implementation task even when declared and specification-referenced; test files belong to test-author tasks, whose existing allowance for test-pattern files is unchanged.
- noChange and refine modes: `noChange: true` with its required reason and passing test, and refine-mode empty `filesChanged`, skip the write-set gate exactly as today.
- Prohibited clauses: a path named in a prohibiting clause ("shall not modify `src/legacy.js`") is not specification-referenced; the existing `isProhibitedByClause` logic applies to acceptance criteria and to scanned prose clauses.
- Sandbox and worktrees: paths stay project-relative to the target root; the clone-root fence in `sandboxFenceOptionsFor` is checked before the write-set gate and is unchanged; parallel wave disjointness is computed at planning time and is unaffected by per-attempt extensions.

### Negative Scenarios

- Out-of-set file the specification never names, declared with a reason: rejected by name, `writeSetViolations` recorded, task stays dispatched.
- Specification-referenced out-of-set file with no declaration: rejected by name, task stays dispatched.
- Declaration with an empty or whitespace-only reason: treated as no declaration, rejected by name.
- Declaration for a path that is inside the write set: accepted normally with no extension record.
- Declaration for a path that did not change: no extension is recorded and evidence validation is unaffected.
- Implementation task declares a test file: still rejected by role segregation even when the specification names it.
- Specification names a path only in `## Evidence` or a fenced example: not specification-referenced, so a changed file there is rejected (existing PR150 posture preserved).
- Exact file inside the write set neither changed nor waived: `exactFileFlags` rejection unchanged.
- Legacy evidence with no declarations: rejected exactly as today.

### Validation commands

```bash
node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00194-us-315-sdw-run-dag-planner-task-write-s.md
node --test tests/sdw_dag_spec_named_target_files.test.cjs tests/sdw_dag_target_files.test.cjs tests/sdw_dag_ordered_steps.test.cjs tests/sdw_00169_task_write_set.test.cjs tests/sdw_00169_write_set_coverage.test.cjs tests/sdw_run_evidence_schema.test.cjs tests/sdw_run_implementation.test.cjs tests/sdw_315_write_set_extension.test.cjs
npm test
```

## Memory Reconciliation

- Consulted: `sdw-memory` query on 2026-12-21 for "sdw-run dag_planner task write-set filesChanged outside task write set" returned constitution/history hints and the trap `surgical-diff-hygiene`; prior specifications 00069, 00169, 00186, and 00189 plus the code and tests named in the Prior Work Sweep were read.
- Fixed by this spec: n/a because no consulted trap describes the write-set omission defect; the constitution and history hints are applied through the derivation and bounded-extension design.
- Not fixed: the consulted trap `surgical-diff-hygiene` stays a general authoring discipline. This specification honors it by keeping the fence hard for unrelated files and adding no drive-by change.
```

## Already-Satisfied Advisory

Non-blocking signals that this pending specification may already be satisfied by earlier work:

- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Current state sdw-run executes exactly one specification through an eight-step, state-backed pipeline, from ingestion and refinement through implementation, scoring, delivery, review, and pull-request shipping. Step 1 resolves the project root, creates isolated run state under .sdw/state/{runId}.state.json , activates
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Prefix Feature --- --- 00001 SDW Implement Orchestrator Skill 00004 Rename sdw-implement to sdw-orch (sdw-orchestrator) 00005 SDW Orchestrator Multi-Spec Batch Execution 00010 SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees 00013 SDW Orchestrator Refinement Step & Pre-
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-general.md] area:general: Current state general collects cross-cutting execution controls that no single sdw- skill token owns: branching, specification metadata, test discipline, quality evaluation, harness dispatch, and model configuration. Branching is configuration-driven: presets and lanes model trunk-based, Git Flow, and environment-lane
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-general.md] area:general: Prefix Feature --- --- 00027 LLM-Judge Conformance Scoring 00040 SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync 00041 Versioned spec files for creation, editing, and drift repair 00042 Reduce repeated full test suite runs during task implementation 00063 Orchestrator checkpoint commits
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: Current state sdw-spec owns the specification lifecycle: authoring, validation, registry synchronization, status transitions, import, archival, and drift repair. init bootstraps {specsDir}/index.specs.md ; list shows registered specifications with statuses and validation health; sync reconciles the registry against on-
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: Prefix Feature --- --- 00002 SDW Spec Management Skill 00038 SDW Spec Drift Repair 00077 Bugfix Specification Type and Router Intent Support 00082 sdw-spec: index.specs.md round-trip corrupts rows when a spec title contains a pipe (parse ignores escaped pipes) 00131 sdw-spec import: synthesized acceptance criteria are
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-ship-pr.md] area:sdw-ship-pr: Current state sdw-ship-pr owns the delivery tail: pre-PR verification gates, branch publishing, pull-request creation or reuse, check polling, review-thread convergence, and merge handoff. It runs standalone or as the sdw-run Step 8 delegate, carrying the active run id and specification slug into its gates and evidence
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-ship-pr.md] area:sdw-ship-pr: Prefix Feature --- --- 00024 SDW Ship PR Skill — Standalone Delivery, SCM Submission, and Review Convergence 00050 sdw-ship-pr native pre-PR enforcement: gate shipping on run-state evidence and discovered consumer prepare obligations 00059 SDW Review Thread Fidelity — Full Thread Content in list-threads and the Fixer I
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-scm.md] area:scm: Current state scm is the explicit source-control surface: one configured provider drives GitHub or Azure DevOps operations, repository automation runs through GitHub Actions, and imported tracker items close through the delivering pull request. scmProvider in .sdw/config.json selects the active provider ( github or azu
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-scm.md] area:scm: Prefix Feature --- --- 00011 GitHub Actions Integration — CI, Agentic Code Review, and Skills Distribution 00012 SCM Provider Selection — Explicit GitHub/Azure DevOps Routing with Safe Disable 00051 issue linkage: imported SCM issues close automatically when the implementing pull request references the source item id 0
