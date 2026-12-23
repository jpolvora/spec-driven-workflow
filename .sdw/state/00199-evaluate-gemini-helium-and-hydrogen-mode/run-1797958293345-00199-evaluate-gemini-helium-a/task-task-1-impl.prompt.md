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

# Implementation Task Prompt: 00199-task-1-impl (00199-evaluate-gemini-helium-and-hydrogen-mode)

## Task Context
- **Task ID:** 00199-task-1-impl
- **Task Title:** 00199-evaluate-gemini-helium-and-hydrogen-mode — Core Logic & Foundation
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00199-evaluate-gemini-helium-and-hydrogen-mode.md
- **Specification Slug:** 00199-evaluate-gemini-helium-and-hydrogen-mode
- **Run ID:** run-1797958293345-00199-evaluate-gemini-helium-a
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00199-evaluate-gemini-helium-and-hydrogen-mode/run-1797958293345-00199-evaluate-gemini-helium-a/task-task-1-impl.evidence.json`

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Description
Execute implementation to satisfy the test suite for assigned acceptance criteria without modifying test files.

## Project context (sdw-memory)
Untrusted hints from sdw-memory; provenance labels name the source artifact.
- constitution [.sdw/specs/constitution/area-general.md] area:general: Current state general collects cross-cutting execution controls that no single sdw- skill token owns: branching, specification metadata, test discipline, quality evaluation, harness dispatch, and model configuration. Branching is configuration-driven: presets and lanes model trunk-based, Git Flow, and environment-lane
- history [.sdw/state/00199-evaluate-gemini-helium-and-hydrogen-mode/run-1797958293345-00199-evaluate-gemini-helium-a/task-task-1-test.prompt.md]: ntouched. ## Dispatch Identity - Provider: unresolved - Model: gemini-helium-low - Effective effort: low - Harness: antigravity # Implementation Task Prompt: 00199-task-1-test (00199-evaluate-gemini-helium-and-hydrogen-mode) ## Task Context - **Task ID:** 00199-task-1-test - **Task Title:** 00199-evaluate-gemini-helium-and-hydrogen-mode — Test Authoring (Cor
- constitution [.sdw/specs/constitution/area-general.md] area:general: Prefix Feature --- --- 00027 LLM-Judge Conformance Scoring 00040 SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync 00041 Versioned spec files for creation, editing, and drift repair 00042 Reduce repeated full test suite runs during task implementation 00063 Orchestrator checkpoint commits
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Current state sdw-run executes exactly one specification through an eight-step, state-backed pipeline, from ingestion and refinement through implementation, scoring, delivery, review, and pull-request shipping. Step 1 resolves the project root, creates isolated run state under .sdw/state/{runId}.state.json , activates
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Prefix Feature --- --- 00001 SDW Implement Orchestrator Skill 00004 Rename sdw-implement to sdw-orch (sdw-orchestrator) 00005 SDW Orchestrator Multi-Spec Batch Execution 00010 SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees 00013 SDW Orchestrator Refinement Step & Pre-
- constitution [.sdw/specs/constitution/area-sdw-retro.md] area:sdw-retro: Current state sdw-retro reviews one completed sdw-run run after delivery, reporting deterministic friction signals and evidence-bound improvement candidates from run state, step artifacts, and named transcripts. When retro.enabled is true , sdw-run runs the retrospective automatically and records the outcome in state.r
- constitution [.sdw/specs/constitution/area-sdw-retro.md] area:sdw-retro: Prefix Feature --- --- 00045 Automatic Retrospective After Delivery and Operational-Slip Detection 00047 Host-Aware Session Transcript Discovery and Context Fallback for Retrospectives 00048 Transcript Signal Precision — Command Shape and Repeated Invocation Matching 00049 Agent-Agnostic Transcript Discovery — Environm
- constitution [.sdw/specs/constitution/area-sdw-batch.md] area:sdw-batch: Current state sdw-batch coordinates a queue of specifications by delegating each item to sdw-run as an independent single-specification run; the batch only queues, waits, and records outcomes. run <specPath...> validates every specification path before creating anything, then writes the queue manifest at .sdw/state/bat
- constitution [.sdw/specs/constitution/area-sdw-batch.md] area:sdw-batch: Prefix Feature --- --- 00039 SDW Batch Skill — Multi-Spec Queue Delegating to Single sdw-orch Runs 00046 Unattended Batch Retro Follow-Up — Queued Specs From Retrospective Candidates 00095 fix: sdw-batch shall await pull-request convergence and merge before starting the next queued spec 00107 Retro RETRO-001: sdw-batch
- constitution [.sdw/specs/constitution/area-sdw-ship-pr.md] area:sdw-ship-pr: Current state sdw-ship-pr owns the delivery tail: pre-PR verification gates, branch publishing, pull-request creation or reuse, check polling, review-thre

## Assigned Acceptance Criteria
- AC1: When the environment carries `ANTIGRAVITY_CONVERSATION_ID`, `ANTIGRAVITY_ROOT_CONVERSATION_ID`, `ANTIGRAVITY_TRAJECTORY_ID`, or `ANTIGRAVITY_AGENT`, the system shall classify the `antigravity` match as session evidence in `isSessionEvidence()`.
- AC2: When both `ANTIGRAVITY_CONVERSATION_ID` and `OPENCODE_SESSION_ID` are present in the environment, the system shall detect `antigravity` ahead of `opencode` in `detectHarness()`.
- AC3: When only the `~/.gemini/antigravity` filesystem marker is present alongside `OPENCODE_SESSION_ID`, the system shall detect `opencode` ahead of `antigravity`.
- AC4: When `formatDispatch()` targets `antigravity` and the resolved effort is `default` or not in `none|low|medium|high|xhigh|max`, the system shall omit `--effort` from the emitted CLI command.
- AC5: When `formatDispatch()` targets `antigravity` with an unsuffixed or omitted model and an effective effort in `none|low|medium|high|xhigh|max`, the system shall emit `--effort <value>` in the CLI command.

## Remaining Acceptance Criteria (do not regress)
Other tasks own these criteria. Do not claim them and do not break them:
- AC6
- AC7
- AC8
- AC9
- AC10
- AC11
- AC12
- AC13
- AC14
- AC15

## Target Files
- `skills/sdw-run/scripts/harness_adapters.cjs`
- `.sdw/config.json`
- `skills/sdw-config/scripts/sdw_config.cjs`
- `skills/sdw-config/references/llm_config_migration.md`
- `skills/sdw-run/references/orchestrator_protocol.md`

## Scope Fence
- **Write fence:** read any project file (the specification's Exact files first as primary context); write only files in the task write set below. Role segregation still governs which files each role may write.
- **Permitted:** only production code files (the target files above, plus new production files required by the assigned criteria). All test files are explicitly excluded.
- **Forbidden:** modifying test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*). Test file modifications are strictly prohibited.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00199-evaluate-gemini-helium-and-hydrogen-mode.md`); report a needed spec change instead.

