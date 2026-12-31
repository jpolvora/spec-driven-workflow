---
id: "564"
slug: 00564-us-564-chore-sdw-release-relocate-sdw-r
title: "chore(sdw-release): relocate sdw-release to .agents/skills/sdw-release/ with metadata.internal: true"
source: github
sourceIssue: 564
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/564
type: task
status: implemented
specDate: 2026-12-30
---
# chore(sdw-release): relocate sdw-release to .agents/skills/sdw-release/ with metadata.internal: true

Goal: Move the repository-only `sdw-release` skill back to the standard `.agents/skills/sdw-release/SKILL.md` location using `metadata.internal: true` (matching `.agents/skills/ws-memo/SKILL.md`) so local agent harnesses discover it natively while `npx skills` excludes it from default consumer discovery.

Why: Spec `00500` moved `sdw-release` to `.sdw/harness/sdw-release/SKILL.md` to prevent `npx skills add --all` from installing it into consumer projects. `vercel-labs/skills` natively supports `metadata.internal: true` in `SKILL.md` frontmatter (already used by `.agents/skills/ws-memo/SKILL.md`), hiding internal skills from default discovery and `--all` installs unless `INSTALL_INTERNAL_SKILLS=1` is explicitly set.

User-visible change: `sdw-release` lives at `.agents/skills/sdw-release/SKILL.md` with `metadata.internal: true`, `.sdw/harness/` is removed, `AGENTS.md` points `/sdw-release` to `@.agents/skills/sdw-release/SKILL.md`, and `npx skills add . --list` still lists only the 20 shipped `sdw-*` skills (excluding `sdw-release` and `ws-memo`).

Scope: Relocate `.sdw/harness/sdw-release/SKILL.md` to `.agents/skills/sdw-release/SKILL.md` with `metadata.internal: true`, remove empty `.sdw/harness/`, update `AGENTS.md` autoload and routing references, update the `00500 AC3/NS2` test and `listDiscoverableSkills00500` helper in `tests/sdw_config.test.cjs` (keeping zero new top-level files or `test()` calls under the `00434` ceiling), and verify default vs `INSTALL_INTERNAL_SKILLS=1` `npx skills` discovery.

Out of scope: Modifying shipped product packages, `ws-memo`, or `sdw-doctor` behavior.

Human-owned decisions: Use `metadata.internal: true` in `.agents/skills/sdw-release/SKILL.md` rather than keeping `.sdw/harness/`; keep `.agents/skills/ws-memo/SKILL.md` untouched (it already carries `metadata: { internal: true }`).

## Implementation Plan

### Prior Work Sweep

- Audited `.sdw/harness/sdw-release/SKILL.md` (lines 1–61): YAML frontmatter (lines 1–7) defines `name`, `description`, and `invocation_names` without a `metadata` field; line 13 describes the skill as development-harness content under `.sdw/harness/`; line 15 links to `../../../skills/sdw-rules/SKILL.md` (depth 3, identical to `.agents/skills/sdw-release/SKILL.md`, so the relative link resolves to `skills/sdw-rules/SKILL.md` after relocation). `.sdw/harness/` contains only `sdw-release/SKILL.md`.
- Audited `.agents/skills/`: currently contains only `ws-memo/`. `.agents/skills/ws-memo/SKILL.md` (lines 1–17) declares `metadata: { internal: true }` on line 16 using YAML flow syntax.
- Audited `AGENTS.md`: §5.7 (lines 118–119) and §6 (line 141) hold the only three active references to `@.sdw/harness/sdw-release/SKILL.md` in `AGENTS.md` and across active non-spec, non-state, non-changelog repository files.
- Audited `tests/sdw_config.test.cjs`:
  - `copyConsumerSkills00500` (lines 936–955) mirrors consumer skill fixtures for `00500 AC2` (line 1069); `listDiscoverableSkills00500` (lines 956–962) currently returns every subdirectory with a `SKILL.md` without filtering out `metadata.internal: true`.
  - `00500 AC3/NS2` (lines 1102–1125) currently asserts `repoAgentsSkills.includes('ws-memo')` (line 1109), `discoveredAll` equals `[...expectedSorted, 'ws-memo'].sort()` (line 1116), and `AGENTS.md` does not reference `.agents/skills/sdw-release/SKILL.md` (line 1119). When `listDiscoverableSkills00500` filters out both block and flow YAML `metadata.internal: true`, both `ws-memo` and `sdw-release` are excluded from default consumer discovery so `discoveredAll` equals the 20 shipped `sdw-*` skills (`expectedSorted`), while explicit assertions verify both `.agents/skills/sdw-release/SKILL.md` and `.agents/skills/ws-memo/SKILL.md` exist and declare `metadata.internal: true`.
  - `00561` subtests (lines 1564, 1576) assert `.sdw/harness` does not leak into `DEFAULT_DIRECTORY_STRUCTURE` or `sdw-config init` output; they remain valid and untouched.
