# Step 3 Artifact: DAG Plan

- **Specification Slug:** 00172-scm-issue-create-two-layer-active-routing-split-00160-a
- **Run ID:** run-1797389518236-00172-scm-issue-create-two-lay
- **Step:** 3 (DAG Generation)
- **Status:** completed
- **Generated At:** 2026-12-16T02:51:59.196Z

## Complexity Analysis

- **Level:** standard
- **Acceptance Criteria Count:** 5
- **Detected Touchpoints:** cli, state, vcs, pr, ui

## Task Decomposition

| Task ID | Title | Dependencies | Covered ACs | Target Files |
|---|---|---|---|---|
| task-1-test | 00172-scm-issue-create-two-layer-active-routing-split-00160-a — Test Authoring (Core Logic & Foundation) | none | AC1, AC2, AC3 | `tests/sdw_router_issue_default.test.cjs`<br>`tests/sdw_spec_dual_layer_areas.test.cjs`<br>`tests/sdw_spec_dual_layer_workflows.test.cjs`<br>`tests/sdw_scm_provider.test.cjs`<br>`tests/sdw_spec_bugfix_type_and_router_intent.test.cjs`<br>`tests/sdw_spec_issue_roundtrip.test.cjs` |
| task-1-impl | 00172-scm-issue-create-two-layer-active-routing-split-00160-a — Core Logic & Foundation | task-1-test | AC1, AC2, AC3 | `skills/sdw-router/SKILL.md`<br>`skills/sdw-spec/SKILL.md`<br>`docs/index.html`<br>`skills/sdw-spec/scripts/spec_creator.cjs`<br>`skills/sdw-spec/scripts/providers/base.cjs`<br>`providers/github.cjs`<br>`providers/ado.cjs`<br>`skills/sdw-spec/scripts/scm_provider_contract.cjs`<br>`skills/sdw-config/scripts/sdw_config.cjs`<br>`.sdw/config.json`<br>`skills/sdw-run/scripts/sdw_run.cjs`<br>`skills/sdw-batch/scripts/batch_queue.cjs`<br>`skills/sdw-router/scripts/sdw_router.cjs`<br>`references/routing_table.md`<br>`skills/sdw-router/references/routing_table.md`<br>`skills/sdw-spec/scripts/sdw_spec.cjs`<br>`skills/sdw-spec/scripts/providers/github.cjs`<br>`skills/sdw-spec/scripts/providers/ado.cjs`<br>`skills/sdw-spec/scripts/validate_spec.cjs`<br>`.sdw/specs/00172-scm-issue-create-two-layer-active-routing-split-00160-a.md`<br>`skills/sdw-rules/scripts/sdw_rules.cjs`<br>`skills/sdw-memory/scripts/sdw_memory.cjs` |
| task-2-test | 00172-scm-issue-create-two-layer-active-routing-split-00160-a — Test Authoring (Workflows & Integration) | task-1-impl | AC4, AC5 | `tests/sdw_router_issue_default.test.cjs`<br>`tests/sdw_spec_dual_layer_areas.test.cjs`<br>`tests/sdw_spec_dual_layer_workflows.test.cjs`<br>`tests/sdw_scm_provider.test.cjs`<br>`tests/sdw_spec_bugfix_type_and_router_intent.test.cjs`<br>`tests/sdw_spec_issue_roundtrip.test.cjs` |
| task-2-impl | 00172-scm-issue-create-two-layer-active-routing-split-00160-a — Workflows & Integration | task-2-test | AC4, AC5 | `skills/sdw-router/SKILL.md`<br>`skills/sdw-spec/SKILL.md`<br>`docs/index.html`<br>`skills/sdw-spec/scripts/spec_creator.cjs`<br>`skills/sdw-spec/scripts/providers/base.cjs`<br>`providers/github.cjs`<br>`providers/ado.cjs`<br>`skills/sdw-spec/scripts/scm_provider_contract.cjs`<br>`skills/sdw-config/scripts/sdw_config.cjs`<br>`.sdw/config.json`<br>`skills/sdw-run/scripts/sdw_run.cjs`<br>`skills/sdw-batch/scripts/batch_queue.cjs`<br>`skills/sdw-router/scripts/sdw_router.cjs`<br>`references/routing_table.md`<br>`skills/sdw-router/references/routing_table.md`<br>`skills/sdw-spec/scripts/sdw_spec.cjs`<br>`skills/sdw-spec/scripts/providers/github.cjs`<br>`skills/sdw-spec/scripts/providers/ado.cjs`<br>`skills/sdw-spec/scripts/validate_spec.cjs`<br>`.sdw/specs/00172-scm-issue-create-two-layer-active-routing-split-00160-a.md`<br>`skills/sdw-rules/scripts/sdw_rules.cjs`<br>`skills/sdw-memory/scripts/sdw_memory.cjs` |

## Task Context Prompts

### Context Prompt: `00172-task-1-test` — 00172-scm-issue-create-two-layer-active-routing-split-00160-a — Test Authoring (Core Logic & Foundation)

