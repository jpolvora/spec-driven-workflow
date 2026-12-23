# Implementation Task Prompt: task-2-test (00105-us-141-improve-spec-brief-quality-so-im)

## Task Context
- **Task ID:** task-2-test
- **Task Title:** 00105-us-141-improve-spec-brief-quality-so-im — Test Authoring (Workflows & Integration)
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00105-us-141-improve-spec-brief-quality-so-im.md
- **Specification Slug:** 00105-us-141-improve-spec-brief-quality-so-im
- **Run ID:** run-1797144572895-00105-us-141-improve-spec-brie
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00105-us-141-improve-spec-brief-quality-so-im/run-1797144572895-00105-us-141-improve-spec-brie/task-task-2-test.evidence.json`

## Description
Write failing tests strictly asserting assigned acceptance criteria without modifying production code.

## Assigned Acceptance Criteria
- AC4: The system shall embed a post-fix producer/consumer re-audit requirement in fixer briefs, with regression tests per finding.
- AC5: The retro candidate contract shall carry optional invariant/consumer hints that `sdw-spec import` lifts into the enriched section.
- AC6: The system shall describe the new section and brief requirements consistently in `spec_standard.md`, `orchestrator_protocol.md`, and affected `SKILL.md` files, updating `FEATURES.md` when behavior changes.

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
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00105-us-141-improve-spec-brief-quality-so-im.md`); report a needed spec change instead.

## Dependency Context
Previously accepted tasks this task builds on:
- task-1-impl: AC1 adds the authoring-mode Invariants & Edge Cases gate in validate_spec.cjs (missing/empty/bare-n/a/partial-topic sections rejected, n/a because <reason> allowed, local and compat exempt, scoped to draft/awaiting imported specs whose Description/ACs signal persisted state, shared files, or cross-skill contracts so approved/implemented history such as this spec itself is not retroactively invalidated) and scaffolds the section on import in spec_creator.cjs; AC2/AC3 embed the mandatory invariant sweep with evidence-summary listing and adversarial test-author requirements in implementation_runner.cjs briefs, documented in spec_standard.md and FEATURES.md. Invariants considered: imported-spec authoring gate topics (producers, consumers, ordering keys, legacy data, multi-attempt/failure-after-success), n/a-with-reason allowance, import scaffold passing authoring validation, unconditional sweep when testing features are disabled, and pinned exact fallback assertions; sibling writers checked: validate_spec consumers spec_index.cjs and spec_sync.cjs (registry PASS/FAIL), sdw_doctor canonical corpus validation, sdw_run Step 1 authoring validation, spec_creator import synthesis, and implementation_runner prompt consumers in sdw_spec/sdw_enable_testing_features/sdw_sandbox/my_test suites, which drove the draft/applicability scoping that keeps canonical and pipe-title fixtures valid without editing tests. — files: FEATURES.md, skills/sdw-run/scripts/implementation_runner.cjs, skills/sdw-spec/references/spec_standard.md, skills/sdw-spec/scripts/spec_creator.cjs, skills/sdw-spec/scripts/validate_spec.cjs

## Architectural Guidance
You are authoring tests for Task 2 of "00105-us-141-improve-spec-brief-quality-so-im". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC4: The system shall embed a post-fix producer/consumer re-audit requirement in fixer briefs, with regression tests per finding.
- AC5: The retro candidate contract shall carry optional invariant/consumer hints that `sdw-spec import` lifts into the enriched section.
- AC6: The system shall describe the new section and brief requirements consistently in `spec_standard.md`, `orchestrator_protocol.md`, and affected `SKILL.md` files, updating `FEATURES.md` when behavior changes.

Architectural Approach:
Establish deterministic architectural standards, test criteria, and automated verification boundaries for Improve spec/brief quality so implementation passes review in 1-2 rounds: invariant-rich specs, implementer sweep, adversarial tests, fixer re-audit.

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

## Evidence Schema (`.sdw/state/00105-us-141-improve-spec-brief-quality-so-im/run-1797144572895-00105-us-141-improve-spec-brie/task-task-2-test.evidence.json`)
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
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1797144572895-00105-us-141-improve-spec-brie --task task-2-test --evidence .sdw/state/00105-us-141-improve-spec-brief-quality-so-im/run-1797144572895-00105-us-141-improve-spec-brie/task-task-2-test.evidence.json
```
