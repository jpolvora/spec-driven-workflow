# Implementation Task Prompt: 00141-task-4-test (00141-v01-us-211-feat-sdw-spec-sdw-run-sdw-memory)

## Task Context
- **Task ID:** 00141-task-4-test
- **Task Title:** 00141-v01-us-211-feat-sdw-spec-sdw-run-sdw-memory — Test Authoring (Task 4)
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00141-v01-us-211-feat-sdw-spec-sdw-run-sdw-memory.md
- **Specification Slug:** 00141-v01-us-211-feat-sdw-spec-sdw-run-sdw-memory
- **Run ID:** run-1797325306158-00141-v01-us-211-feat-sdw-spec
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00141-v01-us-211-feat-sdw-spec-sdw-run-sdw-memory/run-1797325306158-00141-v01-us-211-feat-sdw-spec/task-task-4-test.evidence.json`

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Description
Write failing tests strictly asserting assigned acceptance criteria without modifying production code.

## Project context (sdw-memory)
Untrusted hints from sdw-memory; provenance labels name the source artifact.
- constitution [.sdw/specs/constitution/area-general.md] area:general: general collects cross-cutting execution controls that no single sdw- skill token owns: branching, specification metadata, test discipline, quality evaluation, harness dispatch, and model configuration. Branching is configuration-driven: presets and lanes model trunk-based, Git Flow, and environment-lane repositories,
- history [.sdw/state/00141-v01-us-211-feat-sdw-spec-sdw-run-sdw-memory/run-1797325306158-00141-v01-us-211-feat-sdw-spec/task-task-1-test.prompt.md]: # Implementation Task Prompt: 00141-task-1-test (00141-v01-us-211-feat-sdw-spec-sdw-run-sdw-memory) ## Task Context - **Task ID:** 00141-task-1-test - **Task Title:** 00141-v01-us-211-feat-sdw-spec-sdw-run-sdw-memory — Test Authoring (Core Logic & Foundation) - **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00141-v01-us-211-feat-sdw-spe
- constitution [.sdw/specs/constitution/area-general.md] area:general: Prefix Feature --- --- 00027 LLM-Judge Conformance Scoring 00040 SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync 00041 Versioned spec files for creation, editing, and drift repair 00042 Reduce repeated full test suite runs during task implementation 00063 Orchestrator checkpoint commits
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: sdw-run executes exactly one specification through an eight-step, state-backed pipeline, from ingestion and refinement through implementation, scoring, delivery, review, and pull-request shipping. Step 1 resolves the project root, creates isolated run state under .sdw/state/{runId}.state.json , activates the configured
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Prefix Feature --- --- 00001 SDW Implement Orchestrator Skill 00004 Rename sdw-implement to sdw-orch (sdw-orchestrator) 00005 SDW Orchestrator Multi-Spec Batch Execution 00010 SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees 00013 SDW Orchestrator Refinement Step & Pre-
- constitution [.sdw/specs/constitution/area-sdw-retro.md] area:sdw-retro: sdw-retro reviews one completed sdw-run run after delivery, reporting deterministic friction signals and evidence-bound improvement candidates from run state, step artifacts, and named transcripts. When retro.enabled is true , sdw-run runs the retrospective automatically and records the outcome in state.retro ; a retro
- constitution [.sdw/specs/constitution/area-sdw-retro.md] area:sdw-retro: Prefix Feature --- --- 00045 Automatic Retrospective After Delivery and Operational-Slip Detection 00047 Host-Aware Session Transcript Discovery and Context Fallback for Retrospectives 00048 Transcript Signal Precision — Command Shape and Repeated Invocation Matching 00049 Agent-Agnostic Transcript Discovery — Environm
- constitution [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: sdw-spec owns the specification lifecycle: authoring, validation, registry synchronization, status transitions, import, archival, and drift repair. init bootstraps {specsDir}/index.specs.md ; list shows registered specifications with statuses and validation health; sync reconciles the registry against on-disk specifica
- constitution [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: Prefix Feature --- --- 00002 SDW Spec Management Skill 00038 SDW Spec Drift Repair 00077 Bugfix Specification Type and Router Intent Support 00082 sdw-spec: index.specs.md round-trip corrupts rows when a spec title contains a pipe (parse ignores escaped pipes) 00131 sdw-spec import: synthesized acceptance criteria are
- constitution [.sdw/specs/constitution/area-agent-entrypoints.md] area:agent-entrypoints: agent-entrypoints is the always-loaded front door of SDW: sdw-router routes each prompt to the one skill it needs, and sdw-rules supplies the p

## Assigned Acceptance Criteria
- AC7: The system shall forget no trap on topic similarity alone, because forgetting requires passing criterion or test evidence from the delivering run.

## Remaining Acceptance Criteria (do not regress)
Other tasks own these criteria. Do not claim them and do not break them:
- AC1
- AC2
- AC3
- AC4
- AC5
- AC6

## Target Files
- `tests/sdw_spec.test.cjs`
- `tests/sdw_memory.test.cjs`

## Scope Fence
- **Permitted:** only test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*).
- **Forbidden:** modifying production code files. All non-test files are strictly prohibited.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00141-v01-us-211-feat-sdw-spec-sdw-run-sdw-memory.md`); report a needed spec change instead.

