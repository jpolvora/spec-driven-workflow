---
id: "434"
slug: 00434-us-434-reduce-overall-test-suite-size-t
title: "Reduce overall test suite size to durable product-quality coverage and segregate legacy pre-00407 tests"
source: github
sourceIssue: 434
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/434
type: feature
status: implemented
specDate: 2026-12-27
---
# Reduce overall test suite size to durable product-quality coverage and segregate legacy pre-00407 tests

**Goal:** Audit the current top-level product validation suite, retain only tests necessary to protect durable product quality and external contracts, and segregate/retire legacy spec-scoped tests that predate today's delivered two-suite conformance feature (spec `00407`, PR #417, merge `01649b008`) so they no longer inflate `npm test`, affected-test selection, pre-PR gates, or CI.

**Why:** The repository currently has 206 top-level `tests/*.test.cjs` files with approximately 3,876 `test()` calls. The delivered `conformance_tests.cjs inventory` reports 161 migration candidates: 47 spec-numbered filenames and 114 files with explicit spec references. Spec `00407` intentionally shipped only the segregation mechanism plus a read-only inventory, explicitly leaving bulk migration and retirement of the existing corpus out of scope. A recent `sdw-ship-pr` `runAllTests` gate took 234212 ms (about 234 seconds) on the current corpus, while `FEATURES.md` still claims the product suite runs in about 40 seconds. Keeping every historical spec test, prompt-string pin, and implementation-detail fixture in the top-level product suite makes every PR slower and obscures which tests actually protect product quality.

**User-visible change:** Contributors get a smaller, clearer product validation suite where every remaining test defends a durable product contract. Legacy spec-scoped tests from before today's conformance-segregation feature are classified and removed from the top-level product suite unless explicitly kept with a durable-contract rationale. Full `npm test`, `sdw-ship-pr`, and CI run materially faster with equal or stronger product-contract coverage, and docs report the measured test counts and runtime.

**Scope:** Baseline and per-test classification of the current top-level `tests/*.test.cjs` corpus; segregation of pre-`00407` legacy tests (especially the 161 inventory candidates) from durable product tests; consolidation, retirement, and deletion of redundant, obsolete, duplicate, or implementation-pinning tests; equivalent durable coverage for any unique surviving assertion; verification evidence; and updates to active test-policy and runtime documentation.

**Out of scope:** Changing shipped product behavior, CLI/config contracts, workflow gates, or security checks; rewriting the conformance mechanism delivered by spec `00407`; modifying historical specifications or run states; parking legacy tests under a permanent `tests/conformance/**` archive; and dropping any unique durable contract assertion without an equivalent surviving test.

**Human-owned decisions:** Confirm the final retention ceiling if the default target is too aggressive or too conservative. Proposed default: reduce both top-level test file count and `test()` call count by at least 50% from the measured baseline (206 files and about 3,876 `test()` calls to at most 100 files and 1,938 calls), with zero unexplained legacy candidates left in the top-level product suite.

## Implementation Plan

### Prior Work Sweep

- Inspected `GLOSSARY.md` entries for `Product validation suite` and `Spec conformance suite`; the durable rule is that a test belongs in top-level `tests/` only when it would still be valid after rewriting the implementation without changing the external contract.
- Inspected spec `00407` at merge `01649b008c4ef3859739e625f202fcb6a4670e4f` and `skills/sdw-run/scripts/conformance_tests.cjs` (`inventoryConformanceCandidates`), plus `tests/sdw_conformance_tests.test.cjs`, `FEATURES.md`, `README.md`, and the test authoring templates.
- Ran `node skills/sdw-run/scripts/conformance_tests.cjs inventory`: 161 candidates (47 `spec-numbered-name`, 114 `explicit-spec-reference`). Counted 206 top-level `tests/*.test.cjs` files and approximately 3,876 `test()` calls; largest files include `tests/sdw_config.test.cjs` (157 tests), `tests/sdw_site.test.cjs` (154), `tests/sdw_ship_pr.test.cjs` (131), and `tests/sdw_sandbox.test.cjs` (107). Confirmed `tests/conformance/` is absent in the current tree.
- Confirmed spec `00407` explicitly listed bulk migration/retirement of the existing test corpus as out of scope and delivered the read-only inventory first; confirmed `FEATURES.md` line 209 claims about 40 seconds while a recent ship gate log records `runAllTests` finishing after 234212 ms.
- Queried memory through the SDW memory interface for test-suite reduction, conformance, and legacy test segregation; no conflicting spec or trap was found.

