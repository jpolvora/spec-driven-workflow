# Step 3 Artifact: DAG Plan

- **Specification Slug:** 00191-us-307-fix-sdw-run-command-mode-prompt
- **Run ID:** run-1797614276089-00191-us-307-fix-sdw-run-comma
- **Step:** 3 (DAG Generation)
- **Status:** completed
- **Exec Mode:** sequential
- **Fallback Reason:** no-worktrees
- **Generated At:** 2026-12-18T17:18:09.296Z

## Complexity Analysis

- **Level:** low
- **Acceptance Criteria Count:** 4
- **Detected Touchpoints:** cli, state, vcs, pr, ui

## Task Decomposition

| Task ID | Title | Dependencies | Covered ACs | Target Files |
|---|---|---|---|---|
| task-1-test | Author Tests for 00191-us-307-fix-sdw-run-command-mode-prompt | none | AC1, AC2, AC3, AC4 | `tests/sdw_run_implementation.test.cjs`<br>`tests/sdw_run_prompt_templates.test.cjs`<br>`tests/sdw_run_evidence_schema.test.cjs` |
| task-1-impl | Implement 00191-us-307-fix-sdw-run-command-mode-prompt | task-1-test | AC1, AC2, AC3, AC4 | `skills/sdw-run/scripts/implementation_runner.cjs`<br>`skills/sdw-run/templates/report-contract.md`<br>`skills/sdw-run/scripts/sdw_run.cjs`<br>`skills/sdw-spec/scripts/validate_spec.cjs` |

## Exact Files Coverage

n/a: no Exact files declared

## Task Context Prompts

### Context Prompt: `00191-task-1-test` — Author Tests for 00191-us-307-fix-sdw-run-command-mode-prompt

```markdown
You are authoring tests for the feature "00191-us-307-fix-sdw-run-command-mode-prompt". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: When the report contract text lacks an expected command-mode anchor, the rewrite helper shall throw an error naming each missing anchor instead of returning partially rewritten text.
- AC2: When both anchors are present, the helper shall return text with `Reply to the CLI` and `the CLI will abandon` wording that matches the current command-mode prompt byte-for-byte.
- AC3: The system shall keep subagent-mode and legacy no-mode prompt rendering unchanged, with golden prompt hash pins passing unmodified.
- AC4: The full `npm test` suite shall pass on Node 22.

Architectural Approach:
Command-mode task prompts keep their mode-accurate Report Contract wording even if the shared report-contract template prose changes: a missing rewrite anchor stops rendering with an error instead of silently producing a subagent-worded prompt for a command-mode worker.

Test Plan:
Template prose edited without updating anchors: rendering throws naming the missing anchor (AC1) rather than emitting a parent-worded command prompt.
```

### Context Prompt: `00191-task-1-impl` — Implement 00191-us-307-fix-sdw-run-command-mode-prompt

```markdown
You are implementing the feature "00191-us-307-fix-sdw-run-command-mode-prompt". Satisfy the existing test suite for the following acceptance criteria without modifying test files:
- AC1: When the report contract text lacks an expected command-mode anchor, the rewrite helper shall throw an error naming each missing anchor instead of returning partially rewritten text.
- AC2: When both anchors are present, the helper shall return text with `Reply to the CLI` and `the CLI will abandon` wording that matches the current command-mode prompt byte-for-byte.
- AC3: The system shall keep subagent-mode and legacy no-mode prompt rendering unchanged, with golden prompt hash pins passing unmodified.
- AC4: The full `npm test` suite shall pass on Node 22.

Architectural Approach:
Command-mode task prompts keep their mode-accurate Report Contract wording even if the shared report-contract template prose changes: a missing rewrite anchor stops rendering with an error instead of silently producing a subagent-worded prompt for a command-mode worker.

Test Plan:
Template prose edited without updating anchors: rendering throws naming the missing anchor (AC1) rather than emitting a parent-worded command prompt.
```

