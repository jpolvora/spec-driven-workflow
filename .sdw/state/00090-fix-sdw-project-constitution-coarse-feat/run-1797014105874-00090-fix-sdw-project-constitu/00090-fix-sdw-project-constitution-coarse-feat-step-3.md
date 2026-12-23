# Step 3 Artifact: DAG Plan

- **Specification Slug:** 00090-fix-sdw-project-constitution-coarse-feat
- **Run ID:** run-1797014105874-00090-fix-sdw-project-constitu
- **Step:** 3 (DAG Generation)
- **Status:** completed
- **Generated At:** 2026-12-11T18:35:05.903Z

## Complexity Analysis

- **Level:** complex
- **Acceptance Criteria Count:** 13
- **Detected Touchpoints:** cli, state, vcs, pr, ui

## Task Decomposition

| Task ID | Title | Dependencies | Covered ACs | Target Files |
|---|---|---|---|---|
| task-1-test | 00090-fix-sdw-project-constitution-coarse-feat — Test Authoring (Core Logic & Foundation) | none | AC1, AC2, AC3, AC4, AC5, AC6, AC7 | `tests/sdw_project_constitution_core.test.cjs`<br>`tests/sdw_project_constitution_workflows.test.cjs` |
| task-1-impl | 00090-fix-sdw-project-constitution-coarse-feat — Core Logic & Foundation | task-1-test | AC1, AC2, AC3, AC4, AC5, AC6, AC7 | `skills/sdw-project/scripts/sdw_project.cjs`<br>`skills/sdw-project/SKILL.md`<br>`skills/sdw-project/references/constitution_format.md`<br>`.sdw/specs/constitution.md` |
| task-2-test | 00090-fix-sdw-project-constitution-coarse-feat — Test Authoring (Workflows & Integration) | task-1-impl | AC8, AC9, AC10, AC11, AC12, AC13 | `tests/sdw_project_constitution_core.test.cjs`<br>`tests/sdw_project_constitution_workflows.test.cjs` |
| task-2-impl | 00090-fix-sdw-project-constitution-coarse-feat — Workflows, Verification & PR Integration | task-2-test | AC8, AC9, AC10, AC11, AC12, AC13 | `skills/sdw-project/scripts/sdw_project.cjs`<br>`skills/sdw-project/SKILL.md`<br>`skills/sdw-project/references/constitution_format.md`<br>`.sdw/specs/constitution.md` |

## Task Context Prompts

### Context Prompt: `task-1-test` — 00090-fix-sdw-project-constitution-coarse-feat — Test Authoring (Core Logic & Foundation)

```markdown
You are authoring tests for Task 1 (Core Logic) of "00090-fix-sdw-project-constitution-coarse-feat". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: The system shall assign each implemented specification to exactly one coarse area by precedence: existing ledger assignment, then `- Area:` hint, then subsystem directory, then `sdw-*` token alias resolution over slug and title, then ordered keyword families, then `general`; the slug suffix shall never be used as an area.
- AC2: When multiple implemented specifications share a detected subsystem, the system shall fold them into a single area section or subfile, so the number of area files is strictly smaller than the number of implemented specifications for token-sharing fixture sets.
- AC3: When an area file or inline router section contains an agent-state block, the system shall preserve that prose verbatim across `update` and non-force `bootstrap` regeneration, and shall regenerate unmarked draft prose from the newest specification in the area.
- AC4: When `bootstrap --force` runs, the system shall discard agent-state prose and ledger assignments and regenerate the purely mechanical draft constitution.
- AC5: When a ledger `Area` cell is edited to a different coarse area, the system shall honor that assignment on the next `update` or `bootstrap` without modifying the specification file.
- AC6: The system shall serialize each area as a *Current state* section followed by a *Delivered features* table of prefix and specification title, and the router area table shall show the specification count per area while the ledger retains prefix, slug, title, processing order, and area for every folded specification.
- AC7: When no agent-state block exists for an area, the system shall derive the fallback current state from the newest specification's Summary lead text only, without emitting its full Description section verbatim.

Architectural Approach:
Establish deterministic architectural standards, test criteria, and automated verification boundaries for fix: sdw-project constitution coarse feature areas and agent-synthesized current state (improvement of spec 00089).

Test Plan:
Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
```

### Context Prompt: `task-1-impl` — 00090-fix-sdw-project-constitution-coarse-feat — Core Logic & Foundation

