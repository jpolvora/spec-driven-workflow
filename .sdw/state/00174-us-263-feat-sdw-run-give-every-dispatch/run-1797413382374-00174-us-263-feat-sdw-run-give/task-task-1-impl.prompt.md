# Implementation Task Prompt: 00174-task-1-impl (00174-us-263-feat-sdw-run-give-every-dispatch)

## Task Context
- **Task ID:** 00174-task-1-impl
- **Task Title:** 00174-us-263-feat-sdw-run-give-every-dispatch — Core Logic & Foundation
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00174-us-263-feat-sdw-run-give-every-dispatch.md
- **Specification Slug:** 00174-us-263-feat-sdw-run-give-every-dispatch
- **Run ID:** run-1797413382374-00174-us-263-feat-sdw-run-give
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00174-us-263-feat-sdw-run-give-every-dispatch/run-1797413382374-00174-us-263-feat-sdw-run-give/task-task-1-impl.evidence.json`

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Description
Execute implementation to satisfy the test suite for assigned acceptance criteria without modifying test files.

## Project context (sdw-memory)
Untrusted hints from sdw-memory; provenance labels name the source artifact.
- constitution [.sdw/specs/constitution/area-general.md] area:general: general collects cross-cutting execution controls that no single sdw- skill token owns: branching, specification metadata, test discipline, quality evaluation, harness dispatch, and model configuration. Branching is configuration-driven: presets and lanes model trunk-based, Git Flow, and environment-lane repositories,
- history [.sdw/state/00174-us-263-feat-sdw-run-give-every-dispatch/run-1797413382374-00174-us-263-feat-sdw-run-give/task-task-1-test.prompt.md]: # Implementation Task Prompt: 00174-task-1-test (00174-us-263-feat-sdw-run-give-every-dispatch) ## Task Context - **Task ID:** 00174-task-1-test - **Task Title:** 00174-us-263-feat-sdw-run-give-every-dispatch — Test Authoring (Core Logic & Foundation) - **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00174-us-263-feat-sdw-run-give-every-
- constitution [.sdw/specs/constitution/area-general.md] area:general: Prefix Feature --- --- 00027 LLM-Judge Conformance Scoring 00040 SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync 00041 Versioned spec files for creation, editing, and drift repair 00042 Reduce repeated full test suite runs during task implementation 00063 Orchestrator checkpoint commits
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: sdw-run executes exactly one specification through an eight-step, state-backed pipeline, from ingestion and refinement through implementation, scoring, delivery, review, and pull-request shipping. Step 1 resolves the project root, creates isolated run state under .sdw/state/{runId}.state.json , activates the configured
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Prefix Feature --- --- 00001 SDW Implement Orchestrator Skill 00004 Rename sdw-implement to sdw-orch (sdw-orchestrator) 00005 SDW Orchestrator Multi-Spec Batch Execution 00010 SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees 00013 SDW Orchestrator Refinement Step & Pre-
- constitution [.sdw/specs/constitution/area-sdw-retro.md] area:sdw-retro: sdw-retro reviews one completed sdw-run run after delivery, reporting deterministic friction signals and evidence-bound improvement candidates from run state, step artifacts, and named transcripts. When retro.enabled is true , sdw-run runs the retrospective automatically and records the outcome in state.retro ; a retro
- constitution [.sdw/specs/constitution/area-sdw-retro.md] area:sdw-retro: Prefix Feature --- --- 00045 Automatic Retrospective After Delivery and Operational-Slip Detection 00047 Host-Aware Session Transcript Discovery and Context Fallback for Retrospectives 00048 Transcript Signal Precision — Command Shape and Repeated Invocation Matching 00049 Agent-Agnostic Transcript Discovery — Environm
- constitution [.sdw/specs/constitution/area-sdw-batch.md] area:sdw-batch: sdw-batch coordinates a queue of specifications by delegating each item to sdw-run as an independent single-specification run; the batch only queues, waits, and records outcomes. run <specPath...> validates every specification path before creating anything, then writes the queue manifest at .sdw/state/batch-{batchId}.j
- constitution [.sdw/specs/constitution/area-sdw-batch.md] area:sdw-batch: Prefix Feature --- --- 00039 SDW Batch Skill — Multi-Spec Queue Delegating to Single sdw-orch Runs 00046 Unattended Batch Retro Follow-Up — Queued Specs From Retrospective Candidates 00095 fix: sdw-batch shall await pull-request convergence and merge before starting the next queued spec 00107 Retro RETRO-001: sdw-batch
- constitution [.sdw/specs/constitution/area-sdw-ship-pr.md] area:sdw-ship-pr: sdw-ship-pr owns the delivery tail: pre-PR verification gates, branch publishing, pull-request creation or reuse, check polling, review-thread convergence

## Assigned Acceptance Criteria
- AC1: The system shall provide a single role brief catalog in `skills/sdw-run/references/role_briefs.md` keyed by role id, covering planner, test author, implementer, judge, reviewer, review fixer, ship, retro, refiner, and split judge.
- AC2: When a dispatch prompt is rendered, the system shall place that role's brief at the top of the prompt, before the environment and scope sections.
- AC3: The system shall render each brief's dispatch identity with the resolved provider, model, effective effort, and harness, and shall state the deviation when the effective effort differs from the requested effort.

## Remaining Acceptance Criteria (do not regress)
Other tasks own these criteria. Do not claim them and do not break them:
- AC4
- AC5
- AC6

## Target Files
- `skills/sdw-run/references/orchestrator_protocol.md`
- `skills/sdw-run/references/role_briefs.md`
- `skills/sdw-run/scripts/prompt_templates.cjs`
- `skills/sdw-run/scripts/worker_environment.cjs`
- `.sdw/config.json`
- `scripts/build-site.cjs`
- `skills/sdw-spec/scripts/validate_spec.cjs`
- `.sdw/specs/00174-us-263-feat-sdw-run-give-every-dispatch.md`
- `skills/sdw-rules/scripts/sdw_rules.cjs`

## Scope Fence
- **Permitted:** only production code files (the target files above, plus new production files required by the assigned criteria). All test files are explicitly excluded.
- **Forbidden:** modifying test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*). Test file modifications are strictly prohibited.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00174-us-263-feat-sdw-run-give-every-dispatch.md`); report a needed spec change instead.

