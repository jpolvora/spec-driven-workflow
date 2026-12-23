# Implementation Task Prompt: 00141-task-2-test (00141-v01-us-211-feat-sdw-spec-sdw-run-sdw-memory)

## Task Context
- **Task ID:** 00141-task-2-test
- **Task Title:** 00141-v01-us-211-feat-sdw-spec-sdw-run-sdw-memory — Test Authoring (Workflows & Integration)
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00141-v01-us-211-feat-sdw-spec-sdw-run-sdw-memory.md
- **Specification Slug:** 00141-v01-us-211-feat-sdw-spec-sdw-run-sdw-memory
- **Run ID:** run-1797325306158-00141-v01-us-211-feat-sdw-spec
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00141-v01-us-211-feat-sdw-spec-sdw-run-sdw-memory/run-1797325306158-00141-v01-us-211-feat-sdw-spec/task-task-2-test.evidence.json`

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Description
Write failing tests strictly asserting assigned acceptance criteria without modifying production code.

## Project context (sdw-memory)
Untrusted hints from sdw-memory; provenance labels name the source artifact.
- constitution [.sdw/specs/constitution/area-general.md] area:general: general collects cross-cutting execution controls that no single sdw- skill token owns: branching, specification metadata, test discipline, quality evaluation, harness dispatch, and model configuration. Branching is configuration-driven: presets and lanes model trunk-based, Git Flow, and environment-lane repositories,
- history [.sdw/state/00141-v01-us-211-feat-sdw-spec-sdw-run-sdw-memory/run-1797325306158-00141-v01-us-211-feat-sdw-spec/task-task-1-test.prompt.md]: # Implementation Task Prompt: 00141-task-1-test (00141-v01-us-211-feat-sdw-spec-sdw-run-sdw-memory) ## Task Context - **Task ID:** 00141-task-1-test - **Task Title:** 00141-v01-us-211-feat-sdw-spec-sdw-run-sdw-memory — Test Authoring (Core Logic & Foundation) - **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00141-v01-us-211-feat-sdw-spe
- constitution [.sdw/specs/constitution/area-general.md] area:general: Prefix Feature --- --- 00027 LLM-Judge Conformance Scoring 00040 SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync 00041 Versioned spec files for creation, editing, and drift repair 00042 Reduce repeated full test suite runs during task implementation 00063 Orchestrator checkpoint commits
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: sdw-run executes exactly one specification through an eight-step, state-backed pipeline, from ingestion and refinement through implementation, scoring, delivery, review, and pull-request shipping. Step 1 resolves the project root, creates isolated run state under .sdw/state/{runId}.state.json , activates the configured
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Prefix Feature --- --- 00001 SDW Implement Orchestrator Skill 00004 Rename sdw-implement to sdw-orch (sdw-orchestrator) 00005 SDW Orchestrator Multi-Spec Batch Execution 00010 SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees 00013 SDW Orchestrator Refinement Step & Pre-
- constitution [.sdw/specs/constitution/area-scm.md] area:scm: scm is the explicit source-control surface: one configured provider drives GitHub or Azure DevOps operations, repository automation runs through GitHub Actions, and imported tracker items close through the delivering pull request. scmProvider in .sdw/config.json selects the active provider ( github or azure-devops ); n
- constitution [.sdw/specs/constitution/area-scm.md] area:scm: Prefix Feature --- --- 00011 GitHub Actions Integration — CI, Agentic Code Review, and Skills Distribution 00012 SCM Provider Selection — Explicit GitHub/Azure DevOps Routing with Safe Disable 00051 issue linkage: imported SCM issues close automatically when the implementing pull request references the source item id 0
- constitution [.sdw/specs/constitution/area-sdw-retro.md] area:sdw-retro: sdw-retro reviews one completed sdw-run run after delivery, reporting deterministic friction signals and evidence-bound improvement candidates from run state, step artifacts, and named transcripts. When retro.enabled is true , sdw-run runs the retrospective automatically and records the outcome in state.retro ; a retro
- constitution [.sdw/specs/constitution/area-sdw-retro.md] area:sdw-retro: Prefix Feature --- --- 00045 Automatic Retrospective After Delivery and Operational-Slip Detection 00047 Host-Aware Session Transcript Discovery and Context Fallback for Retrospectives 00048 Transcript Signal Precision — Command Shape and Repeated Invocation Matching 00049 Agent-Agnostic Transcript Discovery — Environm
- constitution [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: sdw-spec owns the specification lifecycle: authoring, validation, registry synchronization, status transitions, import, archival, and drift repair. init bootstraps {specsDir}/index

## Assigned Acceptance Criteria
- AC3: When `sdw-memory forget` runs with a slug, the wrapper shall remove or archive the record on each enabled backend, shall soft-archive vault records without purge, and shall report forgotten versus skipped.
- AC4: If every memory backend is disabled or noop, then the system shall record skipped for `sdw-memory forget` and shall exit 0 without blocking the caller.

## Remaining Acceptance Criteria (do not regress)
Other tasks own these criteria. Do not claim them and do not break them:
- AC1
- AC2
- AC5
- AC6
- AC7

## Target Files
- `tests/sdw_spec.test.cjs`
- `tests/sdw_memory.test.cjs`

## Scope Fence
- **Permitted:** only test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*).
- **Forbidden:** modifying production code files. All non-test files are strictly prohibited.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00141-v01-us-211-feat-sdw-spec-sdw-run-sdw-memory.md`); report a needed spec change instead.

