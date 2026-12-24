# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00224-us-366-feat-repo-add-repository-local-s
- **Run ID:** run-1798084583481-00224-us-366-feat-repo-add-rep
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-24T03:57:21.096Z

## Decision Gaps & Resolutions

| Dimension | Question | Resolution | Source |
|---|---|---|---|
| state_persistence | Where should session state be persisted across runs? | (Recommended) Persist to .sdw/state/{runId}.state.json | Recommended default |

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 3
- **Gaps Resolved:** 1

## Technical Blueprint

- **Architectural Approach:** Goal: Add a repository-only development skill at `.agents/skills/sdw-release/SKILL.md` that automates the full release sequence for `spec-driven-workflow`: bump the version, commit, open a promotion pull request to `master`, converge required checks and review threads, merge, and publish the release tag and GitHub Release. Register the skill in `AGENTS.md` so invoking `/sdw-release` runs the documented release workflow end to end without per-step confirmation.
- **Test Plan:** If `.agents/skills/sdw-release/` contains a script, binary, or `scripts/` directory, then the instructions-only requirement fails verification.
- **Target Files:**
  - `.agents/skills/sdw-release/SKILL.md`
  - `scripts/append_changelog.cjs`
  - `scripts/build-site.cjs`
  - `.github/workflows/release.yml`
  - `.agents/skills/ws-memo/SKILL.md`
  - `docs/index.html`
  - `skills/sdw-config/scripts/sdw_config.cjs`
  - `scripts/verify_skills.cjs`
  - `skills/sdw-rules/scripts/sdw_rules.cjs`
  - `tests/sdw_site.test.cjs`
  - `tests/sdw_site_interactions.test.cjs`
  - `@.agents/skills/sdw-release/SKILL.md`
  - `skills/sdw-spec/scripts/validate_spec.cjs`

## Refined Spec Snapshot

