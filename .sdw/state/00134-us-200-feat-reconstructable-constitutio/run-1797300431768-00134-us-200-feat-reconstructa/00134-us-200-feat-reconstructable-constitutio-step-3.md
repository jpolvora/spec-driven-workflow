# Step 3 Artifact: DAG Plan

- **Specification Slug:** 00134-us-200-feat-reconstructable-constitutio
- **Run ID:** run-1797300431768-00134-us-200-feat-reconstructa
- **Step:** 3 (DAG Generation)
- **Status:** completed
- **Generated At:** 2026-12-15T02:07:12.600Z

## Complexity Analysis

- **Level:** complex
- **Acceptance Criteria Count:** 7
- **Detected Touchpoints:** cli, state, vcs, pr, ui

## Task Decomposition

| Task ID | Title | Dependencies | Covered ACs | Target Files |
|---|---|---|---|---|
| task-1-test | 00134-us-200-feat-reconstructable-constitutio — Test Authoring (Core Logic & Foundation) | none | AC1, AC2, AC3 | inferred |
| task-1-impl | 00134-us-200-feat-reconstructable-constitutio — Core Logic & Foundation | task-1-test | AC1, AC2, AC3 | `skills/sdw-project/scripts/sdw_project.cjs`<br>`skills/sdw-project/references/constitution_format.md`<br>`skills/sdw-project/SKILL.md` |
| task-2-test | 00134-us-200-feat-reconstructable-constitutio — Test Authoring (Workflows & Integration) | task-1-impl | AC4, AC5 | inferred |
| task-2-impl | 00134-us-200-feat-reconstructable-constitutio — Workflows & Integration | task-2-test | AC4, AC5 | `references/constitution_format.md` |
| task-3-test | 00134-us-200-feat-reconstructable-constitutio — Test Authoring (Task 3) | task-2-impl | AC6, AC7 | inferred |
| task-3-impl | 00134-us-200-feat-reconstructable-constitutio — Task 3 | task-3-test | AC6, AC7 | `.sdw/specs/constitution/area-sdw-project.md` |

## Task Context Prompts

### Context Prompt: `00134-task-1-test` — 00134-us-200-feat-reconstructable-constitutio — Test Authoring (Core Logic & Foundation)

```markdown
You are authoring tests for Task 1 of "00134-us-200-feat-reconstructable-constitutio". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: When `sdw-project bootstrap` or `update` folds an implemented specification, the system shall capture its requirements, acceptance criteria (including invariants and failure cases), config keys, interfaces, and named target files, and shall rewrite them as clean current-state detail with supersession applied.
- AC2: When folding, the system shall cross-check delivered code evidence for concrete surfaces (exposed interfaces, config keys actually read, existing files/modules, exit codes), shall report spec-vs-code discrepancies through `check` instead of silently folding contradictory detail, and shall not fold code-only behavior with no implemented specification as a feature.
- AC3: The generated constitution descriptive content shall stand alone with original specification files absent: it shall contain no copied spec passages and no references to original spec files needed for reconstruction (ledger and Delivered-features history rows excepted).

Architectural Approach:
Establish deterministic architectural standards, test criteria, and automated verification boundaries for feat: reconstructable constitution — detailed current-state bundle + experimental reverse-specs generated only from constitution.

Test Plan:
Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
```

### Context Prompt: `00134-task-1-impl` — 00134-us-200-feat-reconstructable-constitutio — Core Logic & Foundation