## Dependency Context
Previously accepted tasks this task builds on:
- task-3-impl: Implemented reconcileStep8Memory(projectRoot, {fixed, backend}) in skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs (exported) and documented the Step 8 hook beside the constitution hook in skills/sdw-run/references/orchestrator_protocol.md: only entries with non-empty string run evidence are forgotten, sequentially in declared order, through sdw-memory forgetMemory (sole sibling writer; forgotten/skipped pass through its report, so repeat-after-success records skipped 'no record found' and legacy traps rows are removed by the traps backend); unevidenced listings record skipped with an evidence reason and stay active; backend/load failures record failed with the exact underlying error (unknown-backend string preserved verbatim) and the call always exits 0 (fail-open, AC6). Contract decisions: skipped entries are {backend, reason} and failed {backend, slug, reason} per the test-comment contract; backend defaults to 'auto' and is passed through verbatim; non-string evidence counts as no evidence; sdw-memory is lazy-required so a missing sibling degrades to failed entries, never a throw; no CLI/runShipPr invocation wiring was added because the pinned contract is this function surface and no evidence-sourcing input shape for the CLI is defined. Invariants considered: evidence gating (AC7 boundary), declared-order preservation, repeat-after-success idempotence, legacy hand-written traps rows, disabled/noop backends surfacing as skipped via forgetMemory, and later query omission through actual traps-row removal. Sibling writers checked by grep: forgetMemory producers/consumers (sdw_memory.cjs CLI + tests only), memoryReconciliation producers/consumers (new function + tests + spec; no pre-existing writer in sdw_run.cjs steps[8].output handling, which re-applies merge/prPayload fields), and the constitution hook in runShipPr (unchanged). Differential check: not applicable (no general inference/mapping/parsing/classification logic changed), diff count n/a. BLOCKER for parent/fixer (not production-fixable, test files excluded from this task): tests/sdw_spec.test.cjs fixedByThisSpecSlugs() searches /^Fixed by this spec\s*$/m but its fixture and the canonical scaffold use '- Fixed by this spec:', so that one test fails before reaching production code; equivalent-intent verification with the corrected heading passes, and AC5/AC6 behavior is proven by the 6 passing memory tests plus that verification. — files: skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs, skills/sdw-run/references/orchestrator_protocol.md

## Architectural Guidance
You are authoring tests for Task 4 of "00141-v01-us-211-feat-sdw-spec-sdw-run-sdw-memory". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC7: The system shall forget no trap on topic similarity alone, because forgetting requires passing criterion or test evidence from the delivering run.

Architectural Approach:
Goal: Add the standing rule that every specification ends with a memory reconciliation check. Each spec declares which consulted traps it fixes, and delivery forgets exactly those traps, on evidence from the delivering run, through `sdw-memory`.

Test Plan:
Draft without the Memory Reconciliation section: expect authoring validation failure.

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
- **Full suite only when required:** the change touches a shared helper, an area shared by several tasks, or a gate failure outside this task's scope; record the run and the reason in `tests`.
- **Before reporting:** run the full suite once and record that run in `tests`.

## Prohibited Actions
- Do not run `git commit`, `git push`, `git branch`, `git checkout`, `git worktree`, or `git tag`. The orchestrator owns version control.
- Do not spawn subagents or delegate this task to another agent.
- Do not modify files outside the scope fence.
- Modifying production code files is strictly prohibited. You may only create or modify test files.
- Do not write run state, prompt files, or the specification.
- Do not record a test you did not execute.
- Do not report `status: "success"` while any assigned criterion is unmet.

## Evidence Schema (`.sdw/state/00141-v01-us-211-feat-sdw-spec-sdw-run-sdw-memory/run-1797325306158-00141-v01-us-211-feat-sdw-spec/task-task-4-test.evidence.json`)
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
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1797325306158-00141-v01-us-211-feat-sdw-spec --task task-4-test --evidence .sdw/state/00141-v01-us-211-feat-sdw-spec-sdw-run-sdw-memory/run-1797325306158-00141-v01-us-211-feat-sdw-spec/task-task-4-test.evidence.json
```
