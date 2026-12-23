# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00173-scm-routing-fallback-tests-docs-split-00160-b
- **Run ID:** run-1797407378195-00173-scm-routing-fallback-tes
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-16T07:49:39.101Z

## Harness Reload

- **Previous Slug:** 00172-scm-issue-create-two-layer-active-routing-split-00160-a
- **Changed Files:**
  - `skills/sdw-router/references/routing_table.md`
  - `skills/sdw-router/scripts/sdw_router.cjs`
  - `skills/sdw-spec/scripts/providers/ado.cjs`
  - `skills/sdw-spec/scripts/providers/base.cjs`
  - `skills/sdw-spec/scripts/providers/github.cjs`
  - `skills/sdw-spec/scripts/scm_provider_contract.cjs`
  - `skills/sdw-spec/scripts/sdw_spec.cjs`
  - `skills/sdw-spec/scripts/spec_creator.cjs`
  - `skills/sdw-spec/scripts/validate_spec.cjs`
- **At Head:** 58e4d63cb2050f02e9f2a75a3dde2ca7223e21c4

## Decision Gaps & Resolutions

Clean check: all decision dimensions covered. No gaps required resolution.

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 4
- **Gaps Resolved:** 0

## Technical Blueprint

- **Architectural Approach:** Pin and document the routing behaviour around the new SCM issue creation path: while no run or batch is active, routing stays exactly as today (issue wording to SCM in two-layer format, spec wording to a local specification); while a run or batch is active but SCM is unconfigured or unauthenticated, authoring falls back to a local specification with a one-line notice naming the reason and no interactive login; and the router, spec, contract, feature, and site documentation describe that contract. This split (00160-b) delivers parent 00160 AC6-AC9, renumbered locally AC1-AC4; companion 00172-a delivers parent AC1-AC5 (provider create, remote-only authoring, active-run detection, router wiring, import round-trip).
- **Test Plan:** `scmProvider: "none"` during an active run: expect a local specification and the notice `SCM provider is disabled (none)`, with no remote call.
- **Target Files:**
  - `skills/sdw-router/SKILL.md`
  - `skills/sdw-spec/SKILL.md`
  - `docs/index.html`
  - `tests/sdw_router_issue_default.test.cjs`
  - `skills/sdw-router/references/routing_table.md`
  - `skills/sdw-spec/references/scm_contract.md`
  - `scripts/build-site.cjs`
  - `skills/sdw-spec/scripts/providers/base.cjs`
  - `skills/sdw-router/scripts/sdw_router.cjs`
  - `references/routing_table.md`
  - `skills/sdw-spec/scripts/scm_provider_contract.cjs`
  - `skills/sdw-config/scripts/sdw_config.cjs`
  - `.sdw/config.json`
  - `skills/sdw-run/scripts/sdw_run.cjs`
  - `skills/sdw-batch/scripts/batch_queue.cjs`
  - `tests/sdw_spec_bugfix_type_and_router_intent.test.cjs`
  - `tests/sdw_scm_provider.test.cjs`
  - `tests/sdw_spec_dual_layer_areas.test.cjs`
  - `tests/sdw_spec_dual_layer_workflows.test.cjs`
  - `tests/sdw_site.test.cjs`
  - `tests/sdw_site_interactions.test.cjs`
  - `skills/sdw-spec/scripts/validate_spec.cjs`
  - `.sdw/specs/00173-scm-routing-fallback-tests-docs-split-00160-b.md`
  - `skills/sdw-rules/scripts/sdw_rules.cjs`
  - `skills/sdw-memory/scripts/sdw_memory.cjs`

## Refined Spec Snapshot

