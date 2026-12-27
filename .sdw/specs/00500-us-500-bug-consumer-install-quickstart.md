---
id: "500"
slug: 00500-us-500-bug-consumer-install-quickstart
title: "bug(consumer-install): Quickstart install fails verification — skillsRoot default, missing specs index, sdw-release broken link, skills.sh audit block"
source: github
sourceIssue: 500
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/500
type: bugfix
status: implemented
specDate: 2026-12-27
---
# bug(consumer-install): Quickstart install fails verification — skillsRoot default, missing specs index, sdw-release broken link, skills.sh audit block

**Goal:** Make the README Quickstart, copied verbatim into a fresh consumer project, finish with `sdw-config check` PASS and `sdw-doctor check` PASS without manual config edits, skill removals, or undocumented flags.

**Why:** A fresh consumer install following the documented commands hit four defects in sequence: an undocumented skills.sh security audit block, `sdw-config init` writing the upstream `skillsRoot` default instead of the detected consumer path, `sdw-config init` not creating the specs index required by `sdw-doctor check`, and the repository-local `sdw-release` skill being installed by `--all` with a broken upstream-only relative link. Each required an undocumented workaround.

**User-visible change:** `npx skills add jpolvora/spec-driven-workflow --all` installs only the 19 consumer `sdw-*` skills plus `ws-memo`; `sdw-config init` produces a consumer-valid `.sdw/config.json` and `.sdw/specs/index.specs.md`; the Quickstart documents the audit bypass flag and optional per-agent links; `sdw-config check` and `sdw-doctor check` both PASS immediately after the documented steps.

**Scope:** `README.md` Quickstart and count notes; `skills/sdw-config/scripts/sdw_config.cjs` `cmdInit`; repository-local `sdw-release` discovery/location and its `AGENTS.md` autoload reference; `skills/sdw-doctor/scripts/sdw_doctor.cjs` breakage handling for non-expected skills; focused durable regression tests; site copy and generated island when claims change.

**Out of scope:** Upstream Snyk/Socket audit remediation and user config migration for existing installs.

**Human-owned decisions:** Fix Finding 1 by documenting the supported `--bypass-audit` / `--yes` escape hatch in the Quickstart rather than suppressing or contesting skills.sh findings; exclude the repository-local `sdw-release` from skills.sh consumer discovery (relocate it out of `.agents/skills/` and update `AGENTS.md`) rather than shipping it as a product skill; keep README's documented 19 `sdw-*` + `ws-memo` count aligned with what `--all` installs.

## Implementation Plan

### Prior Work Sweep

Inspected issue #500 reproduction and findings; `README.md` §Quickstart and skill counts; `skills/sdw-config/scripts/sdw_config.cjs` (`cmdInit`, `resolveSkillsRoot`, `DEFAULT_CONFIG.skillsRoot`, `DEFAULT_SCHEMA`); `skills/sdw-doctor/scripts/sdw_doctor.cjs` (`EXPECTED_SKILLS`, `checkSkillContent`, `collectRelativeLinks`); `.agents/skills/sdw-release/SKILL.md` (broken `../../../skills/sdw-rules/SKILL.md` link); `AGENTS.md` §§5 and 7; `scripts/verify_skills.cjs`; and `npx skills add --help` (`--bypass-audit`, `--yes`). Confirmed `cmdInit` writes schema-default `skillsRoot` and `.sdw/specs/` without `index.specs.md`, while `resolveSkillsRoot` already detects `.agents/skills` in consumer-local mode. Queried SDW memory: 5 hints returned (constitution general area, two history prompts, one unrelated trap); no conflicting spec or trap.

### Ordered Steps