- Verified `npx skills` discovery empirically: `npx --yes skills add . --list` currently finds 20 skills (the 20 shipped `sdw-*` skills; `ws-memo` is hidden via flow YAML `metadata: { internal: true }`), while `INSTALL_INTERNAL_SKILLS=1 npx --yes skills add . --list` finds 21 skills (adding `ws-memo`, and 22 once `sdw-release` is relocated with `metadata.internal: true`).
- Audited the `00434` top-level test corpus via `node skills/sdw-run/scripts/conformance_tests.cjs audit --check`: currently `87` files (ceiling `100`), `1,938` top-level `test()` calls (ceiling `1,938`), and `0` unexplained candidates. Updating the existing nested `00500 AC3/NS2` subtest keeps `87` files and `1,938` `test()` calls unchanged.

### Steps

1. Relocate `.sdw/harness/sdw-release/SKILL.md` to `.agents/skills/sdw-release/SKILL.md`, add `metadata.internal: true` in its YAML frontmatter (lines 1–7), update the location prose on line 13 to describe `.agents/skills/sdw-release/` with `metadata.internal: true` (keeping the relative `../../../skills/sdw-rules/SKILL.md` link on line 15 intact), and remove `.sdw/harness/sdw-release/SKILL.md` and the empty `.sdw/harness/` directory.
   Done when: `.agents/skills/sdw-release/SKILL.md` exists with YAML frontmatter declaring `metadata.internal: true`, its relative `../../../skills/sdw-rules/SKILL.md` link resolves to `skills/sdw-rules/SKILL.md`, `.sdw/harness/` no longer exists on disk, and `.agents/skills/ws-memo/SKILL.md` is unchanged.
2. Update `AGENTS.md` §5.7 (lines 118–119) and §6 (line 141) to replace `@.sdw/harness/sdw-release/SKILL.md` with `@.agents/skills/sdw-release/SKILL.md`.
   Done when: `AGENTS.md` contains zero references to `.sdw/harness/sdw-release/SKILL.md`, references `@.agents/skills/sdw-release/SKILL.md` in §5.7 and §6, and every `sdw-release/SKILL.md` reference in `AGENTS.md` resolves on disk.
3. Update `listDiscoverableSkills00500` (lines 956–962) and the `00500 AC3/NS2` subtest (lines 1102–1125) in `tests/sdw_config.test.cjs` so default consumer discovery parses YAML frontmatter and excludes skills declaring `metadata.internal: true` in either block YAML (`metadata:\n  internal: true`) or flow YAML (`metadata: { internal: true }`), and update the assertions so:
   - `discoveredAll` equals `expectedSorted` (exactly the 20 shipped `sdw-*` skills, excluding both `sdw-release` and `ws-memo` from default discovery);
   - `.agents/skills/sdw-release/SKILL.md` and `.agents/skills/ws-memo/SKILL.md` both exist and declare `metadata.internal: true` (and appear when internal skills are included);
   - `.sdw/harness/sdw-release/SKILL.md` and `.sdw/harness/` do not exist;
   - `AGENTS.md` has zero references to `.sdw/harness/sdw-release/SKILL.md` and every `sdw-release/SKILL.md` reference resolves to `.agents/skills/sdw-release/SKILL.md`.
   Keep `copyConsumerSkills00500` (lines 936–955) aligned with default consumer discovery (skipping `metadata.internal: true` when mirroring `npx skills add --all` in `00500 AC2`) and add zero new top-level files or top-level `test()` calls.
   Done when: `node --test tests/sdw_config.test.cjs`, `node skills/sdw-run/scripts/conformance_tests.cjs audit --check` (`87` files / `1,938` `test()` calls), `node scripts/verify_skills.cjs verify`, `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`, `npx --yes skills add . --list` (20 `sdw-*` skills), and `INSTALL_INTERNAL_SKILLS=1 npx --yes skills add . --list` (22 skills including `sdw-release` and `ws-memo`) all pass.

### Exact files and symbols

- `.sdw/harness/sdw-release/SKILL.md` (lines 1–61): removed; empty `.sdw/harness/` directory removed.
- `.agents/skills/sdw-release/SKILL.md` (new file moved from `.sdw/harness/sdw-release/SKILL.md`):
  - YAML frontmatter (lines 1–7): add `metadata:\n  internal: true` (or `metadata: { internal: true }`).
  - Location prose (line 13): update `.sdw/harness/` wording to `.agents/skills/sdw-release/` with `metadata.internal: true`.
  - Rules link (line 15): keep `[sdw-rules](../../../skills/sdw-rules/SKILL.md)` verified at depth 3.
