---
id: "546"
slug: 00546-us-546-prepare-skills-package-for-clean
title: "Prepare skills package for clean skills.sh visibility and audit pass"
source: github
sourceIssue: 546
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/546
type: feature
status: implemented
specDate: 2026-12-30
---
# Prepare skills package for clean skills.sh visibility and audit pass

Goal: Make the 20 canonical `sdw-*` skills in `spec-driven-workflow` cleanly discoverable, audited, and trusted on skills.sh (`npx skills add jpolvora/spec-driven-workflow`).
Why: `skills.sh` indexes public GitHub repositories automatically from `SKILL.md` files and install telemetry. The repository already has the required `skills/<name>/SKILL.md` layout (20/20 present, valid frontmatter, passing `sdw-rules doctor` and `sdw-doctor check`), but remaining friction comes from `skills.sh` audit findings requiring `--bypass-audit`, unintended public discovery of `.agents/skills/ws-memo/SKILL.md` (21 skills instead of 20), missing root `LICENSE`, and rough `package.json` metadata.
User-visible change: `npx skills add jpolvora/spec-driven-workflow --list` exposes the intended 20 `sdw-*` skills (excluding internal `ws-memo`), `npx skills add jpolvora/spec-driven-workflow --all` succeeds without `--bypass-audit`, root `LICENSE` matches `package.json` (`ISC`), `package.json` has clean single-line `description` and `keywords`, and `README.md` reflects the final install flow and skill count.
Scope: Resolving verified `skills.sh` audit findings, marking `.agents/skills/ws-memo/SKILL.md` internal (`metadata: { internal: true }`), adding root `LICENSE`, cleaning `package.json` metadata, syncing `README.md` (and `docs/index.html` + `node scripts/build-site.cjs` if copy changes).
Out of scope: Splitting the monorepo into separate repositories per skill, unrelated runtime refactoring of `sdw-*` skills, and implementing the coordinator/MCP service described in `ROADMAP-MCP.md`.
Human-owned decisions: Confirm whether `ws-memo` is excluded via `metadata: { internal: true }` (preferred default) and whether `invocation_names` stays top-level or moves under `metadata.invocation_names`.

## Description

`skills.sh` indexes public GitHub repositories automatically from `SKILL.md` files and install telemetry (no manual submission form). Read-only audit findings:

- **Ready:** `skills/sdw-*/SKILL.md` layout (20/20 present, depth 2), valid `name` and single-line `description` frontmatter (71–205 chars), line budgets compliant (`sdw-rules` 80, others ≤ 120).
- **Ready:** `node skills/sdw-rules/scripts/sdw_rules.cjs doctor` passed (`20 skills verified with 0 violations`).
- **Ready:** `node skills/sdw-doctor/scripts/sdw_doctor.cjs check` passed (`upstream`, `20/20 present`, 1 warning for 163 legacy exempted specs).
- **Blocker:** `README.md` documents that `npx skills add` can stop on a `skills.sh` security audit block (Snyk/Socket findings) and instructs users to pass `--bypass-audit`.
- **Gap:** `.agents/skills/ws-memo/SKILL.md` (675 lines, `managedBy: spec-memo`, `version: 0.38.1`) is committed and gets discovered/installed alongside the 20 `sdw-*` skills (21 total).
- **Gap:** No root `LICENSE` file exists even though `package.json` declares `"license": "ISC"`.
- **Minor gap:** `package.json` has `"keywords": []` and an informal dev-era `description` containing `\r` line endings.
- **Minor risk:** All 20 `sdw-*` `SKILL.md` files use top-level `invocation_names:` outside the Agent Skills standard frontmatter fields (`name`, `description`, `license`, `compatibility`, `metadata`, `allowed-tools`).

### Design Intent

Close every concrete `skills.sh` discovery, trust, and packaging gap with minimal surgical edits while keeping all 20 `sdw-*` skills' runtime behavior unchanged outside verified audit fixes.

