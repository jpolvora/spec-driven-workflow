# Step 3 Artifact: DAG Plan

- **Specification Slug:** 00116-us-157-fault-injection-gate-prove-tests
- **Run ID:** run-1797147373721-00116-us-157-fault-injection-g
- **Step:** 3 (DAG Generation)
- **Status:** completed
- **Generated At:** 2026-12-13T07:36:14.549Z

## Complexity Analysis

- **Level:** complex
- **Acceptance Criteria Count:** 9
- **Detected Touchpoints:** cli, state, vcs, pr, ui

## Task Decomposition

| Task ID | Title | Dependencies | Covered ACs | Target Files |
|---|---|---|---|---|
| task-1-test | 00116-us-157-fault-injection-gate-prove-tests — Test Authoring (Core Logic & Foundation) | none | AC1, AC2, AC3 | inferred |
| task-1-impl | 00116-us-157-fault-injection-gate-prove-tests — Core Logic & Foundation | task-1-test | AC1, AC2, AC3 | `.sdw/specs/index.specs.md`<br>`.sdw/config.json`<br>`skills/sdw-run/scripts/fault_injection.cjs` |
| task-2-test | 00116-us-157-fault-injection-gate-prove-tests — Test Authoring (Workflows & Integration) | task-1-impl | AC4, AC5, AC6 | inferred |
| task-2-impl | 00116-us-157-fault-injection-gate-prove-tests — Workflows & Integration | task-2-test | AC4, AC5, AC6 | `skills/sdw-rules/scripts/sdw_rules.cjs`<br>`.sdw/config.schema.json`<br>`.sdw/directory-structure.md` |
| task-3-test | 00116-us-157-fault-injection-gate-prove-tests — Test Authoring (Task 3) | task-2-impl | AC7, AC8, AC9 | inferred |
| task-3-impl | 00116-us-157-fault-injection-gate-prove-tests — Task 3 | task-3-test | AC7, AC8, AC9 | `.sdw/faults.json`<br>`.sdw/specs/00018-sdw-fresh-verify-adversarial-audit.md` |

## Task Context Prompts

### Context Prompt: `task-1-test` — 00116-us-157-fault-injection-gate-prove-tests — Test Authoring (Core Logic & Foundation)

```markdown
You are authoring tests for Task 1 of "00116-us-157-fault-injection-gate-prove-tests". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: The system shall cLI anchor exists with documented exit codes: `0` = all faults detected, `1` = at least one fault undetected, `2` = invalid fault or isolation failure (fail closed, no mutations).
- AC2: The system shall `--json` report carries the per-fault schema above, including `restored: true` with a hash check for every applied fault.
- AC3: The system shall faults are applied only in isolation; a test proves the working tree is byte-identical after detected, undetected, and invalid runs, including with unrelated dirty files present.

Architectural Approach:
Establish deterministic architectural standards, test criteria, and automated verification boundaries for Fault injection gate: prove tests can fail for the right reason (lean successor to archived spec 00018).

Test Plan:
Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
```

### Context Prompt: `task-1-impl` — 00116-us-157-fault-injection-gate-prove-tests — Core Logic & Foundation

```markdown
You are implementing Task 1 for "00116-us-157-fault-injection-gate-prove-tests". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC1: The system shall cLI anchor exists with documented exit codes: `0` = all faults detected, `1` = at least one fault undetected, `2` = invalid fault or isolation failure (fail closed, no mutations).
- AC2: The system shall `--json` report carries the per-fault schema above, including `restored: true` with a hash check for every applied fault.
- AC3: The system shall faults are applied only in isolation; a test proves the working tree is byte-identical after detected, undetected, and invalid runs, including with unrelated dirty files present.

Architectural Approach:
Establish deterministic architectural standards, test criteria, and automated verification boundaries for Fault injection gate: prove tests can fail for the right reason (lean successor to archived spec 00018).

Test Plan:
Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
```

### Context Prompt: `task-2-test` — 00116-us-157-fault-injection-gate-prove-tests — Test Authoring (Workflows & Integration)

```markdown
You are authoring tests for Task 2 of "00116-us-157-fault-injection-gate-prove-tests". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC4: The system shall a fault whose anchor is absent or ambiguous changes no file and exits `2`.
- AC5: The system shall an undetected fault (seeded in a fixture where tests genuinely cannot catch it) exits `1` and names the requirement as unverified in the report/console.
- AC6: The system shall at least 4 seeded faults in this repo's dogfood catalog are each proven `detected` by the existing test suite.

Architectural Approach:
Establish deterministic architectural standards, test criteria, and automated verification boundaries for Fault injection gate: prove tests can fail for the right reason (lean successor to archived spec 00018).

Test Plan:
Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
```

### Context Prompt: `task-2-impl` — 00116-us-157-fault-injection-gate-prove-tests — Workflows & Integration

```markdown
You are implementing Task 2 for "00116-us-157-fault-injection-gate-prove-tests". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC4: The system shall a fault whose anchor is absent or ambiguous changes no file and exits `2`.
- AC5: The system shall an undetected fault (seeded in a fixture where tests genuinely cannot catch it) exits `1` and names the requirement as unverified in the report/console.
- AC6: The system shall at least 4 seeded faults in this repo's dogfood catalog are each proven `detected` by the existing test suite.

Architectural Approach:
Establish deterministic architectural standards, test criteria, and automated verification boundaries for Fault injection gate: prove tests can fail for the right reason (lean successor to archived spec 00018).

Test Plan:
Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
```

### Context Prompt: `task-3-test` — 00116-us-157-fault-injection-gate-prove-tests — Test Authoring (Task 3)

```markdown
You are authoring tests for Task 3 of "00116-us-157-fault-injection-gate-prove-tests". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC7: The system shall `npm test` passes and `node skills/sdw-rules/scripts/sdw_rules.cjs doctor` passes.
- AC8: The system shall any new config key is synced across `.sdw/config.json`, `.sdw/config.schema.json`, the owning skill protocol, and `.sdw/directory-structure.md` in the same change.
- AC9: The system shall the implementing PR description explicitly lists what was **not** revived from spec 00018 (verifier agent, scratch-worktree lifecycle, `audit` command, ship-blocking verdicts) and why, so the lean scope decision is auditable.

Architectural Approach:
Establish deterministic architectural standards, test criteria, and automated verification boundaries for Fault injection gate: prove tests can fail for the right reason (lean successor to archived spec 00018).

Test Plan:
Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
```

### Context Prompt: `task-3-impl` — 00116-us-157-fault-injection-gate-prove-tests — Task 3

```markdown
You are implementing Task 3 for "00116-us-157-fault-injection-gate-prove-tests". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC7: The system shall `npm test` passes and `node skills/sdw-rules/scripts/sdw_rules.cjs doctor` passes.
- AC8: The system shall any new config key is synced across `.sdw/config.json`, `.sdw/config.schema.json`, the owning skill protocol, and `.sdw/directory-structure.md` in the same change.
- AC9: The system shall the implementing PR description explicitly lists what was **not** revived from spec 00018 (verifier agent, scratch-worktree lifecycle, `audit` command, ship-blocking verdicts) and why, so the lean scope decision is auditable.

Architectural Approach:
Establish deterministic architectural standards, test criteria, and automated verification boundaries for Fault injection gate: prove tests can fail for the right reason (lean successor to archived spec 00018).

Test Plan:
Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
```

