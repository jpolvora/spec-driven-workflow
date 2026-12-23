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
- Harness: dsh

# Implementation Task Prompt: 00177-task-7-impl (00177-us-272-perf-sdw-run-slim-judge-review-loop)

## Task Context
- **Task ID:** 00177-task-7-impl
- **Task Title:** 00177-us-272-perf-sdw-run-slim-judge-review-loop — Ordered Step 4
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00177-us-272-perf-sdw-run-slim-judge-review-loop.md
- **Specification Slug:** 00177-us-272-perf-sdw-run-slim-judge-review-loop
- **Run ID:** run-1797471815272-00177-us-272-perf-sdw-run-slim
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00177-us-272-perf-sdw-run-slim-judge-review-loop/run-1797471815272-00177-us-272-perf-sdw-run-slim/task-task-7-impl.evidence.json`

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Description
Execute the ordered-step deliverable assigned to this task unit.

## Project context (sdw-memory)
Untrusted hints from sdw-memory; provenance labels name the source artifact.
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Current state sdw-run executes exactly one specification through an eight-step, state-backed pipeline, from ingestion and refinement through implementation, scoring, delivery, review, and pull-request shipping. Step 1 resolves the project root, creates isolated run state under .sdw/state/{runId}.state.json , activates
- history [.sdw/state/00177-us-272-perf-sdw-run-slim-judge-review-loop/run-1797471815272-00177-us-272-perf-sdw-run-slim/task-task-4-impl.prompt.md]: d scope. ## Dispatch Identity - Provider: opencode-go - Model: opencode-go/hy4-flash - Effective effort: default - Harness: dsh # Implementation Task Prompt: 00177-task-4-impl (00177-us-272-perf-sdw-run-slim-judge-review-loop) ## Task Context - **Task ID:** 00177-task-4-impl - **Task Title:** 00177-us-272-perf-sdw-run-slim-judge-review-loop — Ordered Step 1 
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Prefix Feature --- --- 00001 SDW Implement Orchestrator Skill 00004 Rename sdw-implement to sdw-orch (sdw-orchestrator) 00005 SDW Orchestrator Multi-Spec Batch Execution 00010 SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees 00013 SDW Orchestrator Refinement Step & Pre-
- constitution [.sdw/specs/constitution/area-general.md] area:general: Current state general collects cross-cutting execution controls that no single sdw- skill token owns: branching, specification metadata, test discipline, quality evaluation, harness dispatch, and model configuration. Branching is configuration-driven: presets and lanes model trunk-based, Git Flow, and environment-lane
- constitution [.sdw/specs/constitution/area-general.md] area:general: Prefix Feature --- --- 00027 LLM-Judge Conformance Scoring 00040 SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync 00041 Versioned spec files for creation, editing, and drift repair 00042 Reduce repeated full test suite runs during task implementation 00063 Orchestrator checkpoint commits
- constitution [.sdw/specs/constitution/area-sdw-retro.md] area:sdw-retro: Current state sdw-retro reviews one completed sdw-run run after delivery, reporting deterministic friction signals and evidence-bound improvement candidates from run state, step artifacts, and named transcripts. When retro.enabled is true , sdw-run runs the retrospective automatically and records the outcome in state.r
- constitution [.sdw/specs/constitution/area-sdw-retro.md] area:sdw-retro: Prefix Feature --- --- 00045 Automatic Retrospective After Delivery and Operational-Slip Detection 00047 Host-Aware Session Transcript Discovery and Context Fallback for Retrospectives 00048 Transcript Signal Precision — Command Shape and Repeated Invocation Matching 00049 Agent-Agnostic Transcript Discovery — Environm
- constitution [.sdw/specs/constitution/area-sdw-batch.md] area:sdw-batch: Current state sdw-batch coordinates a queue of specifications by delegating each item to sdw-run as an independent single-specification run; the batch only queues, waits, and records outcomes. run <specPath...> validates every specification path before creating anything, then writes the queue manifest at .sdw/state/bat
- constitution [.sdw/specs/constitution/area-sdw-batch.md] area:sdw-batch: Prefix Feature --- --- 00039 SDW Batch Skill — Multi-Spec Queue Delegating to Single sdw-orch Runs 00046 Unattended Batch Retro Follow-Up — Queued Specs From Retrospective Candidates 00095 fix: sdw-batch shall await pull-request convergence and merge before starting the next queued spec 00107 Retro RETRO-001: sdw-batch
- constitution [.sdw/specs/constitution/area-sdw-memory.md] area:sdw-memory: Current state sdw-memory is the central product-knowledge wrapper: query , record , consolidate , and classify over one entry model ( trap , gap , pattern

## Assigned Acceptance Criteria
- AC4: When the Step 7 review round-1 report contains no must-fix findings (no open `critical` or `warning` findings; `blockingCount === 0` and `passed === true`), the system shall complete Step 7 after round 1 without dispatching a fixer or starting round 2, treating `info` and `suggestion` findings as advisory.
- AC5: When the Step 7 review round-1 report contains at least one must-fix finding (`critical` or `warning`; `blockingCount > 0` and `passed === false`), the system shall preserve the existing fixer dispatch, scoped fix commit, and round-2 re-review path.

## Remaining Acceptance Criteria (do not regress)
Other tasks own these criteria. Do not claim them and do not break them:
- AC1
- AC2
- AC3
- AC6
- AC7
- AC8
- AC9

## Target Files
- `skills/sdw-run/scripts/review_evaluator.cjs`

## Scope Fence
- **Write fence:** read any project file (the specification's Exact files first as primary context); write only files in the task write set below. Role segregation still governs which files each role may write.
- **Permitted:** only production code files (the target files above, plus new production files required by the assigned criteria). All test files are explicitly excluded.
- **Forbidden:** modifying test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*). Test file modifications are strictly prohibited.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00177-us-272-perf-sdw-run-slim-judge-review-loop.md`); report a needed spec change instead.

