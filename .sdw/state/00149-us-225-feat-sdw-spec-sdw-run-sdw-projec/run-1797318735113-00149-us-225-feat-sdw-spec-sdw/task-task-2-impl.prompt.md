# Implementation Task Prompt: 00149-task-2-impl (00149-us-225-feat-sdw-spec-sdw-run-sdw-projec)

## Task Context
- **Task ID:** 00149-task-2-impl
- **Task Title:** 00149-us-225-feat-sdw-spec-sdw-run-sdw-projec — Workflows & Integration
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00149-us-225-feat-sdw-spec-sdw-run-sdw-projec.md
- **Specification Slug:** 00149-us-225-feat-sdw-spec-sdw-run-sdw-projec
- **Run ID:** run-1797318735113-00149-us-225-feat-sdw-spec-sdw
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00149-us-225-feat-sdw-spec-sdw-run-sdw-projec/run-1797318735113-00149-us-225-feat-sdw-spec-sdw/task-task-2-impl.evidence.json`

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Description
Execute implementation to satisfy the test suite for assigned acceptance criteria without modifying test files.

## Project context (sdw-memory)
Untrusted hints from sdw-memory; provenance labels name the source artifact.
- constitution [.sdw/specs/constitution/area-general.md] area:general: general collects cross-cutting execution controls that no single sdw- skill token owns: branching, specification metadata, test discipline, quality evaluation, harness dispatch, and model configuration. Branching is configuration-driven: presets and lanes model trunk-based, Git Flow, and environment-lane repositories,
- history [.sdw/state/00149-us-225-feat-sdw-spec-sdw-run-sdw-projec/run-1797318735113-00149-us-225-feat-sdw-spec-sdw/task-task-2-test.prompt.md]: # Implementation Task Prompt: 00149-task-2-test (00149-us-225-feat-sdw-spec-sdw-run-sdw-projec) ## Task Context - **Task ID:** 00149-task-2-test - **Task Title:** 00149-us-225-feat-sdw-spec-sdw-run-sdw-projec — Test Authoring (Workflows & Integration) - **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00149-us-225-feat-sdw-spec-sdw-run-sd
- constitution [.sdw/specs/constitution/area-general.md] area:general: Prefix Feature --- --- 00027 LLM-Judge Conformance Scoring 00040 SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync 00041 Versioned spec files for creation, editing, and drift repair 00042 Reduce repeated full test suite runs during task implementation 00063 Orchestrator checkpoint commits
- constitution [.sdw/specs/constitution/area-agent-entrypoints.md] area:agent-entrypoints: agent-entrypoints is the always-loaded front door of SDW: sdw-router routes each prompt to the one skill it needs, and sdw-rules supplies the product rules every skill applies. sdw-router scans the canonical skills/ tree and installed .agents/skills/ skills, then matches prompt intent against its deterministic dispatch
- constitution [.sdw/specs/constitution/area-agent-entrypoints.md] area:agent-entrypoints: Prefix Feature --- --- 00003 SDW Router Autoload Skill 00008 SDW Rules Shared Skill — Simplicity, Scope Enclosure, and Anti-Overengineering 00003-sdw-router-skill SDW Router Autoload Skill 00008-sdw-rules-skill SDW Rules Shared Skill — Simplicity, Scope Enclosure, and Anti-Overengineering
- constitution [.sdw/specs/constitution/area-sdw-retro.md] area:sdw-retro: sdw-retro reviews one completed sdw-run run after delivery, reporting deterministic friction signals and evidence-bound improvement candidates from run state, step artifacts, and named transcripts. When retro.enabled is true , sdw-run runs the retrospective automatically and records the outcome in state.retro ; a retro
- constitution [.sdw/specs/constitution/area-sdw-retro.md] area:sdw-retro: Prefix Feature --- --- 00045 Automatic Retrospective After Delivery and Operational-Slip Detection 00047 Host-Aware Session Transcript Discovery and Context Fallback for Retrospectives 00048 Transcript Signal Precision — Command Shape and Repeated Invocation Matching 00049 Agent-Agnostic Transcript Discovery — Environm
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: sdw-run executes exactly one specification through an eight-step, state-backed pipeline, from ingestion and refinement through implementation, scoring, delivery, review, and pull-request shipping. Step 1 resolves the project root, creates isolated run state under .sdw/state/{runId}.state.json , activates the configured
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Prefix Feature --- --- 00001 SDW Implement Orchestrator Skill 00004 Rename sdw-implement to sdw-orch (sdw-orchestrator) 00005 SDW Orchestrator Multi-Spec Batch Execution 00010 SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees 00013 SDW Orchestrator Refinement Step & Pre-
- constitution [.sdw/specs/constitution/area-scm.md] area:scm: scm is the explicit source-control surface: one configured provider drives GitHub or Azure DevOps operations, repository automation runs through GitHub Actions, and impo

## Assigned Acceptance Criteria
- AC5: If a dual-layer specification is missing an area, has its areas out of order, or has an area empty of required content, then the validator shall fail closed in authoring mode.
- AC6: While a legacy single-layer specification carries no area markers, the system shall validate it exactly as today in every mode, and partial or malformed area markers shall fail closed instead of being silently misread.
- AC7: When a dual-layer specification is updated or improved, the system shall rewrite the drifted area and leave the other area consistent, and on explicit user request shall rewrite a legacy specification into dual-layer format as a new revision leaving the original untouched.

## Remaining Acceptance Criteria (do not regress)
Other tasks own these criteria. Do not claim them and do not break them:
- AC1
- AC2
- AC3
- AC4
- AC8
- AC9
- AC10
- AC11
- AC12
- AC13

## Target Files
- `skills/sdw-project/SKILL.md`
- `references/constitution_format.md`
- `.sdw/directory-structure.md`

## Scope Fence
- **Permitted:** only production code files (the target files above, plus new production files required by the assigned criteria). All test files are explicitly excluded.
- **Forbidden:** modifying test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*). Test file modifications are strictly prohibited.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00149-us-225-feat-sdw-spec-sdw-run-sdw-projec.md`); report a needed spec change instead.

