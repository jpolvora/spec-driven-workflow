---
id: "550"
slug: 00550-us-550-test-remove-hardcoded-sdw-config
title: "test: remove hardcoded .sdw/config.json profile values from tests or add an opencode-agy-testing profile"
source: github
sourceIssue: 550
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/550
type: feature
status: implemented
specDate: 2026-12-30
---
# test: remove hardcoded .sdw/config.json profile values from tests or add an opencode-agy-testing profile

Goal: Keep the test suite from breaking whenever maintainers change operator-selected models, efforts, or agents in `.sdw/config.json`, while preserving coverage that `sdw-config check` validates the active profile and resolves harness roles.

Why: `tests/sdw_step7_review_round_integrity.test.cjs` (subtest at line 647, `00504 AC4/INV3: sdw-config check resolves opencode-agy reviewer to muse-ember-1.1 max while preserving other roles and profiles`) reads the repository's live `.sdw/config.json` and duplicates every `opencode-agy` role literal. Changing `profiles.opencode-agy.reviewer` from `opencode-go/hy4-flash`/`high` to `opencode-go/subq-savant-1.5`/`default` forced editing lines 696-720 and 735-753 just to keep the suite green. The subtest name also drifted to `muse-ember-1.1 max`. Other tests pin live operator choices too: `scoreMin` 10 (`tests/sdw_config.test.cjs:2473`), `memory.backends.constitution`/`history` (`tests/sdw_config.test.cjs:1545`), `includeStateArtifacts` false (`tests/sdw_config.test.cjs:4755`), `strictMode` false (`tests/sdw_config.test.cjs:4834`), `implementation.segregateTests` true (`tests/my_test.test.cjs:59`), and `autoCleanUpFeatureBranchesAfterMergedPR` (`tests/sdw_auto_cleanup_feature_branches.test.cjs:47`). These tests assert the current operator configuration, not product behavior, so routine model tuning turns into test churn.

User-visible change: Maintainers can change any role model, effort, or agent in `.sdw/config.json` without touching test assertions; config-resolution tests use isolated temporary fixtures, and any shared test profile is explicitly named `opencode-agy-testing` and never the operator's active profile.

Scope: Tests that read the repository `.sdw/config.json` and assert operator-selected profile/role model IDs, efforts, agents, or mutable tuning values; replacement temp-directory fixtures; optional `opencode-agy-testing` profile if a shared named profile is needed.

Out of scope: shipped production defaults in `.sdw/config.schema.json` and `DEFAULT_CONFIG`, the operator's `activeProfile: opencode-agy` choices, and any weakening of config validation behavior.

Human-owned decisions: Prefer behavioral tests with test-owned fixtures over mirroring live config literals. If a shared profile is kept for tests, name it `opencode-agy-testing` and keep it out of `activeProfile`.

## Description

A recent operator change set `profiles.opencode-agy.reviewer` to `opencode-go/subq-savant-1.5` with effort `default`. The existing 00504 subtest failed only because it hardcoded the previous `opencode-go/hy4-flash`/`high` literals and a full snapshot of all eight `opencode-agy` roles, plus an exact profile key list and `profiles.opencode` reviewer/fixer literals. That makes the test a duplicate of the operator's config file rather than a check of `sdw-config check` behavior.

The test should verify behavior against a fixture it owns: build a temporary project with a representative profile, run `sdw-config check --json`, and assert schema validation, canonical model validation, active profile resolution, and harness role resolution for that fixture. Structural checks against the repository config may remain only if they assert invariants (valid JSON, schema validation, `activeProfile` exists, every role resolves) rather than exact model names.

### Design Intent

Tests own their configuration fixtures. Live operator tuning in `.sdw/config.json` does not require editing test literals. A dedicated `opencode-agy-testing` profile is acceptable only as an explicit non-active test fixture if a shared named profile is needed; prefer test-local temp configs.

## Implementation Plan

### Prior Work Sweep

Reviewed `tests/sdw_step7_review_round_integrity.test.cjs`, `tests/sdw_config.test.cjs`, `tests/my_test.test.cjs`, `tests/sdw_auto_cleanup_feature_branches.test.cjs`, `.sdw/config.json`, and `skills/sdw-config/scripts/sdw_config.cjs`. Existing `tests/sdw_config.test.cjs` subtests already create temporary projects and write config fixtures, so the pattern exists.

### Steps

1. Audit every test that reads the repository `.sdw/config.json` in `tests/sdw_step7_review_round_integrity.test.cjs`, `tests/sdw_config.test.cjs`, `tests/my_test.test.cjs`, `tests/sdw_auto_cleanup_feature_branches.test.cjs`, and `tests/sdw_changelog.test.cjs`; classify each assertion as behavior coverage or operator-config mirror.
   Done when: each literal assertion on live operator values has a disposition (remove, convert to temp fixture, or keep as structural invariant).
