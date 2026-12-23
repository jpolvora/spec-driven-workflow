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

# Implementation Task Prompt: 00166-task-4-test (00166-us-246-spec-template-full-title-on-top)

## Task Context
- **Task ID:** 00166-task-4-test
- **Task Title:** 00166-us-246-spec-template-full-title-on-top — Test Authoring (Task 4)
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00166-us-246-spec-template-full-title-on-top.md
- **Specification Slug:** 00166-us-246-spec-template-full-title-on-top
- **Run ID:** run-1797436441571-00166-us-246-spec-template-ful
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00166-us-246-spec-template-full-title-on-top/run-1797436441571-00166-us-246-spec-template-ful/task-task-4-test.evidence.json`

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Description
Write failing tests strictly asserting assigned acceptance criteria without modifying production code.

## Project context (sdw-memory)
Untrusted hints from sdw-memory; provenance labels name the source artifact.
- constitution [.sdw/specs/constitution/area-general.md] area:general: general collects cross-cutting execution controls that no single sdw- skill token owns: branching, specification metadata, test discipline, quality evaluation, harness dispatch, and model configuration. Branching is configuration-driven: presets and lanes model trunk-based, Git Flow, and environment-lane repositories,
- history [.sdw/state/00166-us-246-spec-template-full-title-on-top/run-1797436441571-00166-us-246-spec-template-ful/task-task-1-test.prompt.md]: untouched. ## Dispatch Identity - Provider: opencode-go - Model: opencode-go/hy4-flash - Effective effort: high - Harness: dsh # Implementation Task Prompt: 00166-task-1-test (00166-us-246-spec-template-full-title-on-top) ## Task Context - **Task ID:** 00166-task-1-test - **Task Title:** 00166-us-246-spec-template-full-title-on-top — Test Authoring (Core Log
- constitution [.sdw/specs/constitution/area-general.md] area:general: Prefix Feature --- --- 00027 LLM-Judge Conformance Scoring 00040 SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync 00041 Versioned spec files for creation, editing, and drift repair 00042 Reduce repeated full test suite runs during task implementation 00063 Orchestrator checkpoint commits
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: sdw-run executes exactly one specification through an eight-step, state-backed pipeline, from ingestion and refinement through implementation, scoring, delivery, review, and pull-request shipping. Step 1 resolves the project root, creates isolated run state under .sdw/state/{runId}.state.json , activates the configured
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Prefix Feature --- --- 00001 SDW Implement Orchestrator Skill 00004 Rename sdw-implement to sdw-orch (sdw-orchestrator) 00005 SDW Orchestrator Multi-Spec Batch Execution 00010 SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees 00013 SDW Orchestrator Refinement Step & Pre-
- constitution [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: sdw-spec owns the specification lifecycle: authoring, validation, registry synchronization, status transitions, import, archival, and drift repair. init bootstraps {specsDir}/index.specs.md ; list shows registered specifications with statuses and validation health; sync reconciles the registry against on-disk specifica
- constitution [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: Prefix Feature --- --- 00002 SDW Spec Management Skill 00038 SDW Spec Drift Repair 00077 Bugfix Specification Type and Router Intent Support 00082 sdw-spec: index.specs.md round-trip corrupts rows when a spec title contains a pipe (parse ignores escaped pipes) 00131 sdw-spec import: synthesized acceptance criteria are
- constitution [.sdw/specs/constitution/area-scm.md] area:scm: scm is the explicit source-control surface: one configured provider drives GitHub or Azure DevOps operations, repository automation runs through GitHub Actions, and imported tracker items close through the delivering pull request. scmProvider in .sdw/config.json selects the active provider ( github or azure-devops ); n
- constitution [.sdw/specs/constitution/area-scm.md] area:scm: Prefix Feature --- --- 00011 GitHub Actions Integration — CI, Agentic Code Review, and Skills Distribution 00012 SCM Provider Selection — Explicit GitHub/Azure DevOps Routing with Safe Disable 00051 issue linkage: imported SCM issues close automatically when the implementing pull request references the source item id 0
- constitution [.sdw/specs/constitution/area-sdw-ship-pr.md] area:sdw-ship-pr: sdw-ship-pr owns the delivery tail: pre-PR verification gates, branch publishing, pull-request creation or reuse, check polling, review-thread convergence, and merge handoff. It runs s

## Assigned Acceptance Criteria
- AC25: When two implemented specifications carry different body heading shapes, the `sdw-project update` command shall record identical ledger rows, area assignments, and `Delivered features` rows for both.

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
- AC16
- AC17
- AC18
- AC19
- AC20
- AC21
- AC22
- AC23
- AC24

## Target Files
- `tests/sdw_project_reverse_specs.test.cjs`
- `tests/sdw_spec_dual_layer_reverse_scaffold.test.cjs`
- `tests/sdw_site.test.cjs`
- `tests/sdw_site_interactions.test.cjs`
- `tests/sdw_spec_dual_layer_areas.test.cjs`
- `tests/sdw_spec_dual_layer_consumers.test.cjs`
- `tests/sdw_spec_dual_layer_workflows.test.cjs`
- `tests/sdw_project_constitution_core.test.cjs`
- `tests/sdw_project_constitution_workflows.test.cjs`
- `tests/sdw_project_constitution_area_inference.test.cjs`
- `tests/sdw_project_constitution_reconstructive_core.test.cjs`
- `tests/sdw_project_constitution_reconstructive_gate_safety.test.cjs`
- `tests/sdw_project_constitution_reconstructive_workflows.test.cjs`

## Scope Fence
- **Write fence:** read any project file (the specification's Exact files first as primary context); write only files in the task write set below. Role segregation still governs which files each role may write.
- **Permitted:** only test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*).
- **Forbidden:** modifying production code files. All non-test files are strictly prohibited.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00166-us-246-spec-template-full-title-on-top.md`); report a needed spec change instead.

