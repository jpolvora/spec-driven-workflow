# Step 3 Artifact: DAG Plan

- **Specification Slug:** 00190-us-301-fix-sdw-run-generated-task-promp
- **Run ID:** run-1797581501853-00190-us-301-fix-sdw-run-gener
- **Step:** 3 (DAG Generation)
- **Status:** completed
- **Exec Mode:** sequential
- **Fallback Reason:** no-worktrees
- **Generated At:** 2026-12-18T08:11:52.460Z

## Complexity Analysis

- **Level:** standard
- **Acceptance Criteria Count:** 6
- **Detected Touchpoints:** cli, state, vcs, pr, ui

## Task Decomposition

| Task ID | Title | Dependencies | Covered ACs | Target Files |
|---|---|---|---|---|
| task-1-test | 00190-us-301-fix-sdw-run-generated-task-promp — Test Authoring (Core Logic & Foundation) | none | AC1, AC2, AC3 | `tests/sdw_run_evidence_schema.test.cjs`<br>`tests/sdw_run_implementation.test.cjs` |
| task-1-impl | 00190-us-301-fix-sdw-run-generated-task-promp — Core Logic & Foundation | task-1-test | AC1, AC2, AC3 | `skills/sdw-run/SKILL.md`<br>`skills/sdw-run/scripts/implementation_runner.cjs`<br>`skills/sdw-run/scripts/sdw_run.cjs`<br>`skills/sdw-run/references/orchestrator_protocol.md`<br>`skills/sdw-spec/scripts/validate_spec.cjs` |
| task-2-test | 00190-us-301-fix-sdw-run-generated-task-promp — Test Authoring (Workflows & Integration) | task-1-impl | AC4, AC5, AC6 | `tests/sdw_run_evidence_schema.test.cjs`<br>`tests/sdw_run_implementation.test.cjs` |
| task-2-impl | 00190-us-301-fix-sdw-run-generated-task-promp — Workflows & Integration | task-2-test | AC4, AC5, AC6 | `skills/sdw-run/SKILL.md`<br>`skills/sdw-run/scripts/implementation_runner.cjs`<br>`skills/sdw-run/scripts/sdw_run.cjs`<br>`skills/sdw-run/references/orchestrator_protocol.md`<br>`skills/sdw-spec/scripts/validate_spec.cjs` |

## Exact Files Coverage

n/a: no Exact files declared

## Task Context Prompts

### Context Prompt: `00190-task-1-test` — 00190-us-301-fix-sdw-run-generated-task-promp — Test Authoring (Core Logic & Foundation)

```markdown
You are authoring tests for Task 1 of "00190-us-301-fix-sdw-run-generated-task-promp". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: The system shall not instruct a subagent-mode worker to run `task finish` in its generated prompt; the prompt shall state that the parent/host submits `task finish` from the evidence path after the worker report.
- AC2: The system shall render command-mode prompt submission instructions matching the audited command-mode contract, with the owning submitter named explicitly.
- AC3: The system shall keep generated prompts internally consistent: the Report Contract and the terminal submission section shall name the same submitter and the same next action.

Architectural Approach:
Generated task prompts shall agree with the dispatch mode they were rendered for: in subagent mode the prompt shall not instruct the worker to run `task finish`; the host owns submission. The prompt must be internally consistent and executable exactly as written without a parent override.

Test Plan:
Worker follows a subagent prompt that still contains a runnable finish command: mitigated by AC1; the regression test asserts the command's absence from worker-addressed sections.
```

### Context Prompt: `00190-task-1-impl` — 00190-us-301-fix-sdw-run-generated-task-promp — Core Logic & Foundation

```markdown
You are implementing Task 1 for "00190-us-301-fix-sdw-run-generated-task-promp". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC1: The system shall not instruct a subagent-mode worker to run `task finish` in its generated prompt; the prompt shall state that the parent/host submits `task finish` from the evidence path after the worker report.
- AC2: The system shall render command-mode prompt submission instructions matching the audited command-mode contract, with the owning submitter named explicitly.
- AC3: The system shall keep generated prompts internally consistent: the Report Contract and the terminal submission section shall name the same submitter and the same next action.

Architectural Approach:
Generated task prompts shall agree with the dispatch mode they were rendered for: in subagent mode the prompt shall not instruct the worker to run `task finish`; the host owns submission. The prompt must be internally consistent and executable exactly as written without a parent override.

Test Plan:
Worker follows a subagent prompt that still contains a runnable finish command: mitigated by AC1; the regression test asserts the command's absence from worker-addressed sections.
```

### Context Prompt: `00190-task-2-test` — 00190-us-301-fix-sdw-run-generated-task-promp — Test Authoring (Workflows & Integration)

```markdown
You are authoring tests for Task 2 of "00190-us-301-fix-sdw-run-generated-task-promp". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC4: When a subagent worker writes evidence and reports, the host-submitted `task finish` shall accept and checkpoint exactly once, as today.
- AC5: The system shall keep prompt rendering deterministic per mode, and prompt-hash pin tests shall pass with pins updated only where the ownership wording intentionally changed.
- AC6: The system shall pass the full `npm test` suite on Node 22.

Architectural Approach:
Generated task prompts shall agree with the dispatch mode they were rendered for: in subagent mode the prompt shall not instruct the worker to run `task finish`; the host owns submission. The prompt must be internally consistent and executable exactly as written without a parent override.

Test Plan:
Worker follows a subagent prompt that still contains a runnable finish command: mitigated by AC1; the regression test asserts the command's absence from worker-addressed sections.
```

### Context Prompt: `00190-task-2-impl` — 00190-us-301-fix-sdw-run-generated-task-promp — Workflows & Integration

```markdown
You are implementing Task 2 for "00190-us-301-fix-sdw-run-generated-task-promp". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC4: When a subagent worker writes evidence and reports, the host-submitted `task finish` shall accept and checkpoint exactly once, as today.
- AC5: The system shall keep prompt rendering deterministic per mode, and prompt-hash pin tests shall pass with pins updated only where the ownership wording intentionally changed.
- AC6: The system shall pass the full `npm test` suite on Node 22.

Architectural Approach:
Generated task prompts shall agree with the dispatch mode they were rendered for: in subagent mode the prompt shall not instruct the worker to run `task finish`; the host owns submission. The prompt must be internally consistent and executable exactly as written without a parent override.

Test Plan:
Worker follows a subagent prompt that still contains a runnable finish command: mitigated by AC1; the regression test asserts the command's absence from worker-addressed sections.
```

