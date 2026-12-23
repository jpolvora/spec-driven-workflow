# Step 3 Artifact: DAG Plan

- **Specification Slug:** 00156-sdw-config-init-optional-autoload-hint-p
- **Run ID:** run-1797349951939-00156-sdw-config-init-optional
- **Step:** 3 (DAG Generation)
- **Status:** completed
- **Generated At:** 2026-12-15T15:52:32.910Z

## Complexity Analysis

- **Level:** low
- **Acceptance Criteria Count:** 4
- **Detected Touchpoints:** cli, state, vcs, pr, ui

## Task Decomposition

| Task ID | Title | Dependencies | Covered ACs | Target Files |
|---|---|---|---|---|
| task-1-test | Author Tests for 00156-sdw-config-init-optional-autoload-hint-p | none | AC1, AC2, AC3, AC4 | `tests/sdw_config.test.cjs` |
| task-1-impl | Implement 00156-sdw-config-init-optional-autoload-hint-p | task-1-test | AC1, AC2, AC3, AC4 | `sdw-router/SKILL.md`<br>`sdw-rules/SKILL.md`<br>`skills/sdw-config/templates/autoload-block.md`<br>`skills/sdw-router/references/consumer_agents_setup.md`<br>`skills/sdw-config/scripts/sdw_config.cjs`<br>`.agents/AGENTS.md`<br>`.github/muse-instructions.md`<br>`skills/sdw-config/SKILL.md`<br>`templates/autoload-block.md`<br>`skills/sdw-doctor/references/checks.md`<br>`docs/index.html`<br>`skills/sdw-rules/SKILL.md`<br>`skills/sdw-router/SKILL.md`<br>`skills/sdw-spec/scripts/validate_spec.cjs`<br>`.sdw/specs/constitution/area-sdw-run.md` |

## Task Context Prompts

### Context Prompt: `00156-task-1-test` — Author Tests for 00156-sdw-config-init-optional-autoload-hint-p

```markdown
You are authoring tests for the feature "00156-sdw-config-init-optional-autoload-hint-p". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: When `sdw-config init` runs, the system shall not create or modify any harness instruction file and shall print the optional autoload hint only when no candidate file already references `sdw-router`.
- AC2: When `autoload-plan` runs, the system shall report the resolved skills root and mode, the topology-rendered snippet, and per-candidate existence plus `alreadyConfigured` state without writing any file.
- AC3: If any candidate contains an `sdw-autoload` marker block or a semantic `sdw-router/SKILL.md` or `sdw-rules/SKILL.md` reference, then the system shall report that file as already configured through `autoload-plan` and the skill shall not propose writing another block.
- AC4: While the `sdw-config` skill runs its autoload step, the system shall present ranked placement options with evidence-based reasons and a recommendation and shall write nothing before explicit user confirmation of file and position.

Architectural Approach:
Goal: Give a freshly installed consumer project a simple, optional way to start each session routed through `sdw-router`, which applies `sdw-rules` before dispatch. This split (00154-a of issue 215) covers the read-only discovery and consent half of the core flow: `sdw-config init` stays free of instruction-file writes and prints an optional hint only when no candidate references the router; `sdw-config autoload-plan` scans candidate harness instruction files read-only and reports the resolved skills root and mode, the topology-rendered snippet, per-candidate existence and `alreadyConfigured` state, and duplicate references across files; the `sdw-config` skill reports marker or semantic references as already configured, ranks placement options with evidence-based reasons and one recommendation, and writes nothing before the person explicitly confirms the exact file and position. Local AC1-AC4 map one-to-one to parent spec 00154 AC1-AC4 (parent 00145-v01 AC1-AC4).

Test Plan:
Plan on a file with semantic references only: expect that file reported as `semantic` (not proposed for a second block), with fixture contents and mtimes unchanged; refusal behavior belongs to companion 00155.
```

### Context Prompt: `00156-task-1-impl` — Implement 00156-sdw-config-init-optional-autoload-hint-p

```markdown
You are implementing the feature "00156-sdw-config-init-optional-autoload-hint-p". Satisfy the existing test suite for the following acceptance criteria without modifying test files:
- AC1: When `sdw-config init` runs, the system shall not create or modify any harness instruction file and shall print the optional autoload hint only when no candidate file already references `sdw-router`.
- AC2: When `autoload-plan` runs, the system shall report the resolved skills root and mode, the topology-rendered snippet, and per-candidate existence plus `alreadyConfigured` state without writing any file.
- AC3: If any candidate contains an `sdw-autoload` marker block or a semantic `sdw-router/SKILL.md` or `sdw-rules/SKILL.md` reference, then the system shall report that file as already configured through `autoload-plan` and the skill shall not propose writing another block.
- AC4: While the `sdw-config` skill runs its autoload step, the system shall present ranked placement options with evidence-based reasons and a recommendation and shall write nothing before explicit user confirmation of file and position.

Architectural Approach:
Goal: Give a freshly installed consumer project a simple, optional way to start each session routed through `sdw-router`, which applies `sdw-rules` before dispatch. This split (00154-a of issue 215) covers the read-only discovery and consent half of the core flow: `sdw-config init` stays free of instruction-file writes and prints an optional hint only when no candidate references the router; `sdw-config autoload-plan` scans candidate harness instruction files read-only and reports the resolved skills root and mode, the topology-rendered snippet, per-candidate existence and `alreadyConfigured` state, and duplicate references across files; the `sdw-config` skill reports marker or semantic references as already configured, ranks placement options with evidence-based reasons and one recommendation, and writes nothing before the person explicitly confirms the exact file and position. Local AC1-AC4 map one-to-one to parent spec 00154 AC1-AC4 (parent 00145-v01 AC1-AC4).

Test Plan:
Plan on a file with semantic references only: expect that file reported as `semantic` (not proposed for a second block), with fixture contents and mtimes unchanged; refusal behavior belongs to companion 00155.
```

