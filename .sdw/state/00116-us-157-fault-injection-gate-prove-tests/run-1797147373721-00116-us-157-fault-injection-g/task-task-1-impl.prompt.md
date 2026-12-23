# Implementation Task Prompt: task-1-impl (00116-us-157-fault-injection-gate-prove-tests)

## Task Context
- **Task ID:** task-1-impl
- **Task Title:** 00116-us-157-fault-injection-gate-prove-tests — Core Logic & Foundation
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00116-us-157-fault-injection-gate-prove-tests.md
- **Specification Slug:** 00116-us-157-fault-injection-gate-prove-tests
- **Run ID:** run-1797147373721-00116-us-157-fault-injection-g
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00116-us-157-fault-injection-gate-prove-tests/run-1797147373721-00116-us-157-fault-injection-g/task-task-1-impl.evidence.json`

## Description
Execute implementation to satisfy the test suite for assigned acceptance criteria without modifying test files.

## Assigned Acceptance Criteria
- AC1: The system shall cLI anchor exists with documented exit codes: `0` = all faults detected, `1` = at least one fault undetected, `2` = invalid fault or isolation failure (fail closed, no mutations).
- AC2: The system shall `--json` report carries the per-fault schema above, including `restored: true` with a hash check for every applied fault.
- AC3: The system shall faults are applied only in isolation; a test proves the working tree is byte-identical after detected, undetected, and invalid runs, including with unrelated dirty files present.

## Remaining Acceptance Criteria (do not regress)
Other tasks own these criteria. Do not claim them and do not break them:
- AC4
- AC5
- AC6
- AC7
- AC8
- AC9

## Target Files
- `.sdw/specs/index.specs.md`
- `.sdw/config.json`
- `skills/sdw-run/scripts/fault_injection.cjs`

## Scope Fence
- **Permitted:** only production code files (the target files above, plus new production files required by the assigned criteria). All test files are explicitly excluded.
- **Forbidden:** modifying test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*). Test file modifications are strictly prohibited.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00116-us-157-fault-injection-gate-prove-tests.md`); report a needed spec change instead.

## Dependency Context
Previously accepted tasks this task builds on:
- task-1-test: Authored 9 TDD-red tests asserting AC1 (CLI anchor at skills/sdw-run/scripts/fault_injection.cjs, --help documenting exit 0 all-detected / 1 undetected / 2 invalid fail-closed, exact exit codes for detected, undetected, invalid-fault and malformed-option runs), AC2 (--json per-fault schema id/file/anchor/replacement/testCommand/exitCode/failingTests/detected/restored/durationMs, restored:true with the sha256 hash value present per applied fault, batch summary counts), and AC3 (working-tree snapshot byte-identical plus git status/HEAD unchanged after detected, undetected, and invalid runs with unrelated dirty files). No production code modified. — files: tests/sdw_fault_injection.test.cjs

## Architectural Guidance
You are implementing Task 1 for "00116-us-157-fault-injection-gate-prove-tests". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC1: The system shall cLI anchor exists with documented exit codes: `0` = all faults detected, `1` = at least one fault undetected, `2` = invalid fault or isolation failure (fail closed, no mutations).
- AC2: The system shall `--json` report carries the per-fault schema above, including `restored: true` with a hash check for every applied fault.
- AC3: The system shall faults are applied only in isolation; a test proves the working tree is byte-identical after detected, undetected, and invalid runs, including with unrelated dirty files present.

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

## Evidence Schema (`.sdw/state/00116-us-157-fault-injection-gate-prove-tests/run-1797147373721-00116-us-157-fault-injection-g/task-task-1-impl.evidence.json`)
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
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1797147373721-00116-us-157-fault-injection-g --task task-1-impl --evidence .sdw/state/00116-us-157-fault-injection-gate-prove-tests/run-1797147373721-00116-us-157-fault-injection-g/task-task-1-impl.evidence.json
```
