# Implementation Task Prompt: task-2-impl (00093-sdw-run-sandbox-promote)

## Task Context
- **Task ID:** task-2-impl
- **Task Title:** 00093-sdw-run-sandbox-promote — Workflows, Verification & PR Integration
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00093-sdw-run-sandbox-promote.md
- **Specification Slug:** 00093-sdw-run-sandbox-promote
- **Run ID:** run-1797037340880-00093-sdw-run-sandbox-promote
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00093-sdw-run-sandbox-promote/run-1797037340880-00093-sdw-run-sandbox-promote/task-task-2-impl.evidence.json`

## Description
Implement downstream workflow loops, reviews, and integrations to satisfy test suite without modifying test files.

## Assigned Acceptance Criteria
- AC11: When promotion is eligible, the system shall resolve the corresponding feature branch (`<featurePrefix><specSlug>`) from branching configuration, create it from the configured local work lane or current `HEAD` when absent, check it out, fetch `sdw-sandbox/{runId}` without overwriting a divergent branch of that name, and merge it into the feature branch.
- AC12: If the merge conflicts, then the system shall abort the merge, exit non-zero naming the conflicting files, leave the feature branch at its pre-promote tip, switch the workspace back to its original branch, and keep the sandbox clone untouched.
- AC13: When the merge succeeds, the system shall run the configured verification gates on the feature branch in the real workspace, and if a gate fails then the system shall exit non-zero naming the failed gate, record the promotion as pending evaluation, and not revert the merge automatically.
- AC14: When the merge, real verification gates, post-merge judge, and post-merge review pass, the system shall record the promotion as ship-ready in the sandbox metadata and report (feature branch, pre- and post-merge tips, promote commit, scores, verdicts, gate results), shall keep the clone, shall propose `sandbox clean`, and shall not push or open a pull request.
- AC15: When the merge lands on the feature branch, the system shall evaluate the merged feature-branch result against the specification acceptance criteria with the configured judge, and shall refuse the ship-ready marking when the post-merge score is missing or below threshold.
- AC16: The system shall run delegated code review on the merged feature-branch result, and shall refuse the ship-ready marking when post-merge review is incomplete or records any blocking finding.
- AC17: If the promotion is fully recorded as ship-ready, then the system shall report the existing promotion and exit `0` without merging again; if the promotion is pending evaluation, then the system shall resume evaluation on the feature branch without merging again.
- AC18: The system shall wrap every sandbox-mode dispatch prompt (task, judge, reviewer, fixer, envelope brief) with a fence naming the absolute clone root passed by `--root` as the exclusive write directory and working directory, prohibiting writes outside that fence including the source workspace, OS locations, and linked `node_modules`.
- AC19: If sandbox-mode evidence records a changed path that resolves outside the clone fence (an absolute path outside the root, a `..` traversal, or a path through the linked `node_modules` junction into the real tree), then the system shall reject the evidence with a non-zero exit code naming the escaping path and shall not commit it as a task checkpoint.

## Remaining Acceptance Criteria (do not regress)
Other tasks own these criteria. Do not claim them and do not break them:
- AC1
- AC2
- AC3
- AC4
- AC5
- AC6
- AC7
- AC8
- AC9
- AC10

## Target Files
- `skills/sdw-run/scripts/sandbox.cjs`
- `skills/sdw-run/scripts/sdw_run.cjs`
- `skills/sdw-run/SKILL.md`
- `skills/sdw-run/references/orchestrator_protocol.md`
- `.sdw/directory-structure.md`
- `skills/sdw-spec/scripts/sdw_spec.cjs`
- `.sdw/specs/00093-sdw-run-sandbox-promote.md`
- `.sdw/specs/index.specs.md`
- `.sdw/specs/00029-sdw-orch-sandboxed-execution.md`
- `skills/sdw-config/scripts/sdw_config.cjs`
- `skills/sdw-run/scripts/score_evaluator.cjs`
- `skills/sdw-run/scripts/review_evaluator.cjs`
- `.sdw/state/x.json`

## Scope Fence
- **Permitted:** only production code files (the target files above, plus new production files required by the assigned criteria). All test files are explicitly excluded.
- **Forbidden:** modifying test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*). Test file modifications are strictly prohibited.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00093-sdw-run-sandbox-promote.md`); report a needed spec change instead.

