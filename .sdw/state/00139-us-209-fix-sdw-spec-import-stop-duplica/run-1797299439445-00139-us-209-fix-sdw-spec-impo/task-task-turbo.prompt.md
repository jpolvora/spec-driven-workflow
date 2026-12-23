# Implementation Task Prompt: 00139-task-turbo (00139-us-209-fix-sdw-spec-import-stop-duplica)

## Task Context
- **Task ID:** 00139-task-turbo
- **Task Title:** Turbo: 00139-us-209-fix-sdw-spec-import-stop-duplica
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00139-us-209-fix-sdw-spec-import-stop-duplica.md
- **Specification Slug:** 00139-us-209-fix-sdw-spec-import-stop-duplica
- **Run ID:** run-1797299439445-00139-us-209-fix-sdw-spec-impo
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00139-us-209-fix-sdw-spec-import-stop-duplica/run-1797299439445-00139-us-209-fix-sdw-spec-impo/task-task-turbo.evidence.json`

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Description
Implement the whole specification in one task (turbo short path: DAG decomposition skipped). Map every acceptance criterion in evidence acEvidence to an existing project-relative file.

## Assigned Acceptance Criteria
- AC1: When import prepares a specification from an issue whose body contains an acceptance criteria section, the prepared file shall contain that list in exactly one canonical location.
- AC2: When a checklist item begins with an `-eed` base verb such as proceed or succeed, the system shall preserve the item verbatim in the Acceptance sketch and shall emit no ensure-wrapped criterion from it.
- AC3: If a checklist response head is unlisted or unknown, then the system shall treat it as unknown scaffold content and shall not present absence from a verb lexicon as noun-phrase proof.
- AC4: If a checklist item is a bare negation such as `Not applicable`, then the system shall never splice the item into a `shall` sentence.
- AC5: When refine authoring completes for an imported specification, the file shall pass authoring validation without a human removing a duplicate acceptance block.
- AC6: When the import regression tests run, the tests shall cover the duplicate body section, `-eed` base verbs, an unlisted response head, and bare negation.

## Target Files
- `skills/sdw-spec/scripts/spec_creator.cjs`
- `.sdw/specs/constitution/area-sdw-spec.md`

## Scope Fence
- **Permitted:** the target files above, plus new files required by the assigned criteria.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00139-us-209-fix-sdw-spec-import-stop-duplica.md`); report a needed spec change instead.

## Architectural Guidance
You are implementing the feature "00139-us-209-fix-sdw-spec-import-stop-duplica" in turbo mode. Satisfy every acceptance criterion:
- AC1: When import prepares a specification from an issue whose body contains an acceptance criteria section, the prepared file shall contain that list in exactly one canonical location.
- AC2: When a checklist item begins with an `-eed` base verb such as proceed or succeed, the system shall preserve the item verbatim in the Acceptance sketch and shall emit no ensure-wrapped criterion from it.
- AC3: If a checklist response head is unlisted or unknown, then the system shall treat it as unknown scaffold content and shall not present absence from a verb lexicon as noun-phrase proof.
- AC4: If a checklist item is a bare negation such as `Not applicable`, then the system shall never splice the item into a `shall` sentence.
- AC5: When refine authoring completes for an imported specification, the file shall pass authoring validation without a human removing a duplicate acceptance block.
- AC6: When the import regression tests run, the tests shall cover the duplicate body section, `-eed` base verbs, an unlisted response head, and bare negation.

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
- Do not write run state, prompt files, or the specification.
- Do not record a test you did not execute.
- Do not report `status: "success"` while any assigned criterion is unmet.

## Evidence Schema (`.sdw/state/00139-us-209-fix-sdw-spec-import-stop-duplica/run-1797299439445-00139-us-209-fix-sdw-spec-impo/task-task-turbo.evidence.json`)
Write this file when the work is done. Fill every field honestly; no field is pre-filled:
```json
{
  "taskId": "task-turbo",
  "status": "",
  "acIds": [],
  "filesChanged": [],
  "acEvidence": {
    "AC1": "<existing project-relative file>::<test name or line>",
    "AC2": "<existing project-relative file>::<test name or line>",
    "AC3": "<existing project-relative file>::<test name or line>",
    "AC4": "<existing project-relative file>::<test name or line>",
    "AC5": "<existing project-relative file>::<test name or line>",
    "AC6": "<existing project-relative file>::<test name or line>"
  },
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

Turbo evidence gate: `acEvidence` must map EVERY assigned acceptance criterion to a non-empty pointer naming an existing project-relative file, optionally suffixed with `::testName` or `:line` (for example `skills/example.cjs::my test`). A missing or unresolvable pointer rejects acceptance before the checkpoint commit and names the uncovered criteria.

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
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1797299439445-00139-us-209-fix-sdw-spec-impo --task task-turbo --evidence .sdw/state/00139-us-209-fix-sdw-spec-import-stop-duplica/run-1797299439445-00139-us-209-fix-sdw-spec-impo/task-task-turbo.evidence.json
```
