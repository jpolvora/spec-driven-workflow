# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00223-us-359-feat-sdw-config-sdw-ship-pr-sdw
- **Run ID:** run-1798071422518-00223-us-359-feat-sdw-config-s
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-24T00:17:20.972Z

## Harness Reload

- **Previous Slug:** 00210-sdw-ship-pr-help-unknown-flags
- **Changed Files:**
  - `skills/sdw-ship-pr/SKILL.md`
  - `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs`
- **At Head:** 0705bdea779e95cf7cf34a01f9caa9dd93639737

## Decision Gaps & Resolutions

Clean check: all decision dimensions covered. No gaps required resolution.

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 4
- **Gaps Resolved:** 0

## Technical Blueprint

- **Architectural Approach:** Goal: Add the boolean configuration key `includeStateArtifacts` (default `false`) to `.sdw/config.json` and its schema so SDW can optionally save the active delivery's workflow state artifacts under the configured `stateDir` (default `.sdw/state/**`) in a dedicated complement commit on the delivery pull request (or a local-only commit on the feature branch when there is no PR), while keeping every implementation commit unchanged.
- **Test Plan:** If a state artifact is listed in `--dirty-files` or `filesChanged` while `includeStateArtifacts` is false or absent and it still appears in a commit or PR, then the default-false filter must fail verification.
- **Target Files:**
  - `.sdw/config.json`
  - `.sdw/config.schema.json`
  - `skills/sdw-config/scripts/sdw_config.cjs`
  - `skills/sdw-config/references/config.schema.json`
  - `skills/sdw-config/references/config_spec.md`
  - `sdw-run/scripts/state_manager.cjs`
  - `skills/sdw-run/scripts/state_manager.cjs`
  - `skills/sdw-code-review/scripts/sdw_code_review.cjs`
  - `skills/sdw-run/scripts/sdw_run.cjs`
  - `skills/sdw-run/scripts/sandbox.cjs`
  - `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs`
  - `.github/workflows/agentic-code-review.yml`
  - `bin/review-dry-run.cjs`
  - `.github/agentic-code-reviewers-prompt.md`
  - `skills/sdw-fixer/scripts/sdw_fixer.cjs`
  - `skills/sdw-run/scripts/score_evaluator.cjs`
  - `skills/sdw-ship-pr/references/ship_protocol.md`
  - `skills/sdw-ship-pr/SKILL.md`
  - `skills/sdw-run/references/orchestrator_protocol.md`
  - `.sdw/directory-structure.md`
  - `scripts/build-site.cjs`
  - `docs/index.html`
  - `skills/sdw-rules/scripts/sdw_rules.cjs`
  - `tests/sdw_config_defaults.test.cjs`
  - `tests/sdw_ship_pr.test.cjs`
  - `tests/sdw_scoped_commit.test.cjs`
  - `tests/sdw_code_review.test.cjs`
  - `tests/sdw_include_state_artifacts.test.cjs`
  - `skills/sdw-spec/scripts/validate_spec.cjs`

## Refined Spec Snapshot

