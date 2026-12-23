# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00222-us-353-chore-specs-retire-or-migrate-le
- **Run ID:** run-1798037614578-00222-us-353-chore-specs-retir
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-23T14:53:46.714Z

## Harness Reload

- **Previous Slug:** 00219-us-350-fix-sdw-retro-aggregate-local-st
- **Changed Files:**
  - `skills/sdw-retro/references/retro_protocol.md`
  - `skills/sdw-retro/scripts/retro.cjs`
- **At Head:** b8e46a169b6ede6ae9394c7af4257538d9660592

## Decision Gaps & Resolutions

| Dimension | Question | Resolution | Source |
|---|---|---|---|
| state_persistence | Where should session state be persisted across runs? | (Recommended) Persist to .sdw/state/{runId}.state.json | Recommended default |

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 3
- **Gaps Resolved:** 1

## Technical Blueprint

- **Architectural Approach:** Goal: Make `sdw-doctor check` exit 0 on the canonical repository by explicitly exempting only historical pre-canonical specification files with a dated, bounded allowlist while keeping strict authoring validation for every current and future specification.
- **Test Plan:** If a glob, prefix, or regex exemption hides a new invalid spec, then AC1/AC3 verification fails.
- **Target Files:**
  - `skills/sdw-doctor/scripts/sdw_doctor.cjs`
  - `.sdw/specs/legacy-exemptions.json`
  - `skills/sdw-doctor/references/checks.md`
  - `tests/sdw_doctor.test.cjs`
  - `tests/sdw_spec.test.cjs`
  - `skills/sdw-spec/scripts/validate_spec.cjs`
  - `skills/sdw-rules/scripts/sdw_rules.cjs`

## Refined Spec Snapshot

```markdown
---
id: "353"
slug: 00222-us-353-chore-specs-retire-or-migrate-le
title: "chore(specs): retire or migrate legacy spec-invalid and spec-unregistered doctor findings"
source: github
sourceIssue: 353
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/353
type: task
status: draft
specDate: 2026-12-23
---

# chore(specs): retire or migrate legacy spec-invalid and spec-unregistered doctor findings

Goal: Make `sdw-doctor check` exit 0 on the canonical repository by explicitly exempting only historical pre-canonical specification files with a dated, bounded allowlist while keeping strict authoring validation for every current and future specification.

Why: Run 00218 task-7 evidence and judge notes had to explain that `sdw-doctor check` exited 1 because of unrelated legacy specs: 163 `spec-invalid` errors in legacy files and 6 `spec-unregistered` warnings for older revision files whose group is registered under its latest revision. A permanent red doctor obscures real regressions and forces every worker and judge to restate the same caveat.

User-visible change: `sdw-doctor check` passes on the canonical repository, reports one aggregate warning for the dated legacy exemptions, reports zero `spec-invalid` errors for non-exempt specifications, and no longer warns on registered versioned revision files. Historical specification files remain untouched.

Scope: `skills/sdw-doctor/scripts/sdw_doctor.cjs` workspace spec checks, a new explicit `.sdw/specs/legacy-exemptions.json` allowlist covering the 163 legacy pre-canonical invalid files as of 2026-12-23, `skills/sdw-doctor/references/checks.md`, and `tests/sdw_doctor.test.cjs`. The policy exempts exact historical slugs only; current specs are still validated by `validate_spec.cjs --mode=authoring`.

Out of scope: Rewriting, moving, deleting, or renaming historical specification files; auto-fixing legacy specs; weakening validation rules in `validate_spec.cjs`; changing `sdw-spec sync` or the spec registry format; matching by glob/prefix/date instead of exact slugs.

Human-owned decisions: The chosen policy is explicit dated exemptions for historical files plus revision-aware registry matching, not historical rewrite. The allowlist is bounded to exact slugs and requires `approvedAt` plus rationale; any future addition is a reviewable change to the JSON file in a spec/PR.

## Implementation Plan

### Design Intent

Separate historical specification debt from active authoring health. `sdw-doctor` keeps calling `validate_spec.cjs --mode=authoring` for every spec file not explicitly exempted; a new JSON allowlist records exact legacy slugs with date and reason, producing one aggregate non-blocking warning. Registry-registration checks use the existing spec filename parser and group key so v00/v01 history files map to their registered latest revision group instead of being treated as unregistered specs.

### Prior Work Sweep

- `skills/sdw-doctor/scripts/sdw_doctor.cjs:266-330` `checkWorkspace()` scans `^\d{5}-.*\.md$`, extracts registered slugs from `index.specs.md` rows, exact-matches each filename slug against rows (`spec-unregistered` warnings for revision files), then validates every file with `validateFile(..., {mode:'authoring'})` and emits `spec-invalid` errors.
- `skills/sdw-doctor/scripts/sdw_doctor.cjs:359-395` `isUpstreamRoot()`/`runDoctor()` computes `ok` solely from error-level findings; warnings do not fail.
- Current `node skills/sdw-doctor/scripts/sdw_doctor.cjs check --json` reports `ok: false`, `spec-invalid: 163`, `spec-unregistered: 6`; skills/config have 0 findings. The 163 invalid files are legacy specs whose first validation errors include `title-mismatch` (old `# Specification — ...` H1) and missing tracker `### Prior Work Sweep`; the 6 unregistered files are older revision files alongside a registered latest revision (for example `00140-us-210...md` with registered `00140-v01-us-210...md`).
- `skills/sdw-spec/scripts/spec_index.cjs:58-80` already provides `parseSpecFilename()` (version-aware, excludes `-report` companions) and `specGroupKey()`; `index.specs.md` stores one row per prefix+slug group pointing to the latest revision (`spec_standard.md` section 2).
- Existing doctor tests `tests/sdw_doctor.test.cjs:174-190` explicitly tolerate only `spec-invalid` errors as pre-change debt; `tests/sdw_doctor.test.cjs:112-140` use temp workspaces for mutation/health tests.
- New specs `00219`-`00222` are canonical after this refine; the legacy allowlist must cover the 163 pre-canonical invalid files only and must not include these canonical specs.
- Memory consult (2026-12-23): `sdw-memory query "sdw-doctor legacy spec-invalid spec-unregistered canonical format"` returned `single-use-abstractions` and `surgical-diff-hygiene` traps, general constitution, and spec-template history; no active trap conflicts with an explicit dated allowlist.

