# Implementation Task Prompt: 00167-task-2-test (00167-us-247-fix-sdw-run-sdw-rules-gate-revie)

## Task Context
- **Task ID:** 00167-task-2-test
- **Task Title:** 00167-us-247-fix-sdw-run-sdw-rules-gate-revie — Test Authoring (Workflows & Integration)
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00167-us-247-fix-sdw-run-sdw-rules-gate-revie.md
- **Specification Slug:** 00167-us-247-fix-sdw-run-sdw-rules-gate-revie
- **Run ID:** run-1797373223403-00167-us-247-fix-sdw-run-sdw-r
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00167-us-247-fix-sdw-run-sdw-rules-gate-revie/run-1797373223403-00167-us-247-fix-sdw-run-sdw-r/task-task-2-test.evidence.json`

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Description
Write failing tests strictly asserting assigned acceptance criteria without modifying production code.

## Project context (sdw-memory)
Untrusted hints from sdw-memory; provenance labels name the source artifact.
- constitution [.sdw/specs/constitution/area-general.md] area:general: general collects cross-cutting execution controls that no single sdw- skill token owns: branching, specification metadata, test discipline, quality evaluation, harness dispatch, and model configuration. Branching is configuration-driven: presets and lanes model trunk-based, Git Flow, and environment-lane repositories,
- history [.sdw/state/00167-us-247-fix-sdw-run-sdw-rules-gate-revie/run-1797373223403-00167-us-247-fix-sdw-run-sdw-r/task-task-1-test.prompt.md]: # Implementation Task Prompt: 00167-task-1-test (00167-us-247-fix-sdw-run-sdw-rules-gate-revie) ## Task Context - **Task ID:** 00167-task-1-test - **Task Title:** 00167-us-247-fix-sdw-run-sdw-rules-gate-revie — Test Authoring (Core Logic & Foundation) - **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00167-us-247-fix-sdw-run-sdw-rules-ga
- constitution [.sdw/specs/constitution/area-general.md] area:general: Prefix Feature --- --- 00027 LLM-Judge Conformance Scoring 00040 SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync 00041 Versioned spec files for creation, editing, and drift repair 00042 Reduce repeated full test suite runs during task implementation 00063 Orchestrator checkpoint commits
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: sdw-run executes exactly one specification through an eight-step, state-backed pipeline, from ingestion and refinement through implementation, scoring, delivery, review, and pull-request shipping. Step 1 resolves the project root, creates isolated run state under .sdw/state/{runId}.state.json , activates the configured
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Prefix Feature --- --- 00001 SDW Implement Orchestrator Skill 00004 Rename sdw-implement to sdw-orch (sdw-orchestrator) 00005 SDW Orchestrator Multi-Spec Batch Execution 00010 SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees 00013 SDW Orchestrator Refinement Step & Pre-
- constitution [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: sdw-spec owns the specification lifecycle: authoring, validation, registry synchronization, status transitions, import, archival, and drift repair. init bootstraps {specsDir}/index.specs.md ; list shows registered specifications with statuses and validation health; sync reconciles the registry against on-disk specifica
- constitution [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: Prefix Feature --- --- 00002 SDW Spec Management Skill 00038 SDW Spec Drift Repair 00077 Bugfix Specification Type and Router Intent Support 00082 sdw-spec: index.specs.md round-trip corrupts rows when a spec title contains a pipe (parse ignores escaped pipes) 00131 sdw-spec import: synthesized acceptance criteria are
- constitution [.sdw/specs/constitution/area-scm.md] area:scm: scm is the explicit source-control surface: one configured provider drives GitHub or Azure DevOps operations, repository automation runs through GitHub Actions, and imported tracker items close through the delivering pull request. scmProvider in .sdw/config.json selects the active provider ( github or azure-devops ); n
- constitution [.sdw/specs/constitution/area-scm.md] area:scm: Prefix Feature --- --- 00011 GitHub Actions Integration — CI, Agentic Code Review, and Skills Distribution 00012 SCM Provider Selection — Explicit GitHub/Azure DevOps Routing with Safe Disable 00051 issue linkage: imported SCM issues close automatically when the implementing pull request references the source item id 0
- constitution [.sdw/specs/constitution/area-sdw-retro.md] area:sdw-retro: sdw-retro reviews one completed sdw-run run after delivery, reporting deterministic friction signals and evidence-bound improvement candidates from run state, step artifacts, and named tr

## Assigned Acceptance Criteria
- AC4: The fixer prompt shall state that product skills carry no root harness document tokens, that SKILL.md changes regenerate the docs island in the same commit, and that evidence includes the purity and site test results when skill or docs text changes.
- AC5: When a clean fix delta is submitted, the system shall commit through fix-finish with the existing commit message format and advance the review round only after a commit that contains the listed modified files.

## Remaining Acceptance Criteria (do not regress)
Other tasks own these criteria. Do not claim them and do not break them:
- AC1
- AC2
- AC3

## Target Files
- `tests/sdw_site.test.cjs`
- `tests/sdw_rules.test.cjs`
- `tests/sdw_review_fix_fence_regression_tests.test.cjs`
- `tests/sdw_fixer_brief_evidence_schema.test.cjs`

## Scope Fence
- **Permitted:** only test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*).
- **Forbidden:** modifying production code files. All non-test files are strictly prohibited.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00167-us-247-fix-sdw-run-sdw-rules-gate-revie.md`); report a needed spec change instead.

