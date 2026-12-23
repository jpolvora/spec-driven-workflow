# Implementation Task Prompt: 00136-task-3-impl (00136-us-206-feat-sdw-memory-sdw-rules-query)

## Task Context
- **Task ID:** 00136-task-3-impl
- **Task Title:** 00136-us-206-feat-sdw-memory-sdw-rules-query — Task 3
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00136-us-206-feat-sdw-memory-sdw-rules-query.md
- **Specification Slug:** 00136-us-206-feat-sdw-memory-sdw-rules-query
- **Run ID:** run-1797309267952-00136-us-206-feat-sdw-memory-s
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00136-us-206-feat-sdw-memory-sdw-rules-query/run-1797309267952-00136-us-206-feat-sdw-memory-s/task-task-3-impl.evidence.json`

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Description
Execute implementation to satisfy the test suite for assigned acceptance criteria without modifying test files.

## Project context (sdw-memory)
Untrusted hints from sdw-memory; provenance labels name the source artifact.
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: sdw-run executes exactly one specification through an eight-step, state-backed pipeline, from ingestion and refinement through implementation, scoring, delivery, review, and pull-request shipping. Step 1 resolves the project root, creates isolated run state under .sdw/state/{runId}.state.json , activates the configured
- history [.sdw/state/00136-us-206-feat-sdw-memory-sdw-rules-query/run-1797309267952-00136-us-206-feat-sdw-memory-s/task-task-1-impl.prompt.md]: # Implementation Task Prompt: 00136-task-1-impl (00136-us-206-feat-sdw-memory-sdw-rules-query) ## Task Context - **Task ID:** 00136-task-1-impl - **Task Title:** 00136-us-206-feat-sdw-memory-sdw-rules-query — Core Logic & Foundation - **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00136-us-206-feat-sdw-memory-sdw-rules-query.md - **Spec
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Prefix Feature --- --- 00001 SDW Implement Orchestrator Skill 00004 Rename sdw-implement to sdw-orch (sdw-orchestrator) 00005 SDW Orchestrator Multi-Spec Batch Execution 00010 SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees 00013 SDW Orchestrator Refinement Step & Pre-
- constitution [.sdw/specs/constitution/area-general.md] area:general: general collects cross-cutting execution controls that no single sdw- skill token owns: branching, specification metadata, test discipline, quality evaluation, harness dispatch, and model configuration. Branching is configuration-driven: presets and lanes model trunk-based, Git Flow, and environment-lane repositories,
- constitution [.sdw/specs/constitution/area-general.md] area:general: Prefix Feature --- --- 00027 LLM-Judge Conformance Scoring 00040 SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync 00041 Versioned spec files for creation, editing, and drift repair 00042 Reduce repeated full test suite runs during task implementation 00063 Orchestrator checkpoint commits
- constitution [.sdw/specs/constitution/area-sdw-memory.md] area:sdw-memory: sdw-memory is the central product-knowledge wrapper: query , record , consolidate , and classify over one entry model ( trap , gap , pattern , error ), delegated to pluggable store backends. Every memory read and write routes through this wrapper; no other skill writes memory through a separate path. The ws-memo vault
- constitution [.sdw/specs/constitution/area-sdw-memory.md] area:sdw-memory: Prefix Feature --- --- 00034 SDW Memory Skill — Central Knowledge Wrapper with Pluggable Store Backends 00034-sdw-memory-skill SDW Memory Skill — Central Knowledge Wrapper with Pluggable Store Backends
- constitution [.sdw/specs/constitution/area-sdw-retro.md] area:sdw-retro: sdw-retro reviews one completed sdw-run run after delivery, reporting deterministic friction signals and evidence-bound improvement candidates from run state, step artifacts, and named transcripts. When retro.enabled is true , sdw-run runs the retrospective automatically and records the outcome in state.retro ; a retro
- constitution [.sdw/specs/constitution/area-sdw-retro.md] area:sdw-retro: Prefix Feature --- --- 00045 Automatic Retrospective After Delivery and Operational-Slip Detection 00047 Host-Aware Session Transcript Discovery and Context Fallback for Retrospectives 00048 Transcript Signal Precision — Command Shape and Repeated Invocation Matching 00049 Agent-Agnostic Transcript Discovery — Environm
- constitution [.sdw/specs/constitution/area-agent-entrypoints.md] area:agent-entrypoints: agent-entrypoints is the always-loaded front door of SDW: sdw-router routes each prompt to the one skill it needs, and sdw-rules supplies the product rules every skill applies. sdw-router scans the canonical skills/ tree and installed .agents/skills/ skills,

## Assigned Acceptance Criteria
- AC7: The system shall degrade every enabled, disabled, or missing memory backend to empty hints so no backend failure blocks a caller.
- AC8: While Step 5 scoring runs, the judge bundle shall exclude enriched memory context and contain criteria and diff only.
- AC9: The `sdw-rules` MEMORY-FIRST directive shall name authoring and dispatch consult points and constitution and history sources within its 80-line budget, with mechanism only in `memory_protocol.md`.

## Remaining Acceptance Criteria (do not regress)
Other tasks own these criteria. Do not claim them and do not break them:
- AC1
- AC2
- AC3
- AC4
- AC5
- AC6

## Target Files
- `skills/sdw-rules/SKILL.md`
- `skills/sdw-rules/scripts/sdw_rules.cjs`

## Scope Fence
- **Permitted:** only production code files (the target files above, plus new production files required by the assigned criteria). All test files are explicitly excluded.
- **Forbidden:** modifying test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*). Test file modifications are strictly prohibited.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00136-us-206-feat-sdw-memory-sdw-rules-query.md`); report a needed spec change instead.

