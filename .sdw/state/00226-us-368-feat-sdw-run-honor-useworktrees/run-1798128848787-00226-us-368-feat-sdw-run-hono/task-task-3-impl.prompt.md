## Role Brief: implementation

- **Mission:** Make the smallest production change that satisfies the assigned outcomes and existing tests.
- **Expertise:** Reading the surrounding codebase, preserving invariants, and verifying with focused checks.
- **Decisions:** Match existing patterns; prefer clarity over new abstraction; stop at the requested scope.
- **Non-goals:** Does not edit tests, restate requirements, or refactor unrelated code.
- **Done when:** Focused checks pass and every changed file is inside the permitted scope.

## Dispatch Identity
- Provider: opencode-go
- Model: opencode-go/muse-ember-1.1
- Effective effort: high
- Harness: opencode

# Implementation Task Prompt: 00226-task-3-impl (00226-us-368-feat-sdw-run-honor-useworktrees)

## Task Context
- **Task ID:** 00226-task-3-impl
- **Task Title:** 00226-us-368-feat-sdw-run-honor-useworktrees — Task 3
- **Specification:** /root/source/spec-driven-workflow/.sdw/specs/00226-us-368-feat-sdw-run-honor-useworktrees.md
- **Specification Slug:** 00226-us-368-feat-sdw-run-honor-useworktrees
- **Run ID:** run-1798128848787-00226-us-368-feat-sdw-run-hono
- **Working Directory:** `.sdw/worktrees/run-1798128848787-00226-us-368-feat-sdw-run-hono/task-3-impl`
- **Evidence File Destination:** `.sdw/state/00226-us-368-feat-sdw-run-honor-useworktrees/run-1798128848787-00226-us-368-feat-sdw-run-hono/task-task-3-impl.evidence.json`

## Worker Environment Determinism
- Run commands on a supported Node (>=22.20.0): source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present) as the recommended developer default.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Description
Execute implementation to satisfy the test suite for assigned acceptance criteria without modifying test files.

