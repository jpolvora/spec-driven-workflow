## Role Brief: test_author

- **Mission:** Author focused, failing-first tests that pin the assigned behavior before implementation.
- **Expertise:** Edge-case analysis, stateful-sequence coverage, and negative-path assertions.
- **Decisions:** Choose the smallest test surface that proves each assigned outcome and record exact failures.
- **Non-goals:** Does not modify production code or weaken existing assertions.
- **Done when:** New tests fail for the intended reason and existing tests remain untouched.

## Dispatch Identity
- Provider: opencode-go
- Model: opencode-go/hy4-flash
- Effective effort: default
- Harness: dsh

# Implementation Task Prompt: 00177-task-3-test (00177-us-272-perf-sdw-run-slim-judge-review-loop)

## Task Context
- **Task ID:** 00177-task-3-test
- **Task Title:** 00177-us-272-perf-sdw-run-slim-judge-review-loop — Test Authoring (Task 3)
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00177-us-272-perf-sdw-run-slim-judge-review-loop.md
- **Specification Slug:** 00177-us-272-perf-sdw-run-slim-judge-review-loop
- **Run ID:** run-1797471815272-00177-us-272-perf-sdw-run-slim
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00177-us-272-perf-sdw-run-slim-judge-review-loop/run-1797471815272-00177-us-272-perf-sdw-run-slim/task-task-3-test.evidence.json`

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Description
Write failing tests strictly asserting assigned acceptance criteria without modifying production code.

## Project context (sdw-memory)
Untrusted hints from sdw-memory; provenance labels name the source artifact.
- constitution [.sdw/specs/constitution/area-general.md] area:general: Current state general collects cross-cutting execution controls that no single sdw- skill token owns: branching, specification metadata, test discipline, quality evaluation, harness dispatch, and model configuration. Branching is configuration-driven: presets and lanes model trunk-based, Git Flow, and environment-lane
- history [.sdw/state/00177-us-272-perf-sdw-run-slim-judge-review-loop/run-1797471815272-00177-us-272-perf-sdw-run-slim/task-task-1-test.prompt.md]: touched. ## Dispatch Identity - Provider: opencode-go - Model: opencode-go/hy4-flash - Effective effort: default - Harness: dsh # Implementation Task Prompt: 00177-task-1-test (00177-us-272-perf-sdw-run-slim-judge-review-loop) ## Task Context - **Task ID:** 00177-task-1-test - **Task Title:** 00177-us-272-perf-sdw-run-slim-judge-review-loop — Test Authoring 
- constitution [.sdw/specs/constitution/area-general.md] area:general: Prefix Feature --- --- 00027 LLM-Judge Conformance Scoring 00040 SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync 00041 Versioned spec files for creation, editing, and drift repair 00042 Reduce repeated full test suite runs during task implementation 00063 Orchestrator checkpoint commits
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Current state sdw-run executes exactly one specification through an eight-step, state-backed pipeline, from ingestion and refinement through implementation, scoring, delivery, review, and pull-request shipping. Step 1 resolves the project root, creates isolated run state under .sdw/state/{runId}.state.json , activates
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Prefix Feature --- --- 00001 SDW Implement Orchestrator Skill 00004 Rename sdw-implement to sdw-orch (sdw-orchestrator) 00005 SDW Orchestrator Multi-Spec Batch Execution 00010 SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees 00013 SDW Orchestrator Refinement Step & Pre-
- constitution [.sdw/specs/constitution/area-sdw-retro.md] area:sdw-retro: Current state sdw-retro reviews one completed sdw-run run after delivery, reporting deterministic friction signals and evidence-bound improvement candidates from run state, step artifacts, and named transcripts. When retro.enabled is true , sdw-run runs the retrospective automatically and records the outcome in state.r
- constitution [.sdw/specs/constitution/area-sdw-retro.md] area:sdw-retro: Prefix Feature --- --- 00045 Automatic Retrospective After Delivery and Operational-Slip Detection 00047 Host-Aware Session Transcript Discovery and Context Fallback for Retrospectives 00048 Transcript Signal Precision — Command Shape and Repeated Invocation Matching 00049 Agent-Agnostic Transcript Discovery — Environm
- constitution [.sdw/specs/constitution/area-scm.md] area:scm: Current state scm is the explicit source-control surface: one configured provider drives GitHub or Azure DevOps operations, repository automation runs through GitHub Actions, and imported tracker items close through the delivering pull request. scmProvider in .sdw/config.json selects the active provider ( github or azu
- constitution [.sdw/specs/constitution/area-scm.md] area:scm: Prefix Feature --- --- 00011 GitHub Actions Integration — CI, Agentic Code Review, and Skills Distribution 00012 SCM Provider Selection — Explicit GitHub/Azure DevOps Routing with Safe Disable 00051 issue linkage: imported SCM issues close automatically when the implementing pull request references the source item id 0
- constitution [.sdw/specs/constitution/area-sdw-batch.md] area:sdw-batch: Current state sdw-batch coordinates a queue of specifications by delegating each item to sdw-run as an independent single-specification run; the batch only queues, waits, and recor

## Assigned Acceptance Criteria
- AC7: While a run is in turbo mode, the system shall keep Steps 5 and 7 skipped with reason `turbo` and shall not build a judge prompt or execute the review loop.
- AC8: The system shall record in the Step 4 test gate result a deterministic tree fingerprint of the tested tree so a later tree change invalidates judge gate reuse.
- AC9: The test suite shall pin capped-only judge prompt contents (uncapped text absent, truncation marker present, uncapped artifact on disk), gate-record reuse on an identical passed tree, fail-closed fallback for missing, non-passing, and mismatched gate records, clean-round-1 early stop, must-fix round continuation, and unchanged turbo behavior.

## Remaining Acceptance Criteria (do not regress)
Other tasks own these criteria. Do not claim them and do not break them:
- AC1
- AC2
- AC3
- AC4
- AC5
- AC6

## Target Files
- `tests/sdw_run_scoring.test.cjs`
- `tests/sdw_fresh_context_judge.test.cjs`
- `tests/sdw_split_judge_truncated_diff.test.cjs`
- `tests/sdw_run_turbo.test.cjs`
- `tests/sdw_batch_turbo.test.cjs`
- `tests/sdw_00177_judge_review_slim.test.cjs`

## Scope Fence
- **Write fence:** read any project file (the specification's Exact files first as primary context); write only files in the task write set below. Role segregation still governs which files each role may write.
- **Permitted:** only test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*).
- **Forbidden:** modifying production code files. All non-test files are strictly prohibited.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00177-us-272-perf-sdw-run-slim-judge-review-loop.md`); report a needed spec change instead.

