# Step 3 Artifact: DAG Plan

- **Specification Slug:** 00097-us-47-00030-sdw-complexity-gated-dag-pl
- **Run ID:** run-1797054566805-00097-us-47-00030-sdw-complexi
- **Step:** 3 (DAG Generation)
- **Status:** completed
- **Generated At:** 2026-12-12T05:49:27.518Z

## Complexity Analysis

- **Level:** complex
- **Acceptance Criteria Count:** 25
- **Detected Touchpoints:** cli, state, vcs, pr, ui

## Task Decomposition

| Task ID | Title | Dependencies | Covered ACs | Target Files |
|---|---|---|---|---|
| task-1-test | 00097-us-47-00030-sdw-complexity-gated-dag-pl — Test Authoring (Core Logic & Foundation) | none | AC1, AC2, AC3, AC4, AC5, AC6, AC7, AC8, AC9, AC10, AC11, AC12, AC13 | `tests/sdw_dag_micro.test.cjs` |
| task-1-impl | 00097-us-47-00030-sdw-complexity-gated-dag-pl — Core Logic & Foundation | task-1-test | AC1, AC2, AC3, AC4, AC5, AC6, AC7, AC8, AC9, AC10, AC11, AC12, AC13 | `skills/sdw-orch/scripts/dag_planner.cjs`<br>`skills/sdw-orch/scripts/sdw_orch.cjs`<br>`skills/sdw-orch/scripts/implementation_runner.cjs`<br>`skills/sdw-config/scripts/sdw_config.cjs`<br>`.sdw/config.schema.json`<br>`skills/sdw-orch/SKILL.md`<br>`references/orchestrator_protocol.md`<br>`skills/sdw-config/references/config_spec.md`<br>`.sdw/config.json`<br>`skills/sdw-spec/scripts/sdw_spec.cjs`<br>`skills/sdw-spec/scripts/validate_spec.cjs`<br>`.sdw/specs/00030-sdw-micro-task-dag-planning.md` |
| task-2-test | 00097-us-47-00030-sdw-complexity-gated-dag-pl — Test Authoring (Workflows & Integration) | task-1-impl | AC14, AC15, AC16, AC17, AC18, AC19, AC20, AC21, AC22, AC23, AC24, AC25 | `tests/sdw_dag_micro.test.cjs` |
| task-2-impl | 00097-us-47-00030-sdw-complexity-gated-dag-pl — Workflows, Verification & PR Integration | task-2-test | AC14, AC15, AC16, AC17, AC18, AC19, AC20, AC21, AC22, AC23, AC24, AC25 | `skills/sdw-orch/scripts/dag_planner.cjs`<br>`skills/sdw-orch/scripts/sdw_orch.cjs`<br>`skills/sdw-orch/scripts/implementation_runner.cjs`<br>`skills/sdw-config/scripts/sdw_config.cjs`<br>`.sdw/config.schema.json`<br>`skills/sdw-orch/SKILL.md`<br>`references/orchestrator_protocol.md`<br>`skills/sdw-config/references/config_spec.md`<br>`.sdw/config.json`<br>`skills/sdw-spec/scripts/sdw_spec.cjs`<br>`skills/sdw-spec/scripts/validate_spec.cjs`<br>`.sdw/specs/00030-sdw-micro-task-dag-planning.md` |

## Task Context Prompts

### Context Prompt: `task-1-test` — 00097-us-47-00030-sdw-complexity-gated-dag-pl — Test Authoring (Core Logic & Foundation)

```markdown
You are authoring tests for Task 1 (Core Logic) of "00097-us-47-00030-sdw-complexity-gated-dag-pl". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: The system shall classify every refined specification as low, standard, or complex complexity.
- AC2: When the classifier runs, the system shall consume declared acceptance criteria plus Step 2 blueprint target files.
- AC3: If the acceptance count is four or fewer, then the system shall assign low complexity.
- AC4: If the acceptance count is between five and ten, then the system shall assign standard complexity.
- AC5: If the acceptance count exceeds ten, then the system shall assign complex complexity.
- AC6: If touchpoints reach three while acceptance count reaches seven, then the system shall assign complex complexity.
- AC7: When complexity is low, the system shall emit exactly one execution unit for subagent dispatch (one task, or one test-author plus one implementation task when test segregation is enabled).
- AC8: When complexity is standard, the system shall emit exactly two execution units using the foundation-plus-integration split (each unit is one task, or one test-author plus one implementation task when test segregation is enabled).
- AC9: When complexity is complex, the system shall emit between three and five execution units.
- AC10: When complexity is complex, the system shall order acceptance criteria by declaration order with at most five per execution unit.
- AC11: When complexity is complex, the system shall slice production target files by blueprint order with at most three per execution unit, assigning any remainder to the last unit.
- AC12: The system shall assign every acceptance criterion to exactly one execution unit.
- AC13: If decomposition needs more than five execution units, then the system shall refuse the plan with a non-zero exit.

Architectural Approach:
Small tasks buy a smaller worker context per dispatch, evidence mapped to a narrow criterion set, and cheaper recovery through `task abandon`. They cost orchestrator turns. Gating task count on classified complexity keeps the fast path fast while making the fan-out path explicit and bounded. Capping at five bounds dispatch rounds; refusing beyond five enforces the one-feature-per-spec rule instead of recreating coarse tasks through merging. Recording parallelizability without executing in parallel keeps spec 00028 intact while leaving the dependency data a future parallel executor can consume. Grouping stays deterministic: acceptance criteria in declaration order, target files in blueprint order, so the same spec always yields the same DAG.

Test Plan:
Cap overflow: a specification needing six tasks at cap five exits non-zero, names the cap, and emits a two-spec split proposal; no plan is written.
```