```markdown
You are implementing Task 1 (Core Logic) for "00090-fix-sdw-project-constitution-coarse-feat". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC1: The system shall assign each implemented specification to exactly one coarse area by precedence: existing ledger assignment, then `- Area:` hint, then subsystem directory, then `sdw-*` token alias resolution over slug and title, then ordered keyword families, then `general`; the slug suffix shall never be used as an area.
- AC2: When multiple implemented specifications share a detected subsystem, the system shall fold them into a single area section or subfile, so the number of area files is strictly smaller than the number of implemented specifications for token-sharing fixture sets.
- AC3: When an area file or inline router section contains an agent-state block, the system shall preserve that prose verbatim across `update` and non-force `bootstrap` regeneration, and shall regenerate unmarked draft prose from the newest specification in the area.
- AC4: When `bootstrap --force` runs, the system shall discard agent-state prose and ledger assignments and regenerate the purely mechanical draft constitution.
- AC5: When a ledger `Area` cell is edited to a different coarse area, the system shall honor that assignment on the next `update` or `bootstrap` without modifying the specification file.
- AC6: The system shall serialize each area as a *Current state* section followed by a *Delivered features* table of prefix and specification title, and the router area table shall show the specification count per area while the ledger retains prefix, slug, title, processing order, and area for every folded specification.
- AC7: When no agent-state block exists for an area, the system shall derive the fallback current state from the newest specification's Summary lead text only, without emitting its full Description section verbatim.

Architectural Approach:
Establish deterministic architectural standards, test criteria, and automated verification boundaries for fix: sdw-project constitution coarse feature areas and agent-synthesized current state (improvement of spec 00089).
```

### Context Prompt: `task-2-test` — 00090-fix-sdw-project-constitution-coarse-feat — Test Authoring (Workflows & Integration)

```markdown
You are authoring tests for Task 2 (Workflows & Integration) of "00090-fix-sdw-project-constitution-coarse-feat". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC8: When `check` runs and an area's `synthesized-through` marker is lower than the highest ledger order folded into that area, the system shall report `stale area prose: <area>` and exit `1`; a missing marker or unmarked draft prose shall not be flagged.
- AC9: When `update --spec <slug>` runs unattended during delivery, the system shall fold the specification into its assigned or detected coarse area, alter no other area's prose, and delete no area file.
- AC10: While `constitution.enabled` is false, the system shall make `update`, `bootstrap`, and `check` exit `0` writing nothing, and writes while enabled shall remain atomic using only the Node.js standard library.
- AC11: The `sdw-project` skill shall instruct the host agent to fold specifications one by one in registry order, merge or reassign areas through the ledger, synthesize each area's current state inside agent-state markers with a `synthesized-through` line, and verify with `check`; the format reference shall document the v2 templates and precedence rules.
- AC12: When bootstrap runs in this repository after this fix, the system shall produce at most 16 area subfiles for the 58 currently implemented specifications, prune the superseded one-file-per-spec area files, and pass `check` with exit `0`.
- AC13: The `sdw_project` test suites shall cover coarse grouping, agent prose preservation, `--force` reset, ledger reassignment, and stale-prose drift, and the full `npm test` suite shall pass.

Test Plan:
Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
```

### Context Prompt: `task-2-impl` — 00090-fix-sdw-project-constitution-coarse-feat — Workflows, Verification & PR Integration

```markdown
You are implementing Task 2 (Workflows & Integration) for "00090-fix-sdw-project-constitution-coarse-feat". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC8: When `check` runs and an area's `synthesized-through` marker is lower than the highest ledger order folded into that area, the system shall report `stale area prose: <area>` and exit `1`; a missing marker or unmarked draft prose shall not be flagged.
- AC9: When `update --spec <slug>` runs unattended during delivery, the system shall fold the specification into its assigned or detected coarse area, alter no other area's prose, and delete no area file.
- AC10: While `constitution.enabled` is false, the system shall make `update`, `bootstrap`, and `check` exit `0` writing nothing, and writes while enabled shall remain atomic using only the Node.js standard library.
- AC11: The `sdw-project` skill shall instruct the host agent to fold specifications one by one in registry order, merge or reassign areas through the ledger, synthesize each area's current state inside agent-state markers with a `synthesized-through` line, and verify with `check`; the format reference shall document the v2 templates and precedence rules.
- AC12: When bootstrap runs in this repository after this fix, the system shall produce at most 16 area subfiles for the 58 currently implemented specifications, prune the superseded one-file-per-spec area files, and pass `check` with exit `0`.
- AC13: The `sdw_project` test suites shall cover coarse grouping, agent prose preservation, `--force` reset, ledger reassignment, and stale-prose drift, and the full `npm test` suite shall pass.

Test Plan:
Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
```

