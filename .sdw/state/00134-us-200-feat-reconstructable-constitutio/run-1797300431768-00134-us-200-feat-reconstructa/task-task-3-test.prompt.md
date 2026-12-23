# Implementation Task Prompt: 00134-task-3-test (00134-us-200-feat-reconstructable-constitutio)

## Task Context
- **Task ID:** 00134-task-3-test
- **Task Title:** 00134-us-200-feat-reconstructable-constitutio — Test Authoring (Task 3)
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00134-us-200-feat-reconstructable-constitutio.md
- **Specification Slug:** 00134-us-200-feat-reconstructable-constitutio
- **Run ID:** run-1797300431768-00134-us-200-feat-reconstructa
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00134-us-200-feat-reconstructable-constitutio/run-1797300431768-00134-us-200-feat-reconstructa/task-task-3-test.evidence.json`

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Description
Write failing tests strictly asserting assigned acceptance criteria without modifying production code.

## Assigned Acceptance Criteria
- AC6: When `sdw-project check` runs without `--strict`, the system shall report missing reconstructive sections as warnings that do not fail the command; when `check` runs with `--strict`, the system shall fail the command on missing reconstructive sections.
- AC7: The system shall keep all constitution writes atomic, Node.js standard-library-only, and inside the project root, including under `constitution.enabled` gating.

## Remaining Acceptance Criteria (do not regress)
Other tasks own these criteria. Do not claim them and do not break them:
- AC1
- AC2
- AC3
- AC4
- AC5

## Target Files
- Test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*).

## Scope Fence
- **Permitted:** only test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*).
- **Forbidden:** modifying production code files. All non-test files are strictly prohibited.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00134-us-200-feat-reconstructable-constitutio.md`); report a needed spec change instead.

## Dependency Context
Previously accepted tasks this task builds on:
- task-2-impl: AC4/AC5: sdw-project now folds architecture/stack, business rules, features/behavior, data/state, constraints, and vocabulary bullets (structured bullets only, supersession-merged in registry order) into split and inline area content, emits a router Project architecture section merging those bullets across areas, preserves verbatim any folded binding-vs-replaceable distinction and supplies it only when missing (AC5), and check reads the bundle on disk warning per missing/placeholder-only reconstructive section for each area and project architecture (default non-failing, --strict fails as an AC6-owned seam, not claimed). Invariants considered: registry-order folding and newest-wins supersession unchanged, code evidence still only confirms config/interface/target surfaces and never originates the new text buckets, agent-state blocks preserved verbatim, legacy constitutions warn instead of failing, inline router sections take precedence over stale subfiles mirroring readAgentBlocks, atomic writes and constitution.enabled gating untouched; sibling writers checked by grep: sdw_project.cjs is the sole writer of router/area files, sdw-ship-pr only invokes update --spec and resolves unchanged file/areasDir paths, and sdw-spec scanning still ignores constitution material (consumer test green); differential corpus check over 129 repo spec files: 1 changed file, +6 additive features bullets, 0 losses in pre-existing buckets. — files: skills/sdw-project/scripts/sdw_project.cjs, skills/sdw-project/references/constitution_format.md, skills/sdw-project/SKILL.md, docs/index.html

## Architectural Guidance
You are authoring tests for Task 3 of "00134-us-200-feat-reconstructable-constitutio". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC6: When `sdw-project check` runs without `--strict`, the system shall report missing reconstructive sections as warnings that do not fail the command; when `check` runs with `--strict`, the system shall fail the command on missing reconstructive sections.
- AC7: The system shall keep all constitution writes atomic, Node.js standard-library-only, and inside the project root, including under `constitution.enabled` gating.

Architectural Approach:
Establish deterministic architectural standards, test criteria, and automated verification boundaries for feat: reconstructable constitution — detailed current-state bundle + experimental reverse-specs generated only from constitution.

Test Plan:
Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.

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

## Evidence Schema (`.sdw/state/00134-us-200-feat-reconstructable-constitutio/run-1797300431768-00134-us-200-feat-reconstructa/task-task-3-test.evidence.json`)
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
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1797300431768-00134-us-200-feat-reconstructa --task task-3-test --evidence .sdw/state/00134-us-200-feat-reconstructable-constitutio/run-1797300431768-00134-us-200-feat-reconstructa/task-task-3-test.evidence.json
```