1. **Persist detected `skillsRoot` and bootstrap the specs index in `cmdInit`.** In `skills/sdw-config/scripts/sdw_config.cjs` `cmdInit`, compute `skillsInfo = resolveSkillsRoot(...)` before writing `.sdw/config.json`, write the detected mode-relative `{projectRoot}`-token path when creating a fresh config (canonical: `{projectRoot}/skills`, consumer-local: `{projectRoot}/.agents/skills`, global as applicable), and create `.sdw/specs/index.specs.md` with the standard index headers when absent. Keep `--force` behavior and existing-file preservation intact.
   - Done when: a fresh consumer-local `sdw-config init` writes `skillsRoot: "{projectRoot}/.agents/skills"` and creates `.sdw/specs/index.specs.md`, followed by `sdw-config check` PASS.

2. **Exclude repository-local `sdw-release` from consumer install discovery.** Move `.agents/skills/sdw-release/SKILL.md` to a repository-harness path outside skills.sh discovery (for example `.sdw/harness/sdw-release/SKILL.md`), update `AGENTS.md` autoload and `/sdw-release` routing references, and keep the skill instructions-only with no scripts. Verify a fresh consumer `--all` install no longer contains `sdw-release` and therefore has no broken relative link.
   - Done when: `skills/` has 19 `sdw-*` skills, discoverable `.agents/skills/` has no `sdw-release`, and `AGENTS.md` points `/sdw-release` at the relocated file.

3. **Make `sdw-doctor check` resilient to extra non-expected skills.** In `skills/sdw-doctor/scripts/sdw_doctor.cjs`, avoid failing the install check on broken relative links in skills outside `EXPECTED_SKILLS` (report them as a warning or ignore them), while keeping the existing `EXPECTED_SKILLS` count and error gates strict; keep `specs/index.specs.md` required as today.
   - Done when: a consumer install containing an unrelated extra skill with a broken link does not fail `sdw_doctor check`, while a broken link in any expected skill still fails.

4. **Update README Quickstart and counts.** In `README.md` §Quickstart, document the skills.sh audit block and the `--yes` / `--bypass-audit` escape hatch (with a link to skills.sh findings), the `sdw-config init` outputs, and a one-line note that `--all` may also create per-agent link folders such as `.claude/skills/`; reconcile the 19 `sdw-*` + `ws-memo` count statements with what `--all` installs. Update `docs/index.html` copy to match and regenerate the skills-data island with `node scripts/build-site.cjs` (never hand-edit the island).
   - Done when: the Quickstart copy-paste sequence passes `sdw-config check` and `sdw-doctor check` without manual edits, and site tests pass.

5. **Add focused durable regression tests and run all validation.** Add top-level product regression tests in `tests/` covering `cmdInit` consumer-local `skillsRoot` and specs index creation, fresh-install `sdw-config check` + `sdw-doctor check` PASS, `sdw-release` absence from consumer discovery, and extra-skill broken-link tolerance. Run all validation commands, including site tests and constitution check.
   - Done when: every validation command exits `0` and authoring validation passes for this spec.

### Exact Files and Symbols

- `skills/sdw-config/scripts/sdw_config.cjs` (`cmdInit`, `resolveSkillsRoot`, `DEFAULT_CONFIG.skillsRoot`, `DEFAULT_SCHEMA`, `configDefaults.fillDefaults`)
- `skills/sdw-doctor/scripts/sdw_doctor.cjs` (`EXPECTED_SKILLS`, `checkSkillContent`, `collectRelativeLinks`, `checkSkillsRoot`)
- `.agents/skills/sdw-release/SKILL.md` (relocate), `AGENTS.md` §§5 and 7
- `README.md` §Quickstart and skill count lines, `docs/index.html`, `scripts/build-site.cjs`
- `tests/sdw_config.test.cjs`, `tests/sdw_doctor.test.cjs` (or existing matching test files)

### Acceptance Criteria

