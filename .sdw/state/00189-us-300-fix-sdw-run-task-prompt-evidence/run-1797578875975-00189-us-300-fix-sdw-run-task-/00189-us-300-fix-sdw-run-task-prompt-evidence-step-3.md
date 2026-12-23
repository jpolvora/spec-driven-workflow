# Step 3 Artifact: DAG Plan

- **Specification Slug:** 00189-us-300-fix-sdw-run-task-prompt-evidence
- **Run ID:** run-1797578875975-00189-us-300-fix-sdw-run-task-
- **Step:** 3 (DAG Generation)
- **Status:** completed
- **Exec Mode:** sequential
- **Fallback Reason:** no-worktrees
- **Generated At:** 2026-12-18T07:28:07.052Z

## Complexity Analysis

- **Level:** standard
- **Acceptance Criteria Count:** 6
- **Detected Touchpoints:** cli, state, vcs, pr, ui

## Task Decomposition

| Task ID | Title | Dependencies | Covered ACs | Target Files |
|---|---|---|---|---|
| task-1-test | 00189-us-300-fix-sdw-run-task-prompt-evidence — Test Authoring (Core Logic & Foundation) | none | AC1, AC2, AC3 | `tests/sdw_00166_reverse_specs.test.cjs`<br>`tests/sdw_run_evidence_schema.test.cjs`<br>`tests/sdw_run_implementation.test.cjs` |
| task-1-impl | 00189-us-300-fix-sdw-run-task-prompt-evidence — Core Logic & Foundation | task-1-test | AC1, AC2, AC3 | `skills/sdw-run/scripts/sdw_run.cjs`<br>`skills/sdw-run/references/orchestrator_protocol.md`<br>`skills/sdw-run/scripts/implementation_runner.cjs`<br>`skills/sdw-run/templates/evidence-notes.md`<br>`skills/sdw-run/scripts/evidence_validator.cjs`<br>`skills/sdw-spec/scripts/validate_spec.cjs` |
| task-2-test | 00189-us-300-fix-sdw-run-task-prompt-evidence — Test Authoring (Workflows & Integration) | task-1-impl | AC4, AC5, AC6 | `tests/sdw_00166_reverse_specs.test.cjs`<br>`tests/sdw_run_evidence_schema.test.cjs`<br>`tests/sdw_run_implementation.test.cjs` |
| task-2-impl | 00189-us-300-fix-sdw-run-task-prompt-evidence — Workflows & Integration | task-2-test | AC4, AC5, AC6 | `skills/sdw-run/scripts/sdw_run.cjs`<br>`skills/sdw-run/references/orchestrator_protocol.md`<br>`skills/sdw-run/scripts/implementation_runner.cjs`<br>`skills/sdw-run/templates/evidence-notes.md`<br>`skills/sdw-run/scripts/evidence_validator.cjs`<br>`skills/sdw-spec/scripts/validate_spec.cjs` |

## Exact Files Coverage

n/a: no Exact files declared

## Task Context Prompts

### Context Prompt: `00189-task-1-test` — 00189-us-300-fix-sdw-run-task-prompt-evidence — Test Authoring (Core Logic & Foundation)

```markdown
You are authoring tests for Task 1 of "00189-us-300-fix-sdw-run-task-prompt-evidence". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: The system shall document `exactFileWaivers` in every generated task prompt evidence schema, including the accepted entry shape and guidance to record a waiver with a non-empty reason for an exact-file path intentionally left unchanged.
- AC2: When a worker leaves an exact-file path inside its write set unchanged and records a waiver with a non-empty reason in the documented shape, the system shall accept the evidence at `task finish` without host amendment.
- AC3: When an exact-file path inside the write set is neither changed nor waived, the system shall still reject the evidence at `task finish` and name the path (existing protection retained).

Architectural Approach:
Generated task prompts shall document every worker-actionable evidence field that `task finish` accepts, so a worker executing its prompt exactly as written cannot be rejected for an undisclosed field.

Test Plan:
Exact-file path left unaddressed without waiver: rejection names the path; task stays dispatched.
```

### Context Prompt: `00189-task-1-impl` — 00189-us-300-fix-sdw-run-task-prompt-evidence — Core Logic & Foundation

```markdown
You are implementing Task 1 for "00189-us-300-fix-sdw-run-task-prompt-evidence". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC1: The system shall document `exactFileWaivers` in every generated task prompt evidence schema, including the accepted entry shape and guidance to record a waiver with a non-empty reason for an exact-file path intentionally left unchanged.
- AC2: When a worker leaves an exact-file path inside its write set unchanged and records a waiver with a non-empty reason in the documented shape, the system shall accept the evidence at `task finish` without host amendment.
- AC3: When an exact-file path inside the write set is neither changed nor waived, the system shall still reject the evidence at `task finish` and name the path (existing protection retained).

Architectural Approach:
Generated task prompts shall document every worker-actionable evidence field that `task finish` accepts, so a worker executing its prompt exactly as written cannot be rejected for an undisclosed field.

Test Plan:
Exact-file path left unaddressed without waiver: rejection names the path; task stays dispatched.
```

### Context Prompt: `00189-task-2-test` — 00189-us-300-fix-sdw-run-task-prompt-evidence — Test Authoring (Workflows & Integration)

```markdown
You are authoring tests for Task 2 of "00189-us-300-fix-sdw-run-task-prompt-evidence". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC4: The generated prompt evidence schema shall document every other worker-actionable finish field confirmed by the audit (including `noChange`/`noChangeReason` eligibility where applicable), while host-only Step 3 coverage waivers shall not be presented as worker evidence fields.
- AC5: The system shall continue to document `acEvidence` conditionally in turbo task prompts as today, and shall keep non-turbo prompt rendering deterministic.
- AC6: If a worker-actionable field accepted by `task finish` is missing from the generated prompt schema, then the contract tests shall fail, and `npm test` shall pass on Node 22.

Architectural Approach:
Generated task prompts shall document every worker-actionable evidence field that `task finish` accepts, so a worker executing its prompt exactly as written cannot be rejected for an undisclosed field.

Test Plan:
Exact-file path left unaddressed without waiver: rejection names the path; task stays dispatched.
```

### Context Prompt: `00189-task-2-impl` — 00189-us-300-fix-sdw-run-task-prompt-evidence — Workflows & Integration

```markdown
You are implementing Task 2 for "00189-us-300-fix-sdw-run-task-prompt-evidence". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC4: The generated prompt evidence schema shall document every other worker-actionable finish field confirmed by the audit (including `noChange`/`noChangeReason` eligibility where applicable), while host-only Step 3 coverage waivers shall not be presented as worker evidence fields.
- AC5: The system shall continue to document `acEvidence` conditionally in turbo task prompts as today, and shall keep non-turbo prompt rendering deterministic.
- AC6: If a worker-actionable field accepted by `task finish` is missing from the generated prompt schema, then the contract tests shall fail, and `npm test` shall pass on Node 22.

Architectural Approach:
Generated task prompts shall document every worker-actionable evidence field that `task finish` accepts, so a worker executing its prompt exactly as written cannot be rejected for an undisclosed field.

Test Plan:
Exact-file path left unaddressed without waiver: rejection names the path; task stays dispatched.
```

