# Step 3 Artifact: DAG Plan

- **Specification Slug:** 00133-us-201-harness-auto-detection-add-agy-d
- **Run ID:** run-1797239248247-00133-us-201-harness-auto-dete
- **Step:** 3 (DAG Generation)
- **Status:** completed
- **Generated At:** 2026-12-14T09:07:29.057Z

## Complexity Analysis

- **Level:** complex
- **Acceptance Criteria Count:** 7
- **Detected Touchpoints:** cli, state, vcs, pr, ui

## Task Decomposition

| Task ID | Title | Dependencies | Covered ACs | Target Files |
|---|---|---|---|---|
| task-1-test | 00133-us-201-harness-auto-detection-add-agy-d — Test Authoring (Core Logic & Foundation) | none | AC1, AC2 | `tests/sdw_harness_adapters.test.cjs` |
| task-1-impl | 00133-us-201-harness-auto-detection-add-agy-d — Core Logic & Foundation | task-1-test | AC1, AC2 | `skills/sdw-run/scripts/harness_adapters.cjs`<br>`.github/workflows/agentic-code-review.yml`<br>`skills/sdw-run/references/orchestrator_protocol.md` |
| task-2-test | 00133-us-201-harness-auto-detection-add-agy-d — Test Authoring (Workflows & Integration) | task-1-impl | AC3, AC4 | `tests/sdw_harness_adapters.test.cjs` |
| task-2-impl | 00133-us-201-harness-auto-detection-add-agy-d — Workflows & Integration | task-2-test | AC3, AC4 | `skills/sdw-config/references/config.schema.json`<br>`skills/sdw-router/references/consumer_agents_setup.md`<br>`skills/sdw-rules/scripts/sdw_rules.cjs` |
| task-3-test | 00133-us-201-harness-auto-detection-add-agy-d — Test Authoring (Task 3) | task-2-impl | AC5, AC6 | `tests/sdw_harness_adapters.test.cjs` |
| task-3-impl | 00133-us-201-harness-auto-detection-add-agy-d — Task 3 | task-3-test | AC5, AC6 | `.sdw/specs/00078-sdw-harness-adapters-and-agent-agnostic-dispatch.md`<br>`.sdw/specs/00091-feat-add-dsh-deepseek-harness-as-an-auto.md`<br>`.sdw/specs/00022-sdw-harness-diagnostics.md` |
| task-4-test | 00133-us-201-harness-auto-detection-add-agy-d — Test Authoring (Task 4) | task-3-impl | AC7 | `tests/sdw_harness_adapters.test.cjs` |
| task-4-impl | 00133-us-201-harness-auto-detection-add-agy-d — Task 4 | task-4-test | AC7 | `.sdw/config.schema.json`<br>`skills/sdw-config/scripts/sdw_config.cjs` |

## Task Context Prompts

### Context Prompt: `00133-task-1-test` — 00133-us-201-harness-auto-detection-add-agy-d — Test Authoring (Core Logic & Foundation)

```markdown
You are authoring tests for Task 1 of "00133-us-201-harness-auto-detection-add-agy-d". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: When an adapter name is given as a canonical id or a registered alias (`agy`, `antigravity`, `dsh`, `deepseek-harness`, `muse`, `meta-muse`, `grok`, `cursor`, `cursor-cli`, `cursor-sdk`, `cursor-sdk-engine`, `opencode`, `opencode2`, `claude`, `claude-code`, `unknown`, `generic`), the system shall resolve it to the documented canonical adapter.
- AC2: When only the markers of one adapter are present, the system shall detect that adapter, with a per-adapter test setting only those markers.

Architectural Approach:
Establish deterministic architectural standards, test criteria, and automated verification boundaries for Harness auto-detection: add agy, dsh, muse, grok/Cursor SDK and refresh the adapter matrix.

Test Plan:
Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
```

### Context Prompt: `00133-task-1-impl` — 00133-us-201-harness-auto-detection-add-agy-d — Core Logic & Foundation

```markdown
You are implementing Task 1 for "00133-us-201-harness-auto-detection-add-agy-d". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC1: When an adapter name is given as a canonical id or a registered alias (`agy`, `antigravity`, `dsh`, `deepseek-harness`, `muse`, `meta-muse`, `grok`, `cursor`, `cursor-cli`, `cursor-sdk`, `cursor-sdk-engine`, `opencode`, `opencode2`, `claude`, `claude-code`, `unknown`, `generic`), the system shall resolve it to the documented canonical adapter.
- AC2: When only the markers of one adapter are present, the system shall detect that adapter, with a per-adapter test setting only those markers.

Architectural Approach:
Establish deterministic architectural standards, test criteria, and automated verification boundaries for Harness auto-detection: add agy, dsh, muse, grok/Cursor SDK and refresh the adapter matrix.

Test Plan:
Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
```