### Context Prompt: `task-1-impl` — 00097-us-47-00030-sdw-complexity-gated-dag-pl — Core Logic & Foundation

```markdown
You are implementing Task 1 (Core Logic) for "00097-us-47-00030-sdw-complexity-gated-dag-pl". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC1: The system shall classify every refined specification as low, standard, or complex complexity.
- AC2: When the classifier runs, the system shall consume declared acceptance criteria plus Step 2 blueprint target files.
- AC3: If the acceptance count is four or fewer, then the system shall assign low complexity.
- AC4: If the acceptance count is between five and ten, then the system shall assign standard complexity.
- AC5: If the acceptance count exceeds ten, then the system shall assign complex complexity.
- AC6: If touchpoints reach three while acceptance count reaches seven, then the system shall assign complex complexity.
- AC7: When complexity is low, the system shall emit exactly one execution unit for subagent dispatch (one task, or one test-author plus one implementation task when test segregation is enabled).
- AC8: When complexity is standard, the system shall emit exactly two execution units using the foundation-plus-integration split (each unit is one task, or one test-author plus one implementation task when test segregation is enabled).
- AC9: When complexity is complex, the system shall emit between three and five execution units.
- AC10: When complexity is complex, the system shall order acceptance criteria by declaration order with at most five per execution unit.
- AC11: When complexity is complex, the system shall slice production target files by blueprint order with at most three per execution unit, assigning any remainder to the last unit.
- AC12: The system shall assign every acceptance criterion to exactly one execution unit.
- AC13: If decomposition needs more than five execution units, then the system shall refuse the plan with a non-zero exit.

Architectural Approach:
Small tasks buy a smaller worker context per dispatch, evidence mapped to a narrow criterion set, and cheaper recovery through `task abandon`. They cost orchestrator turns. Gating task count on classified complexity keeps the fast path fast while making the fan-out path explicit and bounded. Capping at five bounds dispatch rounds; refusing beyond five enforces the one-feature-per-spec rule instead of recreating coarse tasks through merging. Recording parallelizability without executing in parallel keeps spec 00028 intact while leaving the dependency data a future parallel executor can consume. Grouping stays deterministic: acceptance criteria in declaration order, target files in blueprint order, so the same spec always yields the same DAG.
```

### Context Prompt: `task-2-test` — 00097-us-47-00030-sdw-complexity-gated-dag-pl — Test Authoring (Workflows & Integration)

```markdown
You are authoring tests for Task 2 (Workflows & Integration) of "00097-us-47-00030-sdw-complexity-gated-dag-pl". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC14: When the cap refuses a plan, the system shall emit a split proposal naming two focused specifications.
- AC15: When decomposition completes, the system shall compute file disjointness across task pairs.
- AC16: The system shall record execMode with wave levels with parallelizable flags in the DAG plan.
- AC17: While parallelizable tasks exist, the system shall keep one-task-at-a-time dispatch.
- AC18: The system shall record complexity with task count with dependencies with execMode in run state.
- AC19: The system shall provide a dag preview subcommand printing the plan without side effects.
- AC20: When dag preview executes with json flag, the system shall emit task identifiers with dependencies with file lists.
- AC21: When a task is dispatched, the system shall limit its prompt to assigned acceptance criteria.
- AC22: When task finish receives out-of-scope acceptance evidence, the system shall reject the submission.
- AC23: While tasks remain incomplete, the system shall report remaining queue depth in status.
- AC24: The system shall document classifier thresholds with cap behavior in skill docs.
- AC25: The system shall cover classifier with grouping with cap using tests.

Test Plan:
Cap overflow: a specification needing six tasks at cap five exits non-zero, names the cap, and emits a two-spec split proposal; no plan is written.
```

### Context Prompt: `task-2-impl` — 00097-us-47-00030-sdw-complexity-gated-dag-pl — Workflows, Verification & PR Integration

```markdown
You are implementing Task 2 (Workflows & Integration) for "00097-us-47-00030-sdw-complexity-gated-dag-pl". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC14: When the cap refuses a plan, the system shall emit a split proposal naming two focused specifications.
- AC15: When decomposition completes, the system shall compute file disjointness across task pairs.
- AC16: The system shall record execMode with wave levels with parallelizable flags in the DAG plan.
- AC17: While parallelizable tasks exist, the system shall keep one-task-at-a-time dispatch.
- AC18: The system shall record complexity with task count with dependencies with execMode in run state.
- AC19: The system shall provide a dag preview subcommand printing the plan without side effects.
- AC20: When dag preview executes with json flag, the system shall emit task identifiers with dependencies with file lists.
- AC21: When a task is dispatched, the system shall limit its prompt to assigned acceptance criteria.
- AC22: When task finish receives out-of-scope acceptance evidence, the system shall reject the submission.
- AC23: While tasks remain incomplete, the system shall report remaining queue depth in status.
- AC24: The system shall document classifier thresholds with cap behavior in skill docs.
- AC25: The system shall cover classifier with grouping with cap using tests.

Test Plan:
Cap overflow: a specification needing six tasks at cap five exits non-zero, names the cap, and emits a two-spec split proposal; no plan is written.
```

