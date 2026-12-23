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

# Implementation Task Prompt: 00188-task-1-impl (00188-us-299-fix-sdw-project-reverse-specs-ge)

## Task Context
- **Task ID:** 00188-task-1-impl
- **Task Title:** 00188-us-299-fix-sdw-project-reverse-specs-ge — Core Logic & Foundation
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00188-us-299-fix-sdw-project-reverse-specs-ge.md
- **Specification Slug:** 00188-us-299-fix-sdw-project-reverse-specs-ge
- **Run ID:** run-1797574158966-00188-us-299-fix-sdw-project-r
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00188-us-299-fix-sdw-project-reverse-specs-ge/run-1797574158966-00188-us-299-fix-sdw-project-r/task-task-1-impl.evidence.json`

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Description
Execute implementation to satisfy the test suite for assigned acceptance criteria without modifying test files.

## Project context (sdw-memory)
Untrusted hints from sdw-memory; provenance labels name the source artifact.
- constitution [.sdw/specs/constitution/area-general.md] area:general: Current state general collects cross-cutting execution controls that no single sdw- skill token owns: branching, specification metadata, test discipline, quality evaluation, harness dispatch, and model configuration. Branching is configuration-driven: presets and lanes model trunk-based, Git Flow, and environment-lane
- history [.sdw/state/00188-us-299-fix-sdw-project-reverse-specs-ge/run-1797574158966-00188-us-299-fix-sdw-project-r/task-task-1-test.prompt.md]: ed. ## Dispatch Identity - Provider: opencode-go - Model: opencode-go/hy4-flash - Effective effort: default - Harness: opencode # Implementation Task Prompt: 00188-task-1-test (00188-us-299-fix-sdw-project-reverse-specs-ge) ## Task Context - **Task ID:** 00188-task-1-test - **Task Title:** 00188-us-299-fix-sdw-project-reverse-specs-ge — Test Authoring (Core 
- constitution [.sdw/specs/constitution/area-general.md] area:general: Prefix Feature --- --- 00027 LLM-Judge Conformance Scoring 00040 SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync 00041 Versioned spec files for creation, editing, and drift repair 00042 Reduce repeated full test suite runs during task implementation 00063 Orchestrator checkpoint commits
- constitution [.sdw/specs/constitution/area-sdw-batch.md] area:sdw-batch: Current state sdw-batch coordinates a queue of specifications by delegating each item to sdw-run as an independent single-specification run; the batch only queues, waits, and records outcomes. run <specPath...> validates every specification path before creating anything, then writes the queue manifest at .sdw/state/bat
- constitution [.sdw/specs/constitution/area-sdw-batch.md] area:sdw-batch: Prefix Feature --- --- 00039 SDW Batch Skill — Multi-Spec Queue Delegating to Single sdw-orch Runs 00046 Unattended Batch Retro Follow-Up — Queued Specs From Retrospective Candidates 00095 fix: sdw-batch shall await pull-request convergence and merge before starting the next queued spec 00107 Retro RETRO-001: sdw-batch
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Current state sdw-run executes exactly one specification through an eight-step, state-backed pipeline, from ingestion and refinement through implementation, scoring, delivery, review, and pull-request shipping. Step 1 resolves the project root, creates isolated run state under .sdw/state/{runId}.state.json , activates
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Prefix Feature --- --- 00001 SDW Implement Orchestrator Skill 00004 Rename sdw-implement to sdw-orch (sdw-orchestrator) 00005 SDW Orchestrator Multi-Spec Batch Execution 00010 SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees 00013 SDW Orchestrator Refinement Step & Pre-
- constitution [.sdw/specs/constitution/area-sdw-project.md] area:sdw-project: Current state sdw-project maintains the optional Product Constitution: a mutable, always-current rollup of the product, generated from the implemented specifications alone and kept synchronized with every delivery. The constitution is off by default; while constitution.enabled is not true , update , bootstrap , and che
- constitution [.sdw/specs/constitution/area-sdw-project.md] area:sdw-project: Prefix Feature --- --- 00089 feat: product constitution — optional auto-maintained current-state document (sdw-project skill) 00090 fix: sdw-project constitution coarse feature areas and agent-synthesized current state 00148 feat(sdw-project): init - LLM-guided new-project skeleton (config, skills, AGENTS.md, .sdw, con
- constitution [.sdw/specs/constitution/area-sdw-retro.md] area:sdw-retro: Current state sdw-retro reviews one completed sdw-run run after delivery, reporting deterministic friction signals and evidence-bound improvement candi

## Assigned Acceptance Criteria
- AC1: When `sdw-project reverse-specs` runs on a constitution bundle containing an area whose prose carries a never-implements prohibition, the system shall generate that area's reverse-spec such that `validate_spec.cjs --mode=authoring` reports PASS for it.
- AC2: When `sdw-project reverse-specs` runs on the current HEAD constitution bundle with only constitution files present, the system shall exit 0 and write one reverse-spec per area plus the project architecture spec first, each passing authoring validation, with gaps reported rather than hidden.
- AC3: When a hand-authored specification contains a genuine Area 1 prohibition contradicted by an affirmative Area 2 step, the system shall still report the area-conflict defect and exit non-zero.

## Remaining Acceptance Criteria (do not regress)
Other tasks own these criteria. Do not claim them and do not break them:
- AC4
- AC5
- AC6

## Target Files
- `skills/sdw-project/scripts/sdw_project.cjs`
- `skills/sdw-project/SKILL.md`
- `skills/sdw-project/references/constitution_format.md`
- `skills/sdw-spec/scripts/validate_spec.cjs`

## Scope Fence
- **Write fence:** read any project file (the specification's Exact files first as primary context); write only files in the task write set below. Role segregation still governs which files each role may write.
- **Permitted:** only production code files (the target files above, plus new production files required by the assigned criteria). All test files are explicitly excluded.
- **Forbidden:** modifying test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*). Test file modifications are strictly prohibited.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00188-us-299-fix-sdw-project-reverse-specs-ge.md`); report a needed spec change instead.

