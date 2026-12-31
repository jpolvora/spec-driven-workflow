---
id: "565"
slug: 00565-us-565-chore-skills-package-audit-and-f
title: "chore(skills,package): audit and fix skills frontmatter, metadata, and package.json conformance"
source: github
sourceIssue: 565
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/565
type: task
priority: mid
status: implemented
specDate: 2026-12-30
---
# chore(skills,package): audit and fix skills frontmatter, metadata, and package.json conformance

Goal: Audit every shipped skill's YAML frontmatter and metadata plus the root `package.json` and repo-local lockfile model against SDW's authoring standard, the Agent Skills frontmatter schema, and `vercel-labs/skills` consumer discovery, fix verified metadata and verifier gaps, and document every intentional omission or exception so future skills cannot regress silently.

Why: SDW is distributed directly as a skills package via `npx skills add jpolvora/spec-driven-workflow`, making frontmatter and package metadata part of the public contract. Prior work settled `LICENSE` and `keywords` (`#546`, closed) and relocated `sdw-release` to `.agents/skills/sdw-release/SKILL.md` with `metadata.internal: true` (`#564`, merged on `develop` at `ad20baa3`), but residual gaps remain: `scripts/verify_skills.cjs` does not parse or enforce list-valued `invocation_names`, directory-matching `name`, single-line `description`, upstream `package.json` identity fields, or `.agents/skills/` internal-skill flags; `package.json` still has an empty `author` and lacks `repository`, `homepage`, and `bugs`; and intentional omissions (`license`/`compatibility`/`allowed-tools` on individual skills, `files`/`skills` in `package.json`, and no `skills-lock.json`) are undocumented.

User-visible change: `package.json` carries complete identity metadata (`author`, `repository`, `homepage`, `bugs`, `license`, `keywords`); `skills/sdw-rules/references/skill_source_of_truth.md` and `README.md` record the canonical frontmatter, metadata, and lockfile conventions; `scripts/verify_skills.cjs` and `skills/sdw-doctor/scripts/sdw_doctor.cjs` fail closed on frontmatter or metadata regressions; and `npx --yes skills add . --list` continues to discover exactly the 20 shipped `sdw-*` skills by default.

Scope: Record the complete 22-skill and `package.json` conformance matrix in `skills/sdw-rules/references/skill_source_of_truth.md`; populate `package.json` `author`, `repository`, `homepage`, and `bugs` from verified git/repository facts; align frontmatter, `package.json`, and `.agents/skills/` internal-flag enforcement in `scripts/verify_skills.cjs` and `skills/sdw-doctor/scripts/sdw_doctor.cjs`; document the intentional absence of `skills-lock.json` and internal skills in `README.md`; update synthetic verifier fixtures where required and add nested regression assertions inside `tests/sdw_packaging.test.cjs` without adding top-level test files or `test()` calls.

Out of scope: Backfilling via `npx skills init`, reopening `#546` or `#564`, altering `SKILL.md` line budgets owned by `#566`, editing `ws-memo` or any skill's runtime behavior, publishing to npm, or cutting a version tag.

Human-owned decisions: Keep `invocation_names` as a documented top-level SDW extension across all 20 shipped skills rather than relocating it under `metadata.invocation_names` (minimal churn; `sdw_doctor.cjs`, `sdw_router.cjs`, `scripts/build-site.cjs`, and `scripts/validate_evals.cjs` already consume it at top level); keep optional Agent Skills fields (`license`, `compatibility`, `allowed-tools`, and non-internal per-skill `metadata`) intentionally absent on shipped skills because `LICENSE`, `engines.node`, and harness-agnosticism live at package level; populate `package.json` `author`, `repository`, `homepage`, and `bugs` from existing git/repo facts while documenting `files`, `skills`, and `skills-lock.json` as intentionally omitted by design; leave `.agents/skills/ws-memo/SKILL.md` (`version`, `managedBy`, folded `description`, flow `metadata: { internal: true }`) untouched as a `spec-memo`-managed internal exception.

