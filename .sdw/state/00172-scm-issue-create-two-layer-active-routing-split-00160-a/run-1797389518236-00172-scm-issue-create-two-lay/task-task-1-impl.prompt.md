# Implementation Task Prompt: 00172-task-1-impl (00172-scm-issue-create-two-layer-active-routing-split-00160-a)

## Task Context
- **Task ID:** 00172-task-1-impl
- **Task Title:** 00172-scm-issue-create-two-layer-active-routing-split-00160-a — Core Logic & Foundation
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00172-scm-issue-create-two-layer-active-routing-split-00160-a.md
- **Specification Slug:** 00172-scm-issue-create-two-layer-active-routing-split-00160-a
- **Run ID:** run-1797389518236-00172-scm-issue-create-two-lay
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00172-scm-issue-create-two-layer-active-routing-split-00160-a/run-1797389518236-00172-scm-issue-create-two-lay/task-task-1-impl.evidence.json`

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Description
Execute implementation to satisfy the test suite for assigned acceptance criteria without modifying test files.

## Project context (sdw-memory)
Untrusted hints from sdw-memory; provenance labels name the source artifact.
- constitution [.sdw/specs/constitution/area-general.md] area:general: general collects cross-cutting execution controls that no single sdw- skill token owns: branching, specification metadata, test discipline, quality evaluation, harness dispatch, and model configuration. Branching is configuration-driven: presets and lanes model trunk-based, Git Flow, and environment-lane repositories,
- history [.sdw/state/00172-scm-issue-create-two-layer-active-routing-split-00160-a/run-1797389518236-00172-scm-issue-create-two-lay/task-task-1-test.prompt.md]: # Implementation Task Prompt: 00172-task-1-test (00172-scm-issue-create-two-layer-active-routing-split-00160-a) ## Task Context - **Task ID:** 00172-task-1-test - **Task Title:** 00172-scm-issue-create-two-layer-active-routing-split-00160-a — Test Authoring (Core Logic & Foundation) - **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00172
- constitution [.sdw/specs/constitution/area-general.md] area:general: Prefix Feature --- --- 00027 LLM-Judge Conformance Scoring 00040 SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync 00041 Versioned spec files for creation, editing, and drift repair 00042 Reduce repeated full test suite runs during task implementation 00063 Orchestrator checkpoint commits
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: sdw-run executes exactly one specification through an eight-step, state-backed pipeline, from ingestion and refinement through implementation, scoring, delivery, review, and pull-request shipping. Step 1 resolves the project root, creates isolated run state under .sdw/state/{runId}.state.json , activates the configured
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Prefix Feature --- --- 00001 SDW Implement Orchestrator Skill 00004 Rename sdw-implement to sdw-orch (sdw-orchestrator) 00005 SDW Orchestrator Multi-Spec Batch Execution 00010 SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees 00013 SDW Orchestrator Refinement Step & Pre-
- constitution [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: sdw-spec owns the specification lifecycle: authoring, validation, registry synchronization, status transitions, import, archival, and drift repair. init bootstraps {specsDir}/index.specs.md ; list shows registered specifications with statuses and validation health; sync reconciles the registry against on-disk specifica
- constitution [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: Prefix Feature --- --- 00002 SDW Spec Management Skill 00038 SDW Spec Drift Repair 00077 Bugfix Specification Type and Router Intent Support 00082 sdw-spec: index.specs.md round-trip corrupts rows when a spec title contains a pipe (parse ignores escaped pipes) 00131 sdw-spec import: synthesized acceptance criteria are
- constitution [.sdw/specs/constitution/area-sdw-retro.md] area:sdw-retro: sdw-retro reviews one completed sdw-run run after delivery, reporting deterministic friction signals and evidence-bound improvement candidates from run state, step artifacts, and named transcripts. When retro.enabled is true , sdw-run runs the retrospective automatically and records the outcome in state.retro ; a retro
- constitution [.sdw/specs/constitution/area-sdw-retro.md] area:sdw-retro: Prefix Feature --- --- 00045 Automatic Retrospective After Delivery and Operational-Slip Detection 00047 Host-Aware Session Transcript Discovery and Context Fallback for Retrospectives 00048 Transcript Signal Precision — Command Shape and Repeated Invocation Matching 00049 Agent-Agnostic Transcript Discovery — Environm
- constitution [.sdw/specs/constitution/area-sdw-batch.md] area:sdw-batch: sdw-batch coordinates a queue of specifications by delegating each item to sdw-run as an independent single-specification run; the batch only queue

## Assigned Acceptance Criteria
- AC1: The system shall render SCM issue bodies through the existing two-layer scaffold and validator used by local specs, with the pinned area headings and normative criteria in Part 2, and shall introduce no new issue/spec template.
- AC2: If a would-be issue body carries malformed or partial two-layer area markers, then the system shall fail closed before creating the SCM issue and shall report the existing dual-layer near-miss validation error.
- AC3: When an issue written through the new path is imported by `sdw-spec import`, the system shall produce a dual-layer specification that preserves the Part 1 narrative and the Part 2 acceptance-criteria count, order, and wording, and that passes authoring validation on the dual-layer path.

## Remaining Acceptance Criteria (do not regress)
Other tasks own these criteria. Do not claim them and do not break them:
- AC4
- AC5

## Target Files
- `skills/sdw-router/SKILL.md`
- `skills/sdw-spec/SKILL.md`
- `docs/index.html`
- `skills/sdw-spec/scripts/spec_creator.cjs`
- `skills/sdw-spec/scripts/providers/base.cjs`
- `providers/github.cjs`
- `providers/ado.cjs`
- `skills/sdw-spec/scripts/scm_provider_contract.cjs`
- `skills/sdw-config/scripts/sdw_config.cjs`
- `.sdw/config.json`
- `skills/sdw-run/scripts/sdw_run.cjs`
- `skills/sdw-batch/scripts/batch_queue.cjs`
- `skills/sdw-router/scripts/sdw_router.cjs`
- `references/routing_table.md`
- `skills/sdw-router/references/routing_table.md`
- `skills/sdw-spec/scripts/sdw_spec.cjs`
- `skills/sdw-spec/scripts/providers/github.cjs`
- `skills/sdw-spec/scripts/providers/ado.cjs`
- `skills/sdw-spec/scripts/validate_spec.cjs`
- `.sdw/specs/00172-scm-issue-create-two-layer-active-routing-split-00160-a.md`
- `skills/sdw-rules/scripts/sdw_rules.cjs`
- `skills/sdw-memory/scripts/sdw_memory.cjs`

## Scope Fence
- **Permitted:** only production code files (the target files above, plus new production files required by the assigned criteria). All test files are explicitly excluded.
- **Forbidden:** modifying test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*). Test file modifications are strictly prohibited.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00172-scm-issue-create-two-layer-active-routing-split-00160-a.md`); report a needed spec change instead.