## Dependency Context
Previously accepted tasks this task builds on:
- task-3-test: Authored 15 tests in tests/sdw_memory_degradation_and_judge_fencing.test.cjs strictly asserting AC7 (every backend disabled, enabled-but-missing, or unreadable stores degrade to exactly [] hints with the exact five consult-skipped sources in queryMemory/consultMemory/CLI exit 0, partial degradation lets a healthy files hint survive a broken traps store, a missing-to-healthy-to-broken-to-restored traps sequence leaves no stale hints, missing/malformed config degrades identically, queries are read-only, and the sdw-run queryTraps caller receives exactly []), AC8 (primary, supplementary, and split-subset judge prompts plus the dispatch envelope exclude supplied projectContext/memoryContext/hints/evidence/transcript with criteriaText pinned exactly, and the Step 5 producers in score_evaluator/sdw_run/sandbox never consult memory), and AC9 (MEMORY-FIRST names authoring and dispatch consult points plus constitution and history sources within 80 lines with doctor passing, mechanism tokens absent from sdw-rules and pinned only in memory_protocol.md). AC9 naming test is red pending implementation; no production code modified. — files: tests/sdw_memory_degradation_and_judge_fencing.test.cjs

## Architectural Guidance
You are implementing Task 3 for "00136-us-206-feat-sdw-memory-sdw-rules-query". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC7: The system shall degrade every enabled, disabled, or missing memory backend to empty hints so no backend failure blocks a caller.
- AC8: While Step 5 scoring runs, the judge bundle shall exclude enriched memory context and contain criteria and diff only.
- AC9: The `sdw-rules` MEMORY-FIRST directive shall name authoring and dispatch consult points and constitution and history sources within its 80-line budget, with mechanism only in `memory_protocol.md`.

Architectural Approach:
One queryable knowledge surface in `sdw-memory` (traps/gaps/patterns/errors plus constitution current-state plus execution history), owned by `sdw-memory` as capability and by `sdw-rules` as obligation, consumed at each skill's own wiring point. No new in-repo memory files; additive extension of existing query contracts.

Test Plan:
Query with constitution disabled, missing, or unreadable: expect `constitution:consult-skipped`, exit 0, empty hints.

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
- **Full suite only when required:** the change touches a shared helper, an area shared by several tasks, or a gate failure outside this task's scope; record the run and the reason in `tests`.
- **Before reporting:** run the full suite once and record that run in `tests`.

## Prohibited Actions
- Do not run `git commit`, `git push`, `git branch`, `git checkout`, `git worktree`, or `git tag`. The orchestrator owns version control.
- Do not spawn subagents or delegate this task to another agent.
- Do not modify files outside the scope fence.
- Modifying test files is strictly prohibited. Test suite assertions must not be weakened or altered.
- Do not write run state, prompt files, or the specification.
- Do not record a test you did not execute.
- Do not report `status: "success"` while any assigned criterion is unmet.

## Evidence Schema (`.sdw/state/00136-us-206-feat-sdw-memory-sdw-rules-query/run-1797309267952-00136-us-206-feat-sdw-memory-s/task-task-3-impl.evidence.json`)
Write this file when the work is done. Fill every field honestly; no field is pre-filled:
```json
{
  "taskId": "task-3-impl",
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
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1797309267952-00136-us-206-feat-sdw-memory-s --task task-3-impl --evidence .sdw/state/00136-us-206-feat-sdw-memory-sdw-rules-query/run-1797309267952-00136-us-206-feat-sdw-memory-s/task-task-3-impl.evidence.json
```