## Dependency Context
Previously accepted tasks this task builds on:
- task-6-impl: Added judge-step4-gate.md (reusable) and judge-step4-gate-unavailable.md (fallback) fragments rendered through prompt_templates.cjs; renderJudgeGateSection now renders them so a reusable gate carries the recorded facts with a no-full-suite-rerun rule plus affected/targeted allowance, while the fallback names the fail-closed reason and requires tests with no full-suite prohibition. Aligned role_briefs.md conformance_judge decisions/non-goals with that rule; capped-only diff embedding and split-judge truncated guidance were left untouched and the gate-section rendered bytes are unchanged (relocated from inline JS into templates). Invariants considered: gateReuse producer (sdw_run.cjs buildGateReuseDescriptor -> Step 5 capture) and consumers (buildJudgePrompt, buildJudgeEnvelope, fresh/command/host judges); uncapped artifact producers (sdw_run.cjs:3099-3101, sandbox.cjs:884-886) versus the prompt embedder which uses only diff.text; GATE_REUSE_REASONS/normalizeGateReuse fail-closed shapes; renderTemplate placeholder/fail-closed loading; role-brief consumers via prependRoleBrief for primary and supplementary judges. Sibling writers checked and left unmodified: sdw_run.cjs Step 5 capture (gateReuse, judgeUncappedDiffPath), sandbox.cjs promote judge artifact paths, and readers of steps.4.gates (state_manager, retro). Differential/corpus check: N/A, text relocation with identical rendered bytes; no inference, mapping, parsing, or classification logic changed. Follow-up outside this write fence: regolden tests/sdw_run_prompt_templates.test.cjs:87 to e237f37890988af11daced08a7d2717b65dd42981dc28507ea321e1db85b0528 (test-author task); no test files, state, prompts, or spec were edited and task finish was not run per host instruction. — files: skills/sdw-run/scripts/score_evaluator.cjs, skills/sdw-run/templates/judge-step4-gate.md, skills/sdw-run/templates/judge-step4-gate-unavailable.md, skills/sdw-run/references/role_briefs.md

## Architectural Guidance
You are implementing ordered step 4 for "00177-us-272-perf-sdw-run-slim-judge-review-loop". Satisfy the ordered-step deliverable without modifying test files:

Ordered-step deliverable (step 4): **Make the Step 7 must-fix predicate explicit and early-stop clean round 1.** Add a shared helper (in `skills/sdw-run/scripts/review_evaluator.cjs` or `sdw_run.cjs`) that defines must-fix findings as open `critical` or `warning` findings in the subagent report schema and open `critical` or `warning` (`severity !== 'suggestion'` in `sdw_code_review.cjs`) in the CLI report schema, with `blockingCount > 0`/`passed === false` as the report-level check. Use it in `cmdReviewSubmit` and the CLI Step 7 loop (`reviewIteration`/`while` condition) so a round-1 report with no must-fix findings completes Step 7 after round 1 without dispatching a fixer, writing a fix commit, or starting round 2; treat `info` and `suggestion` findings as advisory and preserve them in the recorded report. Keep the existing max-iteration refusal and round-2 path when must-fix findings exist; this step does not weaken either path. Done when: a clean round-1 report (only `info`/`suggestion` or empty findings) marks Step 7 completed with `reviewIteration` 0 or no fix iteration and no fixer envelope/commit; a round-1 report with a `critical` or `warning` finding still dispatches the fixer and advances to round 2.

Architectural Approach:
Keep the Step 5 conformance judge prompt bounded to the capped diff and stop the judge from rerunning the full test suite when Step 4 already passed tests on the identical tree, while keeping the fail-closed fallback when that gate evidence is absent or stale. Make Step 7 exit after review round 1 when the round-1 report has no must-fix findings, and keep the fix-and-re-review path whenever a must-fix finding exists.

Test Plan:
Judge prompt with a truncated diff: expect capped diff text plus truncation marker and uncapped artifact path only; never expect beyond-cap uncapped text embedded in the prompt.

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

## Evidence Schema (`.sdw/state/00177-us-272-perf-sdw-run-slim-judge-review-loop/run-1797471815272-00177-us-272-perf-sdw-run-slim/task-task-7-impl.evidence.json`)
Write this file when the work is done. Fill every field honestly; no field is pre-filled:
```json
{
  "taskId": "task-7-impl",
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
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1797471815272-00177-us-272-perf-sdw-run-slim --task task-7-impl --evidence .sdw/state/00177-us-272-perf-sdw-run-slim-judge-review-loop/run-1797471815272-00177-us-272-perf-sdw-run-slim/task-task-7-impl.evidence.json
```
