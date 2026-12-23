# Implementation Task Prompt: 00136-task-2-impl (00136-us-206-feat-sdw-memory-sdw-rules-query)

## Task Context
- **Task ID:** 00136-task-2-impl
- **Task Title:** 00136-us-206-feat-sdw-memory-sdw-rules-query — Workflows & Integration
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00136-us-206-feat-sdw-memory-sdw-rules-query.md
- **Specification Slug:** 00136-us-206-feat-sdw-memory-sdw-rules-query
- **Run ID:** run-1797309267952-00136-us-206-feat-sdw-memory-s
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00136-us-206-feat-sdw-memory-sdw-rules-query/run-1797309267952-00136-us-206-feat-sdw-memory-s/task-task-2-impl.evidence.json`

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Description
Execute implementation to satisfy the test suite for assigned acceptance criteria without modifying test files.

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
- `references/memory_protocol.md`
- `skills/sdw-run/references/orchestrator_protocol.md`
- `skills/sdw-fixer/references/fixer_protocol.md`

## Scope Fence
- **Permitted:** only production code files (the target files above, plus new production files required by the assigned criteria). All test files are explicitly excluded.
- **Forbidden:** modifying test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*). Test file modifications are strictly prohibited.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00136-us-206-feat-sdw-memory-sdw-rules-query.md`); report a needed spec change instead.

## Dependency Context
Previously accepted tasks this task builds on:
- task-2-test: Authored 13 failing tests in tests/sdw_memory_history_workflows.test.cjs strictly asserting AC4 (history backend queried by spec slug, task id, and touched file returns asked/decided content with exact specSlug/taskId/artifact provenance and bounded excerpts, secrets redacted with an explicit marker, identical-content re-indexing and repeated queries produce no duplicates, legacy plain-text records remain queryable, and disabled/removed history reports exactly history:consult-skipped with exactly empty hints across a success-to-disabled-to-restored-to-removed sequence), AC5 (real dispatchNextTask implement and cmdReviewSubmit review-fix prompts carry a ## Project context (sdw-memory) section labeled with constitution and history provenance naming both artifacts, bounded at the pinned 4000 chars over an oversized corpus), and AC6 (sdw-fixer per-finding sourcesConsulted lists constitution:<n> hints and history:<n> hints when seeded, records the exact constitution:consult-skipped/history:consult-skipped entries when unavailable, and shows no stale counts after constitution removal). No production code modified. — files: tests/sdw_memory_history_workflows.test.cjs

## Architectural Guidance
You are implementing Task 2 for "00136-us-206-feat-sdw-memory-sdw-rules-query". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC4: When a completed run or fix round is queried by spec slug, task id, and touched file, the system shall return what was asked and decided, with secrets redacted and no duplicate records on re-indexing.
- AC5: While `sdw-run` dispatches an implement or review-fix task, the dispatch prompt shall contain a bounded Project context section with provenance labels within the agreed budget.
- AC6: When `sdw-fixer` reports per finding, the report shall list constitution and history in `sourcesConsulted`, or record them as consult-skipped with a reason.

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

## Evidence Schema (`.sdw/state/00136-us-206-feat-sdw-memory-sdw-rules-query/run-1797309267952-00136-us-206-feat-sdw-memory-s/task-task-2-impl.evidence.json`)
Write this file when the work is done. Fill every field honestly; no field is pre-filled:
```json
{
  "taskId": "task-2-impl",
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
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1797309267952-00136-us-206-feat-sdw-memory-s --task task-2-impl --evidence .sdw/state/00136-us-206-feat-sdw-memory-sdw-rules-query/run-1797309267952-00136-us-206-feat-sdw-memory-s/task-task-2-impl.evidence.json
```