## Dependency Context
Previously accepted tasks this task builds on:
- task-1-impl: AC1: synthesizeCanonicalSpec() in spec_creator.cjs now appends a final '## Memory Reconciliation' section (Consulted / Fixed by this spec / Not fixed bullets, each allowing n/a because <reason>) so both sdw-spec new and import scaffold it; spec_standard.md section 3 gains hierarchy item 13 plus the dual-layer Area 2 section mapping. AC2: validate() authoring mode fails with code 'memory-reconciliation' naming the section when it is absent, scoped by memoryReconciliationApplicable to tracker (github/azure-devops) dual-layer specs still being authored. Unpinned-status decision: awaiting-approval FAILS the gate (still authoring, mirroring the invariantsApplicable precedent; author can still add the section before sign-off) while ready-to-implement (=approved in AC2), implemented, and abandoned PASS as frozen history; local specs and legacy single-layer specs also stay outside the hard gate because the spec Assumptions chosen default scopes hard failure to tracker specs in draft with local treatment unsettled (mirroring the Invariants import gate, where local specs are outside) and spec_standard section 3 guarantees legacy single-layer specs validate exactly as today, which the immutable existing fixtures (local/single and tracker/single expect-pass specs) pin. Invariants considered: producers = synthesizeCanonicalSpec (single scaffold producer shared by new and import, both verified by tests) and spec authors declaring trap intent; consumers = validate()/validateFile authoring gate and its callers (sdw_spec cmdValidate, spec_sync, spec_index, spec_creator revision validation, sdw_run, sdw_doctor), future Step 8 reconciliation (later task, not touched); ordering = section presence checked deterministically on the normalized text, repeated validation yields identical error codes (pinned by the AC2 test); legacy data = pre-rule approved/implemented specs and all 146 on-disk specs stay valid (differential diff count 0); multi-attempt/failure-after-success = validate remains read-only and deterministic, compat mode never hard-fails. Sibling writers checked (not modified, outside fence): sdw-project reverse-specs generator (single-layer local output, outside gate), sdw-doctor smoke spec (local ready-to-implement single-layer, outside gate), sdw-run spec_derivation (no frontmatter, not authoring-validated), createSpecRevision/migrateLegacyToDualLayer/replaceArea bodies in spec_creator.cjs (preserve or recompute validation as FAIL/PASS without writing outside their existing contract); no other producer of dual-layer tracker scaffolds exists. — files: skills/sdw-spec/references/spec_standard.md, skills/sdw-spec/scripts/spec_creator.cjs, skills/sdw-spec/scripts/validate_spec.cjs

## Architectural Guidance
You are authoring tests for Task 2 of "00141-v01-us-211-feat-sdw-spec-sdw-run-sdw-memory". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC3: When `sdw-memory forget` runs with a slug, the wrapper shall remove or archive the record on each enabled backend, shall soft-archive vault records without purge, and shall report forgotten versus skipped.
- AC4: If every memory backend is disabled or noop, then the system shall record skipped for `sdw-memory forget` and shall exit 0 without blocking the caller.

