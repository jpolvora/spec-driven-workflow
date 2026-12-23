# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00164-us-242-fix-sdw-run-test-selection-dynam
- **Run ID:** run-1797369860402-00164-us-242-fix-sdw-run-test-
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-15T21:24:21.342Z

## Decision Gaps & Resolutions

| Dimension | Question | Resolution | Source |
|---|---|---|---|
| state_persistence | Where should session state be persisted across runs? | (Recommended) Persist to .sdw/state/{runId}.state.json | Recommended default |

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 3
- **Gaps Resolved:** 1

## Technical Blueprint

- **Architectural Approach:** Make affected test selection usable for test-only changes: a changed test file that merely embeds `require('...')` inside a string literal or comment must select itself instead of widening to the full suite.
- **Test Plan:** A fixture file with `require(variable)` in code: expect `mode: "full"` and `fallbackReason: "shared-delta"`, not affected selection.
- **Target Files:**
  - `tests/sdw_config.test.cjs`
  - `skills/sdw-run/scripts/test_selection.cjs`
  - `tests/sdw_refinement_gates.test.cjs`
  - `tests/sdw_00152_review_fix_round1.test.cjs`
  - `tests/sdw_00152_review_fix_round2.test.cjs`
  - `tests/sdw_00152_step8_thread_fix.test.cjs`
  - `tests/sdw_00153_review_fix_round1.test.cjs`
  - `tests/sdw_00153_review_fix_round2.test.cjs`
  - `tests/sdw_run.test.cjs`
  - `skills/sdw-config/scripts/sdw_config.cjs`
  - `.sdw/config.json`
  - `src/alpha.cjs`
  - `src/beta.cjs`
  - `src/gamma.cjs`
  - `src/lonely.cjs`
  - `skills/sdw-run/scripts/sdw_run.cjs`
  - `skills/sdw-spec/scripts/validate_spec.cjs`
  - `.sdw/specs/00164-us-242-fix-sdw-run-test-selection-dynam.md`
  - `tests/sdw_enable_testing_features.test.cjs`
  - `s=require('./skills/sdw-run/scripts/test_selection.cjs`
  - `skills/sdw-memory/scripts/sdw_memory.cjs`
  - `.sdw/specs/constitution/area-general.md`

## Refined Spec Snapshot

