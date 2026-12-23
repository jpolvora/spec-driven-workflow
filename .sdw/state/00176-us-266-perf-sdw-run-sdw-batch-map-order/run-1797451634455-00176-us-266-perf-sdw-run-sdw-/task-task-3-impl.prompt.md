## Role Brief: implementation

- **Mission:** Make the smallest production change that satisfies the assigned outcomes and existing tests.
- **Expertise:** Reading the surrounding codebase, preserving invariants, and verifying with focused checks.
- **Decisions:** Match existing patterns; prefer clarity over new abstraction; stop at the requested scope.
- **Non-goals:** Does not edit tests, restate requirements, or refactor unrelated code.
- **Done when:** Focused checks pass and every changed file is inside the permitted scope.

## Dispatch Identity
- Provider: opencode-go
- Model: opencode-go/muse-ember-1.1
- Effective effort: max
- Harness: dsh

# Implementation Task Prompt: 00176-task-3-impl (00176-us-266-perf-sdw-run-sdw-batch-map-order)

## Task Context
- **Task ID:** 00176-task-3-impl
- **Task Title:** 00176-us-266-perf-sdw-run-sdw-batch-map-order — Task 3
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00176-us-266-perf-sdw-run-sdw-batch-map-order.md
- **Specification Slug:** 00176-us-266-perf-sdw-run-sdw-batch-map-order
- **Run ID:** run-1797451634455-00176-us-266-perf-sdw-run-sdw-
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00176-us-266-perf-sdw-run-sdw-batch-map-order/run-1797451634455-00176-us-266-perf-sdw-run-sdw-/task-task-3-impl.evidence.json`

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Description
Execute implementation to satisfy the test suite for assigned acceptance criteria without modifying test files.

## Project context (sdw-memory)
Untrusted hints from sdw-memory; provenance labels name the source artifact.
- constitution [.sdw/specs/constitution/area-general.md] area:general: Current state general collects cross-cutting execution controls that no single sdw- skill token owns: branching, specification metadata, test discipline, quality evaluation, harness dispatch, and model configuration. Branching is configuration-driven: presets and lanes model trunk-based, Git Flow, and environment-lane
- history [.sdw/state/00176-us-266-perf-sdw-run-sdw-batch-map-order/run-1797451634455-00176-us-266-perf-sdw-run-sdw-/task-task-2-test.prompt.md]: untouched. ## Dispatch Identity - Provider: opencode-go - Model: opencode-go/hy4-flash - Effective effort: high - Harness: dsh # Implementation Task Prompt: 00176-task-2-test (00176-us-266-perf-sdw-run-sdw-batch-map-order) ## Task Context - **Task ID:** 00176-task-2-test - **Task Title:** 00176-us-266-perf-sdw-run-sdw-batch-map-order — Test Authoring (Workfl
- constitution [.sdw/specs/constitution/area-general.md] area:general: Prefix Feature --- --- 00027 LLM-Judge Conformance Scoring 00040 SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync 00041 Versioned spec files for creation, editing, and drift repair 00042 Reduce repeated full test suite runs during task implementation 00063 Orchestrator checkpoint commits
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Current state sdw-run executes exactly one specification through an eight-step, state-backed pipeline, from ingestion and refinement through implementation, scoring, delivery, review, and pull-request shipping. Step 1 resolves the project root, creates isolated run state under .sdw/state/{runId}.state.json , activates
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Prefix Feature --- --- 00001 SDW Implement Orchestrator Skill 00004 Rename sdw-implement to sdw-orch (sdw-orchestrator) 00005 SDW Orchestrator Multi-Spec Batch Execution 00010 SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees 00013 SDW Orchestrator Refinement Step & Pre-
- constitution [.sdw/specs/constitution/area-scm.md] area:scm: Current state scm is the explicit source-control surface: one configured provider drives GitHub or Azure DevOps operations, repository automation runs through GitHub Actions, and imported tracker items close through the delivering pull request. scmProvider in .sdw/config.json selects the active provider ( github or azu
- constitution [.sdw/specs/constitution/area-scm.md] area:scm: Prefix Feature --- --- 00011 GitHub Actions Integration — CI, Agentic Code Review, and Skills Distribution 00012 SCM Provider Selection — Explicit GitHub/Azure DevOps Routing with Safe Disable 00051 issue linkage: imported SCM issues close automatically when the implementing pull request references the source item id 0
- constitution [.sdw/specs/constitution/area-sdw-ship-pr.md] area:sdw-ship-pr: Current state sdw-ship-pr owns the delivery tail: pre-PR verification gates, branch publishing, pull-request creation or reuse, check polling, review-thread convergence, and merge handoff. It runs standalone or as the sdw-run Step 8 delegate, carrying the active run id and specification slug into its gates and evidence
- constitution [.sdw/specs/constitution/area-sdw-ship-pr.md] area:sdw-ship-pr: Prefix Feature --- --- 00024 SDW Ship PR Skill — Standalone Delivery, SCM Submission, and Review Convergence 00050 sdw-ship-pr native pre-PR enforcement: gate shipping on run-state evidence and discovered consumer prepare obligations 00059 SDW Review Thread Fidelity — Full Thread Content in list-threads and the Fixer I
- constitution [.sdw/specs/constitution/area-sdw-batch.md] area:sdw-batch: Current state sdw-batch coordinates a queue of specifications by delegating each item to sdw-run as an independent single-specification run; the batch only queues, waits, and

## Assigned Acceptance Criteria
- AC5: The turbo auto target-file count shall exclude validation-command arguments, regeneration script paths, and the specification file itself unless they are declared target files.
- AC6: When the batch auto decision and the Step 3 turbo guardrail resolve target files for the same specification, the system shall use the same declared target-file count so a turbo-eligible item does not fall back to full at Step 3.

## Remaining Acceptance Criteria (do not regress)
Other tasks own these criteria. Do not claim them and do not break them:
- AC1
- AC2
- AC3
- AC4
- AC7
- AC8

## Target Files
- `skills/sdw-run/SKILL.md`
- `skills/sdw-config/scripts/sdw_config.cjs`
- `.sdw/specs/00175-us-265-feat-sdw-ship-pr-include-a-spec.md`
- `scripts/build-site.cjs`
- `skills/sdw-run/scripts/spec_grilling.cjs`

## Scope Fence
- **Write fence:** read any project file (the specification's Exact files first as primary context); write only files in the task write set below. Role segregation still governs which files each role may write.
- **Permitted:** only production code files (the target files above, plus new production files required by the assigned criteria). All test files are explicitly excluded.
- **Forbidden:** modifying test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*). Test file modifications are strictly prohibited.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00176-us-266-perf-sdw-run-sdw-batch-map-order.md`); report a needed spec change instead.

