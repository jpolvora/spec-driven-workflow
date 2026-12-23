# Implementation Task Prompt: 00149-task-3-test (00149-us-225-feat-sdw-spec-sdw-run-sdw-projec)

## Task Context
- **Task ID:** 00149-task-3-test
- **Task Title:** 00149-us-225-feat-sdw-spec-sdw-run-sdw-projec — Test Authoring (Task 3)
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00149-us-225-feat-sdw-spec-sdw-run-sdw-projec.md
- **Specification Slug:** 00149-us-225-feat-sdw-spec-sdw-run-sdw-projec
- **Run ID:** run-1797318735113-00149-us-225-feat-sdw-spec-sdw
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00149-us-225-feat-sdw-spec-sdw-run-sdw-projec/run-1797318735113-00149-us-225-feat-sdw-spec-sdw/task-task-3-test.evidence.json`

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Description
Write failing tests strictly asserting assigned acceptance criteria without modifying production code.

## Project context (sdw-memory)
Untrusted hints from sdw-memory; provenance labels name the source artifact.
- constitution [.sdw/specs/constitution/area-agent-entrypoints.md] area:agent-entrypoints: agent-entrypoints is the always-loaded front door of SDW: sdw-router routes each prompt to the one skill it needs, and sdw-rules supplies the product rules every skill applies. sdw-router scans the canonical skills/ tree and installed .agents/skills/ skills, then matches prompt intent against its deterministic dispatch
- history [.sdw/state/00149-us-225-feat-sdw-spec-sdw-run-sdw-projec/run-1797318735113-00149-us-225-feat-sdw-spec-sdw/task-task-1-test.prompt.md]: # Implementation Task Prompt: 00149-task-1-test (00149-us-225-feat-sdw-spec-sdw-run-sdw-projec) ## Task Context - **Task ID:** 00149-task-1-test - **Task Title:** 00149-us-225-feat-sdw-spec-sdw-run-sdw-projec — Test Authoring (Core Logic & Foundation) - **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00149-us-225-feat-sdw-spec-sdw-run-sd
- constitution [.sdw/specs/constitution/area-agent-entrypoints.md] area:agent-entrypoints: Prefix Feature --- --- 00003 SDW Router Autoload Skill 00008 SDW Rules Shared Skill — Simplicity, Scope Enclosure, and Anti-Overengineering 00003-sdw-router-skill SDW Router Autoload Skill 00008-sdw-rules-skill SDW Rules Shared Skill — Simplicity, Scope Enclosure, and Anti-Overengineering
- constitution [.sdw/specs/constitution/area-general.md] area:general: general collects cross-cutting execution controls that no single sdw- skill token owns: branching, specification metadata, test discipline, quality evaluation, harness dispatch, and model configuration. Branching is configuration-driven: presets and lanes model trunk-based, Git Flow, and environment-lane repositories,
- constitution [.sdw/specs/constitution/area-general.md] area:general: Prefix Feature --- --- 00027 LLM-Judge Conformance Scoring 00040 SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync 00041 Versioned spec files for creation, editing, and drift repair 00042 Reduce repeated full test suite runs during task implementation 00063 Orchestrator checkpoint commits
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: sdw-run executes exactly one specification through an eight-step, state-backed pipeline, from ingestion and refinement through implementation, scoring, delivery, review, and pull-request shipping. Step 1 resolves the project root, creates isolated run state under .sdw/state/{runId}.state.json , activates the configured
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Prefix Feature --- --- 00001 SDW Implement Orchestrator Skill 00004 Rename sdw-implement to sdw-orch (sdw-orchestrator) 00005 SDW Orchestrator Multi-Spec Batch Execution 00010 SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees 00013 SDW Orchestrator Refinement Step & Pre-
- constitution [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: sdw-spec owns the specification lifecycle: authoring, validation, registry synchronization, status transitions, import, archival, and drift repair. init bootstraps {specsDir}/index.specs.md ; list shows registered specifications with statuses and validation health; sync reconciles the registry against on-disk specifica
- constitution [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: Prefix Feature --- --- 00002 SDW Spec Management Skill 00038 SDW Spec Drift Repair 00077 Bugfix Specification Type and Router Intent Support 00082 sdw-spec: index.specs.md round-trip corrupts rows when a spec title contains a pipe (parse ignores escaped pipes) 00131 sdw-spec import: synthesized acceptance criteria are
- constitution [.sdw/specs/constitution/area-scm.md] area:scm: scm is the explicit source-control surface: one configured provider drives GitHub or Azure DevOps operations, repository automation runs through GitHub Actions, and imported

## Assigned Acceptance Criteria
- AC8: When `sdw-run` consumes a specification, the system shall treat Area 2 as the primary execution brief with Area 1 as goal and context for dual-layer specs and shall read legacy sections as today for single-layer specs, with judge and reviewer fencing unchanged and no new pipeline step.
- AC9: When `sdw-project` folds an implemented dual-layer specification, the system shall detail Current state and business-rule and feature detail from Area 1 and the reconstructive sections from Area 2 once, with no duplicated folded entries and no references to original spec files.
- AC10: When `sdw-project check` runs over a dual-layer or mixed-format registry, the system shall report no spurious missing-section warnings for dual-layer detail, shall supersede by newest implemented specification across formats, and shall keep one Delivered features row per specification.

## Remaining Acceptance Criteria (do not regress)
Other tasks own these criteria. Do not claim them and do not break them:
- AC1
- AC2
- AC3
- AC4
- AC5
- AC6
- AC7
- AC11
- AC12
- AC13

## Target Files
- Test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*).

## Scope Fence
- **Permitted:** only test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*).
- **Forbidden:** modifying production code files. All non-test files are strictly prohibited.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00149-us-225-feat-sdw-spec-sdw-run-sdw-projec.md`); report a needed spec change instead.