### Ordered Steps

1. **Fix registry matching for versioned spec groups.** In `checkWorkspace()` in `skills/sdw-doctor/scripts/sdw_doctor.cjs`, import `parseSpecFilename`/`specGroupKey` (or equivalent helpers from `../../sdw-spec/scripts/spec_index.cjs`, fail-open warning if unavailable) and evaluate registration at the spec-group level: collect registered prefixes/groups from `index.specs.md` rows, parse each spec filename, and emit `spec-unregistered` only when its group/prefix has no registry row. Ignore non-spec `-report` companions through the parser. Preserve `spec-file-missing` behavior for registry rows lacking files. Do not change the spec registry format, weaken validation, or rewrite historical spec files.
   Done when: a fixture with row `00140-v01-...` and files `00140-us-...md` plus `00140-v01-...md` emits no `spec-unregistered`; an unregistered group still emits the warning.

2. **Add explicit dated legacy exemptions.** Define `.sdw/specs/legacy-exemptions.json` as an array of `{slug, reason, approvedAt}` entries (all fields non-empty strings; `approvedAt` ISO date `YYYY-MM-DD`; exact file slug without `.md` or slash/glob characters). Populate it with all 163 legacy invalid spec slugs currently reported by `sdw-doctor check` as of 2026-12-23 (including older revision files where applicable), using reason `"pre-canonical legacy specification preserved as delivered/archived history"` and `approvedAt: "2026-12-23"`. Do not include canonical specs `00219`-`00222` or any future spec. In `checkWorkspace()`, load the file when present, validate JSON shape and that every entry references an existing spec file; malformed JSON, missing fields, duplicate slugs, or unknown slugs emit error `spec-legacy-exemption-invalid` and fail closed. For an invalid spec file whose exact slug is allowlisted, emit no `spec-invalid` error; collect all exempted files into one aggregate warning `spec-legacy-exempt` naming the count, allowlist path, and approval date. Non-allowlisted invalid files still emit `spec-invalid` errors.
   Done when: doctor reports one aggregate `spec-legacy-exempt` warning for the 163 legacy files, zero `spec-invalid` errors for allowlisted files, and still emits `spec-invalid` for a non-allowlisted invalid spec; malformed/unknown allowlist entries fail with `spec-legacy-exemption-invalid`.

