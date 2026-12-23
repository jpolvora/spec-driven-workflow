# Implementation Task Prompt: 00135-task-turbo (00135-us-200-reverse-specs-from-constitution-only)

## Task Context
- **Task ID:** 00135-task-turbo
- **Task Title:** Turbo: 00135-us-200-reverse-specs-from-constitution-only
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00135-us-200-reverse-specs-from-constitution-only.md
- **Specification Slug:** 00135-us-200-reverse-specs-from-constitution-only
- **Run ID:** run-1797307925130-00135-us-200-reverse-specs-fro
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00135-us-200-reverse-specs-from-constitution-only/run-1797307925130-00135-us-200-reverse-specs-fro/task-task-turbo.evidence.json`

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Description
Implement the whole specification in one task (turbo short path: DAG decomposition skipped). Map every acceptance criterion in evidence acEvidence to an existing project-relative file.

## Assigned Acceptance Criteria
- AC1: When `sdw-project reverse-specs` runs, the system shall read only the constitution bundle (router file plus its linked files inside the constitution directory, in split or inline mode) and shall not read original specification files, the spec registry, or product code.
- AC2: The system shall write only under `{areasDir}/reverse-specs` with locally numbered files, shall never overwrite original specifications or `index.specs.md`, shall refuse a non-empty output directory without `--force` leaving existing files untouched, and with `--force` shall replace the whole directory.
- AC3: The system shall generate one reverse-spec per constitution area in router order, plus one project-level architecture spec first when project-level architecture content exists.
- AC4: The system shall generate each reverse-spec as a self-contained current-state specification valid in `sdw-spec` authoring mode, with no references to original spec files and only neutral constitution provenance metadata.
- AC5: The system shall express binding behavior and observable contracts as requirements in generated reverse-specs, and the system shall express the current stack as the replaceable choice recorded by the architecture content.
- AC6: When constitution detail needed for a spec is missing or a constitution link is broken, the system shall report it and mark the gap in the output, continuing from the readable remainder; when the router file is missing or unreadable, the system shall fail non-zero and write nothing.
- AC7: While `constitution.enabled` is not `true`, the system shall make `reverse-specs` exit `0` writing nothing, and the system shall never invoke `reverse-specs` automatically as part of a delivery hook.
- AC8: When a fixture removes original specs and code after enriched bootstrap (00134), the system shall generate reverse-specs from the constitution bundle alone such that every generated spec passes `validate_spec.cjs --mode=authoring` with superseded behavior absent.
- AC9: The system shall keep all writes atomic, Node.js standard-library-only, and inside the project root, and `sdw-spec` scanners shall never mistake `reverse-specs/` output for real specifications.

## Target Files
- `skills/sdw-project/scripts/sdw_project.cjs`

## Scope Fence
- **Permitted:** the target files above, plus new files required by the assigned criteria.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00135-us-200-reverse-specs-from-constitution-only.md`); report a needed spec change instead.

## Architectural Guidance
You are implementing the feature "00135-us-200-reverse-specs-from-constitution-only" in turbo mode. Satisfy every acceptance criterion:
- AC1: When `sdw-project reverse-specs` runs, the system shall read only the constitution bundle (router file plus its linked files inside the constitution directory, in split or inline mode) and shall not read original specification files, the spec registry, or product code.
- AC2: The system shall write only under `{areasDir}/reverse-specs` with locally numbered files, shall never overwrite original specifications or `index.specs.md`, shall refuse a non-empty output directory without `--force` leaving existing files untouched, and with `--force` shall replace the whole directory.
- AC3: The system shall generate one reverse-spec per constitution area in router order, plus one project-level architecture spec first when project-level architecture content exists.
- AC4: The system shall generate each reverse-spec as a self-contained current-state specification valid in `sdw-spec` authoring mode, with no references to original spec files and only neutral constitution provenance metadata.
- AC5: The system shall express binding behavior and observable contracts as requirements in generated reverse-specs, and the system shall express the current stack as the replaceable choice recorded by the architecture content.
- AC6: When constitution detail needed for a spec is missing or a constitution link is broken, the system shall report it and mark the gap in the output, continuing from the readable remainder; when the router file is missing or unreadable, the system shall fail non-zero and write nothing.
- AC7: While `constitution.enabled` is not `true`, the system shall make `reverse-specs` exit `0` writing nothing, and the system shall never invoke `reverse-specs` automatically as part of a delivery hook.
- AC8: When a fixture removes original specs and code after enriched bootstrap (00134), the system shall generate reverse-specs from the constitution bundle alone such that every generated spec passes `validate_spec.cjs --mode=authoring` with superseded behavior absent.
- AC9: The system shall keep all writes atomic, Node.js standard-library-only, and inside the project root, and `sdw-spec` scanners shall never mistake `reverse-specs/` output for real specifications.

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

## Evidence Schema (`.sdw/state/00135-us-200-reverse-specs-from-constitution-only/run-1797307925130-00135-us-200-reverse-specs-fro/task-task-turbo.evidence.json`)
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
    "AC6": "<existing project-relative file>::<test name or line>",
    "AC7": "<existing project-relative file>::<test name or line>",
    "AC8": "<existing project-relative file>::<test name or line>",
    "AC9": "<existing project-relative file>::<test name or line>"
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
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1797307925130-00135-us-200-reverse-specs-fro --task task-turbo --evidence .sdw/state/00135-us-200-reverse-specs-from-constitution-only/run-1797307925130-00135-us-200-reverse-specs-fro/task-task-turbo.evidence.json
```