## Dependency Context
Previously accepted tasks this task builds on:
- task-2-impl: AC6: validate_spec.cjs nearMissAreaMarker() detects heading lines attempting the pinned area headings with any deviation (ASCII hyphen/en dash/colon/missing separator/case/trailing text) and dualLayerFindings returns format dual-layer with code area-malformed, failing closed in every mode instead of a silent legacy read; requiring the pinned trailing phrases keeps unrelated legacy headings (## Part 1: <task>) single-layer. AC7: spec_creator.createSpecRevision honors {toDualLayer:true} (legacy sections preserved verbatim under a synthesized Area 1/Area 2 scaffold as a new vNN revision, original untouched, idempotent on dual-layer content), {area2} drifted-area-only rewrite (prefix through the Area 2 heading preserved byte-for-byte so Area 1 is identical), and symmetric {area1}; invalid area options throw before any file is written or registered; force+options rewrites in place per the existing force contract; sdw_spec.cjs update gains --to-dual-layer (cmdUpdate already forwards options) with area bodies carried by the library/refine flow. Contract choices: tests were NOT modified (prompt scope fence forbids it); the proposed library contract in the tests was implemented exactly, and the migrated revision also passes authoring validation (stronger than the format-only assertion). Invariants considered and sibling writers checked: grep over skills/, tests/, .sdw/specs/ for AREA1_HEADING/AREA2_HEADING/dualLayerFindings/createSpecRevision producers (synthesizeCanonicalSpec, createNewSpec, importRemoteSpec, spec_index registerSpec/versionedFilename/findSpecGroupFiles, sdw_spec cmdUpdate forwarder) and consumers (validate()/validateFile, sdw-spec validate cmdValidate, spec_standard.md pins); legacy-data handling (exact-heading detection unchanged for well-formed dual specs, no-marker specs validate exactly as before); ordering keys (area order is format-detection key, vNN next-revision naming reused unchanged); failure-after-completion (validator stays read-only, area transforms computed fully before writeFileSync so a throw leaves original and registry untouched); multi-attempt (migration no-ops when a pinned heading already present; repeated validations deterministic per task tests). Differential/corpus check: all 137 .sdw/specs/*.md files validated in authoring and compat modes before and after the change, diff count 0. memo was present and `memo bootstrap` ran at session start (dual-layer-spec-legacy-compat decision applied); no memo skip. — files: skills/sdw-spec/scripts/validate_spec.cjs, skills/sdw-spec/scripts/spec_creator.cjs, skills/sdw-spec/scripts/sdw_spec.cjs

## Architectural Guidance
You are authoring tests for Task 3 of "00149-us-225-feat-sdw-spec-sdw-run-sdw-projec". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC8: When `sdw-run` consumes a specification, the system shall treat Area 2 as the primary execution brief with Area 1 as goal and context for dual-layer specs and shall read legacy sections as today for single-layer specs, with judge and reviewer fencing unchanged and no new pipeline step.
- AC9: When `sdw-project` folds an implemented dual-layer specification, the system shall detail Current state and business-rule and feature detail from Area 1 and the reconstructive sections from Area 2 once, with no duplicated folded entries and no references to original spec files.
- AC10: When `sdw-project check` runs over a dual-layer or mixed-format registry, the system shall report no spurious missing-section warnings for dual-layer detail, shall supersede by newest implemented specification across formats, and shall keep one Delivered features row per specification.

Architectural Approach:
Two readers, two altitudes, one file. Area 1 is optimized for a human decision in minutes; Area 2 carries the full executor brief so planning happens once, at spec time, by the frontier authoring model. Format detection stays deterministic (pinned headings), legacy specs keep validating unchanged, and the constitution fold consumes each area once for the layer it was written for, with no second normative statement that can drift.

Test Plan:
Dual-layer spec with Area 2 missing, areas out of order, or Area 1 empty of required content: expect authoring validation to fail closed.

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

## Evidence Schema (`.sdw/state/00149-us-225-feat-sdw-spec-sdw-run-sdw-projec/run-1797318735113-00149-us-225-feat-sdw-spec-sdw/task-task-3-test.evidence.json`)
Write this file when the work is done. Fill every field honestly; no field is pre-filled:
```json
{
  "taskId": "task-3-test",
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
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1797318735113-00149-us-225-feat-sdw-spec-sdw --task task-3-test --evidence .sdw/state/00149-us-225-feat-sdw-spec-sdw-run-sdw-projec/run-1797318735113-00149-us-225-feat-sdw-spec-sdw/task-task-3-test.evidence.json
```
