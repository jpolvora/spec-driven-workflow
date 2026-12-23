## Role Brief: test_author

- **Mission:** Author focused, failing-first tests that pin the assigned behavior before implementation.
- **Expertise:** Edge-case analysis, stateful-sequence coverage, and negative-path assertions.
- **Decisions:** Choose the smallest test surface that proves each assigned outcome and record exact failures.
- **Non-goals:** Does not modify production code or weaken existing assertions.
- **Done when:** New tests fail for the intended reason and existing tests remain untouched.

## Dispatch Identity
- Provider: opencode-go
- Model: opencode-go/hy4-flash
- Effective effort: high
- Harness: dsh

# Implementation Task Prompt: 00169-task-1-test (00169-us-254-fix-sdw-run-dag-task-fences-can)

## Task Context
- **Task ID:** 00169-task-1-test
- **Task Title:** 00169-us-254-fix-sdw-run-dag-task-fences-can — Test Authoring (Core Logic & Foundation)
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00169-us-254-fix-sdw-run-dag-task-fences-can.md
- **Specification Slug:** 00169-us-254-fix-sdw-run-dag-task-fences-can
- **Run ID:** run-1797420650566-00169-us-254-fix-sdw-run-dag-t
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00169-us-254-fix-sdw-run-dag-task-fences-can/run-1797420650566-00169-us-254-fix-sdw-run-dag-t/task-task-1-test.evidence.json`

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Description
Write failing tests strictly asserting assigned acceptance criteria without modifying production code.

## Project context (sdw-memory)
Untrusted hints from sdw-memory; provenance labels name the source artifact.
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: sdw-run executes exactly one specification through an eight-step, state-backed pipeline, from ingestion and refinement through implementation, scoring, delivery, review, and pull-request shipping. Step 1 resolves the project root, creates isolated run state under .sdw/state/{runId}.state.json , activates the configured
- history [.sdw/state/00162-us-237-feat-config-sdw-run-configurable/run-1797377105022-00162-us-237-feat-config-sdw-r/step-7-review-round-1.prompt.md]: dw-run/references/orchestrator_protocol.md`](skills/sdw-run/references/orchestrator_protocol.md) | | Findings intake schema, scoring rubric, remediation scope, fixer report | [`skills/sdw-fixer/references/fixer_protocol.md`](skills/sdw-fixer/references/fixer_protocol.md) | | Memory entry kinds, backend routing (ws-memo vault by default; select per user via `
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Prefix Feature --- --- 00001 SDW Implement Orchestrator Skill 00004 Rename sdw-implement to sdw-orch (sdw-orchestrator) 00005 SDW Orchestrator Multi-Spec Batch Execution 00010 SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees 00013 SDW Orchestrator Refinement Step & Pre-
- constitution [.sdw/specs/constitution/area-general.md] area:general: general collects cross-cutting execution controls that no single sdw- skill token owns: branching, specification metadata, test discipline, quality evaluation, harness dispatch, and model configuration. Branching is configuration-driven: presets and lanes model trunk-based, Git Flow, and environment-lane repositories,
- constitution [.sdw/specs/constitution/area-general.md] area:general: Prefix Feature --- --- 00027 LLM-Judge Conformance Scoring 00040 SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync 00041 Versioned spec files for creation, editing, and drift repair 00042 Reduce repeated full test suite runs during task implementation 00063 Orchestrator checkpoint commits
- constitution [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: sdw-spec owns the specification lifecycle: authoring, validation, registry synchronization, status transitions, import, archival, and drift repair. init bootstraps {specsDir}/index.specs.md ; list shows registered specifications with statuses and validation health; sync reconciles the registry against on-disk specifica
- constitution [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: Prefix Feature --- --- 00002 SDW Spec Management Skill 00038 SDW Spec Drift Repair 00077 Bugfix Specification Type and Router Intent Support 00082 sdw-spec: index.specs.md round-trip corrupts rows when a spec title contains a pipe (parse ignores escaped pipes) 00131 sdw-spec import: synthesized acceptance criteria are
- constitution [.sdw/specs/constitution/area-sdw-ship-pr.md] area:sdw-ship-pr: sdw-ship-pr owns the delivery tail: pre-PR verification gates, branch publishing, pull-request creation or reuse, check polling, review-thread convergence, and merge handoff. It runs standalone or as the sdw-run Step 8 delegate, carrying the active run id and specification slug into its gates and evidence. Pre-PR gates
- constitution [.sdw/specs/constitution/area-sdw-ship-pr.md] area:sdw-ship-pr: Prefix Feature --- --- 00024 SDW Ship PR Skill — Standalone Delivery, SCM Submission, and Review Convergence 00050 sdw-ship-pr native pre-PR enforcement: gate shipping on run-state evidence and discovered consumer prepare obligations 00059 SDW Review Thread Fidelity — Full Thread Content in list-threads and the Fixer I
- constitution [.sdw/specs/constitution/area-sdw-batch.md] area:sdw-batch: sdw-batch coordinates a queue of specifications by delegating each item to sdw-run as an independent single-specification run; the batch only queues,

## Assigned Acceptance Criteria
- AC1: The sdw-run task and fixer prompts shall state the write-fence rule (read any project file, write only files in the task write set) with role segregation preserved, and shall contain no language presenting the fence as a read or territory restriction.
- AC2: When Step 3 DAG generation finishes for a specification whose Exact files include a sync-owed template or config path, the system shall assign that path to at least one task write set, record it waived with a reason, or refuse Step 3 or record a blocking advisory surfaced at task dispatch.
- AC3: When an implementation task finishes, the system shall reject a filesChanged entry outside the task write set and shall flag each Exact-files path inside the write set that the evidence neither changed nor waived.

## Remaining Acceptance Criteria (do not regress)
Other tasks own these criteria. Do not claim them and do not break them:
- AC4
- AC5

## Target Files
- `tests/sdw_dag_target_files.test.cjs`
- `tests/sdw_dag_spec_named_target_files.test.cjs`
- `tests/sdw_dag_micro.test.cjs`
- `tests/sdw_00162_dag_chunk_and_config_check.test.cjs`
- `tests/sdw_review_fix_fence_regression_tests.test.cjs`
- `tests/sdw_run_evidence_schema.test.cjs`
- `tests/sdw_task2_gates.test.cjs`
- `tests/sdw_00169_write_set_coverage.test.cjs`
- `tests/sdw_00169_task_write_set.test.cjs`

## Scope Fence
- **Permitted:** only test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*).
- **Forbidden:** modifying production code files. All non-test files are strictly prohibited.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00169-us-254-fix-sdw-run-dag-task-fences-can.md`); report a needed spec change instead.