- AC1: When `sdw-config init` runs in a fresh consumer-local project, the system shall write `skillsRoot: "{projectRoot}/.agents/skills"` into `.sdw/config.json` and shall create `.sdw/specs/index.specs.md`.
- AC2: When the README Quickstart commands run in a fresh consumer project, the system shall pass `sdw-config check` and `sdw-doctor check` without manual config edits, specs-index creation, or skill removals.
- AC3: When `npx skills add jpolvora/spec-driven-workflow --all` installs skills into a consumer project, the system shall expose only the 19 shipped `sdw-*` skills plus `ws-memo` and shall not install the repository-local `sdw-release` skill.
- AC4: While `sdw-doctor check` validates an installed skills root, the system shall fail on broken relative links and missing skills within `EXPECTED_SKILLS`, and shall not fail on broken links in extra non-expected skills.
- AC5: The system shall document the skills.sh audit block and `--yes` / `--bypass-audit` escape hatch, the optional per-agent link folders, and the reconciled skill counts in `README.md` §Quickstart and `docs/index.html`, with the site skills-data island regenerated by `node scripts/build-site.cjs`.
- AC6: When authoring validation, product tests, site tests, `sdw_config check`, `sdw_doctor check`, `sdw_rules doctor`, `verify_skills`, and `sdw_project check` execute, the system shall pass with exit code `0`.

## Invariants & Edge Cases

- **Producers & consumers:** `cmdInit` in `sdw_config.cjs` produces `.sdw/config.json` and `.sdw/specs/index.specs.md`; `sdw-config check` consumes `skillsRoot`; `sdw-doctor check` consumes `EXPECTED_SKILLS`, skill links, and the specs index; `npx skills add --all` consumes discoverable skill directories; `scripts/build-site.cjs` produces the site skills-data island from `skills/`. (AC1/AC2/AC3/AC4/AC5)
- **Ordering keys:** `resolveSkillsRoot` precedence stays flag > `SDW_SKILLS_ROOT` > `config.json skillsRoot` > auto-detection; index creation runs only when `index.specs.md` is absent; `--force` overwrites generated files only when explicitly requested. (AC1/AC2)
- **Legacy data:** Existing consumer `.sdw/config.json` files are preserved unless `--force` is passed; canonical upstream configs keep `{projectRoot}/skills`; already-installed `sdw-release` directories are not deleted by this change. (AC1/AC3)
- **Multi-attempt and failure-after-success sequences:** Re-running `cmdInit` skips existing files idempotently; re-running `sdw-config check` and `sdw-doctor check` yields the same PASS; a repeated `--all` install does not reintroduce `sdw-release`; a failed audit bypass aborts install before any skill is written. (AC2/AC3)

### Negative scenarios

- NS1 (AC1): `cmdInit` must not write `{projectRoot}/skills` into a consumer-local project or overwrite an existing `.sdw/config.json` without `--force`.
- NS2 (AC3): `npx skills add --all` must not install `sdw-release` or report 20 `sdw-*` skills in a consumer project.
- NS3 (AC4): A broken `../../../skills/sdw-rules/SKILL.md` link in an expected skill must still fail `sdw_doctor check`.
- NS4 (AC5): A hand-edited skills-data island or stale `docs/index.html` copy must fail site tests or `sdw_project check`.
- NS5 (AC6): Any failing product test, site test, config check, doctor check, rules doctor, verify_skills, or authoring validation must block delivery.

### Validation commands

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00500-us-500-bug-consumer-install-quickstart.md`
- `npm test`
- `node skills/sdw-config/scripts/sdw_config.cjs check --root .`
- `node skills/sdw-doctor/scripts/sdw_doctor.cjs check --root .`
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`
- `node scripts/verify_skills.cjs verify`
- `node scripts/build-site.cjs`
- `node --test tests/sdw_site.test.cjs tests/sdw_site_interactions.test.cjs`
- `node skills/sdw-project/scripts/sdw_project.cjs check --root .`

## Memory Reconciliation

- Consulted: SDW memory query returned `.sdw/specs/constitution/area-general.md`, two history prompts, and trap `no-unrequested-installers` (not applicable to code/config fixes).
- Fixed by this spec: n/a because this is a newly imported bug issue.
- Not fixed: the upstream skills.sh Snyk/Socket security findings themselves; this spec documents the supported bypass escape hatch only.
