# Implementation Task Prompt: 00170-task-1-impl (00170-turbo-guardrail-resolution-split-00159-a)

## Task Context
- **Task ID:** 00170-task-1-impl
- **Task Title:** Implement 00170-turbo-guardrail-resolution-split-00159-a
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00170-turbo-guardrail-resolution-split-00159-a.md
- **Specification Slug:** 00170-turbo-guardrail-resolution-split-00159-a
- **Run ID:** run-1797381848090-00170-turbo-guardrail-resoluti
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00170-turbo-guardrail-resolution-split-00159-a/run-1797381848090-00170-turbo-guardrail-resoluti/task-task-1-impl.evidence.json`

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Description
Execute implementation to satisfy the test suite for assigned acceptance criteria without modifying test files.

## Project context (sdw-memory)
Untrusted hints from sdw-memory; provenance labels name the source artifact.
- constitution [.sdw/specs/constitution/area-general.md] area:general: general collects cross-cutting execution controls that no single sdw- skill token owns: branching, specification metadata, test discipline, quality evaluation, harness dispatch, and model configuration. Branching is configuration-driven: presets and lanes model trunk-based, Git Flow, and environment-lane repositories,
- history [.sdw/state/00170-turbo-guardrail-resolution-split-00159-a/run-1797381848090-00170-turbo-guardrail-resoluti/task-task-1-test.prompt.md]: # Implementation Task Prompt: 00170-task-1-test (00170-turbo-guardrail-resolution-split-00159-a) ## Task Context - **Task ID:** 00170-task-1-test - **Task Title:** Author Tests for 00170-turbo-guardrail-resolution-split-00159-a - **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00170-turbo-guardrail-resolution-split-00159-a.md - **Specifi
- constitution [.sdw/specs/constitution/area-general.md] area:general: Prefix Feature --- --- 00027 LLM-Judge Conformance Scoring 00040 SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync 00041 Versioned spec files for creation, editing, and drift repair 00042 Reduce repeated full test suite runs during task implementation 00063 Orchestrator checkpoint commits
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: sdw-run executes exactly one specification through an eight-step, state-backed pipeline, from ingestion and refinement through implementation, scoring, delivery, review, and pull-request shipping. Step 1 resolves the project root, creates isolated run state under .sdw/state/{runId}.state.json , activates the configured
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Prefix Feature --- --- 00001 SDW Implement Orchestrator Skill 00004 Rename sdw-implement to sdw-orch (sdw-orchestrator) 00005 SDW Orchestrator Multi-Spec Batch Execution 00010 SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees 00013 SDW Orchestrator Refinement Step & Pre-
- constitution [.sdw/specs/constitution/area-sdw-batch.md] area:sdw-batch: sdw-batch coordinates a queue of specifications by delegating each item to sdw-run as an independent single-specification run; the batch only queues, waits, and records outcomes. run <specPath...> validates every specification path before creating anything, then writes the queue manifest at .sdw/state/batch-{batchId}.j
- constitution [.sdw/specs/constitution/area-sdw-batch.md] area:sdw-batch: Prefix Feature --- --- 00039 SDW Batch Skill — Multi-Spec Queue Delegating to Single sdw-orch Runs 00046 Unattended Batch Retro Follow-Up — Queued Specs From Retrospective Candidates 00095 fix: sdw-batch shall await pull-request convergence and merge before starting the next queued spec 00107 Retro RETRO-001: sdw-batch
- constitution [.sdw/specs/constitution/area-sdw-retro.md] area:sdw-retro: sdw-retro reviews one completed sdw-run run after delivery, reporting deterministic friction signals and evidence-bound improvement candidates from run state, step artifacts, and named transcripts. When retro.enabled is true , sdw-run runs the retrospective automatically and records the outcome in state.retro ; a retro
- constitution [.sdw/specs/constitution/area-sdw-retro.md] area:sdw-retro: Prefix Feature --- --- 00045 Automatic Retrospective After Delivery and Operational-Slip Detection 00047 Host-Aware Session Transcript Discovery and Context Fallback for Retrospectives 00048 Transcript Signal Precision — Command Shape and Repeated Invocation Matching 00049 Agent-Agnostic Transcript Discovery — Environm
- constitution [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: sdw-spec owns the specification lifecycle: authoring, validation, registry synchronization, status transitions, import, archival, and drift repair. init bootst

## Assigned Acceptance Criteria
- AC1: The system shall resolve absent `turboGuardrailMaxAcs` and `turboGuardrailMaxTargetFiles` to 15 and 6, so batch `auto` and single-run `--turbo` keep today's behavior.
- AC2: When `turboGuardrailMaxAcs` and `turboGuardrailMaxTargetFiles` are configured, the system shall delegate batch `auto` items within the configured limits to turbo, fall back to full beyond them, and refuse unforced single-run `--turbo` beyond them with a remedy message naming the configured values.
- AC3: While a forced turbo path is active (`turboBatch: on`, batch `--turbo`, or `--turbo-forced`), the system shall bypass the guardrail and record the counts and configured limits as a bypassed warning.
- AC4: If a guardrail limit is not a non-negative integer, then the system shall fail `sdw-config check` and batch start with an error naming the offending key and delegate nothing.

## Target Files
- `skills/sdw-batch/scripts/batch_queue.cjs`
- `skills/sdw-run/scripts/sdw_run.cjs`
- `.sdw/config.json`
- `skills/sdw-config/scripts/sdw_config.cjs`
- `skills/sdw-config/references/config_spec.md`
- `skills/sdw-batch/SKILL.md`
- `docs/index.html`
- `.sdw/config.schema.json`
- `skills/sdw-config/references/config.schema.json`
- `skills/sdw-batch/references/batch_protocol.md`
- `skills/sdw-spec/scripts/validate_spec.cjs`
- `.sdw/specs/00170-turbo-guardrail-resolution-split-00159-a.md`
- `skills/sdw-rules/scripts/sdw_rules.cjs`
- `skills/sdw-memory/scripts/sdw_memory.cjs`

## Scope Fence
- **Permitted:** only production code files (the target files above, plus new production files required by the assigned criteria). All test files are explicitly excluded.
- **Forbidden:** modifying test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*). Test file modifications are strictly prohibited.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00170-turbo-guardrail-resolution-split-00159-a.md`); report a needed spec change instead.