### Ordered Steps

1. **Produce a deterministic baseline and classification manifest.** Inventory every top-level `tests/*.test.cjs` file and each `test()` case with its owning spec/contract area and a decision of `keep`, `consolidate`, `replace-with-durable-contract-test`, or `retire`. Explicitly mark legacy tests that predate merge `01649b008` and appear in the 161-candidate inventory as segregated pre-feature tests. Record rationale for every kept legacy candidate. Do not delete or move any test in this step.
   - Done when: the manifest covers every top-level test file and all inventory candidates with deterministic ordering and no unexplained entries.

2. **Segregate pre-`00407` legacy tests from the product suite.** Move every legacy spec-scoped or implementation-pinning test out of the default top-level suite by retiring it or replacing its unique durable assertion with a compact product-contract test; keep only tests that satisfy the GLOSSARY durable rule. Do not leave undisposed files under `tests/conformance/**`.
   - Done when: no legacy spec-scoped test remains in top-level `tests/` without an explicit durable-contract keep rationale, and any temporary conformance files created during the change are disposed before Step 8 passes.

3. **Consolidate and shrink the durable suite in reviewable batches.** Merge duplicate fixtures/setup blocks, convert repetitive assertion families into table-driven or parameterized `test()` cases, remove obsolete/duplicate tests, and delete retired files. Keep every surviving product behavior equivalent and ensure no unique contract assertion is lost without a recorded equivalent or obsolete rationale. Do not delete a unique assertion without an equivalent surviving contract test.
   - Done when: top-level files and `test()` calls meet the agreed reduction ceiling, with an assertion-to-contract mapping proving removed unique assertions are preserved or documented obsolete.

4. **Measure and document the result.** Re-run `npm test` to record after counts and wall time, compare against the 206-file / 3,876-call / 234212 ms baseline, update `FEATURES.md`, `README.md`, and test-authoring guidance (`skills/sdw-run/templates/test-author-instructions.md`, `skills/sdw-run/templates/test-discipline.md`, `skills/sdw-spec/references/spec_standard.md`) with the measured numbers and durable-only rule, and remove the stale "~40 seconds" claim unless the result supports it. Do not edit historical specifications or run states.
   - Done when: docs and authoring guidance accurately state measured counts/runtime and the segregation policy.

5. **Add regression evidence and validate.** Extend the relevant tests/audit so the classification and ceiling are reproducible, and run the validation commands below. Ensure the reduction is deterministic on repeat and that historical specs and run states remain untouched. Do not change shipped behavior in this step.
   - Done when: all validation commands exit `0` and before/after metrics are captured in the delivery evidence.

### Exact Files and Symbols

- Top-level `tests/*.test.cjs` and removed/consolidated test fixtures
- `skills/sdw-run/scripts/conformance_tests.cjs` (`inventoryConformanceCandidates`; any classification/ceiling reporting extension)
- `skills/sdw-run/templates/test-author-instructions.md`, `skills/sdw-run/templates/test-discipline.md`
- `skills/sdw-spec/references/spec_standard.md`
- `GLOSSARY.md`, `FEATURES.md`, `README.md`
- `tests/sdw_conformance_tests.test.cjs`, `tests/sdw_config.test.cjs`, `tests/sdw_ship_pr.test.cjs` (focused regression/consistency checks as needed)

### Acceptance Criteria

