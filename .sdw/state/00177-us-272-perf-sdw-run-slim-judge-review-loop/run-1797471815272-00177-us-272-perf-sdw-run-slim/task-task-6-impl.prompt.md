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

# Implementation Task Prompt: 00177-task-6-impl (00177-us-272-perf-sdw-run-slim-judge-review-loop)

## Task Context
- **Task ID:** 00177-task-6-impl
- **Task Title:** 00177-us-272-perf-sdw-run-slim-judge-review-loop — Ordered Step 3
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00177-us-272-perf-sdw-run-slim-judge-review-loop.md
- **Specification Slug:** 00177-us-272-perf-sdw-run-slim-judge-review-loop
- **Run ID:** run-1797471815272-00177-us-272-perf-sdw-run-slim
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00177-us-272-perf-sdw-run-slim-judge-review-loop/run-1797471815272-00177-us-272-perf-sdw-run-slim/task-task-6-impl.evidence.json`

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Description
Execute the ordered-step deliverable assigned to this task unit.

## Project context (sdw-memory)
Untrusted hints from sdw-memory; provenance labels name the source artifact.
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Current state sdw-run executes exactly one specification through an eight-step, state-backed pipeline, from ingestion and refinement through implementation, scoring, delivery, review, and pull-request shipping. Step 1 resolves the project root, creates isolated run state under .sdw/state/{runId}.state.json , activates
- history [.sdw/state/00177-us-272-perf-sdw-run-slim-judge-review-loop/run-1797471815272-00177-us-272-perf-sdw-run-slim/task-task-1-impl.prompt.md]: d scope. ## Dispatch Identity - Provider: opencode-go - Model: opencode-go/hy4-flash - Effective effort: default - Harness: dsh # Implementation Task Prompt: 00177-task-1-impl (00177-us-272-perf-sdw-run-slim-judge-review-loop) ## Task Context - **Task ID:** 00177-task-1-impl - **Task Title:** 00177-us-272-perf-sdw-run-slim-judge-review-loop — Core Logic & Fo
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Prefix Feature --- --- 00001 SDW Implement Orchestrator Skill 00004 Rename sdw-implement to sdw-orch (sdw-orchestrator) 00005 SDW Orchestrator Multi-Spec Batch Execution 00010 SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees 00013 SDW Orchestrator Refinement Step & Pre-
- constitution [.sdw/specs/constitution/area-general.md] area:general: Current state general collects cross-cutting execution controls that no single sdw- skill token owns: branching, specification metadata, test discipline, quality evaluation, harness dispatch, and model configuration. Branching is configuration-driven: presets and lanes model trunk-based, Git Flow, and environment-lane
- constitution [.sdw/specs/constitution/area-general.md] area:general: Prefix Feature --- --- 00027 LLM-Judge Conformance Scoring 00040 SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync 00041 Versioned spec files for creation, editing, and drift repair 00042 Reduce repeated full test suite runs during task implementation 00063 Orchestrator checkpoint commits
- constitution [.sdw/specs/constitution/area-sdw-retro.md] area:sdw-retro: Current state sdw-retro reviews one completed sdw-run run after delivery, reporting deterministic friction signals and evidence-bound improvement candidates from run state, step artifacts, and named transcripts. When retro.enabled is true , sdw-run runs the retrospective automatically and records the outcome in state.r
- constitution [.sdw/specs/constitution/area-sdw-retro.md] area:sdw-retro: Prefix Feature --- --- 00045 Automatic Retrospective After Delivery and Operational-Slip Detection 00047 Host-Aware Session Transcript Discovery and Context Fallback for Retrospectives 00048 Transcript Signal Precision — Command Shape and Repeated Invocation Matching 00049 Agent-Agnostic Transcript Discovery — Environm
- constitution [.sdw/specs/constitution/area-sdw-batch.md] area:sdw-batch: Current state sdw-batch coordinates a queue of specifications by delegating each item to sdw-run as an independent single-specification run; the batch only queues, waits, and records outcomes. run <specPath...> validates every specification path before creating anything, then writes the queue manifest at .sdw/state/bat
- constitution [.sdw/specs/constitution/area-sdw-batch.md] area:sdw-batch: Prefix Feature --- --- 00039 SDW Batch Skill — Multi-Spec Queue Delegating to Single sdw-orch Runs 00046 Unattended Batch Retro Follow-Up — Queued Specs From Retrospective Candidates 00095 fix: sdw-batch shall await pull-request convergence and merge before starting the next queued spec 00107 Retro RETRO-001: sdw-batch
- constitution [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: Current state sdw-spec owns the specification lifecycle: authoring, validation, registry synchronization, status transitions, import, archival, and drift repa

## Assigned Acceptance Criteria
- (none assigned; treat the task description as the requirement)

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

## Target Files
- `skills/sdw-run/scripts/score_evaluator.cjs`
- `skills/sdw-run/templates/judge-step4-gate.md`
- `skills/sdw-run/references/role_briefs.md`

## Scope Fence
- **Write fence:** read any project file (the specification's Exact files first as primary context); write only files in the task write set below. Role segregation still governs which files each role may write.
- **Permitted:** only production code files (the target files above, plus new production files required by the assigned criteria). All test files are explicitly excluded.
- **Forbidden:** modifying test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*). Test file modifications are strictly prohibited.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00177-us-272-perf-sdw-run-slim-judge-review-loop.md`); report a needed spec change instead.

