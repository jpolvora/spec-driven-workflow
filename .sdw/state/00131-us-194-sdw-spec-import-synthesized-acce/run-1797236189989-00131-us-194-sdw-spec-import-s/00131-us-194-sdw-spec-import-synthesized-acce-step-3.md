# Step 3 Artifact: DAG Plan

- **Specification Slug:** 00131-us-194-sdw-spec-import-synthesized-acce
- **Run ID:** run-1797236189989-00131-us-194-sdw-spec-import-s
- **Step:** 3 (DAG Generation)
- **Status:** completed
- **Generated At:** 2026-12-14T08:16:30.826Z

## Complexity Analysis

- **Level:** low
- **Acceptance Criteria Count:** 4
- **Detected Touchpoints:** cli, state, vcs, pr, ui

## Task Decomposition

| Task ID | Title | Dependencies | Covered ACs | Target Files |
|---|---|---|---|---|
| task-1-test | Author Tests for 00131-us-194-sdw-spec-import-synthesized-acce | none | AC1, AC2, AC3, AC4 | inferred |
| task-1-impl | Implement 00131-us-194-sdw-spec-import-synthesized-acce | task-1-test | AC1, AC2, AC3, AC4 | `skills/sdw-spec/scripts/spec_creator.cjs`<br>`references/spec_standard.md` |

## Task Context Prompts

### Context Prompt: `00131-task-1-test` — Author Tests for 00131-us-194-sdw-spec-import-synthesized-acce

```markdown
You are authoring tests for the feature "00131-us-194-sdw-spec-import-synthesized-acce". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: When sdw-spec import or new prepares a specification, the system shall preserve each source checklist item verbatim in the Acceptance sketch section.
- AC2: When a host agent executes the sdw-spec import or new skill step, the system shall dispatch acceptance-criteria authoring to the configured refine model.
- AC3: When refine authoring completes for a prepared specification, the system shall pass authoring validation before the registry records a PASS validation status.
- AC4: When refine authoring is unavailable, the system shall preserve the source checklist verbatim and leave fabricated acceptance criteria absent from the prepared specification.

Architectural Approach:
Establish deterministic architectural standards, test criteria, and automated verification boundaries for sdw-spec import: synthesized acceptance criteria are malformed EARS from checklist text.

Test Plan:
Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
```

### Context Prompt: `00131-task-1-impl` — Implement 00131-us-194-sdw-spec-import-synthesized-acce

```markdown
You are implementing the feature "00131-us-194-sdw-spec-import-synthesized-acce". Satisfy the existing test suite for the following acceptance criteria without modifying test files:
- AC1: When sdw-spec import or new prepares a specification, the system shall preserve each source checklist item verbatim in the Acceptance sketch section.
- AC2: When a host agent executes the sdw-spec import or new skill step, the system shall dispatch acceptance-criteria authoring to the configured refine model.
- AC3: When refine authoring completes for a prepared specification, the system shall pass authoring validation before the registry records a PASS validation status.
- AC4: When refine authoring is unavailable, the system shall preserve the source checklist verbatim and leave fabricated acceptance criteria absent from the prepared specification.

Architectural Approach:
Establish deterministic architectural standards, test criteria, and automated verification boundaries for sdw-spec import: synthesized acceptance criteria are malformed EARS from checklist text.

Test Plan:
Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
```

