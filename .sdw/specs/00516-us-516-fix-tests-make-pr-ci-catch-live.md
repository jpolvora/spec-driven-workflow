---
id: "516"
slug: 00516-us-516-fix-tests-make-pr-ci-catch-live
title: "fix(tests): Make PR CI catch live-root sdw_config check invocations before merge"
source: github
sourceIssue: 516
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/516
priority: high
type: feature
status: implemented
specDate: 2026-12-28
---
# fix(tests): Make PR CI catch live-root sdw_config check invocations before merge

**Priority:** high

**Goal:** Ensure a unit test that invokes `sdw_config.cjs check` against the live repository root config without `scmProvider: "none"` isolation fails in PR CI, not only in the unauthenticated release workflow.

**Why:** PR #514 (`00510`) removed the static guard and relies on runtime enforcement by "unauthenticated CI" (AC1). But `.github/workflows/ci.yml` sets `GITHUB_TOKEN` on the `Run unit test suite` step, so `gh` is authenticated during `npm test` in PR CI. An isolated probe confirmed `sdw_config.cjs check --root <repoRoot>` exits `0` with `GITHUB_TOKEN` present and empty `HOME`, while `.github/workflows/release.yml` runs `npm test` without `GITHUB_TOKEN` and exits `1` with `Configured SCM provider "github" CLI "gh" is not authenticated.` A new unisolated test therefore passes PR CI and fails the release workflow again (the exact fourth recurrence `00510` was meant to prevent).

**User-visible change:** PR checks fail when any `tests/*.test.cjs` file reaches `sdw_config.cjs check` on the live repo root; unauthenticated release `npm test` stays green.

**Scope:**
- Make the PR unit test job run without GitHub CLI authentication (for example remove `GITHUB_TOKEN` from the `npm test` step in `.github/workflows/ci.yml` where no test consumes it) and/or add a durable guard test in `tests/sdw_config.test.cjs` that fails if a test file invokes live-root `sdw_config.cjs check` without isolation.
- Add deterministic regression coverage proving an offending fixture fails under the PR CI environment (with `GITHUB_TOKEN` present or whatever CI env remains).
- Keep the `00434` corpus ceiling: no new top-level test file.

**Out of scope:**
- Changing `skills/sdw-config/scripts/sdw_config.cjs` authentication semantics (`scmProvider: "github"` must still fail closed when `gh` is unauthenticated).
- Adding secrets or changing release workflow publishing logic.

**Human-owned decisions:**
- Prefer the non-fragile fix: run PR `npm test` unauthenticated and/or add a guard test that scans real invocations instead of a fragile regex JS parser; keep production auth validation intact.

## Implementation Plan

### Prior Work Sweep
- PR #514 (`00510`, merged as `e7fc900d`) replaced `findLiveConfigChecks00510` with a runtime test that only verifies production `sdw_config.cjs check` fails closed using a fake unauthenticated `gh`, and converted the `00155 AC2` test to a temp root with `scmProvider: "none"`.
- `.github/workflows/ci.yml` lines 60-63 run `npm test` with `GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}`; `.github/workflows/release.yml` runs `npm test` without a token.
- Probe in isolated `/tmp` extraction: `env -i PATH=... HOME=<empty> GITHUB_TOKEN=<set> node skills/sdw-config/scripts/sdw_config.cjs check --root . --json` exits `0` (`scm_cli_authenticated_gh` passes); the same command without `GITHUB_TOKEN` exits `1` with `is not authenticated`.

### Files & Symbols
- `.github/workflows/ci.yml`: unit test step `env: GITHUB_TOKEN` (remove or gate) plus optional unauthenticated test step.
- `tests/sdw_config.test.cjs`: add guard subtest or extend the `00510 AC1/AC2/AC3` subtest with a fixture that proves an offending test fails under PR CI semantics.
- `.github/workflows/release.yml`: verify unchanged unauthenticated `npm test` step remains green.

### Steps
1. **Reproduce the PR-CI leak.**
   In an isolated copy with `GITHUB_TOKEN` set and an empty `HOME`, run a fixture test that invokes `sdw_config.cjs check --root <repoRoot>` and observe exit `0`; run without the token and observe exit `1`.
   - Done when: the leak is reproduced both ways and recorded in the issue/commit evidence.

2. **Fix PR CI isolation.**
   Run `npm test` in `.github/workflows/ci.yml` without `GITHUB_TOKEN` (or add an explicit unauthenticated job/step); if any existing test needs the token, confine the token to that test rather than the whole step. Add a deterministic guard test in `tests/sdw_config.test.cjs` that fails when a fixture invokes live-root `sdw_config.cjs check` under the PR CI environment.
   - Done when: `npm test` passes both unauthenticated and with the configured CI environment, and the offending fixture fails the guard.

3. **Validate non-regression.**
   Confirm production auth fail-closed behavior and the `00155 AC2` temp-root test remain unchanged.
   - Done when: targeted `tests/sdw_config.test.cjs` and `npm test` exit `0` in both authenticated PR-like and unauthenticated release-like environments.

### Acceptance Criteria (EARS)
- AC1: When a `tests/*.test.cjs` file invokes `sdw_config.cjs check` against the live repository root without a temp-copy `scmProvider: "none"` override, the PR CI test job shall fail before merge.
- AC2: When the PR CI unit test suite runs with `HOME` empty and no `GITHUB_TOKEN` or `GH_TOKEN`, the suite shall exit `0`.
- AC3: When an operator runs `skills/sdw-config/scripts/sdw_config.cjs check` against a repo configured with `scmProvider: "github"` and no authenticated `gh`, the validator shall continue to fail closed with a non-zero exit naming the unauthenticated CLI.
- AC4: The system shall not add any new top-level test file under `tests/` (keeps the `00434` corpus ceiling).

### Negative scenarios
- NS1: A fixture test calling `spawnSync(process.execPath, [configScript, 'check', '--root', repoRoot, '--json'])` with `GITHUB_TOKEN` present must fail PR CI under the new guard. (AC1, INV2)
- NS2: The same suite with `HOME` empty and no `GITHUB_TOKEN`/`GH_TOKEN` must still exit `0`. (AC2)
- NS3: `sdw_config.cjs check` against the live repo with unauthenticated `gh` must exit non-zero with `is not authenticated`. (AC3)

### Validation commands
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>`
- `env -i PATH="$PATH" HOME=$(mktemp -d) node --test tests/sdw_config.test.cjs`
- `env -i PATH="$PATH" HOME=$(mktemp -d) GITHUB_TOKEN=dummy node --test tests/sdw_config.test.cjs`
- `npm test`

## Invariants & Edge Cases
- INV1: `sdw_config.cjs check` production auth enforcement remains unchanged. (AC3)
- INV2: The fix works even when `GITHUB_TOKEN` is present in the PR CI environment; the guard cannot depend on the test step being unauthenticated alone. (AC1)
- INV3: Temp-root fixtures are cleaned up in `finally` blocks and leave no files in the repository. (AC2)
- INV4: No new top-level test file is created. (AC4)

## Memory Reconciliation
- **Consulted:** `sdw-config-check-live-scm-auth-in-ci` trap, PR #514 (`00510`) delivery history (`e7fc900d`).
- **Fixed by this spec:** Makes PR CI catch unisolated live-root `sdw_config.cjs check` calls before merge/release.
- **Not fixed:** Existing unauthenticated CLI fail-closed behavior in `sdw_config.cjs` stays unchanged.
