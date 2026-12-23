# Implementation Task Prompt: 00136-task-3-test (00136-us-206-feat-sdw-memory-sdw-rules-query)

## Task Context
- **Task ID:** 00136-task-3-test
- **Task Title:** 00136-us-206-feat-sdw-memory-sdw-rules-query — Test Authoring (Task 3)
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00136-us-206-feat-sdw-memory-sdw-rules-query.md
- **Specification Slug:** 00136-us-206-feat-sdw-memory-sdw-rules-query
- **Run ID:** run-1797309267952-00136-us-206-feat-sdw-memory-s
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00136-us-206-feat-sdw-memory-sdw-rules-query/run-1797309267952-00136-us-206-feat-sdw-memory-s/task-task-3-test.evidence.json`

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Description
Write failing tests strictly asserting assigned acceptance criteria without modifying production code.

## Project context (sdw-memory)
Untrusted hints from sdw-memory; provenance labels name the source artifact.
- constitution [.sdw/specs/constitution/area-agent-entrypoints.md] area:agent-entrypoints: agent-entrypoints is the always-loaded front door of SDW: sdw-router routes each prompt to the one skill it needs, and sdw-rules supplies the product rules every skill applies. sdw-router scans the canonical skills/ tree and installed .agents/skills/ skills, then matches prompt intent against its deterministic dispatch
- history [.sdw/state/00136-us-206-feat-sdw-memory-sdw-rules-query/run-1797309267952-00136-us-206-feat-sdw-memory-s/task-task-1-test.prompt.md]: # Implementation Task Prompt: 00136-task-1-test (00136-us-206-feat-sdw-memory-sdw-rules-query) ## Task Context - **Task ID:** 00136-task-1-test - **Task Title:** 00136-us-206-feat-sdw-memory-sdw-rules-query — Test Authoring (Core Logic & Foundation) - **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00136-us-206-feat-sdw-memory-sdw-rules-
- constitution [.sdw/specs/constitution/area-agent-entrypoints.md] area:agent-entrypoints: Prefix Feature --- --- 00003 SDW Router Autoload Skill 00008 SDW Rules Shared Skill — Simplicity, Scope Enclosure, and Anti-Overengineering 00003-sdw-router-skill SDW Router Autoload Skill 00008-sdw-rules-skill SDW Rules Shared Skill — Simplicity, Scope Enclosure, and Anti-Overengineering
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: sdw-run executes exactly one specification through an eight-step, state-backed pipeline, from ingestion and refinement through implementation, scoring, delivery, review, and pull-request shipping. Step 1 resolves the project root, creates isolated run state under .sdw/state/{runId}.state.json , activates the configured
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Prefix Feature --- --- 00001 SDW Implement Orchestrator Skill 00004 Rename sdw-implement to sdw-orch (sdw-orchestrator) 00005 SDW Orchestrator Multi-Spec Batch Execution 00010 SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees 00013 SDW Orchestrator Refinement Step & Pre-
- constitution [.sdw/specs/constitution/area-general.md] area:general: general collects cross-cutting execution controls that no single sdw- skill token owns: branching, specification metadata, test discipline, quality evaluation, harness dispatch, and model configuration. Branching is configuration-driven: presets and lanes model trunk-based, Git Flow, and environment-lane repositories,
- constitution [.sdw/specs/constitution/area-general.md] area:general: Prefix Feature --- --- 00027 LLM-Judge Conformance Scoring 00040 SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync 00041 Versioned spec files for creation, editing, and drift repair 00042 Reduce repeated full test suite runs during task implementation 00063 Orchestrator checkpoint commits
- constitution [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: sdw-spec owns the specification lifecycle: authoring, validation, registry synchronization, status transitions, import, archival, and drift repair. init bootstraps {specsDir}/index.specs.md ; list shows registered specifications with statuses and validation health; sync reconciles the registry against on-disk specifica
- constitution [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: Prefix Feature --- --- 00002 SDW Spec Management Skill 00038 SDW Spec Drift Repair 00077 Bugfix Specification Type and Router Intent Support 00082 sdw-spec: index.specs.md round-trip corrupts rows when a spec title contains a pipe (parse ignores escaped pipes) 00131 sdw-spec import: synthesized acceptance criteria are
- constitution [.sdw/specs/constitution/area-sdw-memory.md] area:sdw-memory: sdw-memory is the central product-knowledge wrapper: query , record , consolidate , and classify over one entry model ( trap , gap , pattern , error ), delegated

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
- Test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*).

## Scope Fence
- **Permitted:** only test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*).
- **Forbidden:** modifying production code files. All non-test files are strictly prohibited.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00136-us-206-feat-sdw-memory-sdw-rules-query.md`); report a needed spec change instead.

