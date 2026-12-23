## Role Brief: implementation

- **Mission:** Make the smallest production change that satisfies the assigned outcomes and existing tests.
- **Expertise:** Reading the surrounding codebase, preserving invariants, and verifying with focused checks.
- **Decisions:** Match existing patterns; prefer clarity over new abstraction; stop at the requested scope.
- **Non-goals:** Does not edit tests, restate requirements, or refactor unrelated code.
- **Done when:** Focused checks pass and every changed file is inside the permitted scope.

## Dispatch Identity
- Provider: opencode-go
- Model: opencode-go/hy4-flash
- Effective effort: default
- Harness: opencode

# Implementation Task Prompt: 00186-task-1-impl (00186-us-293-fix-sdw-run-turbo-target-file-re)

## Task Context
- **Task ID:** 00186-task-1-impl
- **Task Title:** Implement 00186-us-293-fix-sdw-run-turbo-target-file-re
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00186-us-293-fix-sdw-run-turbo-target-file-re.md
- **Specification Slug:** 00186-us-293-fix-sdw-run-turbo-target-file-re
- **Run ID:** run-1797541348059-00186-us-293-fix-sdw-run-turbo
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00186-us-293-fix-sdw-run-turbo-target-file-re/run-1797541348059-00186-us-293-fix-sdw-run-turbo/task-task-1-impl.evidence.json`

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Description
Execute implementation to satisfy the test suite for assigned acceptance criteria without modifying test files.

## Project context (sdw-memory)
Untrusted hints from sdw-memory; provenance labels name the source artifact.
- constitution [.sdw/specs/constitution/area-general.md] area:general: Current state general collects cross-cutting execution controls that no single sdw- skill token owns: branching, specification metadata, test discipline, quality evaluation, harness dispatch, and model configuration. Branching is configuration-driven: presets and lanes model trunk-based, Git Flow, and environment-lane
- history [.sdw/state/00169-us-254-fix-sdw-run-dag-task-fences-can/run-1797420650566-00169-us-254-fix-sdw-run-dag-t/task-task-1-impl.prompt.md]: opencode-go - Model: opencode-go/deepseek-v4.1-flash - Effective effort: default - Harness: dsh # Implementation Task Prompt: 00169-task-1-impl (00169-us-254-fix-sdw-run-dag-task-fences-can) ## Task Context - **Task ID:** 00169-task-1-impl - **Task Title:** 00169-us-254-fix-sdw-run-dag-task-fences-can — Core Logic & Foundation - **Specification:** /home/jone
- constitution [.sdw/specs/constitution/area-general.md] area:general: Prefix Feature --- --- 00027 LLM-Judge Conformance Scoring 00040 SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync 00041 Versioned spec files for creation, editing, and drift repair 00042 Reduce repeated full test suite runs during task implementation 00063 Orchestrator checkpoint commits
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Current state sdw-run executes exactly one specification through an eight-step, state-backed pipeline, from ingestion and refinement through implementation, scoring, delivery, review, and pull-request shipping. Step 1 resolves the project root, creates isolated run state under .sdw/state/{runId}.state.json , activates
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Prefix Feature --- --- 00001 SDW Implement Orchestrator Skill 00004 Rename sdw-implement to sdw-orch (sdw-orchestrator) 00005 SDW Orchestrator Multi-Spec Batch Execution 00010 SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees 00013 SDW Orchestrator Refinement Step & Pre-
- constitution [.sdw/specs/constitution/area-sdw-batch.md] area:sdw-batch: Current state sdw-batch coordinates a queue of specifications by delegating each item to sdw-run as an independent single-specification run; the batch only queues, waits, and records outcomes. run <specPath...> validates every specification path before creating anything, then writes the queue manifest at .sdw/state/bat
- constitution [.sdw/specs/constitution/area-sdw-batch.md] area:sdw-batch: Prefix Feature --- --- 00039 SDW Batch Skill — Multi-Spec Queue Delegating to Single sdw-orch Runs 00046 Unattended Batch Retro Follow-Up — Queued Specs From Retrospective Candidates 00095 fix: sdw-batch shall await pull-request convergence and merge before starting the next queued spec 00107 Retro RETRO-001: sdw-batch
- constitution [.sdw/specs/constitution/area-sdw-retro.md] area:sdw-retro: Current state sdw-retro reviews one completed sdw-run run after delivery, reporting deterministic friction signals and evidence-bound improvement candidates from run state, step artifacts, and named transcripts. When retro.enabled is true , sdw-run runs the retrospective automatically and records the outcome in state.r
- constitution [.sdw/specs/constitution/area-sdw-retro.md] area:sdw-retro: Prefix Feature --- --- 00045 Automatic Retrospective After Delivery and Operational-Slip Detection 00047 Host-Aware Session Transcript Discovery and Context Fallback for Retrospectives 00048 Transcript Signal Precision — Command Shape and Repeated Invocation Matching 00049 Agent-Agnostic Transcript Discovery — Environm
- constitution [.sdw/specs/constitution/area-scm.md] area:scm: Current state scm is the explicit source-control surface: one configured provider drives GitHub or Azure DevOps operations, repository automation runs through GitHub Action

## Assigned Acceptance Criteria
- AC1: When a turbo specification declares files in its Exact files and symbols list, the system shall include every declared file in the synthetic task `targetFiles` write set.
- AC2: When turbo evidence changes only files inside the corrected write set, the system shall accept the task finish without any host correction of run state.
- AC3: When a turbo specification declares no Exact files, the system shall resolve target files exactly as it does today.
- AC4: When batch preflight counts declared targets for a specification, the system shall report the same count Step 3 records for the turbo guardrail.

## Target Files
- `.sdw/config.json`
- `skills/sdw-run/scripts/dag_planner.cjs`
- `skills/sdw-run/scripts/sdw_run.cjs`
- `skills/sdw-run/references/orchestrator_protocol.md`
- `skills/sdw-spec/scripts/validate_spec.cjs`

## Scope Fence
- **Write fence:** read any project file (the specification's Exact files first as primary context); write only files in the task write set below. Role segregation still governs which files each role may write.
- **Permitted:** only production code files (the target files above, plus new production files required by the assigned criteria). All test files are explicitly excluded.
- **Forbidden:** modifying test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*). Test file modifications are strictly prohibited.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00186-us-293-fix-sdw-run-turbo-target-file-re.md`); report a needed spec change instead.