3. **Update doctor references and tests.** In `skills/sdw-doctor/references/checks.md`, document `spec-unregistered` group matching, `spec-legacy-exempt` warning, `spec-legacy-exemption-invalid` error, and the allowlist JSON schema/path. Update the upstream test in `tests/sdw_doctor.test.cjs` to expect `result.ok === true`, `errors === 0`, and the aggregate warning on the repository after the canonical specs are valid; add temp-workspace tests for versioned registration, allowlist parsing, non-allowlisted invalid spec still failing, malformed allowlist, and unknown slug. Update any `sdw-doctor` skill description only if needed without exceeding line budget. Do not rewrite historical specs, weaken validation rules, or change registry format.
   Done when: `node --test tests/sdw_doctor.test.cjs` passes under Node 22 and `node skills/sdw-doctor/scripts/sdw_doctor.cjs check` exits 0 on the repository with only non-blocking legacy warnings.

4. **Verify historical preservation and canonical validation.** Confirm `git diff --name-only` contains no legacy specification `.md` modifications or deletions; run the full test suite and authoring validation of this spec. If a current/canonical spec fails, fix that spec or keep it unexempted rather than enlarging the allowlist. Do not exceed this step's scope.
   Done when: no legacy spec file content changed, `node skills/sdw-doctor/scripts/sdw_doctor.cjs check --json` returns `ok: true` with `errors: 0`, current specs validate, and `npm test` passes.

### Exact files and symbols

- `.sdw/specs/legacy-exemptions.json` (new; 163 exact legacy slugs with `reason` and `approvedAt: "2026-12-23"`)
- `skills/sdw-doctor/scripts/sdw_doctor.cjs` (`checkWorkspace()` around `:240-330`, exemption loading/validation, group-aware registration using `parseSpecFilename`/`specGroupKey`)
- `skills/sdw-doctor/references/checks.md` (checks table and allowlist contract)
- `tests/sdw_doctor.test.cjs` (upstream expectation and new fixture tests)

### Acceptance Criteria

- AC1: The system shall provide `.sdw/specs/legacy-exemptions.json` containing exact legacy spec slugs, non-empty reasons, and an ISO `approvedAt` date for the pre-canonical invalid files, with no globs, prefixes, duplicates, or canonical specs.
- AC2: When `sdw-doctor check` validates a spec file whose exact slug is allowlisted, the system shall exempt it from `spec-invalid` errors and emit one aggregate `spec-legacy-exempt` warning naming the count, allowlist path, and approval date.
- AC3: If a non-allowlisted specification fails authoring validation or the allowlist is malformed or names an unknown spec file, then the system shall report the corresponding error from `sdw-doctor check` and exit non-zero.
- AC4: When spec revision files exist in a registered group, the system shall match registration by spec group/prefix and shall not emit `spec-unregistered` for those revision files.
- AC5: The system shall return `ok: true` with zero errors from `sdw-doctor check --json` after the canonical specs pass validation, leave all historical specification files unmodified, and add tests covering the new behavior.

## Invariants & Edge Cases

- Producers: `.sdw/specs/legacy-exemptions.json` is maintained as reviewable repository data; `sdw-doctor` reads it and `index.specs.md` read-only; `sdw-spec` owns filename parsing and version groups.
- Consumers: `sdw-doctor check` CLI/JSON output, workers/judges running doctor evidence, and maintainers reviewing legacy debt.
- Ordering keys: allowlist entries are matched by exact slug only; version groups order by parsed version and registry row selection remains the latest revision; warnings are aggregated regardless of entry order.
- Legacy data: historical spec files are never rewritten, renamed, or moved; existing run states and specs remain valid; allowlist entries are dated and explicit; future specs cannot inherit exemption from a prefix/glob.
- Multi-attempt and failure-after-success sequences: repeated doctor runs are read-only and stable; malformed allowlist fails closed until fixed; adding/removing a canonical spec doesn't alter exemptions; unregistered new groups still warn.

### Negative scenarios

- If a glob, prefix, or regex exemption hides a new invalid spec, then AC1/AC3 verification fails.
- If an allowlisted legacy file still emits `spec-invalid` error and fails doctor, then AC2/AC5 verification fails.
- If malformed `legacy-exemptions.json` or an entry naming a missing spec is ignored, then AC3 verification fails.
- If older revision files still emit `spec-unregistered` when their group is registered, then AC4 verification fails.
- If implementation modifies or deletes any historical spec `.md`, then AC5 verification fails.