## Dependency Context
Previously accepted tasks this task builds on:
- task-5-impl: Added buildGateReuseDescriptor() beside computeTreeFingerprint() in skills/sdw-run/scripts/sdw_run.cjs and wired it into Step 5 capture: read state.steps[4].gates.test, recompute the current tree fingerprint at capture time, and pass a fail-closed gate-reuse descriptor to scoreEvaluator.buildJudgePrompt and buildJudgeEnvelope. Reuse is claimed only when status is passed and both fingerprints are present and equal, carrying gate summary (status, scope, fallbackReason, selected, total, durationMs); every other shape yields missing-gate / gate-not-passed / missing-fingerprint / fingerprint-mismatch and never claims tests passed. Descriptor shape matches the task-1 builder contract pinned by AC2/AC3 and stays a read-only input (AC9). Invariants considered: fingerprint producer (computeTreeFingerprint + gates.test writes at sdw_run.cjs 1223/1233/1258) and consumer (gateReuse spread and fail-closed normalizeGateReuse in score_evaluator.cjs), legacy gates without a fingerprint fall to missing-fingerprint, gate scope/selection fields and AC7 turbo Step 5/7 skip branches untouched. Sibling writers of steps.4.gates checked and left unmodified: state_manager.cjs (updateStepState/recordGate), retro.cjs and retro_protocol.md readers, sandbox.cjs gate records, and score_evaluator.cjs builders. Differential/corpus check: N/A, no inference/mapping/parsing/classification logic changed; additive wiring only. Test files, state, prompts, and the spec were not edited; task finish was not run per host instruction. — files: skills/sdw-run/scripts/sdw_run.cjs

## Architectural Guidance
You are implementing ordered step 3 for "00177-us-272-perf-sdw-run-slim-judge-review-loop". Satisfy the ordered-step deliverable without modifying test files:

Ordered-step deliverable (step 3): **Embed capped diff only and add the gate-reuse/fallback guidance to the judge prompt.** In `skills/sdw-run/scripts/score_evaluator.cjs` (`buildJudgePrompt`, `buildJudgeEnvelope`) keep embedding only `diff.text` from the capped diff and never embed `uncappedDiff` text; keep writing `step-5-judge-uncapped.diff.txt` and advertising its path when truncated. Add a prompt template fragment (for example `skills/sdw-run/templates/judge-step4-gate.md` rendered through `prompt_templates.cjs`, or extend `judge-rules.md` if no new fragment is needed) that: when reusable, tells the judge the Step 4 test gate passed on the identical tree and forbids rerunning the full test suite while allowing affected/targeted suites; when not reusable, states reuse is unavailable and instructs the judge to run required tests. Update `skills/sdw-run/references/role_briefs.md` `conformance_judge` non-goals/decisions to match. Keep prompt full-suite prohibition out of non-reusable fallback and keep existing split-judge truncated guidance intact. Done when: a truncated fixture prompt contains the capped text and truncation marker but not the beyond-cap uncapped text, names the uncapped artifact path, includes the reuse instruction with gate facts for an identical passing tree, includes the fallback instruction for missing/stale/mismatched records, and stays unchanged in score/verdict contract sections.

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

## Evidence Schema (`.sdw/state/00177-us-272-perf-sdw-run-slim-judge-review-loop/run-1797471815272-00177-us-272-perf-sdw-run-slim/task-task-6-impl.evidence.json`)
Write this file when the work is done. Fill every field honestly; no field is pre-filled:
```json
{
  "taskId": "task-6-impl",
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
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1797471815272-00177-us-272-perf-sdw-run-slim --task task-6-impl --evidence .sdw/state/00177-us-272-perf-sdw-run-slim-judge-review-loop/run-1797471815272-00177-us-272-perf-sdw-run-slim/task-task-6-impl.evidence.json
```
