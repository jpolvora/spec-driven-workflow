# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00185-us-289-fix-sdw-spec-issue-create-derive
- **Run ID:** run-1797519924371-00185-us-289-fix-sdw-spec-issu
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-17T15:05:40.866Z

## Decision Gaps & Resolutions

| Dimension | Question | Resolution | Source |
|---|---|---|---|
| state_persistence | Where should session state be persisted across runs? | (Recommended) Persist to .sdw/state/{runId}.state.json | Recommended default |

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 3
- **Gaps Resolved:** 1

## Technical Blueprint

- **Architectural Approach:** `sdw-spec issue create` from a body file shall title the remote issue with the body H1 when no explicit title is supplied, so tracker titles, import slugs, and scanned issue lists carry the real subject.
- **Test Plan:** Body whose first heading is not an H1: expect the fallback title, not a deeper heading promoted.
- **Target Files:**
  - `skills/sdw-spec/scripts/sdw_spec.cjs`
  - `skills/sdw-spec/scripts/spec_creator.cjs`
  - `tests/sdw_spec_issue_roundtrip.test.cjs`
  - `tests/sdw_spec.test.cjs`
  - `skills/sdw-spec/scripts/validate_spec.cjs`
  - `skills/sdw-memory/scripts/sdw_memory.cjs`

## Refined Spec Snapshot

```markdown
---
id: "289"
slug: 00185-us-289-fix-sdw-spec-issue-create-derive
title: "fix(sdw-spec): issue create derives the remote title from the body H1"
source: github
sourceIssue: 289
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/289
type: feature
status: draft
specDate: 2026-12-17
---

# fix(sdw-spec): issue create derives the remote title from the body H1

### Goal

`sdw-spec issue create` from a body file shall title the remote issue with the body H1 when no explicit title is supplied, so tracker titles, import slugs, and scanned issue lists carry the real subject.

### Why

Issues #279 to #282 were created from canonical body files whose H1 lines carried proper titles, yet every remote issue was titled `SCM issue`, the fallback in `createRemoteIssue` (`skills/sdw-spec/scripts/spec_creator.cjs:948`). The titles had to be repaired on GitHub before import, because import derives the specification title and slug from the tracker title. Every future `--body-file` creation repeats the defect until the derivation exists.

### User-visible change

- Body-file issue creation produces a remote issue titled by the body H1.
- `sdw-spec import` of such issues yields specification titles and slugs from the real subject with no manual repair step.

### Scope

Title derivation in the issue-create body path: explicit title first, then the body H1, then the existing `SCM issue` fallback.

### Out of scope

Renaming already-created remote issues (operator repair, already done for #279 to #282) and structured `--input` title handling, which already passes an explicit title.

### Human-owned decisions

No open human-owned decision.

## Implementation Plan

### Prior Work Sweep

Reviewed `createRemoteIssue` title resolution (`spec_creator.cjs:948`), the body-file parse path in `skills/sdw-spec/scripts/sdw_spec.cjs` (`issue create --body-file`), and import title/slug derivation in `importRemoteSpec` (tracker title feeds `cleanTitleSlug`). Issue #233 introduced spec-format SCM issue writing; no tracker item covers the title fallback defect (searched).

### Evidence (verified in this repository, 2026-12-17)

- `gh issue view 279` through `282` each returned title `SCM issue` while bodies opened with descriptive H1 titles.
- `spec_creator.cjs:948`: `const title = String(options.title || 'SCM issue')...` with no body-derived fallback.
- Import had to wait for `gh issue edit` title repairs so slugs became `00179-us-279-fix-...` instead of ending in `scm-issue`.

### Ordered steps

1. **Derive the title from the body H1.** In the body-file creation path, when no explicit title is supplied, extract the first H1 line of the body (markdown heading text, trimmed) as the remote title before the provider call.
   Done when: a fixture body file with an H1 creates a remote issue whose provider title equals the H1 text.

2. **Keep precedence and fallback.** Explicit title wins over the H1; a body without an H1 keeps the `SCM issue` fallback; malformed-body refusal before any provider call stays unchanged.
   Done when: fixtures for explicit title and for H1-less body each produce their expected titles.

### Exact files and symbols

`skills/sdw-spec/scripts/spec_creator.cjs` (`createRemoteIssue` title resolution), `skills/sdw-spec/scripts/sdw_spec.cjs` (`issue create` body-file handling), `tests/sdw_spec_issue_roundtrip.test.cjs`, `tests/sdw_spec.test.cjs`.

### Acceptance Criteria

- AC1: When `issue create` receives a body file with an H1 and no explicit title, the system shall create the remote issue with the H1 text as its title.
- AC2: When an explicit title is supplied, the system shall create the remote issue with that title.
- AC3: When the body file has no H1 and no explicit title is supplied, the system shall keep the `SCM issue` fallback title.

## Invariants & Edge Cases

- Producers: the body-file parser produces the derived title; `createRemoteIssue` consumes it.
- Consumers: the SCM provider title field, `sdw-spec import` slug and frontmatter title derivation, tracker list readers.
- Ordering keys: precedence is explicit title, then body H1, then fallback; no other input participates.
- Legacy data: remote issues already titled `SCM issue` keep their titles until an operator renames them.
- Multi-attempt and failure-after-success sequences: malformed bodies are still refused before any provider call, so a failed creation leaves no remote issue to retitle.

### Negative scenarios

- Body whose first heading is not an H1: expect the fallback title, not a deeper heading promoted.
- Body with surrounding whitespace around the H1 text: expect the trimmed heading text as title.

### Validation

- `node --test tests/sdw_spec_issue_roundtrip.test.cjs tests/sdw_spec.test.cjs` passes under Node 22.
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/<issue-slug>.md` exits 0 and prints `PASS` for the imported specification.
- `npm test` passes with 0 failures.

