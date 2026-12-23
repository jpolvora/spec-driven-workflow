# Step 3 Artifact: DAG Plan

- **Specification Slug:** 00174-us-263-feat-sdw-run-give-every-dispatch
- **Run ID:** run-1797413382374-00174-us-263-feat-sdw-run-give
- **Step:** 3 (DAG Generation)
- **Status:** completed
- **Generated At:** 2026-12-16T09:29:43.364Z

## Complexity Analysis

- **Level:** standard
- **Acceptance Criteria Count:** 6
- **Detected Touchpoints:** cli, state, vcs, pr, ui

## Task Decomposition

| Task ID | Title | Dependencies | Covered ACs | Target Files |
|---|---|---|---|---|
| task-1-test | 00174-us-263-feat-sdw-run-give-every-dispatch — Test Authoring (Core Logic & Foundation) | none | AC1, AC2, AC3 | `tests/sdw_site.test.cjs`<br>`tests/sdw_site_interactions.test.cjs` |
| task-1-impl | 00174-us-263-feat-sdw-run-give-every-dispatch — Core Logic & Foundation | task-1-test | AC1, AC2, AC3 | `skills/sdw-run/references/orchestrator_protocol.md`<br>`skills/sdw-run/references/role_briefs.md`<br>`skills/sdw-run/scripts/prompt_templates.cjs`<br>`skills/sdw-run/scripts/worker_environment.cjs`<br>`.sdw/config.json`<br>`scripts/build-site.cjs`<br>`skills/sdw-spec/scripts/validate_spec.cjs`<br>`.sdw/specs/00174-us-263-feat-sdw-run-give-every-dispatch.md`<br>`skills/sdw-rules/scripts/sdw_rules.cjs` |
| task-2-test | 00174-us-263-feat-sdw-run-give-every-dispatch — Test Authoring (Workflows & Integration) | task-1-impl | AC4, AC5, AC6 | `tests/sdw_site.test.cjs`<br>`tests/sdw_site_interactions.test.cjs` |
| task-2-impl | 00174-us-263-feat-sdw-run-give-every-dispatch — Workflows & Integration | task-2-test | AC4, AC5, AC6 | `skills/sdw-run/references/orchestrator_protocol.md`<br>`skills/sdw-run/references/role_briefs.md`<br>`skills/sdw-run/scripts/prompt_templates.cjs`<br>`skills/sdw-run/scripts/worker_environment.cjs`<br>`.sdw/config.json`<br>`scripts/build-site.cjs`<br>`skills/sdw-spec/scripts/validate_spec.cjs`<br>`.sdw/specs/00174-us-263-feat-sdw-run-give-every-dispatch.md`<br>`skills/sdw-rules/scripts/sdw_rules.cjs` |

## Task Context Prompts

### Context Prompt: `00174-task-1-test` — 00174-us-263-feat-sdw-run-give-every-dispatch — Test Authoring (Core Logic & Foundation)

```markdown
You are authoring tests for Task 1 of "00174-us-263-feat-sdw-run-give-every-dispatch". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: The system shall provide a single role brief catalog in `skills/sdw-run/references/role_briefs.md` keyed by role id, covering planner, test author, implementer, judge, reviewer, review fixer, ship, retro, refiner, and split judge.
- AC2: When a dispatch prompt is rendered, the system shall place that role's brief at the top of the prompt, before the environment and scope sections.
- AC3: The system shall render each brief's dispatch identity with the resolved provider, model, effective effort, and harness, and shall state the deviation when the effective effort differs from the requested effort.

Architectural Approach:
Every prompt the orchestrator emits opens with a short brief that says who the dispatched agent is: the role's mission, the expertise it is expected to apply, its explicit non-goals, and the model, effort, provider, and harness actually in effect for that dispatch. The brief comes from one catalog keyed by role id, so tightening a role is a one-file change.

Test Plan:
Catalog missing a dispatched role: expect the `unresolved role brief` marker and a successful dispatch, not a crash.
```

### Context Prompt: `00174-task-1-impl` — 00174-us-263-feat-sdw-run-give-every-dispatch — Core Logic & Foundation

```markdown
You are implementing Task 1 for "00174-us-263-feat-sdw-run-give-every-dispatch". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC1: The system shall provide a single role brief catalog in `skills/sdw-run/references/role_briefs.md` keyed by role id, covering planner, test author, implementer, judge, reviewer, review fixer, ship, retro, refiner, and split judge.
- AC2: When a dispatch prompt is rendered, the system shall place that role's brief at the top of the prompt, before the environment and scope sections.
- AC3: The system shall render each brief's dispatch identity with the resolved provider, model, effective effort, and harness, and shall state the deviation when the effective effort differs from the requested effort.

Architectural Approach:
Every prompt the orchestrator emits opens with a short brief that says who the dispatched agent is: the role's mission, the expertise it is expected to apply, its explicit non-goals, and the model, effort, provider, and harness actually in effect for that dispatch. The brief comes from one catalog keyed by role id, so tightening a role is a one-file change.

Test Plan:
Catalog missing a dispatched role: expect the `unresolved role brief` marker and a successful dispatch, not a crash.
```

### Context Prompt: `00174-task-2-test` — 00174-us-263-feat-sdw-run-give-every-dispatch — Test Authoring (Workflows & Integration)

```markdown
You are authoring tests for Task 2 of "00174-us-263-feat-sdw-run-give-every-dispatch". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC4: If a role, model, effort, provider, or harness cannot be resolved, then the system shall render a named `unresolved` marker and continue the dispatch instead of failing the run.
- AC5: The system shall keep the role brief catalog free of vendor names, model names, harness-specific tool or command names, and capability assumptions, except the rendered identity block.
- AC6: The system shall not restate or override acceptance criteria, scope fence, or evidence contract text inside a role brief.

Architectural Approach:
Every prompt the orchestrator emits opens with a short brief that says who the dispatched agent is: the role's mission, the expertise it is expected to apply, its explicit non-goals, and the model, effort, provider, and harness actually in effect for that dispatch. The brief comes from one catalog keyed by role id, so tightening a role is a one-file change.

Test Plan:
Catalog missing a dispatched role: expect the `unresolved role brief` marker and a successful dispatch, not a crash.
```

### Context Prompt: `00174-task-2-impl` — 00174-us-263-feat-sdw-run-give-every-dispatch — Workflows & Integration

```markdown
You are implementing Task 2 for "00174-us-263-feat-sdw-run-give-every-dispatch". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC4: If a role, model, effort, provider, or harness cannot be resolved, then the system shall render a named `unresolved` marker and continue the dispatch instead of failing the run.
- AC5: The system shall keep the role brief catalog free of vendor names, model names, harness-specific tool or command names, and capability assumptions, except the rendered identity block.
- AC6: The system shall not restate or override acceptance criteria, scope fence, or evidence contract text inside a role brief.

Architectural Approach:
Every prompt the orchestrator emits opens with a short brief that says who the dispatched agent is: the role's mission, the expertise it is expected to apply, its explicit non-goals, and the model, effort, provider, and harness actually in effect for that dispatch. The brief comes from one catalog keyed by role id, so tightening a role is a one-file change.

Test Plan:
Catalog missing a dispatched role: expect the `unresolved role brief` marker and a successful dispatch, not a crash.
```

