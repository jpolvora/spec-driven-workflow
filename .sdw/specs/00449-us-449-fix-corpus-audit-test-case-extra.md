---
id: "449"
slug: 00449-us-449-fix-corpus-audit-test-case-extra
title: "Fix corpus audit test-case extraction counting regex .test() calls and string literals"
source: github
sourceIssue: 449
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/449
type: feature
status: implemented
specDate: 2026-12-27
---
# Fix corpus audit test-case extraction counting regex .test() calls and string literals

**Goal:** Make `extractTestCases` in `skills/sdw-run/scripts/conformance_tests.cjs` identify actual test declarations and calls only, ignoring regex `.test(...)` method calls and `test(...)` text inside strings or comments, so the corpus audit reports accurate test-case names and counts.

**Why:** Post-merge watch-verify probing of PR #447 (spec `00434`, merge `4477a366`) confirmed `extractTestCases` uses `/\btest\s*\(/g`, which matches property calls such as `regex.test(...)` and literal text like `const x = "test('in string')"`. In the merged corpus, that regex yields 3,909 audit test cases while the Node runner reports 3,235 tests and a line-start `test(` count finds 3,226; there are 636 `.test(` regex-method occurrences and 654 extracted cases with fallback names `test#<n>` (for example `tests/sdw_site.test.cjs` extracts 154 cases against 79 test declarations, and `tests/sdw_config.test.cjs` extracts 158 against 104). The new test in `tests/sdw_conformance_tests.test.cjs` explicitly asserts that `"in string"` from a quoted string is returned as a test case, locking in the false positive. This breaks AC1's classification of every actual `test()` case and inflates the AC3 ceiling measurement.

**User-visible change:** The deterministic corpus audit reports only real test cases with parsed names and accurate totals, making ceilings and classification decisions trustworthy.

**Scope:** `extractTestCases` parsing behavior in `skills/sdw-run/scripts/conformance_tests.cjs` and its regression tests in `tests/sdw_conformance_tests.test.cjs`.

**Out of scope:** Reducing the test corpus or changing ceiling policy (tracked in the suite-reduction issue), changing audit manifest overrides, or changing test execution behavior.

**Human-owned decisions:** None - exclude `.test()` property calls and string/comment text; keep `test#<index>` fallback only for genuine dynamic test declarations.

## Implementation Plan

### Prior Work Sweep

Inspected `skills/sdw-run/scripts/conformance_tests.cjs` at merge `4477a366` (`extractTestCases`, `buildTestCorpusAudit`) and `tests/sdw_conformance_tests.test.cjs` (new 00434 tests). Ran focused test `node --test tests/sdw_conformance_tests.test.cjs` (22 pass), ran `conformance_tests.cjs audit` (3,909 cases, 654 `test#N` fallback names), and compared with `node --test` (3,235 tests) and per-file line-start `test(` counts (3,226 total). Queried memory through SDW memory: no conflicting spec or trap.

### Ordered Steps

1. Update `extractTestCases` in `skills/sdw-run/scripts/conformance_tests.cjs` so it ignores matches inside string literals and comments and does not treat a preceding `.` property access such as `/re/.test(value)` as a test case, while preserving quoted string, double-quoted, and template-literal test names and fallback names for genuine dynamic test calls.
   - Done when: regex `.test()` calls, comments, and quoted test-like strings produce zero extracted cases, while real `test(...)` declarations extract with their names.

2. Update and extend regression tests in `tests/sdw_conformance_tests.test.cjs` with negative fixtures for `/x/.test(value)`, string literals containing `test('in string')`, and comments containing `test('commented')`, and with positive cases for real declarations and dynamic fallback.
   - Done when: focused tests fail on the old regex behavior and pass after the fix.

3. Run the validation commands below.
   - Done when: every validation command exits `0`.

### Exact Files and Symbols

- `skills/sdw-run/scripts/conformance_tests.cjs` (`extractTestCases`)
- `tests/sdw_conformance_tests.test.cjs` (00434 extraction tests)

### Acceptance Criteria

- AC1: When a test file contains regex `.test(...)` method calls or `test(...)` text inside string literals or comments, the system shall exclude those occurrences from `extractTestCases` results.
- AC2: When a test file contains actual `test('name', ...)`, `test("name", ...)`, or template-literal test declarations, the system shall extract each as one case with its parsed name and a stable index, using `test#<index>` fallback only for genuine dynamic names.
- AC3: When the corpus audit runs on the repository, the system shall report only actual test declarations, removing the 636 `.test(` false positives and 654 `test#N` phantom cases so the reported count does not exceed the Node runner count of 3,235.
- AC4: When `node --test tests/sdw_conformance_tests.test.cjs` is run, the system shall pass with regression fixtures covering `.test()` methods, quoted strings, comments, real declarations, and dynamic fallback names.
- AC5: When `node skills/sdw-rules/scripts/sdw_rules.cjs doctor` and `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>` are run, the system shall pass with exit code `0`.

## Invariants & Edge Cases

- **Producers & consumers:** `extractTestCases` produces the test-case list consumed by `buildTestCorpusAudit` and its ceiling counts; test files in top-level `tests/` are the input corpus.
- **Ordering keys:** Extracted cases keep source order before the audit sorts by name and index; file ordering stays deterministic.
- **Legacy data:** Files without `test(` declarations or with only regex `.test()` checks yield zero extracted cases without throwing.
- **Multi-attempt/failure-after-success sequences:** Repeated audit runs produce identical extracted names and counts; a file with mixed regex and real tests extracts only the real tests.

### Negative scenarios

- NS1 (AC1): `/regex/.test(value)` inside a test body must not add a `test#N` case.
- NS2 (AC1): `const s = "test('fake')"` and commented `// test('fake')` must not add cases.
- NS3 (AC2): A real `test('name', ...)` must still extract exactly once with name `name`.
- NS4 (AC3): A repository audit reporting more cases than the Node runner or phantom `test#N` entries must fail the extraction regression test.
- NS5 (AC4): Focused tests failing must block delivery.
- NS6 (AC5): Doctor or authoring validation failing must block delivery.

### Validation commands

- `node --test tests/sdw_conformance_tests.test.cjs`
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>`

## Memory Reconciliation

- Consulted: SDW memory query during watch-verify returned no conflicting records; evidence captured from merged `4477a366` audit output and `node --test` counts.
- Fixed by this spec: n/a (newly filed watch-verify follow-up issue).
- Not fixed: n/a.
