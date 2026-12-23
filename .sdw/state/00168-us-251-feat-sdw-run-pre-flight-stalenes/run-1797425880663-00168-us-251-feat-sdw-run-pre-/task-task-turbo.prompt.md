## Role Brief: implementation

- **Mission:** Make the smallest production change that satisfies the assigned outcomes and existing tests.
- **Expertise:** Reading the surrounding codebase, preserving invariants, and verifying with focused checks.
- **Decisions:** Match existing patterns; prefer clarity over new abstraction; stop at the requested scope.
- **Non-goals:** Does not edit tests, restate requirements, or refactor unrelated code.
- **Done when:** Focused checks pass and every changed file is inside the permitted scope.

## Dispatch Identity
- Provider: opencode-go
- Model: opencode-go/deepseek-v4.1-flash
- Effective effort: default
- Harness: dsh

# Implementation Task Prompt: 00168-task-turbo (00168-us-251-feat-sdw-run-pre-flight-stalenes)

## Task Context
- **Task ID:** 00168-task-turbo
- **Task Title:** Turbo: 00168-us-251-feat-sdw-run-pre-flight-stalenes
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00168-us-251-feat-sdw-run-pre-flight-stalenes.md
- **Specification Slug:** 00168-us-251-feat-sdw-run-pre-flight-stalenes
- **Run ID:** run-1797425880663-00168-us-251-feat-sdw-run-pre-
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00168-us-251-feat-sdw-run-pre-flight-stalenes/run-1797425880663-00168-us-251-feat-sdw-run-pre-/task-task-turbo.evidence.json`

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Description
Implement the whole specification in one task (turbo short path: DAG decomposition skipped). Map every acceptance criterion in evidence acEvidence to an existing project-relative file.

## Project context (sdw-memory)
Untrusted hints from sdw-memory; provenance labels name the source artifact.
- constitution [.sdw/specs/constitution/area-general.md] area:general: general collects cross-cutting execution controls that no single sdw- skill token owns: branching, specification metadata, test discipline, quality evaluation, harness dispatch, and model configuration. Branching is configuration-driven: presets and lanes model trunk-based, Git Flow, and environment-lane repositories,
- history [.sdw/state/00169-us-254-fix-sdw-run-dag-task-fences-can/run-1797420650566-00169-us-254-fix-sdw-run-dag-t/step-7-review-round-1.prompt.md]: x(sdw-run,sdw-rules): gate review-fix commits on verification; doctor must scan product-skill purity | completed | medium | github | 2026-12-15 | PASS | - | | 00168 | 00168-us-251-feat-sdw-run-pre-flight-stalenes | feat(sdw-run): pre-flight staleness gate (block normal runs on registry-completed; Step 2 already-satisfied advisory) | pending | medium | github
- constitution [.sdw/specs/constitution/area-general.md] area:general: Prefix Feature --- --- 00027 LLM-Judge Conformance Scoring 00040 SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync 00041 Versioned spec files for creation, editing, and drift repair 00042 Reduce repeated full test suite runs during task implementation 00063 Orchestrator checkpoint commits
- constitution [.sdw/specs/constitution/area-sdw-batch.md] area:sdw-batch: sdw-batch coordinates a queue of specifications by delegating each item to sdw-run as an independent single-specification run; the batch only queues, waits, and records outcomes. run <specPath...> validates every specification path before creating anything, then writes the queue manifest at .sdw/state/batch-{batchId}.j
- constitution [.sdw/specs/constitution/area-sdw-batch.md] area:sdw-batch: Prefix Feature --- --- 00039 SDW Batch Skill — Multi-Spec Queue Delegating to Single sdw-orch Runs 00046 Unattended Batch Retro Follow-Up — Queued Specs From Retrospective Candidates 00095 fix: sdw-batch shall await pull-request convergence and merge before starting the next queued spec 00107 Retro RETRO-001: sdw-batch
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: sdw-run executes exactly one specification through an eight-step, state-backed pipeline, from ingestion and refinement through implementation, scoring, delivery, review, and pull-request shipping. Step 1 resolves the project root, creates isolated run state under .sdw/state/{runId}.state.json , activates the configured
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Prefix Feature --- --- 00001 SDW Implement Orchestrator Skill 00004 Rename sdw-implement to sdw-orch (sdw-orchestrator) 00005 SDW Orchestrator Multi-Spec Batch Execution 00010 SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees 00013 SDW Orchestrator Refinement Step & Pre-
- constitution [.sdw/specs/constitution/area-scm.md] area:scm: scm is the explicit source-control surface: one configured provider drives GitHub or Azure DevOps operations, repository automation runs through GitHub Actions, and imported tracker items close through the delivering pull request. scmProvider in .sdw/config.json selects the active provider ( github or azure-devops ); n
- constitution [.sdw/specs/constitution/area-scm.md] area:scm: Prefix Feature --- --- 00011 GitHub Actions Integration — CI, Agentic Code Review, and Skills Distribution 00012 SCM Provider Selection — Explicit GitHub/Azure DevOps Routing with Safe Disable 00051 issue linkage: imported SCM issues close automatically when the implementing pull request references the source item id 0
- constitution [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: sdw-spec owns the specification lifecycle: authoring, validation, registry synchronization, status transitions, import, archival, and drift repair. init bootstraps {specsDir}/index

## Assigned Acceptance Criteria
- AC1: When a specification is recorded completed in index.specs.md, the sdw-run command shall refuse before blueprint generation with an error naming --second-pass and --force as remedies.
- AC2: If the run detects prior delivery for the same slug or frontmatter id and source while index.specs.md still records the specification pending, then the sdw-run command shall exit with a structured already-implemented outcome naming the delivering specification and run instead of starting implementation.
- AC3: Where --force or --second-pass is passed on a specification recorded completed, the sdw-run command shall proceed under that flag's existing contract (forced reason recorded in run state for --force), and shall keep archived specifications' current refusal and override behavior.
- AC4: When a batch-delegated run exits with the already-implemented outcome, the sdw-batch command shall mark the queue item already_implemented with a skip reason naming the delivering specification and continue with the next item in the same invocation without pausing or halting, while registry-completed items stay skipped and genuine failures keep their pause/halt behavior.
- AC5: While a constitution delivered-feature hint matches a pending specification at Step 2, the sdw-run command shall record an advisory naming each signal in console output, the Step 2 artifact, and run state.
- AC6: While no already-satisfied signal fires at Step 2, the sdw-run command shall emit no advisory and keep dispatch prompts byte-identical to the hint-free shape.
- AC7: The Step 2 advisory shall never block, pause, or change the exit code of a run.
- AC8: The sdw-run and sdw-batch registry, outcome, continuation, and skip regression tests and the full npm test suite shall pass on Node 22.

## Target Files
- `skills/sdw-run/scripts/sdw_run.cjs`
- `skills/sdw-batch/scripts/batch_queue.cjs`
- `skills/sdw-run/scripts/dag_planner.cjs`
- `skills/sdw-spec/scripts/spec_creator.cjs`
- `skills/sdw-batch/references/batch_protocol.md`
- `skills/sdw-run/references/orchestrator_protocol.md`
- `skills/sdw-spec/scripts/validate_spec.cjs`
- `.sdw/specs/00168-us-251-feat-sdw-run-pre-flight-stalenes.md`
- `skills/sdw-rules/scripts/sdw_rules.cjs`
- `.sdw/specs/constitution/area-general.md`

## Scope Fence
- **Write fence:** read any project file (the specification's Exact files first as primary context); write only files in the task write set below. Role segregation still governs which files each role may write.
- **Permitted:** the target files above, plus new files required by the assigned criteria.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00168-us-251-feat-sdw-run-pre-flight-stalenes.md`); report a needed spec change instead.