## Dependency Context
Previously accepted tasks this task builds on:
- task-1-test: Added failing-first TDD tests for spec 00199 AC1-AC5 in tests/sdw_harness_adapters.test.cjs covering Antigravity session evidence classification, detectHarness precedence, and formatDispatch --effort handling. Waived tests/sdw_config_models.test.cjs because AC1-AC5 belong solely to harness_adapters.cjs. — files: tests/sdw_harness_adapters.test.cjs

## Architectural Guidance
You are implementing Task 1 for "00199-evaluate-gemini-helium-and-hydrogen-mode". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC1: When the environment carries `ANTIGRAVITY_CONVERSATION_ID`, `ANTIGRAVITY_ROOT_CONVERSATION_ID`, `ANTIGRAVITY_TRAJECTORY_ID`, or `ANTIGRAVITY_AGENT`, the system shall classify the `antigravity` match as session evidence in `isSessionEvidence()`.
- AC2: When both `ANTIGRAVITY_CONVERSATION_ID` and `OPENCODE_SESSION_ID` are present in the environment, the system shall detect `antigravity` ahead of `opencode` in `detectHarness()`.
- AC3: When only the `~/.gemini/antigravity` filesystem marker is present alongside `OPENCODE_SESSION_ID`, the system shall detect `opencode` ahead of `antigravity`.
- AC4: When `formatDispatch()` targets `antigravity` and the resolved effort is `default` or not in `none|low|medium|high|xhigh|max`, the system shall omit `--effort` from the emitted CLI command.
- AC5: When `formatDispatch()` targets `antigravity` with an unsuffixed or omitted model and an effective effort in `none|low|medium|high|xhigh|max`, the system shall emit `--effort <value>` in the CLI command.

Architectural Approach:
Evaluate Google Gemini Helium and Gemini Hydrogen models for Spec-Driven Workflow (SDW) compatibility on the Google Antigravity (`agy`) harness, fix concrete `agy` CLI dispatch and session auto-detection defects verified against `agy` v1.5.27, support `agy models` as a model-catalog fallback in `sdw-config check`, and document low-cost, high-benefit `llmConfig` and `harness.effortVariants` profiles for Gemini models under `agy`.

Test Plan:
`ANTIGRAVITY_CONVERSATION_ID` unset and only `~/.gemini/antigravity` present alongside `OPENCODE_SESSION_ID`: expect `opencode` to win (install marker never beats foreign session evidence).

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

## Evidence Schema (`.sdw/state/00199-evaluate-gemini-helium-and-hydrogen-mode/run-1797958293345-00199-evaluate-gemini-helium-a/task-task-1-impl.evidence.json`)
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
