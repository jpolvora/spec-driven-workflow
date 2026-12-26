---
id: "406"
slug: 00406-us-406-add-2-tier-harness-testing-split
title: "Add 2-tier harness testing split with a central pinHarness helper"
source: github
sourceIssue: 406
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/406
type: feature
status: implemented
specDate: 2026-12-26
---
# Add 2-tier harness testing split with a central pinHarness helper

**Goal:** Keep `npm test` 100% deterministic across every agent harness (Antigravity, OpenCode, Cursor, Claude Code, and GitHub Actions CI) by separating deterministic harness-contract tests from opt-in live harness-integration tests, backed by a central `pinHarness(env, adapter)` test helper.

**Why:** Unit/contract tests currently leak host environment state (`ANTIGRAVITY_*` env vars, installed `agy`/`opencode` binaries, or `~/.gemini/` markers) into `detectHarness()`. For example, `tests/sdw_llm_profiles.test.cjs` failed 3 tests locally when run from Antigravity even with `env -i` and `OPENCODE=1`, forcing manual fixture edits to unblock unrelated PR #405.

**User-visible change:** Running `npm test` produces the same pass/fail result regardless of which agent harness or local CLI installation launches it. Live CLI tests run only when their target binary/auth is present (skipping cleanly otherwise) or behind an explicit opt-in flag (`SDW_HARNESS_LIVE=<adapter>`).

**Scope:** Add a small shared test helper (`pinHarness(env, adapter)` / `isHarnessCliAvailable(adapter)`), migrate harness-sensitive contract tests under `tests/` to pin their target harness explicitly, and mark live external-CLI tests so they skip cleanly when the target harness is absent or disabled.

**Out of scope:** Altering production detection precedence, removing any existing adapter, or requiring external paid API keys in default CI.

**Human-owned decisions:** Confirm whether live harness-integration tests should run automatically when the binary is installed or strictly behind `SDW_HARNESS_LIVE=<adapter>` (recommended: opt-in or skip-when-absent).

## Implementation Plan

### Ordered Steps

1. Audit `tests/*.test.cjs` for tests that call `detectHarness`, `sdw-config check`, `sdw-run`, or external CLIs (`opencode`, `agy`, `dsh`) without explicitly pinning `harness.adapter` or clearing host harness env markers.
   - Done when: every host-sensitive test file is classified as Tier 1 (deterministic contract) or Tier 2 (live CLI integration).

2. Create a minimal shared helper under `tests/helpers/` (zero runtime dependencies, Node.js stdlib only) exporting `pinHarness(configOrEnv, adapter)` (clears competing harness env markers and sets explicit `harness.adapter`) and `hasLiveHarnessCli(adapter)`.
   - Done when: the helper is reused by migrated tests with deterministic pass/fail behavior regardless of ambient `process.env`.

3. Update Tier 1 tests (starting with `tests/sdw_llm_profiles.test.cjs`, `tests/sdw_profile_harness_validation.test.cjs`, and `tests/sdw_harness_adapters.test.cjs`) to use `pinHarness`, and gate Tier 2 live CLI tests so they `t.skip(...)` cleanly when the target CLI is absent or not opted in.
   - Done when: `npm test` passes identically with `ANTIGRAVITY_AGENT=1`, with `OPENCODE=1`, and in a clean CI environment.

4. Document the 2-tier harness testing convention briefly in the test suite / developer docs (no edits to shipped `skills/` product files).
   - Done when: contributors know to use `pinHarness` for new harness-related tests.

### Exact Files and Symbols

- `tests/helpers/harness.cjs` (new: `pinHarness`, `hasLiveHarnessCli`)
- `tests/sdw_llm_profiles.test.cjs`
- `tests/sdw_profile_harness_validation.test.cjs`
- `tests/sdw_harness_adapters.test.cjs`
- `tests/sdw_llm_config_workflows.test.cjs` (if host-sensitive)

### Prior Work Sweep

- Checked `tests/sdw_llm_profiles.test.cjs` (PR #405 patched 3 `opencode-*` fixtures inline to pin `harness.adapter: 'opencode'`, leaving no shared helper across other test files).
- Checked `tests/sdw_profile_harness_validation.test.cjs`, `tests/sdw_harness_adapters.test.cjs`, and `tests/sdw_llm_config_workflows.test.cjs`; no shared `tests/helpers/harness.cjs` exists yet.

### Acceptance Criteria

- AC1: The system shall provide a shared test helper exporting `pinHarness` that isolates a test's harness selection from ambient host env variables and installed CLI markers.
- AC2: When `npm test` is run from an Antigravity, OpenCode, or clean CI environment, the system shall pass all Tier 1 harness-contract tests with zero host-harness false failures.
- AC3: Where a test invokes a live external harness CLI (`opencode`, `agy`, `dsh`), the system shall skip cleanly via `t.skip(...)` when that CLI is absent or live mode is not enabled.
- AC4: The system shall introduce zero runtime npm dependencies and use only Node.js built-in modules in `tests/helpers/harness.cjs`.

## Invariants & Edge Cases

- **Producers & consumers:** `tests/helpers/harness.cjs` is test-only and must never be imported by shipped code under `skills/`.
- **Precedence & ordering keys:** Production `detectHarness()` behavior stays untouched; isolation happens strictly inside test fixtures. Ordering keys: n/a because test fixtures run independently without sorted persistence keys.
- **No silent false-greens:** Tier 1 tests must still fail genuinely when a profile, catalog, or adapter contract is broken; only host-environment leakage is eliminated.
- **Legacy data:** n/a because this change is scoped strictly to test helpers and fixtures.
- **Multi-attempt/failure-after-success sequences:** n/a because test isolation resets per-fixture config/env with no persisted shared state.

### Negative scenarios

- Running a Tier 1 test with an intentionally incompatible model under a pinned `opencode` harness must still fail `llm_profile_harness`.
- Running a Tier 1 test with an unknown harness adapter name must fail rather than silently falling back to host detection.

### Validation commands

- `ANTIGRAVITY_AGENT=1 node --test tests/sdw_llm_profiles.test.cjs tests/sdw_profile_harness_validation.test.cjs tests/sdw_harness_adapters.test.cjs`
- `OPENCODE=1 node --test tests/sdw_llm_profiles.test.cjs tests/sdw_profile_harness_validation.test.cjs tests/sdw_harness_adapters.test.cjs`
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>`

## Memory Reconciliation

- Consulted: n/a because this issue captures the live PR #405 test-leakage finding and the maintainer's selected Option A design.
- Fixed by this spec: n/a (newly authored issue awaiting implementation).
- Not fixed: n/a.