## Architectural Guidance
You are implementing the feature "00168-us-251-feat-sdw-run-pre-flight-stalenes" in turbo mode. Satisfy every acceptance criterion:
- AC1: When a specification is recorded completed in index.specs.md, the sdw-run command shall refuse before blueprint generation with an error naming --second-pass and --force as remedies.
- AC2: If the run detects prior delivery for the same slug or frontmatter id and source while index.specs.md still records the specification pending, then the sdw-run command shall exit with a structured already-implemented outcome naming the delivering specification and run instead of starting implementation.
- AC3: Where --force or --second-pass is passed on a specification recorded completed, the sdw-run command shall proceed under that flag's existing contract (forced reason recorded in run state for --force), and shall keep archived specifications' current refusal and override behavior.
- AC4: When a batch-delegated run exits with the already-implemented outcome, the sdw-batch command shall mark the queue item already_implemented with a skip reason naming the delivering specification and continue with the next item in the same invocation without pausing or halting, while registry-completed items stay skipped and genuine failures keep their pause/halt behavior.
- AC5: While a constitution delivered-feature hint matches a pending specification at Step 2, the sdw-run command shall record an advisory naming each signal in console output, the Step 2 artifact, and run state.
- AC6: While no already-satisfied signal fires at Step 2, the sdw-run command shall emit no advisory and keep dispatch prompts byte-identical to the hint-free shape.
- AC7: The Step 2 advisory shall never block, pause, or change the exit code of a run.
- AC8: The sdw-run and sdw-batch registry, outcome, continuation, and skip regression tests and the full npm test suite shall pass on Node 22.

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
- Do not write run state, prompt files, or the specification.
- Do not record a test you did not execute.
- Do not report `status: "success"` while any assigned criterion is unmet.

## Evidence Schema (`.sdw/state/00168-us-251-feat-sdw-run-pre-flight-stalenes/run-1797425880663-00168-us-251-feat-sdw-run-pre-/task-task-turbo.evidence.json`)
Write this file when the work is done. Fill every field honestly; no field is pre-filled:
```json
{
  "taskId": "task-turbo",
  "status": "",
  "acIds": [],
  "filesChanged": [],
  "acEvidence": {
    "AC1": "<existing project-relative file>::<test name or line>",
    "AC2": "<existing project-relative file>::<test name or line>",
    "AC3": "<existing project-relative file>::<test name or line>",
    "AC4": "<existing project-relative file>::<test name or line>",
    "AC5": "<existing project-relative file>::<test name or line>",
    "AC6": "<existing project-relative file>::<test name or line>",
    "AC7": "<existing project-relative file>::<test name or line>",
    "AC8": "<existing project-relative file>::<test name or line>"
  },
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

Turbo evidence gate: `acEvidence` must map EVERY assigned acceptance criterion to a non-empty pointer naming an existing project-relative file, optionally suffixed with `::testName` or `:line` (for example `skills/example.cjs::my test`). A missing or unresolvable pointer rejects acceptance before the checkpoint commit and names the uncovered criteria.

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
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1797425880663-00168-us-251-feat-sdw-run-pre- --task task-turbo --evidence .sdw/state/00168-us-251-feat-sdw-run-pre-flight-stalenes/run-1797425880663-00168-us-251-feat-sdw-run-pre-/task-task-turbo.evidence.json
```
