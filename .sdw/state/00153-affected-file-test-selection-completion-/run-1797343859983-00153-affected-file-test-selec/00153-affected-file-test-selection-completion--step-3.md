# Step 3 Artifact: DAG Plan

- **Specification Slug:** 00153-affected-file-test-selection-completion-
- **Run ID:** run-1797343859983-00153-affected-file-test-selec
- **Step:** 3 (DAG Generation)
- **Status:** completed
- **Generated At:** 2026-12-15T14:11:00.971Z

## Complexity Analysis

- **Level:** low
- **Acceptance Criteria Count:** 4
- **Detected Touchpoints:** cli, state, vcs, pr, ui

## Task Decomposition

| Task ID | Title | Dependencies | Covered ACs | Target Files |
|---|---|---|---|---|
| task-1-test | Author Tests for 00153-affected-file-test-selection-completion- | none | AC1, AC2, AC3, AC4 | `tests/sdw_run_prompt_templates.test.cjs`<br>`tests/sdw_run.test.cjs`<br>`tests/sdw_run_turbo.test.cjs`<br>`tests/sdw_enable_testing_features.test.cjs`<br>`tests/sdw_site.test.cjs`<br>`tests/sdw_site_interactions.test.cjs` |
| task-1-impl | Implement 00153-affected-file-test-selection-completion- | task-1-test | AC1, AC2, AC3, AC4 | `skills/sdw-run/templates/test-discipline.md`<br>`skills/sdw-run/references/orchestrator_protocol.md`<br>`skills/sdw-run/scripts/test_selection.cjs`<br>`skills/sdw-run/scripts/sdw_run.cjs`<br>`skills/sdw-run/scripts/state_manager.cjs`<br>`skills/sdw-config/references/config_spec.md`<br>`skills/sdw-run/SKILL.md`<br>`skills/sdw-ship-pr/references/ship_protocol.md`<br>`scripts/build-site.cjs`<br>`docs/index.html`<br>`skills/sdw-config/scripts/sdw_config.cjs`<br>`.sdw/config.json`<br>`skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs`<br>`skills/sdw-run/scripts/sandbox.cjs`<br>`skills/sdw-spec/scripts/validate_spec.cjs`<br>`.sdw/specs/00153-affected-file-test-selection-completion-.md`<br>`skills/sdw-rules/scripts/sdw_rules.cjs` |

## Task Context Prompts

### Context Prompt: `00153-task-1-test` — Author Tests for 00153-affected-file-test-selection-completion-

```markdown
You are authoring tests for the feature "00153-affected-file-test-selection-completion-". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: When `verification.testScope` is absent from config, the system shall resolve it to `affected` and announce the resolution, while `testScope: "full"` shall reproduce today's behavior at every gate.
- AC2: The system shall never hand a test file to a worker prompt as a full-suite obligation; task and fixer prompts shall instruct focused checks for touched files only.
- AC3: When `--full-tests` is passed, the Step 4 gate shall run the full suite for that run, the override shall be recorded in run state, and `resume` shall reject a mismatched `--full-tests`.
- AC4: While `enableTestingFeatures` is `false`, the system shall skip test gates exactly as today and shall not invoke the selector.

Architectural Approach:
Complete the affected-file test selection feature for issue #235 by finishing the worker-prompt, run-state/`--full-tests`, and documentation surfaces left after the foundation split (companion spec 00152).

Test Plan:
Absent `verification.testScope` in `.sdw/config.json`: expect an explicit announcement resolving it to `affected` rather than a silent default; explicit `testScope: "full"` expect today's full-suite behavior at every gate.
```

### Context Prompt: `00153-task-1-impl` — Implement 00153-affected-file-test-selection-completion-

```markdown
You are implementing the feature "00153-affected-file-test-selection-completion-". Satisfy the existing test suite for the following acceptance criteria without modifying test files:
- AC1: When `verification.testScope` is absent from config, the system shall resolve it to `affected` and announce the resolution, while `testScope: "full"` shall reproduce today's behavior at every gate.
- AC2: The system shall never hand a test file to a worker prompt as a full-suite obligation; task and fixer prompts shall instruct focused checks for touched files only.
- AC3: When `--full-tests` is passed, the Step 4 gate shall run the full suite for that run, the override shall be recorded in run state, and `resume` shall reject a mismatched `--full-tests`.
- AC4: While `enableTestingFeatures` is `false`, the system shall skip test gates exactly as today and shall not invoke the selector.

Architectural Approach:
Complete the affected-file test selection feature for issue #235 by finishing the worker-prompt, run-state/`--full-tests`, and documentation surfaces left after the foundation split (companion spec 00152).

Test Plan:
Absent `verification.testScope` in `.sdw/config.json`: expect an explicit announcement resolving it to `affected` rather than a silent default; explicit `testScope: "full"` expect today's full-suite behavior at every gate.
```