- AC1: When the test-corpus audit runs, the system shall emit a deterministic classification report covering every top-level `tests/*.test.cjs` file and every identified `test()` case with `keep`, `consolidate`, `replace-with-durable-contract-test`, or `retire` plus a rationale and owning contract/spec.
- AC2: The system shall segregate tests that predate today's delivered two-suite conformance feature (`00407`, merge `01649b008`) and are spec-scoped or implementation-pinning from the top-level product suite, so no such legacy test remains in top-level `tests/` unless it has an explicit durable-contract keep rationale (in particular all 161 current inventory candidates must be dispositioned).
- AC3: The system shall reduce the top-level product suite from 206 files and approximately 3,876 `test()` calls to at most 50% of both baselines (target at most 100 files and at most 1,938 `test()` calls).
- AC4: The system shall preserve durable coverage for every surviving product contract and safety gate; removing a test with unique assertions shall require an equivalent product-contract assertion or documented obsolete/duplicate rationale, and security, gate-record, schema, packaging, site, and conformance behavior shall remain covered.
- AC5: When `npm test`, `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`, `node skills/sdw-config/scripts/sdw_config.cjs check --root .`, and the site tests are run, the system shall pass with exit code `0`, and full `npm test` wall time shall decrease by at least 40% from the measured 234212 ms baseline.
- AC6: The system shall update active documentation (`FEATURES.md`, `README.md`, test-authoring instructions, and spec authoring guidance) to state the measured top-level file/test counts, durability rule, and runtime, with no stale "~40 seconds" claim unless supported by the measured result.
- AC7: The system shall leave historical specifications and run states unmodified and shall leave no undisposed files under `tests/conformance/**`.
- AC8: When the classification audit is rerun after reduction, the system shall produce the same deterministic ordering and idempotent results with zero unexplained legacy candidates.

## Invariants & Edge Cases

- **Producers & consumers:** The classification/audit consumes top-level `tests/*.test.cjs` and the `conformance_tests.cjs inventory` candidates; it produces the retained durable suite and evidence consumed by `npm test`, affected-test selection, CI, `sdw-ship-pr` gates, and code review.
- **Ordering keys:** Baseline and classification happen before any deletion; legacy segregation happens before consolidation; batches are validated after each step; report ordering is deterministic by path and test name.
- **Legacy data:** Historical specs, archived states, and gate records remain untouched; 161 pre-`00407` inventory candidates are dispositioned explicitly; no existing test is deleted without recorded rationale.
- **Multi-attempt/failure-after-success sequences:** A failed or incomplete reduction batch must leave the suite passing and revert only that batch; rerunning the audit updates counts idempotently and reports the remaining candidates.

### Negative scenarios

- NS1 (AC2): A legacy spec-numbered or explicit-spec-reference test left in top-level `tests/` with no durable-contract rationale must fail the classification check.
- NS2 (AC3): A reduction that keeps all 206 files or fails to halve test calls while deleting only trivial assertions must fail the target gate.
- NS3 (AC4): Deleting a unique security, leak-scan, gate-record, schema, packaging, site, or conformance assertion without equivalent durable coverage must fail review/audit.
- NS4 (AC5): Full `npm test` failing or failing to cut wall time by at least 40% from the baseline must fail delivery validation.
- NS5 (AC6): Stale runtime/count claims or an unclear durability rule in active docs must fail doc review.
- NS6 (AC7): Modifying a historical spec/run state or leaving undisposed `tests/conformance/**` files must fail the delivery gates.

### Validation commands

- `node skills/sdw-run/scripts/conformance_tests.cjs inventory`
- `npm test`
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`
- `node skills/sdw-config/scripts/sdw_config.cjs check --root .`
- `node --test tests/sdw_conformance_tests.test.cjs tests/sdw_site.test.cjs tests/sdw_site_interactions.test.cjs`
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>`

## Memory Reconciliation

- Consulted: SDW memory query for test-suite reduction, conformance segregation, and legacy test policy returned no conflicting records; evidence captured from `conformance_tests.cjs inventory`, current test counts, spec `00407`, and ship gate timings.
- Fixed by this spec: n/a (newly filed follow-up issue).
- Not fixed: n/a.
