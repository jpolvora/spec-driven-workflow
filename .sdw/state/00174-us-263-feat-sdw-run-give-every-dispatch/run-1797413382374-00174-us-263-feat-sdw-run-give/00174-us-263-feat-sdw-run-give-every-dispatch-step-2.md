# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00174-us-263-feat-sdw-run-give-every-dispatch
- **Run ID:** run-1797413382374-00174-us-263-feat-sdw-run-give
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-16T09:29:43.341Z

## Harness Reload

- **Previous Slug:** 00175-us-265-feat-sdw-ship-pr-include-a-spec
- **Changed Files:**
  - `skills/sdw-ship-pr/references/ship_protocol.md`
  - `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs`
- **At Head:** 753231c60ade2baf322143c9bfb94e7843f804bc

## Decision Gaps & Resolutions

Clean check: all decision dimensions covered. No gaps required resolution.

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 4
- **Gaps Resolved:** 0

## Technical Blueprint

- **Architectural Approach:** Every prompt the orchestrator emits opens with a short brief that says who the dispatched agent is: the role's mission, the expertise it is expected to apply, its explicit non-goals, and the model, effort, provider, and harness actually in effect for that dispatch. The brief comes from one catalog keyed by role id, so tightening a role is a one-file change.
- **Test Plan:** Catalog missing a dispatched role: expect the `unresolved role brief` marker and a successful dispatch, not a crash.
- **Target Files:**
  - `skills/sdw-run/references/orchestrator_protocol.md`
  - `skills/sdw-run/references/role_briefs.md`
  - `skills/sdw-run/scripts/prompt_templates.cjs`
  - `skills/sdw-run/scripts/worker_environment.cjs`
  - `.sdw/config.json`
  - `scripts/build-site.cjs`
  - `tests/sdw_site.test.cjs`
  - `tests/sdw_site_interactions.test.cjs`
  - `skills/sdw-spec/scripts/validate_spec.cjs`
  - `.sdw/specs/00174-us-263-feat-sdw-run-give-every-dispatch.md`
  - `skills/sdw-rules/scripts/sdw_rules.cjs`

## Refined Spec Snapshot

