# Step 3 Artifact: DAG Plan

- **Specification Slug:** 00112-us-151-after-promoting-a-sandboxed-run
- **Run ID:** run-1797158728730-00112-us-151-after-promoting-a
- **Step:** 3 (DAG Generation)
- **Status:** completed
- **Generated At:** 2026-12-13T10:45:29.529Z

## Complexity Analysis

- **Level:** standard
- **Acceptance Criteria Count:** 5
- **Detected Touchpoints:** cli, state, vcs, pr, ui

## Task Decomposition

| Task ID | Title | Dependencies | Covered ACs | Target Files |
|---|---|---|---|---|
| task-1-test | 00112-us-151-after-promoting-a-sandboxed-run — Test Authoring (Core Logic & Foundation) | none | AC1, AC2, AC3 | inferred |
| task-1-impl | 00112-us-151-after-promoting-a-sandboxed-run — Core Logic & Foundation | task-1-test | AC1, AC2, AC3 | `skills/sdw-run/scripts/sdw_run.cjs`<br>`skills/sdw-run/scripts/sandbox.cjs` |
| task-2-test | 00112-us-151-after-promoting-a-sandboxed-run — Test Authoring (Workflows & Integration) | task-1-impl | AC4, AC5 | inferred |
| task-2-impl | 00112-us-151-after-promoting-a-sandboxed-run — Workflows & Integration | task-2-test | AC4, AC5 | `skills/sdw-run/scripts/sdw_run.cjs`<br>`skills/sdw-run/scripts/sandbox.cjs` |

## Task Context Prompts

### Context Prompt: `task-1-test` — 00112-us-151-after-promoting-a-sandboxed-run — Test Authoring (Core Logic & Foundation)

```markdown
You are authoring tests for Task 1 of "00112-us-151-after-promoting-a-sandboxed-run". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: The system shall prompt, on successful promote to `ship-ready`, whether to remove the promoted run's sandbox clone, with default `no`.
- AC2: The system shall delete the clone directory and retain sandbox metadata/report on confirmation, equivalent to `sandbox clean --run-id <runId>`.
- AC3: The system shall not block on a prompt in non-interactive/unattended contexts, shall keep the files, and shall print the `sandbox clean` follow-up command.

Architectural Approach:
Establish deterministic architectural standards, test criteria, and automated verification boundaries for After promoting a sandboxed run, ask developer whether to remove the promoted sandbox files.

Test Plan:
Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
```

### Context Prompt: `task-1-impl` — 00112-us-151-after-promoting-a-sandboxed-run — Core Logic & Foundation

```markdown
You are implementing Task 1 for "00112-us-151-after-promoting-a-sandboxed-run". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC1: The system shall prompt, on successful promote to `ship-ready`, whether to remove the promoted run's sandbox clone, with default `no`.
- AC2: The system shall delete the clone directory and retain sandbox metadata/report on confirmation, equivalent to `sandbox clean --run-id <runId>`.
- AC3: The system shall not block on a prompt in non-interactive/unattended contexts, shall keep the files, and shall print the `sandbox clean` follow-up command.

Architectural Approach:
Establish deterministic architectural standards, test criteria, and automated verification boundaries for After promoting a sandboxed run, ask developer whether to remove the promoted sandbox files.

Test Plan:
Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
```

### Context Prompt: `task-2-test` — 00112-us-151-after-promoting-a-sandboxed-run — Test Authoring (Workflows & Integration)

```markdown
You are authoring tests for Task 2 of "00112-us-151-after-promoting-a-sandboxed-run". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC4: The system shall never offer removal after a refused, conflicted, or `pending-eval` promotion.
- AC5: The system shall pass the full test suite (`npm test` on Node 22), with tests covering prompt-confirm removal, prompt-decline retention, non-interactive skip, and no prompt on failed promote.

Architectural Approach:
Establish deterministic architectural standards, test criteria, and automated verification boundaries for After promoting a sandboxed run, ask developer whether to remove the promoted sandbox files.

Test Plan:
Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
```

### Context Prompt: `task-2-impl` — 00112-us-151-after-promoting-a-sandboxed-run — Workflows & Integration

```markdown
You are implementing Task 2 for "00112-us-151-after-promoting-a-sandboxed-run". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC4: The system shall never offer removal after a refused, conflicted, or `pending-eval` promotion.
- AC5: The system shall pass the full test suite (`npm test` on Node 22), with tests covering prompt-confirm removal, prompt-decline retention, non-interactive skip, and no prompt on failed promote.

Architectural Approach:
Establish deterministic architectural standards, test criteria, and automated verification boundaries for After promoting a sandboxed run, ask developer whether to remove the promoted sandbox files.

Test Plan:
Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
```

