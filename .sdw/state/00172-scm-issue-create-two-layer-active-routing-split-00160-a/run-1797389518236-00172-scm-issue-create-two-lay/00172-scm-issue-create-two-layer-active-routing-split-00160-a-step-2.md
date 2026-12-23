# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00172-scm-issue-create-two-layer-active-routing-split-00160-a
- **Run ID:** run-1797389518236-00172-scm-issue-create-two-lay
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-16T02:51:59.178Z

## Harness Reload

- **Previous Slug:** 00163-us-241-feat-sdw-batch-queue-table-shows
- **Changed Files:**
  - `skills/sdw-batch/SKILL.md`
  - `skills/sdw-batch/references/batch_protocol.md`
  - `skills/sdw-batch/scripts/batch_queue.cjs`
  - `skills/sdw-batch/scripts/sdw_batch.cjs`
- **At Head:** 9beb1d29ce9f0d9cbace0101329a0d7beb9638b2

## Decision Gaps & Resolutions

Clean check: all decision dimensions covered. No gaps required resolution.

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 4
- **Gaps Resolved:** 0

## Technical Blueprint

- **Architectural Approach:** Make SCM issues use the same two-layer specification format local specs already use, and make remote issue creation the default destination for new spec/issue requests while an `sdw-run` or `sdw-batch` is in flight, so authoring does not dirty the working tree, registry, or branch that the running task may commit from. This split (00160-a) delivers parent 00160 AC1-AC5: the provider create contract, the remote-only authoring surface, active run/batch detection, the router default wiring, and the import round-trip proof. Companion 00173-b delivers the inactive/fallback router regression tests and the documentation sync for parent 00160 AC6-AC9.
- **Test Plan:** A near-miss marker such as `## Part 1:` or an Area 2 missing: expect creation refused with `area-malformed` or `area-missing` before `gh issue create` runs.
- **Target Files:**
  - `tests/sdw_router_issue_default.test.cjs`
  - `skills/sdw-router/SKILL.md`
  - `skills/sdw-spec/SKILL.md`
  - `docs/index.html`
  - `skills/sdw-spec/scripts/spec_creator.cjs`
  - `skills/sdw-spec/scripts/providers/base.cjs`
  - `providers/github.cjs`
  - `providers/ado.cjs`
  - `skills/sdw-spec/scripts/scm_provider_contract.cjs`
  - `skills/sdw-config/scripts/sdw_config.cjs`
  - `.sdw/config.json`
  - `skills/sdw-run/scripts/sdw_run.cjs`
  - `skills/sdw-batch/scripts/batch_queue.cjs`
  - `skills/sdw-router/scripts/sdw_router.cjs`
  - `references/routing_table.md`
  - `tests/sdw_spec_dual_layer_areas.test.cjs`
  - `tests/sdw_spec_dual_layer_workflows.test.cjs`
  - `tests/sdw_scm_provider.test.cjs`
  - `tests/sdw_spec_bugfix_type_and_router_intent.test.cjs`
  - `skills/sdw-router/references/routing_table.md`
  - `skills/sdw-spec/scripts/sdw_spec.cjs`
  - `tests/sdw_spec_issue_roundtrip.test.cjs`
  - `skills/sdw-spec/scripts/providers/github.cjs`
  - `skills/sdw-spec/scripts/providers/ado.cjs`
  - `skills/sdw-spec/scripts/validate_spec.cjs`
  - `.sdw/specs/00172-scm-issue-create-two-layer-active-routing-split-00160-a.md`
  - `skills/sdw-rules/scripts/sdw_rules.cjs`
  - `skills/sdw-memory/scripts/sdw_memory.cjs`

## Refined Spec Snapshot

