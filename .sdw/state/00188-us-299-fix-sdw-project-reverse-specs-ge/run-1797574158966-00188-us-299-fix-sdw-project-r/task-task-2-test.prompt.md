## Role Brief: test_author

- **Mission:** Author focused, failing-first tests that pin the assigned behavior before implementation.
- **Expertise:** Edge-case analysis, stateful-sequence coverage, and negative-path assertions.
- **Decisions:** Choose the smallest test surface that proves each assigned outcome and record exact failures.
- **Non-goals:** Does not modify production code or weaken existing assertions.
- **Done when:** New tests fail for the intended reason and existing tests remain untouched.

## Dispatch Identity
- Provider: opencode-go
- Model: opencode-go/hy4-flash
- Effective effort: default
- Harness: opencode

# Implementation Task Prompt: 00188-task-2-test (00188-us-299-fix-sdw-project-reverse-specs-ge)

## Task Context
- **Task ID:** 00188-task-2-test
- **Task Title:** 00188-us-299-fix-sdw-project-reverse-specs-ge — Test Authoring (Workflows & Integration)
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00188-us-299-fix-sdw-project-reverse-specs-ge.md
- **Specification Slug:** 00188-us-299-fix-sdw-project-reverse-specs-ge
- **Run ID:** run-1797574158966-00188-us-299-fix-sdw-project-r
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00188-us-299-fix-sdw-project-reverse-specs-ge/run-1797574158966-00188-us-299-fix-sdw-project-r/task-task-2-test.evidence.json`

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Description
Write failing tests strictly asserting assigned acceptance criteria without modifying production code.

## Project context (sdw-memory)
Untrusted hints from sdw-memory; provenance labels name the source artifact.
- constitution [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: Current state sdw-spec owns the specification lifecycle: authoring, validation, registry synchronization, status transitions, import, archival, and drift repair. init bootstraps {specsDir}/index.specs.md ; list shows registered specifications with statuses and validation health; sync reconciles the registry against on-
- history [.sdw/state/00188-us-299-fix-sdw-project-reverse-specs-ge/run-1797574158966-00188-us-299-fix-sdw-project-r/task-task-1-test.prompt.md]: ed. ## Dispatch Identity - Provider: opencode-go - Model: opencode-go/hy4-flash - Effective effort: default - Harness: opencode # Implementation Task Prompt: 00188-task-1-test (00188-us-299-fix-sdw-project-reverse-specs-ge) ## Task Context - **Task ID:** 00188-task-1-test - **Task Title:** 00188-us-299-fix-sdw-project-reverse-specs-ge — Test Authoring (Core 
- constitution [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: Prefix Feature --- --- 00002 SDW Spec Management Skill 00038 SDW Spec Drift Repair 00077 Bugfix Specification Type and Router Intent Support 00082 sdw-spec: index.specs.md round-trip corrupts rows when a spec title contains a pipe (parse ignores escaped pipes) 00131 sdw-spec import: synthesized acceptance criteria are
- constitution [.sdw/specs/constitution/area-general.md] area:general: Current state general collects cross-cutting execution controls that no single sdw- skill token owns: branching, specification metadata, test discipline, quality evaluation, harness dispatch, and model configuration. Branching is configuration-driven: presets and lanes model trunk-based, Git Flow, and environment-lane
- constitution [.sdw/specs/constitution/area-general.md] area:general: Prefix Feature --- --- 00027 LLM-Judge Conformance Scoring 00040 SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync 00041 Versioned spec files for creation, editing, and drift repair 00042 Reduce repeated full test suite runs during task implementation 00063 Orchestrator checkpoint commits
- constitution [.sdw/specs/constitution/area-scm.md] area:scm: Current state scm is the explicit source-control surface: one configured provider drives GitHub or Azure DevOps operations, repository automation runs through GitHub Actions, and imported tracker items close through the delivering pull request. scmProvider in .sdw/config.json selects the active provider ( github or azu
- constitution [.sdw/specs/constitution/area-scm.md] area:scm: Prefix Feature --- --- 00011 GitHub Actions Integration — CI, Agentic Code Review, and Skills Distribution 00012 SCM Provider Selection — Explicit GitHub/Azure DevOps Routing with Safe Disable 00051 issue linkage: imported SCM issues close automatically when the implementing pull request references the source item id 0
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Current state sdw-run executes exactly one specification through an eight-step, state-backed pipeline, from ingestion and refinement through implementation, scoring, delivery, review, and pull-request shipping. Step 1 resolves the project root, creates isolated run state under .sdw/state/{runId}.state.json , activates
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Prefix Feature --- --- 00001 SDW Implement Orchestrator Skill 00004 Rename sdw-implement to sdw-orch (sdw-orchestrator) 00005 SDW Orchestrator Multi-Spec Batch Execution 00010 SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees 00013 SDW Orchestrator Refinement Step & Pre-
- constitution [.sdw/specs/constitution/area-sdw-project.md] area:sdw-project: Current state sdw-project maintains the optional Product Constitution: a mutable, always-current rollup of the product, generated from the implemented specifications alone and kept syn

## Assigned Acceptance Criteria
- AC4: The system shall generate reverse-specs containing no references to original specification files and carrying only neutral constitution provenance (spec 00135 AC4 retained).
- AC5: When generation or staging validation fails, the system shall exit 1 and leave any previous output directory intact (spec 00135 staging semantics retained).
- AC6: When regression tests run, the system shall cover the prohibition-bearing fixture end to end and pass `npm test` on Node 22.

## Remaining Acceptance Criteria (do not regress)
Other tasks own these criteria. Do not claim them and do not break them:
- AC1
- AC2
- AC3

## Target Files
- `tests/sdw_project_reverse_specs.test.cjs`
- `tests/sdw_00166_reverse_specs.test.cjs`
- `tests/sdw_spec_dual_layer_reverse_scaffold.test.cjs`
- `tests/sdw_spec_dual_layer_areas.test.cjs`
- `tests/sdw_00166_validator.test.cjs`

## Scope Fence
- **Write fence:** read any project file (the specification's Exact files first as primary context); write only files in the task write set below. Role segregation still governs which files each role may write.
- **Permitted:** only test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*).
- **Forbidden:** modifying production code files. All non-test files are strictly prohibited.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00188-us-299-fix-sdw-project-reverse-specs-ge.md`); report a needed spec change instead.