- `.agents/skills/ws-memo/SKILL.md` (lines 1–17, read-only): verified unchanged; line 16 `metadata: { internal: true }` exercises flow YAML filtering.
- `AGENTS.md`:
  - §5.7 `Autoload release skill` (lines 118–119): update `@.sdw/harness/sdw-release/SKILL.md` to `@.agents/skills/sdw-release/SKILL.md`.
  - §6 `SDW Router Autoload` (line 141): update `@.sdw/harness/sdw-release/SKILL.md` to `@.agents/skills/sdw-release/SKILL.md`.
- `tests/sdw_config.test.cjs` (durable product suite, existing top-level `test()` block starting at line 16):
  - `copyConsumerSkills00500` (lines 936–955): exclude `metadata.internal: true` entries when mirroring default `npx skills add --all` consumer discovery.
  - `listDiscoverableSkills00500` (lines 956–962): add frontmatter `metadata.internal: true` filtering supporting both block and flow YAML, with an opt-in option to include internal skills.
  - `00500 AC3/NS2` nested `await t.test(...)` subtest (lines 1102–1125): assert 20 shipped `sdw-*` skills in `discoveredAll`, both `.agents/skills/sdw-release/SKILL.md` and `.agents/skills/ws-memo/SKILL.md` present with `metadata.internal: true`, `.sdw/harness/` absent, and `AGENTS.md` pointers updated to `.agents/skills/sdw-release/SKILL.md`.

## Acceptance Criteria

- AC1: The system shall locate the repository-only `sdw-release` skill at `.agents/skills/sdw-release/SKILL.md` with YAML frontmatter declaring `metadata.internal: true` (preserving its valid relative `../../../skills/sdw-rules/SKILL.md` link and updated location prose), and remove `.sdw/harness/sdw-release/SKILL.md` along with the empty `.sdw/harness/` directory.
- AC2: When `npx skills` discovers skills from the repository root, the system shall exclude `.agents/skills/sdw-release/SKILL.md` from default consumer discovery (`npx --yes skills add . --list` lists only the 20 shipped `sdw-*` skills) while allowing discovery when `INSTALL_INTERNAL_SKILLS=1` is set.
- AC3: When `AGENTS.md` documents `/sdw-release` autoload (§5.7) and routing (§6), the system shall reference `@.agents/skills/sdw-release/SKILL.md` and contain zero references to `.sdw/harness/sdw-release/SKILL.md`.
- AC4: The system shall verify the `.agents/skills/sdw-release/SKILL.md` relocation, `metadata.internal: true` filtering (block and flow YAML), `.sdw/harness/` removal, and `AGENTS.md` pointers inside the existing `00500 AC3/NS2` subtest in `tests/sdw_config.test.cjs` while keeping `conformance_tests.cjs audit --check` at 87 files and 1,938 `test()` calls.

## Invariants & Edge Cases

- Producers (AC1, AC3): `.agents/skills/sdw-release/SKILL.md` is authored manually as a repository-only skill; `AGENTS.md` (§5.7 and §6) is the sole owner of its autoload and routing pointers.
- Consumers (AC1, AC2, AC4): `npx skills` (`vercel-labs/skills`) scans `skills/` and `.agents/skills/*`, skipping entries whose frontmatter declares `metadata.internal: true` (whether block YAML `metadata:\n  internal: true` or flow YAML `metadata: { internal: true }`) unless `INSTALL_INTERNAL_SKILLS=1` is set; local agent harnesses discover `.agents/skills/sdw-release/SKILL.md` directly; `listDiscoverableSkills00500` in `tests/sdw_config.test.cjs` mirrors that exclusion rule deterministically.
- Ordering keys (AC2, AC4): n/a because directory discovery returns skill name sets sorted lexicographically (`Array.prototype.sort()`) with no timestamp or mtime ordering.
- Legacy data (AC1, AC2, AC4): `.sdw/harness/sdw-release/SKILL.md` and `.sdw/harness/` are removed cleanly with no duplicate copy left behind; `.agents/skills/ws-memo/SKILL.md` already declares flow YAML `metadata: { internal: true }` (line 16) and stays untouched, so `listDiscoverableSkills00500` excludes both `ws-memo` and `sdw-release` from default `repoAgentsSkills` and `discoveredAll` equals the 20 shipped `sdw-*` skills while the `00500 AC3/NS2` subtest explicitly verifies both internal skills exist and declare `metadata.internal: true`.
- Multi-attempt and failure-after-success sequences (AC2, AC4): repeated `npx --yes skills add . --list` invocations deterministically return the same 20 shipped `sdw-*` skills (and 22 skills with `INSTALL_INTERNAL_SKILLS=1`), and repeated `node --test tests/sdw_config.test.cjs` runs stay idempotent without mutating tracked repository files.
- Test-suite classification and `00434` corpus ceiling (AC4): The `00500 AC3/NS2` subtest verifies a durable external consumer-discovery contract that survives internal rewrites, so it remains in the top-level product validation suite `tests/sdw_config.test.cjs` as an updated existing nested `await t.test(...)` block; audit counts stay unchanged at `87` top-level files (`<= 100`) and `1,938` top-level `test()` calls (`<= 1,938`) with `0` unexplained legacy candidates.

