---
id: "510"
slug: 00510-us-510-fix-tests-guard-unit-tests-from
title: "fix(tests): Guard unit tests from calling sdw-config check against live scmProvider github/ado"
source: github
sourceIssue: 510
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/510
priority: high
type: feature
status: implemented
specDate: 2026-12-28
---
# fix(tests): Guard unit tests from calling sdw-config check against live scmProvider github/ado

**Priority:** high

**Goal:** Add a deterministic product-test guard that fails when any unit test calls `sdw_config.cjs check` directly against the repository root `.sdw/config.json` (which sets `scmProvider: "github"`), preventing a fourth recurrence of unauthenticated `release.yml` CI failures.

**Why:** Three separate releases (`v0.20.1` / `00224`, `v0.22.1` / `00377`, and `v0.26.0` / `00504` `release.yml` CI run) passed PR checks locally and on `develop` yet failed `.github/workflows/release.yml` with `"Configured SCM provider \"github\" CLI \"gh\" is not authenticated."` because unit tests ran `sdw_config.cjs check --root <repoRoot>` directly against live `.sdw/config.json` instead of a temp copy with `scmProvider: "none"`.

**User-visible change:** `npm test` catches any new test that invokes `sdw_config.cjs check` directly on `<repoRoot>` without copying `.sdw/` to a temp root with `scmProvider: "none"`, keeping unauthenticated CI and release workflows deterministic.

**Scope:**
- Audit `tests/*.test.cjs` for direct `sdw_config.cjs check --root <repoRoot>` invocations.
- Add a focused durable regression check inside an existing test file (respecting the `00434` corpus ceiling; no new top-level test file) that fails if a test file invokes `sdw_config.cjs check` directly against the repo root config without `scmProvider: "none"` isolation (or without a documented allowlist).
- Convert any offending test found by the audit to the temp-root `scmProvider: "none"` pattern from `tests/sdw_fault_injection.test.cjs` lines 1418–1445.

**Out of scope:**
- Modifying `skills/sdw-config/scripts/sdw_config.cjs` authentication validation semantics (`scm_cli_authenticated_gh` must continue to fail closed when `scmProvider` is `"github"`).
- Adding secrets or `gh auth` tokens to `.github/workflows/release.yml`.

**Human-owned decisions:**
- Enforce test isolation via the established temp-root `scmProvider: "none"` copy pattern rather than skipping SCM auth checks in `sdw-config check`.

## Implementation Plan

### Prior Work Sweep
- Prior deliveries `00224` (`v0.20.1`), `00377` (`v0.22.1`), and `00504` (`v0.26.0`, fixed in `v0.26.1` PR #509) each fixed single unisolated `sdw_config.cjs check` calls in unit tests after `release.yml` failed unauthenticated.
- Reference isolation pattern already lives in `tests/sdw_fault_injection.test.cjs` (lines 1418–1445): copy `config.schema.json` and `directory-structure.md` into `fs.mkdtempSync`, write `config.json` with `scmProvider: "none"`, invoke `sdw_config.cjs check --root tmpRoot`, and remove `tmpRoot` in `finally`.
- Top-level test corpus currently has 87 `tests/*.test.cjs` files (under the `00434` ceiling of 100 files / 1,938 `test()` calls); adding the guard inside `tests/sdw_config.test.cjs` adds zero new top-level files.

### Files & Symbols
- `tests/sdw_config.test.cjs` (add the static guard subtest alongside existing `sdw-config check` tests; no new top-level test file).
- Any `tests/*.test.cjs` flagged by auditing direct `sdw_config.cjs check` calls against `repoRoot` / `process.cwd()` / `__dirname/..`.

### Steps
1. **Audit existing tests for live `sdw_config.cjs check` calls.**
   Scan `tests/*.test.cjs` for invocations passing the repository root (`repoRoot`, `REPO_ROOT`, `process.cwd()`) to `sdw_config.cjs check` without overriding `scmProvider` to `"none"`.
   - Done when: every call site is listed and classified as isolated (`scmProvider: "none"` temp root) or offending.

2. **Convert any offending call sites to temp-root `scmProvider: "none"` copies.**
   Mirror the pattern in `tests/sdw_fault_injection.test.cjs` (`fs.mkdtempSync`, copy `config.schema.json` and `directory-structure.md`, write `config.json` with `scmProvider: "none"`, clean up in `finally`).
   - Done when: zero offending call sites remain.

3. **Add a durable static guard test in `tests/sdw_config.test.cjs`.**
   Verify all `tests/*.test.cjs` files pass the live-config isolation check, and include negative fixture assertions proving direct `sdw_config.cjs check --root repoRoot` patterns are rejected.
   - Done when: `env -i PATH="$PATH" HOME=<empty> node --test tests/sdw_config.test.cjs` passes.

### Acceptance Criteria (EARS)
- AC1: When `tests/sdw_config.test.cjs` runs, the bounded static guard shall fail on direct or common live-root `sdw_config.cjs check` invocations in `tests/*.test.cjs` (direct CLI `--root`, `cmdCheck`, variable/path aliases, helpers, `check` aliases, multi-line roots, spread flags, implicit-cwd calls, and template-literal `--root`), while arbitrary JS indirection/obfuscation is out of scope for regex scanning and enforced at runtime by unauthenticated CI (`npm test` without `gh auth`).
- AC2: When tests run under an unauthenticated environment (`HOME=<empty>`, no `GITHUB_TOKEN`/`GH_TOKEN`), the `sdw_config.cjs check` test suite shall exit `0`.
- AC3: When an operator runs `skills/sdw-config/scripts/sdw_config.cjs check` directly against a repo with `scmProvider: "github"` and no `gh auth`, the validator shall fail closed with a non-zero exit code.

## Invariants & Edge Cases
- INV1: `sdw_config.cjs check` production auth enforcement remains unchanged (AC3).
- INV2: No new top-level test file is created, keeping the suite within the `00434` corpus ceiling of 100 files (AC1, AC2).
- INV3: Temp-root fixture directories created by converted tests are always cleaned up in `finally` blocks (AC2).

### Negative scenarios
- NS1: A fixture snippet calling `spawnSync(process.execPath, [configScript, 'check', '--root', repoRoot, '--json'])` must be flagged by the guard (AC1).
- NS2: A fixture snippet calling `sdw_config.cjs check --root tmpRoot` after setting `configForCheck.scmProvider = 'none'` must pass the guard (AC1, AC2).

### Validation commands
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00510-us-510-fix-tests-guard-unit-tests-from.md`
- `env -i PATH="$PATH" HOME=$(mktemp -d) node --test tests/sdw_config.test.cjs`

## Memory Reconciliation
- Consulted: `sdw-memory` query surfaced trap `sdw-config-check-live-scm-auth-in-ci` (ws-memo vault), `constitution/area-general.md`, and `tests/sdw_fault_injection.test.cjs` lines 1418–1445.
- Fixed by this spec: Closes the recurrence gap where new unit tests invoke `sdw_config.cjs check` against the live repository config (`scmProvider: "github"`).
- Not fixed: n/a because operator auth enforcement in `sdw_config.cjs` is intentionally unchanged.
