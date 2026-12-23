# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00203-us-322-bin-review-dry-run-cjs-sync-loca
- **Run ID:** run-1797985187253-00203-us-322-bin-review-dry-ru
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-23T00:20:06.983Z

## Harness Reload

- **Previous Slug:** 00202-us-327-fix-sdw-run-dag-planner-extracts
- **Changed Files:**
  - `skills/sdw-run/scripts/dag_planner.cjs`
  - `skills/sdw-run/scripts/sdw_run.cjs`
  - `skills/sdw-run/scripts/spec_grilling.cjs`
- **At Head:** 03c892a079f823a927233e775632f6d4f669a300

## Decision Gaps & Resolutions

Clean check: all decision dimensions covered. No gaps required resolution.

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 4
- **Gaps Resolved:** 0

## Technical Blueprint

- **Architectural Approach:** Bring the local dry-run review (`npm run review:dry`, `bin/review-dry-run.cjs`) and the PR review Action (`.github/workflows/agentic-code-review.yml`) back into invocation parity, so a local dry-run on a feature branch predicts the CI reviewer invocation for that branch (modulo `--dry-run`/posting).
- **Test Plan:** Detached HEAD with `AGENTIC_CODE_REVIEWERS_SOURCE_BRANCH` set → invocation uses the override, no auto-detection failure.
- **Target Files:**
  - `bin/review-dry-run.cjs`
  - `.github/workflows/agentic-code-review.yml`
  - `@opencode/cli@2.5.1`
  - `tests/sdw_review_dry_run_parity.test.cjs`
  - `skills/sdw-spec/scripts/validate_spec.cjs`

## Refined Spec Snapshot

