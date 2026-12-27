---
id: "464"
slug: 00464-us-464-restore-durable-context-compacti
title: "Restore durable context-compaction guardrail tests and remove stale references"
source: github
sourceIssue: 464
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/464
type: feature
status: implemented
specDate: 2026-12-27
---
# Restore durable context-compaction guardrail tests and remove stale references

**Goal:** Add durable regression coverage for `skills/sdw-run/scripts/context_compaction.cjs` and its `sdw-run`/`sdw-batch` checkpoint recording, and update 00216 study documents to stop citing the retired `tests/sdw_00216_context_compaction.test.cjs`.

**Why:** Post-verify of spec `00216-us-342-feat-sdw-run-brainstorm-native-h` found that PR #457 (`00446`, merge `de5d8250`) deleted `tests/sdw_00216_context_compaction.test.cjs` as a legacy test. No current file under `tests/` references `contextCompaction` or `context_compaction`, and `node --test tests/sdw_00216_context_compaction.test.cjs` exits `1` with a missing-file error. Both `docs/00216-context-compaction-feasibility.md` (line 64) and `docs/00216-context-compaction-go-no-go-draft.md` (exact files and validation commands) still cite the deleted test, and the go/no-go draft's validation command now fails. Spec 00216 Step 5 required targeted tests for unknown, malformed, contradictory, above-threshold, below-threshold, duplicate-crossing, and disabled/absent cases, so the guardrails are currently unverified by the product suite even though the contract probes pass when run manually.

**User-visible change:** The context-compaction contract and fail-open/at-most-once/disabled guardrails have durable regression tests, and the 00216 docs point to existing test coverage and passing validation commands.

**Scope:** New or updated durable test coverage under `tests/` for the context-compaction contract and checkpoint integration, plus stale test references and validation commands in `docs/00216-context-compaction-feasibility.md` and `docs/00216-context-compaction-go-no-go-draft.md`.

**Out of scope:** Changing `context_compaction.cjs` behavior, enabling `contextCompaction` in `.sdw/config.json`, or implementing the go/no-go feature.

**Human-owned decisions:** None - preserve existing contract behavior and restore coverage using durable non-legacy tests.

## Implementation Plan

### Prior Work Sweep

Inspected merged tree `a016ede2`; confirmed `tests/sdw_00216_context_compaction.test.cjs` is absent and no file under `tests/` references `contextCompaction` or `context_compaction`. Ran manual contract probes in an isolated `/tmp` copy covering malformed, missing, contradictory, threshold, at-most-once, re-arm, disabled, and state/manifest recording cases (all passed). Confirmed `node --test tests/sdw_00216_context_compaction.test.cjs` exits `1`, and `grep` found stale references in both 00216 study documents. Queried SDW memory: no conflicting spec or trap.

### Ordered Steps

1. Add durable regression tests under `tests/` for the context-compaction response contract, fail-open mappings, once-per-crossing guard, state/manifest recording, and disabled/absent behavior.
   - Done when: the new test file fails if malformed answers block advance, duplicate requests are emitted, or disabled config records checks.
2. Update `docs/00216-context-compaction-feasibility.md` and `docs/00216-context-compaction-go-no-go-draft.md` to reference the durable test file and make every listed validation command exist and pass.
   - Done when: no 00216 document cites `tests/sdw_00216_context_compaction.test.cjs`.
3. Run the validation commands below.
   - Done when: every validation command exits `0`.

### Exact Files and Symbols

- `tests/` (durable context-compaction regression test file)
- `docs/00216-context-compaction-feasibility.md` (guardrail verification reference)
- `docs/00216-context-compaction-go-no-go-draft.md` (exact files/symbols and validation command)

### Acceptance Criteria

- AC1: When the durable test suite runs, the system shall execute regression tests covering missing, malformed, contradictory, above-threshold, below-threshold, duplicate-crossing, and disabled/absent context-compaction cases.
- AC2: When an enabled check runs for `sdw-run` or `sdw-batch`, the tests shall verify `state.contextChecks` and `manifest.contextChecks` recording and fail-open `action: "proceed"` behavior.
- AC3: When any 00216 study document is searched for `tests/sdw_00216_context_compaction.test.cjs`, the system shall find no stale reference and all documented validation commands shall pass.
- AC4: When `node skills/sdw-rules/scripts/sdw_rules.cjs doctor` and `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>` run, the system shall pass with exit code `0`.

## Invariants & Edge Cases

- **Producers & consumers:** `context_compaction.cjs` produces check entries consumed by `sdw-run` and `sdw-batch` state; durable tests consume the public functions and checkpoint hooks.
- **Ordering keys:** Tests run in the repository's top-level `tests/` suite; source order and deterministic fixtures keep results repeatable.
- **Legacy data:** Disabled or absent `contextCompaction` config leaves state and manifest untouched; existing run states without `contextChecks` remain valid.
- **Multi-attempt/failure-after-success sequences:** Repeated above-threshold answers in one step record at most one request; a step change or recorded drop below threshold re-arms a later request.

### Negative scenarios

- NS1 (AC1): A guardrail test that lets a malformed answer block advance must fail the suite.
- NS2 (AC2): Disabled or absent config writing `contextChecks` must fail the suite.
- NS3 (AC2): A second `compactionRequested: true` in the same crossing must fail the suite.
- NS4 (AC3): A validation command citing the deleted legacy test path must fail review or validation.

### Validation commands

- `node --test tests/<durable-context-compaction-test>.test.cjs`
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>`
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring docs/00216-context-compaction-go-no-go-draft.md`

## Memory Reconciliation

- Consulted: SDW memory query during watch-verify returned no conflicting records; evidence captured from merged tree `a016ede2`, PR #457 merge `de5d8250`, and isolated contract probes.
- Fixed by this spec: n/a (newly filed post-verify follow-up issue).
- Not fixed: n/a.
