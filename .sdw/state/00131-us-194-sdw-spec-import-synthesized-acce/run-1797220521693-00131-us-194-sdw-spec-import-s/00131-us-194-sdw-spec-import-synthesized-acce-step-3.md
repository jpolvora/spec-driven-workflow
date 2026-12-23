# Step 3 Artifact: DAG Plan

- **Specification Slug:** 00131-us-194-sdw-spec-import-synthesized-acce
- **Run ID:** run-1797220521693-00131-us-194-sdw-spec-import-s
- **Step:** 3 (DAG Generation)
- **Status:** completed
- **Generated At:** 2026-12-14T03:55:22.410Z

## Complexity Analysis

- **Level:** low
- **Acceptance Criteria Count:** 3
- **Detected Touchpoints:** cli, state, vcs, pr, ui

## Task Decomposition

| Task ID | Title | Dependencies | Covered ACs | Target Files |
|---|---|---|---|---|
| task-1-test | Author Tests for 00131-us-194-sdw-spec-import-synthesized-acce | none | AC1, AC2, AC3 | inferred |
| task-1-impl | Implement 00131-us-194-sdw-spec-import-synthesized-acce | task-1-test | AC1, AC2, AC3 | `skills/sdw-spec/scripts/spec_creator.cjs` |

## Task Context Prompts

### Context Prompt: `00131-task-1-test` — Author Tests for 00131-us-194-sdw-spec-import-synthesized-acce

```markdown
You are authoring tests for the feature "00131-us-194-sdw-spec-import-synthesized-acce". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: When sdw-spec import synthesizes acceptance criteria from checklist text, the system shall emit EARS-valid shall-form criteria or explicitly flag them as scaffold requiring grilling.
- AC2: When a checklist item is a noun phrase, the system shall wrap it in a well-formed shall-clause instead of concatenating it directly after the shall prefix.
- AC3: The system shall pass authoring validation for imported specifications whose issue bodies use acceptance-sketch checklists, without manual acceptance-criteria grammar repair.

Architectural Approach:
Establish deterministic architectural standards, test criteria, and automated verification boundaries for sdw-spec import: synthesized acceptance criteria are malformed EARS from checklist text.

Test Plan:
Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
```

### Context Prompt: `00131-task-1-impl` — Implement 00131-us-194-sdw-spec-import-synthesized-acce

```markdown
You are implementing the feature "00131-us-194-sdw-spec-import-synthesized-acce". Satisfy the existing test suite for the following acceptance criteria without modifying test files:
- AC1: When sdw-spec import synthesizes acceptance criteria from checklist text, the system shall emit EARS-valid shall-form criteria or explicitly flag them as scaffold requiring grilling.
- AC2: When a checklist item is a noun phrase, the system shall wrap it in a well-formed shall-clause instead of concatenating it directly after the shall prefix.
- AC3: The system shall pass authoring validation for imported specifications whose issue bodies use acceptance-sketch checklists, without manual acceptance-criteria grammar repair.

Architectural Approach:
Establish deterministic architectural standards, test criteria, and automated verification boundaries for sdw-spec import: synthesized acceptance criteria are malformed EARS from checklist text.

Test Plan:
Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
```

