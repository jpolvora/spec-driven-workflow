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

# Implementation Task Prompt: 00189-task-2-impl (00189-us-300-fix-sdw-run-task-prompt-evidence)

## Task Context
- **Task ID:** 00189-task-2-impl
- **Task Title:** 00189-us-300-fix-sdw-run-task-prompt-evidence — Workflows & Integration
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00189-us-300-fix-sdw-run-task-prompt-evidence.md
- **Specification Slug:** 00189-us-300-fix-sdw-run-task-prompt-evidence
- **Run ID:** run-1797578875975-00189-us-300-fix-sdw-run-task-
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00189-us-300-fix-sdw-run-task-prompt-evidence/run-1797578875975-00189-us-300-fix-sdw-run-task-/task-task-2-impl.evidence.json`

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Description
Execute implementation to satisfy the test suite for assigned acceptance criteria without modifying test files.

## Project context (sdw-memory)
Untrusted hints from sdw-memory; provenance labels name the source artifact.
- constitution [.sdw/specs/constitution/area-general.md] area:general: Current state general collects cross-cutting execution controls that no single sdw- skill token owns: branching, specification metadata, test discipline, quality evaluation, harness dispatch, and model configuration. Branching is configuration-driven: presets and lanes model trunk-based, Git Flow, and environment-lane
- history [.sdw/state/00189-us-300-fix-sdw-run-task-prompt-evidence/run-1797578875975-00189-us-300-fix-sdw-run-task-/task-task-2-test.prompt.md]: ed. ## Dispatch Identity - Provider: opencode-go - Model: opencode-go/hy4-flash - Effective effort: default - Harness: opencode # Implementation Task Prompt: 00189-task-2-test (00189-us-300-fix-sdw-run-task-prompt-evidence) ## Task Context - **Task ID:** 00189-task-2-test - **Task Title:** 00189-us-300-fix-sdw-run-task-prompt-evidence — Test Authoring (Workf
- constitution [.sdw/specs/constitution/area-general.md] area:general: Prefix Feature --- --- 00027 LLM-Judge Conformance Scoring 00040 SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync 00041 Versioned spec files for creation, editing, and drift repair 00042 Reduce repeated full test suite runs during task implementation 00063 Orchestrator checkpoint commits
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Current state sdw-run executes exactly one specification through an eight-step, state-backed pipeline, from ingestion and refinement through implementation, scoring, delivery, review, and pull-request shipping. Step 1 resolves the project root, creates isolated run state under .sdw/state/{runId}.state.json , activates
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Prefix Feature --- --- 00001 SDW Implement Orchestrator Skill 00004 Rename sdw-implement to sdw-orch (sdw-orchestrator) 00005 SDW Orchestrator Multi-Spec Batch Execution 00010 SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees 00013 SDW Orchestrator Refinement Step & Pre-
- constitution [.sdw/specs/constitution/area-scm.md] area:scm: Current state scm is the explicit source-control surface: one configured provider drives GitHub or Azure DevOps operations, repository automation runs through GitHub Actions, and imported tracker items close through the delivering pull request. scmProvider in .sdw/config.json selects the active provider ( github or azu
- constitution [.sdw/specs/constitution/area-scm.md] area:scm: Prefix Feature --- --- 00011 GitHub Actions Integration — CI, Agentic Code Review, and Skills Distribution 00012 SCM Provider Selection — Explicit GitHub/Azure DevOps Routing with Safe Disable 00051 issue linkage: imported SCM issues close automatically when the implementing pull request references the source item id 0
- constitution [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: Current state sdw-spec owns the specification lifecycle: authoring, validation, registry synchronization, status transitions, import, archival, and drift repair. init bootstraps {specsDir}/index.specs.md ; list shows registered specifications with statuses and validation health; sync reconciles the registry against on-
- constitution [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: Prefix Feature --- --- 00002 SDW Spec Management Skill 00038 SDW Spec Drift Repair 00077 Bugfix Specification Type and Router Intent Support 00082 sdw-spec: index.specs.md round-trip corrupts rows when a spec title contains a pipe (parse ignores escaped pipes) 00131 sdw-spec import: synthesized acceptance criteria are
- constitution [.sdw/specs/constitution/area-sdw-retro.md] area:sdw-retro: Current state sdw-retro reviews one completed sdw-run run after delivery, reporting deterministic friction signals and evidence-bound improvement candidates from run state, step artifacts,

## Assigned Acceptance Criteria
- AC4: The generated prompt evidence schema shall document every other worker-actionable finish field confirmed by the audit (including `noChange`/`noChangeReason` eligibility where applicable), while host-only Step 3 coverage waivers shall not be presented as worker evidence fields.
- AC5: The system shall continue to document `acEvidence` conditionally in turbo task prompts as today, and shall keep non-turbo prompt rendering deterministic.
- AC6: If a worker-actionable field accepted by `task finish` is missing from the generated prompt schema, then the contract tests shall fail, and `npm test` shall pass on Node 22.

## Remaining Acceptance Criteria (do not regress)
Other tasks own these criteria. Do not claim them and do not break them:
- AC1
- AC2
- AC3

## Target Files
- `skills/sdw-run/scripts/sdw_run.cjs`
- `skills/sdw-run/references/orchestrator_protocol.md`
- `skills/sdw-run/scripts/implementation_runner.cjs`
- `skills/sdw-run/templates/evidence-notes.md`
- `skills/sdw-run/scripts/evidence_validator.cjs`
- `skills/sdw-spec/scripts/validate_spec.cjs`

## Scope Fence
- **Write fence:** read any project file (the specification's Exact files first as primary context); write only files in the task write set below. Role segregation still governs which files each role may write.
- **Permitted:** only production code files (the target files above, plus new production files required by the assigned criteria). All test files are explicitly excluded.
- **Forbidden:** modifying test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*). Test file modifications are strictly prohibited.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00189-us-300-fix-sdw-run-task-prompt-evidence.md`); report a needed spec change instead.