## Implementation Plan

### Prior Work Sweep

Reviewed existing `README.md`, `package.json`, `.agents/skills/ws-memo/SKILL.md`, `docs/index.html`, and root directory (`LICENSE*` absent) prior to specification refinement.

### Steps

1. Inspect and resolve `skills.sh` security audit findings reported by `npx skills add jpolvora/spec-driven-workflow` (Snyk/Socket). Fix confirmed true positives in `skills/*/scripts/*.cjs` or `SKILL.md` or document verified false positives.
   Done when: `npx skills add jpolvora/spec-driven-workflow --all` succeeds in a clean temp directory without `--bypass-audit`, or every unfixable external finding is documented with evidence.
2. Add `metadata: { internal: true }` to `.agents/skills/ws-memo/SKILL.md` so default `npx skills` discovery exposes only the 20 canonical `sdw-*` skills while preserving `INSTALL_INTERNAL_SKILLS=1` and local harness loading.
   Done when: `npx skills add jpolvora/spec-driven-workflow --list` lists exactly the 20 `sdw-*` skills and excludes `ws-memo`.
3. Add a root `LICENSE` file containing the standard ISC license text matching `"license": "ISC"` in `package.json`. Clean `package.json` `description` (single-line, no `\r`, concise product summary) and populate `keywords` (`["agent-skills", "spec-driven-development", "ai-agents", "workflow", "sdw"]`).
   Done when: `LICENSE` exists with ISC text and `package.json` has a clean single-line `description` and non-empty `keywords`.
4. Update `README.md` skill count references (20 vs. 21) and install instructions (removing the `--bypass-audit` workaround once audit passes). If `docs/index.html` copy changes, regenerate the island with `node scripts/build-site.cjs` and run site tests.
   Done when: `README.md` matches the final skill count and install flow, and both `sdw-rules doctor` and `sdw-doctor check` exit `0`.

Exact files and symbols: `.agents/skills/ws-memo/SKILL.md`, `docs/index.html` (if copy changes).

Root packaging and docs files covered by Steps 3 and 4: `LICENSE`, `package.json`, and `README.md` (plus `skills/*/scripts/*.cjs` or `skills/*/SKILL.md` only for confirmed audit findings).

### Acceptance Criteria

- AC1: When `npx skills add jpolvora/spec-driven-workflow --list` runs after marking `.agents/skills/ws-memo/SKILL.md` with `metadata: { internal: true }`, the system shall list exactly the 20 canonical `sdw-*` skills and exclude `ws-memo`.
- AC2: When `npx skills add jpolvora/spec-driven-workflow --all` runs in a clean temp directory, the system shall succeed without `--bypass-audit`.
- AC3: The repository shall contain a root `LICENSE` file matching the `"license": "ISC"` declaration in `package.json`.
- AC4: The root `package.json` shall contain a single-line product `description` with no `\r` characters and a non-empty `keywords` array.
- AC5: When `node skills/sdw-rules/scripts/sdw_rules.cjs doctor` and `node skills/sdw-doctor/scripts/sdw_doctor.cjs check` run, the system shall exit `0` for both commands.
- AC6: The root `README.md` (and `docs/index.html` if copy changes) shall accurately reflect the discoverable skill count (20 `sdw-*` skills) and remove the stale `--bypass-audit` instruction once the audit passes.

## Invariants & Edge Cases

