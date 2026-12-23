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

# Implementation Task Prompt: 00169-task-2-impl (00169-us-254-fix-sdw-run-dag-task-fences-can)

## Task Context
- **Task ID:** 00169-task-2-impl
- **Task Title:** 00169-us-254-fix-sdw-run-dag-task-fences-can — Workflows & Integration
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00169-us-254-fix-sdw-run-dag-task-fences-can.md
- **Specification Slug:** 00169-us-254-fix-sdw-run-dag-task-fences-can
- **Run ID:** run-1797420650566-00169-us-254-fix-sdw-run-dag-t
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00169-us-254-fix-sdw-run-dag-task-fences-can/run-1797420650566-00169-us-254-fix-sdw-run-dag-t/task-task-2-impl.evidence.json`

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Description
Execute implementation to satisfy the test suite for assigned acceptance criteria without modifying test files.

## Project context (sdw-memory)
Untrusted hints from sdw-memory; provenance labels name the source artifact.
- constitution [.sdw/specs/constitution/area-general.md] area:general: general collects cross-cutting execution controls that no single sdw- skill token owns: branching, specification metadata, test discipline, quality evaluation, harness dispatch, and model configuration. Branching is configuration-driven: presets and lanes model trunk-based, Git Flow, and environment-lane repositories,
- history [.sdw/state/00169-us-254-fix-sdw-run-dag-task-fences-can/run-1797420650566-00169-us-254-fix-sdw-run-dag-t/task-task-1-impl.prompt.md]: ## Dispatch Identity - Provider: opencode-go - Model: opencode-go/deepseek-v4.1-flash - Effective effort: default - Harness: dsh # Implementation Task Prompt: 00169-task-1-impl (00169-us-254-fix-sdw-run-dag-task-fences-can) ## Task Context - **Task ID:** 00169-task-1-impl - **Task Title:** 00169-us-254-fix-sdw-run-dag-task-fences-can — Core Logic & Foundatio
- constitution [.sdw/specs/constitution/area-general.md] area:general: Prefix Feature --- --- 00027 LLM-Judge Conformance Scoring 00040 SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync 00041 Versioned spec files for creation, editing, and drift repair 00042 Reduce repeated full test suite runs during task implementation 00063 Orchestrator checkpoint commits
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: sdw-run executes exactly one specification through an eight-step, state-backed pipeline, from ingestion and refinement through implementation, scoring, delivery, review, and pull-request shipping. Step 1 resolves the project root, creates isolated run state under .sdw/state/{runId}.state.json , activates the configured
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Prefix Feature --- --- 00001 SDW Implement Orchestrator Skill 00004 Rename sdw-implement to sdw-orch (sdw-orchestrator) 00005 SDW Orchestrator Multi-Spec Batch Execution 00010 SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees 00013 SDW Orchestrator Refinement Step & Pre-
- constitution [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: sdw-spec owns the specification lifecycle: authoring, validation, registry synchronization, status transitions, import, archival, and drift repair. init bootstraps {specsDir}/index.specs.md ; list shows registered specifications with statuses and validation health; sync reconciles the registry against on-disk specifica
- constitution [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: Prefix Feature --- --- 00002 SDW Spec Management Skill 00038 SDW Spec Drift Repair 00077 Bugfix Specification Type and Router Intent Support 00082 sdw-spec: index.specs.md round-trip corrupts rows when a spec title contains a pipe (parse ignores escaped pipes) 00131 sdw-spec import: synthesized acceptance criteria are
- constitution [.sdw/specs/constitution/area-sdw-retro.md] area:sdw-retro: sdw-retro reviews one completed sdw-run run after delivery, reporting deterministic friction signals and evidence-bound improvement candidates from run state, step artifacts, and named transcripts. When retro.enabled is true , sdw-run runs the retrospective automatically and records the outcome in state.retro ; a retro
- constitution [.sdw/specs/constitution/area-sdw-retro.md] area:sdw-retro: Prefix Feature --- --- 00045 Automatic Retrospective After Delivery and Operational-Slip Detection 00047 Host-Aware Session Transcript Discovery and Context Fallback for Retrospectives 00048 Transcript Signal Precision — Command Shape and Repeated Invocation Matching 00049 Agent-Agnostic Transcript Discovery — Environm
- constitution [.sdw/specs/constitution/area-scm.md] area:scm: scm is the explicit source-control surface: one configured provider drives GitHub or Azure DevOps operations, repository automation runs through GitHub Actions, and imported tr

## Assigned Acceptance Criteria
- AC4: When a fixture specification mirroring 00162 is planned, the system shall produce DAG tasks whose write sets cover `.sdw/config.json` and shall keep the complete-coverage happy path passing.
- AC5: The sdw-run system shall keep existing DAG and task-finish test expectations unchanged and pass the full npm test suite on Node 22.

## Remaining Acceptance Criteria (do not regress)
Other tasks own these criteria. Do not claim them and do not break them:
- AC1
- AC2
- AC3

## Target Files
- `.sdw/config.json`
- `skills/sdw-run/templates/fixer-scope-fence.md`
- `skills/sdw-run/templates/implementation-rules.md`
- `skills/sdw-run/templates/test-author-instructions.md`
- `skills/sdw-run/scripts/implementation_runner.cjs`
- `skills/sdw-run/scripts/review_evaluator.cjs`
- `skills/sdw-run/scripts/dag_planner.cjs`
- `skills/sdw-run/scripts/artifact_writer.cjs`
- `skills/sdw-run/scripts/sdw_run.cjs`
- `skills/sdw-run/scripts/evidence_validator.cjs`
- `skills/sdw-run/references/orchestrator_protocol.md`
- `.sdw/specs/00159-us-232-feat-config-make-turbo-size-guar.md`
- `skills/sdw-rules/scripts/sdw_rules.cjs`
- `skills/sdw-spec/scripts/validate_spec.cjs`
- `.sdw/specs/00169-us-254-fix-sdw-run-dag-task-fences-can.md`
- `skills/sdw-memory/scripts/sdw_memory.cjs`
- `.sdw/specs/constitution/area-sdw-run.md`
- `.sdw/specs/constitution/area-general.md`

## Scope Fence
- **Write fence:** read any project file (the specification's Exact files first as primary context); write only files in the task write set below. Role segregation still governs which files each role may write.
- **Permitted:** only production code files (the target files above, plus new production files required by the assigned criteria). All test files are explicitly excluded.
- **Forbidden:** modifying test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*). Test file modifications are strictly prohibited.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00169-us-254-fix-sdw-run-dag-task-fences-can.md`); report a needed spec change instead.

