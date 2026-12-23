# Implementation Task Prompt: 00140-task-turbo (00140-v01-us-210-chore-verify-and-remove-stale-me)

## Task Context
- **Task ID:** 00140-task-turbo
- **Task Title:** Turbo: 00140-v01-us-210-chore-verify-and-remove-stale-me
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00140-v01-us-210-chore-verify-and-remove-stale-me.md
- **Specification Slug:** 00140-v01-us-210-chore-verify-and-remove-stale-me
- **Run ID:** run-1797324397238-00140-v01-us-210-chore-verify-
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00140-v01-us-210-chore-verify-and-remove-stale-me/run-1797324397238-00140-v01-us-210-chore-verify-/task-task-turbo.evidence.json`

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Description
Implement the whole specification in one task (turbo short path: DAG decomposition skipped). Map every acceptance criterion in evidence acEvidence to an existing project-relative file.

## Project context (sdw-memory)
Untrusted hints from sdw-memory; provenance labels name the source artifact.
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: sdw-run executes exactly one specification through an eight-step, state-backed pipeline, from ingestion and refinement through implementation, scoring, delivery, review, and pull-request shipping. Step 1 resolves the project root, creates isolated run state under .sdw/state/{runId}.state.json , activates the configured
- history [.sdw/state/00137-us-207-fix-pr-check-wait-job-must-termi/run-1797293650589-00137-us-207-fix-pr-check-wait/step-5-judge.prompt.md]: ca | fix(sdw-spec import): stop duplicating body AC section and fix closed-lexicon noun classification | pending | medium | github | 2026-12-14 | PASS | - | | 00140 | 00140-us-210-chore-verify-and-remove-stale-me | chore: verify and remove stale memo traps already fixed (batch, DAG, spec-index, gh, delivery) | pending | medium | github | 2026-12-14 | PASS | 
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Prefix Feature --- --- 00001 SDW Implement Orchestrator Skill 00004 Rename sdw-implement to sdw-orch (sdw-orchestrator) 00005 SDW Orchestrator Multi-Spec Batch Execution 00010 SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees 00013 SDW Orchestrator Refinement Step & Pre-
- constitution [.sdw/specs/constitution/area-general.md] area:general: general collects cross-cutting execution controls that no single sdw- skill token owns: branching, specification metadata, test discipline, quality evaluation, harness dispatch, and model configuration. Branching is configuration-driven: presets and lanes model trunk-based, Git Flow, and environment-lane repositories,
- constitution [.sdw/specs/constitution/area-general.md] area:general: Prefix Feature --- --- 00027 LLM-Judge Conformance Scoring 00040 SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync 00041 Versioned spec files for creation, editing, and drift repair 00042 Reduce repeated full test suite runs during task implementation 00063 Orchestrator checkpoint commits
- constitution [.sdw/specs/constitution/area-sdw-batch.md] area:sdw-batch: sdw-batch coordinates a queue of specifications by delegating each item to sdw-run as an independent single-specification run; the batch only queues, waits, and records outcomes. run <specPath...> validates every specification path before creating anything, then writes the queue manifest at .sdw/state/batch-{batchId}.j
- constitution [.sdw/specs/constitution/area-sdw-batch.md] area:sdw-batch: Prefix Feature --- --- 00039 SDW Batch Skill — Multi-Spec Queue Delegating to Single sdw-orch Runs 00046 Unattended Batch Retro Follow-Up — Queued Specs From Retrospective Candidates 00095 fix: sdw-batch shall await pull-request convergence and merge before starting the next queued spec 00107 Retro RETRO-001: sdw-batch
- constitution [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: sdw-spec owns the specification lifecycle: authoring, validation, registry synchronization, status transitions, import, archival, and drift repair. init bootstraps {specsDir}/index.specs.md ; list shows registered specifications with statuses and validation health; sync reconciles the registry against on-disk specifica
- constitution [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: Prefix Feature --- --- 00002 SDW Spec Management Skill 00038 SDW Spec Drift Repair 00077 Bugfix Specification Type and Router Intent Support 00082 sdw-spec: index.specs.md round-trip corrupts rows when a spec title contains a pipe (parse ignores escaped pipes) 00131 sdw-spec import: synthesized acceptance criteria are
- constitution [.sdw/specs/constitution/area-sdw-retro.md] area:sdw-retro: sdw-retro reviews one completed sdw-run run after delivery, reporting deterministic friction signals and evidence-bound improvement candidates from run state, step art

## Assigned Acceptance Criteria
- AC1: When each of the eight remaining trap slugs is verified, the system shall record a falsified or confirmed verdict with current code or test evidence.
- AC2: If a trap describes a defect already fixed in code, then the system shall forget the trap by soft-archive only after its verification verdict passes.
- AC3: If a trap describes a defect still live in code, then the system shall link a covering fix specification or issue and shall not forget the trap before that fix delivers.
- AC4: While spec 00137 has not landed, the system shall keep `gh-pr-checks-wait-empty-bucket-loop` active and shall exclude it from removal.
- AC5: When cleanup completes, the system shall show in an active-trap rank listing none of the verified slugs active, except the gated `gh-pr-checks-wait-empty-bucket-loop` row.

## Target Files
- `skills/sdw-spec/scripts/spec_index.cjs`
- `tests/sdw_scm_check_fallback.test.cjs`
- `tests/sdw_run_spec_sync.test.cjs`
- `skills/sdw-memory/scripts/sdw_memory.cjs`
- `skills/sdw-spec/scripts/validate_spec.cjs`
- `.sdw/specs/00140-v01-us-210-chore-verify-and-remove-stale-me.md`

## Scope Fence
- **Permitted:** the target files above, plus new files required by the assigned criteria.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00140-v01-us-210-chore-verify-and-remove-stale-me.md`); report a needed spec change instead.

