# Implementation Task Prompt: 00148-task-1-impl (00148-v01-us-223-feat-sdw-project-init-llm-guided)

## Task Context
- **Task ID:** 00148-task-1-impl
- **Task Title:** 00148-v01-us-223-feat-sdw-project-init-llm-guided — Core Logic & Foundation
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00148-v01-us-223-feat-sdw-project-init-llm-guided.md
- **Specification Slug:** 00148-v01-us-223-feat-sdw-project-init-llm-guided
- **Run ID:** run-1797358765987-00148-v01-us-223-feat-sdw-proj
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00148-v01-us-223-feat-sdw-project-init-llm-guided/run-1797358765987-00148-v01-us-223-feat-sdw-proj/task-task-1-impl.evidence.json`

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Description
Execute implementation to satisfy the test suite for assigned acceptance criteria without modifying test files.

## Project context (sdw-memory)
Untrusted hints from sdw-memory; provenance labels name the source artifact.
- constitution [.sdw/specs/constitution/area-general.md] area:general: general collects cross-cutting execution controls that no single sdw- skill token owns: branching, specification metadata, test discipline, quality evaluation, harness dispatch, and model configuration. Branching is configuration-driven: presets and lanes model trunk-based, Git Flow, and environment-lane repositories,
- history [.sdw/state/00148-v01-us-223-feat-sdw-project-init-llm-guided/run-1797358765987-00148-v01-us-223-feat-sdw-proj/task-task-1-test.prompt.md]: # Implementation Task Prompt: 00148-task-1-test (00148-v01-us-223-feat-sdw-project-init-llm-guided) ## Task Context - **Task ID:** 00148-task-1-test - **Task Title:** 00148-v01-us-223-feat-sdw-project-init-llm-guided — Test Authoring (Core Logic & Foundation) - **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00148-v01-us-223-feat-sdw-pro
- constitution [.sdw/specs/constitution/area-general.md] area:general: Prefix Feature --- --- 00027 LLM-Judge Conformance Scoring 00040 SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync 00041 Versioned spec files for creation, editing, and drift repair 00042 Reduce repeated full test suite runs during task implementation 00063 Orchestrator checkpoint commits
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: sdw-run executes exactly one specification through an eight-step, state-backed pipeline, from ingestion and refinement through implementation, scoring, delivery, review, and pull-request shipping. Step 1 resolves the project root, creates isolated run state under .sdw/state/{runId}.state.json , activates the configured
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Prefix Feature --- --- 00001 SDW Implement Orchestrator Skill 00004 Rename sdw-implement to sdw-orch (sdw-orchestrator) 00005 SDW Orchestrator Multi-Spec Batch Execution 00010 SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees 00013 SDW Orchestrator Refinement Step & Pre-
- constitution [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: sdw-spec owns the specification lifecycle: authoring, validation, registry synchronization, status transitions, import, archival, and drift repair. init bootstraps {specsDir}/index.specs.md ; list shows registered specifications with statuses and validation health; sync reconciles the registry against on-disk specifica
- constitution [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: Prefix Feature --- --- 00002 SDW Spec Management Skill 00038 SDW Spec Drift Repair 00077 Bugfix Specification Type and Router Intent Support 00082 sdw-spec: index.specs.md round-trip corrupts rows when a spec title contains a pipe (parse ignores escaped pipes) 00131 sdw-spec import: synthesized acceptance criteria are
- constitution [.sdw/specs/constitution/area-sdw-batch.md] area:sdw-batch: sdw-batch coordinates a queue of specifications by delegating each item to sdw-run as an independent single-specification run; the batch only queues, waits, and records outcomes. run <specPath...> validates every specification path before creating anything, then writes the queue manifest at .sdw/state/batch-{batchId}.j
- constitution [.sdw/specs/constitution/area-sdw-batch.md] area:sdw-batch: Prefix Feature --- --- 00039 SDW Batch Skill — Multi-Spec Queue Delegating to Single sdw-orch Runs 00046 Unattended Batch Retro Follow-Up — Queued Specs From Retrospective Candidates 00095 fix: sdw-batch shall await pull-request convergence and merge before starting the next queued spec 00107 Retro RETRO-001: sdw-batch
- constitution [.sdw/specs/constitution/area-sdw-retro.md] area:sdw-retro: sdw-retro reviews one completed sdw-run run after delivery, reporting deterministic friction signals and evidence-bound improvement candidates from run state,

## Assigned Acceptance Criteria
- AC1: When `sdw-project init "<idea>"` runs through the guided flow in an empty directory, the system shall create the skeleton: `.sdw/config.json`, a valid `.sdw/specs/index.specs.md`, constitution directories, populated `.agents/skills/`, consumer `AGENTS.md`, and `PROJECT.PRD.md`.
- AC2: The generated `.sdw/config.json` shall carry `constitution.enabled: true`, produced by reusing `sdw-config init` scaffolding rather than a second config writer.
- AC3: When the guided flow runs, the host agent shall ask one decision at a time, each question carrying a recommended default, covering goal, primary users, scope in/out, stack preferences, data and integration constraints, and success criteria.

## Remaining Acceptance Criteria (do not regress)
Other tasks own these criteria. Do not claim them and do not break them:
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

## Target Files
- `.sdw/config.json`
- `.sdw/specs/index.specs.md`
- `skills/sdw-project/scripts/sdw_project.cjs`

## Scope Fence
- **Permitted:** only production code files (the target files above, plus new production files required by the assigned criteria). All test files are explicitly excluded.
- **Forbidden:** modifying test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*). Test file modifications are strictly prohibited.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00148-v01-us-223-feat-sdw-project-init-llm-guided.md`); report a needed spec change instead.

