# Step 3 Artifact: DAG Plan

- **Specification Slug:** 00170-turbo-guardrail-resolution-split-00159-a
- **Run ID:** run-1797381848090-00170-turbo-guardrail-resoluti
- **Step:** 3 (DAG Generation)
- **Status:** completed
- **Generated At:** 2026-12-16T00:44:09.050Z

## Complexity Analysis

- **Level:** low
- **Acceptance Criteria Count:** 4
- **Detected Touchpoints:** cli, state, vcs, pr, ui

## Task Decomposition

| Task ID | Title | Dependencies | Covered ACs | Target Files |
|---|---|---|---|---|
| task-1-test | Author Tests for 00170-turbo-guardrail-resolution-split-00159-a | none | AC1, AC2, AC3, AC4 | `tests/sdw_batch_turbo.test.cjs`<br>`tests/sdw_run_turbo.test.cjs`<br>`tests/sdw_config.test.cjs`<br>`tests/sdw_config_defaults.test.cjs` |
| task-1-impl | Implement 00170-turbo-guardrail-resolution-split-00159-a | task-1-test | AC1, AC2, AC3, AC4 | `skills/sdw-batch/scripts/batch_queue.cjs`<br>`skills/sdw-run/scripts/sdw_run.cjs`<br>`.sdw/config.json`<br>`skills/sdw-config/scripts/sdw_config.cjs`<br>`skills/sdw-config/references/config_spec.md`<br>`skills/sdw-batch/SKILL.md`<br>`docs/index.html`<br>`.sdw/config.schema.json`<br>`skills/sdw-config/references/config.schema.json`<br>`skills/sdw-batch/references/batch_protocol.md`<br>`skills/sdw-spec/scripts/validate_spec.cjs`<br>`.sdw/specs/00170-turbo-guardrail-resolution-split-00159-a.md`<br>`skills/sdw-rules/scripts/sdw_rules.cjs`<br>`skills/sdw-memory/scripts/sdw_memory.cjs` |

## Task Context Prompts

### Context Prompt: `00170-task-1-test` — Author Tests for 00170-turbo-guardrail-resolution-split-00159-a

```markdown
You are authoring tests for the feature "00170-turbo-guardrail-resolution-split-00159-a". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: The system shall resolve absent `turboGuardrailMaxAcs` and `turboGuardrailMaxTargetFiles` to 15 and 6, so batch `auto` and single-run `--turbo` keep today's behavior.
- AC2: When `turboGuardrailMaxAcs` and `turboGuardrailMaxTargetFiles` are configured, the system shall delegate batch `auto` items within the configured limits to turbo, fall back to full beyond them, and refuse unforced single-run `--turbo` beyond them with a remedy message naming the configured values.
- AC3: While a forced turbo path is active (`turboBatch: on`, batch `--turbo`, or `--turbo-forced`), the system shall bypass the guardrail and record the counts and configured limits as a bypassed warning.
- AC4: If a guardrail limit is not a non-negative integer, then the system shall fail `sdw-config check` and batch start with an error naming the offending key and delegate nothing.

Architectural Approach:
Make the turbo size guardrail limits configurable as `turboGuardrailMaxAcs` (default 15) and `turboGuardrailMaxTargetFiles` (default 6), resolve them from one authority, validate them, and enforce them in batch `auto` selection and single-run `--turbo`, so a consumer can tune when turbo applies without editing skill scripts while absent keys keep today's behavior exactly. This split (00159-a) delivers parent 00159 AC1-AC4; companion 00171-b delivers the snapshot, recording, documentation, and their tests.

Test Plan:
`turboGuardrailMaxAcs: -1` (or `turboGuardrailMaxTargetFiles: -1`): expect `sdw-config check` to exit non-zero naming the key, and batch start to fail closed naming the key with nothing delegated.
```

### Context Prompt: `00170-task-1-impl` — Implement 00170-turbo-guardrail-resolution-split-00159-a

```markdown
You are implementing the feature "00170-turbo-guardrail-resolution-split-00159-a". Satisfy the existing test suite for the following acceptance criteria without modifying test files:
- AC1: The system shall resolve absent `turboGuardrailMaxAcs` and `turboGuardrailMaxTargetFiles` to 15 and 6, so batch `auto` and single-run `--turbo` keep today's behavior.
- AC2: When `turboGuardrailMaxAcs` and `turboGuardrailMaxTargetFiles` are configured, the system shall delegate batch `auto` items within the configured limits to turbo, fall back to full beyond them, and refuse unforced single-run `--turbo` beyond them with a remedy message naming the configured values.
- AC3: While a forced turbo path is active (`turboBatch: on`, batch `--turbo`, or `--turbo-forced`), the system shall bypass the guardrail and record the counts and configured limits as a bypassed warning.
- AC4: If a guardrail limit is not a non-negative integer, then the system shall fail `sdw-config check` and batch start with an error naming the offending key and delegate nothing.

Architectural Approach:
Make the turbo size guardrail limits configurable as `turboGuardrailMaxAcs` (default 15) and `turboGuardrailMaxTargetFiles` (default 6), resolve them from one authority, validate them, and enforce them in batch `auto` selection and single-run `--turbo`, so a consumer can tune when turbo applies without editing skill scripts while absent keys keep today's behavior exactly. This split (00159-a) delivers parent 00159 AC1-AC4; companion 00171-b delivers the snapshot, recording, documentation, and their tests.

Test Plan:
`turboGuardrailMaxAcs: -1` (or `turboGuardrailMaxTargetFiles: -1`): expect `sdw-config check` to exit non-zero naming the key, and batch start to fail closed naming the key with nothing delegated.
```