## Dependency Context
Previously accepted tasks this task builds on:
- task-1-impl: AC3: cmdDoctor in skills/sdw-rules/scripts/sdw_rules.cjs now scans each SKILL.md with the producer regex /\b(AGENTS|README|GLOSSARY|FEATURES)\.md\b/i and pushes one harness_document_reference violation per match carrying skill, 1-based line, and file path. AC1: cmdReviewFixFinish in skills/sdw-run/scripts/sdw_run.cjs rejects evidence whose runId/iteration do not match state.runId/codeReviewState.round (||1 fallback preserved; legacy unbound evidence refused naming the field) and whose findingsFixed is not a subset of current-round finding ids, before scope validation. AC1/AC2: new runReviewFixVerification executes the configured verification itself after scope+security checks and before committing, printing captured stdout/stderr (naming failing tests) and refusing on non-zero exit leaving the round at awaiting_review_fix; scope resolution reuses resolveVerificationTestScope/recordedVerificationOf/testSelection.selectAffectedTests, widens to full testCommand for shared deltas via isReviewFixSharedDeltaFile (skills/**, .agents/skills/**, any templates/ segment, docs/** island inputs incl. docs/index.html, scripts/build-site.cjs), --full-tests/recorded full override, or fail-closed fallbacks (no-affected-command/empty-selection/selector-error/shared-delta), honors a non-empty selected subset even when the selector reports selection-too-broad (AC2 narrow case; selector itself untouched), skips only when enableTestingFeatures is false mirroring runVerificationGates, and inserts one placeholder argv slot only for node -e/--eval affected templates so {files} keeps the standard argv.slice(2) position (non-eval templates such as node --test {files} unchanged). Invariants/sibling writers checked by grep: cmdReviewSubmit is the sole writer of priorOutput.findings and codeReviewState.round consumed here (finding ids collected from production priorOutput.findings and fixture codeReviewState.findings, not historical rounds); reviewEvaluator.validateFixScope/formatFixCommitMessage, stageAndCommitOnly, runVerificationGates, and testSelection.selectAffectedTests/resolveTestScope unchanged; cmdReviewFixFinish remains sole producer of the fix commit and round advance; existing early guards (verification.passed, awaiting_review_fix) still precede binding so sdw_fresh_context_code_review cases hold; AC5 stageAndCommitOnly result check and AC4 prompt-template wording deliberately untouched per task boundary. Differential/corpus check: doctor regex is the identical expression to tests/sdw_rules.test.cjs producer, diff count 0 over the current 15-skill tree (doctor exits 0, purity test passes); AC2 fixture corpus matched expectation (3 wide deltas ran full, 1 narrow delta ran affected with tests/alpha.test.cjs, 0 mismatches). memo is present on PATH; memory hints were supplied in the task prompt context. — files: skills/sdw-run/scripts/sdw_run.cjs, skills/sdw-rules/scripts/sdw_rules.cjs

## Architectural Guidance
You are authoring tests for Task 2 of "00167-us-247-fix-sdw-run-sdw-rules-gate-revie". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC4: The fixer prompt shall state that product skills carry no root harness document tokens, that SKILL.md changes regenerate the docs island in the same commit, and that evidence includes the purity and site test results when skill or docs text changes.
- AC5: When a clean fix delta is submitted, the system shall commit through fix-finish with the existing commit message format and advance the review round only after a commit that contains the listed modified files.

Architectural Approach:
A `sdw-run` delivery should not reach Step 8 (ship) with a red full test suite caused by an earlier review-fix commit, and `sdw-rules doctor` should catch product-skill purity violations at authoring time instead of leaving them for the full suite at ship time.

Test Plan:
Mismatched evidence file from another run (00152 Step 7 round 2): evidence lists `tests/sdw_site.test.cjs` from spec 00114 while the real fixer files stay dirty and the listed file is unchanged. Expected: fix-finish refuses with a binding or membership error, prints no "Recorded fix commit", and the round stays at 2 (the incident advanced it and needed manual commit `db9dfe8`).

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
- **Gate-side selection:** the orchestrator gates select the affected tests for the changed delta, with recorded fallbacks to the full suite; workers run focused checks only. Record each focused check you ran in evidence `tests`.

## Prohibited Actions
- Do not run `git commit`, `git push`, `git branch`, `git checkout`, `git worktree`, or `git tag`. The orchestrator owns version control.
- Do not spawn subagents or delegate this task to another agent.
- Do not modify files outside the scope fence.
- Modifying production code files is strictly prohibited. You may only create or modify test files.
- Do not write run state, prompt files, or the specification.
- Do not record a test you did not execute.
- Do not report `status: "success"` while any assigned criterion is unmet.

## Evidence Schema (`.sdw/state/00167-us-247-fix-sdw-run-sdw-rules-gate-revie/run-1797373223403-00167-us-247-fix-sdw-run-sdw-r/task-task-2-test.evidence.json`)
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
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1797373223403-00167-us-247-fix-sdw-run-sdw-r --task task-2-test --evidence .sdw/state/00167-us-247-fix-sdw-run-sdw-rules-gate-revie/run-1797373223403-00167-us-247-fix-sdw-run-sdw-r/task-task-2-test.evidence.json
```
