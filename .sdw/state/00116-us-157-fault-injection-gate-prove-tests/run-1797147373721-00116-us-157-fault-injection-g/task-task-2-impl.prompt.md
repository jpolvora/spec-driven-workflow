# Implementation Task Prompt: task-2-impl (00116-us-157-fault-injection-gate-prove-tests)

## Task Context
- **Task ID:** task-2-impl
- **Task Title:** 00116-us-157-fault-injection-gate-prove-tests — Workflows & Integration
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00116-us-157-fault-injection-gate-prove-tests.md
- **Specification Slug:** 00116-us-157-fault-injection-gate-prove-tests
- **Run ID:** run-1797147373721-00116-us-157-fault-injection-g
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00116-us-157-fault-injection-gate-prove-tests/run-1797147373721-00116-us-157-fault-injection-g/task-task-2-impl.evidence.json`

## Description
Execute implementation to satisfy the test suite for assigned acceptance criteria without modifying test files.

## Assigned Acceptance Criteria
- AC4: The system shall a fault whose anchor is absent or ambiguous changes no file and exits `2`.
- AC5: The system shall an undetected fault (seeded in a fixture where tests genuinely cannot catch it) exits `1` and names the requirement as unverified in the report/console.
- AC6: The system shall at least 4 seeded faults in this repo's dogfood catalog are each proven `detected` by the existing test suite.

## Remaining Acceptance Criteria (do not regress)
Other tasks own these criteria. Do not claim them and do not break them:
- AC1
- AC2
- AC3
- AC7
- AC8
- AC9

## Target Files
- `skills/sdw-rules/scripts/sdw_rules.cjs`
- `.sdw/config.schema.json`
- `.sdw/directory-structure.md`

## Scope Fence
- **Permitted:** only production code files (the target files above, plus new production files required by the assigned criteria). All test files are explicitly excluded.
- **Forbidden:** modifying test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*). Test file modifications are strictly prohibited.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00116-us-157-fault-injection-gate-prove-tests.md`); report a needed spec change instead.

## Dependency Context
Previously accepted tasks this task builds on:
- task-2-test: Authored 6 tests in tests/sdw_fault_injection_workflows.test.cjs asserting AC4 (absent and ambiguous anchors exit exactly 2, invalid, no file byte changed), AC5 (undetected faults exit 1 and name the requirement as unverified in both --json report and console, including the non-zero-exit-without-named-failure edge), and AC6 (repo dogfood catalog at .sdw/faults.json carries at least 4 distinct faults with exactly-once anchors, each proven detected with restored=true and named failing tests by the existing suite, guarded against nested-suite recursion via SDW_FAULT_INJECTION_DOGFOOD). AC6 is red only because .sdw/faults.json is not created yet (impl-task obligation); a temp prototype catalog of 4 real faults proved the contract satisfiable end to end. No production code modified. — files: tests/sdw_fault_injection_workflows.test.cjs

## Architectural Guidance
You are implementing Task 2 for "00116-us-157-fault-injection-gate-prove-tests". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC4: The system shall a fault whose anchor is absent or ambiguous changes no file and exits `2`.
- AC5: The system shall an undetected fault (seeded in a fixture where tests genuinely cannot catch it) exits `1` and names the requirement as unverified in the report/console.
- AC6: The system shall at least 4 seeded faults in this repo's dogfood catalog are each proven `detected` by the existing test suite.

Architectural Approach:
Establish deterministic architectural standards, test criteria, and automated verification boundaries for Fault injection gate: prove tests can fail for the right reason (lean successor to archived spec 00018).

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

## Evidence Schema (`.sdw/state/00116-us-157-fault-injection-gate-prove-tests/run-1797147373721-00116-us-157-fault-injection-g/task-task-2-impl.evidence.json`)
Write this file when the work is done. Fill every field honestly; no field is pre-filled:
```json
{
  "taskId": "task-2-impl",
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
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1797147373721-00116-us-157-fault-injection-g --task task-2-impl --evidence .sdw/state/00116-us-157-fault-injection-gate-prove-tests/run-1797147373721-00116-us-157-fault-injection-g/task-task-2-impl.evidence.json
```