### Validation commands

- `node skills/sdw-doctor/scripts/sdw_doctor.cjs check --json`
- `node --test tests/sdw_doctor.test.cjs tests/sdw_spec.test.cjs`
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00222-us-353-chore-specs-retire-or-migrate-le.md`
- `node skills/sdw-rules/scripts/sdw_rules.cjs audit-spec .sdw/specs/00222-us-353-chore-specs-retire-or-migrate-le.md`
- `npm test`

## Memory Reconciliation

- Consulted: `sdw-memory query "sdw-doctor legacy spec-invalid spec-unregistered canonical format"` returned `single-use-abstractions` and `surgical-diff-hygiene` traps, general constitution, and spec-template history; no active trap conflicts.
- Fixed by this spec: the recurring `sdw-doctor check` failure from 163 legacy `spec-invalid` findings and 6 versioned-revision `spec-unregistered` warnings.
- Not fixed: rewriting legacy historical specs stays out of scope; future specs remain strictly validated and require explicit dated allowlist entries if they ever claim legacy status.

<!-- Decision Gate: [state_persistence] -> (Recommended) Persist to .sdw/state/{runId}.state.json -->
```

## Already-Satisfied Advisory

Non-blocking signals that this pending specification may already be satisfied by earlier work:

- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-general.md] area:general: Current state general collects cross-cutting execution controls that no single sdw- skill token owns: branching, specification metadata, test discipline, quality evaluation, harness dispatch, and model configuration. Branching is configuration-driven: presets and lanes model trunk-based, Git Flow, and environment-lane
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-general.md] area:general: Prefix Feature --- --- 00027 LLM-Judge Conformance Scoring 00040 SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync 00041 Versioned spec files for creation, editing, and drift repair 00042 Reduce repeated full test suite runs during task implementation 00063 Orchestrator checkpoint commits
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Current state sdw-run executes exactly one specification through an eight-step, state-backed pipeline, from ingestion and refinement through implementation, scoring, delivery, review, and pull-request shipping. Step 1 resolves the project root, creates isolated run state under .sdw/state/{runId}.state.json , activates
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Prefix Feature --- --- 00001 SDW Implement Orchestrator Skill 00004 Rename sdw-implement to sdw-orch (sdw-orchestrator) 00005 SDW Orchestrator Multi-Spec Batch Execution 00010 SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees 00013 SDW Orchestrator Refinement Step & Pre-
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: Current state sdw-spec owns the specification lifecycle: authoring, validation, registry synchronization, status transitions, import, archival, and drift repair. init bootstraps {specsDir}/index.specs.md ; list shows registered specifications with statuses and validation health; sync reconciles the registry against on-
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: Prefix Feature --- --- 00002 SDW Spec Management Skill 00038 SDW Spec Drift Repair 00077 Bugfix Specification Type and Router Intent Support 00082 sdw-spec: index.specs.md round-trip corrupts rows when a spec title contains a pipe (parse ignores escaped pipes) 00131 sdw-spec import: synthesized acceptance criteria are
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-scm.md] area:scm: Current state scm is the explicit source-control surface: one configured provider drives GitHub or Azure DevOps operations, repository automation runs through GitHub Actions, and imported tracker items close through the delivering pull request. scmProvider in .sdw/config.json selects the active provider ( github or azu
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-scm.md] area:scm: Prefix Feature --- --- 00011 GitHub Actions Integration — CI, Agentic Code Review, and Skills Distribution 00012 SCM Provider Selection — Explicit GitHub/Azure DevOps Routing with Safe Disable 00051 issue linkage: imported SCM issues close automatically when the implementing pull request references the source item id 0
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-project.md] area:sdw-project: Current state sdw-project maintains the optional Product Constitution: a mutable, always-current rollup of the product, generated from the implemented specifications alone and kept synchronized with every delivery. The constitution is off by default; while constitution.enabled is not true , update , bootstrap , and che
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-project.md] area:sdw-project: Prefix Feature --- --- 00089 feat: product constitution — optional auto-maintained current-state document (sdw-project skill) 00090 fix: sdw-project constitution coarse feature areas and agent-synthesized current state 00148 feat(sdw-project): init - LLM-guided new-project skeleton (config, skills, AGENTS.md, .sdw, con
