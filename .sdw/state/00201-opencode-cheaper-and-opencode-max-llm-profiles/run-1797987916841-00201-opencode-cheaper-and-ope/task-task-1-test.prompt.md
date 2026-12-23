## Role Brief: test_author

- **Mission:** Author focused, failing-first tests that pin the assigned behavior before implementation.
- **Expertise:** Edge-case analysis, stateful-sequence coverage, and negative-path assertions.
- **Decisions:** Choose the smallest test surface that proves each assigned outcome and record exact failures.
- **Non-goals:** Does not modify production code or weaken existing assertions.
- **Done when:** New tests fail for the intended reason and existing tests remain untouched.

## Dispatch Identity
- Provider: opencode-go
- Model: opencode-go/deepseek-v4.1-flash
- Effective effort: high
- Harness: opencode

# Implementation Task Prompt: 00201-task-1-test (00201-opencode-cheaper-and-opencode-max-llm-profiles)

## Task Context
- **Task ID:** 00201-task-1-test
- **Task Title:** 00201-opencode-cheaper-and-opencode-max-llm-profiles — Test Authoring (Core Logic & Foundation)
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00201-opencode-cheaper-and-opencode-max-llm-profiles.md
- **Specification Slug:** 00201-opencode-cheaper-and-opencode-max-llm-profiles
- **Run ID:** run-1797987916841-00201-opencode-cheaper-and-ope
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00201-opencode-cheaper-and-opencode-max-llm-profiles/run-1797987916841-00201-opencode-cheaper-and-ope/task-task-1-test.evidence.json`

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Description
Write failing tests strictly asserting assigned acceptance criteria without modifying production code.

## Project context (sdw-memory)
Untrusted hints from sdw-memory; provenance labels name the source artifact.
- constitution [.sdw/specs/constitution/area-general.md] area:general: Current state general collects cross-cutting execution controls that no single sdw- skill token owns: branching, specification metadata, test discipline, quality evaluation, harness dispatch, and model configuration. Branching is configuration-driven: presets and lanes model trunk-based, Git Flow, and environment-lane
- history [.sdw/state/00199-evaluate-gemini-helium-and-hydrogen-mode/run-1797958293345-00199-evaluate-gemini-helium-a/task-task-1-test.prompt.md]: ITY_AGENT`, the system shall classify the `antigravity` match as session evidence in `isSessionEvidence()`. - AC2: When both `ANTIGRAVITY_CONVERSATION_ID` and `OPENCODE_SESSION_ID` are present in the environment, the system shall detect `antigravity` ahead of `opencode` in `detectHarness()`. - AC3: When only the `~/.gemini/antigravity` filesystem marker is p
- constitution [.sdw/specs/constitution/area-general.md] area:general: Prefix Feature --- --- 00027 LLM-Judge Conformance Scoring 00040 SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync 00041 Versioned spec files for creation, editing, and drift repair 00042 Reduce repeated full test suite runs during task implementation 00063 Orchestrator checkpoint commits
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Current state sdw-run executes exactly one specification through an eight-step, state-backed pipeline, from ingestion and refinement through implementation, scoring, delivery, review, and pull-request shipping. Step 1 resolves the project root, creates isolated run state under .sdw/state/{runId}.state.json , activates
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Prefix Feature --- --- 00001 SDW Implement Orchestrator Skill 00004 Rename sdw-implement to sdw-orch (sdw-orchestrator) 00005 SDW Orchestrator Multi-Spec Batch Execution 00010 SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees 00013 SDW Orchestrator Refinement Step & Pre-
- constitution [.sdw/specs/constitution/area-sdw-retro.md] area:sdw-retro: Current state sdw-retro reviews one completed sdw-run run after delivery, reporting deterministic friction signals and evidence-bound improvement candidates from run state, step artifacts, and named transcripts. When retro.enabled is true , sdw-run runs the retrospective automatically and records the outcome in state.r
- constitution [.sdw/specs/constitution/area-sdw-retro.md] area:sdw-retro: Prefix Feature --- --- 00045 Automatic Retrospective After Delivery and Operational-Slip Detection 00047 Host-Aware Session Transcript Discovery and Context Fallback for Retrospectives 00048 Transcript Signal Precision — Command Shape and Repeated Invocation Matching 00049 Agent-Agnostic Transcript Discovery — Environm
- constitution [.sdw/specs/constitution/area-sdw-ship-pr.md] area:sdw-ship-pr: Current state sdw-ship-pr owns the delivery tail: pre-PR verification gates, branch publishing, pull-request creation or reuse, check polling, review-thread convergence, and merge handoff. It runs standalone or as the sdw-run Step 8 delegate, carrying the active run id and specification slug into its gates and evidence
- constitution [.sdw/specs/constitution/area-sdw-ship-pr.md] area:sdw-ship-pr: Prefix Feature --- --- 00024 SDW Ship PR Skill — Standalone Delivery, SCM Submission, and Review Convergence 00050 sdw-ship-pr native pre-PR enforcement: gate shipping on run-state evidence and discovered consumer prepare obligations 00059 SDW Review Thread Fidelity — Full Thread Content in list-threads and the Fixer I
- constitution [.sdw/specs/constitution/area-sdw-batch.md] area:sdw-batch: Current state sdw-batch coordinates a queue of specifications by delegating each item to sdw-run as an independent single-specification run; the batch

