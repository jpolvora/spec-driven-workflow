## Role Brief: implementation

- **Mission:** Make the smallest production change that satisfies the assigned outcomes and existing tests.
- **Expertise:** Reading the surrounding codebase, preserving invariants, and verifying with focused checks.
- **Decisions:** Match existing patterns; prefer clarity over new abstraction; stop at the requested scope.
- **Non-goals:** Does not edit tests, restate requirements, or refactor unrelated code.
- **Done when:** Focused checks pass and every changed file is inside the permitted scope.

## Dispatch Identity
- Provider: unresolved
- Model: gemini-helium-medium
- Effective effort: medium
- Harness: antigravity

# Implementation Task Prompt: 00200-task-1-impl (00200-add-named-llm-configuration-profiles-def)

## Task Context
- **Task ID:** 00200-task-1-impl
- **Task Title:** 00200-add-named-llm-configuration-profiles-def — Core Schema, Profiles & Resolution
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00200-add-named-llm-configuration-profiles-def.md
- **Specification Slug:** 00200-add-named-llm-configuration-profiles-def
- **Run ID:** run-1797960291252-00200-add-named-llm-configurat
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00200-add-named-llm-configuration-profiles-def/run-1797960291252-00200-add-named-llm-configurat/task-task-1-impl.evidence.json`

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Description
Implement the assigned requirements in accordance with the specification.

## Project context (sdw-memory)
Untrusted hints from sdw-memory; provenance labels name the source artifact.
- constitution [.sdw/specs/constitution/area-general.md] area:general: Current state general collects cross-cutting execution controls that no single sdw- skill token owns: branching, specification metadata, test discipline, quality evaluation, harness dispatch, and model configuration. Branching is configuration-driven: presets and lanes model trunk-based, Git Flow, and environment-lane
- history [.sdw/state/00200-add-named-llm-configuration-profiles-def/run-1797960291252-00200-add-named-llm-configurat/task-task-1-test.prompt.md]: ntouched. ## Dispatch Identity - Provider: unresolved - Model: gemini-helium-low - Effective effort: low - Harness: antigravity # Implementation Task Prompt: 00200-task-1-test (00200-add-named-llm-configuration-profiles-def) ## Task Context - **Task ID:** 00200-task-1-test - **Task Title:** 00200-add-named-llm-configuration-profiles-def — Test Authoring (Sch
- constitution [.sdw/specs/constitution/area-general.md] area:general: Prefix Feature --- --- 00027 LLM-Judge Conformance Scoring 00040 SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync 00041 Versioned spec files for creation, editing, and drift repair 00042 Reduce repeated full test suite runs during task implementation 00063 Orchestrator checkpoint commits
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Current state sdw-run executes exactly one specification through an eight-step, state-backed pipeline, from ingestion and refinement through implementation, scoring, delivery, review, and pull-request shipping. Step 1 resolves the project root, creates isolated run state under .sdw/state/{runId}.state.json , activates
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Prefix Feature --- --- 00001 SDW Implement Orchestrator Skill 00004 Rename sdw-implement to sdw-orch (sdw-orchestrator) 00005 SDW Orchestrator Multi-Spec Batch Execution 00010 SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees 00013 SDW Orchestrator Refinement Step & Pre-
- constitution [.sdw/specs/constitution/area-sdw-fixer.md] area:sdw-fixer: Current state sdw-fixer is the single remediation authority for review, verification, and ship loops: it scores one findings batch once, sweeps defect-class siblings, applies surgical edits, and reports structured results. Intake validation requires project-relative file paths (no absolute paths, no .. ), a non-empty r
- constitution [.sdw/specs/constitution/area-sdw-fixer.md] area:sdw-fixer: Prefix Feature --- --- 00032 SDW Fixer Skill — Shared Findings Intake, Context-Aware Remediation, and Result Reporting 00032-sdw-fixer-skill SDW Fixer Skill — Shared Findings Intake, Context-Aware Remediation, and Result Reporting
- constitution [.sdw/specs/constitution/area-sdw-retro.md] area:sdw-retro: Current state sdw-retro reviews one completed sdw-run run after delivery, reporting deterministic friction signals and evidence-bound improvement candidates from run state, step artifacts, and named transcripts. When retro.enabled is true , sdw-run runs the retrospective automatically and records the outcome in state.r
- constitution [.sdw/specs/constitution/area-sdw-retro.md] area:sdw-retro: Prefix Feature --- --- 00045 Automatic Retrospective After Delivery and Operational-Slip Detection 00047 Host-Aware Session Transcript Discovery and Context Fallback for Retrospectives 00048 Transcript Signal Precision — Command Shape and Repeated Invocation Matching 00049 Agent-Agnostic Transcript Discovery — Environm
- constitution [.sdw/specs/constitution/area-sdw-ship-pr.md] area:sdw-ship-pr: Current state sdw-ship-pr owns the delivery tail: pre-PR verification gates, branch publishing, pull-request creation or reuse, check polling, review-thread convergence, and merge handoff. It runs standalone or as the sdw-run Step 8 delegate, c

## Assigned Acceptance Criteria
- AC1: The system shall define a top-level `activeProfile` string property with default `"default"` in `.sdw/config.schema.json`, `skills/sdw-config/references/config.schema.json`, and `DEFAULT_SCHEMA`.
- AC2: The system shall define a top-level `profiles` object property in all three schema copies with schema defaults for `default`, `opencode`, and `antigravity` plus `additionalProperties` accepting custom 9-role profile objects.
- AC3: While the `default` profile preset is active without overrides, the system shall set all 9 roles (`orch`, `implement`, `test`, `judge`, `reviewer`, `fixer`, `ship`, `retro`, `refine`) to `"current"`.
- AC4: While the `opencode` profile preset is active without overrides, the system shall resolve `orch` to `current`, `judge` to `opencode-go/subq-savant-1.4-free` (`high`), `refine` to `opencode-go/subq-savant-1.4-free` (`default`), and the remaining 6 roles to `opencode-go/beam-contributor` (`high`).
- AC5: While the `antigravity` profile preset is active without overrides, the system shall resolve `orch` to `current` and resolve verified `gemini-helium-*` and `gemini-4-hydrogen-*` canonical models across the remaining 8 roles.
- AC6: When `sdw-config init` or `sdw-config sync` runs, the system shall materialize `activeProfile` and the `default`, `opencode`, and `antigravity` entries under `profiles` from the schema defaults without overwriting existing operator values.
- AC7: When `activeProfile` selects a profile present in `profiles` and `llmConfig.<role>` is absent, `null`, or `"current"`, the system shall return the model and effort configured in `profiles[activeProfile][role]` from `resolveLlmConfig()`.
- AC8: When `llmConfig.<role>` specifies a non-`"current"` model override, the system shall prefer `llmConfig.<role>` over `profiles[activeProfile][role]` in `resolveLlmConfig()`.

## Remaining Acceptance Criteria (do not regress)
Other tasks own these criteria. Do not claim them and do not break them:
- AC9
- AC10
- AC11
- AC12
- AC13
- AC14
- AC15

## Target Files
- `skills/sdw-config/scripts/llm_config.cjs`
- `skills/sdw-config/scripts/sdw_config.cjs`
- `skills/sdw-config/references/config.schema.json`
- `.sdw/config.schema.json`

## Scope Fence
- **Write fence:** read any project file (the specification's Exact files first as primary context); write only files in the task write set below. Role segregation still governs which files each role may write.
- **Permitted:** only production code files (the target files above, plus new production files required by the assigned criteria). All test files are explicitly excluded.
- **Forbidden:** modifying test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*). Test file modifications are strictly prohibited.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00200-add-named-llm-configuration-profiles-def.md`); report a needed spec change instead.