```markdown
You are authoring tests for Task 1 of "00172-scm-issue-create-two-layer-active-routing-split-00160-a". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: The system shall render SCM issue bodies through the existing two-layer scaffold and validator used by local specs, with the pinned area headings and normative criteria in Part 2, and shall introduce no new issue/spec template.
- AC2: If a would-be issue body carries malformed or partial two-layer area markers, then the system shall fail closed before creating the SCM issue and shall report the existing dual-layer near-miss validation error.
- AC3: When an issue written through the new path is imported by `sdw-spec import`, the system shall produce a dual-layer specification that preserves the Part 1 narrative and the Part 2 acceptance-criteria count, order, and wording, and that passes authoring validation on the dual-layer path.

Architectural Approach:
Make SCM issues use the same two-layer specification format local specs already use, and make remote issue creation the default destination for new spec/issue requests while an `sdw-run` or `sdw-batch` is in flight, so authoring does not dirty the working tree, registry, or branch that the running task may commit from. This split (00160-a) delivers parent 00160 AC1-AC5: the provider create contract, the remote-only authoring surface, active run/batch detection, the router default wiring, and the import round-trip proof. Companion 00173-b delivers the inactive/fallback router regression tests and the documentation sync for parent 00160 AC6-AC9.

Test Plan:
A near-miss marker such as `## Part 1:` or an Area 2 missing: expect creation refused with `area-malformed` or `area-missing` before `gh issue create` runs.
```

### Context Prompt: `00172-task-1-impl` — 00172-scm-issue-create-two-layer-active-routing-split-00160-a — Core Logic & Foundation

```markdown
You are implementing Task 1 for "00172-scm-issue-create-two-layer-active-routing-split-00160-a". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC1: The system shall render SCM issue bodies through the existing two-layer scaffold and validator used by local specs, with the pinned area headings and normative criteria in Part 2, and shall introduce no new issue/spec template.
- AC2: If a would-be issue body carries malformed or partial two-layer area markers, then the system shall fail closed before creating the SCM issue and shall report the existing dual-layer near-miss validation error.
- AC3: When an issue written through the new path is imported by `sdw-spec import`, the system shall produce a dual-layer specification that preserves the Part 1 narrative and the Part 2 acceptance-criteria count, order, and wording, and that passes authoring validation on the dual-layer path.

Architectural Approach:
Make SCM issues use the same two-layer specification format local specs already use, and make remote issue creation the default destination for new spec/issue requests while an `sdw-run` or `sdw-batch` is in flight, so authoring does not dirty the working tree, registry, or branch that the running task may commit from. This split (00160-a) delivers parent 00160 AC1-AC5: the provider create contract, the remote-only authoring surface, active run/batch detection, the router default wiring, and the import round-trip proof. Companion 00173-b delivers the inactive/fallback router regression tests and the documentation sync for parent 00160 AC6-AC9.

Test Plan:
A near-miss marker such as `## Part 1:` or an Area 2 missing: expect creation refused with `area-malformed` or `area-missing` before `gh issue create` runs.
```

### Context Prompt: `00172-task-2-test` — 00172-scm-issue-create-two-layer-active-routing-split-00160-a — Test Authoring (Workflows & Integration)

```markdown
You are authoring tests for Task 2 of "00172-scm-issue-create-two-layer-active-routing-split-00160-a". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC4: The `ScmProvider` contract shall include a create operation implemented for GitHub and Azure DevOps that returns the normalized item identifier and URL, and unsupported providers shall be refused with a named reason.
- AC5: When a spec or issue authoring request arrives while a run or batch is active and SCM is configured and authenticated, the system shall create only the remote SCM issue, keep git status and the current branch byte-identical, and reply with the issue URL.

Architectural Approach:
Make SCM issues use the same two-layer specification format local specs already use, and make remote issue creation the default destination for new spec/issue requests while an `sdw-run` or `sdw-batch` is in flight, so authoring does not dirty the working tree, registry, or branch that the running task may commit from. This split (00160-a) delivers parent 00160 AC1-AC5: the provider create contract, the remote-only authoring surface, active run/batch detection, the router default wiring, and the import round-trip proof. Companion 00173-b delivers the inactive/fallback router regression tests and the documentation sync for parent 00160 AC6-AC9.

Test Plan:
A near-miss marker such as `## Part 1:` or an Area 2 missing: expect creation refused with `area-malformed` or `area-missing` before `gh issue create` runs.
```

### Context Prompt: `00172-task-2-impl` — 00172-scm-issue-create-two-layer-active-routing-split-00160-a — Workflows & Integration

```markdown
You are implementing Task 2 for "00172-scm-issue-create-two-layer-active-routing-split-00160-a". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC4: The `ScmProvider` contract shall include a create operation implemented for GitHub and Azure DevOps that returns the normalized item identifier and URL, and unsupported providers shall be refused with a named reason.
- AC5: When a spec or issue authoring request arrives while a run or batch is active and SCM is configured and authenticated, the system shall create only the remote SCM issue, keep git status and the current branch byte-identical, and reply with the issue URL.

Architectural Approach:
Make SCM issues use the same two-layer specification format local specs already use, and make remote issue creation the default destination for new spec/issue requests while an `sdw-run` or `sdw-batch` is in flight, so authoring does not dirty the working tree, registry, or branch that the running task may commit from. This split (00160-a) delivers parent 00160 AC1-AC5: the provider create contract, the remote-only authoring surface, active run/batch detection, the router default wiring, and the import round-trip proof. Companion 00173-b delivers the inactive/fallback router regression tests and the documentation sync for parent 00160 AC6-AC9.

Test Plan:
A near-miss marker such as `## Part 1:` or an Area 2 missing: expect creation refused with `area-malformed` or `area-missing` before `gh issue create` runs.
```

