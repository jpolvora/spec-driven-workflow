# Implementation Task Prompt: 00148-task-2-test (00148-v01-us-223-feat-sdw-project-init-llm-guided)

## Task Context
- **Task ID:** 00148-task-2-test
- **Task Title:** 00148-v01-us-223-feat-sdw-project-init-llm-guided — Test Authoring (Workflows & Integration)
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00148-v01-us-223-feat-sdw-project-init-llm-guided.md
- **Specification Slug:** 00148-v01-us-223-feat-sdw-project-init-llm-guided
- **Run ID:** run-1797358765987-00148-v01-us-223-feat-sdw-proj
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00148-v01-us-223-feat-sdw-project-init-llm-guided/run-1797358765987-00148-v01-us-223-feat-sdw-proj/task-task-2-test.evidence.json`

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Description
Write failing tests strictly asserting assigned acceptance criteria without modifying production code.

## Project context (sdw-memory)
Untrusted hints from sdw-memory; provenance labels name the source artifact.
- constitution [.sdw/specs/constitution/area-general.md] area:general: general collects cross-cutting execution controls that no single sdw- skill token owns: branching, specification metadata, test discipline, quality evaluation, harness dispatch, and model configuration. Branching is configuration-driven: presets and lanes model trunk-based, Git Flow, and environment-lane repositories,
- history [.sdw/state/00148-v01-us-223-feat-sdw-project-init-llm-guided/run-1797358765987-00148-v01-us-223-feat-sdw-proj/task-task-1-test.prompt.md]: # Implementation Task Prompt: 00148-task-1-test (00148-v01-us-223-feat-sdw-project-init-llm-guided) ## Task Context - **Task ID:** 00148-task-1-test - **Task Title:** 00148-v01-us-223-feat-sdw-project-init-llm-guided — Test Authoring (Core Logic & Foundation) - **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00148-v01-us-223-feat-sdw-pro
- constitution [.sdw/specs/constitution/area-general.md] area:general: Prefix Feature --- --- 00027 LLM-Judge Conformance Scoring 00040 SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync 00041 Versioned spec files for creation, editing, and drift repair 00042 Reduce repeated full test suite runs during task implementation 00063 Orchestrator checkpoint commits
- constitution [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: sdw-spec owns the specification lifecycle: authoring, validation, registry synchronization, status transitions, import, archival, and drift repair. init bootstraps {specsDir}/index.specs.md ; list shows registered specifications with statuses and validation health; sync reconciles the registry against on-disk specifica
- constitution [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: Prefix Feature --- --- 00002 SDW Spec Management Skill 00038 SDW Spec Drift Repair 00077 Bugfix Specification Type and Router Intent Support 00082 sdw-spec: index.specs.md round-trip corrupts rows when a spec title contains a pipe (parse ignores escaped pipes) 00131 sdw-spec import: synthesized acceptance criteria are
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: sdw-run executes exactly one specification through an eight-step, state-backed pipeline, from ingestion and refinement through implementation, scoring, delivery, review, and pull-request shipping. Step 1 resolves the project root, creates isolated run state under .sdw/state/{runId}.state.json , activates the configured
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Prefix Feature --- --- 00001 SDW Implement Orchestrator Skill 00004 Rename sdw-implement to sdw-orch (sdw-orchestrator) 00005 SDW Orchestrator Multi-Spec Batch Execution 00010 SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees 00013 SDW Orchestrator Refinement Step & Pre-
- constitution [.sdw/specs/constitution/area-sdw-retro.md] area:sdw-retro: sdw-retro reviews one completed sdw-run run after delivery, reporting deterministic friction signals and evidence-bound improvement candidates from run state, step artifacts, and named transcripts. When retro.enabled is true , sdw-run runs the retrospective automatically and records the outcome in state.retro ; a retro
- constitution [.sdw/specs/constitution/area-sdw-retro.md] area:sdw-retro: Prefix Feature --- --- 00045 Automatic Retrospective After Delivery and Operational-Slip Detection 00047 Host-Aware Session Transcript Discovery and Context Fallback for Retrospectives 00048 Transcript Signal Precision — Command Shape and Repeated Invocation Matching 00049 Agent-Agnostic Transcript Discovery — Environm
- constitution [.sdw/specs/constitution/area-scm.md] area:scm: scm is the explicit source-control surface: one configured provider drives GitHub or Azure DevOps operations, repository automation runs through GitHub Actions, and import

## Assigned Acceptance Criteria
- AC4: The `sdw-project init` script shall make no LLM or API calls; all questioning and prose generation stay with the host agent.
- AC5: When the grilled answers are recorded, the system shall draft `PROJECT.PRD.md` containing goal, users, scope in/out, candidate capability areas, stack choice split into replaceable choices versus binding contracts, constraints, and open questions.
- AC6: When the PRD draft exists, the system shall present it for user review and shall break down only the approved PRD content into first specifications.

## Remaining Acceptance Criteria (do not regress)
Other tasks own these criteria. Do not claim them and do not break them:
- AC1
- AC2
- AC3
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
- `tests/sdw_project_constitution_core.test.cjs`

## Scope Fence
- **Permitted:** only test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*).
- **Forbidden:** modifying production code files. All non-test files are strictly prohibited.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00148-v01-us-223-feat-sdw-project-init-llm-guided.md`); report a needed spec change instead.

