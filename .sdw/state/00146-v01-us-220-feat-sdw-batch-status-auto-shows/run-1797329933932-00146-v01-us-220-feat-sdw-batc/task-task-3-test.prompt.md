# Implementation Task Prompt: 00146-task-3-test (00146-v01-us-220-feat-sdw-batch-status-auto-shows)

## Task Context
- **Task ID:** 00146-task-3-test
- **Task Title:** 00146-v01-us-220-feat-sdw-batch-status-auto-shows — Test Authoring (Task 3)
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00146-v01-us-220-feat-sdw-batch-status-auto-shows.md
- **Specification Slug:** 00146-v01-us-220-feat-sdw-batch-status-auto-shows
- **Run ID:** run-1797329933932-00146-v01-us-220-feat-sdw-batc
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00146-v01-us-220-feat-sdw-batch-status-auto-shows/run-1797329933932-00146-v01-us-220-feat-sdw-batc/task-task-3-test.evidence.json`

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Description
Write failing tests strictly asserting assigned acceptance criteria without modifying production code.

## Project context (sdw-memory)
Untrusted hints from sdw-memory; provenance labels name the source artifact.
- constitution [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: sdw-spec owns the specification lifecycle: authoring, validation, registry synchronization, status transitions, import, archival, and drift repair. init bootstraps {specsDir}/index.specs.md ; list shows registered specifications with statuses and validation health; sync reconciles the registry against on-disk specifica
- history [.sdw/state/00146-v01-us-220-feat-sdw-batch-status-auto-shows/run-1797329933932-00146-v01-us-220-feat-sdw-batc/task-task-1-test.prompt.md]: # Implementation Task Prompt: 00146-task-1-test (00146-v01-us-220-feat-sdw-batch-status-auto-shows) ## Task Context - **Task ID:** 00146-task-1-test - **Task Title:** 00146-v01-us-220-feat-sdw-batch-status-auto-shows — Test Authoring (Core Logic & Foundation) - **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00146-v01-us-220-feat-sdw-bat
- constitution [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: Prefix Feature --- --- 00002 SDW Spec Management Skill 00038 SDW Spec Drift Repair 00077 Bugfix Specification Type and Router Intent Support 00082 sdw-spec: index.specs.md round-trip corrupts rows when a spec title contains a pipe (parse ignores escaped pipes) 00131 sdw-spec import: synthesized acceptance criteria are
- constitution [.sdw/specs/constitution/area-general.md] area:general: general collects cross-cutting execution controls that no single sdw- skill token owns: branching, specification metadata, test discipline, quality evaluation, harness dispatch, and model configuration. Branching is configuration-driven: presets and lanes model trunk-based, Git Flow, and environment-lane repositories,
- constitution [.sdw/specs/constitution/area-general.md] area:general: Prefix Feature --- --- 00027 LLM-Judge Conformance Scoring 00040 SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync 00041 Versioned spec files for creation, editing, and drift repair 00042 Reduce repeated full test suite runs during task implementation 00063 Orchestrator checkpoint commits
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: sdw-run executes exactly one specification through an eight-step, state-backed pipeline, from ingestion and refinement through implementation, scoring, delivery, review, and pull-request shipping. Step 1 resolves the project root, creates isolated run state under .sdw/state/{runId}.state.json , activates the configured
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Prefix Feature --- --- 00001 SDW Implement Orchestrator Skill 00004 Rename sdw-implement to sdw-orch (sdw-orchestrator) 00005 SDW Orchestrator Multi-Spec Batch Execution 00010 SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees 00013 SDW Orchestrator Refinement Step & Pre-
- constitution [.sdw/specs/constitution/area-scm.md] area:scm: scm is the explicit source-control surface: one configured provider drives GitHub or Azure DevOps operations, repository automation runs through GitHub Actions, and imported tracker items close through the delivering pull request. scmProvider in .sdw/config.json selects the active provider ( github or azure-devops ); n
- constitution [.sdw/specs/constitution/area-scm.md] area:scm: Prefix Feature --- --- 00011 GitHub Actions Integration — CI, Agentic Code Review, and Skills Distribution 00012 SCM Provider Selection — Explicit GitHub/Azure DevOps Routing with Safe Disable 00051 issue linkage: imported SCM issues close automatically when the implementing pull request references the source item id 0
- constitution [.sdw/specs/constitution/area-sdw-batch.md] area:sdw-batch: sdw-batch coordinates a queue of specifications by delegating each item to sdw-run as an independent single-specification run; the batch only queues, waits, and records outcomes. run

## Assigned Acceptance Criteria
- AC11: When a transition renders during `run` or `resume`, the system shall render from the in-memory manifest without extra manifest reads or writes beyond existing queue saves.
- AC12: Where the human queue table is rendered, the system shall derive aligned `#`, Spec, Status, Mode, PR, and Duration columns from existing manifest item fields with no new persisted state.
- AC13: Where a slug exceeds the bounded Spec column width, the system shall truncate it with an ellipsis while `--json` retains exact data.
- AC14: Where PR text or `durationMs` is missing, the system shall render `-` in the PR or Duration column respectively.
- AC15: While rendering the header state sentence, the system shall derive paused, in-progress, halted-with-error, completed, and completed-with-errors wording from manifest status and the first non-completed item.