## Dependency Context
Previously accepted tasks this task builds on:
- task-2-test: Authored five focused contract tests: AC4 pins noChange/noChangeReason schema documentation with eligibility guidance and pins that host-only Step 3 coverage waivers stay out of the worker schema; AC5 pins conditional turbo acEvidence plus byte-identical repeated non-turbo rendering; AC6 adds a source-derived completeness guard over the fields read by cmdTaskFinish and validateEvidence that fails while any worker-actionable field is undocumented. AC4 documentation tests and the AC6 guard are red by design (noChange/noChangeReason not yet documented) and turn green once implementation documents them; all existing assertions and production code are untouched. Reconciled the two byte-exact golden prompt hash pins from 1cafbd44c8e4c87ecabe0178b652642e69def5455fa90b532fcccf35b9a09098 to the empirically verified db2ef77438765fa91b752abf9f558004e25d8398f7e8d9383b7d5937fbffba36, restoring the prompt-template suite to 31/31. — files: tests/sdw_run_evidence_schema.test.cjs, tests/sdw_run_implementation.test.cjs, tests/sdw_run_prompt_templates.test.cjs

## Architectural Guidance
You are implementing Task 2 for "00189-us-300-fix-sdw-run-task-prompt-evidence". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC4: The generated prompt evidence schema shall document every other worker-actionable finish field confirmed by the audit (including `noChange`/`noChangeReason` eligibility where applicable), while host-only Step 3 coverage waivers shall not be presented as worker evidence fields.
- AC5: The system shall continue to document `acEvidence` conditionally in turbo task prompts as today, and shall keep non-turbo prompt rendering deterministic.
- AC6: If a worker-actionable field accepted by `task finish` is missing from the generated prompt schema, then the contract tests shall fail, and `npm test` shall pass on Node 22.

Architectural Approach:
Generated task prompts shall document every worker-actionable evidence field that `task finish` accepts, so a worker executing its prompt exactly as written cannot be rejected for an undisclosed field.

Test Plan:
Exact-file path left unaddressed without waiver: rejection names the path; task stays dispatched.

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

## Evidence Schema (`.sdw/state/00189-us-300-fix-sdw-run-task-prompt-evidence/run-1797578875975-00189-us-300-fix-sdw-run-task-/task-task-2-impl.evidence.json`)
Write this file when the work is done. Fill every field honestly; no field is pre-filled:
```json
{
  "taskId": "task-2-impl",
  "status": "",
  "acIds": [],
  "filesChanged": [],
  "exactFileWaivers": [
    {
      "path": "<project-relative exact-file path intentionally left unchanged>",
      "reason": "<non-empty truthful reason it was left unchanged; never a token edit made only to satisfy the gate>"
    }
  ],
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
- `exactFileWaivers`: use only when an exact-file path inside your write set is intentionally left unchanged. Record one entry per such path as `{"path": "<project-relative exact-file path>", "reason": "<non-empty, truthful reason it was left unchanged>"}`. The reason must be non-empty; never make a token edit solely to satisfy the exact-file coverage gate. Omit the field (or use `[]`) when every exact-file path is changed or none applies.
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
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1797578875975-00189-us-300-fix-sdw-run-task- --task task-2-impl --evidence .sdw/state/00189-us-300-fix-sdw-run-task-prompt-evidence/run-1797578875975-00189-us-300-fix-sdw-run-task-/task-task-2-impl.evidence.json
```
