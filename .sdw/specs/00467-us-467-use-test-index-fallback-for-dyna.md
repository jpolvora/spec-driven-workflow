---
id: "467"
slug: 00467-us-467-use-test-index-fallback-for-dyna
title: "Use test#<index> fallback for dynamic template-literal test names"
source: github
sourceIssue: 467
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/467
type: feature
status: implemented
specDate: 2026-12-27
---
# Use test#<index> fallback for dynamic template-literal test names

**Goal:** Make `extractTestCases` fall back to `test#<index>` when a test name is a template literal with runtime interpolation (for example ``test(`dyn-${suffix}`, () => {})``) so reported test names are actual parsed names rather than unexpanded template expressions.

**Why:** Post-merge watch-verify probing of PR #460 (spec `00449`, merge `a016ede2`) found that `parseTestName` in `skills/sdw-run/scripts/conformance_tests.cjs` accepts backtick template literals and returns their raw content without checking for `${...}` interpolation. `extractTestCases("test(`dyn-${s}`, () => {});")` returns `[{ name: "dyn-${s}", index: 1 }]` instead of `[{ name: "test#1", index: 1 }]`. The raw `${s}` expression is not the runtime test name and is a genuine dynamic name; spec 00449 AC2 requires the `test#<index>` fallback for genuine dynamic names, and its goal is accurate test-case names.

**User-visible change:** Corpus audit reports dynamic template-literal test cases with the standard `test#<index>` fallback name, consistent with dynamic identifier names.

**Scope:** `parseTestName` handling of template-literal names containing `${...}` interpolation in `skills/sdw-run/scripts/conformance_tests.cjs` and regression fixtures in `tests/sdw_conformance_tests.test.cjs`.

**Out of scope:** Regex-literal handling, corpus ceilings, or extraction syntax not involving template interpolation.

**Human-owned decisions:** None - static templates keep their parsed names and interpolated templates use the existing fallback.

## Implementation Plan

### Prior Work Sweep

Inspected merged tree `a016ede2`: `parseTestName` in `skills/sdw-run/scripts/conformance_tests.cjs` (lines 407-424) and 00449 extraction tests in `tests/sdw_conformance_tests.test.cjs`. Ran isolated probe `extractTestCases("test(`dyn-${s}`, () => {});")` yielding `dyn-${s}`; static ``test(`template`, ...)`` correctly returns `template`, and `test(dynamicName, ...)` returns `test#1`. Queried SDW memory: no conflicting spec or trap.

### Ordered Steps

1. Update `parseTestName` so a backtick template literal containing unescaped `${` interpolation returns `null`, allowing the existing `test#<index>` fallback while preserving static template names.
   - Done when: interpolated template names fall back to `test#<index>`, and static templates plus escaped text still extract their parsed names.
2. Add regression fixtures for static and interpolated template-literal names to `tests/sdw_conformance_tests.test.cjs` and run the validation commands.
   - Done when: focused tests pass with both fixture types covered.

### Exact Files and Symbols

- `skills/sdw-run/scripts/conformance_tests.cjs` (`extractTestCases`, `parseTestName`)
- `tests/sdw_conformance_tests.test.cjs` (00449 extraction regression tests)

### Acceptance Criteria

- AC1: When a test file contains ``test(`dyn-${s}`, () => {})``, the system shall extract one case with name `test#1` and index 1.
- AC2: When a test file contains a static template declaration ``test(`static`, () => {})``, the system shall extract one case with name `static` and index 1.
- AC3: When a template name contains an escaped interpolation marker such as ``test(`a-\${b}`, ...)``, the system shall extract its parsed literal name rather than treating it as interpolation.
- AC4: When `node --test tests/sdw_conformance_tests.test.cjs` and `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>` run, the system shall pass with exit code `0`.

## Invariants & Edge Cases

- **Producers & consumers:** `extractTestCases` produces names and indexes consumed by `buildTestCorpusAudit`; the regression tests pin naming behavior.
- **Ordering keys:** Indexes stay stable and increment once per extracted declaration regardless of fallback use.
- **Legacy data:** Static single, double, and template names and non-string dynamic declarations keep their current names and indexes.
- **Multi-attempt/failure-after-success sequences:** Repeated extraction returns identical fallback names and indexes.

### Negative scenarios

- NS1 (AC1): Returning raw `${...}` text as a test name must fail verification.
- NS2 (AC2): Treating static template literals as dynamic must fail verification.
- NS3 (AC3): Escaped `\${` must not trigger the dynamic fallback.
- NS4 (AC4): Focused tests or authoring validation failing must block delivery.

### Validation commands

- `node --test tests/sdw_conformance_tests.test.cjs`
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>`
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`

## Memory Reconciliation

- Consulted: SDW memory query during watch-verify returned no conflicting records; evidence captured from merged tree `a016ede2` and isolated parser probes.
- Fixed by this spec: n/a (newly filed watch-verify follow-up issue).
- Not fixed: n/a.
