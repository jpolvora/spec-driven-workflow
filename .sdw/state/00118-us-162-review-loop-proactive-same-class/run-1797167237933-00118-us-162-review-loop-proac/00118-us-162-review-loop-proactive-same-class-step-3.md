# Step 3 Artifact: DAG Plan

- **Specification Slug:** 00118-us-162-review-loop-proactive-same-class
- **Run ID:** run-1797167237933-00118-us-162-review-loop-proac
- **Step:** 3 (DAG Generation)
- **Status:** completed
- **Generated At:** 2026-12-13T13:07:18.753Z

## Complexity Analysis

- **Level:** standard
- **Acceptance Criteria Count:** 5
- **Detected Touchpoints:** cli, state, vcs, pr, ui

## Task Decomposition

| Task ID | Title | Dependencies | Covered ACs | Target Files |
|---|---|---|---|---|
| task-1-test | 00118-us-162-review-loop-proactive-same-class — Test Authoring (Core Logic & Foundation) | none | AC1, AC2, AC3 | inferred |
| task-1-impl | 00118-us-162-review-loop-proactive-same-class — Core Logic & Foundation | task-1-test | AC1, AC2, AC3 | `skills/sdw-run/scripts/fault_injection.cjs`<br>`.github/agentic-code-reviewers-prompt.md`<br>`skills/sdw-run/scripts/review_evaluator.cjs`<br>`skills/sdw-ship-pr/references/ship_protocol.md`<br>`skills/sdw-run/references/orchestrator_protocol.md` |
| task-2-test | 00118-us-162-review-loop-proactive-same-class — Test Authoring (Workflows & Integration) | task-1-impl | AC4, AC5 | inferred |
| task-2-impl | 00118-us-162-review-loop-proactive-same-class — Workflows & Integration | task-2-test | AC4, AC5 | `skills/sdw-run/scripts/fault_injection.cjs`<br>`.github/agentic-code-reviewers-prompt.md`<br>`skills/sdw-run/scripts/review_evaluator.cjs`<br>`skills/sdw-ship-pr/references/ship_protocol.md`<br>`skills/sdw-run/references/orchestrator_protocol.md` |

## Task Context Prompts

### Context Prompt: `task-1-test` — 00118-us-162-review-loop-proactive-same-class — Test Authoring (Core Logic & Foundation)

```markdown
You are authoring tests for Task 1 of "00118-us-162-review-loop-proactive-same-class". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: The system shall embed the same-class sweep instruction in Step 7 fixer prompts, requiring a shapes-considered list in fix evidence summaries.
- AC2: The system shall embed the sweep instruction in `sdw-ship-pr` PR-thread fixer guidance (`ship_protocol.md`), with the same bounded scope.
- AC3: The system shall embed the defect-class/sibling-shapes instruction in reviewer prompt generation for Step 7 and the CI review prompt guidance shipped in `.github/agentic-code-reviewers-prompt.md` (or record why the CI prompt is runner-owned and out of scope here).

Architectural Approach:
Establish deterministic architectural standards, test criteria, and automated verification boundaries for Review loop: proactive same-class sweep in fixer prompts + defect-class hint in reviewer prompts (prompt/protocol only).

Test Plan:
Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
```

### Context Prompt: `task-1-impl` — 00118-us-162-review-loop-proactive-same-class — Core Logic & Foundation

```markdown
You are implementing Task 1 for "00118-us-162-review-loop-proactive-same-class". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC1: The system shall embed the same-class sweep instruction in Step 7 fixer prompts, requiring a shapes-considered list in fix evidence summaries.
- AC2: The system shall embed the sweep instruction in `sdw-ship-pr` PR-thread fixer guidance (`ship_protocol.md`), with the same bounded scope.
- AC3: The system shall embed the defect-class/sibling-shapes instruction in reviewer prompt generation for Step 7 and the CI review prompt guidance shipped in `.github/agentic-code-reviewers-prompt.md` (or record why the CI prompt is runner-owned and out of scope here).

Architectural Approach:
Establish deterministic architectural standards, test criteria, and automated verification boundaries for Review loop: proactive same-class sweep in fixer prompts + defect-class hint in reviewer prompts (prompt/protocol only).

Test Plan:
Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
```

### Context Prompt: `task-2-test` — 00118-us-162-review-loop-proactive-same-class — Test Authoring (Workflows & Integration)

```markdown
You are authoring tests for Task 2 of "00118-us-162-review-loop-proactive-same-class". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC4: The system shall keep sweep fixes fence-bound, with regression tests for in-fence gaps, summary notes only for out-of-fence suspicions, and no new config keys, CLI surface, or scoring changes.
- AC5: The system shall pass the full test suite (`npm test` on Node 22), with tests asserting the sweep wording exists in generated fixer/reviewer prompts and protocol docs.

Architectural Approach:
Establish deterministic architectural standards, test criteria, and automated verification boundaries for Review loop: proactive same-class sweep in fixer prompts + defect-class hint in reviewer prompts (prompt/protocol only).

Test Plan:
Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
```

### Context Prompt: `task-2-impl` — 00118-us-162-review-loop-proactive-same-class — Workflows & Integration

```markdown
You are implementing Task 2 for "00118-us-162-review-loop-proactive-same-class". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC4: The system shall keep sweep fixes fence-bound, with regression tests for in-fence gaps, summary notes only for out-of-fence suspicions, and no new config keys, CLI surface, or scoring changes.
- AC5: The system shall pass the full test suite (`npm test` on Node 22), with tests asserting the sweep wording exists in generated fixer/reviewer prompts and protocol docs.

Architectural Approach:
Establish deterministic architectural standards, test criteria, and automated verification boundaries for Review loop: proactive same-class sweep in fixer prompts + defect-class hint in reviewer prompts (prompt/protocol only).

Test Plan:
Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
```