- Producers: `skills/*/SKILL.md` are canonical sources for the 20 `sdw-*` skills; `.agents/skills/ws-memo/SKILL.md` is managed by `spec-memo`. (AC1, AC5)
- Consumers: `npx skills`, `skills.sh`, `sdw-rules doctor`, `sdw-doctor check`, and `scripts/build-site.cjs` consume skill frontmatter, `LICENSE`, `package.json`, and `README.md`. (AC1, AC2, AC3, AC4, AC5, AC6)
- Ordering keys: n/a because skill discovery and packaging checks are order-independent sets of skill directories and static metadata files. (AC1, AC5)
- Legacy data: existing local harness references to `.agents/skills/ws-memo/SKILL.md` continue working unchanged when `metadata: { internal: true }` is added; `INSTALL_INTERNAL_SKILLS=1` preserves explicit installability. (AC1, AC5)
- Multi-attempt and failure-after-success sequences: if an external `skills.sh` audit gate reports findings outside repository control, do not silently re-introduce `--bypass-audit` or alter runtime skill behavior speculatively. (AC2, AC6)

### Negative scenarios

- Default `npx skills add jpolvora/spec-driven-workflow --list` must not expose `ws-memo` as a public skill. (AC1)
- `npx skills add jpolvora/spec-driven-workflow --all` must not require `--bypass-audit` when the package passes audit. (AC2)
- `package.json` must not retain `\r` characters in `description` or an empty `keywords` array. (AC4)
- `sdw-rules doctor` and `sdw-doctor check` must exit non-zero on broken frontmatter or line-budget violations introduced by any edit. (AC5)

### Validation commands

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00546-us-546-prepare-skills-package-for-clean.md`
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`
- `node skills/sdw-doctor/scripts/sdw_doctor.cjs check`
- `npx skills add jpolvora/spec-driven-workflow --list`
- `node --test tests/sdw_site.test.cjs tests/sdw_site_interactions.test.cjs` (if `docs/index.html` changes)

## Notes

- Imported from github as item #546.
- All helper scripts and tooling anchors must use Node.js CommonJS (.cjs) using standard library modules only.
- Adhere strictly to the 3-Tier skill authoring standard and EARS acceptance criteria conventions.

## Out of Scope

| Feature | Reason |
|---------|--------|
| Splitting the monorepo into separate repositories per skill | Out of scope for #546 |
| Changing runtime behavior of any `sdw-*` skill outside verified audit fixes | Keeps change surgical |
| Implementing the coordinator/MCP service described in `ROADMAP-MCP.md` | Separate roadmap item |

## Assumptions & Open Questions

| Assumption | Chosen default | Rationale | Confirmed |
|------------|----------------|-----------|-----------|
| `ws-memo` public discovery | Add `metadata: { internal: true }` to `.agents/skills/ws-memo/SKILL.md` | Exposes only the 20 `sdw-*` skills by default while keeping local harness working | y |
| `invocation_names` frontmatter | Keep top-level unless strict Agent Skills validation requires moving under `metadata` | Avoids unnecessary churn across 20 `SKILL.md` files and doctors | y |

## Definition of Ready (DoR)

| Readiness Item | Requirement | Verification Method |
|----------------|-------------|---------------------|
| Specification schema | YAML frontmatter and EARS acceptance criteria valid | Run validate_spec.cjs in authoring mode |
| Directory layout | Target workspace directories exist and are writable | File system check |

## Validation & Observation Notes

### Telemetry & Observable Signals

- Deterministic command execution logs and structured console progress reports.
- Non-zero exit codes returned upon validation or verification failures.

### Negative & Failing Test Scenarios

- Default `npx skills add jpolvora/spec-driven-workflow --list` must not expose `ws-memo` as a public skill. (AC1)
- `package.json` must not retain `\r` characters in `description` or an empty `keywords` array. (AC4)
- `sdw-rules doctor` and `sdw-doctor check` must exit non-zero on broken frontmatter or line-budget violations. (AC5)

## Memory Reconciliation

- Consulted: `sdw-memory` query run for `00546 skills.sh audit ws-memo LICENSE package.json` plus `README.md`, `package.json`, `.agents/skills/ws-memo/SKILL.md`, and `docs/index.html`.
- Fixed by this spec: n/a because this spec prepares packaging, license, metadata, and `skills.sh` visibility rather than fixing a runtime trap.
- Not fixed: n/a because no unresolved runtime trap was targeted by #546.