```markdown
---
id: null
slug: 00172-scm-issue-create-two-layer-active-routing-split-00160-a
title: "SCM issue create, two-layer issue bodies, and active-run routing (split 00160-a of issue 233)"
source: local
type: feature
status: draft
specDate: 2026-12-16
---
# Specification — SCM issue create, two-layer issue bodies, and active-run routing (split 00160-a of issue 233)

## Part 1 — For humans

### Goal

Make SCM issues use the same two-layer specification format local specs already use, and make remote issue creation the default destination for new spec/issue requests while an `sdw-run` or `sdw-batch` is in flight, so authoring does not dirty the working tree, registry, or branch that the running task may commit from. This split (00160-a) delivers parent 00160 AC1-AC5: the provider create contract, the remote-only authoring surface, active run/batch detection, the router default wiring, and the import round-trip proof. Companion 00173-b delivers the inactive/fallback router regression tests and the documentation sync for parent 00160 AC6-AC9.

### Why

A mid-run "create a spec for X" currently writes into `{specsDir}` and the registry on the same branch the active task is delivering, which can interfere with its commits and tree state. Meanwhile, issues authored ad hoc with free-form bodies must be re-authored into dual-layer form after import. One shared format for issues and specs removes that rework, and routing authoring to the remote issue during a run keeps the local workspace untouched until the user explicitly imports it. This split delivers that create-and-route core first so the companion can pin the fallback behaviour and document the result without re-opening the provider or router wiring.

### User-visible change

- Asking for an issue in SCM produces a body with the pinned `## Part 1 — For humans` and `## Part 2 — For the implementing agent` areas, exactly like a local dual-layer spec, so a later `sdw-spec import` needs minimal rework.
- While a run or batch is active, with `scmProvider` configured and the provider CLI authenticated, a spec/issue authoring request creates only the remote issue, reports its URL, and leaves `git status` and the current branch unchanged.
- A malformed two-layer body is refused before any remote call, with the existing dual-layer validation error.

### Scope

In scope: the `ScmProvider` create operation (base contract, GitHub, Azure DevOps, unsupported-provider refusal), a remote-only authoring surface in `sdw-spec` that scaffolds and validates the dual-layer body before creation, active run/batch detection from `{stateDir}` state files and batch manifests, router defaulting between the SCM issue path and the local spec path, and round-trip proof for import. Acceptance criteria map to parent 00160 AC1-AC5. Inactive-routing and fallback regression tests, and the documentation and site copy updates, belong to companion 00173-b. SCM issues reuse the existing 00149 two-layer format, scaffold (`synthesizeCanonicalSpec()`), and validator (`validate_spec.cjs`); this specification introduces no new `issue_standard` template.

### Out of scope