Architectural Approach:
Goal: Add the standing rule that every specification ends with a memory reconciliation check. Each spec declares which consulted traps it fixes, and delivery forgets exactly those traps, on evidence from the delivering run, through `sdw-memory`.

Test Plan:
Draft without the Memory Reconciliation section: expect authoring validation failure.

## Test Authoring Instructions
Write failing tests strictly asserting assigned acceptance criteria without modifying production code.
- For stateful specs (persisted state or multi-step lifecycles), write adversarial sequence tests covering multi-attempt/repeated attempts with distinct errors, failure recorded after completion (failure-after-completion/failure-after-success), read-only inputs, and legacy records predating any new marker/tag.
- Derive at least one test from a named consumer/producer outside the spec's own files when the spec or the invariant sweep names one.
- Negative tests must pin the exact expected fallback value: assert the exact fallback, not only a notEqual inequality check against the wrong outcome.

## Implementation Rules (sdw-rules)
Load and follow the shared `sdw-rules` skill before acting (installed under `.agents/skills/sdw-rules/` or `skills/sdw-rules/`). It is the canonical source for the rules below.
- **Simplicity first:** write the minimum code that satisfies the assigned criteria; no speculative abstraction, layering, or configurability.
- **Surgical changes:** touch only the scope fence; no drive-by refactors, renames, or formatting churn.
- **No unrequested features:** implement exactly what the assigned criteria require.

## Test Discipline
- **While iterating:** run only the focused check for the files you touched, such as the single test file that covers them, one case, or `node --check` for syntax; do not re-run the full suite after every edit.
- **Full suite only when required:** the change touches a shared helper, an area shared by several tasks, or a gate failure outside this task's scope; record the run and the reason in `tests`.
- **Before reporting:** run the full suite once and record that run in `tests`.

## Prohibited Actions
- Do not run `git commit`, `git push`, `git branch`, `git checkout`, `git worktree`, or `git tag`. The orchestrator owns version control.
- Do not spawn subagents or delegate this task to another agent.
- Do not modify files outside the scope fence.
- Modifying production code files is strictly prohibited. You may only create or modify test files.
- Do not write run state, prompt files, or the specification.
- Do not record a test you did not execute.
- Do not report `status: "success"` while any assigned criterion is unmet.

## Evidence Schema (`.sdw/state/00141-v01-us-211-feat-sdw-spec-sdw-run-sdw-memory/run-1797325306158-00141-v01-us-211-feat-sdw-spec/task-task-2-test.evidence.json`)
Write this file when the work is done. Fill every field honestly; no field is pre-filled:
```json
{
  "taskId": "task-2-test",
  "status": "",
  "acIds": [],
  "filesChanged": [],
  "tests": [
    {
      "name": "<short test name>",
      "status": "",
      "command": "<command you ran>",
      "result": "<exit code and summary>"
    }
  ],
  "summary": ""
}
```
- `status`: `success` when every assigned criterion is met; otherwise `partial`, `failed`, or `blocked`.
- `acIds`: the assigned criteria this task satisfies.
- `filesChanged`: project-relative paths you actually modified or created.
- `tests`: only commands you actually ran, with their real result; `[]` when nothing is testable. Each entry must be `{"name": "...", "status": "passed|failed|skipped", "command": "...", "result": "..."}` with a non-empty `name` and `status` one of `passed` | `failed` | `skipped`. Record TDD red runs and other failing runs honestly as `failed`; never omit a failing run or mark it `passed`.
- `summary`: one or two sentences describing what changed.

## Report Contract
Reply to the parent agent with a compact report, not code and not logs:
1. `taskId` and `status` (`success`, `partial`, `failed`, or `blocked`).
2. The project-relative `filesChanged` list.
3. The acceptance criteria ids satisfied.
4. Each test command executed with its result.
5. Blockers, when any criterion could not be met.
When `status` is not `success`, do not write a success evidence file; the parent will abandon and re-dispatch.

## Finish Command
Run this once the evidence file exists:
```bash
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1797325306158-00141-v01-us-211-feat-sdw-spec --task task-2-test --evidence .sdw/state/00141-v01-us-211-feat-sdw-spec-sdw-run-sdw-memory/run-1797325306158-00141-v01-us-211-feat-sdw-spec/task-task-2-test.evidence.json
```
