# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00217-us-341-enhance-sdw-spec-collision-free
- **Run ID:** run-1798102760360-00217-us-341-enhance-sdw-spec-
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-24T09:00:08.657Z

## Decision Gaps & Resolutions

| Dimension | Question | Resolution | Source |
|---|---|---|---|
| state_persistence | Where should session state be persisted across runs? | (Recommended) Persist to .sdw/state/{runId}.state.json | Recommended default |

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 3
- **Gaps Resolved:** 1

## Technical Blueprint

- **Architectural Approach:** Goal: Make spec identification collision-free when two developers import different SCM issues into separate clones of the same consumer repository, so the numeric spec prefix can never be allocated twice to different work. This specification is the local refinement of GitHub issue #341; the prefix-scheme choice stays maintainer-owned and blocks step 1.
- **Test Plan:** If two clones import different issues and receive the same prefix, then the concurrent-import fixture test must fail.
- **Target Files:**
  - `tests/sdw_spec_prefix_allocation.test.cjs`
  - `tests/sdw_spec.test.cjs`
  - `skills/sdw-spec/scripts/validate_spec.cjs`
  - `skills/sdw-rules/scripts/sdw_rules.cjs`

## Refined Spec Snapshot

```markdown
---
id: "341"
slug: 00217-us-341-enhance-sdw-spec-collision-free
title: "enhance(sdw-spec): collision-free spec prefixes for concurrent SCM imports across developers"
source: github
sourceIssue: 341
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/341
type: feature
status: ready-to-implement
specDate: 2026-12-23
---
# enhance(sdw-spec): collision-free spec prefixes for concurrent SCM imports across developers

Goal: Make spec identification collision-free when two developers import different SCM issues into separate clones of the same consumer repository, so the numeric spec prefix can never be allocated twice to different work. This specification is the local refinement of GitHub issue #341; the prefix-scheme choice stays maintainer-owned and blocks step 1.

Why: Today `sdw-spec new` and `import` allocate the 5-digit prefix locally: `getNextPrefix()` in skills/sdw-spec/scripts/spec_creator.cjs scans the local specs directory for /^(\d{5})-/ files and returns max+1 (padStart(5, '0')). Two developers starting from the same base import different issues (for example ISSUE-090 and ISSUE-093, ids fictional) and both receive the same next prefix (for example 00123), producing different filenames that share one prefix (00123-us-90-..., 00123-us-93-...; the import slug at spec_creator.cjs already embeds us-<provider-id>). Merging those clones then collides in the registry (.sdw/specs/index.specs.md keeps one row per prefix+slug group and sync matches rows by prefix OR slug), in feature branch names (feature/<slug>), in state directories ({stateDir}/{slug}/{runId}/), and in every cross-reference keyed by slug. The provider identity needed for a deterministic answer already exists: frontmatter persists id, source (github|azure-devops|local), sourceIssue, and sourceRepo on import. GitHub issue numbers and Azure DevOps work-item ids are provider-assigned and unique per provider scope, so a prefix derived from (source, provider id) is identical on every clone with zero coordination.

User-visible change: Importing the same SCM item on any clone yields the same spec file and prefix; importing two different SCM items on two clones from the same base yields two different prefixes that merge cleanly. Local (non-SCM) specs keep working, and existing delivered spec files are never renamed.

Scope: Prefix allocation and identity in skills/sdw-spec/scripts/spec_creator.cjs (`getNextPrefix()` and import slug synthesis), registry grouping and duplicate detection in skills/sdw-spec/scripts/sdw_spec.cjs sync/import paths and the fixed-width prefix scanners (`spec_index.cjs`, `spec_sync.cjs`, `validate_spec.cjs`), the prefix convention in skills/sdw-spec/references/spec_standard.md, and downstream slug consumers (feature branch naming, {stateDir}/{slug}/ artifact dirs, gate-record filenames). The related vault trap spec-prefix-allocation-races-directory-visibility (same-machine back-to-back allocation race) is addressed together with draft spec 00211's allocation hardening.

Out of scope: Renaming or renumbering already-delivered specification files; changing provider id semantics on GitHub or Azure DevOps; multi-repository global counters or any central allocation service.

Human-owned decisions:
- Prefix scheme (recommendation: option A2 below): A) derived numeric from provider id, zero-padded to 5 digits, widened beyond 5 when the id needs more digits, identity keyed by (source, provider id); B) provider-namespaced slug without numeric prefix for SCM specs (gh-90-..., ado-12345-...) with sequential prefixes kept for local specs only; C) short hash of (source, repo, provider id) as prefix (deterministic but opaque); D) keep local max+1 allocation and add collision detection/rename at sync/import time (fail-closed error or deterministic re-prefix on merge).
- Recommendation: A2, because provider ids are already unique and stable, derivation needs no server or locking, GitHub (#1, #2, #3...) and Azure DevOps (work-item id) both supply integers, and widening past 5 digits handles large GitHub repos and org-global ADO ids without a hash. Local allocation must then skip prefixes already taken by derived SCM specs present locally.
- Cross-provider numeric equality (GitHub #90 versus ADO work item 90 versus a local spec 00090): prefix alone must stop being identity; registry grouping and dedupe must key SCM specs by (source, sourceIssue) and local specs by slug.
- Existing consumer repositories with already-duplicated prefixes from past concurrent imports: detection/reporting only, or assisted renumbering? Renumbering rewrites delivered history and references, so default to detection unless the maintainer decides otherwise.
- Coordination with draft spec 00211: whichever scheme is chosen must preserve 00211's unmerged-delivery duplicate refusal and exclusive local allocation; deterministic derivation replaces local max+1 for SCM imports while 00211's guard remains for local specs and delivery-state evidence.

## Implementation Plan

### Design Intent

Replace clone-local allocation as the identity source for SCM-backed specs with deterministic derivation from the provider identity that import already persists (id + source + sourceIssue). Keep sequential allocation only where no provider identity exists (local specs), guard it against derived prefixes, and make sync/import fail closed on any remaining duplicate-prefix/different-identity collision instead of silently merging registry rows.

### Prior Work Sweep

- Prefix allocation today: `getNextPrefix()` skills/sdw-spec/scripts/spec_creator.cjs:10 scans local files /^(\d{5})-/ and returns max+1 zero-padded to 5; callers at spec_creator.cjs:491 (`new`) and :1209 (import); import slug synthesis at :1212 already embeds us-<item.id> but still consumes the locally allocated prefix.
- Identity already persisted: import frontmatter writes id (provider item id as string), source, sourceIssue, sourceRepo, sourceUrl (spec_creator.cjs:1127, :1239); sdw-ship-pr closing keywords already key off (source, id).
- Registry: .sdw/specs/index.specs.md keeps one row per prefix+slug group (skills/sdw-spec/references/spec_standard.md section 2); sync entry matching uses prefix OR slug (spec_creator.cjs:626, :683), so two different specs sharing a prefix can merge into one row.
- Downstream slug consumers: feature branch feature/<specSlug> (branching.featurePrefix in .sdw/config.json), artifact directories {stateDir}/{slug}/{runId}/ (skills/sdw-run/references/orchestrator_protocol.md section 5), gate records {stateDir}/{specSlug}.gate-record.json, constitution history and cross-references keyed by slug.
- Related vault trap (still active, ranked in the 2026-12-23 audit issue #340): spec-prefix-allocation-races-directory-visibility covers the same-machine back-to-back variant of this defect. Draft spec `00211-sdw-spec-import-dedupe-prefix-race.md` already plans the delivery-state duplicate guard and exclusive local prefix retry; this spec must not regress that behavior.
- Fixed-width scans also block widened prefixes today: `skills/sdw-spec/scripts/spec_index.cjs:56` (`SPEC_FILENAME_RE = /^(\d{5}).../`), `spec_sync.cjs:198` (`/^(\d{5})-/`), and `validate_spec.cjs:45` (`SPEC_FILENAME_RE`); each needs the widened width accepted alongside `spec_creator.cjs`'s `getNextPrefix()` scan (`spec_creator.cjs:19`).
- Existing import dedupe checks on-disk frontmatter by `id` + matching `source` (`spec_creator.cjs:1190-1206`) and rejects a second import without `--force`; it does not yet key identity on `(source, sourceIssue)` or derive the prefix.
- Providers: GitHub issue numbers are sequential per repository (1, 2, 3...); Azure DevOps work-item ids are integers unique in the organization/collection scope and can exceed 5 digits. Both are present at import time as item.id.

### Ordered Steps

1. **Decide the scheme and record it.** Maintainer picks among options A2 (recommended), B, C, or D from Human-owned decisions, including the >99999 and cross-provider rules, and records the decision in the specification standard (skills/sdw-spec/references/spec_standard.md section 2) before any code change. Reconcile the choice with draft spec 00211 so its delivery-state guard and exclusive local allocation remain intact. Do not implement a scheme nobody chose.
   Done when: spec_standard.md names the chosen derivation, the identity key, the widening/overflow rule, and the local-allocation guard, and GLOSSARY.md is updated if a term changes meaning.

2. **Derive SCM prefixes deterministically in spec_creator.cjs.** Import computes the prefix from (source, provider id) per the decision instead of max+1 (getNextPrefix remains only for local specs, skipping locally present derived prefixes); re-importing the same (source, sourceIssue) reuses the existing spec file (or refuses against it as today) instead of allocating a second one. Keep 00211's delivery-state refusal and exclusive-write retry intact. Do not allocate a local prefix for any SCM-backed import.
   Done when: two fixture clones importing different issues (for example ids 90 and 93) from the same base produce different prefixes, and importing the same issue twice in one clone produces exactly one spec file.

3. **Harden registry grouping and collision detection.** Sync and import match SCM specs by (source, sourceIssue) identity rather than prefix alone (spec_creator.cjs entry matching at :626/:683, spec_sync.cjs and sdw_spec.cjs sync), accept the widened prefix width in all directory/filename scans (`spec_index.cjs:56`, `spec_sync.cjs:198`, `validate_spec.cjs:45`), and fail closed with a named error when two different identities share a prefix. Do not silently merge two different specs into one registry row.
   Done when: a fixture with deliberately duplicated prefixes fails sync/import with an actionable error naming both files, a merged two-clone fixture syncs to two distinct rows, and a widened-prefix spec file is indexed and validated without being dropped.

4. **Cover downstream slug consumers.** Verify feature/<slug> branch creation, {stateDir}/{slug}/{runId}/ artifacts, gate-record filenames, and sdw-ship-pr --spec lookup under derived and widened prefixes, including ids wider than 5 digits. Do not break checkpoint tags or existing delivered-spec references.
   Done when: targeted tests for sdw-run branch/state naming and sdw-ship-pr spec lookup pass with derived-prefix fixtures, and no delivered spec file is renamed.

5. **Add concurrent-import regression tests and docs.** Add `tests/sdw_spec_prefix_allocation.test.cjs` simulating two clones importing different issues from one base (distinct prefixes, clean merge/sync) and the same issue twice (single spec), plus cross-provider equal numbers and >99999 ids; update skills/sdw-spec/references/spec_standard.md, README/FEATURES mentions of the prefix convention, and the consumer template under .sdw/directory-structure.md if the convention text changes there. Do not document a scheme the tests do not prove.
   Done when: `node --test tests/sdw_spec.test.cjs tests/sdw_spec_prefix_allocation.test.cjs` passes, `npm test` passes, and authoring validation of this spec passes.

Exact files and symbols: skills/sdw-spec/scripts/spec_creator.cjs (`getNextPrefix()`:10, scan regex :19, `new` caller:491, import dedupe :1190-1206, import slug synthesis:1209-1212, frontmatter envelope:1127, entry matching:626/:683); skills/sdw-spec/scripts/spec_index.cjs (`SPEC_FILENAME_RE`:56, prefix parse :322); skills/sdw-spec/scripts/spec_sync.cjs (prefix scan :198); skills/sdw-spec/scripts/validate_spec.cjs (`SPEC_FILENAME_RE`:45); skills/sdw-spec/scripts/sdw_spec.cjs (import, sync); skills/sdw-spec/references/spec_standard.md (section 2 prefix convention); skills/sdw-spec/references/scm_contract.md (provider id semantics); .sdw/specs/index.specs.md (registry rows); tests/sdw_spec_prefix_allocation.test.cjs (new); consumers: skills/sdw-run/scripts/sdw_run.cjs (branch activation, stateDir layout), skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs (--spec slug resolution).

### Acceptance Criteria

- AC1: When two developers import different SCM issues into separate clones of the same base, the system shall allocate different spec prefixes deterministically from (source, provider id) so the resulting files merge without prefix collision.
- AC2: When the same SCM item is imported twice (same clone or two clones), the system shall reuse one specification keyed by (source, sourceIssue) instead of creating a duplicate spec file or second registry row.
- AC3: The system shall keep sequential allocation for local specs while skipping prefixes already used by derived SCM specs present in the same specs directory.
- AC4: The system shall handle provider ids wider than 5 digits and equal numeric ids from different providers without prefix collision or registry row merging.
- AC5: The system shall leave every already-delivered specification filename and registry row unchanged, and shall fail closed with a named error when a pre-existing duplicate-prefix collision is detected instead of silently merging rows.

## Invariants & Edge Cases

- Producers: sdw-spec `new` and `import` (spec_creator.cjs) allocate prefixes and slugs; sdw-spec `sync` maintains .sdw/specs/index.specs.md; sdw-run derives branch names and {stateDir}/{slug}/ paths from the slug.
- Consumers: sdw-run branch activation and Step 4 dispatch baselines, sdw-ship-pr --spec resolution and closing keywords, constitution history keyed by slug, release tooling listing specs by prefix.
- Ordering keys: identity is (source, provider id) for SCM specs and slug for local specs; prefix width is presentation only (zero-padded, widening allowed) and must never be parsed as identity by itself.
- Legacy data: delivered spec files keep their current names forever (filenames are history); revision files (NNNNN-vNN-slug.md) keep the base prefix/slug stable; consumer repos with existing duplicate prefixes get detection, not silent renumbering.
- Multi-attempt and failure-after-success sequences: re-import is idempotent per (source, sourceIssue); a failed import leaves no partial file or registry row; two clones merging after independent imports converge to distinct rows with no rename of either file.

### Negative scenarios

- If two clones import different issues and receive the same prefix, then the concurrent-import fixture test must fail.
- If the same SCM item is imported twice and creates two spec files, then dedupe verification must fail.
- If a provider id exceeds 99999 (or 5 digits generally) and any scan regex /^(\d{5})-/ in spec_creator, spec_index, spec_sync, or validate_spec drops the file, then registry/validation verification must fail.
- If GitHub #90, an ADO work item 90, and a local 00090 spec coexist, then any prefix-only grouping must fail verification.
- If implementing the scheme renames any delivered specification file, then AC5 verification must fail.

### Validation commands

- `node --test tests/sdw_spec.test.cjs tests/sdw_spec_prefix_allocation.test.cjs`
- `npm test`
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00217-us-341-enhance-sdw-spec-collision-free.md`
- `node skills/sdw-rules/scripts/sdw_rules.cjs audit-spec .sdw/specs/00217-us-341-enhance-sdw-spec-collision-free.md`

