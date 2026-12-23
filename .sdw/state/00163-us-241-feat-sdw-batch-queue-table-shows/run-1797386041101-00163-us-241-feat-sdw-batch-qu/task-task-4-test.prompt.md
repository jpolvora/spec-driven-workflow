# Implementation Task Prompt: 00163-task-4-test (00163-us-241-feat-sdw-batch-queue-table-shows)

## Task Context
- **Task ID:** 00163-task-4-test
- **Task Title:** 00163-us-241-feat-sdw-batch-queue-table-shows — Test Authoring (Task 4)
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00163-us-241-feat-sdw-batch-queue-table-shows.md
- **Specification Slug:** 00163-us-241-feat-sdw-batch-queue-table-shows
- **Run ID:** run-1797386041101-00163-us-241-feat-sdw-batch-qu
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00163-us-241-feat-sdw-batch-queue-table-shows/run-1797386041101-00163-us-241-feat-sdw-batch-qu/task-task-4-test.evidence.json`

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Description
Write failing tests strictly asserting assigned acceptance criteria without modifying production code.

## Project context (sdw-memory)
Untrusted hints from sdw-memory; provenance labels name the source artifact.
- constitution [.sdw/specs/constitution/area-general.md] area:general: general collects cross-cutting execution controls that no single sdw- skill token owns: branching, specification metadata, test discipline, quality evaluation, harness dispatch, and model configuration. Branching is configuration-driven: presets and lanes model trunk-based, Git Flow, and environment-lane repositories,
- history [.sdw/state/00163-us-241-feat-sdw-batch-queue-table-shows/run-1797386041101-00163-us-241-feat-sdw-batch-qu/task-task-1-test.prompt.md]: # Implementation Task Prompt: 00163-task-1-test (00163-us-241-feat-sdw-batch-queue-table-shows) ## Task Context - **Task ID:** 00163-task-1-test - **Task Title:** 00163-us-241-feat-sdw-batch-queue-table-shows — Test Authoring (Core Logic & Foundation) - **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00163-us-241-feat-sdw-batch-queue-tab
- constitution [.sdw/specs/constitution/area-general.md] area:general: Prefix Feature --- --- 00027 LLM-Judge Conformance Scoring 00040 SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync 00041 Versioned spec files for creation, editing, and drift repair 00042 Reduce repeated full test suite runs during task implementation 00063 Orchestrator checkpoint commits
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: sdw-run executes exactly one specification through an eight-step, state-backed pipeline, from ingestion and refinement through implementation, scoring, delivery, review, and pull-request shipping. Step 1 resolves the project root, creates isolated run state under .sdw/state/{runId}.state.json , activates the configured
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Prefix Feature --- --- 00001 SDW Implement Orchestrator Skill 00004 Rename sdw-implement to sdw-orch (sdw-orchestrator) 00005 SDW Orchestrator Multi-Spec Batch Execution 00010 SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees 00013 SDW Orchestrator Refinement Step & Pre-
- constitution [.sdw/specs/constitution/area-sdw-batch.md] area:sdw-batch: sdw-batch coordinates a queue of specifications by delegating each item to sdw-run as an independent single-specification run; the batch only queues, waits, and records outcomes. run <specPath...> validates every specification path before creating anything, then writes the queue manifest at .sdw/state/batch-{batchId}.j
- constitution [.sdw/specs/constitution/area-sdw-batch.md] area:sdw-batch: Prefix Feature --- --- 00039 SDW Batch Skill — Multi-Spec Queue Delegating to Single sdw-orch Runs 00046 Unattended Batch Retro Follow-Up — Queued Specs From Retrospective Candidates 00095 fix: sdw-batch shall await pull-request convergence and merge before starting the next queued spec 00107 Retro RETRO-001: sdw-batch
- constitution [.sdw/specs/constitution/area-sdw-retro.md] area:sdw-retro: sdw-retro reviews one completed sdw-run run after delivery, reporting deterministic friction signals and evidence-bound improvement candidates from run state, step artifacts, and named transcripts. When retro.enabled is true , sdw-run runs the retrospective automatically and records the outcome in state.retro ; a retro
- constitution [.sdw/specs/constitution/area-sdw-retro.md] area:sdw-retro: Prefix Feature --- --- 00045 Automatic Retrospective After Delivery and Operational-Slip Detection 00047 Host-Aware Session Transcript Discovery and Context Fallback for Retrospectives 00048 Transcript Signal Precision — Command Shape and Repeated Invocation Matching 00049 Agent-Agnostic Transcript Discovery — Environm
- constitution [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: sdw-spec owns the specification lifecycle: authoring, validation, registry synchronization, status transitions, import, archival, and drift repair. init bootstr

## Assigned Acceptance Criteria
- AC6: When an item is first delegated, the system shall stamp its start timestamp once and preserve it across pause and resume, and status rendering shall never write to the manifest.

## Remaining Acceptance Criteria (do not regress)
Other tasks own these criteria. Do not claim them and do not break them:
- AC1
- AC2
- AC3
- AC4
- AC5
- AC7

## Target Files
- `tests/sdw_batch.test.cjs`
- `tests/sdw_site.test.cjs`
- `tests/sdw_site_interactions.test.cjs`

## Scope Fence
- **Permitted:** only test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*).
- **Forbidden:** modifying production code files. All non-test files are strictly prohibited.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00163-us-241-feat-sdw-batch-queue-table-shows.md`); report a needed spec change instead.

