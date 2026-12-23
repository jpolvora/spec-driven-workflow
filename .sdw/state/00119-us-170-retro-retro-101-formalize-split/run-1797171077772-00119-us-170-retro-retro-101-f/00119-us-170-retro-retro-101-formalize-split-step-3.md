# Step 3 Artifact: DAG Plan

- **Specification Slug:** 00119-us-170-retro-retro-101-formalize-split
- **Run ID:** run-1797171077772-00119-us-170-retro-retro-101-f
- **Step:** 3 (DAG Generation)
- **Status:** completed
- **Generated At:** 2026-12-13T14:11:18.563Z

## Complexity Analysis

- **Level:** low
- **Acceptance Criteria Count:** 1
- **Detected Touchpoints:** cli, state, vcs, pr, ui

## Task Decomposition

| Task ID | Title | Dependencies | Covered ACs | Target Files |
|---|---|---|---|---|
| task-1-test | Author Tests for 00119-us-170-retro-retro-101-formalize-split | none | AC1 | inferred |
| task-1-impl | Implement 00119-us-170-retro-retro-101-formalize-split | task-1-test | AC1 | `.sdw/state/retro-session-batch-1797144572858.md` |

## Task Context Prompts

### Context Prompt: `task-1-test` — Author Tests for 00119-us-170-retro-retro-101-formalize-split

```markdown
You are authoring tests for the feature "00119-us-170-retro-retro-101-formalize-split". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: The system shall deliver requirements for remote work item #170: Retro RETRO-101: formalize split-judge completion for truncated Step 5 diffs

Architectural Approach:
Establish deterministic architectural standards, test criteria, and automated verification boundaries for Retro RETRO-101: formalize split-judge completion for truncated Step 5 diffs.

Test Plan:
Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
```

### Context Prompt: `task-1-impl` — Implement 00119-us-170-retro-retro-101-formalize-split

```markdown
You are implementing the feature "00119-us-170-retro-retro-101-formalize-split". Satisfy the existing test suite for the following acceptance criteria without modifying test files:
- AC1: The system shall deliver requirements for remote work item #170: Retro RETRO-101: formalize split-judge completion for truncated Step 5 diffs

Architectural Approach:
Establish deterministic architectural standards, test criteria, and automated verification boundaries for Retro RETRO-101: formalize split-judge completion for truncated Step 5 diffs.

Test Plan:
Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
```