## Implementation Plan

### Design Intent

Close every residual frontmatter, package metadata, and lockfile conformance gap conservatively with minimal churn: codify the already-consistent top-level `invocation_names` extension and intentional omissions in one canonical reference, populate missing `package.json` identity fields from verified repository facts, harden deterministic verifiers so regressions fail closed, and preserve `#546`, `#564`, `#566`, and `00434` contracts intact.

### Prior Work Sweep

- Related specs and git history:
  - `#546` (`.sdw/specs/00546-us-546-prepare-skills-package-for-clean.md`, `status: implemented`, closed): delivered root `LICENSE` (`ISC`), single-line `package.json` `description` without `\r`, populated `keywords` (5 tags), and flow YAML `metadata: { internal: true }` in `.agents/skills/ws-memo/SKILL.md`.
  - `#564` (`.sdw/specs/00564-us-564-chore-sdw-release-relocate-sdw-r.md`, `status: implemented`, merged on `develop` at commit `ad20baa3` via PR `#567`): relocated `sdw-release` to `.agents/skills/sdw-release/SKILL.md` with block YAML `metadata:\n  internal: true`, removed `.sdw/harness/`, updated `AGENTS.md`, and updated `tests/sdw_config.test.cjs` `00500 AC3/NS2` so default discovery equals the 20 shipped `sdw-*` skills.
  - `#566` (`.sdw/specs/00566-us-566-chore-sdw-rules-skills-raise-ski.md`, `status: draft`): scheduled to land before `00565`, raising the non-`sdw-rules` `SKILL.md` line budget from `120` to `150` across `sdw_rules.cjs`, `verify_skills.cjs`, and `sdw_doctor.cjs` while keeping `sdw-rules` at `80` lines, `32,768` bytes, and `4,000` words. `00565` lands after `00566` and must preserve the active line budget constants without reverting them.
- Audited all 20 canonical `skills/*/SKILL.md` files (`sdw-batch`, `sdw-changelog`, `sdw-cleanup`, `sdw-code-review`, `sdw-config`, `sdw-doctor`, `sdw-fixer`, `sdw-memory`, `sdw-monitor`, `sdw-project`, `sdw-retro`, `sdw-router`, `sdw-rules`, `sdw-run`, `sdw-security-checks`, `sdw-ship-pr`, `sdw-spec`, `sdw-verify`, `sdw-watch-verify`, `sdw-yolo`):
  - `20/20` declare `name` matching the directory name, single-line scalar `description` (71–205 chars, no folded/literal blocks), top-level YAML list `invocation_names` (1–8 entries), no hardcoded `version`, and the `package.json` version directive.
  - `0/20` declare optional Agent Skills fields (`license`, `compatibility`, `allowed-tools`, or `metadata`).
- Audited both internal `.agents/skills/*/SKILL.md` files:
  - `.agents/skills/sdw-release/SKILL.md` (64 lines): `name: sdw-release`, single-line `description`, top-level `invocation_names`, block YAML `metadata:\n  internal: true` (lines 7–8).
  - `.agents/skills/ws-memo/SKILL.md` (677 lines): `spec-memo`-managed (`managedBy: spec-memo`), carries `name: ws-memo`, `version: 0.38.1`, folded `description: >-`, `invocation_names`, and flow YAML `metadata: { internal: true }` (line 16).
- Audited `package.json` (lines 1–27):
  - Present: `name` (`"spec-driven-workflow"`), `version` (`"0.31.2"`), `description` (single-line), `main` (`"index.cjs"`), `engines.node` (`">=22.20.0"`), `scripts`, `keywords` (5 items), `license` (`"ISC"`), `devDependencies` (`@opencode/cli`), and zero runtime `dependencies`.
  - Gaps: `author` is `""` (line 21); `repository`, `homepage`, and `bugs` are absent; `files` and `skills` are absent and undocumented; no `skills-lock.json` exists in the repository root.
  - Verified repository metadata facts: `git remote -v` -> `https://github.com/jpolvora/spec-driven-workflow.git`; `README.md` lines 3 & 10 website -> `https://jpolvora.github.io/spec-driven-workflow/`; issues URL -> `https://github.com/jpolvora/spec-driven-workflow/issues`; `LICENSE` copyright -> `spec-driven-workflow contributors` (repo owner `jpolvora`).