### Context Prompt: `00133-task-2-test` — 00133-us-201-harness-auto-detection-add-agy-d — Test Authoring (Workflows & Integration)

```markdown
You are authoring tests for Task 2 of "00133-us-201-harness-auto-detection-add-agy-d". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC3: When markers of more than one adapter match, the system shall resolve the winner by the documented precedence order and diagnostics shall name every matching adapter and marker.
- AC4: When no adapter markers match, the system shall resolve to `generic` and diagnostics shall list the inspected markers.

Architectural Approach:
Establish deterministic architectural standards, test criteria, and automated verification boundaries for Harness auto-detection: add agy, dsh, muse, grok/Cursor SDK and refresh the adapter matrix.

Test Plan:
Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
```

### Context Prompt: `00133-task-2-impl` — 00133-us-201-harness-auto-detection-add-agy-d — Workflows & Integration

```markdown
You are implementing Task 2 for "00133-us-201-harness-auto-detection-add-agy-d". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC3: When markers of more than one adapter match, the system shall resolve the winner by the documented precedence order and diagnostics shall name every matching adapter and marker.
- AC4: When no adapter markers match, the system shall resolve to `generic` and diagnostics shall list the inspected markers.

Architectural Approach:
Establish deterministic architectural standards, test criteria, and automated verification boundaries for Harness auto-detection: add agy, dsh, muse, grok/Cursor SDK and refresh the adapter matrix.

Test Plan:
Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
```

### Context Prompt: `00133-task-3-test` — 00133-us-201-harness-auto-detection-add-agy-d — Test Authoring (Task 3)

```markdown
You are authoring tests for Task 3 of "00133-us-201-harness-auto-detection-add-agy-d". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC5: When harness diagnostics are requested for a task context, the system shall name the resolved adapter, the matched marker (or none), and the emitted dispatch command.
- AC6: The system shall drive `VALID_ADAPTERS` and the `harness.adapter` config schema enum from the one registry, so no adapter id or alias exists in one place but not another.

Architectural Approach:
Establish deterministic architectural standards, test criteria, and automated verification boundaries for Harness auto-detection: add agy, dsh, muse, grok/Cursor SDK and refresh the adapter matrix.

Test Plan:
Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
```

### Context Prompt: `00133-task-3-impl` — 00133-us-201-harness-auto-detection-add-agy-d — Task 3

```markdown
You are implementing Task 3 for "00133-us-201-harness-auto-detection-add-agy-d". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC5: When harness diagnostics are requested for a task context, the system shall name the resolved adapter, the matched marker (or none), and the emitted dispatch command.
- AC6: The system shall drive `VALID_ADAPTERS` and the `harness.adapter` config schema enum from the one registry, so no adapter id or alias exists in one place but not another.

Architectural Approach:
Establish deterministic architectural standards, test criteria, and automated verification boundaries for Harness auto-detection: add agy, dsh, muse, grok/Cursor SDK and refresh the adapter matrix.

Test Plan:
Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
```

### Context Prompt: `00133-task-4-test` — 00133-us-201-harness-auto-detection-add-agy-d — Test Authoring (Task 4)

```markdown
You are authoring tests for Task 4 of "00133-us-201-harness-auto-detection-add-agy-d". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC7: The system shall pass `node skills/sdw-rules/scripts/sdw_rules.cjs doctor` and `npm test`.

Architectural Approach:
Establish deterministic architectural standards, test criteria, and automated verification boundaries for Harness auto-detection: add agy, dsh, muse, grok/Cursor SDK and refresh the adapter matrix.

Test Plan:
Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
```

### Context Prompt: `00133-task-4-impl` — 00133-us-201-harness-auto-detection-add-agy-d — Task 4

```markdown
You are implementing Task 4 for "00133-us-201-harness-auto-detection-add-agy-d". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC7: The system shall pass `node skills/sdw-rules/scripts/sdw_rules.cjs doctor` and `npm test`.

Architectural Approach:
Establish deterministic architectural standards, test criteria, and automated verification boundaries for Harness auto-detection: add agy, dsh, muse, grok/Cursor SDK and refresh the adapter matrix.

Test Plan:
Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
```

