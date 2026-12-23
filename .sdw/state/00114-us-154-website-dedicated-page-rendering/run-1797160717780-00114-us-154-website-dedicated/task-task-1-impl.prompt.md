# Implementation Task Prompt: task-1-impl (00114-us-154-website-dedicated-page-rendering)

## Task Context
- **Task ID:** task-1-impl
- **Task Title:** 00114-us-154-website-dedicated-page-rendering — Core Logic & Foundation
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00114-us-154-website-dedicated-page-rendering.md
- **Specification Slug:** 00114-us-154-website-dedicated-page-rendering
- **Run ID:** run-1797160717780-00114-us-154-website-dedicated
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00114-us-154-website-dedicated-page-rendering/run-1797160717780-00114-us-154-website-dedicated/task-task-1-impl.evidence.json`

## Description
Execute implementation to satisfy the test suite for assigned acceptance criteria without modifying test files.

## Assigned Acceptance Criteria
- AC1: The system shall generate a dedicated constitution page from `.sdw/specs/constitution.md` and `.sdw/specs/constitution/area-*.md` sources during `node scripts/build-site.cjs`, with no hand-maintained copy of constitution content in `docs/`.
- AC2: The main page shall link to the constitution page, and the constitution page shall link back to the main page, using relative URLs.
- AC3: The system shall fail site tests when the constitution page is missing, the main-page link does not resolve, or rendered content differs from the constitution sources without regeneration.

## Remaining Acceptance Criteria (do not regress)
Other tasks own these criteria. Do not claim them and do not break them:
- AC4
- AC5

## Target Files
- `docs/index.html`
- `scripts/build-site.cjs`
- `.sdw/config.json`
- `.sdw/specs/constitution.md`
- `docs/constitution.html`

## Scope Fence
- **Permitted:** only production code files (the target files above, plus new production files required by the assigned criteria). All test files are explicitly excluded.
- **Forbidden:** modifying test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*). Test file modifications are strictly prohibited.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00114-us-154-website-dedicated-page-rendering.md`); report a needed spec change instead.

## Dependency Context
Previously accepted tasks this task builds on:
- task-1-test: Added six 00114 tests to tests/sdw_site.test.cjs asserting AC1-AC3: committed docs/constitution.html freshness against every .sdw/specs/constitution.md and area-*.md source line, reciprocal relative links between index and constitution pages that resolve on disk, scratch-fixture generation of the page from fixture constitution sources, a repeated-attempt regeneration sequence (source change supersedes old token, deleted page recreated), the exact graceful fallback when constitution sources are absent (exit 0, page omitted), and unknown-option input rejection (exit 1 with exact message). No production code was modified; the four generation/freshness/link tests fail red until the implementation task lands, with no collateral failures. — files: tests/sdw_site.test.cjs

## Architectural Guidance
You are implementing Task 1 for "00114-us-154-website-dedicated-page-rendering". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC1: The system shall generate a dedicated constitution page from `.sdw/specs/constitution.md` and `.sdw/specs/constitution/area-*.md` sources during `node scripts/build-site.cjs`, with no hand-maintained copy of constitution content in `docs/`.
- AC2: The main page shall link to the constitution page, and the constitution page shall link back to the main page, using relative URLs.
- AC3: The system shall fail site tests when the constitution page is missing, the main-page link does not resolve, or rendered content differs from the constitution sources without regeneration.

Architectural Approach:
Establish deterministic architectural standards, test criteria, and automated verification boundaries for Website: dedicated page rendering the current constitution, linked from the main page.

Test Plan:
Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.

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

## Evidence Schema (`.sdw/state/00114-us-154-website-dedicated-page-rendering/run-1797160717780-00114-us-154-website-dedicated/task-task-1-impl.evidence.json`)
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
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1797160717780-00114-us-154-website-dedicated --task task-1-impl --evidence .sdw/state/00114-us-154-website-dedicated-page-rendering/run-1797160717780-00114-us-154-website-dedicated/task-task-1-impl.evidence.json
```