## Dependency Context
Previously accepted tasks this task builds on:
- task-1-test: Authored four TDD-red assertions plus regression pins across the two declared test files. AC1/AC2/AC4 fail for the intended reason: canonical '### Exact files and symbols' heading declarations are invisible to dagPlanner.extractExactFiles, so turbo targetFiles, task-finish evidence, and the batch/Step 3 count all see only the single AC-prose path. AC3 and the undeclared-file write-set rejection stay green. No production or non-test file was modified. — files: tests/sdw_run_turbo.test.cjs, tests/sdw_run_runtime.test.cjs

## Architectural Guidance
You are implementing the feature "00186-us-293-fix-sdw-run-turbo-target-file-re". Satisfy the existing test suite for the following acceptance criteria without modifying test files:
- AC1: When a turbo specification declares files in its Exact files and symbols list, the system shall include every declared file in the synthetic task `targetFiles` write set.
- AC2: When turbo evidence changes only files inside the corrected write set, the system shall accept the task finish without any host correction of run state.
- AC3: When a turbo specification declares no Exact files, the system shall resolve target files exactly as it does today.
- AC4: When batch preflight counts declared targets for a specification, the system shall report the same count Step 3 records for the turbo guardrail.

Architectural Approach:
A turbo task shall treat every file its specification declares under Exact files and symbols as a declared target, so the task write set and the turbo guardrail count match the files the specification actually names.

Test Plan:
Specification declares Exact files but the worker edits an undeclared production file: expect the existing write-set rejection naming that file.

## Implementation Instructions
Satisfy the existing test suite. Modifying test files is strictly prohibited.

## Invariant Sweep (sdw-rules)
Before coding, run a mandatory invariant sweep: grep the repository (including other skills) for producers and consumers of every touched field/symbol, sibling writers of shared state files, and ordering metadata that selection logic depends on. Cover legacy-data handling when persisted formats change.
When the change alters general inference, mapping, parsing, or classification logic, run a differential/corpus check over in-repo fixtures/specs and report the diff count.
Your evidence `summary` must list invariants considered and sibling writers checked (and the differential diff count when applicable).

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
- Modifying test files is strictly prohibited. Test suite assertions must not be weakened or altered.
- Do not write run state, prompt files, or the specification.
- Do not record a test you did not execute.
- Do not report `status: "success"` while any assigned criterion is unmet.

## Evidence Schema (`.sdw/state/00186-us-293-fix-sdw-run-turbo-target-file-re/run-1797541348059-00186-us-293-fix-sdw-run-turbo/task-task-1-impl.evidence.json`)
Write this file when the work is done. Fill every field honestly; no field is pre-filled:
```json
{
  "taskId": "task-1-impl",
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
- `summary`: one or two sentences describing what changed; the summary must also list invariants considered and sibling writers checked (and the differential diff count when applicable).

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
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1797541348059-00186-us-293-fix-sdw-run-turbo --task task-1-impl --evidence .sdw/state/00186-us-293-fix-sdw-run-turbo-target-file-re/run-1797541348059-00186-us-293-fix-sdw-run-turbo/task-task-1-impl.evidence.json
```
