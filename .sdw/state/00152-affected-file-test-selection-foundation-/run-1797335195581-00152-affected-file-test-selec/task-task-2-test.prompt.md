# Implementation Task Prompt: 00152-task-2-test (00152-affected-file-test-selection-foundation-)

## Task Context
- **Task ID:** 00152-task-2-test
- **Task Title:** 00152-affected-file-test-selection-foundation- — Test Authoring (Workflows & Integration)
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00152-affected-file-test-selection-foundation-.md
- **Specification Slug:** 00152-affected-file-test-selection-foundation-
- **Run ID:** run-1797335195581-00152-affected-file-test-selec
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00152-affected-file-test-selection-foundation-/run-1797335195581-00152-affected-file-test-selec/task-task-2-test.evidence.json`

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Description
Write failing tests strictly asserting assigned acceptance criteria without modifying production code.

## Project context (sdw-memory)
Untrusted hints from sdw-memory; provenance labels name the source artifact.
- constitution [.sdw/specs/constitution/area-general.md] area:general: general collects cross-cutting execution controls that no single sdw- skill token owns: branching, specification metadata, test discipline, quality evaluation, harness dispatch, and model configuration. Branching is configuration-driven: presets and lanes model trunk-based, Git Flow, and environment-lane repositories,
- history [.sdw/state/00152-affected-file-test-selection-foundation-/run-1797335195581-00152-affected-file-test-selec/task-task-1-impl.prompt.md]: # Implementation Task Prompt: 00152-task-1-impl (00152-affected-file-test-selection-foundation-) ## Task Context - **Task ID:** 00152-task-1-impl - **Task Title:** 00152-affected-file-test-selection-foundation- — Core Logic & Foundation - **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00152-affected-file-test-selection-foundation-.md - 
- constitution [.sdw/specs/constitution/area-general.md] area:general: Prefix Feature --- --- 00027 LLM-Judge Conformance Scoring 00040 SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync 00041 Versioned spec files for creation, editing, and drift repair 00042 Reduce repeated full test suite runs during task implementation 00063 Orchestrator checkpoint commits
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: sdw-run executes exactly one specification through an eight-step, state-backed pipeline, from ingestion and refinement through implementation, scoring, delivery, review, and pull-request shipping. Step 1 resolves the project root, creates isolated run state under .sdw/state/{runId}.state.json , activates the configured
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Prefix Feature --- --- 00001 SDW Implement Orchestrator Skill 00004 Rename sdw-implement to sdw-orch (sdw-orchestrator) 00005 SDW Orchestrator Multi-Spec Batch Execution 00010 SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees 00013 SDW Orchestrator Refinement Step & Pre-
- constitution [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: sdw-spec owns the specification lifecycle: authoring, validation, registry synchronization, status transitions, import, archival, and drift repair. init bootstraps {specsDir}/index.specs.md ; list shows registered specifications with statuses and validation health; sync reconciles the registry against on-disk specifica
- constitution [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: Prefix Feature --- --- 00002 SDW Spec Management Skill 00038 SDW Spec Drift Repair 00077 Bugfix Specification Type and Router Intent Support 00082 sdw-spec: index.specs.md round-trip corrupts rows when a spec title contains a pipe (parse ignores escaped pipes) 00131 sdw-spec import: synthesized acceptance criteria are
- constitution [.sdw/specs/constitution/area-scm.md] area:scm: scm is the explicit source-control surface: one configured provider drives GitHub or Azure DevOps operations, repository automation runs through GitHub Actions, and imported tracker items close through the delivering pull request. scmProvider in .sdw/config.json selects the active provider ( github or azure-devops ); n
- constitution [.sdw/specs/constitution/area-scm.md] area:scm: Prefix Feature --- --- 00011 GitHub Actions Integration — CI, Agentic Code Review, and Skills Distribution 00012 SCM Provider Selection — Explicit GitHub/Azure DevOps Routing with Safe Disable 00051 issue linkage: imported SCM issues close automatically when the implementing pull request references the source item id 0
- constitution [.sdw/specs/constitution/area-sdw-batch.md] area:sdw-batch: sdw-batch coordinates a queue of specifications by delegating each item to sdw-run as an independent single-specification run; the batch only queues, waits, and records outcomes. run <sp

## Assigned Acceptance Criteria
- AC4: The Step 8 ship gate shall run the full suite exactly once under `runAllTests`, in both the internal and delegated configurations, regardless of `verification.testScope`.
- AC5: When `verification.testScope` is invalid, `affectedTestCommand` holds a non-string non-null value, or `runAllTests` is true with `testScope` resolving to `affected` and no `affectedTestCommand`, the `sdw-config check` command shall fail naming the offending key.

## Remaining Acceptance Criteria (do not regress)
Other tasks own these criteria. Do not claim them and do not break them:
- AC1
- AC2
- AC3

## Target Files
- `tests/sdw_refinement_gates.test.cjs`
- `tests/sdw_enable_testing_features.test.cjs`

## Scope Fence
- **Permitted:** only test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*).
- **Forbidden:** modifying production code files. All non-test files are strictly prohibited.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00152-affected-file-test-selection-foundation-.md`); report a needed spec change instead.