2. Replace the `opencode-agy` literal snapshot in the 00504 subtest with a temp-project fixture that writes its own `.sdw/config.json` (or reads a test-local fixture) and asserts `sdw-config check` results for that fixture; remove hardcoded role model/effort/agent snapshots and stale model names in messages.
   Done when: the subtest passes without reading live `opencode-agy` role values, and changing a role model in the repository `.sdw/config.json` does not require editing the test.
3. Convert or remove other repo-config value pins (`scoreMin`, `memory.backends`, `includeStateArtifacts`, `strictMode`, `implementation.segregateTests`, `autoCleanUpFeatureBranchesAfterMergedPR`) so behavior is tested with temp fixtures and only structural invariants read the repository config.
   Done when: changing any non-`activeProfile` value in `.sdw/config.json` `profiles` or tuning keys leaves `npm test` green with no test edits.
4. If and only if a shared named profile is still needed for tests, add an explicit `opencode-agy-testing` profile (never `activeProfile`) and reference it from tests; otherwise do not add any test-only profile to `.sdw/config.json`.
   Done when: no test asserts live operator-selected model literals, and any test profile is clearly named `opencode-agy-testing`.

Exact files and symbols: `tests/sdw_step7_review_round_integrity.test.cjs`, `tests/sdw_config.test.cjs`, `tests/my_test.test.cjs`, `tests/sdw_auto_cleanup_feature_branches.test.cjs`, `tests/sdw_changelog.test.cjs`, `skills/sdw-config/scripts/sdw_config.cjs` (optional `.sdw/config.json` `opencode-agy-testing` profile only if a shared named profile is required).

### Acceptance Criteria

- AC1: When any non-`activeProfile` role model, effort, or agent changes in `.sdw/config.json` `profiles`, the system shall keep `npm test` green without modifying any test file.
- AC2: The repository config tests (`tests/sdw_step7_review_round_integrity.test.cjs`, `tests/sdw_config.test.cjs`, `tests/my_test.test.cjs`, `tests/sdw_auto_cleanup_feature_branches.test.cjs`, `tests/sdw_changelog.test.cjs`) shall exercise profile resolution through isolated temporary fixtures via `skills/sdw-config/scripts/sdw_config.cjs` rather than asserting exact operator-selected model IDs, efforts, or agent values from the live `.sdw/config.json`.
- AC3: When a shared test profile is required, the configuration shall provide it under the name `opencode-agy-testing`, keep it out of `activeProfile`, and tests shall consume only that test fixture profile rather than live operator profiles.
- AC4: The repository `.sdw/config.json` structural checks shall remain covered: schema validity, `activeProfile` exists in `profiles`, and `sdw-config check` resolves all roles against the model catalog without pinning mutable model names.

## Invariants & Edge Cases

- Producers: temporary test fixtures create their own `.sdw/config.json` under `os.tmpdir()` and remove it in teardown; the repository config stays read-only input. (AC1, AC2)
- Consumers: tests consume public `skills/sdw-config/scripts/sdw_config.cjs` check/load APIs rather than duplicating file literals. (AC2, AC4)
- Ordering keys: no test depends on config-file modification times. (AC1, AC2)
- Legacy data: shipped schema defaults and `DEFAULT_CONFIG` assertions remain unchanged. (AC4)
- Multi-attempt and failure-after-success: each fixture is isolated per subtest and safe under parallel `node --test` runs. (AC2, AC3)
- Structural invariants only: tests may assert that the repository config validates and that `activeProfile` exists; they may not snapshot operator-selected model names. (AC1, AC4)

### Negative scenarios

- A test that fails solely because `profiles.opencode-agy.reviewer.model` changes from `opencode-go/subq-savant-1.5` to another valid catalog model must not exist. (AC1)
- A test must never write to the repository `.sdw/config.json`; a leftover or mutated repository config after a test run must fail the suite. (AC2)
- Making `opencode-agy-testing` the `activeProfile`, or asserting on a live profile under that alias, must be rejected. (AC3)
- Removing literal checks must not remove coverage that `sdw-config check` rejects an unknown model or invalid profile. (AC4)

### Validation commands

- `node --test tests/sdw_step7_review_round_integrity.test.cjs tests/sdw_config.test.cjs tests/my_test.test.cjs tests/sdw_auto_cleanup_feature_branches.test.cjs tests/sdw_changelog.test.cjs`
- `node skills/sdw-config/scripts/sdw_config.cjs check --root .`
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00550-us-550-test-remove-hardcoded-sdw-config.md`
- `npm test`

## Memory Reconciliation

- Consulted: `tests/sdw_step7_review_round_integrity.test.cjs`, `tests/sdw_config.test.cjs`, `tests/my_test.test.cjs`, `tests/sdw_auto_cleanup_feature_branches.test.cjs`, and `skills/sdw-config/scripts/sdw_config.cjs` directly from the `abf8cb77` model-tuning commit.
- Fixed by this spec: eliminates brittle test assertions mirroring mutable live operator configuration in `.sdw/config.json`.
- Not fixed: n/a because shipped defaults in `.sdw/config.schema.json` and `DEFAULT_CONFIG` remain intentionally unchanged.