## Remaining Acceptance Criteria (do not regress)
Other tasks own these criteria. Do not claim them and do not break them:
- AC1
- AC2
- AC3
- AC4
- AC5
- AC6
- AC7
- AC8
- AC9
- AC10
- AC16
- AC17

## Target Files
- `tests/sdw_batch.test.cjs`

## Scope Fence
- **Permitted:** only test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*).
- **Forbidden:** modifying production code files. All non-test files are strictly prohibited.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00146-v01-us-220-feat-sdw-batch-status-auto-shows.md`); report a needed spec change instead.

## Dependency Context
Previously accepted tasks this task builds on:
- task-2-impl: Added a best-effort renderQueueTable helper in batch_queue.cjs (formatStatus + console.log guarded together in one try/catch, suppressed under options.json, rendered only from the in-memory manifest), rendered the all-pending init table in runBatch after createManifest, re-rendered after existing saveManifest calls recording completed (normal, awaiting_merge cleared autoMerge-off, awaiting_merge cleared MERGED), already_implemented skip, and failed-continue transitions in executeQueue/finishFailure (pause, halt, completed, and completed_with_errors exits render through the unified printSummary closing so no duplicate terminal table), and unified printSummary onto the shared formatStatus renderer while retaining the Retro Follow-Ups block and the --json raw-manifest branch (AC6-AC10). Test-corpus reconciliation attributed to the test author (no production edits by them): tests/sdw_batch.test.cjs:117 and tests/sdw_batch_awaiting_merge.test.cjs:1186 legacy 'SDW Batch Execution Summary' marker assertions replaced with unified-format header assertions per AC8, and the rowFor helper in tests/sdw_batch.test.cjs gained an optional fragment so the awaiting_merge call matches slug+awaiting_merge per AC6/AC7; that reconciliation is the test author's work (not claimed in this implementation evidence's filesChanged) and will checkpoint with the next test task / Step 6 aggregation. Invariants considered: producers remain run/resume via createManifest/saveManifest/executeQueue/resumeBatch/applyRetroFollowUp checkpoints and status/transition renders stay read-only non-producers (no new reads or writes added); ordering keys unchanged (newest batch-*.json by mtime in loadManifest, manifest item order/currentIndex/total, header keyed on first non-completed item in untouched formatStatus); legacy manifests without modeDecision/PR/durationMs/runId render '-' placeholders through the unchanged renderer; a throwing render leaves the delegation outcome and queue advancement unchanged. Sibling writers/consumers checked by repo grep: all saveManifest call sites, all printSummary callers (finishFailure, awaiting_merge pauses, completion-autoMerge pauses, PAUSE_STATUS pause, terminal executeQueue, already-finished resumeBatch), the sdw_batch.cjs status consumer of formatStatus, and the retro/awaiting_merge test consumers of printSummary. Differential/corpus check not applicable (no inference, mapping, parsing, or classification logic changed; formatStatus itself untouched), diff count n/a. Refreshed verification: focused 39/39, related batch files 54/54, full suite 1712 pass / 0 fail / 1 skipped. — files: skills/sdw-batch/scripts/batch_queue.cjs

## Architectural Guidance
You are authoring tests for Task 3 of "00146-v01-us-220-feat-sdw-batch-status-auto-shows". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC11: When a transition renders during `run` or `resume`, the system shall render from the in-memory manifest without extra manifest reads or writes beyond existing queue saves.
- AC12: Where the human queue table is rendered, the system shall derive aligned `#`, Spec, Status, Mode, PR, and Duration columns from existing manifest item fields with no new persisted state.
- AC13: Where a slug exceeds the bounded Spec column width, the system shall truncate it with an ellipsis while `--json` retains exact data.
- AC14: Where PR text or `durationMs` is missing, the system shall render `-` in the PR or Duration column respectively.
- AC15: While rendering the header state sentence, the system shall derive paused, in-progress, halted-with-error, completed, and completed-with-errors wording from manifest status and the first non-completed item.

Architectural Approach:
Goal: Make `sdw-batch status` readable at a glance mid-run. Running `status` without an id shows the newest batch as an aligned queue table with a plain header sentence, and during `run` and `resume` the same table appears automatically when the batch starts and whenever an item changes state, so operators see progress and the next action without a separate manual `status` call or reformatting output in chat.

Test Plan:
Forced transition-render throw during a multi-item run: expect queue advancement and delegation outcome unchanged.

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

## Evidence Schema (`.sdw/state/00146-v01-us-220-feat-sdw-batch-status-auto-shows/run-1797329933932-00146-v01-us-220-feat-sdw-batc/task-task-3-test.evidence.json`)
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
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1797329933932-00146-v01-us-220-feat-sdw-batc --task task-3-test --evidence .sdw/state/00146-v01-us-220-feat-sdw-batch-status-auto-shows/run-1797329933932-00146-v01-us-220-feat-sdw-batc/task-task-3-test.evidence.json
```