## Assigned Acceptance Criteria
- AC1: The system shall resolve any user-defined `profiles.<name>` object (9 valid roles), including a novel key such as `opencode-power`, through `activeProfile` selection with no code change, falling back to `current` for roles the custom profile omits.
- AC2: The system shall expose a builtin `opencode-cheaper` profile whose nine roles are cell-for-cell the former `opencode` builtin: `orch` `current`; `implement`, `test`, `reviewer`, `fixer`, `ship`, `retro` → `opencode-go/beam-contributor`/`high`; `judge` → `opencode-go/subq-savant-1.4-free`/`high`; `refine` → `opencode-go/subq-savant-1.4-free`/`default`.
- AC3: The system shall expose a builtin `opencode-max` profile cell-for-cell as: `orch` `current`; `implement` → `opencode-go/muse-ember-1.1`/`max`; `test` → `opencode-go/deepseek-v4.1-flash`/`max`; `judge` → `opencode-go/kimi-k3.1-pro-fast`/`high`; `reviewer` → `opencode-go/muse-ember-1.1`/`high`; `fixer` → `opencode-go/kimi-k3.1-pro-fast`/`high`; `ship` → `opencode-go/hy4-flash`/`high`; `retro` → `opencode-go/beam-contributor`/`high`; `refine` → `opencode-go/muse-ember-1.1`/`high`.
- AC4: When `sdw-config init` scaffolds a workspace, the system shall seed both `opencode-cheaper` and `opencode-max` under `profiles`; when `sync` runs on a config lacking a builtin, the system shall add it from the schema default without overwriting a present, customized value.

## Remaining Acceptance Criteria (do not regress)
Other tasks own these criteria. Do not claim them and do not break them:
- AC5
- AC6
- AC7
- AC8
- AC9
- AC10

## Target Files
- `tests/sdw_llm_profiles.test.cjs`

## Scope Fence
- **Write fence:** read any project file (the specification's Exact files first as primary context); write only files in the task write set below. Role segregation still governs which files each role may write.
- **Permitted:** only test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*).
- **Forbidden:** modifying production code files. All non-test files are strictly prohibited.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00201-opencode-cheaper-and-opencode-max-llm-profiles.md`); report a needed spec change instead.

## Architectural Guidance
You are authoring tests for Task 1 of "00201-opencode-cheaper-and-opencode-max-llm-profiles". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: The system shall resolve any user-defined `profiles.<name>` object (9 valid roles), including a novel key such as `opencode-power`, through `activeProfile` selection with no code change, falling back to `current` for roles the custom profile omits.
- AC2: The system shall expose a builtin `opencode-cheaper` profile whose nine roles are cell-for-cell the former `opencode` builtin: `orch` `current`; `implement`, `test`, `reviewer`, `fixer`, `ship`, `retro` → `opencode-go/beam-contributor`/`high`; `judge` → `opencode-go/subq-savant-1.4-free`/`high`; `refine` → `opencode-go/subq-savant-1.4-free`/`default`.
- AC3: The system shall expose a builtin `opencode-max` profile cell-for-cell as: `orch` `current`; `implement` → `opencode-go/muse-ember-1.1`/`max`; `test` → `opencode-go/deepseek-v4.1-flash`/`max`; `judge` → `opencode-go/kimi-k3.1-pro-fast`/`high`; `reviewer` → `opencode-go/muse-ember-1.1`/`high`; `fixer` → `opencode-go/kimi-k3.1-pro-fast`/`high`; `ship` → `opencode-go/hy4-flash`/`high`; `retro` → `opencode-go/beam-contributor`/`high`; `refine` → `opencode-go/muse-ember-1.1`/`high`.
- AC4: When `sdw-config init` scaffolds a workspace, the system shall seed both `opencode-cheaper` and `opencode-max` under `profiles`; when `sync` runs on a config lacking a builtin, the system shall add it from the schema default without overwriting a present, customized value.

Architectural Approach:
Seed two OpenCode Go builtin LLM profiles, `opencode-cheaper` and `opencode-max`, alongside the existing `default` and `antigravity` builtins, so a user switches the whole 9-role `llmConfig` surface between a proven cheap recipe and a maximum-intelligence recipe with one `activeProfile` edit, and can keep defining their own profiles (for example `opencode-power`) in `.sdw/config.json` with no code change.

Test Plan:
`activeProfile: "opencode"` with no custom key → `check` fails naming the unknown profile (AC5).

## Test Authoring Instructions
Read any project file for context; write only test files in the task write set. Write failing tests strictly asserting assigned acceptance criteria without modifying production code.
- For stateful specs (persisted state or multi-step lifecycles), write adversarial sequence tests covering multi-attempt/repeated attempts with distinct errors, failure recorded after completion (failure-after-completion/failure-after-success), read-only inputs, and legacy records predating any new marker/tag.
- Derive at least one test from a named consumer/producer outside the spec's own files when the spec or the invariant sweep names one.
- Negative tests must pin the exact expected fallback value: assert the exact fallback, not only a notEqual inequality check against the wrong outcome.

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
- Modifying production code files is strictly prohibited. You may only create or modify test files.
- Do not write run state, prompt files, or the specification.
- Do not record a test you did not execute.
- Do not report `status: "success"` while any assigned criterion is unmet.

## Evidence Schema (`.sdw/state/00201-opencode-cheaper-and-opencode-max-llm-profiles/run-1797987916841-00201-opencode-cheaper-and-ope/task-task-1-test.evidence.json`)
Write this file when the work is done. Fill every field honestly; no field is pre-filled:
```json
{
  "taskId": "task-1-test",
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
- `summary`: one or two sentences describing what changed.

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