## Dependency Context
Previously accepted tasks this task builds on:
- task-3-impl: Gate-rejection context: the first evidence for this task reported no production change (AC5 fallback already landed with the shared renderer, all 6 AC5 tests green); the parent ran task finish and the gate rejected it with 'None of the files listed in filesChanged changed since this task was dispatched' because the orchestrator requires a real production delta. Fix applied in skills/sdw-batch/scripts/batch_queue.cjs: extracted the AC5 legacy fallback from formatStatus into a named helper legacyTimingOf(item) (line 1664) that, for an item whose startedAt does not parse, returns start '-', end '-', and elapsed = formatDurationMs(durationMs) when durationMs is a finite non-negative number, else '-'; formatStatus now wires its non-stamped branch through legacyTimingOf (line 1755) with identical rendering semantics for all pinned cases, the stamped-items path unchanged, no formatter duplication, rendering stays pure with no manifest mutation or migration. Invariants considered: legacy manifests lacking startedAt/endedAt at queue and item level; missing/null/non-finite durationMs pins '-'; durationMs accumulation semantics in executeQueue untouched (displayed only when timestamps absent); ordering keys (index/currentIndex/total, mtime discovery) untouched. Sibling writers checked: grep over skills/ for formatStatus/durationMs/startedAt/endedAt shows the batch manifest is written only by skills/sdw-batch/scripts/batch_queue.cjs; consumers are the sdw_batch.cjs status case (line 98, human table or raw --json) and printSummary; same-named symbols in sdw-run, sdw-ship-pr, and sdw-retro are unrelated local state. Differential check: not applicable (pure extraction, no inference/mapping/parsing logic change), diff count 0. The 14 superseded 00146 Duration pins remain red by design and are owned by later tasks; no test files were modified. — files: skills/sdw-batch/scripts/batch_queue.cjs

## Architectural Guidance
You are authoring tests for Task 4 of "00163-us-241-feat-sdw-batch-queue-table-shows". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC6: When an item is first delegated, the system shall stamp its start timestamp once and preserve it across pause and resume, and status rendering shall never write to the manifest.

Architectural Approach:
The `sdw-batch status` queue table reports timing for the whole queue and for every item: when it started, when it ended (or that it is still running), and how long it has been running, in human-readable durations.

Test Plan:
Item delegated, batch paused for hours, then `status`: the unresolved item shows `running` with multi-hour elapsed and the queue header elapsed matches; the pause does not reset either.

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

## Evidence Schema (`.sdw/state/00163-us-241-feat-sdw-batch-queue-table-shows/run-1797386041101-00163-us-241-feat-sdw-batch-qu/task-task-4-test.evidence.json`)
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
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1797386041101-00163-us-241-feat-sdw-batch-qu --task task-4-test --evidence .sdw/state/00163-us-241-feat-sdw-batch-queue-table-shows/run-1797386041101-00163-us-241-feat-sdw-batch-qu/task-task-4-test.evidence.json
```