## Project context (sdw-memory)
Untrusted hints from sdw-memory; provenance labels name the source artifact.
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Current state sdw-run executes exactly one specification through an eight-step, state-backed pipeline, from ingestion and refinement through implementation, scoring, delivery, review, and pull-request shipping. Step 1 resolves the project root, creates isolated run state under .sdw/state/{runId}.state.json , activates
- history [.sdw/state/00226-us-368-feat-sdw-run-honor-useworktrees/run-1798128848787-00226-us-368-feat-sdw-run-hono/task-task-3-test.prompt.md]: . ## Dispatch Identity - Provider: opencode-go - Model: opencode-go/muse-ember-1.1 - Effective effort: high - Harness: opencode # Implementation Task Prompt: 00226-task-3-test (00226-us-368-feat-sdw-run-honor-useworktrees) ## Task Context - **Task ID:** 00226-task-3-test - **Task Title:** 00226-us-368-feat-sdw-run-honor-useworktrees — Test Authoring (Task 3)
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Prefix Feature --- --- 00001 SDW Implement Orchestrator Skill 00004 Rename sdw-implement to sdw-orch (sdw-orchestrator) 00005 SDW Orchestrator Multi-Spec Batch Execution 00010 SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees 00013 SDW Orchestrator Refinement Step & Pre-
- constitution [.sdw/specs/constitution/area-general.md] area:general: Current state general collects cross-cutting execution controls that no single sdw- skill token owns: branching, specification metadata, test discipline, quality evaluation, harness dispatch, and model configuration. Branching is configuration-driven: presets and lanes model trunk-based, Git Flow, and environment-lane
- constitution [.sdw/specs/constitution/area-general.md] area:general: Prefix Feature --- --- 00027 LLM-Judge Conformance Scoring 00040 SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync 00041 Versioned spec files for creation, editing, and drift repair 00042 Reduce repeated full test suite runs during task implementation 00063 Orchestrator checkpoint commits
- constitution [.sdw/specs/constitution/area-agent-entrypoints.md] area:agent-entrypoints: Current state agent-entrypoints is the always-loaded front door of SDW: sdw-router routes each prompt to the one skill it needs, and sdw-rules supplies the product rules every skill applies. sdw-router scans the canonical skills/ tree and installed .agents/skills/ skills, then matches prompt intent against its determin
- constitution [.sdw/specs/constitution/area-agent-entrypoints.md] area:agent-entrypoints: Prefix Feature --- --- 00003 SDW Router Autoload Skill 00008 SDW Rules Shared Skill — Simplicity, Scope Enclosure, and Anti-Overengineering 00204 feat(sdw-monitor): add read-only monitoring skill core and sdw-router integration 00218 feat(sdw-yolo): add sdw-yolo workflow-skip skill and sdw-router integration 00003-sdw-
- constitution [.sdw/specs/constitution/area-sdw-security-checks.md] area:sdw-security-checks: Current state sdw-security-checks is a deterministic, standard-library-only pre-commit scanner for secrets, credentials, and PII, run before delivery and review-fix commits when enabled. Configuration reads securityChecksEnabled from .sdw/config.json (default false ); while disabled, automated gates bypass the scan, an
- constitution [.sdw/specs/constitution/area-sdw-security-checks.md] area:sdw-security-checks: Prefix Feature --- --- 00009 SDW Security Checks Skill — Configurable Pre-Commit Secrets & Leak Gate 00009-sdw-security-checks SDW Security Checks Skill — Configurable Pre-Commit Secrets & Leak Gate
- constitution [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: Current state sdw-spec owns the specification lifecycle: authoring, validation, registry synchronization, status transitions, import, archival, and drift repair. init bootstraps {specsDir}/index.specs.md ; list s

## Assigned Acceptance Criteria
- AC11: When changes are clean and successfully integrated, the system shall remove the worktree and delete its branch only after verifying integration and cleanliness, and shall preserve and record any worktree it cannot remove cleanly.
- AC12: When a task produces no change, the system shall remove only a clean worktree still at its base commit and shall never delete a worktree containing changes or commits.
- AC13: When a run resumes with recorded active worktrees, the system shall reuse them; missing, corrupt, or mismatched worktrees shall fail closed with recovery guidance instead of being recreated or deleted.
- AC14: The system shall surface the worktree policy, skip reasons, active worktrees, conflicts, and orphaned worktrees in `status`, `dag preview`, dry-run, Step 3 output, and task envelopes, and shall not report an executing task effective when no worktree exists.
- AC15: The system shall never discard unowned working-tree changes, never force-remove a dirty worktree, never reset or clean the primary checkout, and never delete an unmerged task branch during worktree lifecycle operations.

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
- AC10

## Target Files
- `skills/sdw-run/scripts/state_manager.cjs`

## Scope Fence
- **Worktree fence (exclusive):** `.sdw/worktrees/run-1798128848787-00226-us-368-feat-sdw-run-hono/task-3-impl` is your exclusive write fence: make every task edit inside this worktree and never in the primary working tree. Prompt, evidence, and run-state files stay under the primary project state directory.
- **Write fence:** read any project file (the specification's Exact files first as primary context); write only files in the task write set below. Role segregation still governs which files each role may write.
- **Permitted:** only production code files (the target files above, plus new production files required by the assigned criteria). All test files are explicitly excluded.
- **Forbidden:** modifying test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*). Test file modifications are strictly prohibited.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/root/source/spec-driven-workflow/.sdw/specs/00226-us-368-feat-sdw-run-honor-useworktrees.md`); report a needed spec change instead.

## Dependency Context
Previously accepted tasks this task builds on:
- task-3-test: Appended 19 focused failing-first tests to tests/sdw_worktrees_all_modes.test.cjs covering AC11-AC15: cleanup refusal preserves/records orphaned worktrees and surfaces them in status, no-change cleanup refuses dirty or committed worktrees and never deletes unmerged branches, resume reuses active leases and fails closed for missing/corrupt/mismatched worktrees, status/dag preview/dry-run/Step 3/envelopes surface worktree policy and skip reasons (including legacy/missing-worktree safety), and unowned primary changes/branches survive integration and conflict. Fourteen tests are red for intended baseline gaps and five are passing controls; existing test files were left untouched. — files: tests/sdw_worktrees_all_modes.test.cjs

## Architectural Guidance
You are implementing Task 3 for "00226-us-368-feat-sdw-run-honor-useworktrees". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC11: When changes are clean and successfully integrated, the system shall remove the worktree and delete its branch only after verifying integration and cleanliness, and shall preserve and record any worktree it cannot remove cleanly.
- AC12: When a task produces no change, the system shall remove only a clean worktree still at its base commit and shall never delete a worktree containing changes or commits.
- AC13: When a run resumes with recorded active worktrees, the system shall reuse them; missing, corrupt, or mismatched worktrees shall fail closed with recovery guidance instead of being recreated or deleted.
- AC14: The system shall surface the worktree policy, skip reasons, active worktrees, conflicts, and orphaned worktrees in `status`, `dag preview`, dry-run, Step 3 output, and task envelopes, and shall not report an executing task effective when no worktree exists.
- AC15: The system shall never discard unowned working-tree changes, never force-remove a dirty worktree, never reset or clean the primary checkout, and never delete an unmerged task branch during worktree lifecycle operations.

Architectural Approach:
Goal: Make `useWorktrees: true` (or explicit `--worktrees`) create and execute every dispatched task in its own isolated git worktree across every applicable `sdw-run` execution mode, while the primary checkout remains reserved for orchestration, serialized integration, and state so multiple agents can work in parallel without interfering or losing work.

Test Plan:
If sequential subagent, command, turbo, or second-pass dispatch runs in the primary tree while `useWorktrees` is true, then the mode-matrix worktree requirement fails verification.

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

## Evidence Schema (`.sdw/state/00226-us-368-feat-sdw-run-honor-useworktrees/run-1798128848787-00226-us-368-feat-sdw-run-hono/task-task-3-impl.evidence.json`)
Write this file when the work is done. Fill every field honestly; no field is pre-filled:
```json
{
  "taskId": "task-3-impl",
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
