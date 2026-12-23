## Role Brief: implementation

- **Mission:** Make the smallest production change that satisfies the assigned outcomes and existing tests.
- **Expertise:** Reading the surrounding codebase, preserving invariants, and verifying with focused checks.
- **Decisions:** Match existing patterns; prefer clarity over new abstraction; stop at the requested scope.
- **Non-goals:** Does not edit tests, restate requirements, or refactor unrelated code.
- **Done when:** Focused checks pass and every changed file is inside the permitted scope.

## Dispatch Identity
- Provider: opencode-go
- Model: opencode-go/beam-contributor
- Effective effort: high
- Harness: opencode

# Implementation Task Prompt: 00195-task-turbo (00195-fix-sdw-spec-generator-generated-specs-m)

## Task Context
- **Task ID:** 00195-task-turbo
- **Task Title:** Turbo: 00195-fix-sdw-spec-generator-generated-specs-m
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00195-fix-sdw-spec-generator-generated-specs-m.md
- **Specification Slug:** 00195-fix-sdw-spec-generator-generated-specs-m
- **Run ID:** run-1797837551087-00195-fix-sdw-spec-generator-g
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00195-fix-sdw-spec-generator-generated-specs-m/run-1797837551087-00195-fix-sdw-spec-generator-g/task-task-turbo.evidence.json`

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Description
Implement the whole specification in one task (turbo short path: DAG decomposition skipped). Map every acceptance criterion in evidence acEvidence to an existing project-relative file.

## Project context (sdw-memory)
Untrusted hints from sdw-memory; provenance labels name the source artifact.
- constitution [.sdw/specs/constitution/area-general.md] area:general: Current state general collects cross-cutting execution controls that no single sdw- skill token owns: branching, specification metadata, test discipline, quality evaluation, harness dispatch, and model configuration. Branching is configuration-driven: presets and lanes model trunk-based, Git Flow, and environment-lane
- history [.sdw/state/00135-us-200-reverse-specs-from-constitution-only/run-1797307925130-00135-us-200-reverse-specs-fro/task-task-turbo.prompt.md]: shall make `reverse-specs` exit `0` writing nothing, and the system shall never invoke `reverse-specs` automatically as part of a delivery hook. - AC8: When a fixture removes original specs and code after enriched bootstrap (00134), the system shall generate reverse-specs from the constitution bundle alone such that every generated spec passes `validate_spec
- constitution [.sdw/specs/constitution/area-general.md] area:general: Prefix Feature --- --- 00027 LLM-Judge Conformance Scoring 00040 SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync 00041 Versioned spec files for creation, editing, and drift repair 00042 Reduce repeated full test suite runs during task implementation 00063 Orchestrator checkpoint commits
- constitution [.sdw/specs/constitution/area-sdw-batch.md] area:sdw-batch: Current state sdw-batch coordinates a queue of specifications by delegating each item to sdw-run as an independent single-specification run; the batch only queues, waits, and records outcomes. run <specPath...> validates every specification path before creating anything, then writes the queue manifest at .sdw/state/bat
- constitution [.sdw/specs/constitution/area-sdw-batch.md] area:sdw-batch: Prefix Feature --- --- 00039 SDW Batch Skill — Multi-Spec Queue Delegating to Single sdw-orch Runs 00046 Unattended Batch Retro Follow-Up — Queued Specs From Retrospective Candidates 00095 fix: sdw-batch shall await pull-request convergence and merge before starting the next queued spec 00107 Retro RETRO-001: sdw-batch
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Current state sdw-run executes exactly one specification through an eight-step, state-backed pipeline, from ingestion and refinement through implementation, scoring, delivery, review, and pull-request shipping. Step 1 resolves the project root, creates isolated run state under .sdw/state/{runId}.state.json , activates
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Prefix Feature --- --- 00001 SDW Implement Orchestrator Skill 00004 Rename sdw-implement to sdw-orch (sdw-orchestrator) 00005 SDW Orchestrator Multi-Spec Batch Execution 00010 SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees 00013 SDW Orchestrator Refinement Step & Pre-
- constitution [.sdw/specs/constitution/area-sdw-ship-pr.md] area:sdw-ship-pr: Current state sdw-ship-pr owns the delivery tail: pre-PR verification gates, branch publishing, pull-request creation or reuse, check polling, review-thread convergence, and merge handoff. It runs standalone or as the sdw-run Step 8 delegate, carrying the active run id and specification slug into its gates and evidence
- constitution [.sdw/specs/constitution/area-sdw-ship-pr.md] area:sdw-ship-pr: Prefix Feature --- --- 00024 SDW Ship PR Skill — Standalone Delivery, SCM Submission, and Review Convergence 00050 sdw-ship-pr native pre-PR enforcement: gate shipping on run-state evidence and discovered consumer prepare obligations 00059 SDW Review Thread Fidelity — Full Thread Content in list-threads and the Fixer I
- constitution [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: Current state sdw-spec owns the specification lifecycle: authoring, validation, registry synchronization, status transitions, import, archival, and dr

## Assigned Acceptance Criteria
- AC1: When `sdw-spec new` or `sdw-spec import` prepares a specification, the system shall return a scaffold whose authoring-mode errors are limited to `area2-acceptance-criteria` and `acceptance-criteria` and whose warnings are limited to `invariants-scaffold` on tracker imports.
- AC2: If `synthesizeCanonicalSpec()` produces any authoring-mode error or warning outside the named allowed set, then the system shall throw before returning the string, naming every offending code.
- AC3: The system shall run the authoring-mode self-check on both the structured remote path and the sketch scaffold path before either string is returned.
- AC4: When the structured remote path receives complete structured content with EARS acceptance criteria, the system shall emit a body with zero authoring-mode errors and warnings.
- AC5: If the structured remote path lacks EARS acceptance criteria, then the system shall refuse with an error naming the missing-criteria code before any provider call.
- AC6: The system shall preserve each source checklist item verbatim in the Acceptance sketch and shall not convert checklist text into an EARS criterion during generation.
- AC7: When the self-check refuses, the system shall write no specification file, registry row, or remote issue and shall leave any existing file untouched.
- AC8: When the area-conflict detector counts token overlap, the system shall not count the generic document tokens `file`, `spec`, `specification`, or `name` toward the three-token threshold.
- AC9: If an Area 1 prohibition and an affirmative Area 2 step share at least three non-generic tokens, then the system shall report the `area-conflict` defect.
- AC10: The system shall pass the full `npm test` suite on Node 22.

## Target Files
- No explicit targets. Modify the minimum number of files required to satisfy the assigned criteria.

## Scope Fence
- **Write fence:** read any project file (the specification's Exact files first as primary context); write only files in the task write set below. Role segregation still governs which files each role may write.
- **Permitted:** the target files above, plus new files required by the assigned criteria.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00195-fix-sdw-spec-generator-generated-specs-m.md`); report a needed spec change instead.

## Architectural Guidance
You are implementing the feature "00195-fix-sdw-spec-generator-generated-specs-m" in turbo mode. Satisfy every acceptance criterion:
- AC1: When `sdw-spec new` or `sdw-spec import` prepares a specification, the system shall return a scaffold whose authoring-mode errors are limited to `area2-acceptance-criteria` and `acceptance-criteria` and whose warnings are limited to `invariants-scaffold` on tracker imports.
- AC2: If `synthesizeCanonicalSpec()` produces any authoring-mode error or warning outside the named allowed set, then the system shall throw before returning the string, naming every offending code.
- AC3: The system shall run the authoring-mode self-check on both the structured remote path and the sketch scaffold path before either string is returned.
- AC4: When the structured remote path receives complete structured content with EARS acceptance criteria, the system shall emit a body with zero authoring-mode errors and warnings.
- AC5: If the structured remote path lacks EARS acceptance criteria, then the system shall refuse with an error naming the missing-criteria code before any provider call.
- AC6: The system shall preserve each source checklist item verbatim in the Acceptance sketch and shall not convert checklist text into an EARS criterion during generation.
- AC7: When the self-check refuses, the system shall write no specification file, registry row, or remote issue and shall leave any existing file untouched.
- AC8: When the area-conflict detector counts token overlap, the system shall not count the generic document tokens `file`, `spec`, `specification`, or `name` toward the three-token threshold.
- AC9: If an Area 1 prohibition and an affirmative Area 2 step share at least three non-generic tokens, then the system shall report the `area-conflict` defect.
- AC10: The system shall pass the full `npm test` suite on Node 22.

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
- Do not write run state, prompt files, or the specification.
- Do not record a test you did not execute.
- Do not report `status: "success"` while any assigned criterion is unmet.

## Evidence Schema (`.sdw/state/00195-fix-sdw-spec-generator-generated-specs-m/run-1797837551087-00195-fix-sdw-spec-generator-g/task-task-turbo.evidence.json`)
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
    "AC5": "<existing project-relative file>::<test name or line>",
    "AC6": "<existing project-relative file>::<test name or line>",
    "AC7": "<existing project-relative file>::<test name or line>",
    "AC8": "<existing project-relative file>::<test name or line>",
    "AC9": "<existing project-relative file>::<test name or line>",
    "AC10": "<existing project-relative file>::<test name or line>"
  },
  "exactFileWaivers": [
    {
      "path": "<project-relative exact-file path intentionally left unchanged>",
      "reason": "<non-empty truthful reason it was left unchanged; never a token edit made only to satisfy the gate>"
    }
  ],
  "noChange": false,
  "noChangeReason": "<non-empty reason; required only when noChange is true>",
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
- `exactFileWaivers`: use only when an exact-file path inside your write set is intentionally left unchanged. Record one entry per such path as `{"path": "<project-relative exact-file path>", "reason": "<non-empty, truthful reason it was left unchanged>"}`. The reason must be non-empty; never make a token edit solely to satisfy the exact-file coverage gate. Omit the field (or use `[]`) when every exact-file path is changed or none applies.
- `noChange` / `noChangeReason`: use only when the assigned criteria are already satisfied by the baseline and no work is needed (an honest no-work completion). Set `noChange: true`, `filesChanged: []`, `status: "success"`, a non-empty `noChangeReason`, and at least one named passing test. Leave `noChange` false (or omit both fields) otherwise; `noChange` is never a substitute for an exact-file waiver.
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
The parent submits `task finish` from the evidence file path after the worker reports; do not run it yourself.

## Finish Command
Do not run `task finish` yourself. After the worker reports, the parent submits `task finish` from the evidence file path; the parent owns submission and the worker must not run it.