## Dependency Context
Previously accepted tasks this task builds on:
- task-1-test: Authored 11 TDD-red tests across three test files: AC1 pins pinned-heading two-layer SCM issue bodies with Part 2 EARS criteria and no new template; AC2 pins fail-closed refusal of near-miss/partial markers before createWorkItem with area-malformed/area-missing; AC3 pins import round-trip preservation of Part 1 narrative and Part 2 AC count/order/wording plus authoring validation. Production code and other tasks' files were not touched; all 8 failing assertions are the intended TDD reds. — files: tests/sdw_spec_issue_roundtrip.test.cjs, tests/sdw_spec_dual_layer_areas.test.cjs, tests/sdw_spec_dual_layer_workflows.test.cjs

## Architectural Guidance
You are implementing Task 1 for "00172-scm-issue-create-two-layer-active-routing-split-00160-a". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC1: The system shall render SCM issue bodies through the existing two-layer scaffold and validator used by local specs, with the pinned area headings and normative criteria in Part 2, and shall introduce no new issue/spec template.
- AC2: If a would-be issue body carries malformed or partial two-layer area markers, then the system shall fail closed before creating the SCM issue and shall report the existing dual-layer near-miss validation error.
- AC3: When an issue written through the new path is imported by `sdw-spec import`, the system shall produce a dual-layer specification that preserves the Part 1 narrative and the Part 2 acceptance-criteria count, order, and wording, and that passes authoring validation on the dual-layer path.

Architectural Approach:
Make SCM issues use the same two-layer specification format local specs already use, and make remote issue creation the default destination for new spec/issue requests while an `sdw-run` or `sdw-batch` is in flight, so authoring does not dirty the working tree, registry, or branch that the running task may commit from. This split (00160-a) delivers parent 00160 AC1-AC5: the provider create contract, the remote-only authoring surface, active run/batch detection, the router default wiring, and the import round-trip proof. Companion 00173-b delivers the inactive/fallback router regression tests and the documentation sync for parent 00160 AC6-AC9.

Test Plan:
A near-miss marker such as `## Part 1:` or an Area 2 missing: expect creation refused with `area-malformed` or `area-missing` before `gh issue create` runs.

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

## Evidence Schema (`.sdw/state/00172-scm-issue-create-two-layer-active-routing-split-00160-a/run-1797389518236-00172-scm-issue-create-two-lay/task-task-1-impl.evidence.json`)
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
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1797389518236-00172-scm-issue-create-two-lay --task task-1-impl --evidence .sdw/state/00172-scm-issue-create-two-layer-active-routing-split-00160-a/run-1797389518236-00172-scm-issue-create-two-lay/task-task-1-impl.evidence.json
```