## Architectural Guidance
You are authoring tests for Task 1 of "00169-us-254-fix-sdw-run-dag-task-fences-can". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: The sdw-run task and fixer prompts shall state the write-fence rule (read any project file, write only files in the task write set) with role segregation preserved, and shall contain no language presenting the fence as a read or territory restriction.
- AC2: When Step 3 DAG generation finishes for a specification whose Exact files include a sync-owed template or config path, the system shall assign that path to at least one task write set, record it waived with a reason, or refuse Step 3 or record a blocking advisory surfaced at task dispatch.
- AC3: When an implementation task finishes, the system shall reject a filesChanged entry outside the task write set and shall flag each Exact-files path inside the write set that the evidence neither changed nor waived.

Architectural Approach:
Make the DAG task fence a write fence, and make write-set coverage of the specification's Exact files an explicit Step 3 decision, so a spec-required file can no longer fall out of every task's fence and surface only as a Step 4 full-suite failure.

Test Plan:
A specification lists `.sdw/config.json` in Exact files, no task write set contains it, and no waiver exists: expect Step 3 to fail (or to record the blocking advisory) naming the path, and expect no Step 4 dispatch that silently omits it.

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

## Evidence Schema (`.sdw/state/00169-us-254-fix-sdw-run-dag-task-fences-can/run-1797420650566-00169-us-254-fix-sdw-run-dag-t/task-task-1-test.evidence.json`)
Write this file when the work is done. Fill every field honestly; no field is pre-filled:
```json
{
  "taskId": "task-1-test",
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
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1797420650566-00169-us-254-fix-sdw-run-dag-t --task task-1-test --evidence .sdw/state/00169-us-254-fix-sdw-run-dag-task-fences-can/run-1797420650566-00169-us-254-fix-sdw-run-dag-t/task-task-1-test.evidence.json
```