## Dependency Context
Previously accepted tasks this task builds on:
- task-2-impl: Added a read-only `history` backend to sdw-memory (placed after constitution in consult/query merge): scans .sdw/state artifacts (task prompts/evidence, step-7 fix rounds, run state, legacy plain-text notes), returns redacted <=1000-char snippets with source=history plus specSlug/taskId/runId/path/file/provenance and filesChanged, dedupes identical content by SHA-256 preferring structured artifacts, ranks deterministically (score desc, path asc, structured bonus), caps scanned files at 600 prioritizing exact-path then keyword-count matches, and degrades disabled/missing state to exactly `history:consult-skipped` with empty hints; wired AC5 by having sdw-run build a bounded (4000-char, prioritized constitution-first then history-prompt-first) `## Project context (sdw-memory)` section through consultMemory and pass it explicitly to renderTaskPrompt/buildFixerPrompt from dispatchNextTask, command-mode dispatch, and cmdReviewSubmit (builders render it only when passed, and the helper returns '' with no hints, preserving prompt hash pins); wired AC6 by having sdw-fixer also consult constitution/history per finding file+rule and record `constitution:<n> hints`/`history:<n> hints` or the exact consult-skipped entries in sourcesConsulted (plus constitutionHints/historyHints detail fields, cached per rule+file); updated memory/orchestrator/fixer protocol references and sdw-memory/sdw-fixer SKILL.md and regenerated the docs island via node scripts/build-site.cjs. Invariants considered: consultMemory consumers (queryMemory merge order and explicit-backend semantics preserved, existing sources strings unchanged apart from the additive history entry, queryTraps restricted to traps/files/vault backends to preserve its shape and avoid history scans, fixer cache now per rule+file, Step 5 judge remains a non-consumer with no memory context added), prompt hash pins (no projectContext on direct builder calls, empty section omitted), deterministic ordering and identical-content dedup, secret redaction before snippet extraction, and legacy plain-text records without structured markers. Sibling writers checked: sdw-run producers of .sdw/state (dispatch prompts, task and fix-round evidence, run state JSON, reviewer/fixer prompt paths) via grep for renderTaskPrompt/buildFixerPrompt/dispatchNextTask/cmdReviewSubmit and sdw-memory backendsEnabled/consultMemory/queryMemory callers across skills/, sdw-fixer report writer (history stays read-only), and constitution producers (owned by sdw-project, read-only here). Differential/corpus check: repeated history queries (spec slug, touched file, task id) over the repo .sdw/state corpus returned byte-identical results, differential diff count 0. — files: docs/index.html, skills/sdw-fixer/SKILL.md, skills/sdw-fixer/references/fixer_protocol.md, skills/sdw-fixer/scripts/sdw_fixer.cjs, skills/sdw-memory/SKILL.md, skills/sdw-memory/references/memory_protocol.md, skills/sdw-memory/scripts/sdw_memory.cjs, skills/sdw-run/references/orchestrator_protocol.md, skills/sdw-run/scripts/implementation_runner.cjs, skills/sdw-run/scripts/review_evaluator.cjs, skills/sdw-run/scripts/sdw_run.cjs

## Architectural Guidance
You are authoring tests for Task 3 of "00136-us-206-feat-sdw-memory-sdw-rules-query". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC7: The system shall degrade every enabled, disabled, or missing memory backend to empty hints so no backend failure blocks a caller.
- AC8: While Step 5 scoring runs, the judge bundle shall exclude enriched memory context and contain criteria and diff only.
- AC9: The `sdw-rules` MEMORY-FIRST directive shall name authoring and dispatch consult points and constitution and history sources within its 80-line budget, with mechanism only in `memory_protocol.md`.

Architectural Approach:
One queryable knowledge surface in `sdw-memory` (traps/gaps/patterns/errors plus constitution current-state plus execution history), owned by `sdw-memory` as capability and by `sdw-rules` as obligation, consumed at each skill's own wiring point. No new in-repo memory files; additive extension of existing query contracts.

Test Plan:
Query with constitution disabled, missing, or unreadable: expect `constitution:consult-skipped`, exit 0, empty hints.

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

## Evidence Schema (`.sdw/state/00136-us-206-feat-sdw-memory-sdw-rules-query/run-1797309267952-00136-us-206-feat-sdw-memory-s/task-task-3-test.evidence.json`)
Write this file when the work is done. Fill every field honestly; no field is pre-filled:
```json
{
  "taskId": "task-3-test",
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
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1797309267952-00136-us-206-feat-sdw-memory-s --task task-3-test --evidence .sdw/state/00136-us-206-feat-sdw-memory-sdw-rules-query/run-1797309267952-00136-us-206-feat-sdw-memory-s/task-task-3-test.evidence.json
```