```markdown
---
id: "359"
slug: 00223-us-359-feat-sdw-config-sdw-ship-pr-sdw
title: "feat(sdw-config,sdw-ship-pr,sdw-run): add includeStateArtifacts config key for delivery commits and PRs"
source: github
sourceIssue: 359
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/359
type: feature
status: draft
specDate: 2026-12-23
---

# feat(sdw-config,sdw-ship-pr,sdw-run): add includeStateArtifacts config key for delivery commits and PRs

Goal: Add the boolean configuration key `includeStateArtifacts` (default `false`) to `.sdw/config.json` and its schema so SDW can optionally save the active delivery's workflow state artifacts under the configured `stateDir` (default `.sdw/state/**`) in a dedicated complement commit on the delivery pull request (or a local-only commit on the feature branch when there is no PR), while keeping every implementation commit unchanged.

Why: `.sdw/config.schema.json` is the source of configuration defaults, and SDW skills and workflows query `.sdw/config.json` for enabling or disabling runtime features. `sdw-run` and `sdw-ship-pr` commit implemented files at each workflow step, while the workflow itself writes state artifacts for continuation, pause, resume, audit, and evidence under `.sdw/state/**` (run state JSON, step artifacts, task prompts, evidence files, judge files, gate records, and ship logs). In most repositories those state files are not source controlled or are ignored by `.gitignore`, so delivery history records only the resulting specification work and the detailed execution history of the workflow steps is lost. That default is fine. Sometimes, or in specific repositories, the execution trail is wanted alongside the delivered feature in the same PR. Today no switch exists: `sdw-run` hard-excludes `.sdw/state/` from commits through `isScopedExcluded` and `stageAndCommitOnly`, while `sdw-ship-pr` dirty selection can commit state paths if they are explicitly approved or appear in run files, and ignored state files are invisible to `git status --porcelain -uall`.

User-visible change: When `includeStateArtifacts` is `false` or absent (default), delivery and ship commits and PR branches contain only specification implementation work; state artifacts under the resolved state directory are excluded from every commit and PR, even when tracked and dirty, listed in an approved dirty-file list, or reported in task `filesChanged`, and they remain untracked, ignored, or dirty in the working tree. When `includeStateArtifacts` is `true`, intermediate implementation commits (Steps 4, 6, and 7 and the ship dirty-worktree commit) still exclude state artifacts. At delivery time, `sdw-ship-pr` reads the key itself from config (no new orchestrator flag), creates or reuses the PR, then adds one dedicated complement commit containing only the active run/spec state artifacts and pushes it to the open PR head branch before review convergence and optional merge; ignored artifacts are force-added without editing `.gitignore`. When there is no PR in a real run (`scmProvider: none` or push off), the same dedicated commit is created locally on the feature branch and is not pushed. State artifacts are data to save, not code to review: SDW-owned review surfaces and the PR body mark the configured state directory as excluded from code review, so only implementation files outside the state directory are reviewed. Sandbox artifacts (`.sdw/sandbox/**`) and worktrees (`.sdw/worktrees/**`) remain excluded regardless of the key.

Scope: Configuration schema, defaults, validation, and documentation for `includeStateArtifacts`; a shared active-delivery state-artifact resolver for the resolved `stateDir`; a dedicated complement commit actuator owned by `sdw-ship-pr` that runs after PR creation and before convergence (local-only fallback when no PR exists); keeping intermediate commits state-free in both modes; excluding the resolved state directory from SDW-owned code-review, judge, and fixer diffs and from PR review scope; recording the artifact commit outcome; focused tests and protocol documentation.

Out of scope: Changing repository `.gitignore` rules; adding an orchestrator-to-ship-pr CLI flag; mixing state artifacts into Step 4 task checkpoints, Step 6 delivery commits, Step 7 fix commits, or the ship dirty-worktree commit; reviewing or fixing state artifact contents; committing `.sdw/sandbox/**`, `.sdw/worktrees/**`, secrets, or unrelated dirty files; changing state file formats or contents; retro or memory backend behavior; rewriting history for state artifacts already committed on existing branches; opening a separate state-only pull request.

Human-owned decisions:
- Commit timing (settled 2026-12-23): before convergence. The complement commit lands after PR creation/reuse and before review convergence and optional merge, so auto-merge includes it and CI checks the final head once. After-merge placement is impossible on a closed PR.
- Handoff (settled 2026-12-23): `sdw-ship-pr` reads `includeStateArtifacts` from config itself. No parameter is passed by `sdw-run` Step 8 and no new CLI flag is added; standalone `sdw-ship-pr` honors the same key.
- Artifact scope (settled 2026-12-23): active run/spec only (run state JSON, `{slug}/{runId}/` artifacts, spec gate record, this run's ship log). Unrelated historical runs, batch manifests, monitor events, and `scm-created` records stay out.
- Failure mode (settled 2026-12-23): non-blocking and recorded. A failed artifact commit records `artifactCommit.ok: false` in the report and run state and leaves the delivery result unchanged; re-running ship retries.
- No-PR case (settled 2026-12-23): local commit only. With no PR in a real run, a dedicated local complement commit is created on the feature branch and not pushed. Dry-run only simulates it and sandbox runs skip it, because dry-run forbids writes and sandbox promotion refuses state paths.

## Implementation Plan

### Design Intent

Read one schema-defaulted boolean, `includeStateArtifacts` (default `false`), through the existing configuration loader. Both modes keep state artifacts out of intermediate implementation commits; the switch only enables a dedicated delivery-time complement phase owned by `sdw-ship-pr`. When enabled, after PR creation or reuse and before review convergence, resolve the active delivery's artifacts under the expanded `stateDir`, filter transient and unrelated paths, stage them with force-add when `.gitignore` ignores them, create one deterministic complement commit containing only those artifacts, and push it to the open PR head branch. When no PR exists in a real run, create the same commit locally without pushing. Review surfaces exclude the state directory in both modes, and the complement outcome is recorded without ever failing the delivery.

### Prior Work Sweep

- Configuration plumbing: `DEFAULT_CONFIG`, `DEFAULT_SCHEMA`, and `validateConfigSchema` in `skills/sdw-config/scripts/sdw_config.cjs`; `.sdw/config.schema.json` and `skills/sdw-config/references/config.schema.json` mirror the schema defaults; `skills/sdw-config/references/config_spec.md` documents keys; `sdw-ship-pr` reads config through `loadConfig`, `sdw-run` through `loadProjectConfig`, and `sdw-run/scripts/state_manager.cjs` resolves `stateDir`. Spec 00117 and spec 00162 define the config-key touchpoint checklist.
- State layout: `skills/sdw-run/scripts/state_manager.cjs` writes run state at `{stateDir}/{runId}.state.json` via `getStateFilePath` and per-run artifacts at `{stateDir}/{specSlug}/{runId}/` via `resolveArtifactsDir`; gate records live at `{stateDir}/{specSlug}.gate-record.json` through `gate_record.cjs`; ship logs use `resolveShipPrLogPath` (`{stateDir}/ship-pr-{id}.log`). Code review reports default to `{stateDir}/code-review.report.md` in `skills/sdw-code-review/scripts/sdw_code_review.cjs`.
- `sdw-run`: Steps 4, 6, and 7 commit through `collectDeliveryFiles`, `getStatusFiles`, `isScopedExcluded`, and `stageAndCommitOnly` in `skills/sdw-run/scripts/sdw_run.cjs`, which hard-exclude `.sdw/state/`; Step 8 delegates shipping to `sdw_ship_pr.cjs` via `spawnSync`, then saves final run state and optional retro output. Sandbox promotion in `skills/sdw-run/scripts/sandbox.cjs` refuses commit ranges containing `.sdw/state/` paths.
- `sdw-ship-pr` (`runShipPr` in `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs`): pre-PR gates, dirty selection through `selectDirtyFiles`/`commitDirtyWorktree`, branch push, PR creation or reuse through `buildPrBody`, review convergence, optional merge, post-merge sync/cleanup/issue closure, and `persistShipState`. `cmdDirtyPlan` and `collectRunFiles` do not filter state paths, `git status --porcelain -uall` hides gitignored state files, and an already-MERGED early exit (spec 00180) returns before gates. No post-delivery artifact phase exists.
- Review surfaces: `.github/workflows/agentic-code-review.yml` already sets `AGENTIC_CODE_REVIEWERS_EXTRA_EXCLUDE_PATTERNS: ".sdw/state/**"` and `bin/review-dry-run.cjs` already sets `EXTRA_EXCLUDES = '.sdw/state/**'`, but `.github/agentic-code-reviewers-prompt.md` has no state-artifact exclusion bullet and both patterns are literal defaults rather than the configured `stateDir`. `sdw_code_review.cjs` `getChangedFiles` collects diff and status paths with only a `.git/` filter. `score_evaluator.cjs` `collectRawDiff` and `getTouchedFiles` apply no state exclusion. `skills/sdw-fixer/scripts/sdw_fixer.cjs` already skips literal `.sdw/state` and `.sdw/sandbox` prefixes. `buildPrBody` carries no review-scope note for state artifacts.
- This repository stopped ignoring `.sdw/state/**` in issue #334 and spec 00208, while other repositories commonly ignore it; the feature must handle tracked, untracked, and ignored state artifacts. A repository grep on 2026-12-23 found no `includeStateArtifacts` key in schemas, scripts, specs, issues, or tests.

### Ordered Steps

1. **Add config key plumbing.** Do not add a CLI flag while adding `includeStateArtifacts: false` to `DEFAULT_CONFIG` and the top-level boolean schema in `DEFAULT_SCHEMA` in `skills/sdw-config/scripts/sdw_config.cjs`, mirroring it in `.sdw/config.schema.json` and `skills/sdw-config/references/config.schema.json`, including the default in `.sdw/config.json`, and extending `validateConfigSchema` so a non-boolean value fails naming `includeStateArtifacts`. `sdw-ship-pr` reads the key through the existing `loadConfig` path with absent treated as `false`. Update `skills/sdw-config/references/config_spec.md` supported-properties table and schema snippet.
   Done when: `node skills/sdw-config/scripts/sdw_config.cjs check --root . --json` passes, `init` and `sync` materialize `includeStateArtifacts` as `false`, validation rejects `"includeStateArtifacts": "yes"` naming the key, and both schema copies stay byte-identical.

2. **Implement the active-delivery state-artifact resolver and complement actuator.** In `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs`, add helpers that read `includeStateArtifacts` with default `false`, resolve `stateDir` through `resolveStateDir`, and collect existing regular files for the active delivery only: the run state file from `locateStateFile`, the run artifact directory `{stateDir}/{specSlug}/{runId}/`, the spec gate record, and the matching ship log from `resolveShipPrLogPath`. Exclude transient patterns (`.tmp`, `.lock`, `.swp`, `.swo`, trailing `~`, `.DS_Store`), sandbox, worktrees, `.git`, absolute paths, and traversal escapes, matching on directory boundaries so `.sdw/stateful` does not match. Add one actuator that stages these paths with `git add -f -- <path>` when ignored, commits with a deterministic complement message such as `chore(delivery): include state artifacts` limited by pathspec, and pushes to the existing PR head branch in remote mode or leaves the commit local in local mode. Export the resolver and actuator for tests; do not touch unrelated state files, implementation commits, or `.gitignore`.
   Done when: unit tests in a temp repo prove tracked, untracked, and gitignored active-delivery artifacts are collected and force-added, custom `stateDir`, transient files, sibling names, traversal paths, sandbox, worktree, and unrelated historical state files are excluded, and an empty artifact set produces no commit.

3. **Enforce state-free intermediate commits in both modes.** Do not relax existing exclusions when `includeStateArtifacts` is `true`: keep `isScopedExcluded`, `collectDeliveryFiles`, and `stageAndCommitOnly` in `skills/sdw-run/scripts/sdw_run.cjs` as-is for Steps 4, 6, and 7, and apply an explicit state-path filter in `sdw-ship-pr` `selectDirtyFiles`, `collectRunFiles`, `cmdDirtyPlan`, and `commitDirtyWorktree` so state paths never enter the ship dirty-worktree commit or its approved selection, even when listed in `--dirty-files` or run files, because the later complement commit is their only delivery path. Under `false` or absent, keep the same hard exclusion and leave state files untouched in the working tree; `dirty-plan` and `report.dirtyCommit` report them as excluded.
   Done when: with the key absent, false, or true, Step 4/6/7 commits and the ship dirty commit contain no resolved-state-dir paths, explicit `--dirty-files` entries for state paths are excluded and reported, and false-mode behavior is byte-identical to today.

4. **Integrate the complement commit into `runShipPr` before convergence, with local fallback.** In `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs`, after PR creation or reuse and before review convergence and optional merge, when `includeStateArtifacts` is `true` and the run is not dry-run or sandbox, call the actuator from step 2: push to the open PR head branch when a PR exists, otherwise create the commit locally on the head branch without pushing. Record `artifactCommit` (`status`, `mode: remote|local`, `commit`, `files`, `pushed`, `skippedReason`, or `error`) and include it in `persistShipState` output under `steps[8].output`. Catch actuator failures into `artifactCommit.ok: false` and continue delivery unchanged; do not fail gates, convergence, or merge for artifact errors. Dry-run records a simulated skip with no writes, sandbox records a skip, and the already-MERGED early exit records `skippedReason: already-merged` rather than creating a diverging local commit. The committed artifacts are a snapshot at complement time; later Step 8 persistence, retro, and log updates stay in the working tree and are not part of the complement commit.
   Done when: with `true` in a temp repo with an open PR branch and gitignored state artifacts, one dedicated complement commit is pushed before convergence, the PR head contains the state paths, implementation commits remain state-free, `.gitignore` is unchanged, reruns create no duplicate empty commit, no-PR real runs produce a local-only commit, a forced actuator failure leaves delivery `success` unchanged with `artifactCommit.ok: false` recorded, and dry-run, sandbox, and already-merged cases skip with recorded reasons.

5. **Exclude state artifacts from every review scope.** Do not review state files as implementation: filter the resolved `stateDir` paths out of `getChangedFiles` in `skills/sdw-code-review/scripts/sdw_code_review.cjs` (config-resolved `stateDir` when loadable, literal `.sdw/state` fallback, keeping the existing `.git/` filter), add a state pathspec exclusion to `collectRawDiff` and `getTouchedFiles` in `skills/sdw-run/scripts/score_evaluator.cjs`, and extend the literal `SKIP_PREFIXES` in `skills/sdw-fixer/scripts/sdw_fixer.cjs` to the resolved `stateDir` so convergence fixers never edit artifact files. In `buildPrBody`, when `includeStateArtifacts` is `true`, add a `## State artifacts` note stating that paths under the resolved state directory are workflow execution artifacts included only to save them, are data rather than implementation, and must be excluded from code review. Add a Do-not-report bullet for state artifact files to `.github/agentic-code-reviewers-prompt.md`, verify `.github/workflows/agentic-code-review.yml` keeps the `.sdw/state/**` exclude pattern, and document in `skills/sdw-ship-pr/references/ship_protocol.md` that consumer CI must set its exclude pattern to the configured `stateDir` (default `.sdw/state/**`), because the shipped exclude is a literal default and not config-aware.
   Done when: `getChangedFiles`, judge diff and touched-files collection, and fixer skip logic return no resolved-state-dir paths while still returning implementation paths, the PR body note names the resolved state directory when enabled, the CI prompt bullet exists, the workflow exclude pattern is present, and targeted tests pass.

6. **Update protocols and skill documentation.** Do not change `.gitignore` or state formats while documenting `includeStateArtifacts`, its default, ship-pr-reads-config ownership, intermediate-commit exclusion, before-convergence complement timing, local-only no-PR fallback, ignored-file force-add, active-run scope, snapshot semantics, non-blocking failure recording, and review-scope exclusion in `skills/sdw-ship-pr/references/ship_protocol.md`, `skills/sdw-ship-pr/SKILL.md`, `skills/sdw-run/references/orchestrator_protocol.md`, `skills/sdw-config/references/config_spec.md`, and `.sdw/directory-structure.md`. Regenerate the site island with `node scripts/build-site.cjs` and update `docs/index.html` only if public claims change.
   Done when: docs name `includeStateArtifacts`, default `false`, both modes, the complement timing and fallback, review-scope exclusion for the configured `stateDir`, and always-excluded paths; `node skills/sdw-rules/scripts/sdw_rules.cjs doctor` passes.

7. **Add regression tests.** Do not weaken existing assertions while adding focused coverage in `tests/sdw_config_defaults.test.cjs`, `tests/sdw_ship_pr.test.cjs`, `tests/sdw_scoped_commit.test.cjs`, `tests/sdw_code_review.test.cjs`, and a new `tests/sdw_include_state_artifacts.test.cjs` matching existing test conventions for schema default and validation, absent/false behavior, true remote complement commit with gitignored, untracked, and tracked state files, true local-only commit with no PR, intermediate commits remaining state-free under true, active-delivery scope and transient/unrelated exclusions, custom `stateDir`, path-boundary false positives, skip reasons (dry-run, sandbox, already-merged, no artifacts), non-blocking failure recording, review-scope exclusion in code-review/judge/fixer surfaces and the PR body note, and rerun idempotency.
   Done when: the targeted tests pass and `npm test` passes.

Exact files and symbols: `skills/sdw-config/scripts/sdw_config.cjs` (`DEFAULT_CONFIG`, `DEFAULT_SCHEMA`, `validateConfigSchema`), `.sdw/config.schema.json`, `skills/sdw-config/references/config.schema.json`, `.sdw/config.json`, `skills/sdw-config/references/config_spec.md`, `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs` (`loadConfig`, `resolveStateDir`, `locateStateFile`, `resolveShipPrLogPath`, `buildPrBody`, `selectDirtyFiles`, `commitDirtyWorktree`, `cmdDirtyPlan`, `collectRunFiles`, `runShipPr`, `persistShipState`), `skills/sdw-ship-pr/references/ship_protocol.md`, `skills/sdw-ship-pr/SKILL.md`, `skills/sdw-run/scripts/state_manager.cjs` (`resolveStateDir`, `getStateFilePath`, `resolveArtifactsDir`), `skills/sdw-run/scripts/sdw_run.cjs` (`isScopedExcluded`, `collectDeliveryFiles`, `stageAndCommitOnly`, Step 8 delegation unchanged), `skills/sdw-code-review/scripts/sdw_code_review.cjs` (`getChangedFiles`), `skills/sdw-run/scripts/score_evaluator.cjs` (`collectRawDiff`, `collectDiff`, `getTouchedFiles`), `skills/sdw-fixer/scripts/sdw_fixer.cjs` (`SKIP_PREFIXES`), `.github/agentic-code-reviewers-prompt.md`, `.github/workflows/agentic-code-review.yml`, `bin/review-dry-run.cjs`, `skills/sdw-run/references/orchestrator_protocol.md`, `.sdw/directory-structure.md`, `tests/sdw_config_defaults.test.cjs`, `tests/sdw_ship_pr.test.cjs`, `tests/sdw_scoped_commit.test.cjs`, `tests/sdw_code_review.test.cjs`, `tests/sdw_include_state_artifacts.test.cjs`.

### Acceptance Criteria

- AC1: The system shall seed and schema-validate the top-level boolean `includeStateArtifacts` key with default `false` in `sdw-config` defaults and both `config.schema.json` copies.
- AC2: If `includeStateArtifacts` is present with a non-boolean value, then the system shall reject the configuration with an error naming the offending key.
- AC3: While `includeStateArtifacts` is `false` or absent, the system shall exclude every path under the resolved `stateDir` from delivery commits, ship dirty commits, and pull request branches.
- AC4: When `includeStateArtifacts` is `false` or absent and a state artifact appears in an approved dirty-file list or run files, the system shall leave the artifact uncommitted and report it as excluded.
- AC5: While `includeStateArtifacts` is `true`, the system shall exclude state artifacts from Step 4, Step 6, Step 7, and ship dirty-worktree implementation commits.
- AC6: When `includeStateArtifacts` is `true` and an open pull request exists, the system shall create a dedicated complement commit containing only active-delivery state artifacts and push it to the pull request head branch before review convergence.
- AC7: When `includeStateArtifacts` is `true` and no pull request exists in a real run, the system shall create the dedicated complement commit locally on the feature branch without pushing or creating a pull request.
- AC8: When `includeStateArtifacts` is `true` and state artifacts are ignored by `.gitignore`, the system shall force-add them into the complement commit without modifying `.gitignore`.
- AC9: The system shall include only state artifacts belonging to the active run and specification and shall exclude transient files, unrelated historical state files, sandbox artifacts, and worktree files.
- AC10: When `includeStateArtifacts` is `true` and the run is dry-run, sandbox, already merged, or has no artifacts, the system shall skip the complement commit with a recorded reason and shall write nothing in dry-run.
- AC11: When `includeStateArtifacts` is `true` and the complement commit or push fails, the system shall record `artifactCommit.ok: false` and shall leave the delivery result unchanged.
- AC12: While reviewing a head containing the complement commit, the system shall exclude resolved `stateDir` paths from SDW-owned code-review, judge, and fixer diffs and shall mark them out of review scope in the pull request body.
- AC13: When a custom `stateDir` is configured, the system shall resolve collection, filtering, and review exclusion against the expanded configured path instead of the default `.sdw/state` literal.
- AC14: While `includeStateArtifacts` is absent, the system shall preserve existing delivery, ship, and commit behavior.

## Invariants & Edge Cases

- Producers: `sdw-config` supplies the schema default and validation; `loadConfig` supplies the resolved key to `sdw-ship-pr`; `state_manager.cjs`, `gate_record.cjs`, and the ship log produce state artifacts; the resolver identifies active-delivery artifacts; the complement actuator produces the dedicated commit and optional push.
- Consumers: PR branch contents and CI check runs on the final head, `steps[8].output.artifactCommit` in run state, ship JSON report `artifactCommit`, `dirty-plan` JSON (`candidates`, `suggested`, `excluded`), `report.dirtyCommit` (`mode`, `files`, `excluded`), and code-review, judge, and fixer diffs that must return implementation paths only.
- Ordering keys: intermediate implementation commits are created state-free; PR creation or reuse precedes the complement commit; the remote complement push precedes review convergence and optional merge so checks and merge see the final head; the local fallback commit precedes final state persistence; file ordering inside the complement commit follows sorted project-relative paths.
- Snapshot semantics: the complement commit captures state artifacts as they exist at complement time. Later Step 8 state persistence, retro reports, convergence logs, and merge records update working-tree state files afterward and are not part of that commit; no second artifact commit is created for them, and reruns stage only changed active-delivery artifacts.
- Legacy data: configs without `includeStateArtifacts` read as `false` and keep current behavior; repositories that already track state files keep them untouched outside the complement phase; existing run state and artifact formats remain unchanged; state paths already committed on earlier branches are not rewritten.
- Multi-attempt and failure-after-success sequences: repeated runs with `false` leave dirty or ignored state artifacts alone; with `true`, a rerun after a successful complement commit creates no duplicate empty commit; a failed artifact commit is recorded without rewriting implementation commits and delivery continues, so a later ship retry can complete it; a failed intermediate commit leaves the tree and index as before.
- Ignored and tracked files: with `true`, ignored state artifacts are force-added without editing `.gitignore`, untracked artifacts are added normally, and tracked dirty artifacts are updated; with `false`, ignored artifacts remain ignored and tracked dirty artifacts remain uncommitted.
- Review scope: state artifact contents are saved data, so review prompts, diff collection, touched-file lists, and fixer targeting exclude the resolved state directory even when the head already contains the complement commit; implementation files outside the state directory remain fully reviewable, and secret scanning of implementation paths is unchanged.
- Path boundary and location: matching is against project-relative paths under the expanded state directory; sibling names such as `.sdw/stateful` never match; custom `stateDir` tokens expand before matching; absolute paths and `..` traversal never resolve into the project tree; transient temp, lock, swap, and OS files never enter the complement commit.
- Open-PR prerequisite: a remote complement push requires an open PR head branch before convergence; when the PR is already MERGED at ship start, the workflow records a skip instead of pushing to a closed branch or creating a diverging local commit.

### Negative scenarios

- If a state artifact is listed in `--dirty-files` or `filesChanged` while `includeStateArtifacts` is false or absent and it still appears in a commit or PR, then the default-false filter must fail verification.
- If a state artifact appears in a Step 4, Step 6, Step 7, or ship dirty-worktree commit while `includeStateArtifacts` is true, then the intermediate-commit exclusion must fail verification.
- If a gitignored state artifact is missing from the complement commit while `includeStateArtifacts` is true and `.gitignore` was modified instead of force-adding, then the ignored-file requirement must fail verification.
- If unrelated historical state files, sandbox paths, worktree paths, or transient `.tmp`/`.lock` files enter the complement commit, then the active-delivery scope invariant must fail verification.
- If state artifact paths appear in code-review, judge, or fixer diffs, touched-file lists, or fixer targets, or the PR body lacks the review-scope note, then the review exclusion tests must fail.
- If a no-PR run pushes the complement commit or creates a pull request, then the local-only fallback test must fail.
- If an absent `includeStateArtifacts` behaves as true, or a non-boolean value is accepted silently, then default and validation tests must fail.
- If a custom `stateDir` is ignored and filtering hardcodes `.sdw/state`, then the custom directory test must fail.
- If the complement commit runs in dry-run, sandbox, or already-merged cases, or rerunning with unchanged artifacts creates a duplicate empty commit, then skip and idempotency verification must fail.
- If a failed complement commit changes the delivery result or is missing from the report and run state, then the non-blocking recording test must fail.

### Validation commands

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring /tmp/opencode/include-state-artifacts-issue.md`
- `node skills/sdw-config/scripts/sdw_config.cjs check --root . --json`
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`
- `node --test tests/sdw_include_state_artifacts.test.cjs tests/sdw_config_defaults.test.cjs tests/sdw_ship_pr.test.cjs tests/sdw_scoped_commit.test.cjs tests/sdw_code_review.test.cjs`
- `npm test`

## Memory Reconciliation

- Consulted: spec-memo bootstrap traps and decisions at authoring time (2026-12-23), `sdw_memory.cjs query` for state artifacts and ship/delivery (returned constitution and history hints, no matching trap or decision), repository grep for `includeStateArtifacts`, spec 00117, spec 00162, spec 00208, issue #334, and the 2026-12-23 maintainer grilling round settling timing, handoff, scope, failure mode, and the no-PR fallback.
- Fixed by this spec: n/a because this is a new feature request, not a fix to an existing recorded trap.
- Not fixed: n/a because no existing defect is reclassified; the delivery-time state-artifact complement is added as new opt-in behavior.
```

## Already-Satisfied Advisory

Non-blocking signals that this pending specification may already be satisfied by earlier work:

- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-general.md] area:general: Current state general collects cross-cutting execution controls that no single sdw- skill token owns: branching, specification metadata, test discipline, quality evaluation, harness dispatch, and model configuration. Branching is configuration-driven: presets and lanes model trunk-based, Git Flow, and environment-lane
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-general.md] area:general: Prefix Feature --- --- 00027 LLM-Judge Conformance Scoring 00040 SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync 00041 Versioned spec files for creation, editing, and drift repair 00042 Reduce repeated full test suite runs during task implementation 00063 Orchestrator checkpoint commits
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Current state sdw-run executes exactly one specification through an eight-step, state-backed pipeline, from ingestion and refinement through implementation, scoring, delivery, review, and pull-request shipping. Step 1 resolves the project root, creates isolated run state under .sdw/state/{runId}.state.json , activates
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Prefix Feature --- --- 00001 SDW Implement Orchestrator Skill 00004 Rename sdw-implement to sdw-orch (sdw-orchestrator) 00005 SDW Orchestrator Multi-Spec Batch Execution 00010 SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees 00013 SDW Orchestrator Refinement Step & Pre-
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-scm.md] area:scm: Current state scm is the explicit source-control surface: one configured provider drives GitHub or Azure DevOps operations, repository automation runs through GitHub Actions, and imported tracker items close through the delivering pull request. scmProvider in .sdw/config.json selects the active provider ( github or azu
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-scm.md] area:scm: Prefix Feature --- --- 00011 GitHub Actions Integration — CI, Agentic Code Review, and Skills Distribution 00012 SCM Provider Selection — Explicit GitHub/Azure DevOps Routing with Safe Disable 00051 issue linkage: imported SCM issues close automatically when the implementing pull request references the source item id 0
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: Current state sdw-spec owns the specification lifecycle: authoring, validation, registry synchronization, status transitions, import, archival, and drift repair. init bootstraps {specsDir}/index.specs.md ; list shows registered specifications with statuses and validation health; sync reconciles the registry against on-
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: Prefix Feature --- --- 00002 SDW Spec Management Skill 00038 SDW Spec Drift Repair 00077 Bugfix Specification Type and Router Intent Support 00082 sdw-spec: index.specs.md round-trip corrupts rows when a spec title contains a pipe (parse ignores escaped pipes) 00131 sdw-spec import: synthesized acceptance criteria are
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-ship-pr.md] area:sdw-ship-pr: Current state sdw-ship-pr owns the delivery tail: pre-PR verification gates, branch publishing, pull-request creation or reuse, check polling, review-thread convergence, and merge handoff. It runs standalone or as the sdw-run Step 8 delegate, carrying the active run id and specification slug into its gates and evidence
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-ship-pr.md] area:sdw-ship-pr: Prefix Feature --- --- 00024 SDW Ship PR Skill — Standalone Delivery, SCM Submission, and Review Convergence 00050 sdw-ship-pr native pre-PR enforcement: gate shipping on run-state evidence and discovered consumer prepare obligations 00059 SDW Review Thread Fidelity — Full Thread Content in list-threads and the Fixer I
