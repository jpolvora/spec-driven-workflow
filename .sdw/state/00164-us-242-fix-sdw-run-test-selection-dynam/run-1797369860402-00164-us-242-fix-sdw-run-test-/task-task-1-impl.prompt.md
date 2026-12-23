# Implementation Task Prompt: 00164-task-1-impl (00164-us-242-fix-sdw-run-test-selection-dynam)

## Task Context
- **Task ID:** 00164-task-1-impl
- **Task Title:** Implement 00164-us-242-fix-sdw-run-test-selection-dynam
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00164-us-242-fix-sdw-run-test-selection-dynam.md
- **Specification Slug:** 00164-us-242-fix-sdw-run-test-selection-dynam
- **Run ID:** run-1797369860402-00164-us-242-fix-sdw-run-test-
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00164-us-242-fix-sdw-run-test-selection-dynam/run-1797369860402-00164-us-242-fix-sdw-run-test-/task-task-1-impl.evidence.json`

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Description
Execute implementation to satisfy the test suite for assigned acceptance criteria without modifying test files.

## Project context (sdw-memory)
Untrusted hints from sdw-memory; provenance labels name the source artifact.
- constitution [.sdw/specs/constitution/area-general.md] area:general: general collects cross-cutting execution controls that no single sdw- skill token owns: branching, specification metadata, test discipline, quality evaluation, harness dispatch, and model configuration. Branching is configuration-driven: presets and lanes model trunk-based, Git Flow, and environment-lane repositories,
- history [.sdw/state/00164-us-242-fix-sdw-run-test-selection-dynam/run-1797369860402-00164-us-242-fix-sdw-run-test-/task-task-1-test.prompt.md]: # Implementation Task Prompt: 00164-task-1-test (00164-us-242-fix-sdw-run-test-selection-dynam) ## Task Context - **Task ID:** 00164-task-1-test - **Task Title:** Author Tests for 00164-us-242-fix-sdw-run-test-selection-dynam - **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00164-us-242-fix-sdw-run-test-selection-dynam.md - **Specificat
- constitution [.sdw/specs/constitution/area-general.md] area:general: Prefix Feature --- --- 00027 LLM-Judge Conformance Scoring 00040 SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync 00041 Versioned spec files for creation, editing, and drift repair 00042 Reduce repeated full test suite runs during task implementation 00063 Orchestrator checkpoint commits
- constitution [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: sdw-spec owns the specification lifecycle: authoring, validation, registry synchronization, status transitions, import, archival, and drift repair. init bootstraps {specsDir}/index.specs.md ; list shows registered specifications with statuses and validation health; sync reconciles the registry against on-disk specifica
- constitution [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: Prefix Feature --- --- 00002 SDW Spec Management Skill 00038 SDW Spec Drift Repair 00077 Bugfix Specification Type and Router Intent Support 00082 sdw-spec: index.specs.md round-trip corrupts rows when a spec title contains a pipe (parse ignores escaped pipes) 00131 sdw-spec import: synthesized acceptance criteria are
- constitution [.sdw/specs/constitution/area-sdw-batch.md] area:sdw-batch: sdw-batch coordinates a queue of specifications by delegating each item to sdw-run as an independent single-specification run; the batch only queues, waits, and records outcomes. run <specPath...> validates every specification path before creating anything, then writes the queue manifest at .sdw/state/batch-{batchId}.j
- constitution [.sdw/specs/constitution/area-sdw-batch.md] area:sdw-batch: Prefix Feature --- --- 00039 SDW Batch Skill — Multi-Spec Queue Delegating to Single sdw-orch Runs 00046 Unattended Batch Retro Follow-Up — Queued Specs From Retrospective Candidates 00095 fix: sdw-batch shall await pull-request convergence and merge before starting the next queued spec 00107 Retro RETRO-001: sdw-batch
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: sdw-run executes exactly one specification through an eight-step, state-backed pipeline, from ingestion and refinement through implementation, scoring, delivery, review, and pull-request shipping. Step 1 resolves the project root, creates isolated run state under .sdw/state/{runId}.state.json , activates the configured
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Prefix Feature --- --- 00001 SDW Implement Orchestrator Skill 00004 Rename sdw-implement to sdw-orch (sdw-orchestrator) 00005 SDW Orchestrator Multi-Spec Batch Execution 00010 SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees 00013 SDW Orchestrator Refinement Step & Pre-
- constitution [.sdw/specs/constitution/area-scm.md] area:scm: scm is the explicit source-control surface: one configured provider drives GitHub or Azure DevOps operations, repository automation runs through GitHub Actions, and imported t

## Assigned Acceptance Criteria
- AC1: When a changed test file contains `require(` only inside string literals (including escaped-quote forms such as `require(\'fs\')`), the system shall select that test file with `mode: "affected"`, `fallbackReason: null`, and the file present in `selected`.
- AC2: When a fixture contains a genuine dynamic specifier in code (`require(variable)` or dynamic `import(variable)`), the system shall widen to the full suite with `fallbackReason: "shared-delta"`.
- AC3: While the existing affected-selection fixtures (direct, transitive, shared-delta, empty-selection, selection-too-broad, selector-error) are exercised, the system shall keep their recorded `fallbackReason` values.
- AC4: When the targeted 00152/00153 test files and the full `npm test` suite run on Node 22, the system shall report no test failures.

## Target Files
- `skills/sdw-run/scripts/test_selection.cjs`
- `skills/sdw-config/scripts/sdw_config.cjs`
- `.sdw/config.json`
- `src/alpha.cjs`
- `src/beta.cjs`
- `src/gamma.cjs`
- `src/lonely.cjs`
- `skills/sdw-run/scripts/sdw_run.cjs`
- `skills/sdw-spec/scripts/validate_spec.cjs`
- `.sdw/specs/00164-us-242-fix-sdw-run-test-selection-dynam.md`
- `s=require('./skills/sdw-run/scripts/test_selection.cjs`
- `skills/sdw-memory/scripts/sdw_memory.cjs`
- `.sdw/specs/constitution/area-general.md`

## Scope Fence
- **Permitted:** only production code files (the target files above, plus new production files required by the assigned criteria). All test files are explicitly excluded.
- **Forbidden:** modifying test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*). Test file modifications are strictly prohibited.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00164-us-242-fix-sdw-run-test-selection-dynam.md`); report a needed spec change instead.

## Dependency Context
Previously accepted tasks this task builds on:
- task-1-test: Added eight regression tests to tests/sdw_refinement_gates.test.cjs beside the existing 00152 selector fixtures. AC1: a changed test file whose require() occurrences are only string-embedded (escaped quotes) or commented selects itself via affected/null, both at selectAffectedTests level and through the runVerificationGates consumer. AC2: genuine require(variable), dynamic import(variable), a mixed string-plus-real dynamic require, a template-literal interpolation, and an unterminated string all widen to full with exact fallbackReason shared-delta. AC3: one consolidated test pins every existing fixture's exact fallbackReason (null, shared-delta, empty-selection, selection-too-broad, selector-error) including transitive closure. AC4: targeted 00152/00153 command and npm test were run on Node 22; the only 2 failures are the deliberate AC1 reds, which turn green under the reference fix (verified in a temp copy). Production code was not edited; full-suite green is deferred to the implementation task. — files: tests/sdw_refinement_gates.test.cjs

## Architectural Guidance
You are implementing the feature "00164-us-242-fix-sdw-run-test-selection-dynam". Satisfy the existing test suite for the following acceptance criteria without modifying test files:
- AC1: When a changed test file contains `require(` only inside string literals (including escaped-quote forms such as `require(\'fs\')`), the system shall select that test file with `mode: "affected"`, `fallbackReason: null`, and the file present in `selected`.
- AC2: When a fixture contains a genuine dynamic specifier in code (`require(variable)` or dynamic `import(variable)`), the system shall widen to the full suite with `fallbackReason: "shared-delta"`.
- AC3: While the existing affected-selection fixtures (direct, transitive, shared-delta, empty-selection, selection-too-broad, selector-error) are exercised, the system shall keep their recorded `fallbackReason` values.
- AC4: When the targeted 00152/00153 test files and the full `npm test` suite run on Node 22, the system shall report no test failures.

Architectural Approach:
Make affected test selection usable for test-only changes: a changed test file that merely embeds `require('...')` inside a string literal or comment must select itself instead of widening to the full suite.

Test Plan:
A fixture file with `require(variable)` in code: expect `mode: "full"` and `fallbackReason: "shared-delta"`, not affected selection.

## Implementation Instructions
Satisfy the existing test suite. Modifying test files is strictly prohibited.

## Invariant Sweep (sdw-rules)
Before coding, run a mandatory invariant sweep: grep the repository (including other skills) for producers and consumers of every touched field/symbol, sibling writers of shared state files, and ordering metadata that selection logic depends on. Cover legacy-data handling when persisted formats change.
When the change alters general inference, mapping, parsing, or classification logic, run a differential/corpus check over in-repo fixtures/specs and report the diff count.
Your evidence `summary` must list invariants considered and sibling writers checked (and the differential diff count when applicable).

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
- Modifying test files is strictly prohibited. Test suite assertions must not be weakened or altered.
- Do not write run state, prompt files, or the specification.
- Do not record a test you did not execute.
- Do not report `status: "success"` while any assigned criterion is unmet.

## Evidence Schema (`.sdw/state/00164-us-242-fix-sdw-run-test-selection-dynam/run-1797369860402-00164-us-242-fix-sdw-run-test-/task-task-1-impl.evidence.json`)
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
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1797369860402-00164-us-242-fix-sdw-run-test- --task task-1-impl --evidence .sdw/state/00164-us-242-fix-sdw-run-test-selection-dynam/run-1797369860402-00164-us-242-fix-sdw-run-test-/task-task-1-impl.evidence.json
```
