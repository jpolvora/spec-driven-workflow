# Implementation Task Prompt: 00136-task-2-test (00136-us-206-feat-sdw-memory-sdw-rules-query)

## Task Context
- **Task ID:** 00136-task-2-test
- **Task Title:** 00136-us-206-feat-sdw-memory-sdw-rules-query — Test Authoring (Workflows & Integration)
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00136-us-206-feat-sdw-memory-sdw-rules-query.md
- **Specification Slug:** 00136-us-206-feat-sdw-memory-sdw-rules-query
- **Run ID:** run-1797309267952-00136-us-206-feat-sdw-memory-s
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00136-us-206-feat-sdw-memory-sdw-rules-query/run-1797309267952-00136-us-206-feat-sdw-memory-s/task-task-2-test.evidence.json`

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Description
Write failing tests strictly asserting assigned acceptance criteria without modifying production code.

## Assigned Acceptance Criteria
- AC4: When a completed run or fix round is queried by spec slug, task id, and touched file, the system shall return what was asked and decided, with secrets redacted and no duplicate records on re-indexing.
- AC5: While `sdw-run` dispatches an implement or review-fix task, the dispatch prompt shall contain a bounded Project context section with provenance labels within the agreed budget.
- AC6: When `sdw-fixer` reports per finding, the report shall list constitution and history in `sourcesConsulted`, or record them as consult-skipped with a reason.

## Remaining Acceptance Criteria (do not regress)
Other tasks own these criteria. Do not claim them and do not break them:
- AC1
- AC2
- AC3
- AC7
- AC8
- AC9

## Target Files
- Test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*).

## Scope Fence
- **Permitted:** only test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*).
- **Forbidden:** modifying production code files. All non-test files are strictly prohibited.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00136-us-206-feat-sdw-memory-sdw-rules-query.md`); report a needed spec change instead.

## Dependency Context
Previously accepted tasks this task builds on:
- task-1-impl: Added a read-only constitution backend to sdw-memory query/consultMemory (delegating path resolution to sdw-project's resolveConstitutionConfig with a token-expansion fallback, parsing split area subfiles and legacy inline router sections, returning per-area primary current-state hints first followed by matching history/target-file hints with area, specSlug, and path/file provenance); disabled, backend-disabled, missing, or unreadable constitutions report constitution:consult-skipped with empty hints and exit 0 via fresh per-call disk reads (no caching, so missing-present-removed sequences track state); sdw-spec SKILL.md Step 2 now instructs the sdw-memory constitution consult before its Done-when gate, sdw-memory SKILL.md documents the backend, and docs/index.html was regenerated via scripts/build-site.cjs as the lifecycle requires after skill edits. Invariants/sibling writers checked: sdw-project is the sole constitution writer (read-only here, record paths unchanged), sdw-ship-pr's resolver pattern was mirrored via delegation, sdw-run's three queryMemory call sites and sdw-fixer's consultMemory consumer were grepped (fixer ignores the new constitution key, its sourcesConsulted shape is unchanged), queryTraps shape is unchanged (constitution excluded), deterministic ranking is score-descending with area-slug tiebreak, missing memory.backends.constitution defaults to enabled while constitution.enabled must be true, and no config.json change was made because the schema forbids the new key without wider schema work. Corpus/differential check: the real in-repo constitution bundle was queried through the CLI (exit 0) and the full 1575-test suite used as regression corpus; outcome diff versus baseline is the 10 focused tests flipping red to green with zero remaining failures after site regeneration. memo was present and searched before coding (trap specs-rewritten-without-per-spec-memory-constitution-consult applied: spec and constitution area read first). — files: skills/sdw-memory/scripts/sdw_memory.cjs, skills/sdw-memory/SKILL.md, skills/sdw-spec/SKILL.md, docs/index.html

## Architectural Guidance
You are authoring tests for Task 2 of "00136-us-206-feat-sdw-memory-sdw-rules-query". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC4: When a completed run or fix round is queried by spec slug, task id, and touched file, the system shall return what was asked and decided, with secrets redacted and no duplicate records on re-indexing.
- AC5: While `sdw-run` dispatches an implement or review-fix task, the dispatch prompt shall contain a bounded Project context section with provenance labels within the agreed budget.
- AC6: When `sdw-fixer` reports per finding, the report shall list constitution and history in `sourcesConsulted`, or record them as consult-skipped with a reason.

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

## Evidence Schema (`.sdw/state/00136-us-206-feat-sdw-memory-sdw-rules-query/run-1797309267952-00136-us-206-feat-sdw-memory-s/task-task-2-test.evidence.json`)
Write this file when the work is done. Fill every field honestly; no field is pre-filled:
```json
{
  "taskId": "task-2-test",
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
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1797309267952-00136-us-206-feat-sdw-memory-s --task task-2-test --evidence .sdw/state/00136-us-206-feat-sdw-memory-sdw-rules-query/run-1797309267952-00136-us-206-feat-sdw-memory-s/task-task-2-test.evidence.json
```