```markdown
You are implementing Task 1 for "00134-us-200-feat-reconstructable-constitutio". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC1: When `sdw-project bootstrap` or `update` folds an implemented specification, the system shall capture its requirements, acceptance criteria (including invariants and failure cases), config keys, interfaces, and named target files, and shall rewrite them as clean current-state detail with supersession applied.
- AC2: When folding, the system shall cross-check delivered code evidence for concrete surfaces (exposed interfaces, config keys actually read, existing files/modules, exit codes), shall report spec-vs-code discrepancies through `check` instead of silently folding contradictory detail, and shall not fold code-only behavior with no implemented specification as a feature.
- AC3: The generated constitution descriptive content shall stand alone with original specification files absent: it shall contain no copied spec passages and no references to original spec files needed for reconstruction (ledger and Delivered-features history rows excepted).

Architectural Approach:
Establish deterministic architectural standards, test criteria, and automated verification boundaries for feat: reconstructable constitution — detailed current-state bundle + experimental reverse-specs generated only from constitution.

Test Plan:
Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
```

### Context Prompt: `00134-task-2-test` — 00134-us-200-feat-reconstructable-constitutio — Test Authoring (Workflows & Integration)

```markdown
You are authoring tests for Task 2 of "00134-us-200-feat-reconstructable-constitutio". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC4: The system shall include the reconstructive sections that apply (architecture/stack, business rules, features/behavior, data/state, interfaces, configuration, constraints, vocabulary) in each constitution area and in the project-level architecture content, and `check` shall warn when a required section is missing or placeholder-only.
- AC5: The system shall distinguish binding observable contracts from the current replaceable stack choice within architecture/stack content, so reconstruction on an equivalent different stack remains possible.

Architectural Approach:
Establish deterministic architectural standards, test criteria, and automated verification boundaries for feat: reconstructable constitution — detailed current-state bundle + experimental reverse-specs generated only from constitution.

Test Plan:
Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
```

### Context Prompt: `00134-task-2-impl` — 00134-us-200-feat-reconstructable-constitutio — Workflows & Integration

```markdown
You are implementing Task 2 for "00134-us-200-feat-reconstructable-constitutio". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC4: The system shall include the reconstructive sections that apply (architecture/stack, business rules, features/behavior, data/state, interfaces, configuration, constraints, vocabulary) in each constitution area and in the project-level architecture content, and `check` shall warn when a required section is missing or placeholder-only.
- AC5: The system shall distinguish binding observable contracts from the current replaceable stack choice within architecture/stack content, so reconstruction on an equivalent different stack remains possible.

Architectural Approach:
Establish deterministic architectural standards, test criteria, and automated verification boundaries for feat: reconstructable constitution — detailed current-state bundle + experimental reverse-specs generated only from constitution.

Test Plan:
Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
```

### Context Prompt: `00134-task-3-test` — 00134-us-200-feat-reconstructable-constitutio — Test Authoring (Task 3)

```markdown
You are authoring tests for Task 3 of "00134-us-200-feat-reconstructable-constitutio". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC6: When `sdw-project check` runs without `--strict`, the system shall report missing reconstructive sections as warnings that do not fail the command; when `check` runs with `--strict`, the system shall fail the command on missing reconstructive sections.
- AC7: The system shall keep all constitution writes atomic, Node.js standard-library-only, and inside the project root, including under `constitution.enabled` gating.

Architectural Approach:
Establish deterministic architectural standards, test criteria, and automated verification boundaries for feat: reconstructable constitution — detailed current-state bundle + experimental reverse-specs generated only from constitution.

Test Plan:
Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
```

### Context Prompt: `00134-task-3-impl` — 00134-us-200-feat-reconstructable-constitutio — Task 3

```markdown
You are implementing Task 3 for "00134-us-200-feat-reconstructable-constitutio". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC6: When `sdw-project check` runs without `--strict`, the system shall report missing reconstructive sections as warnings that do not fail the command; when `check` runs with `--strict`, the system shall fail the command on missing reconstructive sections.
- AC7: The system shall keep all constitution writes atomic, Node.js standard-library-only, and inside the project root, including under `constitution.enabled` gating.

Architectural Approach:
Establish deterministic architectural standards, test criteria, and automated verification boundaries for feat: reconstructable constitution — detailed current-state bundle + experimental reverse-specs generated only from constitution.

Test Plan:
Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
```