```markdown
---
id: null
slug: 00173-scm-routing-fallback-tests-docs-split-00160-b
title: "SCM routing fallback tests and documentation sync (split 00160-b of issue 233)"
source: local
type: feature
status: draft
specDate: 2026-12-16
---
# Specification — SCM routing fallback tests and documentation sync (split 00160-b of issue 233)

## Part 1 — For humans

### Goal

Pin and document the routing behaviour around the new SCM issue creation path: while no run or batch is active, routing stays exactly as today (issue wording to SCM in two-layer format, spec wording to a local specification); while a run or batch is active but SCM is unconfigured or unauthenticated, authoring falls back to a local specification with a one-line notice naming the reason and no interactive login; and the router, spec, contract, feature, and site documentation describe that contract. This split (00160-b) delivers parent 00160 AC6-AC9, renumbered locally AC1-AC4; companion 00172-a delivers parent AC1-AC5 (provider create, remote-only authoring, active-run detection, router wiring, import round-trip).

### Why

The parent specification (00160, issue #233) makes SCM issue creation the default during an active run only when SCM is configured and authenticated. That conditional is only trustworthy if the two other branches are pinned explicitly: the inactive branch stays exactly as today (otherwise every authoring request outside a run silently moves), and the unavailable-SCM branch falls soft to a local spec with a named reason rather than blocking on a login or failing outright mid-run. Documentation must also state the new default, the fallback, and the tree-clean guarantee, or consumers will keep authoring into the active branch. This split closes those gaps without re-opening the provider create or router wiring work, which companion 00172-a owns.

### User-visible change

- With no active run or batch, routing is unchanged: issue wording goes to SCM (now in two-layer format), spec wording stays local.
- With SCM unconfigured or unauthenticated during an active run, authoring falls back to a local specification with a one-line notice naming the reason; no interactive login starts mid-run.
- `skills/sdw-router/SKILL.md` and its routing table, `skills/sdw-spec/SKILL.md` and `scm_contract.md`, `FEATURES.md`, and `docs/index.html` describe the active-run default, the fallback, and the tree-clean guarantee, with the skills-data island regenerated.

### Scope

In scope, split from parent specification 00160 as its AC6-AC9 (renumbered AC1-AC4 in Part 2 with an explicit parent mapping): router regression tests in `tests/sdw_router_issue_default.test.cjs` for inactive routing unchanged and for the unconfigured/unauthenticated fallback with notice, consuming companion 00172-a's wiring; and the documentation sync from parent step 6 (`skills/sdw-router/SKILL.md`, `skills/sdw-router/references/routing_table.md`, `skills/sdw-spec/SKILL.md`, `skills/sdw-spec/references/scm_contract.md`, `FEATURES.md`, `docs/index.html`), including regenerating the skills-data island with `node scripts/build-site.cjs` and running the site tests.

**Dependency (pinned):** companion specification 00172-a covers parent AC1-AC5 (provider create contract, remote-only authoring surface, active run/batch detection, router default wiring, import round-trip proof). It must land first. This split consumes its `createWorkItem` path, `isRunOrBatchActive` helper, `checkScmCapability` signal, and router wiring as read-only inputs; it adds regression tests and documentation only.

**Split assignment (Step 3 proposal b):** parent AC6-AC9 only, renumbered locally AC1-AC4. Ordered steps: (1) router regression tests for inactive routing unchanged and unconfigured/unauthenticated fallback with notice, consuming companion a's wiring; (2) documentation sync, which is parent step 6. Deviation from the proposal's file lists is recorded in Part 2.

### Out of scope

| Feature | Reason |
|---------|--------|
| Provider create contract, GitHub/ADO `createWorkItem`, unsupported-provider refusal (parent AC4) | Companion specification 00172-a owns `providers/*` and `scm_provider_contract.cjs`; this split only consumes the normalized result and refusal behaviour. |
| Remote-only authoring surface and two-layer scaffold/validator wiring (parent AC1-AC3) | Companion 00172-a owns `spec_creator.cjs` and `sdw_spec.cjs`; this split tests routing to that surface, not the surface itself. |
| Active run/batch detection and the active+configured+authenticated router case (parent AC5) | Companion 00172-a owns `isRunOrBatchActive` and the active-case test in `tests/sdw_router_issue_default.test.cjs`; this split adds the inactive and fallback cases to the same file. |
| A new `issue_standard` template, document, or parallel issue validator | The maintainer decision reuses the existing 00149 two-layer format, scaffold, and validator for SCM issues. |
| Auto-importing a created issue into a local specification | Import stays an explicit later step; keeping the tree clean is the point. |
| Migrating legacy free-form issues or legacy single-layer specs | 00149 behavior for legacy formats stays unchanged. |
| Per-run or per-batch config keys forcing local authoring during runs | Revisit only if the default proves wrong in practice. |

### Human-owned decisions

- Fallback when SCM is unavailable during an active run: the proposed default is a local specification plus a one-line notice, with no interactive authentication. This remains the issue's open question and is recorded as the chosen default pending maintainer sign-off.
- Default destination during active work (maintainer decision, 2026-12-15): when an `sdw-run` or `sdw-batch` is active and SCM is configured and authenticated, new spec/issue requests default to the SCM issue instead of a local spec. This split documents and tests the complementary branches; it does not re-decide the default.
- Corrected scope (maintainer decision, 2026-12-15): SCM issues reuse the existing spec 00149 two-layer format, `spec_creator.cjs` scaffold, and `validate_spec.cjs` validator. No new `issue_standard` template is created. Any earlier body text proposing a separate issue template is superseded.
- The exact CLI surface (`new --target scm` or a dedicated `issue` subcommand) is an implementation choice owned by companion 00172-a; this split documents whichever surface it ships and tests routing to it.

## Part 2 — For the implementing agent

### Dependency

Companion specification 00172-a (parent AC1-AC5) must land before this specification. It owns the `ScmProvider.createWorkItem` contract and GitHub/ADO implementations (`skills/sdw-spec/scripts/providers/base.cjs`, `github.cjs`, `ado.cjs`), the `none`/unsupported refusal in `scm_provider_contract.cjs`, the remote-only authoring surface (`spec_creator.cjs`, `sdw_spec.cjs`), the `isRunOrBatchActive` helper and router wiring (`skills/sdw-router/scripts/sdw_router.cjs`), and the wiring entries in `references/routing_table.md`. Treat those surfaces as read-only inputs; consume their behaviour and do not re-implement create, detection, or routing here.

### Evidence (verified in this repository, 2026-12-15)

- `checkScmCapability()` (`skills/sdw-spec/scripts/scm_provider_contract.cjs` line 69) probes the CLI and runs `gh auth status` or `az account show` (lines 75-105), returning `{ installed, authenticated, available, reason }` without starting a login.
- `scmProvider` defaults to `'none'` (`skills/sdw-config/scripts/sdw_config.cjs` line 547) and is enum-validated (line 1479; schema line 853); `.sdw/config.json` sets `"scmProvider": "github"` and `"stateDir": "{projectRoot}/.sdw/state"`.
- Run state lives in `{stateDir}/*.state.json`; `findOpenRunsForSpec()` (`skills/sdw-run/scripts/sdw_run.cjs` line 441) treats any status other than `completed`/`failed` as open. Batch manifests live in `{stateDir}/batch-*.json` (`skills/sdw-batch/scripts/batch_queue.cjs` lines 71, 170, 251-265), and in-flight work is `manifest.status` `in_progress`/`paused`/`halted` or an item in `in_progress`/`awaiting_implementation`/`awaiting_judgment`/`failed` (lines 1288-1291, 1643).
- Router intent rules are the keyword table `INTENT_RULES` in `skills/sdw-router/scripts/sdw_router.cjs` with dispatch docs in `references/routing_table.md`; no run-state or SCM signal is consulted today (companion 00172-a adds that consultation).
- Relevant tests: `tests/sdw_spec_bugfix_type_and_router_intent.test.cjs` covers today's router intent behaviour that the inactive case must preserve; `tests/sdw_scm_provider.test.cjs`, `tests/sdw_spec_dual_layer_areas.test.cjs`, and `tests/sdw_spec_dual_layer_workflows.test.cjs` cover the companion surfaces this split consumes.

### Deviation and companion dependency (split 00160-b vs 00172-a)

- Recorded deviation: the Step 3 proposal for this split listed `validate_spec.cjs`, `sdw_rules.cjs`, `sdw_memory.cjs`, and `scripts/build-site.cjs` as touched files. They are tooling/generator noise, not deliverables, and are excluded from this split's edited files: `validate_spec.cjs`, `sdw_rules.cjs`, and `sdw_memory.cjs` are run for validation only, and `scripts/build-site.cjs` is run to regenerate the skills-data island, never edited.
- Recorded deviation: the proposal also listed `providers/*` and the parent spec file. `providers/*` is owned by companion 00172-a, and the parent spec file (00160) is abandoned by the split itself; neither is edited here.
- Shared file: `skills/sdw-router/references/routing_table.md` appears in both splits. Companion 00172-a owns the router-default wiring entries; this split owns the final documentation-sync wording for the same file (parent AC9). This split lands after the companion so its wording describes the shipped wiring.
- Companion 00172-a consumes nothing from this split: it delivers the create path, the active-run helper, and the wiring first so this split only pins the inactive/fallback branches with regression tests and documents the shipped behaviour.

### Ordered steps

1. **Router regression tests for inactive routing and fallback (parent AC6, parent AC7, part of parent AC8).** In `tests/sdw_router_issue_default.test.cjs`, consuming companion 00172-a's wiring unchanged: with no active run or batch, assert today's routing is preserved (issue wording to SCM in two-layer format, spec wording to a local specification); with an active run or batch and `scmProvider` unconfigured (`none`), assert routing falls back to a local specification with the notice `SCM provider is disabled (none)` and no remote call; with an active run or batch and the provider CLI missing or unauthenticated, assert routing falls back to a local specification with a notice naming the CLI or authentication reason and that no interactive login is started. The active+configured+authenticated case in the same file is owned by companion 00172-a.
   Done when: `node --test tests/sdw_router_issue_default.test.cjs` passes with the inactive-unchanged, unconfigured-fallback, and unauthenticated-fallback cases green alongside the companion's active case, and no case starts an interactive authentication flow.

2. **Documentation and site sync (parent AC9; parent step 6).** Update `skills/sdw-router/SKILL.md` and `skills/sdw-router/references/routing_table.md`, `skills/sdw-spec/SKILL.md` and `skills/sdw-spec/references/scm_contract.md`, `FEATURES.md`, and `docs/index.html` to describe the SCM issue create operation, the two-layer issue body, the active-run default to the remote issue, the inactive routing, and the unconfigured/unauthenticated fallback with its notice; then regenerate the skills-data island with `node scripts/build-site.cjs` (never hand-edit it) and run the site tests.
   Done when: `node scripts/build-site.cjs` succeeds and `node --test tests/sdw_site.test.cjs tests/sdw_site_interactions.test.cjs` passes.

Exact files and symbols: `skills/sdw-router/SKILL.md`; `skills/sdw-router/references/routing_table.md` (final docs wording; wiring entries owned by companion 00172-a); `skills/sdw-spec/SKILL.md`; `skills/sdw-spec/references/scm_contract.md` (`NormalizedWorkItem`, create operation docs); `FEATURES.md`; `docs/index.html` (island regenerated by `scripts/build-site.cjs`, run not edited); `tests/sdw_router_issue_default.test.cjs` (inactive and fallback cases; active case owned by companion 00172-a).

### Acceptance Criteria

Parent AC6-AC9 of specification 00160 (issue #233), renumbered locally. Parent AC1-AC5 are delivered by companion 00172-a.

Parent mapping (00160): AC1 ↔ parent AC6; AC2 ↔ parent AC7; AC3 ↔ parent AC8; AC4 ↔ parent AC9.

- AC1: While no run or batch is active, the system shall keep today's routing, sending issue wording to SCM in two-layer format and spec wording to a local specification.
- AC2: If SCM is unconfigured or unauthenticated during an active run or batch, then the system shall fall back to a local specification with a notice naming the reason and shall start no interactive authentication flow.
- AC3: The system shall provide router tests covering active with configured and authenticated SCM routing to an issue, active with unconfigured SCM routing to a local spec with a notice, and inactive routing unchanged.
- AC4: The system shall update `skills/sdw-router/SKILL.md` and its routing table, `skills/sdw-spec/SKILL.md` and `scm_contract.md`, `FEATURES.md`, and `docs/index.html` in the same change, regenerating the skills-data island and running the site tests.

Note on AC3: the active+configured+authenticated case is delivered by companion 00172-a in the same test file; this split delivers the active-unconfigured and inactive cases and keeps the file green as a whole.

### Invariants & Edge Cases

- Producers: companion 00172-a produces the signals this split consumes (`isRunOrBatchActive(config)` produces the router signal; `checkScmCapability()` produces the authentication signal). This split produces no new signal; its producers are the regression tests and the documentation surfaces.
- Consumers: `sdw-router` consumes the active-run and capability signals to choose between the SCM issue path and local `sdw-spec new`; readers of `skills/sdw-router/SKILL.md`, the routing table, `scm_contract.md`, `FEATURES.md`, and the site consume the documented contract.
- Ordering keys: batch manifest discovery uses file mtime, newest first (`batch_queue.cjs` lines 260-265); open runs sort by `createdAt` (`findOpenRunsForSpec`). The fallback decision is re-read on every router turn, so a run completing between turns restores inactive routing on the next request.
- Legacy data: run states and batch manifests without new fields read exactly as today; an absent `scmProvider` reads as `none`; a missing or unreadable state directory reads as inactive, so authoring outside any run keeps today's routing.
- Multi-attempt and failure-after-success sequences: a stale non-terminal state file after a crashed process may read as active, which only routes authoring away from the tree, and the next router turn re-reads the file; a fallback local spec created during an unavailable-SCM window stays local, and a later authenticated request does not retroactively move it.

### Negative scenarios

- `scmProvider: "none"` during an active run: expect a local specification and the notice `SCM provider is disabled (none)`, with no remote call.
- `gh` missing or `gh auth status` failing during an active run: expect a local specification and a notice naming the CLI or authentication reason, and no login prompt.
- No active run or batch with SCM configured and authenticated: expect today's routing unchanged (issue wording to SCM, spec wording local), with no active-run default applied.
- A document that still describes only local authoring, or a hand-edited skills-data island: expect the site tests or the build-site consistency check to fail.

### Validation

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00173-scm-routing-fallback-tests-docs-split-00160-b.md` exits 0.
- `node --test tests/sdw_router_issue_default.test.cjs` passes (inactive, unconfigured-fallback, and unauthenticated-fallback cases from this split; active case from companion 00172-a).
- `node scripts/build-site.cjs` then `node --test tests/sdw_site.test.cjs tests/sdw_site_interactions.test.cjs` passes after the docs update.
- `npm test` passes.
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor` exits 0.

## Memory Reconciliation

- Consulted: `node skills/sdw-memory/scripts/sdw_memory.cjs query "233 SCM issue spec format active run default" --backend auto` returned the constitution hint `area-sdw-run.md`, two run-history entries, and the trap `no-unrequested-installers` (avoid inferring unrequested native installers); no trap about SCM issue authoring, dual-layer formatting, or run-state routing matched.
- Fixed by this spec: n/a because no consulted trap describes a defect in this area.
- Not fixed: n/a because the only returned trap (`no-unrequested-installers`) is unrelated to this scope, and the constitution and history hints are context, not defects.
```
