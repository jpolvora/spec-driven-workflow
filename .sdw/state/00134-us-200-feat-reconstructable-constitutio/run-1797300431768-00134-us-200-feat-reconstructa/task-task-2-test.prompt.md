# Implementation Task Prompt: 00134-task-2-test (00134-us-200-feat-reconstructable-constitutio)

## Task Context
- **Task ID:** 00134-task-2-test
- **Task Title:** 00134-us-200-feat-reconstructable-constitutio — Test Authoring (Workflows & Integration)
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00134-us-200-feat-reconstructable-constitutio.md
- **Specification Slug:** 00134-us-200-feat-reconstructable-constitutio
- **Run ID:** run-1797300431768-00134-us-200-feat-reconstructa
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00134-us-200-feat-reconstructable-constitutio/run-1797300431768-00134-us-200-feat-reconstructa/task-task-2-test.evidence.json`

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Description
Write failing tests strictly asserting assigned acceptance criteria without modifying production code.

## Assigned Acceptance Criteria
- AC4: The system shall include the reconstructive sections that apply (architecture/stack, business rules, features/behavior, data/state, interfaces, configuration, constraints, vocabulary) in each constitution area and in the project-level architecture content, and `check` shall warn when a required section is missing or placeholder-only.
- AC5: The system shall distinguish binding observable contracts from the current replaceable stack choice within architecture/stack content, so reconstruction on an equivalent different stack remains possible.

## Remaining Acceptance Criteria (do not regress)
Other tasks own these criteria. Do not claim them and do not break them:
- AC1
- AC2
- AC3
- AC6
- AC7

## Target Files
- Test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*).

## Scope Fence
- **Permitted:** only test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*).
- **Forbidden:** modifying production code files. All non-test files are strictly prohibited.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00134-us-200-feat-reconstructable-constitutio.md`); report a needed spec change instead.

## Dependency Context
Previously accepted tasks this task builds on:
- task-1-impl: Fold structured spec bullets (Description requirements, acceptance criteria including invariants and failure cases, config keys, interfaces/CLI/exit codes, named target files) into per-area reconstructive sections after Current state with surface-keyed supersession, confirm concrete surfaces only in spec-named target files so code-only behavior never originates, report unconfirmed surfaces through check as spec-vs-code discrepancies, strip spec-file references and skip narrative paragraphs so descriptive content stands alone, and reject a valueless --spec with no writes; SKILL/format docs updated and the site island regenerated. Invariants considered: Current-state fallback remains the newest Summary lead only (00090 AC7, no Description dump), agent-state blocks stay verbatim, ledger Area precedence, split/inline modes, atomic writes, and disabled no-op unchanged; sibling writers/consumers checked: sdw-ship-pr imports only resolveConstitutionConfig (unchanged), sdw-spec scanning still treats constitution content as non-specification, sdw-run/router hooks unchanged. Differential over in-repo specs: 108 implemented specs extract 86 requirement and 1235 acceptance bullets newly (config/interface/target buckets 0, repo specs declare none in bullet sections), with 0 spec-vs-code discrepancies on the live tree. — files: skills/sdw-project/scripts/sdw_project.cjs, skills/sdw-project/references/constitution_format.md, skills/sdw-project/SKILL.md, docs/index.html

## Architectural Guidance
You are authoring tests for Task 2 of "00134-us-200-feat-reconstructable-constitutio". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC4: The system shall include the reconstructive sections that apply (architecture/stack, business rules, features/behavior, data/state, interfaces, configuration, constraints, vocabulary) in each constitution area and in the project-level architecture content, and `check` shall warn when a required section is missing or placeholder-only.
- AC5: The system shall distinguish binding observable contracts from the current replaceable stack choice within architecture/stack content, so reconstruction on an equivalent different stack remains possible.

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

## Evidence Schema (`.sdw/state/00134-us-200-feat-reconstructable-constitutio/run-1797300431768-00134-us-200-feat-reconstructa/task-task-2-test.evidence.json`)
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
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1797300431768-00134-us-200-feat-reconstructa --task task-2-test --evidence .sdw/state/00134-us-200-feat-reconstructable-constitutio/run-1797300431768-00134-us-200-feat-reconstructa/task-task-2-test.evidence.json
```