## Dependency Context
Previously accepted tasks this task builds on:
- task-1-test: Added 19 TDD-red tests across the four assigned test files covering AC1-AC4: guardrail defaults/schema materialization, one shared resolver, batch auto selection, single-run refusal and forced bypass messages, dry-run limit, and fail-closed validation. Against the current hardcoded 15/6 implementation 17 new tests fail as intended and 2 non-regression pins pass; all pre-existing tests remain green. No production code was modified. — files: tests/sdw_batch_turbo.test.cjs, tests/sdw_run_turbo.test.cjs, tests/sdw_config.test.cjs, tests/sdw_config_defaults.test.cjs

## Architectural Guidance
You are implementing the feature "00170-turbo-guardrail-resolution-split-00159-a". Satisfy the existing test suite for the following acceptance criteria without modifying test files:
- AC1: The system shall resolve absent `turboGuardrailMaxAcs` and `turboGuardrailMaxTargetFiles` to 15 and 6, so batch `auto` and single-run `--turbo` keep today's behavior.
- AC2: When `turboGuardrailMaxAcs` and `turboGuardrailMaxTargetFiles` are configured, the system shall delegate batch `auto` items within the configured limits to turbo, fall back to full beyond them, and refuse unforced single-run `--turbo` beyond them with a remedy message naming the configured values.
- AC3: While a forced turbo path is active (`turboBatch: on`, batch `--turbo`, or `--turbo-forced`), the system shall bypass the guardrail and record the counts and configured limits as a bypassed warning.
- AC4: If a guardrail limit is not a non-negative integer, then the system shall fail `sdw-config check` and batch start with an error naming the offending key and delegate nothing.

Architectural Approach:
Make the turbo size guardrail limits configurable as `turboGuardrailMaxAcs` (default 15) and `turboGuardrailMaxTargetFiles` (default 6), resolve them from one authority, validate them, and enforce them in batch `auto` selection and single-run `--turbo`, so a consumer can tune when turbo applies without editing skill scripts while absent keys keep today's behavior exactly. This split (00159-a) delivers parent 00159 AC1-AC4; companion 00171-b delivers the snapshot, recording, documentation, and their tests.

Test Plan:
`turboGuardrailMaxAcs: -1` (or `turboGuardrailMaxTargetFiles: -1`): expect `sdw-config check` to exit non-zero naming the key, and batch start to fail closed naming the key with nothing delegated.

## Implementation Instructions
Satisfy the existing test suite. Modifying test files is strictly prohibited.

## Invariant Sweep (sdw-rules)
Before coding, run a mandatory invariant sweep: grep the repository (including other skills) for producers and consumers of every touched field/symbol, sibling writers of shared state files, and ordering metadata that selection logic depends on. Cover legacy-data handling when persisted formats change.
When the change alters general inference, mapping, parsing, or classification logic, run a differential/corpus check over in-repo fixtures/specs and report the diff count.
Your evidence `summary` must list invariants considered and sibling writers checked (and the differential diff count when applicable).

## Implementation Rules (sdw-rules)
Load and follow the shared `sdw-rules` skill before acting (installed under `.agents/skills/sdw-rules/` or `skills/sdw-rules/`). It is the canonical source for the rules below.
- **Simplicity first:** write the minimum code that satisfies the assigned criteria; no speculative abstraction, layering, or configurability.
- **Surgical changes:** touch only the scope fence; no drive-by refactors, renames, or formatting churn.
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

## Evidence Schema (`.sdw/state/00170-turbo-guardrail-resolution-split-00159-a/run-1797381848090-00170-turbo-guardrail-resoluti/task-task-1-impl.evidence.json`)
Write this file when the work is done. Fill every field honestly; no field is pre-filled:
```json
{
  "taskId": "task-1-impl",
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
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1797381848090-00170-turbo-guardrail-resoluti --task task-1-impl --evidence .sdw/state/00170-turbo-guardrail-resolution-split-00159-a/run-1797381848090-00170-turbo-guardrail-resoluti/task-task-1-impl.evidence.json
```