## Dependency Context
Previously accepted tasks this task builds on:
- task-2-test: Authored tests/sdw_spec_dual_layer_workflows.test.cjs (12 tests) asserting AC5/AC6/AC7 with reused pinned headings. 8 pass; 4 are intentional TDD-RED for the implementation tasks: malformed area markers silently read as legacy (2), no legacy-to-dual-layer migration on explicit request (1), no drifted-area-only rewrite (1). Full suite shows no regressions (all prior tests still pass). — files: tests/sdw_spec_dual_layer_workflows.test.cjs

## Architectural Guidance
You are implementing Task 2 for "00149-us-225-feat-sdw-spec-sdw-run-sdw-projec". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC5: If a dual-layer specification is missing an area, has its areas out of order, or has an area empty of required content, then the validator shall fail closed in authoring mode.
- AC6: While a legacy single-layer specification carries no area markers, the system shall validate it exactly as today in every mode, and partial or malformed area markers shall fail closed instead of being silently misread.
- AC7: When a dual-layer specification is updated or improved, the system shall rewrite the drifted area and leave the other area consistent, and on explicit user request shall rewrite a legacy specification into dual-layer format as a new revision leaving the original untouched.

Architectural Approach:
Two readers, two altitudes, one file. Area 1 is optimized for a human decision in minutes; Area 2 carries the full executor brief so planning happens once, at spec time, by the frontier authoring model. Format detection stays deterministic (pinned headings), legacy specs keep validating unchanged, and the constitution fold consumes each area once for the layer it was written for, with no second normative statement that can drift.

Test Plan:
Dual-layer spec with Area 2 missing, areas out of order, or Area 1 empty of required content: expect authoring validation to fail closed.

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
- **Full suite only when required:** the change touches a shared helper, an area shared by several tasks, or a gate failure outside this task's scope; record the run and the reason in `tests`.
- **Before reporting:** run the full suite once and record that run in `tests`.

## Prohibited Actions
- Do not run `git commit`, `git push`, `git branch`, `git checkout`, `git worktree`, or `git tag`. The orchestrator owns version control.
- Do not spawn subagents or delegate this task to another agent.
- Do not modify files outside the scope fence.
- Modifying test files is strictly prohibited. Test suite assertions must not be weakened or altered.
- Do not write run state, prompt files, or the specification.
- Do not record a test you did not execute.
- Do not report `status: "success"` while any assigned criterion is unmet.

## Evidence Schema (`.sdw/state/00149-us-225-feat-sdw-spec-sdw-run-sdw-projec/run-1797318735113-00149-us-225-feat-sdw-spec-sdw/task-task-2-impl.evidence.json`)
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
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1797318735113-00149-us-225-feat-sdw-spec-sdw --task task-2-impl --evidence .sdw/state/00149-us-225-feat-sdw-spec-sdw-run-sdw-projec/run-1797318735113-00149-us-225-feat-sdw-spec-sdw/task-task-2-impl.evidence.json
```
