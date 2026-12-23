# Step 3 Artifact: DAG Plan

- **Specification Slug:** 00130-us-195-sdw-run-prompt-hash-pins-embed-c
- **Run ID:** run-1797215722646-00130-us-195-sdw-run-prompt-ha
- **Step:** 3 (DAG Generation)
- **Status:** completed
- **Generated At:** 2026-12-14T02:35:23.395Z

## Complexity Analysis

- **Level:** low
- **Acceptance Criteria Count:** 3
- **Detected Touchpoints:** cli, state, vcs, pr, ui

## Task Decomposition

| Task ID | Title | Dependencies | Covered ACs | Target Files |
|---|---|---|---|---|
| task-1-test | Author Tests for 00130-us-195-sdw-run-prompt-hash-pins-embed-c | none | AC1, AC2, AC3 | `tests/sdw_run_prompt_templates.test.cjs` |
| task-1-impl | Implement 00130-us-195-sdw-run-prompt-hash-pins-embed-c | task-1-test | AC1, AC2, AC3 | `skills/sdw-run/scripts/implementation_runner.cjs` |

## Task Context Prompts

### Context Prompt: `00130-task-1-test` — Author Tests for 00130-us-195-sdw-run-prompt-hash-pins-embed-c

```markdown
You are authoring tests for the feature "00130-us-195-sdw-run-prompt-hash-pins-embed-c". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: When prompt hash pins are computed in tests, the system shall normalize checkout-absolute paths, including the rendered finish-command script path, before hashing.
- AC2: When the same fixture renders from two different checkout roots, the system shall produce identical normalized hashes for implementation, judge, reviewer, and fixer prompts.
- AC3: The system shall audit existing prompt hash and golden pins for absolute-path embedding and shall normalize every pin found to the same convention.

Architectural Approach:
Establish deterministic architectural standards, test criteria, and automated verification boundaries for sdw-run prompt hash pins embed checkout-absolute paths and fail on other machines.

Test Plan:
Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
```

### Context Prompt: `00130-task-1-impl` — Implement 00130-us-195-sdw-run-prompt-hash-pins-embed-c

```markdown
You are implementing the feature "00130-us-195-sdw-run-prompt-hash-pins-embed-c". Satisfy the existing test suite for the following acceptance criteria without modifying test files:
- AC1: When prompt hash pins are computed in tests, the system shall normalize checkout-absolute paths, including the rendered finish-command script path, before hashing.
- AC2: When the same fixture renders from two different checkout roots, the system shall produce identical normalized hashes for implementation, judge, reviewer, and fixer prompts.
- AC3: The system shall audit existing prompt hash and golden pins for absolute-path embedding and shall normalize every pin found to the same convention.

Architectural Approach:
Establish deterministic architectural standards, test criteria, and automated verification boundaries for sdw-run prompt hash pins embed checkout-absolute paths and fail on other machines.

Test Plan:
Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
```