## Dependency Context
Previously accepted tasks this task builds on:
- task-1-impl: Added sdw-project init "<idea>" [--root] [--force] [--json]: reuses sdw-config init scaffolding by spawning the sdw_config.cjs CLI (sole owner of config defaults) and flips only constitution.enabled to true, creates a valid empty .sdw/specs/index.specs.md, constitution directories (token-resolved via resolveConstitutionConfig plus the raw {projectRoot}-stripped areasDir path the AC1 directory check derives), vendored .agents/skills/, consumer AGENTS.md rendered from the sdw-config autoload-block template, and a PROJECT.PRD.md draft stub, naming every created/overwritten path in --json; SKILL.md gains the sdw-project init invocation and the host-agent guided protocol (one decision at a time, each with a recommended default, over goal, primary users, scope in/out, stack preferences, data and integration constraints, and success criteria, following sdw-spec grilling), and docs/index.html was regenerated via scripts/build-site.cjs. Invariants considered: sdw-config remains the only config-default writer (cmdInit/cmdSync sibling writers of .sdw/config.json checked; init spawns cmdInit and only flips enabled, never writes the idea into config); every literal require in sdw_project.cjs must be a Node builtin (workflows AC15/00090 AC10), so reuse is via child_process spawn of the sdw_config CLI, not require; product SKILL.md must not name root harness documents (sdw_rules guard), so wording says consumer agent-instructions file; constitution/skills destinations gated by isInsideRoot and resolveConstitutionConfig; registry/AGENTS.md/PRD/config-flip writes use the existing atomic writeIfChanged temp-plus-rename helper; the constitution-disabled short-circuit is exempted only for init; existing AGENTS.md/PROJECT.PRD.md/registry files are skipped without --force. Sibling writers/consumers checked: sdw-config init/sync (config), sdw-project update/bootstrap/check (generated config, registry, areasDir), sdw-router scan (.agents/skills), sdw-spec (.sdw/specs). Differential check: n/a, no inference/mapping/classification logic changed (parseArgs only captures the previously unused idea positional), diff count 0 applicable surfaces. — files: skills/sdw-project/scripts/sdw_project.cjs, skills/sdw-project/SKILL.md, docs/index.html

## Architectural Guidance
You are authoring tests for Task 2 of "00148-v01-us-223-feat-sdw-project-init-llm-guided". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC4: The `sdw-project init` script shall make no LLM or API calls; all questioning and prose generation stay with the host agent.
- AC5: When the grilled answers are recorded, the system shall draft `PROJECT.PRD.md` containing goal, users, scope in/out, candidate capability areas, stack choice split into replaceable choices versus binding contracts, constraints, and open questions.
- AC6: When the PRD draft exists, the system shall present it for user review and shall break down only the approved PRD content into first specifications.

Architectural Approach:
Goal: Give a new project one guided starting point. From a one-line idea in a fresh directory, such as "I want a dashboard to manage stock of my products", an LLM-guided flow asks about the project step by step, then lands the complete SDW skeleton: configuration with the constitution switched on, the SDW skills, a consumer `AGENTS.md`, and the `.sdw/` workspace with its specs registry. The grilled answers also become an initial PROJECT.PRD draft, ready to break into the first specifications. The design keeps one established split: deterministic scripts own every file write, the host agent owns the questions and the prose, and nothing is implemented without a separate explicit order.

Test Plan:
Init in an existing SDW project without `--force`: expect non-zero refusal naming the doctor/check path, and the existing tree byte-identical afterwards.

## Test Authoring Instructions
Write failing tests strictly asserting assigned acceptance criteria without modifying production code.
- For stateful specs (persisted state or multi-step lifecycles), write adversarial sequence tests covering multi-attempt/repeated attempts with distinct errors, failure recorded after completion (failure-after-completion/failure-after-success), read-only inputs, and legacy records predating any new marker/tag.
- Derive at least one test from a named consumer/producer outside the spec's own files when the spec or the invariant sweep names one.
- Negative tests must pin the exact expected fallback value: assert the exact fallback, not only a notEqual inequality check against the wrong outcome.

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
- Modifying production code files is strictly prohibited. You may only create or modify test files.
- Do not write run state, prompt files, or the specification.
- Do not record a test you did not execute.
- Do not report `status: "success"` while any assigned criterion is unmet.

## Evidence Schema (`.sdw/state/00148-v01-us-223-feat-sdw-project-init-llm-guided/run-1797358765987-00148-v01-us-223-feat-sdw-proj/task-task-2-test.evidence.json`)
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
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1797358765987-00148-v01-us-223-feat-sdw-proj --task task-2-test --evidence .sdw/state/00148-v01-us-223-feat-sdw-project-init-llm-guided/run-1797358765987-00148-v01-us-223-feat-sdw-proj/task-task-2-test.evidence.json
```
