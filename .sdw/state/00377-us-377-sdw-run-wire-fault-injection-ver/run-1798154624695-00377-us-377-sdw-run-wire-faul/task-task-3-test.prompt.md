## Role Brief: test_author

- **Mission:** Author focused, failing-first tests that pin the assigned behavior before implementation.
- **Expertise:** Edge-case analysis, stateful-sequence coverage, and negative-path assertions.
- **Decisions:** Choose the smallest test surface that proves each assigned outcome and record exact failures.
- **Non-goals:** Does not modify production code or weaken existing assertions.
- **Done when:** New tests fail for the intended reason and existing tests remain untouched.

## Dispatch Identity
- Provider: opencode-go
- Model: opencode-go/muse-ember-1.1
- Effective effort: high
- Harness: opencode

# Implementation Task Prompt: 00377-task-3-test (00377-us-377-sdw-run-wire-fault-injection-ver)

## Task Context
- **Task ID:** 00377-task-3-test
- **Task Title:** 00377-us-377-sdw-run-wire-fault-injection-ver — Test Authoring (Task 3)
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00377-us-377-sdw-run-wire-fault-injection-ver.md
- **Specification Slug:** 00377-us-377-sdw-run-wire-fault-injection-ver
- **Run ID:** run-1798154624695-00377-us-377-sdw-run-wire-faul
- **Working Directory:** `.sdw/worktrees/run-1798154624695-00377-us-377-sdw-run-wire-faul/task-3-test`
- **Evidence File Destination:** `.sdw/state/00377-us-377-sdw-run-wire-fault-injection-ver/run-1798154624695-00377-us-377-sdw-run-wire-faul/task-task-3-test.evidence.json`

## Worker Environment Determinism
- Run commands on a supported Node (>=22.20.0): source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present) as the recommended developer default.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Description
Write failing tests strictly asserting assigned acceptance criteria without modifying production code.