- Audited existing verifiers and frontmatter consumers:
  - `scripts/verify_skills.cjs`: `parseFrontmatter` (lines 40–53) parses only `key: value` scalar lines and ignores YAML list items, so `invocation_names:` parses as `""`; `verifySkills` (lines 122–160) checks `fm.name`, `fm.description`, `!fm.version`, version directive, announcement, line budget, and `.agents/skills/<name>` duplicates, but does not enforce `fm.name === skillName`, single-line `description`, non-empty `invocation_names`, upstream `package.json` identity fields, or `metadata.internal: true` on non-duplicate `.agents/skills/*` entries.
  - `skills/sdw-doctor/scripts/sdw_doctor.cjs`: `REQUIRED_FRONTMATTER = ['name', 'description', 'invocation_names']` (line 39); `parseFrontmatter` (lines 68–92) parses scalars and YAML lists; `checkSkill` (lines 130–187) checks `REQUIRED_FRONTMATTER` and `fm.name !== skillName`, but does not reject YAML folded/literal block scalars (`>`, `>-`, `|`, `|-`) on `description`. Note: both `scripts/verify_skills.cjs` and `skills/sdw-doctor/scripts/sdw_doctor.cjs` reject a hardcoded `version`, and the `tests/sdw_config.test.cjs` `makeDoctorHome` fixture no longer includes `version: 0.1.0`.
  - `skills/sdw-rules/scripts/sdw_rules.cjs`: `cmdDoctor` (lines 98–200) checks `SKILL.md` existence, line budget, announcement banner, product-skill purity, and `sdw-rules` cross-reference; `cmdAuditSkills` (lines 275–391) checks budgets, explicit-step rubric (`intent` line 262), and cross-skill duplication. Both pass cleanly on the live tree (`20 skills verified with 0 violations`; `0 to deduplicate`). Existing minimal test fixtures in `tests/sdw_rules.test.cjs` (lines 176, 194, 260, 337) and `tests/sdw_skills_audit.test.cjs` (lines 21–25) omit `invocation_names`, so frontmatter-schema enforcement belongs in `scripts/verify_skills.cjs` and `skills/sdw-doctor/scripts/sdw_doctor.cjs` rather than breaking `sdw-rules` unit fixtures.
  - Other top-level `invocation_names` consumers already expecting top-level YAML lists: `skills/sdw-router/scripts/sdw_router.cjs` (lines 55–86, 153), `scripts/build-site.cjs` (lines 98–118, 229), `scripts/validate_evals.cjs` (lines 50–79), `skills/sdw-doctor/references/checks.md` (line 24), and `skills/sdw-doctor/references/evals.md` (line 34).
  - Synthetic fixtures calling `verifySkills` without `invocation_names`: `tests/sdw_packaging.test.cjs` `addSkill` (lines 38–53) and `tests/sdw_evals.test.cjs` `verifyFixtureRoot` (lines 466–482).
- Audited `00434` test corpus via `node skills/sdw-run/scripts/conformance_tests.cjs audit --check`: currently `87` top-level `tests/*.test.cjs` files (ceiling `100`), `1,938` top-level `test()` calls (ceiling `1,938`), and `0` unexplained candidates. Zero new top-level files or `test()` calls may be added; all new assertions go inside nested `await t.test(...)` subtests in `tests/sdw_packaging.test.cjs`.
- Consulted `sdw-memory` via `node skills/sdw-memory/scripts/sdw_memory.cjs query "00565 skills frontmatter metadata package.json invocation_names" --backend auto`: returned `5 hint(s)` (`memory-traps:1` [`ship-pr-needs-gh-json-checks`], `constitution:2` [`.sdw/specs/constitution/area-packaging.md`], `history:2` [run `00088`]).