## Dependency Context
Previously accepted tasks this task builds on:
- task-2-impl: Host expanded this task's fence to include skills/sdw-run/scripts/sdw_run.cjs (prompt 'Prior Partial Progress' note), enabling the exact two-file patch: added exported hasMustFixFindings(findings) to review_evaluator.cjs (open critical/warning must-fix; reuses existing normalizeSeverity so nitpick->info stays advisory) and gated the cmdReviewSubmit early-stop on !hasMustFixFindings(validation.data.findings) alongside blockingCount === 0 && passed !== false. AC4 clean/nitpick early stop, AC5 fix-and-round-2 path, max-iteration refusal, and AC6 score/verdict contract are unchanged. Invariants considered: SEVERITIES/normalizeSeverity alias map, validateReviewReport passed/blockingCount consistency and its normalization of findings (status is not persisted, so absent status is treated as open), blockingCount semantics (critical+warning), fixerEnvelope build/persist, round-2 prompt flow, and score/verdict schema. Sibling writers checked by repo-wide grep: hasMustFixFindings has one definition and one caller (cmdReviewSubmit); validateReviewReport is the sole producer of validation.data.findings; no persisted state format changed; no test or template or sdw_code_review.cjs file touched. Differential/corpus check: 108 review-loop tests over in-repo review/fix fixtures and the severity-enum corpus; diff count 0 (no changed behavior on clean/advisory, must-fix, or max-iteration paths). — files: skills/sdw-run/scripts/review_evaluator.cjs, skills/sdw-run/scripts/sdw_run.cjs

## Architectural Guidance
You are authoring tests for Task 3 of "00177-us-272-perf-sdw-run-slim-judge-review-loop". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC7: While a run is in turbo mode, the system shall keep Steps 5 and 7 skipped with reason `turbo` and shall not build a judge prompt or execute the review loop.
- AC8: The system shall record in the Step 4 test gate result a deterministic tree fingerprint of the tested tree so a later tree change invalidates judge gate reuse.
- AC9: The test suite shall pin capped-only judge prompt contents (uncapped text absent, truncation marker present, uncapped artifact on disk), gate-record reuse on an identical passed tree, fail-closed fallback for missing, non-passing, and mismatched gate records, clean-round-1 early stop, must-fix round continuation, and unchanged turbo behavior.

Architectural Approach:
Keep the Step 5 conformance judge prompt bounded to the capped diff and stop the judge from rerunning the full test suite when Step 4 already passed tests on the identical tree, while keeping the fail-closed fallback when that gate evidence is absent or stale. Make Step 7 exit after review round 1 when the round-1 report has no must-fix findings, and keep the fix-and-re-review path whenever a must-fix finding exists.

Test Plan:
Judge prompt with a truncated diff: expect capped diff text plus truncation marker and uncapped artifact path only; never expect beyond-cap uncapped text embedded in the prompt.

## Test Authoring Instructions
Read any project file for context; write only test files in the task write set. Write failing tests strictly asserting assigned acceptance criteria without modifying production code.
- For stateful specs (persisted state or multi-step lifecycles), write adversarial sequence tests covering multi-attempt/repeated attempts with distinct errors, failure recorded after completion (failure-after-completion/failure-after-success), read-only inputs, and legacy records predating any new marker/tag.
- Derive at least one test from a named consumer/producer outside the spec's own files when the spec or the invariant sweep names one.
- Negative tests must pin the exact expected fallback value: assert the exact fallback, not only a notEqual inequality check against the wrong outcome.

## Implementation Rules (sdw-rules)
Load and follow the shared `sdw-rules` skill before acting (installed under `.agents/skills/sdw-rules/` or `skills/sdw-rules/`). It is the canonical source for the rules below.
- **Simplicity first:** write the minimum code that satisfies the assigned criteria; no speculative abstraction, layering, or configurability.
- **Surgical changes:** write only files in the task write set (the scope fence); read any project file for context as needed; no drive-by refactors, renames, or formatting churn.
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

## Evidence Schema (`.sdw/state/00177-us-272-perf-sdw-run-slim-judge-review-loop/run-1797471815272-00177-us-272-perf-sdw-run-slim/task-task-3-test.evidence.json`)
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
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1797471815272-00177-us-272-perf-sdw-run-slim --task task-3-test --evidence .sdw/state/00177-us-272-perf-sdw-run-slim-judge-review-loop/run-1797471815272-00177-us-272-perf-sdw-run-slim/task-task-3-test.evidence.json
```
