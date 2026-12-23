# Implementation Task Prompt: 00174-task-2-test (00174-us-263-feat-sdw-run-give-every-dispatch)

## Task Context
- **Task ID:** 00174-task-2-test
- **Task Title:** 00174-us-263-feat-sdw-run-give-every-dispatch — Test Authoring (Workflows & Integration)
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00174-us-263-feat-sdw-run-give-every-dispatch.md
- **Specification Slug:** 00174-us-263-feat-sdw-run-give-every-dispatch
- **Run ID:** run-1797413382374-00174-us-263-feat-sdw-run-give
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00174-us-263-feat-sdw-run-give-every-dispatch/run-1797413382374-00174-us-263-feat-sdw-run-give/task-task-2-test.evidence.json`

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Description
Write failing tests strictly asserting assigned acceptance criteria without modifying production code.

## Project context (sdw-memory)
Untrusted hints from sdw-memory; provenance labels name the source artifact.
- constitution [.sdw/specs/constitution/area-general.md] area:general: general collects cross-cutting execution controls that no single sdw- skill token owns: branching, specification metadata, test discipline, quality evaluation, harness dispatch, and model configuration. Branching is configuration-driven: presets and lanes model trunk-based, Git Flow, and environment-lane repositories,
- history [.sdw/state/00174-us-263-feat-sdw-run-give-every-dispatch/run-1797413382374-00174-us-263-feat-sdw-run-give/task-task-1-test.prompt.md]: # Implementation Task Prompt: 00174-task-1-test (00174-us-263-feat-sdw-run-give-every-dispatch) ## Task Context - **Task ID:** 00174-task-1-test - **Task Title:** 00174-us-263-feat-sdw-run-give-every-dispatch — Test Authoring (Core Logic & Foundation) - **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00174-us-263-feat-sdw-run-give-every-
- constitution [.sdw/specs/constitution/area-general.md] area:general: Prefix Feature --- --- 00027 LLM-Judge Conformance Scoring 00040 SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync 00041 Versioned spec files for creation, editing, and drift repair 00042 Reduce repeated full test suite runs during task implementation 00063 Orchestrator checkpoint commits
- constitution [.sdw/specs/constitution/area-scm.md] area:scm: scm is the explicit source-control surface: one configured provider drives GitHub or Azure DevOps operations, repository automation runs through GitHub Actions, and imported tracker items close through the delivering pull request. scmProvider in .sdw/config.json selects the active provider ( github or azure-devops ); n
- constitution [.sdw/specs/constitution/area-scm.md] area:scm: Prefix Feature --- --- 00011 GitHub Actions Integration — CI, Agentic Code Review, and Skills Distribution 00012 SCM Provider Selection — Explicit GitHub/Azure DevOps Routing with Safe Disable 00051 issue linkage: imported SCM issues close automatically when the implementing pull request references the source item id 0
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: sdw-run executes exactly one specification through an eight-step, state-backed pipeline, from ingestion and refinement through implementation, scoring, delivery, review, and pull-request shipping. Step 1 resolves the project root, creates isolated run state under .sdw/state/{runId}.state.json , activates the configured
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Prefix Feature --- --- 00001 SDW Implement Orchestrator Skill 00004 Rename sdw-implement to sdw-orch (sdw-orchestrator) 00005 SDW Orchestrator Multi-Spec Batch Execution 00010 SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees 00013 SDW Orchestrator Refinement Step & Pre-
- constitution [.sdw/specs/constitution/area-sdw-retro.md] area:sdw-retro: sdw-retro reviews one completed sdw-run run after delivery, reporting deterministic friction signals and evidence-bound improvement candidates from run state, step artifacts, and named transcripts. When retro.enabled is true , sdw-run runs the retrospective automatically and records the outcome in state.retro ; a retro
- constitution [.sdw/specs/constitution/area-sdw-retro.md] area:sdw-retro: Prefix Feature --- --- 00045 Automatic Retrospective After Delivery and Operational-Slip Detection 00047 Host-Aware Session Transcript Discovery and Context Fallback for Retrospectives 00048 Transcript Signal Precision — Command Shape and Repeated Invocation Matching 00049 Agent-Agnostic Transcript Discovery — Environm
- constitution [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: sdw-spec owns the specification lifecycle: authoring, validation, registry synchronization, status transitions, import, archival, and drift repair. init bootstraps {specsDir}/index.spe

## Assigned Acceptance Criteria
- AC4: If a role, model, effort, provider, or harness cannot be resolved, then the system shall render a named `unresolved` marker and continue the dispatch instead of failing the run.
- AC5: The system shall keep the role brief catalog free of vendor names, model names, harness-specific tool or command names, and capability assumptions, except the rendered identity block.
- AC6: The system shall not restate or override acceptance criteria, scope fence, or evidence contract text inside a role brief.

## Remaining Acceptance Criteria (do not regress)
Other tasks own these criteria. Do not claim them and do not break them:
- AC1
- AC2
- AC3

## Target Files
- `tests/sdw_site.test.cjs`
- `tests/sdw_site_interactions.test.cjs`

## Scope Fence
- **Permitted:** only test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*).
- **Forbidden:** modifying production code files. All non-test files are strictly prohibited.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00174-us-263-feat-sdw-run-give-every-dispatch.md`); report a needed spec change instead.