```markdown
---
id: "263"
slug: 00174-us-263-feat-sdw-run-give-every-dispatch
title: "feat(sdw-run): give every dispatched agent role a capability brief in its prompt"
source: github
sourceIssue: 263
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/263
type: feature
status: ready-to-implement
specDate: 2026-12-16
---
# Specification — Role capability briefs in every dispatch prompt

## Part 1 — For humans

### Goal

Every prompt the orchestrator emits opens with a short brief that says who the dispatched agent is: the role's mission, the expertise it is expected to apply, its explicit non-goals, and the model, effort, provider, and harness actually in effect for that dispatch. The brief comes from one catalog keyed by role id, so tightening a role is a one-file change.

### Why

Prompts currently identify a worker only by task id; role identity is at best one header line (`Role: review_fixer (surgical remediation subagent)`), and the implementation and test-author prompts carry no role at all. Behaviour is therefore inferred from the AC list, subagent quality varies run to run, and non-goals (a reviewer stays read-only) have nowhere to live except duplicated template prose.

### User-visible change

- Each dispatched prompt (implement, test author, judge, review, fix, ship, retro, refine, split judge) opens with its role brief before environment and scope sections.
- The brief names the resolved identity of that dispatch: provider, model, effective effort, harness; when the harness cannot honor the requested effort, the brief states the deviation instead of pretending.
- An unknown or unconfigured role degrades to a named `unresolved role brief` marker and the dispatch continues, rather than aborting the run.

### Scope

One role catalog in `skills/sdw-run/references/`, a renderer that injects it, wiring into every prompt builder, the identity block with deviation and unresolved markers, an agnosticism check over the catalog, and documentation of the contract in `skills/sdw-run/references/orchestrator_protocol.md` plus `FEATURES.md` and the site island.

### Out of scope

| Feature | Reason |
|---------|--------|
| Per-role capability routing (choosing a model because the role needs it) | `llmConfig` already maps role → model/effort; this specification only renders what was resolved. |
| Changing dispatch semantics, evidence contracts, or scope fences | The brief is additive metadata; existing gates stay authoritative. |
| Rewriting the existing instruction/rules templates | Briefs are a new section, not a refactor of `templates/*.md` bodies. |

### Human-owned decisions

- Brief location: `skills/sdw-run/references/role_briefs.md` (one file, keyed by role id) rather than per-role files or template fragments.
- Hard cap of about 10 lines per brief, so prompt budgets stay predictable.
- The identity block names provider, model, effective effort, and harness only, as data rather than capability claims.

## Part 2 — For the implementing agent

### Prior Work Sweep

Reviewed the existing prompt pipeline (`prompt_templates.cjs`, `worker_environment.cjs`, and the four renderers) and the current prompt artifacts under `.sdw/state/**`; no prior role-brief mechanism exists, and no tracker item covers prompt role identity.

### Dependency

None blocking. This specification consumes the existing prompt pipeline: `skills/sdw-run/scripts/prompt_templates.cjs` (`loadTemplate`, `renderTemplate`), `skills/sdw-run/scripts/worker_environment.cjs` (`WORKER_ENVIRONMENT_BLOCK`), and the renderers in `implementation_runner.cjs`, `review_evaluator.cjs`, `score_evaluator.cjs`, and `sdw_run.cjs` (task, judge, review, fix, ship prompts).

### Evidence (verified in this repository, 2026-12-16)

- Prompt templates are rendered from `skills/sdw-run/templates/*.md` through `prompt_templates.cjs`; worker environment text is injected from `worker_environment.cjs` and covers Node pinning, `NODE_TEST_CONTEXT`, and the memo skip obligation.
- Role identity today: fixer briefs carry `- **Role:** review_fixer (surgical remediation subagent)` in their header; task prompts (`Implementation Task Prompt: <id> (<slug>)`) carry no role line at all.
- Dispatch identity is already resolved per role before rendering: the envelope prints `model` and `effort` (`[Step 4: Dispatch]` / judge / reviewer envelopes) and `llmConfig` in `.sdw/config.json` maps role → model/effort with a fallback chain.
- Golden-hash tests already pin fixer prompt rendering, so a new prompt section must be reconciled through the same test-author path rather than by editing hashes by hand.
- `sdw_rules.cjs doctor` enforces product-skill purity for `skills/**/SKILL.md`; the new reference file must not introduce root harness document tokens.

### Ordered steps

1. **Author the role catalog.** Create `skills/sdw-run/references/role_briefs.md` keyed by role id (`planner`, `test_author`, `implementation`, `conformance_judge`, `code_reviewer`, `review_fixer`, `ship`, `retro`, `refiner`, `split_judge`), each brief ≤10 lines covering mission, expertise, decisions, non-goals, and done criteria.
   Done when: every role id used by dispatch has a brief and the catalog contains no vendor, model, harness, or tool-command tokens outside the documented identity placeholder.
2. **Render identity and brief.** Add a renderer that composes the identity block (provider, model, effective effort, harness, with a deviation marker when effective effort differs from requested) and prepends the role brief to a prompt body.
   Done when: the renderer returns the brief before environment/scope sections and prints `unresolved` markers for unknown role, model, effort, provider, or harness values.
3. **Wire every prompt builder.** Use the renderer in the task (implement/test), judge, review round, fix round, ship, retro, refine, and split-judge prompt builders.
   Done when: each generated prompt file opens with its role brief and identity block, and no brief text duplicates the AC list, scope fence, or evidence contract.
4. **Enforce agnosticism and placement with tests.** Add tests asserting brief presence and placement per role, the rendered identity block matching the resolver output (including the deviation marker), the unresolved fallbacks, and a lint over the catalog that rejects vendor/model/harness/tool-command tokens.
   Done when: the new tests fail against the unwired pipeline and pass after wiring; existing golden-hash tests are reconciled through intentional-diff evidence, not manual hash edits.
5. **Document the contract.** Update `skills/sdw-run/references/orchestrator_protocol.md` (brief placement, identity block, unresolved behaviour), `FEATURES.md`, and the site copy; regenerate the skills-data island with `node scripts/build-site.cjs` and run the site tests.
   Done when: `node scripts/build-site.cjs` succeeds, `node --test tests/sdw_site.test.cjs tests/sdw_site_interactions.test.cjs` passes, and `sdw_rules.cjs doctor` reports zero violations.

### Acceptance Criteria

- AC1: The system shall provide a single role brief catalog in `skills/sdw-run/references/role_briefs.md` keyed by role id, covering planner, test author, implementer, judge, reviewer, review fixer, ship, retro, refiner, and split judge.
- AC2: When a dispatch prompt is rendered, the system shall place that role's brief at the top of the prompt, before the environment and scope sections.
- AC3: The system shall render each brief's dispatch identity with the resolved provider, model, effective effort, and harness, and shall state the deviation when the effective effort differs from the requested effort.
- AC4: If a role, model, effort, provider, or harness cannot be resolved, then the system shall render a named `unresolved` marker and continue the dispatch instead of failing the run.
- AC5: The system shall keep the role brief catalog free of vendor names, model names, harness-specific tool or command names, and capability assumptions, except the rendered identity block.
- AC6: The system shall not restate or override acceptance criteria, scope fence, or evidence contract text inside a role brief.

## Invariants & Edge Cases

- Producers: the role catalog produces brief text; the dispatch resolver produces provider/model/effort/harness; both feed the new renderer. No other skill produces these fields today.
- Consumers: every prompt builder in `sdw-run` (task, judge, review, fix, ship, retro, refine, split judge) consumes the renderer output; `sdw_rules doctor` consumes the catalog for purity scanning.
- Ordering keys: the brief precedes environment and scope sections by construction; the identity block follows the brief and precedes the task header. No timestamps or mtimes are involved.
- Legacy data: prompts already written under `.sdw/state/**` are immutable artifacts and are not rewritten; only new renders carry briefs. A role absent from the catalog renders the unresolved marker.
- Multi-attempt and failure-after-success sequences: re-review rounds and re-judge rounds re-render the brief with the current identity, so an effort change between rounds appears in the next prompt without mutating prior artifacts.

### Negative scenarios

- Catalog missing a dispatched role: expect the `unresolved role brief` marker and a successful dispatch, not a crash.
- Harness without the requested variant (for example `xhigh` requested, `high` available): expect the identity block to state the effective effort and the deviation.
- Catalog authored with a vendor or model name inside a brief body: expect the agnosticism test to fail with the offending token and line.
- Brief duplicating acceptance criteria: expect the no-duplication test to fail.

### Validation

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00174-us-263-feat-sdw-run-give-every-dispatch.md` exits 0.
- `node --test tests/sdw_run_*.test.cjs` covers the new renderer, placement, identity, unresolved, and agnosticism assertions.
- `node scripts/build-site.cjs` then `node --test tests/sdw_site.test.cjs tests/sdw_site_interactions.test.cjs` passes after the docs update.
- `npm test` passes.
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor` exits 0 with 15 skills and 0 violations.

## Memory Reconciliation

- Consulted: `memo search "agent role prompt identity model effort"` returned no matching records; no trap describes prompt role identity.
- Fixed by this spec: n/a because no consulted trap describes a defect in this area.
- Not fixed: n/a because no consulted trap applies.
```