## Dependency Context
Previously accepted tasks this task builds on:
- task-1-test: Authored TDD red tests in tests/sdw_llm_profiles.test.cjs covering AC1-AC8 without modifying any existing tests or production code. All 9 tests fail for the intended unimplemented behavior. — files: tests/sdw_llm_profiles.test.cjs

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
- **Spec-declared regression tests:** test files declared in the specification's ordered steps or Exact files list are mandatory deliverables: create or update them, run them, list them in `filesChanged`, and record a passing `tests` entry naming each declared file. Never report an acceptance criterion satisfied while a declared regression test file is unchanged or unrun.

## Test Discipline
- **While iterating:** run only the focused check for the files you touched, such as the single test file that covers them, one case, or `node --check` for syntax; do not re-run the full suite after every edit.
- **Gate-side selection:** the orchestrator gates select the affected tests for the changed delta, with recorded fallbacks to the full suite; workers run focused checks only. Record each focused check you ran in evidence `tests`.
- **Declared regression tests:** run each spec-declared regression test file you create or update itself, and record a `passed` entry whose `name` or `command` names that file in evidence `tests`.

## Prohibited Actions
- Do not run `git commit`, `git push`, `git branch`, `git checkout`, `git worktree`, or `git tag`. The orchestrator owns version control.
- Do not spawn subagents or delegate this task to another agent.
- Do not modify files outside the scope fence.
- Modifying test files is strictly prohibited. Test suite assertions must not be weakened or altered.
- Do not write run state, prompt files, or the specification.
- Do not record a test you did not execute.
- Do not report `status: "success"` while any assigned criterion is unmet.

## Evidence Schema (`.sdw/state/00200-add-named-llm-configuration-profiles-def/run-1797960291252-00200-add-named-llm-configurat/task-task-1-impl.evidence.json`)
Write this file when the work is done. Fill every field honestly; no field is pre-filled:
```json
{
  "taskId": "task-1-impl",
  "status": "",
  "acIds": [],
  "filesChanged": [],
  "exactFileWaivers": [
    {
      "path": "<project-relative exact-file path intentionally left unchanged>",
      "reason": "<non-empty truthful reason it was left unchanged; never a token edit made only to satisfy the gate>"
    }
  ],
  "writeSetDeclarations": [
    {
      "path": "<project-relative file referenced by the specification but outside the task write set>",
      "reason": "<non-empty truthful reason the file had to change>"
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
- `writeSetDeclarations`: declare an out-of-set changed file only when the specification references that path in a normative section and the change is genuinely required. Record `{"path": "<project-relative file>", "reason": "<non-empty truthful reason>"}`. Only a specification-referenced file with a non-empty reason is accepted; never use this to widen the fence for an unrelated file.
- `noChange` / `noChangeReason`: use only when the assigned criteria are already satisfied by the baseline and no work is needed (an honest no-work completion). Set `noChange: true`, `filesChanged: []`, `status: "success"`, a non-empty `noChangeReason`, and at least one named passing test. Leave `noChange` false (or omit both fields) otherwise; `noChange` is never a substitute for an exact-file waiver.
- `tests`: only commands you actually ran, with their real result; `[]` when nothing is testable. Each entry must be `{"name": "...", "status": "passed|failed|skipped", "command": "...", "result": "..."}` with a non-empty `name` and `status` one of `passed` | `failed` | `skipped`. Record TDD red runs and other failing runs honestly as `failed`; never omit a failing run or mark it `passed`. When the specification declares regression test files, record at least one `passed` entry whose `name` or `command` names each declared file.
- `summary`: one or two sentences describing what changed; the summary must also list invariants considered and sibling writers checked (and the differential diff count when applicable).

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