## Dependency Context
Previously accepted tasks this task builds on:
- task-1-impl: Added the keyed ten-role role_briefs.md catalog, implemented renderDispatchIdentity/renderRoleBriefBlock/prependRoleBrief in prompt_templates.cjs with provider/model/effective-effort/harness identity, requested-vs-effective deviation, and unresolved markers, documented the contract in orchestrator_protocol.md, sdw-run SKILL.md and FEATURES.md, and regenerated docs/index.html via build-site.cjs. Invariants considered: catalog producer/consumer contract, ordering of brief then identity then environment/scope, docs island single-writer regeneration, and skill purity/line budget; sibling writers checked: build-site.cjs is the only docs island writer, sdw_rules doctor scans skills/*/SKILL.md only, and existing prompt builders were left untouched because they are outside the task target-file fence so rendered prompts and all five golden hashes are unchanged; differential diff count n/a (new catalog parser, no existing inference/classification logic altered). — files: skills/sdw-run/references/role_briefs.md, skills/sdw-run/scripts/prompt_templates.cjs, skills/sdw-run/references/orchestrator_protocol.md, skills/sdw-run/SKILL.md, FEATURES.md, docs/index.html

## Architectural Guidance
You are authoring tests for Task 2 of "00174-us-263-feat-sdw-run-give-every-dispatch". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC4: If a role, model, effort, provider, or harness cannot be resolved, then the system shall render a named `unresolved` marker and continue the dispatch instead of failing the run.
- AC5: The system shall keep the role brief catalog free of vendor names, model names, harness-specific tool or command names, and capability assumptions, except the rendered identity block.
- AC6: The system shall not restate or override acceptance criteria, scope fence, or evidence contract text inside a role brief.

Architectural Approach:
Every prompt the orchestrator emits opens with a short brief that says who the dispatched agent is: the role's mission, the expertise it is expected to apply, its explicit non-goals, and the model, effort, provider, and harness actually in effect for that dispatch. The brief comes from one catalog keyed by role id, so tightening a role is a one-file change.

Test Plan:
Catalog missing a dispatched role: expect the `unresolved role brief` marker and a successful dispatch, not a crash.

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

## Evidence Schema (`.sdw/state/00174-us-263-feat-sdw-run-give-every-dispatch/run-1797413382374-00174-us-263-feat-sdw-run-give/task-task-2-test.evidence.json`)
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
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1797413382374-00174-us-263-feat-sdw-run-give --task task-2-test --evidence .sdw/state/00174-us-263-feat-sdw-run-give-every-dispatch/run-1797413382374-00174-us-263-feat-sdw-run-give/task-task-2-test.evidence.json
```
