# Step 3 Artifact: DAG Plan

- **Specification Slug:** 00173-scm-routing-fallback-tests-docs-split-00160-b
- **Run ID:** run-1797407378195-00173-scm-routing-fallback-tes
- **Step:** 3 (DAG Generation)
- **Status:** completed
- **Generated At:** 2026-12-16T07:49:39.119Z

## Complexity Analysis

- **Level:** low
- **Acceptance Criteria Count:** 4
- **Detected Touchpoints:** cli, state, vcs, pr, ui

## Task Decomposition

| Task ID | Title | Dependencies | Covered ACs | Target Files |
|---|---|---|---|---|
| task-1-test | Author Tests for 00173-scm-routing-fallback-tests-docs-split-00160-b | none | AC1, AC2, AC3, AC4 | `tests/sdw_router_issue_default.test.cjs`<br>`tests/sdw_spec_bugfix_type_and_router_intent.test.cjs`<br>`tests/sdw_scm_provider.test.cjs`<br>`tests/sdw_spec_dual_layer_areas.test.cjs`<br>`tests/sdw_spec_dual_layer_workflows.test.cjs`<br>`tests/sdw_site.test.cjs`<br>`tests/sdw_site_interactions.test.cjs` |
| task-1-impl | Implement 00173-scm-routing-fallback-tests-docs-split-00160-b | task-1-test | AC1, AC2, AC3, AC4 | `skills/sdw-router/SKILL.md`<br>`skills/sdw-spec/SKILL.md`<br>`docs/index.html`<br>`skills/sdw-router/references/routing_table.md`<br>`skills/sdw-spec/references/scm_contract.md`<br>`scripts/build-site.cjs`<br>`skills/sdw-spec/scripts/providers/base.cjs`<br>`skills/sdw-router/scripts/sdw_router.cjs`<br>`references/routing_table.md`<br>`skills/sdw-spec/scripts/scm_provider_contract.cjs`<br>`skills/sdw-config/scripts/sdw_config.cjs`<br>`.sdw/config.json`<br>`skills/sdw-run/scripts/sdw_run.cjs`<br>`skills/sdw-batch/scripts/batch_queue.cjs`<br>`skills/sdw-spec/scripts/validate_spec.cjs`<br>`.sdw/specs/00173-scm-routing-fallback-tests-docs-split-00160-b.md`<br>`skills/sdw-rules/scripts/sdw_rules.cjs`<br>`skills/sdw-memory/scripts/sdw_memory.cjs`<br>`FEATURES.md` |

## Task Context Prompts

### Context Prompt: `00173-task-1-test` — Author Tests for 00173-scm-routing-fallback-tests-docs-split-00160-b

```markdown
You are authoring tests for the feature "00173-scm-routing-fallback-tests-docs-split-00160-b". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: While no run or batch is active, the system shall keep today's routing, sending issue wording to SCM in two-layer format and spec wording to a local specification.
- AC2: If SCM is unconfigured or unauthenticated during an active run or batch, then the system shall fall back to a local specification with a notice naming the reason and shall start no interactive authentication flow.
- AC3: The system shall provide router tests covering active with configured and authenticated SCM routing to an issue, active with unconfigured SCM routing to a local spec with a notice, and inactive routing unchanged.
- AC4: The system shall update `skills/sdw-router/SKILL.md` and its routing table, `skills/sdw-spec/SKILL.md` and `scm_contract.md`, `FEATURES.md`, and `docs/index.html` in the same change, regenerating the skills-data island and running the site tests.

Architectural Approach:
Pin and document the routing behaviour around the new SCM issue creation path: while no run or batch is active, routing stays exactly as today (issue wording to SCM in two-layer format, spec wording to a local specification); while a run or batch is active but SCM is unconfigured or unauthenticated, authoring falls back to a local specification with a one-line notice naming the reason and no interactive login; and the router, spec, contract, feature, and site documentation describe that contract. This split (00160-b) delivers parent 00160 AC6-AC9, renumbered locally AC1-AC4; companion 00172-a delivers parent AC1-AC5 (provider create, remote-only authoring, active-run detection, router wiring, import round-trip).

Test Plan:
`scmProvider: "none"` during an active run: expect a local specification and the notice `SCM provider is disabled (none)`, with no remote call.
```

### Context Prompt: `00173-task-1-impl` — Implement 00173-scm-routing-fallback-tests-docs-split-00160-b

```markdown
You are implementing the feature "00173-scm-routing-fallback-tests-docs-split-00160-b". Satisfy the existing test suite for the following acceptance criteria without modifying test files:
- AC1: While no run or batch is active, the system shall keep today's routing, sending issue wording to SCM in two-layer format and spec wording to a local specification.
- AC2: If SCM is unconfigured or unauthenticated during an active run or batch, then the system shall fall back to a local specification with a notice naming the reason and shall start no interactive authentication flow.
- AC3: The system shall provide router tests covering active with configured and authenticated SCM routing to an issue, active with unconfigured SCM routing to a local spec with a notice, and inactive routing unchanged.
- AC4: The system shall update `skills/sdw-router/SKILL.md` and its routing table, `skills/sdw-spec/SKILL.md` and `scm_contract.md`, `FEATURES.md`, and `docs/index.html` in the same change, regenerating the skills-data island and running the site tests.

Architectural Approach:
Pin and document the routing behaviour around the new SCM issue creation path: while no run or batch is active, routing stays exactly as today (issue wording to SCM in two-layer format, spec wording to a local specification); while a run or batch is active but SCM is unconfigured or unauthenticated, authoring falls back to a local specification with a one-line notice naming the reason and no interactive login; and the router, spec, contract, feature, and site documentation describe that contract. This split (00160-b) delivers parent 00160 AC6-AC9, renumbered locally AC1-AC4; companion 00172-a delivers parent AC1-AC5 (provider create, remote-only authoring, active-run detection, router wiring, import round-trip).

Test Plan:
`scmProvider: "none"` during an active run: expect a local specification and the notice `SCM provider is disabled (none)`, with no remote call.
```

