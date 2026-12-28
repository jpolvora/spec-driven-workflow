---
id: "521"
slug: 00521-us-521-fix-tests-close-derived-root-and
title: "fix(tests): Close derived-root and fail-closed gaps in the 00516 live-root guard"
source: github
sourceIssue: 521
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/521
priority: mid
type: feature
status: implemented
specDate: 2026-12-28
---
# fix(tests): Close derived-root and fail-closed gaps in the 00516 live-root guard

**Priority:** mid

**Goal:** Make the `tests/sdw_config.test.cjs` live-root guard catch `sdw_config.cjs check` invocations whose repository-root argument is a derived alias (for example `path.dirname(__dirname)`) and prevent unisolated live-root fixtures from passing both the static guard and unauthenticated PR CI.

**Why:** PR #520 (`00516`, merged as `1cbce8aa`) added `findLiveRootConfigChecks00516` and removed `GITHUB_TOKEN` from the PR CI `npm test` step. The scanner only recognizes bare live-root tokens (`repoRoot`/`REPO_ROOT`, `..`, `.`, and `path.resolve/join(__dirname, '..')` variables), and its runtime fallback assumes an offending test expects `sdw_config.cjs check` to succeed. Probe in isolated `/tmp`: a top-level `tests/zz-probe-00516-derived.test.cjs` using `const here = path.dirname(__dirname); spawnSync(process.execPath, [configScript, 'check', '--root', here, '--json'], { cwd: here })` that expects the unauthenticated non-zero exit passed `node --test tests/sdw_config.test.cjs` (204/204) and passed unauthenticated PR-CI conditions, while still invoking `sdw_config.cjs check` against the live repo root without a temp `scmProvider: "none"` copy (violating `00516` AC1).

**User-visible change:** A test that derives the live repository root through common `__dirname` helpers or alias variables is flagged by the guard even when the test expects the check to fail or ignores its exit code; temp-root `scmProvider: "none"` tests and documented allowlist regions stay green.

**Scope:**
- Extend `findLiveRootConfigChecks00516` in `tests/sdw_config.test.cjs` to track derived live-root variables transitively (`path.dirname(__dirname)`, `path.resolve/join(__dirname, '..')`, aliases of live-root variables) and match `--root <derived expr>` as well as `cmdCheck({ root })`.
- Add regression fixtures inside the existing guard subtest proving the derived-root `spawnSync` and `cmdCheck` forms are flagged and temp-root `none` copies still pass.
- Keep the fix bounded and deterministic; no full JavaScript parser.

**Out of scope:**
- Changing `skills/sdw-config/scripts/sdw_config.cjs` authentication semantics (AC3 fails closed unchanged).
- Restoring `GITHUB_TOKEN` to `.github/workflows/ci.yml` or changing `.github/workflows/release.yml`.
- Adding new top-level test files under `tests/` (keeps the `00434` corpus ceiling).

**Human-owned decisions:**
- Keep the unauthenticated PR CI runtime enforcement and harden the bounded static guard for derived live-root aliases instead of attempting to parse arbitrary JavaScript.
- Preserve the existing `00510`/`00516` allowlist regions for deliberate fail-closed probes.

## Implementation Plan

### Prior Work Sweep
- PR #520 added `findLiveRootConfigChecks00516` in `tests/sdw_config.test.cjs` and removed `GITHUB_TOKEN` from `.github/workflows/ci.yml` `Run unit test suite`.
- Current guard `isLiveToken00516` matches only `liveVars00516` (from `path.resolve/join(__dirname, '..')`), `^(repoRoot|REPO_ROOT)`, `..`, `.`; it misses `const here = path.dirname(__dirname)` and transitive aliases.
- Probe in `/tmp` extraction of merge `1cbce8aa`: fixture above passed unauthenticated `node --test tests/sdw_config.test.cjs` (204 pass) and passed standalone (`FIXTURE_TOPLVL_RC=0`), showing AC1 false negative.