```markdown
---
id: "242"
slug: 00164-us-242-fix-sdw-run-test-selection-dynam
title: "fix(sdw-run): test_selection dynamic-specifier check false-positives on string-embedded require(), forcing full suite for test-only changes"
source: github
sourceIssue: 242
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/242
type: bugfix
status: draft
specDate: 2026-12-15
---

# Specification — fix(sdw-run): test_selection dynamic-specifier check false-positives on string-embedded require(), forcing full suite for test-only changes

## Part 1 — For humans

### Goal

Make affected test selection usable for test-only changes: a changed test file that merely embeds `require('...')` inside a string literal or comment must select itself instead of widening to the full suite.

### Why

Affected selection exists to test only what a run changed. Today `hasDynamicSpecifier` matches raw file content, so any test file that builds a helper command string such as `node -e "const fs = require('fs'); ..."` is treated as a dynamic importer, and `selectAffectedTests` returns `mode: "full"` with `fallbackReason: "shared-delta"` before selection runs. Test-only deltas are exactly the case affected selection should optimize best. The live probe in Evidence reproduces it: `changed: ["tests/sdw_config.test.cjs"]` widens to full with 0 of 120 test files selected.

### User-visible change

- A changed test file whose only `require(` occurrences are inside string literals (including escaped-quote forms such as `require(\'fs\')`) or comments selects itself: `mode: "affected"`, `fallbackReason: null`, and the file appears in `selected`.
- A file with a genuine dynamic specifier in code (`require(someVar)`, dynamic `import(someVar)`) still widens to full with `fallbackReason: "shared-delta"`.
- No configuration keys, run-state schema, or ship-gate behavior change.

### Scope

In scope: the dynamic-specifier signal in `skills/sdw-run/scripts/test_selection.cjs` (`DYNAMIC_RE` and `hasDynamicSpecifier`), a small string/comment stripper local to that module, and selector-level regression tests in `tests/sdw_refinement_gates.test.cjs` beside the existing 00152 fixtures. The module stays CommonJS `.cjs` using Node standard-library modules only.

### Out of scope

| Feature | Reason |
|---------|--------|
| Making `MAX_FAN_IN` (64) or `BROAD_FRACTION` (0.8) configurable | Issue #242 defers config knobs until after dogfooding; the 91/120 marginal selection is context only if a later spec revisits thresholds |
| Step 8 ship-gate behavior | It always runs the full suite once, unchanged by this fix |
| AST-based import parsing or a new parser dependency | The issue asks only to ignore string-literal and comment content before matching; the module is regex-level by design and keeps zero runtime dependencies |
| Other affected-selection defects (broad heuristic, caps, import depth) | Not named by issue #242; one spec, one defect |

### Human-owned decisions

- Fix approach: strip string-literal and comment content before applying `DYNAMIC_RE`, rather than adding an AST parser or a new dependency. Confirmed by issue #242's proposed fix.
- Fail-closed direction: genuine dynamic specifiers keep widening to full with the existing `shared-delta` reason; this spec introduces no new fallback reason. Confirmed by issue #242's acceptance criteria.
- Config-knob deferral and Step 8 unchanged are restated from issue #242 and stay out of this spec until a later maintainer decision.

### Prior Work Sweep

Reviewed existing workspace implementations and tracker references before authoring: specs 00152 (affected-file test selection foundation) and 00153 (companion behavior), the selector `skills/sdw-run/scripts/test_selection.cjs`, and the existing selector fixtures in `tests/sdw_refinement_gates.test.cjs` (direct mapping, shared-delta, empty-selection, selection-too-broad, selector-error) plus the review-fix rounds `tests/sdw_00152_review_fix_round1.test.cjs`, `tests/sdw_00152_review_fix_round2.test.cjs`, `tests/sdw_00152_step8_thread_fix.test.cjs`, `tests/sdw_00153_review_fix_round1.test.cjs`, and `tests/sdw_00153_review_fix_round2.test.cjs`. No existing AST parser or escaped-quote handling exists in the selector; the defect is a raw-content regex match.

## Part 2 — For the implementing agent

### Evidence (verified in this repository, 2026-12-15)

- `DYNAMIC_RE` is defined at `skills/sdw-run/scripts/test_selection.cjs` line 183 as `/(?:require|import)\s*\(\s*(?!['"])/`; `hasDynamicSpecifier` (lines 241-248) reads the raw file with `fs.readFileSync(...)` and applies `DYNAMIC_RE.test(...)`.
- Call site: `selectAffectedTests` (lines 319-321) returns `fullResult([], total, 'shared-delta')` when any changed file satisfies `hasDynamicSpecifier`.
- Triggering strings: `tests/sdw_config.test.cjs` line 200 embeds `node -e "const fs = require(\'fs\'); ..."` inside a single-quoted JS string; `tests/sdw_run.test.cjs` lines 264, 450, and 598 embed the same form. The character after `(` is `\`, not a quote, so the `(?!['"])` lookahead passes.
- Live selector probe against this repository (no suite run), 120 discovered test files:
  - `changed: ["tests/sdw_config.test.cjs"]` → `mode: "full"`, `fallbackReason: "shared-delta"`, `selected: 0/120`
  - `changed: ["skills/sdw-config/scripts/sdw_config.cjs"]` → `mode: "affected"`, `fallbackReason: null`, `selected: 91/120`
  - `changed: [".sdw/config.json"]` → `shared-delta` (intended)
  - `changed: ["README.md"]` → `empty-selection` (intended)
- Existing fixtures: `setupAffectedRepo` (`tests/sdw_refinement_gates.test.cjs` line 470) builds `src/alpha.cjs`, `src/beta.cjs` (requires alpha), `src/gamma.cjs`, `src/lonely.cjs`, and matching test files. Selector assertions: direct mapping (line 749), shared-delta (line 773), empty-selection (line 785), selection-too-broad (line 797), selector-error (line 809).
- `DYNAMIC_RE` and `hasDynamicSpecifier` are module-internal; `module.exports` (lines 391-404) exports `selectAffectedTests`, `discoverTestFiles`, `computeChangedFiles`, `isTestFile`, `isSharedInfrastructure`, and `resolveTestScope`, so tests must observe the fix through `selectAffectedTests`. `SPECIFIER_RE` (line 182) already captures only quoted specifiers and is not part of this defect.

### Ordered steps

1. Add a local `stripStringsAndComments(content)` helper to `skills/sdw-run/scripts/test_selection.cjs`. Scan once and replace with spaces: line comments (`//`), block comments (`/* ... */`), single- and double-quoted strings (honoring backslash escapes), and template-literal text. Preserve newlines so positions and line structure stay stable. Inside a template literal, retain `${ ... }` expressions as code (with brace nesting) so a genuine dynamic require in an interpolation is not hidden. CommonJS and Node standard library only.
   Done when: a probe of content containing `require('fs')`, a single-quoted string with `require(\'fs\')`, `// require(x)`, and `/* import(x) */` produces no `DYNAMIC_RE` match, while `require(someVar)` and `import(someVar)` still match.

2. Change `hasDynamicSpecifier` to test `DYNAMIC_RE` against the stripped content instead of the raw content. Keep the source-extension guard and the existing read-error behavior (returns false, no throw) unchanged.
   Done when: the live probe for `changed: ["tests/sdw_config.test.cjs"]` returns `mode: "affected"`, `fallbackReason: null`, and a `selected` entry for that file; a fixture file containing `require(someVar)` still returns `mode: "full"` with `fallbackReason: "shared-delta"`.

3. Add regression tests to `tests/sdw_refinement_gates.test.cjs` next to the existing 00152 selector fixtures: (a) a test file whose only `require(` occurrences are string-embedded (escaped and unescaped quotes) or commented selects itself; (b) a fixture file with a genuine `require(variable)` and one with dynamic `import(variable)` widen to full with `shared-delta`; (c) the existing direct, transitive, shared-delta, empty-selection, selection-too-broad, and selector-error assertions stay unchanged.
   Done when: the new tests fail against the current module (red), pass after step 2 (green), and the existing selector assertions still pass; record the red/green result in the delivery evidence.

4. Run the targeted 00152/00153 test files and then the full suite on Node 22, and record both results.
   Done when: the targeted command and `npm test` exit 0 under Node 22.

Exact files and symbols: `skills/sdw-run/scripts/test_selection.cjs` (`DYNAMIC_RE`, `hasDynamicSpecifier`, new `stripStringsAndComments`), `tests/sdw_refinement_gates.test.cjs` (`setupAffectedRepo`, selector fixture tests).

### Acceptance Criteria

- AC1: When a changed test file contains `require(` only inside string literals (including escaped-quote forms such as `require(\'fs\')`), the system shall select that test file with `mode: "affected"`, `fallbackReason: null`, and the file present in `selected`.
- AC2: When a fixture contains a genuine dynamic specifier in code (`require(variable)` or dynamic `import(variable)`), the system shall widen to the full suite with `fallbackReason: "shared-delta"`.
- AC3: While the existing affected-selection fixtures (direct, transitive, shared-delta, empty-selection, selection-too-broad, selector-error) are exercised, the system shall keep their recorded `fallbackReason` values.
- AC4: When the targeted 00152/00153 test files and the full `npm test` suite run on Node 22, the system shall report no test failures.

## Invariants & Edge Cases

- Producers: `hasDynamicSpecifier` in `skills/sdw-run/scripts/test_selection.cjs` is the single producer of the dynamic-specifier signal; `stripStringsAndComments` is a private helper with no other caller.
- Consumers: `selectAffectedTests` is the only in-module consumer, and `runVerificationGates` (`skills/sdw-run/scripts/sdw_run.cjs`), `sdw-ship-pr` review-fix verification, and `sandbox.cjs` promote gates consume its `{ selected, total, mode, fallbackReason }` result. The result shape and reason values do not change.
- Ordering keys: none. Selection is a pure function of the changed-path set, file contents, and config; the changed list is deduplicated and sorted, so no timestamp, mtime, or sequence ordering applies.
- Legacy data: no on-disk format changes. Run-state manifests written before the fix with `fallbackReason: "shared-delta"` remain readable and are not rewritten.
- Multi-attempt and failure-after-success sequences: the Step 4 fix-attempt loop re-runs selection after each fix; a file that gains a genuine dynamic specifier during an attempt still widens to full on that attempt. Unreadable files keep today's behavior (`hasDynamicSpecifier` returns false without throwing), which this spec does not change.
- Escaped quotes and comments: `require(\'fs\')` inside a single-quoted string, `require(\"fs\")` inside a double-quoted string, `// require(x)`, and `/* import(x) */` are all non-dynamic. Unterminated strings or comments fail closed: leave the remaining content unstripped so the selector may widen to full rather than narrowing incorrectly.
- Template literals: literal text is stripped, but `${ ... }` expressions remain code; if an implementation cannot separate them safely, it keeps the template content unstripped so the selector widens (fail-closed) instead of hiding a real dynamic specifier.

## Negative scenarios

- A fixture file with `require(variable)` in code: expect `mode: "full"` and `fallbackReason: "shared-delta"`, not affected selection.
- A fixture file with dynamic `import(variable)`: expect `mode: "full"` and `fallbackReason: "shared-delta"`.
- A fixture with an unterminated string or unclosed block comment around a `require(`: expect the selector to stay fail-closed (full with `shared-delta`) rather than silently narrowing.
- A changed test file that is unreadable: expect no throw and today's non-dynamic result; this is documented existing behavior, not a regression.
- A changed test file with `require(\'fs\')` in a string plus a real `require(dep)` in code: expect `shared-delta` because the genuine dynamic specifier still wins.

## Validation

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00164-us-242-fix-sdw-run-test-selection-dynam.md` exits 0.
- `node --test tests/sdw_refinement_gates.test.cjs tests/sdw_00152_review_fix_round1.test.cjs tests/sdw_00152_review_fix_round2.test.cjs tests/sdw_00152_step8_thread_fix.test.cjs tests/sdw_00153_review_fix_round1.test.cjs tests/sdw_00153_review_fix_round2.test.cjs tests/sdw_enable_testing_features.test.cjs` exits 0 on Node 22.
- `npm test` exits 0 on Node 22 (full suite).
- Live probe after the fix: `node -e "const s=require('./skills/sdw-run/scripts/test_selection.cjs'); const r=s.selectAffectedTests({root:process.cwd(),changed:['tests/sdw_config.test.cjs']}); console.log(r.mode, r.fallbackReason, r.selected.length + '/' + r.total)"` prints `affected null <n>/120` with the changed file in `selected`.

## Memory Reconciliation

- Consulted: `node skills/sdw-memory/scripts/sdw_memory.cjs query "242 test_selection dynamic specifier string require" --backend auto` returned 5 hints: the constitution entry `.sdw/specs/constitution/area-general.md`, a 00152 run history artifact, the vault trap `surgical-diff-hygiene` (avoid reformatting adjacent code), and 00152 judge diff history. No consulted trap describes the dynamic-specifier false positive.
- Fixed by this spec: n/a because no consulted trap describes this defect.
- Not fixed: `surgical-diff-hygiene` is an authoring hygiene rule, not a defect this specification changes; it is honored by limiting the change to `hasDynamicSpecifier`, its private helper, and the selector tests.

<!-- Decision Gate: [state_persistence] -> (Recommended) Persist to .sdw/state/{runId}.state.json -->
```