## Memory Reconciliation

- Consulted: `sdw-memory query "spec prefix allocation concurrent import collision sourceIssue getNextPrefix registry"` returned the `single-use-abstractions` and `surgical-diff-hygiene` traps, the general/sdw-spec/scm constitution areas, and history hints from spec 00131; the vault trap `spec-prefix-allocation-races-directory-visibility` matches the same-machine variant (audited in issue #340) and is already covered by draft spec 00211; source code confirmed current max+1 allocation and fixed 5-digit scans.
- Fixed by this spec: concurrent-clone prefix collision (SCM imports derive prefixes deterministically) and vault trap `spec-prefix-allocation-races-directory-visibility` once the allocation hardening and tests land.
- Not fixed: already-delivered spec files are never renamed; consumer repositories with existing duplicate prefixes get fail-closed detection only; multi-repository global counters remain out of scope.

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
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: Current state sdw-spec owns the specification lifecycle: authoring, validation, registry synchronization, status transitions, import, archival, and drift repair. init bootstraps {specsDir}/index.specs.md ; list shows registered specifications with statuses and validation health; sync reconciles the registry against on-
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: Prefix Feature --- --- 00002 SDW Spec Management Skill 00038 SDW Spec Drift Repair 00077 Bugfix Specification Type and Router Intent Support 00082 sdw-spec: index.specs.md round-trip corrupts rows when a spec title contains a pipe (parse ignores escaped pipes) 00131 sdw-spec import: synthesized acceptance criteria are
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-scm.md] area:scm: Current state scm is the explicit source-control surface: one configured provider drives GitHub or Azure DevOps operations, repository automation runs through GitHub Actions, and imported tracker items close through the delivering pull request. scmProvider in .sdw/config.json selects the active provider ( github or azu
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-scm.md] area:scm: Prefix Feature --- --- 00011 GitHub Actions Integration — CI, Agentic Code Review, and Skills Distribution 00012 SCM Provider Selection — Explicit GitHub/Azure DevOps Routing with Safe Disable 00051 issue linkage: imported SCM issues close automatically when the implementing pull request references the source item id 0
