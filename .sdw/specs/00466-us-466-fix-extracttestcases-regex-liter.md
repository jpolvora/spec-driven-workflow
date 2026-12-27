---
id: "466"
slug: 00466-us-466-fix-extracttestcases-regex-liter
title: "Fix extractTestCases regex-literal and comment-trivia edge cases"
source: github
sourceIssue: 466
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/466
type: feature
status: implemented
specDate: 2026-12-27
---
# Fix extractTestCases regex-literal and comment-trivia edge cases

**Goal:** Harden `extractTestCases` in `skills/sdw-run/scripts/conformance_tests.cjs` so valid JavaScript regex literals after `)` or `}` do not produce phantom test cases and a genuine `test` call with a comment between the callee and `(` is still extracted.

**Why:** Post-merge watch-verify probing of PR #460 (spec `00449`, merge `a016ede2`) found two remaining parser defects in the new scanner. First, when a regex literal appears in statement position after `)` or `}`, `trySkipRegexLiteral` refuses to skip it (`prevValue` is true from the closing token), so `test(...)` text inside the regex literal is parsed as a declaration: `extractTestCases("if (ok) /test('fake')/.test(x);")` returns `[{ name: "fake", index: 1 }]`, and `extractTestCases("function f(){} /test('fake')/.test(x);")` returns the same; both inputs are valid JavaScript. Second, a genuine test call separated from `test` by a comment, `test /* hi */ ('real', () => {});`, extracts zero cases because the scanner skips only whitespace between `test` and `(`. Spec 00449's goal is to identify actual test declarations and calls only with accurate names and counts, and AC1/AC2 require excluding regex/comment artifacts while extracting real declarations.

**User-visible change:** Corpus audit extraction ignores `test(...)` text inside regex literals in statement position and recognizes real test calls with comment trivia before the argument list.

**Scope:** `extractTestCases` scanning of regex literal context and trivia between `test` and `(`, plus regression fixtures in `tests/sdw_conformance_tests.test.cjs`.

**Out of scope:** Changing corpus ceilings, changing audit classification, or modifying unrelated parser features such as dynamic template name handling.

**Human-owned decisions:** None - follow standard JavaScript lexical rules for regex-vs-division and comment trivia.

## Implementation Plan

### Prior Work Sweep

Inspected merged tree `a016ede2`: `extractTestCases` in `skills/sdw-run/scripts/conformance_tests.cjs` (lines 337-497) and the 00449 tests in `tests/sdw_conformance_tests.test.cjs`. Ran isolated probes confirming `if (ok) /test('fake')/.test(x);` and `function f(){} /test('fake')/.test(x);` extract `fake` as a case, and `test /* hi */ ('real', () => {});` extracts zero cases. Verified both regex inputs are valid JavaScript with `node -e`. Queried SDW memory: no conflicting spec or trap.

### Ordered Steps

1. Update the lexer/context tracking in `extractTestCases` so regex literals are recognized in valid statement positions after `)`/`}` when a regex literal starts an expression statement, while retaining division handling.
   - Done when: regex literals containing `test('fake')` after `)` or `}` produce no extracted cases, and real `test('real', ...)` declarations after division expressions still extract.
2. Allow JavaScript comment trivia between `test` and `(` when detecting a test call.
   - Done when: `test /* hi */ ('real', () => {});` extracts `{ name: 'real', index: 1 }`.
3. Add regression fixtures for both cases to `tests/sdw_conformance_tests.test.cjs` and run validation commands.
   - Done when: all validation commands exit `0`.

### Exact Files and Symbols

- `skills/sdw-run/scripts/conformance_tests.cjs` (`extractTestCases`, `trySkipRegexLiteral`)
- `tests/sdw_conformance_tests.test.cjs` (00449 extraction regression tests)

### Acceptance Criteria

- AC1: When a test file contains `if (ok) /test('fake')/.test(x);` or `function f(){} /test('fake')/.test(x);`, the system shall extract no test case from the regex literal text.
- AC2: When a test file contains `test /* hi */ ('real', () => {});`, the system shall extract one case named `real` with stable index 1.
- AC3: When a test file contains a division expression followed by a real test declaration, the system shall still extract the real declaration and not swallow code as a regex literal.
- AC4: When `node --test tests/sdw_conformance_tests.test.cjs` and `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>` run, the system shall pass with exit code `0`.

## Invariants & Edge Cases

- **Producers & consumers:** `extractTestCases` parses test-source files and feeds `buildTestCorpusAudit` counts; `tests/sdw_conformance_tests.test.cjs` pins the parser contract.
- **Ordering keys:** Extracted cases preserve source order and stable incrementing indexes.
- **Legacy data:** Existing valid quoted/comment/regex fixtures keep their current results; repository corpus count remains accurate.
- **Multi-attempt/failure-after-success sequences:** Repeated extraction on the same input returns identical cases and indexes.

### Negative scenarios

- NS1 (AC1): A regex literal after `)` or `}` containing `test('fake')` must not add a case.
- NS2 (AC2): A comment between `test` and `(` must not cause a missed declaration.
- NS3 (AC3): Treating a division slash as a regex opener must not hide a following real test declaration.
- NS4 (AC4): Focused conformance tests or authoring validation failing must block delivery.

### Validation commands

- `node --test tests/sdw_conformance_tests.test.cjs`
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>`
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`

## Memory Reconciliation

- Consulted: SDW memory query during watch-verify returned no conflicting records; evidence captured from merged tree `a016ede2` and isolated parser probes.
- Fixed by this spec: n/a (newly filed watch-verify follow-up issue).
- Not fixed: n/a.
