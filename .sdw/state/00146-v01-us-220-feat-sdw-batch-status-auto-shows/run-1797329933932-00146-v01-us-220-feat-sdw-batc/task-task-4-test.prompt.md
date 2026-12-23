# Implementation Task Prompt: 00146-task-4-test (00146-v01-us-220-feat-sdw-batch-status-auto-shows)

## Task Context
- **Task ID:** 00146-task-4-test
- **Task Title:** 00146-v01-us-220-feat-sdw-batch-status-auto-shows — Test Authoring (Task 4)
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00146-v01-us-220-feat-sdw-batch-status-auto-shows.md
- **Specification Slug:** 00146-v01-us-220-feat-sdw-batch-status-auto-shows
- **Run ID:** run-1797329933932-00146-v01-us-220-feat-sdw-batc
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00146-v01-us-220-feat-sdw-batch-status-auto-shows/run-1797329933932-00146-v01-us-220-feat-sdw-batc/task-task-4-test.evidence.json`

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
- AC16: The system shall cover default table formatting with `formatStatus` unit tests for none, paused, in_progress, halted-failed, awaiting_merge item, completed, and completed_with_errors manifests.
- AC17: The system shall document the queue table, the no-batch exit-0 behavior, and `--json` as the machine path in `skills/sdw-batch/SKILL.md` and `references/batch_protocol.md`.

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
- AC11
- AC12
- AC13
- AC14
- AC15

## Target Files
- `tests/sdw_batch.test.cjs`

## Scope Fence
- **Permitted:** only test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*).
- **Forbidden:** modifying production code files. All non-test files are strictly prohibited.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00146-v01-us-220-feat-sdw-batch-status-auto-shows.md`); report a needed spec change instead.

## Dependency Context
Previously accepted tasks this task builds on:
- task-3-impl: No production change: AC11-AC15 already implemented by task-1/2 checkpoints and independently re-verified (focused 44/44, boundary probes pass, full suite 1717/0/1). Invariants considered: producers remain only run/resume paths (createManifest, executeQueue, resumeBatch, finishFailure) via existing saveManifest calls, while status and transition renders stay read-only non-producers; ordering keys unchanged (newest batch-*.json by mtime in loadManifest, manifest item order/index/total, header keyed on first non-completed item with already_implemented treated as done, matching hasLaterOpenItem); legacy manifests missing modeDecision, PR fields, durationMs, or status render '-'/'unknown' placeholders with no migration and no new persisted fields; --json remains the byte-identical raw manifest. Sibling writers/consumers checked by repo grep: every saveManifest and loadManifest site (all inside skills/sdw-batch/scripts/batch_queue.cjs), every renderQueueTable/printSummary caller (runBatch init render, executeQueue transition renders, finishFailure continue-on-error render, terminal printSummary closing, already-finished resumeBatch), and the sole external formatStatus consumer (status case in skills/sdw-batch/scripts/sdw_batch.cjs:98); no other writer of the batch manifest exists. Differential/corpus check not applicable: no inference, mapping, parsing, or classification logic was changed (no code changed at all), diff count 0. — files: (no files recorded)

## Architectural Guidance
You are authoring tests for Task 4 of "00146-v01-us-220-feat-sdw-batch-status-auto-shows". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC16: The system shall cover default table formatting with `formatStatus` unit tests for none, paused, in_progress, halted-failed, awaiting_merge item, completed, and completed_with_errors manifests.
- AC17: The system shall document the queue table, the no-batch exit-0 behavior, and `--json` as the machine path in `skills/sdw-batch/SKILL.md` and `references/batch_protocol.md`.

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

## Evidence Schema (`.sdw/state/00146-v01-us-220-feat-sdw-batch-status-auto-shows/run-1797329933932-00146-v01-us-220-feat-sdw-batc/task-task-4-test.evidence.json`)
Write this file when the work is done. Fill every field honestly; no field is pre-filled:
```json
{
  "taskId": "task-4-test",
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
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1797329933932-00146-v01-us-220-feat-sdw-batc --task task-4-test --evidence .sdw/state/00146-v01-us-220-feat-sdw-batch-status-auto-shows/run-1797329933932-00146-v01-us-220-feat-sdw-batc/task-task-4-test.evidence.json
```