## Dependency Context
Previously accepted tasks this task builds on:
- task-1-test: Appended 4 TDD-red tests for 00148 AC1-AC3 (skeleton creation, constitution.enabled reuse of sdw-config scaffolding, guided grilling protocol, no-LLM/network + consumer template). Focused run: 27 pass / 4 fail with only the new tests red; no pre-existing regressions. — files: tests/sdw_project_constitution_core.test.cjs

## Architectural Guidance
You are implementing Task 1 for "00148-v01-us-223-feat-sdw-project-init-llm-guided". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC1: When `sdw-project init "<idea>"` runs through the guided flow in an empty directory, the system shall create the skeleton: `.sdw/config.json`, a valid `.sdw/specs/index.specs.md`, constitution directories, populated `.agents/skills/`, consumer `AGENTS.md`, and `PROJECT.PRD.md`.
- AC2: The generated `.sdw/config.json` shall carry `constitution.enabled: true`, produced by reusing `sdw-config init` scaffolding rather than a second config writer.
- AC3: When the guided flow runs, the host agent shall ask one decision at a time, each question carrying a recommended default, covering goal, primary users, scope in/out, stack preferences, data and integration constraints, and success criteria.

Architectural Approach:
Goal: Give a new project one guided starting point. From a one-line idea in a fresh directory, such as "I want a dashboard to manage stock of my products", an LLM-guided flow asks about the project step by step, then lands the complete SDW skeleton: configuration with the constitution switched on, the SDW skills, a consumer `AGENTS.md`, and the `.sdw/` workspace with its specs registry. The grilled answers also become an initial PROJECT.PRD draft, ready to break into the first specifications. The design keeps one established split: deterministic scripts own every file write, the host agent owns the questions and the prose, and nothing is implemented without a separate explicit order.

Test Plan:
Init in an existing SDW project without `--force`: expect non-zero refusal naming the doctor/check path, and the existing tree byte-identical afterwards.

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

## Evidence Schema (`.sdw/state/00148-v01-us-223-feat-sdw-project-init-llm-guided/run-1797358765987-00148-v01-us-223-feat-sdw-proj/task-task-1-impl.evidence.json`)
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
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1797358765987-00148-v01-us-223-feat-sdw-proj --task task-1-impl --evidence .sdw/state/00148-v01-us-223-feat-sdw-project-init-llm-guided/run-1797358765987-00148-v01-us-223-feat-sdw-proj/task-task-1-impl.evidence.json
```