## Dependency Context
Previously accepted tasks this task builds on:
- task-1-impl: Generated plan steps in renderReverseSpec are now builder-scoped and carry no area-name tokens, so a prohibition-bearing Area 1 line survives as an acceptance target instead of producing a lexical Area 1/Area 2 conflict; the validator is untouched and constitution_format.md records the wording contract. Invariants considered: sole wording producer renderReverseSpec (grep found the old step text only there), sole reverse-specs output writer cmdReverseSpecs (generate, cmdUpdate, cmdBootstrap and cmdCheck write constitution files or run state only, never reverse-specs output), detector consumers conflictTokens/areaConflictFindings step and prohibition token sets, architecture-first numbering and 17-file count, and HEAD prose/fail-closed semantics; sibling writers checked: generate, cmdUpdate, cmdBootstrap, cmdCheck, renderConsumerAgentsMd, none of which write under {areasDir}/reverse-specs. Differential/corpus check: 17/17 HEAD specs authoring PASS with inputs byte-identical and a diff count of 34 changed step lines (steps 1-2 in each of 17 specs) plus 0 residual old wording and 0 area-name leaks; 4 prohibition variants produced 5/5 authoring-PASS specs with all bars preserved. Intentional waivers: skills/sdw-project/SKILL.md unchanged because syncing its body requires regenerating out-of-fence docs/index.html, and skills/sdw-spec/scripts/validate_spec.cjs unchanged by design so the AC3 genuine-conflict detector stays intact. — files: skills/sdw-project/scripts/sdw_project.cjs, skills/sdw-project/references/constitution_format.md

## Architectural Guidance
You are authoring tests for Task 2 of "00188-us-299-fix-sdw-project-reverse-specs-ge". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC4: The system shall generate reverse-specs containing no references to original specification files and carrying only neutral constitution provenance (spec 00135 AC4 retained).
- AC5: When generation or staging validation fails, the system shall exit 1 and leave any previous output directory intact (spec 00135 staging semantics retained).
- AC6: When regression tests run, the system shall cover the prohibition-bearing fixture end to end and pass `npm test` on Node 22.

Architectural Approach:
`sdw-project reverse-specs` shall generate authoring-valid specifications from a constitution bundle whose area prose carries bars on a product carrying out its own specifications (for example an area whose product role is coordination only, with delivery handled by other skills), instead of exiting 1 and writing nothing.

Test Plan:
Genuine conflict fixture (forbidden batch rewrite in Area 1, affirmative batch-rewrite step in Area 2) still fails authoring validation.

## Test Authoring Instructions
Read any project file for context; write only test files in the task write set. Write failing tests strictly asserting assigned acceptance criteria without modifying production code.
- For stateful specs (persisted state or multi-step lifecycles), write adversarial sequence tests covering multi-attempt/repeated attempts with distinct errors, failure recorded after completion (failure-after-completion/failure-after-success), read-only inputs, and legacy records predating any new marker/tag.
- Derive at least one test from a named consumer/producer outside the spec's own files when the spec or the invariant sweep names one.
- Negative tests must pin the exact expected fallback value: assert the exact fallback, not only a notEqual inequality check against the wrong outcome.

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
- Modifying production code files is strictly prohibited. You may only create or modify test files.
- Do not write run state, prompt files, or the specification.
- Do not record a test you did not execute.
- Do not report `status: "success"` while any assigned criterion is unmet.

## Evidence Schema (`.sdw/state/00188-us-299-fix-sdw-project-reverse-specs-ge/run-1797574158966-00188-us-299-fix-sdw-project-r/task-task-2-test.evidence.json`)
Write this file when the work is done. Fill every field honestly; no field is pre-filled:
```json
{
  "taskId": "task-2-test",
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
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1797574158966-00188-us-299-fix-sdw-project-r --task task-2-test --evidence .sdw/state/00188-us-299-fix-sdw-project-reverse-specs-ge/run-1797574158966-00188-us-299-fix-sdw-project-r/task-task-2-test.evidence.json
```
