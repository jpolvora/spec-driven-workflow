# Step 3 Artifact: DAG Plan

- **Specification Slug:** 00094-fix-sdw-run-dispatch-envelopes-hide-reso
- **Run ID:** run-1797033867839-00094-fix-sdw-run-dispatch-env
- **Step:** 3 (DAG Generation)
- **Status:** completed
- **Generated At:** 2026-12-12T00:04:28.639Z

## Complexity Analysis

- **Level:** complex
- **Acceptance Criteria Count:** 8
- **Detected Touchpoints:** cli, state, vcs, pr, ui

## Task Decomposition

| Task ID | Title | Dependencies | Covered ACs | Target Files |
|---|---|---|---|---|
| task-1-test | 00094-fix-sdw-run-dispatch-envelopes-hide-reso — Test Authoring (Core Logic & Foundation) | none | AC1, AC2, AC3, AC4 | inferred |
| task-1-impl | 00094-fix-sdw-run-dispatch-envelopes-hide-reso — Core Logic & Foundation | task-1-test | AC1, AC2, AC3, AC4 | `skills/sdw-run/scripts/sdw_run.cjs`<br>`skills/sdw-run/scripts/score_evaluator.cjs`<br>`skills/sdw-run/scripts/review_evaluator.cjs`<br>`skills/sdw-run/scripts/harness_adapters.cjs`<br>`skills/sdw-run/references/orchestrator_protocol.md`<br>`.sdw/sandbox/run-00083-llm-sandbox1/report.md` |
| task-2-test | 00094-fix-sdw-run-dispatch-envelopes-hide-reso — Test Authoring (Workflows & Integration) | task-1-impl | AC5, AC6, AC7, AC8 | inferred |
| task-2-impl | 00094-fix-sdw-run-dispatch-envelopes-hide-reso — Workflows, Verification & PR Integration | task-2-test | AC5, AC6, AC7, AC8 | `skills/sdw-run/scripts/sdw_run.cjs`<br>`skills/sdw-run/scripts/score_evaluator.cjs`<br>`skills/sdw-run/scripts/review_evaluator.cjs`<br>`skills/sdw-run/scripts/harness_adapters.cjs`<br>`skills/sdw-run/references/orchestrator_protocol.md`<br>`.sdw/sandbox/run-00083-llm-sandbox1/report.md` |

## Task Context Prompts

### Context Prompt: `task-1-test` — 00094-fix-sdw-run-dispatch-envelopes-hide-reso — Test Authoring (Core Logic & Foundation)

```markdown
You are authoring tests for Task 1 (Core Logic) of "00094-fix-sdw-run-dispatch-envelopes-hide-reso". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: When a task dispatch envelope is printed without `--json`, the system shall display the harness adapter name, the resolved model, the resolved effort, and the harness command or instruction for the dispatched task.
- AC2: When `dispatchNextTask` dispatches a task, the system shall persist the harness adapter name, resolved model, and resolved effort on the dispatched task record in the run state.
- AC3: The system shall include the resolved model in the `subagentBrief` for every task dispatch and resume redispatch, instructing the orchestrator to use that model for a concrete model value and to inherit the current host model when the resolved model is `current`.
- AC4: The system shall include the resolved effort in the `subagentBrief` and in the printed judge, reviewer, and fixer spawn instructions, so the orchestrator can apply it where the host harness supports an effort or variant parameter.

Architectural Approach:
Make every dispatch self-describing: the printed brief, the persisted run state, and every emitted follow-up command show the resolved harness, model, and effort and target the correct root, so `llmConfig` honoring is auditable from the run artifacts alone in any harness and in sandbox or normal mode.

Test Plan:
Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
```

### Context Prompt: `task-1-impl` — 00094-fix-sdw-run-dispatch-envelopes-hide-reso — Core Logic & Foundation

```markdown
You are implementing Task 1 (Core Logic) for "00094-fix-sdw-run-dispatch-envelopes-hide-reso". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC1: When a task dispatch envelope is printed without `--json`, the system shall display the harness adapter name, the resolved model, the resolved effort, and the harness command or instruction for the dispatched task.
- AC2: When `dispatchNextTask` dispatches a task, the system shall persist the harness adapter name, resolved model, and resolved effort on the dispatched task record in the run state.
- AC3: The system shall include the resolved model in the `subagentBrief` for every task dispatch and resume redispatch, instructing the orchestrator to use that model for a concrete model value and to inherit the current host model when the resolved model is `current`.
- AC4: The system shall include the resolved effort in the `subagentBrief` and in the printed judge, reviewer, and fixer spawn instructions, so the orchestrator can apply it where the host harness supports an effort or variant parameter.

Architectural Approach:
Make every dispatch self-describing: the printed brief, the persisted run state, and every emitted follow-up command show the resolved harness, model, and effort and target the correct root, so `llmConfig` honoring is auditable from the run artifacts alone in any harness and in sandbox or normal mode.
```

### Context Prompt: `task-2-test` — 00094-fix-sdw-run-dispatch-envelopes-hide-reso — Test Authoring (Workflows & Integration)

```markdown
You are authoring tests for Task 2 (Workflows & Integration) of "00094-fix-sdw-run-dispatch-envelopes-hide-reso". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC5: While a run executes in a sandbox clone, the system shall include `--root "<clonePath>"` in every follow-up command emitted in envelopes and printed instructions, including `score submit`, `review submit`, and `review fix-finish`.
- AC6: While a run does not execute in a sandbox clone, the system shall omit `--root` from emitted follow-up commands.
- AC7: If the harness payload for a dispatch carries no resolved model or no command, then the system shall omit the corresponding printed line instead of printing an empty or fabricated value.
- AC8: The sdw-run test suites shall cover printed model/effort visibility, persisted dispatch fields, `subagentBrief` model instruction, and sandbox `--root` presence on judge, review, and fix commands with non-sandbox omission, and the full `npm test` suite shall pass.

Test Plan:
Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
```

### Context Prompt: `task-2-impl` — 00094-fix-sdw-run-dispatch-envelopes-hide-reso — Workflows, Verification & PR Integration

```markdown
You are implementing Task 2 (Workflows & Integration) for "00094-fix-sdw-run-dispatch-envelopes-hide-reso". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC5: While a run executes in a sandbox clone, the system shall include `--root "<clonePath>"` in every follow-up command emitted in envelopes and printed instructions, including `score submit`, `review submit`, and `review fix-finish`.
- AC6: While a run does not execute in a sandbox clone, the system shall omit `--root` from emitted follow-up commands.
- AC7: If the harness payload for a dispatch carries no resolved model or no command, then the system shall omit the corresponding printed line instead of printing an empty or fabricated value.
- AC8: The sdw-run test suites shall cover printed model/effort visibility, persisted dispatch fields, `subagentBrief` model instruction, and sandbox `--root` presence on judge, review, and fix commands with non-sandbox omission, and the full `npm test` suite shall pass.

Test Plan:
Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
```

