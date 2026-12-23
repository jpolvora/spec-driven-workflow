# Implementation Task Prompt: task-2-test (00113-us-153-sdw-batch-guarantee-next-run-rel)

## Task Context
- **Task ID:** task-2-test
- **Task Title:** 00113-us-153-sdw-batch-guarantee-next-run-rel — Test Authoring (Workflows & Integration)
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00113-us-153-sdw-batch-guarantee-next-run-rel.md
- **Specification Slug:** 00113-us-153-sdw-batch-guarantee-next-run-rel
- **Run ID:** run-1797151702876-00113-us-153-sdw-batch-guarant
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00113-us-153-sdw-batch-guarantee-next-run-rel/run-1797151702876-00113-us-153-sdw-batch-guarant/task-task-2-test.evidence.json`

## Description
Write failing tests strictly asserting assigned acceptance criteria without modifying production code.

## Assigned Acceptance Criteria
- AC4: The system shall emit no notice when the harness surface is unchanged between items.
- AC5: The system shall pass the full test suite (`npm test` on Node 22), with tests covering changed-harness notice/record, unchanged silence, and a harness-changing fake item followed by a normal item.

## Remaining Acceptance Criteria (do not regress)
Other tasks own these criteria. Do not claim them and do not break them:
- AC1
- AC2
- AC3

## Target Files
- Test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*).

## Scope Fence
- **Permitted:** only test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*).
- **Forbidden:** modifying production code files. All non-test files are strictly prohibited.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00113-us-153-sdw-batch-guarantee-next-run-rel.md`); report a needed spec change instead.

## Dependency Context
Previously accepted tasks this task builds on:
- task-1-impl: batch_queue now records a per-delegation harnessDigest (SHA-256 of HEAD tree/blob ids for skills/, .agents/skills/, AGENTS.md; exact null when no HEAD) plus harnessHead on the manifest item before delegation, detects changes against the most recent prior delegated item only when it completed, prints the exact '[sdw-batch] Harness changed by <slug>: reload before next delegation: <files>' notice, and records harnessReload {previousSlug, changedFiles, atHead} on the next item and in its _invoke/invokeOrchestrator handoff (--harness-reload JSON); cmdRun normalizes that record into state.harnessReload (preserved on resume) and artifact_writer renders it in the Step 2 artifact, and both protocols state the host-driven re-read obligation. Invariants/sibling writers checked by grep and code inspection: no prior production producers/consumers of harnessDigest/harnessReload existed (tests/spec only); manifest sibling writers (createManifest deliberately sets no digest so legacy items stay undefined without fabrication, completed-skip, awaiting_merge reconcile, registry already_implemented skip, prior-completed reconcile which never delegates, pause/resume via paused state, retro follow-up appends, finishFailure) were all traced so detection fires exactly once per crossing, failed predecessors silently rebaseline, resumed items keep their record verbatim (gate: harnessDigest !== undefined), and legacy/non-git fallbacks (undefined/null) never notice; run-state sibling writers (createRunState/restore branch in cmdRun, cmdResume spreading options into cmdRun, updateStepState load/save round-trips) preserve the new field, and writeStep2Artifact is the only Step 2 writer; differential over the fixture commits in the focused suite: alpha changed 2 files and exactly 1 (skills/example/harness.cjs) classified as harness-changed while src/feature.txt was excluded, and the full suite diff was 0 failures (1125 pass, 1 skipped); memo CLI was absent from PATH in this worker shell (command not found), so vault recall was unavailable and work proceeded on repo evidence per AGENTS fallback. — files: skills/sdw-batch/scripts/batch_queue.cjs, skills/sdw-batch/references/batch_protocol.md, skills/sdw-run/scripts/sdw_run.cjs, skills/sdw-run/scripts/artifact_writer.cjs, skills/sdw-run/references/orchestrator_protocol.md

## Architectural Guidance
You are authoring tests for Task 2 of "00113-us-153-sdw-batch-guarantee-next-run-rel". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC4: The system shall emit no notice when the harness surface is unchanged between items.
- AC5: The system shall pass the full test suite (`npm test` on Node 22), with tests covering changed-harness notice/record, unchanged silence, and a harness-changing fake item followed by a normal item.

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

## Evidence Schema (`.sdw/state/00113-us-153-sdw-batch-guarantee-next-run-rel/run-1797151702876-00113-us-153-sdw-batch-guarant/task-task-2-test.evidence.json`)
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
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1797151702876-00113-us-153-sdw-batch-guarant --task task-2-test --evidence .sdw/state/00113-us-153-sdw-batch-guarantee-next-run-rel/run-1797151702876-00113-us-153-sdw-batch-guarant/task-task-2-test.evidence.json
```