## Memory Reconciliation

- Consulted: `memo bootstrap` returned 0 active traps and 4 active decisions (`llmconfig-unavailable-model-fallback-current-session`, `dual-layer-spec-legacy-compat`, `branch-deletion-never-touches-long-lived-branches`, `refine-model-subq-savant-adequate`); `node skills/sdw-memory/scripts/sdw_memory.cjs query "00185 issue create title SCM issue spec_creator" --backend auto` returned the `single-use-abstractions` trap, the `area-sdw-spec` product constitution, and run history from spec 00172. None cover remote issue title derivation from the body H1.
- Fixed by this spec: n/a because no consulted trap or decision describes the `SCM issue` title fallback in `createRemoteIssue`.
- Not fixed: n/a because no consulted trap applies to this defect.

<!-- Decision Gate: [state_persistence] -> (Recommended) Persist to .sdw/state/{runId}.state.json -->
```

## Already-Satisfied Advisory

Non-blocking signals that this pending specification may already be satisfied by earlier work:

- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-ship-pr.md] area:sdw-ship-pr: Current state sdw-ship-pr owns the delivery tail: pre-PR verification gates, branch publishing, pull-request creation or reuse, check polling, review-thread convergence, and merge handoff. It runs standalone or as the sdw-run Step 8 delegate, carrying the active run id and specification slug into its gates and evidence
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-ship-pr.md] area:sdw-ship-pr: Prefix Feature --- --- 00024 SDW Ship PR Skill — Standalone Delivery, SCM Submission, and Review Convergence 00050 sdw-ship-pr native pre-PR enforcement: gate shipping on run-state evidence and discovered consumer prepare obligations 00059 SDW Review Thread Fidelity — Full Thread Content in list-threads and the Fixer I
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Current state sdw-run executes exactly one specification through an eight-step, state-backed pipeline, from ingestion and refinement through implementation, scoring, delivery, review, and pull-request shipping. Step 1 resolves the project root, creates isolated run state under .sdw/state/{runId}.state.json , activates
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Prefix Feature --- --- 00001 SDW Implement Orchestrator Skill 00004 Rename sdw-implement to sdw-orch (sdw-orchestrator) 00005 SDW Orchestrator Multi-Spec Batch Execution 00010 SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees 00013 SDW Orchestrator Refinement Step & Pre-
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: Current state sdw-spec owns the specification lifecycle: authoring, validation, registry synchronization, status transitions, import, archival, and drift repair. init bootstraps {specsDir}/index.specs.md ; list shows registered specifications with statuses and validation health; sync reconciles the registry against on-
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: Prefix Feature --- --- 00002 SDW Spec Management Skill 00038 SDW Spec Drift Repair 00077 Bugfix Specification Type and Router Intent Support 00082 sdw-spec: index.specs.md round-trip corrupts rows when a spec title contains a pipe (parse ignores escaped pipes) 00131 sdw-spec import: synthesized acceptance criteria are
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-general.md] area:general: Current state general collects cross-cutting execution controls that no single sdw- skill token owns: branching, specification metadata, test discipline, quality evaluation, harness dispatch, and model configuration. Branching is configuration-driven: presets and lanes model trunk-based, Git Flow, and environment-lane
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-general.md] area:general: Prefix Feature --- --- 00027 LLM-Judge Conformance Scoring 00040 SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync 00041 Versioned spec files for creation, editing, and drift repair 00042 Reduce repeated full test suite runs during task implementation 00063 Orchestrator checkpoint commits
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-scm.md] area:scm: Current state scm is the explicit source-control surface: one configured provider drives GitHub or Azure DevOps operations, repository automation runs through GitHub Actions, and imported tracker items close through the delivering pull request. scmProvider in .sdw/config.json selects the active provider ( github or azu
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-scm.md] area:scm: Prefix Feature --- --- 00011 GitHub Actions Integration — CI, Agentic Code Review, and Skills Distribution 00012 SCM Provider Selection — Explicit GitHub/Azure DevOps Routing with Safe Disable 00051 issue linkage: imported SCM issues close automatically when the implementing pull request references the source item id 0