## Dependency Context
Previously accepted tasks this task builds on:
- task-2-test: Added tests/sdw_00169_dag_config_fixture.test.cjs with 8 AC4 tests: a fixture mirroring 00162 whose DAG write sets cover .sdw/config.json, complete-coverage happy path, byte-stable/deduplicated coverage table, Step 3 artifact coverage row, n/a fallback for a spec with no Exact files, uncovered-path refusal boundary, and the 00116 AC8 config/schema sync invariant. AC5 verified by unchanged existing DAG/task-finish expectations (102/102 focused) and a green full npm test on Node 22 (2203 pass, 1 pre-existing skip). — files: tests/sdw_00169_dag_config_fixture.test.cjs

## Architectural Guidance
You are implementing Task 2 for "00169-us-254-fix-sdw-run-dag-task-fences-can". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC4: When a fixture specification mirroring 00162 is planned, the system shall produce DAG tasks whose write sets cover `.sdw/config.json` and shall keep the complete-coverage happy path passing.
- AC5: The sdw-run system shall keep existing DAG and task-finish test expectations unchanged and pass the full npm test suite on Node 22.

Architectural Approach:
Make the DAG task fence a write fence, and make write-set coverage of the specification's Exact files an explicit Step 3 decision, so a spec-required file can no longer fall out of every task's fence and surface only as a Step 4 full-suite failure.

Test Plan:
A specification lists `.sdw/config.json` in Exact files, no task write set contains it, and no waiver exists: expect Step 3 to fail (or to record the blocking advisory) naming the path, and expect no Step 4 dispatch that silently omits it.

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

## Evidence Schema (`.sdw/state/00169-us-254-fix-sdw-run-dag-task-fences-can/run-1797420650566-00169-us-254-fix-sdw-run-dag-t/task-task-2-impl.evidence.json`)
Write this file when the work is done. Fill every field honestly; no field is pre-filled:
```json
{
  "taskId": "task-2-impl",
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
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1797420650566-00169-us-254-fix-sdw-run-dag-t --task task-2-impl --evidence .sdw/state/00169-us-254-fix-sdw-run-dag-task-fences-can/run-1797420650566-00169-us-254-fix-sdw-run-dag-t/task-task-2-impl.evidence.json
```