### Files & Symbols
- `tests/sdw_config.test.cjs`: `findLiveRootConfigChecks00516` / `isLiveToken00516` (extend alias resolution), `00516-GUARD` subtest fixtures.
- `.github/workflows/ci.yml`: no change required; confirm `Run unit test suite` still has no `GITHUB_TOKEN`/`GH_TOKEN`.

### Steps
1. **Extend derived live-root alias tracking.**
   In `findLiveRootConfigChecks00516`, collect live-root variables from `path.dirname(__dirname)`, `path.dirname(path.dirname(__filename))`, nested `path.resolve/join(__dirname, '..')`, and transitive simple alias assignments; accept these identifiers and direct derived expressions in `--root`/`--root=` and `cmdCheck({ root })` matching.
   - Done when: offender fixtures with derived roots are flagged and existing temp-root fixtures remain clean.

2. **Add regression fixtures and validate both CI modes.**
   Extend the `00516-GUARD` subtest with `NS1`/`NS2` fixtures for `const here = path.dirname(__dirname)` via `spawnSync --root` and `cmdCheck({ root })`; run the unauthenticated and `GITHUB_TOKEN=dummy` validation commands.
   - Done when: all fixtures pass/fail as expected and `tests/sdw_config.test.cjs` exits `0`.

### Acceptance Criteria (EARS)
- AC1: When a `tests/*.test.cjs` file invokes `sdw_config.cjs check` against the live repository root using a derived root alias such as `path.dirname(__dirname)`, the `00516` guard shall flag it and fail the corpus assertion.
- AC2: When the guard resolves a live-root variable through simple alias or `path.*(__dirname)` assignment chains, the guard shall treat both `spawnSync` `--root` arguments and `cmdCheck({ root })` calls as live-root unless isolated by a temp `scmProvider: "none"` copy or documented allowlist region.
- AC3: When the corpus contains only temp-root `scmProvider: "none"` checks and documented allowlist regions, the system shall exit `0` for `node --test tests/sdw_config.test.cjs`.
- AC4: The system shall not add any new top-level test file under `tests/` (keeps the `00434` corpus ceiling).

### Negative scenarios
- NS1: `const here = path.dirname(__dirname); spawnSync(process.execPath, [configScript, 'check', '--root', here, '--json'])` must be flagged by the guard. (AC1, AC2)
- NS2: `const here = path.dirname(__dirname); sdwConfig.cmdCheck({ root: here })` must be flagged by the guard. (AC2)
- NS3: A temp-root check with `scmProvider: 'none'` using a `tmpDir` variable must pass the guard. (AC3)
- NS4: Removing `GITHUB_TOKEN` from `.github/workflows/ci.yml` must remain intact while `release.yml` stays unauthenticated. (AC3)

### Validation commands
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>`
- `env -i PATH="$PATH" HOME=$(mktemp -d) node --test tests/sdw_config.test.cjs`
- `env -i PATH="$PATH" HOME=$(mktemp -d) GITHUB_TOKEN=dummy node --test tests/sdw_config.test.cjs`
- `npm test`

## Invariants & Edge Cases
- INV1: `sdw_config.cjs` production auth enforcement stays unchanged. (AC3)
- INV2: The guard must not flag temp copies that set `scmProvider: "none"`. (AC3)
- INV3: Documented `00510`/`00516` fail-closed allowlist regions stay exempt. (AC2, AC3)
- INV4: Guard matching stays deterministic string scanning with no new dependencies or top-level test files. (AC4)

## Memory Reconciliation
- **Consulted:** PR #520 (`00516`, `1cbce8aa`), PR #514 (`00510`, `e7fc900d`), and `sdw-config-check-live-scm-auth-in-ci` trap.
- **Fixed by this spec:** Extends `findLiveRootConfigChecks00516` to track `path.dirname(__dirname)`, `path.dirname(path.dirname(__filename))`, and simple alias chains deterministically.
- **Not fixed:** Does not build a full JS AST parser; unauthenticated PR CI remains the runtime backstop.
