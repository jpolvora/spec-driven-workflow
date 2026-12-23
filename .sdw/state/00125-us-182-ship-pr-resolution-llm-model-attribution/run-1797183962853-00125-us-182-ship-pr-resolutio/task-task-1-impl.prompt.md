# Implementation Task Prompt: task-1-impl (00125-us-182-ship-pr-resolution-llm-model-attribution)

## Task Context
- **Task ID:** task-1-impl
- **Task Title:** Implement 00125-us-182-ship-pr-resolution-llm-model-attribution
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00125-us-182-ship-pr-resolution-llm-model-attribution.md
- **Specification Slug:** 00125-us-182-ship-pr-resolution-llm-model-attribution
- **Run ID:** run-1797183962853-00125-us-182-ship-pr-resolutio
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00125-us-182-ship-pr-resolution-llm-model-attribution/run-1797183962853-00125-us-182-ship-pr-resolutio/task-task-1-impl.evidence.json`

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Description
Execute implementation to satisfy the test suite for assigned acceptance criteria without modifying test files.

## Assigned Acceptance Criteria
- AC1: The system shall post `LLM model: <canonical-id>` verbatim when `resolve-thread --model <canonical-id>` is supplied, for any provider shape, and the string `sdw-ship-pr` shall never appear as a model value.
- AC2: The system shall resolve the footer model for convergence and `cmdResolveThread` through the shared role resolution (`resolveLlmConfig`, ship/fixer roles) or the acting agent's dispatch envelope, introducing no hardcoded provider prefix or vendor-CLI probing in `sdw-ship-pr`.
- AC3: When no detection source yields a concrete canonical id, the system shall render exactly `LLM model: unknown - maybe <id> (detected in config.json)` with `<id>` the config-detected role value, and shall never omit the footer.
- AC4: The system shall pin the fix with regression tests: no `'sdw-ship-pr'` model sentinel remains in `sdw_ship_pr.cjs`, no hardcoded provider prefix appears in its resolution path, and existing provider rendering behavior (`LLM model: deepseek-chat` for caller-supplied models) still passes.

## Target Files
- `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs`
- `skills/sdw-ship-pr/SKILL.md`
- `skills/sdw-ship-pr/references/ship_protocol.md`

## Scope Fence
- **Permitted:** only production code files (the target files above, plus new production files required by the assigned criteria). All test files are explicitly excluded.
- **Forbidden:** modifying test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*). Test file modifications are strictly prohibited.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00125-us-182-ship-pr-resolution-llm-model-attribution.md`); report a needed spec change instead.

## Dependency Context
Previously accepted tasks this task builds on:
- task-1-test: Authored 9 tests across tests/sdw_ship_pr.test.cjs (8: AC1 parseArgs+cmdResolveThread verbatim for github and ado with a multi-attempt failure-after-success sequence, AC2 convergence via config ship role, AC3 exact unknown fallback for convergence and resolve-thread, AC2/AC4 source pins, AC4 github deepseek-chat regression) and tests/sdw_scm_provider.test.cjs (1: named-consumer verbatim rendering for both providers including the exact unknown fallback), without touching production code. TDD red confirmed: 6 of the 9 fail on the missing attribution behavior (sentinel still in sdw_ship_pr.cjs, no --model parsing, no resolveLlmConfig), 3 AC4 regression pins pass; full suite shows only these 6 intended reds. — files: tests/sdw_ship_pr.test.cjs, tests/sdw_scm_provider.test.cjs

## Architectural Guidance
You are implementing the feature "00125-us-182-ship-pr-resolution-llm-model-attribution". Satisfy the existing test suite for the following acceptance criteria without modifying test files:
- AC1: The system shall post `LLM model: <canonical-id>` verbatim when `resolve-thread --model <canonical-id>` is supplied, for any provider shape, and the string `sdw-ship-pr` shall never appear as a model value.
- AC2: The system shall resolve the footer model for convergence and `cmdResolveThread` through the shared role resolution (`resolveLlmConfig`, ship/fixer roles) or the acting agent's dispatch envelope, introducing no hardcoded provider prefix or vendor-CLI probing in `sdw-ship-pr`.
- AC3: When no detection source yields a concrete canonical id, the system shall render exactly `LLM model: unknown - maybe <id> (detected in config.json)` with `<id>` the config-detected role value, and shall never omit the footer.
- AC4: The system shall pin the fix with regression tests: no `'sdw-ship-pr'` model sentinel remains in `sdw_ship_pr.cjs`, no hardcoded provider prefix appears in its resolution path, and existing provider rendering behavior (`LLM model: deepseek-chat` for caller-supplied models) still passes.

Architectural Approach:
Resolution comments must truthfully attribute the acting agent's model through the framework's existing role/envelope resolution, with an explicit unknown-marker fallback instead of fabricated attribution.

Test Plan:
Input rejection test case: resolution with unresolvable identity must post the `unknown - maybe <id> (detected in config.json)` footer, never `sdw-ship-pr` and never no footer.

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

## Evidence Schema (`.sdw/state/00125-us-182-ship-pr-resolution-llm-model-attribution/run-1797183962853-00125-us-182-ship-pr-resolutio/task-task-1-impl.evidence.json`)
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
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1797183962853-00125-us-182-ship-pr-resolutio --task task-1-impl --evidence .sdw/state/00125-us-182-ship-pr-resolution-llm-model-attribution/run-1797183962853-00125-us-182-ship-pr-resolutio/task-task-1-impl.evidence.json
```