### Negative scenarios

- Removing `metadata.internal: true` from `.agents/skills/sdw-release/SKILL.md` (or writing a malformed/false value such as `internal: false`) causes `listDiscoverableSkills00500` to surface `sdw-release`, fails the `00500 AC3/NS2` contract test in `tests/sdw_config.test.cjs`, and exposes `sdw-release` in default `npx --yes skills add . --list` discovery (AC1, AC2, AC4).
- Failing to recognize flow YAML `metadata: { internal: true }` (as used in `.agents/skills/ws-memo/SKILL.md`) causes `listDiscoverableSkills00500` to leak `ws-memo` into default consumer discovery and fails the `discoveredAll === expectedSorted` assertion in `00500 AC3/NS2` (AC2, AC4).
- Leaving a stale `.sdw/harness/sdw-release/SKILL.md` file or empty `.sdw/harness/` directory on disk, or leaving any stale `.sdw/harness/sdw-release/SKILL.md` reference in `AGENTS.md`, fails the `00500 AC3/NS2` relocation and pointer checks (AC1, AC3, AC4).
- Adding a new top-level `test()` declaration or a new top-level `tests/*.test.cjs` file breaches the `00434` corpus ceiling (`1,938` top-level `test()` calls) and causes `node skills/sdw-run/scripts/conformance_tests.cjs audit --check` to exit non-zero (AC4).

### Validation commands

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00564-us-564-chore-sdw-release-relocate-sdw-r.md`
- `node --test tests/sdw_config.test.cjs`
- `node skills/sdw-run/scripts/conformance_tests.cjs audit --check`
- `node scripts/verify_skills.cjs verify`
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`
- `npx --yes skills add . --list`
- `INSTALL_INTERNAL_SKILLS=1 npx --yes skills add . --list`

## Out of Scope

| Item | Reason |
|---|---|
| Modifying shipped product skills under `skills/` or site catalog data (`docs/index.html`) | `sdw-release` is repository-only harness content and not a shipped product skill |
| Modifying `.agents/skills/ws-memo/SKILL.md` | Already carries `metadata: { internal: true }` and is owned by `spec-memo` |
| Changing `sdw-doctor` behavior or `EXPECTED_SKILLS` | Consumer doctor contract from spec `00500` already expects the 20 shipped `sdw-*` skills |
| Adding new top-level test files or top-level `test()` calls | Top-level corpus is at the `1,938` `test()` ceiling (`00434`); updating the existing `00500 AC3/NS2` subtest keeps counts flat |

## Assumptions & Open Questions

| Assumption | Chosen default | Rationale | Confirmed |
|---|---|---|---|
| Consumer exclusion mechanism for `sdw-release` | Relocate to `.agents/skills/sdw-release/SKILL.md` with `metadata.internal: true` and remove `.sdw/harness/` | Native `vercel-labs/skills` support hides internal skills from default discovery and `--all` installs unless `INSTALL_INTERNAL_SKILLS=1` is set while restoring standard local harness discovery | Yes |
| `00500 AC3/NS2` discovery assertion with `ws-memo` | Filter both block and flow YAML `metadata.internal: true` in `listDiscoverableSkills00500`, assert `discoveredAll` equals the 20 shipped `sdw-*` skills, and separately assert both `sdw-release` and `ws-memo` exist with `metadata.internal: true` | Matches actual `npx --yes skills add . --list` behavior (20 skills) and exercises flow YAML `metadata: { internal: true }` in `.agents/skills/ws-memo/SKILL.md` without modifying `ws-memo` | Yes |

## Memory Reconciliation

- Consulted: ran `node skills/sdw-memory/scripts/sdw_memory.cjs query "00564 sdw-release metadata internal .agents/skills" --backend auto` (returned `5 hint(s): memory-traps:1 hints` [`ship-pr-needs-gh-json-checks`], `memory-files:consult-skipped`, `spec-memo:0 hints`, `constitution:2 hints` [`.sdw/specs/constitution/area-general.md`], `history:2 hints` [runs `00093` and `00101`]).
- Fixed by this spec: n/a because none of the consulted memory hints relate to relocating `sdw-release` or `metadata.internal: true` discovery.
- Not fixed: `ship-pr-needs-gh-json-checks` (unrelated to this specification; applies to `gh >= 2.60` CLI version requirements during `sdw-ship-pr` review polling).
