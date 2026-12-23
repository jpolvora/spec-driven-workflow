# Step 3 Artifact: DAG Plan

- **Specification Slug:** 00105-us-141-improve-spec-brief-quality-so-im
- **Run ID:** run-1797144572895-00105-us-141-improve-spec-brie
- **Step:** 3 (DAG Generation)
- **Status:** completed
- **Generated At:** 2026-12-13T06:49:33.725Z

## Complexity Analysis

- **Level:** standard
- **Acceptance Criteria Count:** 6
- **Detected Touchpoints:** cli, state, vcs, pr, ui

## Task Decomposition

| Task ID | Title | Dependencies | Covered ACs | Target Files |
|---|---|---|---|---|
| task-1-test | 00105-us-141-improve-spec-brief-quality-so-im — Test Authoring (Core Logic & Foundation) | none | AC1, AC2, AC3 | inferred |
| task-1-impl | 00105-us-141-improve-spec-brief-quality-so-im — Core Logic & Foundation | task-1-test | AC1, AC2, AC3 | `skills/sdw-spec/references/spec_standard.md`<br>`skills/sdw-retro/references/candidate_contract.md`<br>`skills/sdw-run/scripts/implementation_runner.cjs`<br>`skills/sdw-run/scripts/review_evaluator.cjs`<br>`FEATURES.md` |
| task-2-test | 00105-us-141-improve-spec-brief-quality-so-im — Test Authoring (Workflows & Integration) | task-1-impl | AC4, AC5, AC6 | inferred |
| task-2-impl | 00105-us-141-improve-spec-brief-quality-so-im — Workflows & Integration | task-2-test | AC4, AC5, AC6 | `skills/sdw-spec/references/spec_standard.md`<br>`skills/sdw-retro/references/candidate_contract.md`<br>`skills/sdw-run/scripts/implementation_runner.cjs`<br>`skills/sdw-run/scripts/review_evaluator.cjs`<br>`FEATURES.md` |

## Task Context Prompts

### Context Prompt: `task-1-test` — 00105-us-141-improve-spec-brief-quality-so-im — Test Authoring (Core Logic & Foundation)

```markdown
You are authoring tests for Task 1 of "00105-us-141-improve-spec-brief-quality-so-im". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: The system shall require an `Invariants & Edge Cases` section (or explicit `n/a` with reason) in imported specs, validated in authoring mode, covering producers, consumers, ordering keys, legacy data, and multi-attempt/failure-after-success sequences where applicable.
- AC2: The system shall embed a mandatory invariant-sweep requirement in implementation dispatch briefs, and evidence summaries shall list invariants considered and sibling writers checked.
- AC3: The system shall embed adversarial sequence requirements in test-author briefs for stateful specs (multi-attempt, failure-after-completion, read-only input, legacy records), with pinned exact fallback assertions.

Architectural Approach:
Establish deterministic architectural standards, test criteria, and automated verification boundaries for Improve spec/brief quality so implementation passes review in 1-2 rounds: invariant-rich specs, implementer sweep, adversarial tests, fixer re-audit.

Test Plan:
Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
```

### Context Prompt: `task-1-impl` — 00105-us-141-improve-spec-brief-quality-so-im — Core Logic & Foundation

```markdown
You are implementing Task 1 for "00105-us-141-improve-spec-brief-quality-so-im". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC1: The system shall require an `Invariants & Edge Cases` section (or explicit `n/a` with reason) in imported specs, validated in authoring mode, covering producers, consumers, ordering keys, legacy data, and multi-attempt/failure-after-success sequences where applicable.
- AC2: The system shall embed a mandatory invariant-sweep requirement in implementation dispatch briefs, and evidence summaries shall list invariants considered and sibling writers checked.
- AC3: The system shall embed adversarial sequence requirements in test-author briefs for stateful specs (multi-attempt, failure-after-completion, read-only input, legacy records), with pinned exact fallback assertions.

Architectural Approach:
Establish deterministic architectural standards, test criteria, and automated verification boundaries for Improve spec/brief quality so implementation passes review in 1-2 rounds: invariant-rich specs, implementer sweep, adversarial tests, fixer re-audit.

Test Plan:
Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
```

### Context Prompt: `task-2-test` — 00105-us-141-improve-spec-brief-quality-so-im — Test Authoring (Workflows & Integration)

```markdown
You are authoring tests for Task 2 of "00105-us-141-improve-spec-brief-quality-so-im". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC4: The system shall embed a post-fix producer/consumer re-audit requirement in fixer briefs, with regression tests per finding.
- AC5: The retro candidate contract shall carry optional invariant/consumer hints that `sdw-spec import` lifts into the enriched section.
- AC6: The system shall describe the new section and brief requirements consistently in `spec_standard.md`, `orchestrator_protocol.md`, and affected `SKILL.md` files, updating `FEATURES.md` when behavior changes.

Architectural Approach:
Establish deterministic architectural standards, test criteria, and automated verification boundaries for Improve spec/brief quality so implementation passes review in 1-2 rounds: invariant-rich specs, implementer sweep, adversarial tests, fixer re-audit.

Test Plan:
Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
```

### Context Prompt: `task-2-impl` — 00105-us-141-improve-spec-brief-quality-so-im — Workflows & Integration

```markdown
You are implementing Task 2 for "00105-us-141-improve-spec-brief-quality-so-im". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC4: The system shall embed a post-fix producer/consumer re-audit requirement in fixer briefs, with regression tests per finding.
- AC5: The retro candidate contract shall carry optional invariant/consumer hints that `sdw-spec import` lifts into the enriched section.
- AC6: The system shall describe the new section and brief requirements consistently in `spec_standard.md`, `orchestrator_protocol.md`, and affected `SKILL.md` files, updating `FEATURES.md` when behavior changes.

Architectural Approach:
Establish deterministic architectural standards, test criteria, and automated verification boundaries for Improve spec/brief quality so implementation passes review in 1-2 rounds: invariant-rich specs, implementer sweep, adversarial tests, fixer re-audit.

Test Plan:
Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
```