## Dependency Context
Previously accepted tasks this task builds on:
- task-1-impl: Created skills/sdw-run/scripts/test_selection.cjs (deterministic selector: test discovery via implementation.testPatterns, changed-test-file and basename mapping, regex import-graph reverse closure with depth/fan-in caps, shared-infrastructure set, never throws; returns selected/total/mode/fallbackReason with exact reasons shared-delta, empty-selection, selection-too-broad, selector-error) and wired it into Step 4 runVerificationGates (per-attempt reselection over accumulating delta, gates.test manifest scope/fallbackReason/selected/total/durationMs/selectorMs, no-affected-command and full-mode fallbacks), ship-pr review-fix verification at both executor sites, and sandbox evaluatePromotedResult gates (merged delta vs prePromoteTip, optional ctx full-tests override); producers pass maxImportDepth 1 for direct during-run coverage while the selector default retains transitive closure. Added verification.testScope (default affected, absent resolves affected) and verification.affectedTestCommand (default null) to DEFAULT_CONFIG, DEFAULT_SCHEMA, both config.schema.json copies, config_spec.md, .sdw/config.json template (node --test {files}), and the loadProjectConfig fallback, with config validation rejecting invalid testScope, non-string non-null affectedTestCommand, and runAllTests=true with testing features on and affected scope but no affectedTestCommand naming verification.affectedTestCommand. Invariants considered: runAllTests remains the only gate on/off switch (reqTests resolution untouched); enableTestingFeatures=false still skips before any selection; invalid scope fails closed to full at gates and is rejected by config check; selector names empty-selection only when production files changed and nothing covers them while an empty changed set yields affected with zero selected; manifest fields are additive (status/exitCode/durationMs/error preserved) and gate inputs are not mutated. Sibling writers checked by grep: runVerificationGates call sites (command mode, task finish, resume) all delegate to the single producer; ship-pr sites are the failing-checks and review-thread executor verifications (threadFixer caller-owned path unchanged); sandbox runPromoteGates covers every evaluation attempt; all runAllTests readers audited including Step 8 internal branch and ship board gate, which were intentionally left untouched for AC4 (task-2), and the verification validation block necessarily also covers the AC5 invalid-type rules while AC5 assertions remain task-2 scope. Differential corpus over the repo root (115 discovered tests): default-depth vs depth-1 selection diff was 59 files for skills/sdw-config/scripts/sdw_config.cjs (86 vs 27 selected) and 0 for sdw_run.cjs (shared-delta fan-in cap both), package.json, .sdw/config.json, and the empty changed set. — files: .sdw/config.json, .sdw/config.schema.json, skills/sdw-config/references/config.schema.json, skills/sdw-config/references/config_spec.md, skills/sdw-config/scripts/sdw_config.cjs, skills/sdw-run/scripts/sandbox.cjs, skills/sdw-run/scripts/sdw_run.cjs, skills/sdw-run/scripts/test_selection.cjs, skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs

## Architectural Guidance
You are authoring tests for Task 2 of "00152-affected-file-test-selection-foundation-". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC4: The Step 8 ship gate shall run the full suite exactly once under `runAllTests`, in both the internal and delegated configurations, regardless of `verification.testScope`.
- AC5: When `verification.testScope` is invalid, `affectedTestCommand` holds a non-string non-null value, or `runAllTests` is true with `testScope` resolving to `affected` and no `affectedTestCommand`, the `sdw-config check` command shall fail naming the offending key.

Architectural Approach:
Lay the foundation for affected-file test selection so that during-run gates test only what the run changed, while the Step 8 ship gate still runs the full suite once. This split (00151-a) covers the deterministic selector module, the two config keys, and the gate wiring that consumes them.

Test Plan:
`testScope: "turbo"` in config: expect `sdw-config check` to exit non-zero naming `verification.testScope` and the allowed values, and no gate to run.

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

## Evidence Schema (`.sdw/state/00152-affected-file-test-selection-foundation-/run-1797335195581-00152-affected-file-test-selec/task-task-2-test.evidence.json`)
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
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1797335195581-00152-affected-file-test-selec --task task-2-test --evidence .sdw/state/00152-affected-file-test-selection-foundation-/run-1797335195581-00152-affected-file-test-selec/task-task-2-test.evidence.json
```