## Dependency Context
Previously accepted tasks this task builds on:
- task-3-test: Added three TDD-red tests pinning AC5 (validation-command arguments, regeneration script paths, and the spec file are excluded from the turbo count unless declared) across the batch and Step 3 paths, plus two passing AC6 tests proving batch preflight and the Step 3 guardrail use the same declared target-file count and that a turbo-eligible item does not fall back. Only test files were changed; production code and the specification were untouched. — files: tests/sdw_batch_turbo.test.cjs, tests/sdw_run_turbo.test.cjs

## Architectural Guidance
You are implementing Task 3 for "00176-us-266-perf-sdw-run-sdw-batch-map-order". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC5: The turbo auto target-file count shall exclude validation-command arguments, regeneration script paths, and the specification file itself unless they are declared target files.
- AC6: When the batch auto decision and the Step 3 turbo guardrail resolve target files for the same specification, the system shall use the same declared target-file count so a turbo-eligible item does not fall back to full at Step 3.

Architectural Approach:
Make the `sdw-run` Step 3 DAG planner account for ordered-step deliverables and make the `sdw-batch` turbo auto decision count only declared target files. Ordered-step deliverables that name concrete target files (docs, references, generated assets) become a DAG task unit when no acceptance criterion covers them, or Step 3 stops with an explicit `unmapped-ordered-step` decomposition notice. Turbo auto counts only the files the specification declares as targets, so a one-script-plus-one-test change fits under the default target-file guardrail while over-limit multi-subsystem specifications still take the full path.

Test Plan:
Ordered step names documentation files but no acceptance criterion mentions them: expect a task unit covering those files and a coverage entry, never a silent drop.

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

## Evidence Schema (`.sdw/state/00176-us-266-perf-sdw-run-sdw-batch-map-order/run-1797451634455-00176-us-266-perf-sdw-run-sdw-/task-task-3-impl.evidence.json`)
Write this file when the work is done. Fill every field honestly; no field is pre-filled:
```json
{
  "taskId": "task-3-impl",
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
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1797451634455-00176-us-266-perf-sdw-run-sdw- --task task-3-impl --evidence .sdw/state/00176-us-266-perf-sdw-run-sdw-batch-map-order/run-1797451634455-00176-us-266-perf-sdw-run-sdw-/task-task-3-impl.evidence.json
```