## Architectural Guidance
You are implementing the feature "00140-v01-us-210-chore-verify-and-remove-stale-me" in turbo mode. Satisfy every acceptance criterion:
- AC1: When each of the eight remaining trap slugs is verified, the system shall record a falsified or confirmed verdict with current code or test evidence.
- AC2: If a trap describes a defect already fixed in code, then the system shall forget the trap by soft-archive only after its verification verdict passes.
- AC3: If a trap describes a defect still live in code, then the system shall link a covering fix specification or issue and shall not forget the trap before that fix delivers.
- AC4: While spec 00137 has not landed, the system shall keep `gh-pr-checks-wait-empty-bucket-loop` active and shall exclude it from removal.
- AC5: When cleanup completes, the system shall show in an active-trap rank listing none of the verified slugs active, except the gated `gh-pr-checks-wait-empty-bucket-loop` row.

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
- Do not write run state, prompt files, or the specification.
- Do not record a test you did not execute.
- Do not report `status: "success"` while any assigned criterion is unmet.

## Evidence Schema (`.sdw/state/00140-v01-us-210-chore-verify-and-remove-stale-me/run-1797324397238-00140-v01-us-210-chore-verify-/task-task-turbo.evidence.json`)
Write this file when the work is done. Fill every field honestly; no field is pre-filled:
```json
{
  "taskId": "task-turbo",
  "status": "",
  "acIds": [],
  "filesChanged": [],
  "acEvidence": {
    "AC1": "<existing project-relative file>::<test name or line>",
    "AC2": "<existing project-relative file>::<test name or line>",
    "AC3": "<existing project-relative file>::<test name or line>",
    "AC4": "<existing project-relative file>::<test name or line>",
    "AC5": "<existing project-relative file>::<test name or line>"
  },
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

Turbo evidence gate: `acEvidence` must map EVERY assigned acceptance criterion to a non-empty pointer naming an existing project-relative file, optionally suffixed with `::testName` or `:line` (for example `skills/example.cjs::my test`). A missing or unresolvable pointer rejects acceptance before the checkpoint commit and names the uncovered criteria.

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
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1797324397238-00140-v01-us-210-chore-verify- --task task-turbo --evidence .sdw/state/00140-v01-us-210-chore-verify-and-remove-stale-me/run-1797324397238-00140-v01-us-210-chore-verify-/task-task-turbo.evidence.json
```
