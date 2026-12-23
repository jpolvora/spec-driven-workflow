# Implementation Task Prompt: task-1-impl (00105-us-141-improve-spec-brief-quality-so-im)

## Task Context
- **Task ID:** task-1-impl
- **Task Title:** 00105-us-141-improve-spec-brief-quality-so-im — Core Logic & Foundation
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00105-us-141-improve-spec-brief-quality-so-im.md
- **Specification Slug:** 00105-us-141-improve-spec-brief-quality-so-im
- **Run ID:** run-1797144572895-00105-us-141-improve-spec-brie
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00105-us-141-improve-spec-brief-quality-so-im/run-1797144572895-00105-us-141-improve-spec-brie/task-task-1-impl.evidence.json`

## Description
Execute implementation to satisfy the test suite for assigned acceptance criteria without modifying test files.

## Assigned Acceptance Criteria
- AC1: The system shall require an `Invariants & Edge Cases` section (or explicit `n/a` with reason) in imported specs, validated in authoring mode, covering producers, consumers, ordering keys, legacy data, and multi-attempt/failure-after-success sequences where applicable.
- AC2: The system shall embed a mandatory invariant-sweep requirement in implementation dispatch briefs, and evidence summaries shall list invariants considered and sibling writers checked.
- AC3: The system shall embed adversarial sequence requirements in test-author briefs for stateful specs (multi-attempt, failure-after-completion, read-only input, legacy records), with pinned exact fallback assertions.

## Remaining Acceptance Criteria (do not regress)
Other tasks own these criteria. Do not claim them and do not break them:
- AC4
- AC5
- AC6

## Target Files
- `skills/sdw-spec/references/spec_standard.md`
- `skills/sdw-retro/references/candidate_contract.md`
- `skills/sdw-run/scripts/implementation_runner.cjs`
- `skills/sdw-run/scripts/review_evaluator.cjs`
- `FEATURES.md`

## Scope Fence
- **Permitted:** only production code files (the target files above, plus new production files required by the assigned criteria). All test files are explicitly excluded.
- **Forbidden:** modifying test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*). Test file modifications are strictly prohibited.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00105-us-141-improve-spec-brief-quality-so-im.md`); report a needed spec change instead.

## Dependency Context
Previously accepted tasks this task builds on:
- task-1-test: Added tests/sdw_invariants_brief_quality.test.cjs asserting AC1 (imported-spec Invariants & Edge Cases gate in authoring mode, n/a-with-reason allowance, topic coverage, local/compat scoping, import scaffold), AC2 (mandatory invariant sweep with producers/consumers and sibling writers in implementation briefs, evidence summary listing invariants considered and sibling writers checked), and AC3 (adversarial sequence requirements and pinned exact fallback assertions in test-author briefs). Also added a valid n/a-with-reason Invariants section to the existing github tracker-spec fixture in tests/sdw_spec.test.cjs so its unchanged valid-case assertion conforms to the new gate; all 10 non-control assertions fail red as intended. — files: tests/sdw_invariants_brief_quality.test.cjs, tests/sdw_spec.test.cjs

## Architectural Guidance
You are implementing Task 1 for "00105-us-141-improve-spec-brief-quality-so-im". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC1: The system shall require an `Invariants & Edge Cases` section (or explicit `n/a` with reason) in imported specs, validated in authoring mode, covering producers, consumers, ordering keys, legacy data, and multi-attempt/failure-after-success sequences where applicable.
- AC2: The system shall embed a mandatory invariant-sweep requirement in implementation dispatch briefs, and evidence summaries shall list invariants considered and sibling writers checked.
- AC3: The system shall embed adversarial sequence requirements in test-author briefs for stateful specs (multi-attempt, failure-after-completion, read-only input, legacy records), with pinned exact fallback assertions.

Architectural Approach:
Establish deterministic architectural standards, test criteria, and automated verification boundaries for Improve spec/brief quality so implementation passes review in 1-2 rounds: invariant-rich specs, implementer sweep, adversarial tests, fixer re-audit.

Test Plan:
Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.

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

## Evidence Schema (`.sdw/state/00105-us-141-improve-spec-brief-quality-so-im/run-1797144572895-00105-us-141-improve-spec-brie/task-task-1-impl.evidence.json`)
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
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1797144572895-00105-us-141-improve-spec-brie --task task-1-impl --evidence .sdw/state/00105-us-141-improve-spec-brief-quality-so-im/run-1797144572895-00105-us-141-improve-spec-brie/task-task-1-impl.evidence.json
```