## Dependency Context
Previously accepted tasks this task builds on:
- task-1-test: Authored 6 TDD tests in the two assigned site test files: AC1 pins the single role_briefs.md catalog keyed by all ten dispatch role ids; AC2/AC3 pin the brief-placement and dispatch-identity (provider/model/effective effort/harness/deviation) contract in orchestrator_protocol.md, sdw-run SKILL.md, FEATURES.md and site copy, plus the regenerated skills-data island. Five tests are red against the unwired pipeline and one regeneration guard is green; no production or non-test file was modified. Hash-reconciliation obligation for the impl/host: adding a brief to rendered prompts will break the five golden prompt hashes in tests/sdw_run_prompt_templates.test.cjs (AC3 implementation/judge/reviewer/fixer pins at lines 76/87/99/114 and the 00130 AC1 pin at line 182); those hashes must be recomputed and updated through the intentional-diff path, not hand-edited, by a task that owns that test file. — files: tests/sdw_site.test.cjs, tests/sdw_site_interactions.test.cjs

## Architectural Guidance
You are implementing Task 1 for "00174-us-263-feat-sdw-run-give-every-dispatch". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC1: The system shall provide a single role brief catalog in `skills/sdw-run/references/role_briefs.md` keyed by role id, covering planner, test author, implementer, judge, reviewer, review fixer, ship, retro, refiner, and split judge.
- AC2: When a dispatch prompt is rendered, the system shall place that role's brief at the top of the prompt, before the environment and scope sections.
- AC3: The system shall render each brief's dispatch identity with the resolved provider, model, effective effort, and harness, and shall state the deviation when the effective effort differs from the requested effort.

Architectural Approach:
Every prompt the orchestrator emits opens with a short brief that says who the dispatched agent is: the role's mission, the expertise it is expected to apply, its explicit non-goals, and the model, effort, provider, and harness actually in effect for that dispatch. The brief comes from one catalog keyed by role id, so tightening a role is a one-file change.

Test Plan:
Catalog missing a dispatched role: expect the `unresolved role brief` marker and a successful dispatch, not a crash.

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

## Evidence Schema (`.sdw/state/00174-us-263-feat-sdw-run-give-every-dispatch/run-1797413382374-00174-us-263-feat-sdw-run-give/task-task-1-impl.evidence.json`)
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
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1797413382374-00174-us-263-feat-sdw-run-give --task task-1-impl --evidence .sdw/state/00174-us-263-feat-sdw-run-give-every-dispatch/run-1797413382374-00174-us-263-feat-sdw-run-give/task-task-1-impl.evidence.json
```