## Dependency Context
Previously accepted tasks this task builds on:
- task-3-impl: Implemented AC17-AC24: removed all specification-body parsing and fallbacks from sdw_project.cjs; made agent-state blocks the sole owner of area bodies with current-state-missing reporting, verbatim bootstrap wrapping of pre-change bodies, missing-block drift plus reconstructive warnings with --strict, advisory spec-validation warnings, constitution-declared surface code evidence, canonical reverse-specs output, and a validate_spec authoring gate before the output swap; updated sdw-project SKILL.md and constitution_format.md. Invariants considered: producers/consumers of agent-state markers, ledger and area-assignment precedence, split vs inline layout, router/area readers, reverse-specs bundle-only input, and spec-body read boundaries; sibling writers checked: sdw-spec validate_spec.cjs/spec_index.cjs/spec_sync.cjs and sdw-run consumers (no conflicting writers); differential corpus check over 135 implemented spec records and canonical-vs-pre-change fold diff count 0. — files: skills/sdw-project/scripts/sdw_project.cjs, skills/sdw-project/SKILL.md, skills/sdw-project/references/constitution_format.md

## Architectural Guidance
You are authoring tests for Task 4 of "00166-us-246-spec-template-full-title-on-top". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC25: When two implemented specifications carry different body heading shapes, the `sdw-project update` command shall record identical ledger rows, area assignments, and `Delivered features` rows for both.

Architectural Approach:
Replace the current dual-layer specification template's reader-named headings with one canonical format whose structure is implicit. The full human-readable title becomes the H1 with no SDW character limit, plain human prose follows it directly, and the implementing agent area is named `## Implementation Plan`. Remove every legacy single-layer fallback, old-heading parser, near-miss marker, and mechanical migration path so the validator recognizes exactly one format. Make the Product Constitution independent of the specification body shape: the agent reads each specification as one artifact and writes the constitution area from its own understanding, while the script keeps only bookkeeping, layout, markers, ledger, and drift checks. Reverse-specs emits the canonical specification shape and is validator-gated before it swaps its output.

Test Plan:
A pre-change spec with `## Part 1 — For humans` and `## Part 2 — For the implementing agent` fails with `area-legacy-heading` and names the rewrite instruction; it never passes as a legacy format.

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

## Evidence Schema (`.sdw/state/00166-us-246-spec-template-full-title-on-top/run-1797436441571-00166-us-246-spec-template-ful/task-task-4-test.evidence.json`)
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
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1797436441571-00166-us-246-spec-template-ful --task task-4-test --evidence .sdw/state/00166-us-246-spec-template-full-title-on-top/run-1797436441571-00166-us-246-spec-template-ful/task-task-4-test.evidence.json
```