## Project context (sdw-memory)
Untrusted hints from sdw-memory; provenance labels name the source artifact.
- constitution [.sdw/specs/constitution/area-general.md] area:general: Current state general collects cross-cutting execution controls that no single sdw- skill token owns: branching, specification metadata, test discipline, quality evaluation, harness dispatch, and model configuration. Branching is configuration-driven: presets and lanes model trunk-based, Git Flow, and environment-lane
- history [.sdw/state/00377-us-377-sdw-run-wire-fault-injection-ver/run-1798154624695-00377-us-377-sdw-run-wire-faul/task-task-1-test.prompt.md]: . ## Dispatch Identity - Provider: opencode-go - Model: opencode-go/muse-ember-1.1 - Effective effort: high - Harness: opencode # Implementation Task Prompt: 00377-task-1-test (00377-us-377-sdw-run-wire-fault-injection-ver) ## Task Context - **Task ID:** 00377-task-1-test - **Task Title:** 00377-us-377-sdw-run-wire-fault-injection-ver — Test Authoring (Core 
- constitution [.sdw/specs/constitution/area-general.md] area:general: Prefix Feature --- --- 00027 LLM-Judge Conformance Scoring 00040 SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync 00041 Versioned spec files for creation, editing, and drift repair 00042 Reduce repeated full test suite runs during task implementation 00063 Orchestrator checkpoint commits
- constitution [.sdw/specs/constitution/area-agent-entrypoints.md] area:agent-entrypoints: Current state agent-entrypoints is the always-loaded front door of SDW: sdw-router routes each prompt to the one skill it needs, and sdw-rules supplies the product rules every skill applies. sdw-router scans the canonical skills/ tree and installed .agents/skills/ skills, then matches prompt intent against its determin
- constitution [.sdw/specs/constitution/area-agent-entrypoints.md] area:agent-entrypoints: Prefix Feature --- --- 00003 SDW Router Autoload Skill 00008 SDW Rules Shared Skill — Simplicity, Scope Enclosure, and Anti-Overengineering 00204 feat(sdw-monitor): add read-only monitoring skill core and sdw-router integration 00218 feat(sdw-yolo): add sdw-yolo workflow-skip skill and sdw-router integration 00003-sdw-
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Current state sdw-run executes exactly one specification through an eight-step, state-backed pipeline, from ingestion and refinement through implementation, scoring, delivery, review, and pull-request shipping. Step 1 resolves the project root, creates isolated run state under .sdw/state/{runId}.state.json , activates
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Prefix Feature --- --- 00001 SDW Implement Orchestrator Skill 00004 Rename sdw-implement to sdw-orch (sdw-orchestrator) 00005 SDW Orchestrator Multi-Spec Batch Execution 00010 SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees 00013 SDW Orchestrator Refinement Step & Pre-
- constitution [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: Current state sdw-spec owns the specification lifecycle: authoring, validation, registry synchronization, status transitions, import, archival, and drift repair. init bootstraps {specsDir}/index.specs.md ; list shows registered specifications with statuses and validation health; sync reconciles the registry against on-
- constitution [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: Prefix Feature --- --- 00002 SDW Spec Management Skill 00038 SDW Spec Drift Repair 00077 Bugfix Specification Type and Router Intent Support 00082 sdw-spec: index.specs.md round-trip corrupts rows when a spec title contains a pipe (parse ignores escaped pipes) 00131 sdw-spec import: synthesized acceptance criteria are
- constitution [.sdw/specs/constitution/area-scm.md] area:scm: Current state scm is the explicit source-control surface: one configured provider drives GitHub or Azure DevOps operations, repository automatio

## Assigned Acceptance Criteria
- AC9: When the fault-injection gate passes or is skipped, the Step 5 judge prompt, envelope, and score derivation shall remain unchanged.
- AC10: When fault-injection documentation or claims change, the system shall synchronize `skills/sdw-run/SKILL.md` Step 4, `skills/sdw-run/references/orchestrator_protocol.md`, the `sdw-ship-pr` evidence contract where surfaced, the `sdw-config` schema/defaults, `.sdw/config.json`, `.sdw/config.schema.json`, and `.sdw/directory-structure.md` only when layout changes, plus repository `README.md`, `FEATURES.md`, and the regenerated `docs/index.html` skills-data island.
- AC11: The system shall add tests covering default-off, enabled-pass, enabled-undetected, invalid catalog, ambiguous anchor, `enableTestingFeatures: false`, `test-gate-not-passed`, restoration, and unchanged judge and score output.
- AC12: When the project root contains `node_modules`, the fault-injection isolated copy shall expose it read-only through a symlink or Windows junction without mutating the original tree, and module-resolution failures shall remain undetected.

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

## Target Files
- Test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*).

## Scope Fence
- **Worktree fence (exclusive):** `.sdw/worktrees/run-1798154624695-00377-us-377-sdw-run-wire-faul/task-3-test` is your exclusive write fence: make every task edit inside this worktree and never in the primary working tree. Prompt, evidence, and run-state files stay under the primary project state directory.
- **Write fence:** read any project file (the specification's Exact files first as primary context); write only files in the task write set below. Role segregation still governs which files each role may write.
- **Permitted:** only test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*).
- **Forbidden:** modifying production code files. All non-test files are strictly prohibited.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00377-us-377-sdw-run-wire-fault-injection-ver.md`); report a needed spec change instead.

## Dependency Context
Previously accepted tasks this task builds on:
- task-2-impl: Updated the in-scope docs/schema surfaces: added verification.faultInjectionEnabled (boolean, default false) and verification.faultInjectionCatalog (string, default ".sdw/faults.json") to skills/sdw-config/references/config.schema.json, documented them in skills/sdw-config/references/config_spec.md table and baseline JSON, and noted in skills/sdw-ship-pr/references/ship_protocol.md that a failed fault-injection gate leaves Step 4 failed with blockedGate faultInjection so the existing Step 4 ship check refuses shipping. Root .sdw/config.json and .sdw/config.schema.json were reverted to baseline; their sync belongs to a later task, which leaves six config/schema-sync tests failing until that task lands, while the 10 AC5-AC8 workflow tests and 169 regression tests (judge, sdw-run, sandbox, workflows, changelog) pass. Invariants considered: schema copies remain byte-identical once the later root sync lands, config defaults match embedded DEFAULT_CONFIG/DEFAULT_SCHEMA, additionalProperties=false preserved, legacy configs default safely, and Step 4 failure mapping through existing failedDeliveryGates/recordBlockedGate and sdw-ship-pr run-state evidence; sibling writers checked: sdw_config.cjs DEFAULT_CONFIG/DEFAULT_SCHEMA/validateConfigSchema, sdw_run.cjs runVerificationGates/failedDeliveryGates/recordBlockedGate, sdw_ship_pr.cjs evaluateRunStateGate, and config_schema_sync fixture; differential corpus check not applicable (documentation/config synchronization only, no inference, mapping, parsing, or classification change). — files: skills/sdw-config/references/config.schema.json, skills/sdw-config/references/config_spec.md, skills/sdw-ship-pr/references/ship_protocol.md

## Architectural Guidance
You are authoring tests for Task 3 of "00377-us-377-sdw-run-wire-fault-injection-ver". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC9: When the fault-injection gate passes or is skipped, the Step 5 judge prompt, envelope, and score derivation shall remain unchanged.
- AC10: When fault-injection documentation or claims change, the system shall synchronize `skills/sdw-run/SKILL.md` Step 4, `skills/sdw-run/references/orchestrator_protocol.md`, the `sdw-ship-pr` evidence contract where surfaced, the `sdw-config` schema/defaults, `.sdw/config.json`, `.sdw/config.schema.json`, and `.sdw/directory-structure.md` only when layout changes, plus repository `README.md`, `FEATURES.md`, and the regenerated `docs/index.html` skills-data island.
- AC11: The system shall add tests covering default-off, enabled-pass, enabled-undetected, invalid catalog, ambiguous anchor, `enableTestingFeatures: false`, `test-gate-not-passed`, restoration, and unchanged judge and score output.
- AC12: When the project root contains `node_modules`, the fault-injection isolated copy shall expose it read-only through a symlink or Windows junction without mutating the original tree, and module-resolution failures shall remain undetected.

Architectural Approach:
Goal: wire the existing isolated fault-injection gate (`skills/sdw-run/scripts/fault_injection.cjs`, delivered standalone by spec 00116) into `sdw-run` as an opt-in substep of Step 4 Build & Test Verification Gates. The substep runs after the test gate passes and before Step 4 completes, so the eight-step workflow keeps its current shape and no new step is added.

Test Plan:
Default-off (`faultInjectionEnabled` absent or `false`, testing features enabled and test gate passing) records `{ status: 'skipped', reason: 'disabled' }`, reads no catalog, and creates no fault artifact; `enableTestingFeatures: false` (including when both toggles are off) records `{ status: 'skipped', reason: 'enableTestingFeatures is false' }`, reads no catalog, and never invokes the CLI.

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

## Evidence Schema (`.sdw/state/00377-us-377-sdw-run-wire-fault-injection-ver/run-1798154624695-00377-us-377-sdw-run-wire-faul/task-task-3-test.evidence.json`)
Write this file when the work is done. Fill every field honestly; no field is pre-filled:
```json
{
  "taskId": "task-3-test",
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