| Feature | Reason |
|---------|--------|
| Parent AC6: inactive routing unchanged (issue wording to SCM, spec wording local) | Owned by companion 00173-b (regression tests consuming this split's wiring) |
| Parent AC7: unconfigured/unauthenticated fallback tests with notice and no interactive login | Owned by companion 00173-b; this split wires the fallback branch, the companion pins it with tests |
| Parent AC8: router test coverage as a whole | Companion 00173-b owns the inactive and fallback cases in `tests/sdw_router_issue_default.test.cjs`; this split covers the active configured+authenticated case |
| Parent AC9: documentation and site copy (`skills/sdw-router/SKILL.md`, `skills/sdw-spec/SKILL.md`, `scm_contract.md`, `FEATURES.md`, `docs/index.html`, skills-data island) | Owned by companion 00173-b |
| A new `issue_standard` template, document, or parallel issue validator | The maintainer decision reuses the existing 00149 two-layer format, scaffold, and validator for SCM issues |
| Auto-importing a created issue into a local specification | Import stays an explicit later step; keeping the tree clean is the point |
| Migrating legacy free-form issues or legacy single-layer specs | 00149 behavior for legacy formats stays unchanged |
| Per-run or per-batch config keys forcing local authoring during runs | Revisit only if the default proves wrong in practice |

### Human-owned decisions

- Corrected scope (maintainer decision, 2026-12-15): SCM issues reuse the existing spec 00149 two-layer format, `spec_creator.cjs` scaffold, and `validate_spec.cjs` validator. No new `issue_standard` template is created. Any earlier body text proposing a separate issue template is superseded.
- Default destination during active work (maintainer decision, 2026-12-15): when an `sdw-run` or `sdw-batch` is active and SCM is configured and authenticated, new spec/issue requests default to the SCM issue instead of a local spec.
- Fallback when SCM is unavailable during an active run: the proposed default is a local specification plus a one-line notice, with no interactive authentication. This remains the issue's open question and is recorded as the chosen default pending maintainer sign-off.
- The exact CLI surface (`new --target scm` or a dedicated `issue` subcommand) is an implementation choice; this specification fixes only the remote-only behavior and its validation gate.

## Part 2 — For the implementing agent

### Evidence (verified in this repository, 2026-12-15)

- `synthesizeCanonicalSpec()` (`skills/sdw-spec/scripts/spec_creator.cjs` line 109) renders the dual-layer scaffold with the pinned area headings; `sdw-spec import` resolves the provider (line 604), fetches the item (line 627), and writes the spec through the same scaffold (line 678).
- `validate_spec.cjs` detects dual-layer by the pinned headings (`dualLayerFindings()` line 513; heading constants lines 25-26), fails closed on malformed, partial, or out-of-order markers (lines 519-545), and enforces per-area content in authoring mode (lines 546-608).
- `ScmProvider` (`skills/sdw-spec/scripts/providers/base.cjs` line 15) exposes `fetchWorkItem`/`queryWorkItems` plus pull-request operations, but no issue or work-item create; `GitHubProvider` (`providers/github.cjs` line 44) and `AzureDevOpsProvider` (`providers/ado.cjs` line 28) implement only fetch/query for work items.
- `scm_contract.md` documents the interface (lines 10-38), the `NormalizedWorkItem` shape (lines 41-64), label-to-tags mapping, and acceptance-criteria extraction from issue bodies (lines 86-97).
- `checkScmCapability()` (`skills/sdw-spec/scripts/scm_provider_contract.cjs` line 69) probes the CLI and runs `gh auth status` or `az account show` (lines 75-105), returning `{ installed, authenticated, available, reason }` without starting a login.
- `scmProvider` defaults to `'none'` (`skills/sdw-config/scripts/sdw_config.cjs` line 547) and is enum-validated (line 1479; schema line 853); `.sdw/config.json` sets `"scmProvider": "github"` and `"stateDir": "{projectRoot}/.sdw/state"`.
- Run state lives in `{stateDir}/*.state.json`; `findOpenRunsForSpec()` (`skills/sdw-run/scripts/sdw_run.cjs` line 441) treats any status other than `completed`/`failed` as open. Batch manifests live in `{stateDir}/batch-*.json` (`skills/sdw-batch/scripts/batch_queue.cjs` lines 71, 170, 251-265), and in-flight work is `manifest.status` `in_progress`/`paused`/`halted` or an item in `in_progress`/`awaiting_implementation`/`awaiting_judgment`/`failed` (lines 1288-1291, 1643).
- Router intent rules are the keyword table `INTENT_RULES` in `skills/sdw-router/scripts/sdw_router.cjs` with dispatch docs in `references/routing_table.md`; no run-state or SCM signal is consulted today.
- Relevant tests: `tests/sdw_spec_dual_layer_areas.test.cjs`, `tests/sdw_spec_dual_layer_workflows.test.cjs`, `tests/sdw_scm_provider.test.cjs`, `tests/sdw_spec_bugfix_type_and_router_intent.test.cjs`.

### Deviation and companion dependency (split 00160-a vs 00173-b)

- Recorded deviation: the Step 3 split proposal for this split also listed `skills/sdw-config/scripts/sdw_config.cjs`, `.sdw/config.json`, `skills/sdw-run/scripts/sdw_run.cjs`, and `skills/sdw-batch/scripts/batch_queue.cjs`. Those files are excluded as target files: `sdw_config.cjs` and `.sdw/config.json` need no change because `scmProvider` and `stateDir` already exist and are validated today, and `sdw_run.cjs` and `batch_queue.cjs` are read-only evidence sources for the status rules the active-run helper follows. This split follows them only as evidence and edits none of them.
- Companion 00173-b delivers parent AC6-AC9: it adds the inactive-routing and unconfigured/unauthenticated fallback cases to `tests/sdw_router_issue_default.test.cjs` and performs the documentation and site sync (parent step 6). It consumes this split's provider create path, remote-only surface, active-run helper, and router wiring as read-only inputs and adds no second create path or second routing default.
- Shared file: `skills/sdw-router/references/routing_table.md` appears in both splits. This split owns the router-default wiring entries written in step 4; companion 00173-b owns the final documentation-sync wording for the same file in its step 2. The companion must land after this split so its wording describes the shipped wiring.

### Ordered steps

1. **Extend the SCM provider contract with create.** In `skills/sdw-spec/scripts/providers/base.cjs` add `createWorkItem(options)` that throws `createWorkItem must be implemented by provider.`; implement it in `providers/github.cjs` with `gh issue create --title <title> --body-file <file> [--label <label>]` and in `providers/ado.cjs` with `az boards work-item create --type <type> --title <title> --description <body>`; normalize the result to `{ id, title, url, state }` (`NormalizedWorkItem` fields). In `scm_provider_contract.cjs`, make `createScmProvider` and `resolveScmProvider` refuse `none` or unsupported providers with a named reason instead of creating an item.
   Done when: `node --test tests/sdw_scm_provider.test.cjs` passes with new cases asserting the GitHub and ADO create argv, the normalized id/url result, and a `none` refusal that names the provider.

2. **Add the remote-only authoring surface.** In `skills/sdw-spec/scripts/sdw_spec.cjs` and `spec_creator.cjs`, add a target-SCM path (a dedicated `issue` subcommand or `new --target scm`) that builds the dual-layer body with `synthesizeCanonicalSpec()`, validates it with `validate()`/`dualLayerFindings()` in authoring mode before any remote call, calls `provider.createWorkItem()`, prints the issue URL, and writes nothing under `{specsDir}`, `index.specs.md`, or `{stateDir}`.
   Done when: a fixture test creates a fake provider item, asserts the URL is reported, and asserts `{specsDir}` and the registry are byte-identical before and after; a malformed body (for example a near-miss `## Part 1:` marker) is refused before `createWorkItem` is called.

3. **Add active run/batch detection.** Add a read-only helper (for example `isRunOrBatchActive(config)` in `skills/sdw-router/scripts/sdw_router.cjs` or a shared state helper it requires) that resolves `stateDir` from config, scans `*.state.json` for non-terminal run statuses using the `findOpenRunsForSpec()` rule, and scans `batch-*.json` for a non-terminal manifest or in-flight item using the `sdw-batch` status sets. A missing state directory, an unreadable file, or a terminal manifest reads as inactive.
   Done when: unit tests cover an in-progress run, a paused batch with an in-flight item, a completed run, a completed batch, and a missing state directory.

4. **Wire the router default.** In `sdw_router.cjs` (`routePrompt`/`resolveSkillOptions`) and `references/routing_table.md`, when a spec/issue authoring intent is detected and the helper reports active, and `scmProvider` resolves to `github` or `ado`, and `checkScmCapability()` reports `available`/`authenticated`, route to the SCM issue path from step 2 and report the target plus URL; otherwise route to local `sdw-spec new` and print a one-line notice naming the reason (`SCM provider is disabled (none)`, CLI missing, or unauthenticated). Never invoke an interactive login.
   Done when: `node --test tests/sdw_router_issue_default.test.cjs` covers the active+configured+authenticated case routing to an issue. The inactive-unchanged and unconfigured/unauthenticated fallback cases in the same test file are owned by companion 00173-b (parent AC6-AC8).

5. **Prove the import round-trip.** With a fake provider returning an issue whose body was produced by step 2, run `sdw-spec import` and assert the resulting dual-layer spec preserves the Part 1 narrative and the Part 2 acceptance-criteria count, order, and wording, and that `validate_spec.cjs --mode=authoring` passes after only the normal import envelope (frontmatter, registry row) is added.
   Done when: `node --test tests/sdw_spec_issue_roundtrip.test.cjs` passes and no criterion is invented or reworded.

Exact files and symbols: `skills/sdw-spec/scripts/providers/base.cjs` (`ScmProvider.createWorkItem`), `skills/sdw-spec/scripts/providers/github.cjs` (`GitHubProvider.createWorkItem`), `skills/sdw-spec/scripts/providers/ado.cjs` (`AzureDevOpsProvider.createWorkItem`), `skills/sdw-spec/scripts/scm_provider_contract.cjs` (`createScmProvider`, `resolveScmProvider`, `checkScmCapability`), `skills/sdw-spec/scripts/spec_creator.cjs` (`synthesizeCanonicalSpec`, import/create entry points), `skills/sdw-spec/scripts/sdw_spec.cjs` (subcommands), `skills/sdw-router/scripts/sdw_router.cjs` (`INTENT_RULES`, `resolveSkillOptions`, `isRunOrBatchActive`), `skills/sdw-router/references/routing_table.md` (router-default wiring entries only; final docs wording owned by companion 00173-b).

### Acceptance Criteria

Parent mapping: local AC1-AC5 correspond to parent 00160 AC1-AC5 verbatim; parent AC6-AC9 are delivered by companion 00173-b.

- AC1: The system shall render SCM issue bodies through the existing two-layer scaffold and validator used by local specs, with the pinned area headings and normative criteria in Part 2, and shall introduce no new issue/spec template.
- AC2: If a would-be issue body carries malformed or partial two-layer area markers, then the system shall fail closed before creating the SCM issue and shall report the existing dual-layer near-miss validation error.
- AC3: When an issue written through the new path is imported by `sdw-spec import`, the system shall produce a dual-layer specification that preserves the Part 1 narrative and the Part 2 acceptance-criteria count, order, and wording, and that passes authoring validation on the dual-layer path.
- AC4: The `ScmProvider` contract shall include a create operation implemented for GitHub and Azure DevOps that returns the normalized item identifier and URL, and unsupported providers shall be refused with a named reason.
- AC5: When a spec or issue authoring request arrives while a run or batch is active and SCM is configured and authenticated, the system shall create only the remote SCM issue, keep git status and the current branch byte-identical, and reply with the issue URL.

### Invariants & Edge Cases

- Producers: `ScmProvider.createWorkItem` (base, GitHub, Azure DevOps) produces the remote item; `synthesizeCanonicalSpec()` produces the dual-layer body; `isRunOrBatchActive(config)` produces the router signal; `checkScmCapability()` produces the authentication signal.
- Consumers: `sdw-spec` create path consumes the provider and validator; `sdw-router` consumes the active-run and capability signals; `sdw-spec import` later consumes the authored issue body; `sdw-run` and `sdw-batch` state readers are the sources the helper reads, and no consumer writes to them.
- Ordering keys: batch manifest discovery uses file mtime, newest first (`batch_queue.cjs` lines 260-265); open runs sort by `createdAt` (`findOpenRunsForSpec`); acceptance-criteria order is the Part 2 checklist order and is preserved verbatim through import.
- Legacy data: run states and batch manifests without new fields read exactly as today; legacy single-layer specs and free-form issues keep their current import behavior; an absent `scmProvider` reads as `none`; a missing or unreadable state directory reads as inactive.
- Multi-attempt and failure-after-success sequences: a failed remote create leaves no local spec, registry row, or run state and can be retried; when the item was created but URL reporting failed, the retry reports the recorded URL instead of creating a duplicate item; a stale non-terminal state file after a crashed process may read as active, which only routes authoring away from the tree, and the next router turn re-reads the file.

### Negative scenarios

- A near-miss marker such as `## Part 1:` or an Area 2 missing: expect creation refused with `area-malformed` or `area-missing` before `gh issue create` runs.
- Provider create exits non-zero: expect a non-zero command exit naming the provider and stderr, with no local specification written.
- The active run completes between detection and creation: expect the issue still created remotely with no local write, and the URL reported.
- Multiple batch manifests exist: expect the newest by mtime to drive the active/inactive decision.
- Unsupported provider (`none` passed to the create path): expect refusal with a named reason and no remote item created. The active-run fallback presentation of this case (local spec plus notice) is pinned by companion 00173-b.

### Validation

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00172-scm-issue-create-two-layer-active-routing-split-00160-a.md` exits 0.
- `node --test tests/sdw_scm_provider.test.cjs tests/sdw_spec_issue_roundtrip.test.cjs` passes, and `tests/sdw_router_issue_default.test.cjs` passes its active+configured+authenticated case (inactive and fallback cases owned by companion 00173-b).
- `npm test` passes.
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor` exits 0.
- Fixture check: capture `git status --porcelain` and `git branch --show-current` before and after an active-run issue creation and assert they are byte-identical.

## Memory Reconciliation

- Consulted: `node skills/sdw-memory/scripts/sdw_memory.cjs query "233 SCM issue spec format active run default" --backend auto` returned the constitution hint `area-sdw-run.md`, two run-history entries, and the trap `no-unrequested-installers` (avoid inferring unrequested native installers); no trap about SCM issue authoring, dual-layer formatting, or run-state routing matched.
- Fixed by this spec: n/a because no consulted trap describes a defect in this area.
- Not fixed: n/a because the only returned trap (`no-unrequested-installers`) is unrelated to this scope, and the constitution and history hints are context, not defects.
```