```markdown
---
id: "366"
slug: 00224-us-366-feat-repo-add-repository-local-s
title: "feat(repo): add repository-local sdw-release skill for automated version releases"
source: github
sourceIssue: 366
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/366
type: feature
status: draft
specDate: 2026-12-24
---

# feat(repo): add repository-local sdw-release skill for automated version releases

Goal: Add a repository-only development skill at `.agents/skills/sdw-release/SKILL.md` that automates the full release sequence for `spec-driven-workflow`: bump the version, commit, open a promotion pull request to `master`, converge required checks and review threads, merge, and publish the release tag and GitHub Release. Register the skill in `AGENTS.md` so invoking `/sdw-release` runs the documented release workflow end to end without per-step confirmation.

Why: Every release currently repeats a multi-command sequence spread across repository instructions (`AGENTS.md` §§7-10), `README.md` §6, `CHANGELOG.md`, `scripts/append_changelog.cjs`, `scripts/build-site.cjs`, pull-request checks, tag push, and the `release.yml` workflow. There is a product `skills/` catalog for shipped SDW skills, but no development-only instruction skill for this repository's release routine. Encoding the routine in `.agents/skills/sdw-release/` keeps the release policy maintainable alongside the repository harness without shipping an extra product skill or adding executable scripts.

User-visible change: A developer working in `spec-driven-workflow` invokes `/sdw-release`; the agent autoloads `.agents/skills/sdw-release/SKILL.md` from `AGENTS.md` and executes the repository release routine automatically: determines and bumps the version in the canonical version surfaces, records changelog and site output, validates, commits and pushes `develop`, opens the `develop` -> `master` promotion PR, converges checks and threads, merges only when the PR is green, tags `v<version>`, waits for the release workflow, verifies the GitHub Release, and returns the checkout to `develop`. There are no new scripts and no product skill catalog changes.

Scope: `.agents/skills/sdw-release/SKILL.md` as an instructions-only repository-local skill; `AGENTS.md` autoload and `/sdw-release` routing notes; exact version-bump surfaces and validation commands that the skill instructs the agent to use.

Out of scope: changes under `skills/`, new `.cjs` or shell scripts, changes to `.github/workflows/release.yml`, package or npm publishing, release-branch creation, automatic merging outside the promotion PR, or any behavior for consumer repositories.

Human-owned decisions:
- Repository-only location: the skill lives in `.agents/skills/sdw-release/`, follows the existing local `.agents/skills/ws-memo/` precedent, and is not added to `skills/`, site cards, or skill counts.
- Instructions only: the skill contains no scripts, evals, or helper binaries; it instructs the agent to call existing repository commands and tools directly.
- Invocation authorization: calling `/sdw-release` is explicit authorization for the skill to perform its full sequence (bump, commit, push `develop`, create the PR to `master`, converge, merge, tag, publish, verify) without asking again for each step. Any failed gate, unresolved review thread, or failed release workflow stops the run for human decision.
- Merge policy: the skill uses normal merge only (`gh pr merge <n> --merge` after checks pass and unresolved threads are zero); it never passes `--admin`, `--force`, `--delete-branch`, or a bypass flag.

## Implementation Plan

### Design Intent

Keep release automation in the repository harness, not in the shipped product. A concise `SKILL.md` under `.agents/skills/sdw-release/` is the single instruction source for this repository's release lifecycle; `AGENTS.md` lists it for autoload and maps `/sdw-release` to it. The instructions reuse existing repository commands (`npm version`, `node scripts/append_changelog.cjs`, `node scripts/build-site.cjs`, validators, `gh`, `git`) and existing rules (surgical commits, zero unowned work loss, required checks, review-thread convergence, release workflow verification). No script logic is added, so the skill has no runtime dependencies or executable anchors to maintain.

### Prior Work Sweep

- `AGENTS.md` §2.4 defines surgical commits and zero unowned work loss; §7 defines documentation/site sync; §8 defines the base-branch and merge rules; §10 lists `gh`, `git`, `node`/`npm`, and the GitHub recipes. §3 scopes the 3-tier skill standard to `skills/<skill-name>/`, while §5 establishes `.agents/skills/` as the development-environment instruction location.
- `.agents/skills/ws-memo/SKILL.md` is the existing repository-local skill precedent (managed by spec-memo) under `.agents/skills/`; no `sdw-release` skill exists in `skills/` or `.agents/skills/`.
- The release sequence was executed manually for v0.18.1 (promotion PR #361) and v0.19.0 (promotion PR #365): bump `package.json`/`package-lock.json`/`README.md`/`docs/index.html`/`CHANGELOG.md`, commit on `develop`, open `develop` -> `master` PR, watch required checks and resolve threads, merge, tag `v<version>`, wait for `.github/workflows/release.yml`, verify the published GitHub Release, and return to `develop`.
- Existing commands to reuse: `scripts/append_changelog.cjs` (append-only delivery record), `scripts/build-site.cjs` (version stamp and skills-data island), `skills/sdw-config/scripts/sdw_config.cjs check`, `scripts/verify_skills.cjs verify`, `skills/sdw-rules/scripts/sdw_rules.cjs doctor`, `tests/sdw_site.test.cjs` and `tests/sdw_site_interactions.test.cjs`, and GitHub CLI commands from `AGENTS.md` §10. `.github/workflows/release.yml` triggers on pushed `v*.*.*` tags and requires no change.

### Ordered Steps

1. **Create `.agents/skills/sdw-release/SKILL.md` as an instructions-only skill.** Include frontmatter with `name: sdw-release`, a single-line description, and `invocation_names` including `sdw-release` and `/sdw-release`; state that loading the skill prints `sdw-release loaded.` and reads the version from the package manifest. Write compact state-machine instructions covering: read `sdw-rules` and release-relevant repository rules; require a clean or understood working tree and never discard unowned changes; determine the next semantic version from the package manifest and the change set (feature -> minor, fix -> patch); bump the package manifests with `npm version <version> --no-git-tag-version`; update the README packaging/tag examples; append the changelog entry with `node scripts/append_changelog.cjs`; run the site build with `node scripts/build-site.cjs`; run `sdw_config check`, `verify_skills`, `sdw_rules doctor`, and the site tests; stage only release-owned files and commit `chore(release): bump version to <version>`; push `develop`; create a `develop` -> `master` promotion PR titled `chore(release): v<version>` with a release summary; watch required checks and review threads with `gh`, fixing failures or stopping; merge only when all required checks pass and unresolved threads are zero; fetch/prune `origin`, fast-forward `master` to `origin/master`, create and push tag `v<version>`; watch the release workflow to success and verify `gh release view v<version>`; return to `develop`. Include explicit stop conditions and forbid `--admin`, `--force`, `--delete-branch`, history rewrites, and bypassing failed gates.
   Done when: `.agents/skills/sdw-release/SKILL.md` exists, contains no scripts and no executable file beside it, and covers every release step and stop condition above.

2. **Register autoload and `/sdw-release` routing in `AGENTS.md`.** Add a scoped autoload bullet in §5 referencing `@.agents/skills/sdw-release/SKILL.md` after the existing local entries, and add a concise §6 router bullet stating that invoking `/sdw-release` runs the documented workflow end to end without further confirmation and stops on any failed gate or unresolved thread. Preserve §3's product catalog source-of-truth rule; do not weaken existing harness rules.
   Done when: `AGENTS.md` names `.agents/skills/sdw-release/SKILL.md` under autoload, maps `/sdw-release` to it, and `git diff` touches no product skill or workflow file.

3. **Verify repository harness compatibility and scope isolation.** Confirm the new skill is reachable at the scoped path; do not add files under `skills/`, `scripts/`, or `.github/workflows/`. Confirm existing product skill checks remain green. Run `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`, `node scripts/verify_skills.cjs verify`, `node skills/sdw-config/scripts/sdw_config.cjs check --root . --json`, and `git diff --check`.
   Done when: all listed checks exit `0`, the new skill file is the only new repository-harness file, and the diff is limited to `.agents/skills/sdw-release/SKILL.md` plus `AGENTS.md`; do not introduce files outside the stated scope.

### Exact files and symbols

- `.agents/skills/sdw-release/SKILL.md` (new repository-local instruction skill, frontmatter `name`/`description`/`invocation_names`, release sequence steps and stop conditions).
- `AGENTS.md` (§5 autoload bullet for `@.agents/skills/sdw-release/SKILL.md`, §6 `/sdw-release` routing bullet).

### Acceptance Criteria

- AC1: The repository shall contain `.agents/skills/sdw-release/SKILL.md` as an instructions-only skill and shall not add any script file or executable file for the release skill.
- AC2: The `sdw-release` skill instructions shall cover the complete sequence of bumping the version, committing, opening the develop-to-master promotion pull request, converging checks and review threads, merging, tagging, watching the release workflow, verifying the GitHub Release, and returning to `develop`.
- AC3: When `/sdw-release` is invoked, the `AGENTS.md` autoload shall direct the agent to `.agents/skills/sdw-release/SKILL.md` and shall treat the invocation as explicit authorization to run the full release sequence without per-step confirmation.
- AC4: If a required check fails, an unresolved review thread remains, the merge is refused, or the release workflow fails, then the skill instructions shall stop and report the blocking condition without merging or tagging.
- AC5: The skill instructions shall forbid `--admin`, `--force`, `--delete-branch`, history rewrites, and bypassing failed gates, and shall preserve zero unowned work loss and surgical release-only commits.
- AC6: The change shall not modify `skills/`, `scripts/`, `.github/workflows/release.yml`, or site skill-catalog data, and existing product skill validation checks shall remain green.

## Invariants & Edge Cases

- Producers: `.agents/skills/sdw-release/SKILL.md` supplies the repository-local release instructions; `AGENTS.md` §5 autoload and §6 router mapping expose them for `/sdw-release`.
- Consumers: repository developers invoking `/sdw-release`, the SDK/agent harness reading `AGENTS.md` and local skills, GitHub pull-request checks, and `.github/workflows/release.yml` triggered by the pushed tag.
- Ordering keys: bump and validation precede commit and push; commit/push on `develop` precedes promotion PR creation; all required checks green and zero unresolved threads precede merge; merge precedes tag creation; tag push precedes release workflow watch; release verification precedes returning to `develop`.
- Legacy data: existing product `skills/` catalog, `.agents/skills/ws-memo/`, `AGENTS.md` policy sections, release workflow, and consumer behavior remain unchanged; no existing v* tags or releases are rewritten.
- Multi-attempt and failure-after-success sequences: a failed validation, check, thread, merge, workflow, or release stops the sequence with the current branch and tag state reported; a retry resumes from the earliest incomplete stage without creating a duplicate PR or tag; a clean run leaves the checkout on `develop` with the release tag and GitHub Release observable.
- Repository-only boundary: `.agents/skills/sdw-release/` is development harness content, not a shipped product skill; adding it must not increase the documented product skill count or require product-skill packaging/eval changes.

### Negative scenarios

- If `.agents/skills/sdw-release/` contains a script, binary, or `scripts/` directory, then the instructions-only requirement fails verification.
- If `AGENTS.md` does not autoload the scoped local skill or does not map `/sdw-release` to it, then the `/sdw-release` routing requirement fails verification.
- If the skill merges an open PR with a failing required check or unresolved review thread, or uses `--admin`/`--force`/`--delete-branch`, then the merge-safety requirement fails verification.
- If the skill stops after merging without tagging, watching the release workflow, or verifying the GitHub Release, then the release-completion requirement fails verification.
- If the change modifies `skills/`, `scripts/`, `.github/workflows/release.yml`, or site skill-catalog files, then the scope-isolation requirement fails verification.
- If an unrelated dirty file is staged into the release commit, then the zero-unowned-work-loss and surgical-commit invariants fail verification.

### Validation commands

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>`
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`
- `node scripts/verify_skills.cjs verify`
- `node skills/sdw-config/scripts/sdw_config.cjs check --root . --json`
- `node --test tests/sdw_site.test.cjs tests/sdw_site_interactions.test.cjs`
- `git diff --check`
- `git diff --stat -- .agents/skills/sdw-release/SKILL.md AGENTS.md`

## Memory Reconciliation

- Consulted: repository `AGENTS.md` §§2-10, `.agents/skills/ws-memo/SKILL.md` as the local skill precedent, `CHANGELOG.md` release entries, `scripts/append_changelog.cjs`, `scripts/build-site.cjs`, `.github/workflows/release.yml`, and the v0.18.1/v0.19.0 promotion PR history; `sdw-memory` query for release bump/promote/tag/cleanup returned the repository constitution, release history hints, and no release-skill trap or decision.
- Fixed by this spec: n/a because this is a new repository-harness feature request, not a fix to an existing defect.
- Not fixed: n/a because no existing trap or defect is reclassified; adding the local instruction skill is new behavior.

<!-- Decision Gate: [state_persistence] -> (Recommended) Persist to .sdw/state/{runId}.state.json -->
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
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-batch.md] area:sdw-batch: Current state sdw-batch coordinates a queue of specifications by delegating each item to sdw-run as an independent single-specification run; the batch only queues, waits, and records outcomes. run <specPath...> validates every specification path before creating anything, then writes the queue manifest at .sdw/state/bat
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-batch.md] area:sdw-batch: Prefix Feature --- --- 00039 SDW Batch Skill — Multi-Spec Queue Delegating to Single sdw-orch Runs 00046 Unattended Batch Retro Follow-Up — Queued Specs From Retrospective Candidates 00095 fix: sdw-batch shall await pull-request convergence and merge before starting the next queued spec 00107 Retro RETRO-001: sdw-batch
