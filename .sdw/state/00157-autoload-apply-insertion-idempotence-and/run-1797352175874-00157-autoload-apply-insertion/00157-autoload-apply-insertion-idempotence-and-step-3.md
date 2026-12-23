# Step 3 Artifact: DAG Plan

- **Specification Slug:** 00157-autoload-apply-insertion-idempotence-and
- **Run ID:** run-1797352175874-00157-autoload-apply-insertion
- **Step:** 3 (DAG Generation)
- **Status:** completed
- **Generated At:** 2026-12-15T16:29:36.787Z

## Complexity Analysis

- **Level:** low
- **Acceptance Criteria Count:** 3
- **Detected Touchpoints:** cli, state, vcs, pr, ui

## Task Decomposition

| Task ID | Title | Dependencies | Covered ACs | Target Files |
|---|---|---|---|---|
| task-1-test | Author Tests for 00157-autoload-apply-insertion-idempotence-and | none | AC1, AC2, AC3 | `tests/sdw_config.test.cjs` |
| task-1-impl | Implement 00157-autoload-apply-insertion-idempotence-and | task-1-test | AC1, AC2, AC3 | `skills/sdw-config/scripts/sdw_config.cjs`<br>`skills/sdw-config/SKILL.md`<br>`.cursor/rules/x.mdc`<br>`templates/autoload-block.md`<br>`skills/sdw-router/references/consumer_agents_setup.md`<br>`skills/sdw-doctor/references/checks.md`<br>`docs/index.html`<br>`.agents/AGENTS.md`<br>`skills/sdw-rules/SKILL.md`<br>`skills/sdw-router/SKILL.md`<br>`skills/sdw-spec/scripts/validate_spec.cjs`<br>`.sdw/specs/00157-autoload-apply-insertion-idempotence-and.md`<br>`skills/sdw-rules/scripts/sdw_rules.cjs`<br>`.sdw/specs/constitution/area-sdw-run.md` |

## Task Context Prompts

### Context Prompt: `00157-task-1-test` — Author Tests for 00157-autoload-apply-insertion-idempotence-and

```markdown
You are authoring tests for the feature "00157-autoload-apply-insertion-idempotence-and". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: When the user declines or skips the autoload step, the system shall exit the step without writes and shall name the manual fallback (`consumer_agents_setup.md`) in one line.
- AC2: When `autoload-apply` runs with a confirmed project-relative file that has no marker and no semantic reference, the system shall insert the marker block after the first H1 (or at top) preserving all other content, or create the file minimally when absent.
- AC3: When `autoload-apply` runs twice on the same file, the system shall produce byte-identical output on the second run through marker replacement.

Architectural Approach:
Goal: Complete the confirmed-write and skip half of the optional harness autoload flow from parent spec 00154 (split 00154-b of issue 215): when a consumer confirms a clean instruction file, `autoload-apply` inserts the marked router block after the first H1 (or at top) or creates an absent file minimally, and a repeated apply stays byte-identical; when the consumer declines or skips, the step exits with zero writes and names the manual fallback in one line.

Test Plan:
User skips or declines at confirmation: expect zero writes verified by mtime/content snapshot, with `consumer_agents_setup.md` named as the manual fallback in one line.
```

### Context Prompt: `00157-task-1-impl` — Implement 00157-autoload-apply-insertion-idempotence-and

```markdown
You are implementing the feature "00157-autoload-apply-insertion-idempotence-and". Satisfy the existing test suite for the following acceptance criteria without modifying test files:
- AC1: When the user declines or skips the autoload step, the system shall exit the step without writes and shall name the manual fallback (`consumer_agents_setup.md`) in one line.
- AC2: When `autoload-apply` runs with a confirmed project-relative file that has no marker and no semantic reference, the system shall insert the marker block after the first H1 (or at top) preserving all other content, or create the file minimally when absent.
- AC3: When `autoload-apply` runs twice on the same file, the system shall produce byte-identical output on the second run through marker replacement.

Architectural Approach:
Goal: Complete the confirmed-write and skip half of the optional harness autoload flow from parent spec 00154 (split 00154-b of issue 215): when a consumer confirms a clean instruction file, `autoload-apply` inserts the marked router block after the first H1 (or at top) or creates an absent file minimally, and a repeated apply stays byte-identical; when the consumer declines or skips, the step exits with zero writes and names the manual fallback in one line.

Test Plan:
User skips or declines at confirmation: expect zero writes verified by mtime/content snapshot, with `consumer_agents_setup.md` named as the manual fallback in one line.
```