## Dependency Context
Previously accepted tasks this task builds on:
- task-1-test: Authored three TDD-red end-to-end tests in tests/sdw_project_reverse_specs.test.cjs pinning AC1 (bar-bearing fixture, bar preserved in output), AC2 (HEAD constitution-only bundle, exit 0, architecture-first authoring-valid specs, input hash guards) and honest gap reporting, plus one green AC3 guard in tests/sdw_spec_dual_layer_areas.test.cjs pinning the genuine-conflict detector and CLI non-zero exit. All three reds fail with the exact sdw-batch Area 1/Area 2 conflict named in the spec; no production or non-test file was modified. — files: tests/sdw_project_reverse_specs.test.cjs, tests/sdw_spec_dual_layer_areas.test.cjs

## Architectural Guidance
You are implementing Task 1 for "00188-us-299-fix-sdw-project-reverse-specs-ge". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC1: When `sdw-project reverse-specs` runs on a constitution bundle containing an area whose prose carries a never-implements prohibition, the system shall generate that area's reverse-spec such that `validate_spec.cjs --mode=authoring` reports PASS for it.
- AC2: When `sdw-project reverse-specs` runs on the current HEAD constitution bundle with only constitution files present, the system shall exit 0 and write one reverse-spec per area plus the project architecture spec first, each passing authoring validation, with gaps reported rather than hidden.
- AC3: When a hand-authored specification contains a genuine Area 1 prohibition contradicted by an affirmative Area 2 step, the system shall still report the area-conflict defect and exit non-zero.

Architectural Approach:
`sdw-project reverse-specs` shall generate authoring-valid specifications from a constitution bundle whose area prose carries bars on a product carrying out its own specifications (for example an area whose product role is coordination only, with delivery handled by other skills), instead of exiting 1 and writing nothing.

Test Plan:
Genuine conflict fixture (forbidden batch rewrite in Area 1, affirmative batch-rewrite step in Area 2) still fails authoring validation.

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

## Evidence Schema (`.sdw/state/00188-us-299-fix-sdw-project-reverse-specs-ge/run-1797574158966-00188-us-299-fix-sdw-project-r/task-task-1-impl.evidence.json`)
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
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1797574158966-00188-us-299-fix-sdw-project-r --task task-1-impl --evidence .sdw/state/00188-us-299-fix-sdw-project-reverse-specs-ge/run-1797574158966-00188-us-299-fix-sdw-project-r/task-task-1-impl.evidence.json
```