### Steps

1. Document the complete frontmatter, package metadata, and lockfile conformance matrix in `skills/sdw-rules/references/skill_source_of_truth.md` (adding a concise `## Frontmatter, package metadata, and lockfile contract` section covering all 20 canonical `skills/*/SKILL.md` files, both `.agents/skills/*/SKILL.md` internal skills, `package.json`, and `skills-lock.json`, with an explicit present / fixed / intentional-exception decision per field and zero line-budget regressions against `#566`).
   - Done when: `skills/sdw-rules/references/skill_source_of_truth.md` lists every candidate field (`name`, `description`, `invocation_names`, `metadata.*`, `license`, `compatibility`, `allowed-tools`, `version`, plus `package.json` `name`, `author`, `repository`, `homepage`, `bugs`, `license`, `keywords`, `files`, `skills`, and `skills-lock.json`) with its recorded disposition and rationale, and `node skills/sdw-rules/scripts/sdw_rules.cjs audit-skills` passes.
2. Complete `package.json` identity metadata from verified repository facts without adding any runtime dependencies or altering `name`/`version`/`engines`/`license`/`keywords`: set `"author": "jpolvora"`, `"repository": { "type": "git", "url": "git+https://github.com/jpolvora/spec-driven-workflow.git" }`, `"homepage": "https://jpolvora.github.io/spec-driven-workflow/"`, and `"bugs": { "url": "https://github.com/jpolvora/spec-driven-workflow/issues" }`. Keep `files`, `skills`, and `skills-lock.json` absent as documented intentional omissions; do not run `npx skills init` and do not create a root `SKILL.md`.
   - Done when: `package.json` parses cleanly with populated `author`, `repository`, `homepage`, `bugs`, `license`, and `keywords`, preserves `"name": "spec-driven-workflow"` and zero runtime `dependencies`, and no stray `skills-lock.json` or root `SKILL.md` exists.
3. Update `README.md` (line 49 install note) to accurately state that both internal repository skills (`sdw-release` and `ws-memo`) under `.agents/skills/` carry `metadata.internal: true`, stay excluded from default `npx skills` discovery, and have no committed `skills-lock.json` (so `npx skills list` reports them as `untracked` by design because `.agents/skills/` in this repository holds repo-internal skills rather than `npx skills add` installs). Do not edit `ws-memo`; if any copy in `docs/index.html` is updated, regenerate with `node scripts/build-site.cjs` and execute site tests.
   - Done when: `README.md` matches the documented internal-skill and lockfile model accurately without stale `ws-memo`-only wording, and site tests pass if `docs/index.html` changed.
