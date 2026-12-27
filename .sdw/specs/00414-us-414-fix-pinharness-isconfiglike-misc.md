---
id: "414"
slug: 00414-us-414-fix-pinharness-isconfiglike-misc
title: "Fix pinHarness isConfigLike misclassifying marker-only env objects as config"
source: github
sourceIssue: 414
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/414
type: feature
status: implemented
specDate: 2026-12-27
---
# Fix pinHarness isConfigLike misclassifying marker-only env objects as config

**Goal:** Fix `isConfigLike(input)` in `tests/helpers/harness.cjs` so calling `pinHarness(env, adapter)` with a minimal env object containing only harness markers (for example `{ ANTIGRAVITY_AGENT: '1' }`, without `PATH`/`HOME`/`USERPROFILE`/`XDG_CONFIG_HOME`) classifies it as an env object and strips hostile harness markers instead of injecting `harness: { adapter }`.

**Why:** Isolated `sdw-verify` probing of PR #412 (spec `00406`) confirmed that `pinHarness({ ANTIGRAVITY_AGENT: '1' }, 'opencode')` returns `{"ANTIGRAVITY_AGENT":"1","harness":{"adapter":"opencode"}}`. Because `isConfigLike` only checks `ENV_KEYS` (`PATH`, `HOME`, `USERPROFILE`, `XDG_CONFIG_HOME`) and ignores `isHarnessEnvKey(key)`, marker-only env stubs fail to strip hostile ambient markers.

**User-visible change:** Minimal unit-test env stubs passed to `pinHarness(env, adapter)` are cleanly stripped of hostile harness variables and receive the target adapter's pinned marker, matching `pinHarnessEnv(adapter, env)`.

**Scope:** Update `isConfigLike(input)` in `tests/helpers/harness.cjs` and add a regression test in `tests/sdw_harness_adapters.test.cjs`.

**Out of scope:** Changing production `detectHarness()` behavior, altering `pinHarness` config-object behavior for objects containing `CONFIG_KEYS` or `{}`, or modifying shipped `skills/` files.

**Human-owned decisions:** None — surgical bugfix discovered during post-merge `sdw-verify` on `00406`.

### Design Intent

Keep input classification shape-based and test-only: explicit SDW config keys always mean config form, while an object with no config keys and at least one harness env key means env form so hostile markers are stripped and the target adapter marker is pinned. Preserve existing config-form behavior for `{}` and config-key objects, and make no change to production detection or shipped skills.

## Implementation Plan

### Prior Work Sweep

Inspected `tests/helpers/harness.cjs` (`isConfigLike`, `isHarnessEnvKey`, `pinHarness`, `CONFIG_KEYS`, `ENV_KEYS`, `buildPinnedEnv`) and confirmed `isConfigLike` currently classifies marker-only env stubs as config because it checks only `CONFIG_KEYS` and `ENV_KEYS`; inspected `tests/sdw_harness_adapters.test.cjs` (`00406 AC1`, where env-form coverage uses a base env containing `PATH`/`HOME`) and spec `00406`. Queried memory through `sdw-memory`: no existing trap or spec records a conflict with this fix.

### Ordered Steps

1. Update `isConfigLike(input)` in `tests/helpers/harness.cjs` so that when an object has no `CONFIG_KEYS` and at least one key matches `isHarnessEnvKey(key)`, it returns `false` (treating the input as an env object).
   - Done when: `pinHarness({ ANTIGRAVITY_AGENT: '1' }, 'opencode')` strips `ANTIGRAVITY_AGENT` and sets `OPENCODE_SESSION_ID: 'pinned-opencode'` without adding a `harness` key.

2. Add a regression test in `tests/sdw_harness_adapters.test.cjs` verifying both `{ ANTIGRAVITY_AGENT: '1' }` (env form) and `{}` / `{ activeProfile: 'opencode' }` (config form).
   - Done when: `node --test tests/sdw_harness_adapters.test.cjs` passes with exit code `0`.

### Exact Files and Symbols

- `tests/helpers/harness.cjs` (`isConfigLike`, `isHarnessEnvKey`, `pinHarness`)
- `tests/sdw_harness_adapters.test.cjs`

### Acceptance Criteria

- AC1: When `pinHarness(env, adapter)` is called with an object containing one or more harness env keys (such as `ANTIGRAVITY_AGENT`, `OPENCODE`, `OPENCODE_SESSION_ID`, `AI_AGENT`) and no `CONFIG_KEYS`, the system shall treat it as an env object, strip all hostile harness env keys, and set only the target adapter's pinned env marker.
- AC2: When `pinHarness(config, adapter)` is called with an empty object `{}` or an object containing any `CONFIG_KEYS` (such as `activeProfile`, `harness`, `profiles`), the system shall continue returning a cloned config object with `harness.adapter` set to the canonical adapter.
- AC3: When `node --test tests/sdw_harness_adapters.test.cjs` is run, the system shall pass with regression coverage for marker-only env stubs.

## Invariants & Edge Cases

- **Producers & consumers:** `tests/helpers/harness.cjs` remains test-only (zero imports from `skills/`) with Node.js built-ins only.
- **Precedence & ordering keys:** `CONFIG_KEYS` still take precedence over `ENV_KEYS` / `isHarnessEnvKey`. Ordering keys: n/a.
- **Legacy data:** n/a (test helper only).
- **Multi-attempt/failure-after-success sequences:** n/a (pure stateless function).

### Negative scenarios

- `pinHarness({ ANTIGRAVITY_AGENT: '1' }, 'opencode')` must not retain `ANTIGRAVITY_AGENT` or attach a `harness` property.
- `pinHarness({ ANTIGRAVITY_AGENT: '1' }, 'bogus-harness')` must still throw `/unknown harness adapter/`.

### Validation commands

- `node --test tests/sdw_harness_adapters.test.cjs`
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>`

## Memory Reconciliation

- Consulted: n/a because this issue was filed automatically by `sdw-watch-verify --auto` from isolated `/tmp` verification of PR #412 (`2ee5b080`).
- Fixed by this spec: n/a (newly filed bugfix issue).
- Not fixed: n/a.