```markdown
---
id: "322"
slug: 00203-us-322-bin-review-dry-run-cjs-sync-loca
title: "bin/review-dry-run.cjs: sync local dry-run with agentic-code-reviewers PR review workflow"
source: github
sourceIssue: 322
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/322
type: feature
status: draft
specDate: 2026-12-22
---

# bin/review-dry-run.cjs: sync local dry-run with agentic-code-reviewers PR review workflow

### Goal

Bring the local dry-run review (`npm run review:dry`, `bin/review-dry-run.cjs`) and the PR review Action (`.github/workflows/agentic-code-review.yml`) back into invocation parity, so a local dry-run on a feature branch predicts the CI reviewer invocation for that branch (modulo `--dry-run`/posting).

### Why

Both entry points invoke the same `agentic-code-reviewers` runner, but parameters and defaults have drifted (issue #322). Refine-time re-verification against current code (2026-12-22) confirms some gaps and shows others already partially closed, so this spec fixes only what still diverges:

- Confirmed divergent: CI execute step hardcodes `AGENTIC_CODE_REVIEWERS_TIMEOUT_MS: "1200000"` (workflow line 131), overriding the job-level `vars.SDW_CODE_REVIEW_TIMEOUT_MS || '180000'` (line 51) that local defaults mirror (`DEFAULT_TIMEOUT_MS = '180000'`, `bin/review-dry-run.cjs:13`). Target branch: dry-run defaults to `refs/heads/master` while CI reviews against the PR base (often `develop`). Version: dry-run pins `@opencode/cli@2.5.1` (`PINNED_OPENCODE_V2_VERSION`, line 16; `package.json` devDependency), CI resolves latest.
- Already closed or nearly closed, to verify and lock with tests rather than rewrite: `AGENTIC_CODE_REVIEWERS_SOURCE_BRANCH` env is read (line 40) and passed as `--source-branch` (line 70), and dry-run already defaults `AGENTIC_CODE_REVIEWERS_VERBOSE` to `'true'` (lines 145-146), matching CI's var-or-`true` (workflow line 139).
- Intentional divergence to document: dry-run patches downloaded `run.sh` for non-v2 engines (adds the plain `'opencode'` provider, lines 177-184); CI runs v2 only, so patching stays local.

Already in sync and out of this spec's change path: engine/model/variant defaults, include/exclude patterns (`.sdw/state/**`), score-min 5, Custom stack, custom prompt asset, ref/sha256 handling, max rounds 20.

### User-visible change

`npm run review:dry` on a feature branch with an open PR targets the PR base branch without manual env overrides, times out on the same budget CI uses, and resolves the same OpenCode CLI line CI resolves; `AGENTS.md` §9 documents the version policy and the local-only non-v2 patch.

### Scope

- Timeout: single source of truth in the repo var for both entry points.
- Target branch: dry-run defaults to the PR base when a PR exists for the head branch.
- Version: dry-run resolves latest `@opencode/cli` like CI; docs and pins updated to say so.
- Source-branch override and verbose defaults: verify current behavior, add parity tests, fix only residual divergence.
- Document the local-only runner patch divergence.

### Out of scope

- Changing reviewer engine/model/variant defaults, patterns, score-min, stack, or prompt asset (already in sync).
- Applying the non-v2 `run.sh` patch in CI (CI is v2-only).
- Changing the `agentic-code-reviewers` runner itself.

### Human-owned decisions

Grilled 2026-12-22:

- Timeout source: honor `vars.SDW_CODE_REVIEW_TIMEOUT_MS` in the CI execute step (remove the hardcoded `1200000`); the var (default `180000`) governs CI and local alike.
- Version policy: unpin the dry-run to latest `@opencode/cli`, matching CI resolution today. Accepted cost: local/CI skew between releases is possible; reproducibility is traded for always-matching-CI. This reverses the pinned-binary rule in `AGENTS.md` §9/§10, which this spec updates.
- Runner patch: keep the local non-v2 patch and document it; parity is scoped to the default v2 path CI actually runs.

## Implementation Plan

### Prior Work Sweep

Tracker source (github #322). Memory consulted: `sdw-memory query` for `review-dry-run agentic-code-reviewers timeout source-branch pin` (constitution area `general`, spec 00118 review-loop history; trap `surgical-diff-hygiene` generic, no dry-run-specific trap); `memo search "review:dry agentic-code-reviewers drift"` (no matching records). `AGENTS.md` §9 documents the current pinned dry-run contract this spec deliberately changes. No existing dedicated dry-run test file under `tests/` (only unrelated `sdw_code_review.test.cjs`).

### Architectural Design & Compatibility Invariants

- One timeout source: `vars.SDW_CODE_REVIEW_TIMEOUT_MS` with default `180000`, read at job level in CI and via env-or-`DEFAULT_TIMEOUT_MS` locally; no hardcoded override may shadow it in either entry point.
- Version resolution parity over pinning: both entry points resolve `@opencode/cli` latest at run time; docs must state the accepted skew risk instead of claiming a pinned guarantee.
- The non-v2 `run.sh` patch stays local-only and is documented as intentional divergence; CI behavior for the v2 engine must remain byte-equivalent in invocation args.
- Already-synced parameters (engine/model/variant, patterns, score-min, stack, prompt, ref/sha256, max rounds) are regression-checked, not re-decided.

### Ordered steps

1. **Re-verify the already-closed gaps and lock them with tests.**
   Confirm `AGENTIC_CODE_REVIEWERS_SOURCE_BRANCH` flows env → config → `--source-branch` (lines 40, 70) including on detached HEAD, and verbose defaults to `'true'` locally (lines 145-146). Fix only residual divergence found (for example auto-detection masking an explicit override).
   Done when: tests prove an explicit source-branch env wins over auto-detection and verbose resolves `true` when unset, in both entry points' env construction.

2. **Make the repo var the single timeout source.**
   Remove the hardcoded `AGENTIC_CODE_REVIEWERS_TIMEOUT_MS: "1200000"` from the workflow execute step (line 131) so job-level `vars.SDW_CODE_REVIEW_TIMEOUT_MS || '180000'` (line 51) governs; leave dry-run `DEFAULT_TIMEOUT_MS`/env handling (lines 13, 141-142) as-is.
   Done when: no `1200000` literal remains in `.github/workflows/agentic-code-review.yml`, and a test asserts local timeout resolution equals the var-or-`180000` CI rule.

3. **Default the dry-run target branch to the PR base.**
   When no `AGENTIC_CODE_REVIEWERS_TARGET_BRANCH` override is set and an open PR exists for the current head branch, resolve the target from that PR's base ref (for example via `gh pr view --json baseRefName`); otherwise keep the documented fallback chain (env override, then existing default) and document it in `AGENTS.md` §9.
   Done when: on a feature branch with an open PR to `develop`, dry-run selects `refs/heads/develop` with no env override; with no PR, behavior matches the documented fallback.

4. **Unpin the dry-run OpenCode version to latest.**
   Remove the `2.5.1` pin forcing in `bin/review-dry-run.cjs` (`PINNED_OPENCODE_V2_VERSION`, line 16) so the script resolves `@opencode/cli` latest as CI does; update `package.json`/`package-lock.json` and `AGENTS.md` §9/§10 text that mandates the pinned `opencode2` binary, recording the accepted skew risk.
   Done when: no `2.5.1` pin governs dry-run resolution, `grep -rn "2.5.1" AGENTS.md bin/ package.json` shows only historical mentions (if any), and docs state latest-resolution parity.

5. **Document the local-only patch and add parity tests.**
   Document in `AGENTS.md` §9 that the non-v2 `run.sh` patch (lines 177-184) is local-only by design and CI parity is scoped to the v2 engine. Add `tests/sdw_review_dry_run_parity.test.cjs` asserting env/arg construction parity (timeout source, source branch, verbose, target default resolution logic with `gh` stubbed or factored pure) without invoking the network runner.
   Done when: the parity suite passes and `AGENTS.md` §9 no longer claims a pinned binary or omits the patch divergence.

### Exact files and symbols

- `bin/review-dry-run.cjs`: `DEFAULT_TIMEOUT_MS` (line 13), `PINNED_OPENCODE_V2_VERSION` (line 16), source-branch env read (line 40) and `--source-branch` arg (line 70), env construction for timeout/verbose (lines 141-146), non-v2 `run.sh` patch (lines 177-184), target-branch default resolution.
- `.github/workflows/agentic-code-review.yml`: job env timeout var (line 51), hardcoded execute-step timeout (line 131, removed), verbose var (line 139, unchanged).
- `AGENTS.md`: §9 local dry-run contract (pinned binary, defaults table), §10 `opencode2` pin rule.
- `package.json` and `package-lock.json`: `@opencode/cli` pin removal/update.
- `tests/sdw_review_dry_run_parity.test.cjs`: new parity suite; `npm test` must stay green.

### Acceptance Criteria

- AC1: When `AGENTIC_CODE_REVIEWERS_SOURCE_BRANCH` is set, the system shall pass its value as `--source-branch` in the dry-run invocation, taking precedence over git auto-detection including on detached HEAD.
- AC2: The system shall resolve the review timeout from `vars.SDW_CODE_REVIEW_TIMEOUT_MS` (default `180000`) in both the CI workflow and the local dry-run, with no hardcoded `1200000` override in the workflow.
- AC3: When a feature branch has an open pull request and no target-branch env override is set, the system shall default the dry-run target to that pull request's base branch.
- AC4: The system shall resolve the latest `@opencode/cli` in the local dry-run, matching CI version resolution, and shall not force the former `2.5.1` pin.
- AC5: The system shall document in `AGENTS.md` §9 the latest-version parity policy (including accepted skew risk) and the local-only non-v2 runner patch divergence.
- AC6: While the v2 engine is used, the system shall keep the already-synced invocation parameters (engine/model/variant, patterns, score-min, stack, prompt asset, max rounds) identical between local dry-run and CI.
- AC7: The system shall default `AGENTIC_CODE_REVIEWERS_VERBOSE` to `true` when unset in the local dry-run env construction, matching the CI var-or-`true` rule.
- AC8: The system shall pass `tests/sdw_review_dry_run_parity.test.cjs` and `npm test` on Node 22 without network access to the review runner.

## Invariants & Edge Cases

- Producers: `bin/review-dry-run.cjs` env/arg construction and `.github/workflows/agentic-code-review.yml` env blocks jointly produce the runner invocation; repository variables (`vars.SDW_CODE_REVIEW_TIMEOUT_MS`, `vars.SDW_CODE_REVIEW_ENGINE/MODEL/VARIANT`) are the shared inputs.
- Consumers: `agentic-code-reviewers` `run.sh` (downloaded at run time) consumes exactly the env/args these two producers emit; `AGENTS.md` §9 is the human contract describing them.
- Ordering keys: none; env precedence is fixed (explicit env > repo var > documented default > auto-detection) and source-branch explicit override must beat auto-detection.
- Legacy data: existing `AGENTIC_CODE_REVIEWERS_*` env overrides in developer shells keep working unchanged; removing the version pin changes `node_modules` binary expectations for contributors, documented in `AGENTS.md` §10.
- Multi-attempt sequences: re-running dry-run after a version float picks up whatever latest resolves at that moment; CI red/green can differ across a release boundary, which is the accepted cost recorded in Human-owned decisions.

### Validation commands

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00203-us-322-bin-review-dry-run-cjs-sync-loca.md`
- `node --test tests/sdw_review_dry_run_parity.test.cjs`
- `grep -n "1200000" .github/workflows/agentic-code-review.yml` (expect no match) and `grep -rn "2.5.1" AGENTS.md bin/review-dry-run.cjs package.json` (expect no governing pin)
- `npm test`

## Notes

- Imported from github #322; gaps 1 and 6 were re-verified at refine time and found already implemented in current code, so their steps are verify-and-lock rather than build-from-scratch.
- Helpers stay Node.js CommonJS standard library only; no new runtime dependencies (`gh` is already a documented prerequisite in `AGENTS.md` §9/§10).

## Out of Scope

| Feature | Reason |
|---|---|
| Reviewer engine/model/variant re-selection | Already in sync per issue #322 |
| Applying the non-v2 patch in CI | CI runs v2 only; grilled decision keeps patch local |
| Re-pinning to a newer fixed `@opencode/cli` version | Grilled decision: latest-resolution parity |

## Assumptions & Open Questions

| Assumption | Chosen default | Rationale | Confirmed |
|------------|----------------|-----------|-----------|
| Timeout single source of truth | Honor `vars.SDW_CODE_REVIEW_TIMEOUT_MS` (default `180000`) in CI execute step; remove hardcoded `1200000` | Grilled 2026-12-22; var already exists at job level | y |
| OpenCode version policy | Unpin dry-run to latest, matching CI; update `AGENTS.md` §9/§10 and `package.json` | Grilled 2026-12-22; accepted skew risk over guaranteed drift from CI | y |
| Non-v2 runner patch | Keep local patch, document divergence; parity scoped to v2 | Grilled 2026-12-22; legacy local engines keep their auth workaround | y |
| Gaps 1 and 6 status | Source-branch override and verbose default already implemented; verify and lock with tests | Code at `bin/review-dry-run.cjs:40,70,145-146` on 2026-12-22 | y |
| PR-base target default | Resolve from open PR for head branch; documented fallback otherwise | Matches CI PR-base semantics without manual env | n |

## Definition of Ready (DoR)

| Row | Verification method |
|---|---|
| Each #322 gap re-verified against current code | Line citations in Why; step 1 verify-and-lock |
| Either/or decisions settled | Grill answers recorded in Assumptions (timeout, version, patch) |
| Parity measurable without network | New `tests/sdw_review_dry_run_parity.test.cjs` over env/arg construction |
| Docs contract updated with behavior | `AGENTS.md` §9/§10 edits in steps 4-5 |

## Validation & Observation Notes

### Telemetry & Observable Signals

- Dry-run console output naming resolved source ref, target ref, timeout, and engine before invoking the runner.
- `grep` evidence: no `1200000` in the workflow; no governing `2.5.1` pin in `bin/`, `package.json`, or `AGENTS.md`.

### Negative & Failing Test Scenarios

- Detached HEAD with `AGENTIC_CODE_REVIEWERS_SOURCE_BRANCH` set → invocation uses the override, no auto-detection failure.
- Repo var unset → both entry points resolve timeout `180000`; repo var set to `600000` → both resolve `600000`.
- Feature branch without an open PR and no env override → documented fallback target, no crash.
- Non-v2 engine selected locally → patch path still applies; v2 path unchanged.

## Memory Reconciliation

- Consulted: `sdw-memory query` for `review-dry-run agentic-code-reviewers timeout source-branch pin` (constitution area `general`, spec 00118 review-loop history; trap `surgical-diff-hygiene` generic); `memo search "review:dry agentic-code-reviewers drift"` (no matching records); `AGENTS.md` §9/§10 current contract.
- Fixed by this spec: n/a because no applicable trap record was consulted; drift evidence comes from issue #322 and refine-time code re-verification.
- Not fixed: n/a because the consulted generic trap (`surgical-diff-hygiene`) is a delivery-time discipline, not a defect this spec owns.
```

## Already-Satisfied Advisory

Non-blocking signals that this pending specification may already be satisfied by earlier work:

- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-general.md] area:general: Current state general collects cross-cutting execution controls that no single sdw- skill token owns: branching, specification metadata, test discipline, quality evaluation, harness dispatch, and model configuration. Branching is configuration-driven: presets and lanes model trunk-based, Git Flow, and environment-lane
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-general.md] area:general: Prefix Feature --- --- 00027 LLM-Judge Conformance Scoring 00040 SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync 00041 Versioned spec files for creation, editing, and drift repair 00042 Reduce repeated full test suite runs during task implementation 00063 Orchestrator checkpoint commits
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Current state sdw-run executes exactly one specification through an eight-step, state-backed pipeline, from ingestion and refinement through implementation, scoring, delivery, review, and pull-request shipping. Step 1 resolves the project root, creates isolated run state under .sdw/state/{runId}.state.json , activates
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Prefix Feature --- --- 00001 SDW Implement Orchestrator Skill 00004 Rename sdw-implement to sdw-orch (sdw-orchestrator) 00005 SDW Orchestrator Multi-Spec Batch Execution 00010 SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees 00013 SDW Orchestrator Refinement Step & Pre-
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-ship-pr.md] area:sdw-ship-pr: Current state sdw-ship-pr owns the delivery tail: pre-PR verification gates, branch publishing, pull-request creation or reuse, check polling, review-thread convergence, and merge handoff. It runs standalone or as the sdw-run Step 8 delegate, carrying the active run id and specification slug into its gates and evidence
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-ship-pr.md] area:sdw-ship-pr: Prefix Feature --- --- 00024 SDW Ship PR Skill — Standalone Delivery, SCM Submission, and Review Convergence 00050 sdw-ship-pr native pre-PR enforcement: gate shipping on run-state evidence and discovered consumer prepare obligations 00059 SDW Review Thread Fidelity — Full Thread Content in list-threads and the Fixer I
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-scm.md] area:scm: Current state scm is the explicit source-control surface: one configured provider drives GitHub or Azure DevOps operations, repository automation runs through GitHub Actions, and imported tracker items close through the delivering pull request. scmProvider in .sdw/config.json selects the active provider ( github or azu
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-scm.md] area:scm: Prefix Feature --- --- 00011 GitHub Actions Integration — CI, Agentic Code Review, and Skills Distribution 00012 SCM Provider Selection — Explicit GitHub/Azure DevOps Routing with Safe Disable 00051 issue linkage: imported SCM issues close automatically when the implementing pull request references the source item id 0
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-retro.md] area:sdw-retro: Current state sdw-retro reviews one completed sdw-run run after delivery, reporting deterministic friction signals and evidence-bound improvement candidates from run state, step artifacts, and named transcripts. When retro.enabled is true , sdw-run runs the retrospective automatically and records the outcome in state.r
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-retro.md] area:sdw-retro: Prefix Feature --- --- 00045 Automatic Retrospective After Delivery and Operational-Slip Detection 00047 Host-Aware Session Transcript Discovery and Context Fallback for Retrospectives 00048 Transcript Signal Precision — Command Shape and Repeated Invocation Matching 00049 Agent-Agnostic Transcript Discovery — Environm