4. Harden deterministic frontmatter, package metadata, and internal-skill verification (preserving `#566`'s active line-budget constants):
   - In `scripts/verify_skills.cjs`: extend `parseFrontmatter` (lines 40–53) to parse YAML block lists (`invocation_names:`) and nested/flow `metadata.internal` values plus flag YAML block-scalar indicators (`>`, `>-`, `|`, `|-`); in `verifySkills` (lines 122–160), enforce (a) `fm.name === skillName`, (b) single-line scalar `description` (reject block-scalar `>`/`|`), (c) non-empty top-level `invocation_names` list, (d) when `root/package.json` has `name === 'spec-driven-workflow'`, non-empty `author`, `repository.url` (or string), `homepage`, `bugs.url` (or string), `license`, and `keywords`, and (e) when `root/.agents/skills/` exists alongside `skills/`, any non-duplicate `.agents/skills/<name>/SKILL.md` must declare `metadata.internal: true` (block or flow YAML).
   - In `skills/sdw-doctor/scripts/sdw_doctor.cjs`: in `checkSkill` (lines 130–162), reject YAML block-scalar multiline `description` indicators (`>`, `>-`, `|`, `|-`) with `skill-frontmatter-key` while keeping existing `REQUIRED_FRONTMATTER` (`name`, `description`, `invocation_names`) and `fm.name === skillName` checks and preserving `#566`'s `SKILL_LINE_LIMIT`.
   - Update `skills/sdw-doctor/references/checks.md` (line 24) to note that `description` must be a single-line scalar.
   - Done when: `node scripts/verify_skills.cjs verify`, `node skills/sdw-doctor/scripts/sdw_doctor.cjs check`, `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`, and `node skills/sdw-rules/scripts/sdw_rules.cjs audit-skills` all exit `0` on the clean tree.
5. Update the two synthetic `verifySkills` fixture helpers (`tests/sdw_packaging.test.cjs` `addSkill` lines 38–53 and `tests/sdw_evals.test.cjs` `verifyFixtureRoot` lines 466–482) to include `invocation_names:\n  - <name>` in valid fixtures, and add nested `await t.test(...)` regression assertions inside an existing `test()` block in `tests/sdw_packaging.test.cjs` (converting `AC1` or `AC6` to `async (t)`) covering: (a) clean live `package.json` identity fields and zero runtime dependencies, (b) `verifySkills` failing closed on missing/empty `invocation_names`, mismatched `name`, multiline `description`, missing `package.json` identity field, and unflagged `.agents/skills/` skill without `metadata.internal: true`, and (c) `sdw_doctor.cjs` failing closed on multiline `description` and missing `invocation_names`. Re-verify `npx --yes skills add . --list` (20 `sdw-*` skills) and `INSTALL_INTERNAL_SKILLS=1 npx --yes skills add . --list` (22 skills including `sdw-release` and `ws-memo`).
   - Done when: `npm test` passes, `node skills/sdw-run/scripts/conformance_tests.cjs audit --check` reports `87` files and `1,938` `test()` calls (`exit 0`), and `npx --yes skills add . --list` matches exact default and `INSTALL_INTERNAL_SKILLS=1` discovery counts.

### Exact files and symbols

- `skills/sdw-rules/references/skill_source_of_truth.md` (lines 1–79): add `## Frontmatter, package metadata, and lockfile contract` matrix recording all 22 `SKILL.md` files, `package.json`, and `skills-lock.json` dispositions.
- `package.json` (lines 1–27): populate `author` (line 21) and add `repository`, `homepage`, and `bugs`; preserve `name`, `version`, `description`, `engines`, `keywords`, `license`, and zero runtime `dependencies`.
- `README.md` (line 49): update internal-skill and lockfile documentation for `sdw-release`, `ws-memo`, and intentional absence of `skills-lock.json`.
- `scripts/verify_skills.cjs`:
  - `parseFrontmatter` (lines 40–53): support YAML list parsing (`invocation_names`), block/flow `metadata.internal` detection, and block-scalar indicator detection on `description`.
  - `verifySkills` (lines 80–221): enforce `fm.name === skillName`, single-line `description`, non-empty `invocation_names`, upstream `package.json` identity metadata (`author`, `repository`, `homepage`, `bugs`, `license`, `keywords`), and `metadata.internal: true` on non-duplicate `.agents/skills/*/SKILL.md` entries while preserving `#566`'s line budget constant.
- `skills/sdw-doctor/scripts/sdw_doctor.cjs`:
  - `REQUIRED_FRONTMATTER` (line 39), `parseFrontmatter` (lines 68–92), and `checkSkill` (lines 130–162): reject multiline block-scalar `description` (`>`, `>-`, `|`, `|-`) and reject a hardcoded `version` alongside existing `name`, `description`, `invocation_names`, and directory-match checks while preserving `#566`'s `SKILL_LINE_LIMIT`.
- `skills/sdw-doctor/references/checks.md` (line 24): note single-line scalar requirement on `description`.
- `tests/sdw_packaging.test.cjs` (durable product suite, existing top-level `test()` blocks):
  - `addSkill` (lines 38–53): add `invocation_names:\n  - ${name}` to valid synthetic skill fixtures.
  - Existing `test('AC6: broken frontmatter aborts with exit 1', ...)` (line 158): convert to `async (t)` and add nested `await t.test(...)` blocks for `00565` frontmatter, `package.json` identity, internal-skill flag, and `sdw_doctor` multiline-description regressions (zero new top-level `test()` calls).
- `tests/sdw_evals.test.cjs`:
  - `verifyFixtureRoot` (lines 466–482): add `invocation_names:\n  - ${FIXTURE_SKILL}` to the valid synthetic skill fixture.
- Read-only verified files (untouched): `skills/*/SKILL.md` (all 20 already conform), `.agents/skills/sdw-release/SKILL.md` (`metadata:\n  internal: true`), `.agents/skills/ws-memo/SKILL.md` (`metadata: { internal: true }`, `spec-memo`-managed), `LICENSE` (`ISC`), and `skills/sdw-rules/scripts/sdw_rules.cjs` (runs as verification gate without breaking minimal unit fixtures).

## Acceptance Criteria

- AC1: The system shall document one frontmatter and package metadata conformance matrix in `skills/sdw-rules/references/skill_source_of_truth.md` covering all 20 canonical `skills/*/SKILL.md` files, both internal `.agents/skills/*/SKILL.md` files, `package.json`, and `skills-lock.json` with an explicit present, fixed, or intentional-exception disposition per field.
- AC2: The system shall enforce canonical `SKILL.md` frontmatter across all 20 shipped skills in `scripts/verify_skills.cjs` and `skills/sdw-doctor/scripts/sdw_doctor.cjs`, requiring directory-matching `name`, single-line scalar `description`, non-empty top-level `invocation_names` list, and no hardcoded `version`.
- AC3: The root `package.json` shall declare non-empty `author`, `repository`, `homepage`, `bugs`, `license`, and `keywords` metadata while retaining `name` `"spec-driven-workflow"` with zero runtime dependencies, with intentional omission of `files` and `skills` documented in `skills/sdw-rules/references/skill_source_of_truth.md`.
- AC4: The system shall document the intentional absence of `skills-lock.json` in `README.md` and `skills/sdw-rules/references/skill_source_of_truth.md`, explaining that `.agents/skills/` holds repository-internal skills (`sdw-release` and `ws-memo`) rather than `npx skills add` installs so `npx skills list` reports them as `untracked` by design.
- AC5: When `scripts/verify_skills.cjs verify`, `sdw-doctor check`, `sdw-rules doctor`, and `sdw-rules audit-skills` execute, the system shall pass on the clean repository and fail closed on broken frontmatter, incomplete `package.json` identity metadata, or unflagged `.agents/skills/` entries without exceeding `87` top-level test files or `1,938` top-level `test()` calls.
- AC6: When `npx --yes skills add . --list` runs from the repository root, the system shall discover exactly the 20 shipped `sdw-*` skills by default while exposing internal skills (`sdw-release` and `ws-memo`) only when `INSTALL_INTERNAL_SKILLS=1` is set.

## Invariants & Edge Cases

- Producers (AC1, AC2, AC3, AC4): `skills/*/SKILL.md` are the canonical sources for the 20 shipped skills; `.agents/skills/sdw-release/SKILL.md` is repository-owned harness documentation; `.agents/skills/ws-memo/SKILL.md` is externally managed by `spec-memo`; root `package.json` is the single project identifier (`name: "spec-driven-workflow"`) and metadata owner; `skills/sdw-rules/references/skill_source_of_truth.md` owns the documented conformance matrix.
- Consumers (AC2, AC3, AC5, AC6): `npx skills` (`vercel-labs/skills`), `scripts/verify_skills.cjs`, `skills/sdw-doctor/scripts/sdw_doctor.cjs`, `skills/sdw-rules/scripts/sdw_rules.cjs`, `skills/sdw-router/scripts/sdw_router.cjs`, `scripts/build-site.cjs`, and `scripts/validate_evals.cjs` all consume top-level `name`, `description`, and `invocation_names` without drift.
- Ordering keys (AC1, AC2, AC5, AC6): skill discovery and verifier iterations sort directory names lexicographically (`Array.prototype.sort()`), producing deterministic pass/fail reports independent of filesystem order.
- Legacy data (AC2, AC3, AC5, AC6): existing consumer installs under `$HOME/.agents/skills/` and `{projectRoot}/.agents/skills/` continue resolving `name`, `description`, and top-level `invocation_names` unchanged; minimal test fixtures with `{}` in `package.json` (where `pkg.name !== 'spec-driven-workflow'`) stay unaffected by the upstream `package.json` identity check; `LICENSE` (`#546`) and `.agents/skills/ws-memo/SKILL.md` (`managedBy: spec-memo`) stay untouched.
- Multi-attempt and failure-after-success sequences (AC5, AC6): repeated runs of `verify_skills.cjs verify`, `sdw_doctor.cjs check`, `sdw_rules.cjs doctor`, `sdw_rules.cjs audit-skills`, and `npx --yes skills add . --list` are read-only and idempotent; editing a skill or `package.json` after a passing run immediately flips the verifier to exit `1` until repaired.
- Internal-skill contract from `#564` (AC1, AC5, AC6): `.agents/skills/sdw-release/SKILL.md` (block YAML `metadata:\n  internal: true`) and `.agents/skills/ws-memo/SKILL.md` (flow YAML `metadata: { internal: true }`) remain hidden from default `npx skills` discovery, and `verify_skills.cjs` rejects any non-duplicate `.agents/skills/*/SKILL.md` lacking `metadata.internal: true`.
- Sequencing with `#566` (AC2, AC5): `00566` lands first raising the non-`sdw-rules` `SKILL.md` line budget to `150` lines (keeping `sdw-rules` at `80`, bytes at `32,768`, and words at `4,000`); `00565` preserves the active line-budget constants in `verify_skills.cjs` and `sdw_doctor.cjs` and never resets them to `120`.
- Test-suite classification and `00434` corpus ceiling (AC5): frontmatter, `package.json` identity, and internal-skill verification are durable external product contracts that remain valid across internal rewrites, so regression checks belong inside existing `tests/sdw_packaging.test.cjs` as nested `await t.test(...)` blocks; `conformance_tests.cjs audit --check` remains at `87` top-level files (`<= 100`), `1,938` top-level `test()` calls (`<= 1,938`), and `0` unexplained candidates.

### Negative scenarios

- Removing or emptying `invocation_names` in a shipped `SKILL.md` fixture (or writing `name` that does not match its directory, or a YAML folded/literal multiline `description: >-` / `|` scalar) causes `scripts/verify_skills.cjs` and `skills/sdw-doctor/scripts/sdw_doctor.cjs` to exit `1` (AC2, AC5).
- Adding a hardcoded `version:` key to a shipped `skills/*/SKILL.md` fixture causes `scripts/verify_skills.cjs` to exit `1` (AC2, AC5).
- Clearing `author`, `repository`, `homepage`, or `bugs` in a `spec-driven-workflow` `package.json` fixture causes `scripts/verify_skills.cjs` to exit `1` (AC3, AC5).
- Adding an `.agents/skills/<name>/SKILL.md` file without `metadata.internal: true` (or stripping `metadata.internal: true` from `sdw-release` or `ws-memo`) fails `scripts/verify_skills.cjs` and leaks the internal skill into default `npx --yes skills add . --list` discovery (AC5, AC6).
- Running `npx skills init` or committing a stray root `SKILL.md` or stale `skills-lock.json` violates the documented lockfile/packaging contract (AC1, AC4).
- Adding a new top-level `test()` declaration or a new top-level `tests/*.test.cjs` file breaches the `00434` corpus ceiling (`1,938` top-level `test()` calls) and causes `node skills/sdw-run/scripts/conformance_tests.cjs audit --check` to exit `1` (AC5).

### Validation commands

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00565-us-565-chore-skills-package-audit-and-f.md`
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`
- `node skills/sdw-rules/scripts/sdw_rules.cjs audit-skills`
- `node scripts/verify_skills.cjs verify`
- `node skills/sdw-doctor/scripts/sdw_doctor.cjs check`
- `node skills/sdw-run/scripts/conformance_tests.cjs audit --check`
- `npx --yes skills add . --list`
- `INSTALL_INTERNAL_SKILLS=1 npx --yes skills add . --list`
- `npm test`

## Out of Scope

| Item | Reason |
|---|---|
| Running `npx skills init` as a metadata backfill tool | Only scaffolds new template files and risks creating stray root `SKILL.md` artifacts |
| Reopening `#546` (`LICENSE`, `keywords`, `skills.sh` audit notes) or `#564` (`sdw-release` relocation) | Both are already delivered (`#546` closed, `#564` merged on `develop` at `ad20baa3`) |
| Changing `SKILL.md` line budgets (`120` to `150`) | Owned by `#566`, which lands prior to `00565` |
| Editing `.agents/skills/ws-memo/SKILL.md` or changing any skill's runtime behavior | `ws-memo` is externally managed by `spec-memo`; this task is metadata and verifier conformance only |
| Publishing to npm, adding `package.json` `files`/`skills`, or cutting a release | SDW distributes directly from GitHub via `npx skills add` with zero runtime npm dependencies |
| Adding new top-level `tests/*.test.cjs` files or top-level `test()` calls | Top-level corpus is at the `1,938` `test()` ceiling (`00434`); nested `await t.test(...)` blocks keep counts flat |

## Assumptions & Open Questions

| Assumption | Chosen default | Rationale | Confirmed |
|---|---|---|---|
| Placement of `invocation_names` in shipped skills | Keep top-level `invocation_names` across all 20 shipped skills and enforce it in `verify_skills.cjs` and `sdw_doctor.cjs` | Minimal churn; `sdw_doctor.cjs`, `sdw_router.cjs`, `build-site.cjs`, `validate_evals.cjs`, and consumer installs already parse it at top level | Yes |
| Optional Agent Skills frontmatter fields (`license`, `compatibility`, `allowed-tools`, non-internal `metadata`) | Keep intentionally omitted on individual `SKILL.md` files and document why in `skill_source_of_truth.md` | Avoids per-skill duplication (`LICENSE` and `engines.node` live at root) and preserves harness agnosticism (`allowed-tools` is vendor-specific) | Yes |
| `package.json` identity fields vs `files`/`skills` | Populate `author`, `repository`, `homepage`, and `bugs` from verified git/repo facts; omit `files` and `skills` by design | Completes package identity metadata without claiming npm-registry or `node_modules` `skills sync` distribution | Yes |
| `skills-lock.json` adoption | Do not commit `skills-lock.json`; document that `.agents/skills/` holds repo-internal skills (`sdw-release`, `ws-memo`) so `untracked` in `npx skills list` is intentional | Upstream `.agents/skills/` entries are repo/tool-managed, not `npx skills add` installs | Yes |

## Memory Reconciliation

- Consulted: ran `node skills/sdw-memory/scripts/sdw_memory.cjs query "00565 skills frontmatter metadata package.json invocation_names" --backend auto` (returned `5 hint(s): memory-traps:1 hints` [`ship-pr-needs-gh-json-checks`], `memory-files:consult-skipped`, `spec-memo:0 hints`, `constitution:2 hints` [`.sdw/specs/constitution/area-packaging.md`], `history:2 hints` [run `00088`]).
- Fixed by this spec: n/a because none of the consulted memory hints identify a runtime trap targeted by this frontmatter and package metadata conformance task.
- Not fixed: `ship-pr-needs-gh-json-checks` (unrelated to this specification; applies to `gh >= 2.60` CLI version requirements during `sdw-ship-pr` review polling).