## Dependency Context
Previously accepted tasks this task builds on:
- task-2-test: Added 20 black-box tests in tests/sdw_sandbox.test.cjs strictly asserting 00093 AC11-AC19: feature-branch creation from HEAD and from the configured work lane, merge into an existing feature branch, divergent sdw-sandbox branch halt, conflict abort with original-branch restore, post-merge gate/judge/review refusal states recorded pending-eval with the merge kept, ship-ready metadata and Promotion report with clone kept and sandbox clean proposed, ship-ready idempotency and pending-eval resume without re-merging, fence wrapping of task/judge/reviewer/fixer prompts and dispatch envelopes, and sandbox evidence rejection for traversal, absolute-outside, and node_modules-junction escapes at validation and at task finish with no checkpoint commit. Post-merge evaluation is driven through the existing Step 4/5/7 command-mode contracts with script fixtures; no production code changed and the new tests are intentionally red until the AC11-AC19 implementation lands. — files: tests/sdw_sandbox.test.cjs

## Architectural Guidance
You are implementing Task 2 (Workflows & Integration) for "00093-sdw-run-sandbox-promote". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC11: When promotion is eligible, the system shall resolve the corresponding feature branch (`<featurePrefix><specSlug>`) from branching configuration, create it from the configured local work lane or current `HEAD` when absent, check it out, fetch `sdw-sandbox/{runId}` without overwriting a divergent branch of that name, and merge it into the feature branch.
- AC12: If the merge conflicts, then the system shall abort the merge, exit non-zero naming the conflicting files, leave the feature branch at its pre-promote tip, switch the workspace back to its original branch, and keep the sandbox clone untouched.
- AC13: When the merge succeeds, the system shall run the configured verification gates on the feature branch in the real workspace, and if a gate fails then the system shall exit non-zero naming the failed gate, record the promotion as pending evaluation, and not revert the merge automatically.
- AC14: When the merge, real verification gates, post-merge judge, and post-merge review pass, the system shall record the promotion as ship-ready in the sandbox metadata and report (feature branch, pre- and post-merge tips, promote commit, scores, verdicts, gate results), shall keep the clone, shall propose `sandbox clean`, and shall not push or open a pull request.
- AC15: When the merge lands on the feature branch, the system shall evaluate the merged feature-branch result against the specification acceptance criteria with the configured judge, and shall refuse the ship-ready marking when the post-merge score is missing or below threshold.
- AC16: The system shall run delegated code review on the merged feature-branch result, and shall refuse the ship-ready marking when post-merge review is incomplete or records any blocking finding.
- AC17: If the promotion is fully recorded as ship-ready, then the system shall report the existing promotion and exit `0` without merging again; if the promotion is pending evaluation, then the system shall resume evaluation on the feature branch without merging again.
- AC18: The system shall wrap every sandbox-mode dispatch prompt (task, judge, reviewer, fixer, envelope brief) with a fence naming the absolute clone root passed by `--root` as the exclusive write directory and working directory, prohibiting writes outside that fence including the source workspace, OS locations, and linked `node_modules`.
- AC19: If sandbox-mode evidence records a changed path that resolves outside the clone fence (an absolute path outside the root, a `..` traversal, or a path through the linked `node_modules` junction into the real tree), then the system shall reject the evidence with a non-zero exit code naming the escaping path and shall not commit it as a task checkpoint.

Test Plan:
Unknown or cleaned run id: `sandbox promote --run-id missing` exits non-zero naming `missing`; a cleaned sandbox (clone deleted, metadata kept) is refused the same way.

## Implementation Instructions
Satisfy the existing test suite. Modifying test files is strictly prohibited.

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

## Evidence Schema (`.sdw/state/00093-sdw-run-sandbox-promote/run-1797037340880-00093-sdw-run-sandbox-promote/task-task-2-impl.evidence.json`)
Write this file when the work is done. Fill every field honestly; no field is pre-filled:
```json
{
  "taskId": "task-2-impl",
  "status": "",
  "acIds": [],
  "filesChanged": [],
  "tests": [],
  "summary": ""
}
```
- `status`: `success` when every assigned criterion is met; otherwise `partial`, `failed`, or `blocked`.
- `acIds`: the assigned criteria this task satisfies.
- `filesChanged`: project-relative paths you actually modified or created.
- `tests`: only commands you actually ran, with their real result; `[]` when nothing is testable.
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
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1797037340880-00093-sdw-run-sandbox-promote --task task-2-impl --evidence .sdw/state/00093-sdw-run-sandbox-promote/run-1797037340880-00093-sdw-run-sandbox-promote/task-task-2-impl.evidence.json
```
