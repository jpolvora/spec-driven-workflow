---
id: "423"
slug: 00423-us-423-reject-symlinked-conformance-roo
title: "Reject symlinked conformance root and spec directories that escape the project"
source: github
sourceIssue: 423
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/423
type: feature
status: implemented
specDate: 2026-12-27
---
# Reject symlinked conformance root and spec directories that escape the project

**Goal:** Update `discoverConformanceTests` in `skills/sdw-run/scripts/conformance_tests.cjs` so a `tests/conformance` or `tests/conformance/{specSlug}` directory symlink that resolves outside the project root or conformance root fails closed with exit code `2` and executes zero files.

**Why:** Post-merge `sdw-watch-verify` probing of PR #422 (spec `00418`, merge `03b8f784`) confirmed the file-level escaping and broken symlink checks pass, but the directory roots are followed via `fs.statSync` and `fs.realpathSync` without containment validation. In isolated `/tmp` probes, `tests/conformance/spec-link -> /tmp/outside/spec-link` and `tests/conformance -> /tmp/outside/conformance` both executed an outside test file with exit code `0` instead of failing closed, bypassing the project-root traversal boundary from specs `00407` and `00418`.

**User-visible change:** Running `conformance_tests.cjs run` or `check` when the conformance root or active spec directory is an escaping symlink exits with code `2`, reports an actionable symlink error, and never traverses or executes files outside the project.

**Scope:** Harden directory-root resolution in `discoverConformanceTests` and add regression coverage in `tests/sdw_conformance_tests.test.cjs`.

**Out of scope:** Product suite selection, disposition records, config schemas, and normal directory behavior.

**Human-owned decisions:** None — confirmed traversal gap discovered by `sdw-watch-verify` after PR #422.

### Design Intent

Treat both conformance directory roots as untrusted paths: resolve and verify they stay inside the project root and the real `tests/conformance` root before walking, and reject symlinked roots that escape those boundaries with exit code `2`. Preserve existing absent-directory skip and normal-directory behavior.

## Implementation Plan

### Prior Work Sweep

Inspected `skills/sdw-run/scripts/conformance_tests.cjs` (`discoverConformanceTests`, `runCli`) at merge `03b8f784`, `tests/sdw_conformance_tests.test.cjs`, specs `00407` and `00418`, and the PR #422 diff. Confirmed `discoverConformanceTests` checks `entry.isSymbolicLink()` only for entries inside the directory and validates `realChild` against `realDir`, while `absDir` itself is followed without verifying `realDir` stays inside `absRoot` or the conformance root. Queried memory through `sdw-memory`: no existing trap or spec conflicts with this fix.

### Ordered Steps

1. Update `skills/sdw-run/scripts/conformance_tests.cjs` (`discoverConformanceTests`, `runCli`) to inspect the `tests/conformance` root and `tests/conformance/{specSlug}` directory with `lstatSync`/`realpathSync` and throw a symlink traversal error mapped to exit code `2` whenever either resolves outside the project root or conformance root.
   - Done when: `run --spec spec-link --root <tmp>` exits `2` and executes zero files when `tests/conformance/spec-link` or `tests/conformance` itself is a symlink to an outside directory.

2. Add regression tests in `tests/sdw_conformance_tests.test.cjs` for both symlinked `tests/conformance` and symlinked `tests/conformance/{specSlug}` roots, using an outside marker file to assert zero execution.
   - Done when: `node --test tests/sdw_conformance_tests.test.cjs` passes with exit code `0`.

### Exact Files and Symbols

- `skills/sdw-run/scripts/conformance_tests.cjs` (`discoverConformanceTests`, `runCli`)
- `tests/sdw_conformance_tests.test.cjs`

### Acceptance Criteria

- AC1: When `tests/conformance` is a symlink resolving outside the project root, the conformance test runner shall fail closed with exit code `2` and execute zero files.
- AC2: When `tests/conformance/{specSlug}` is a symlink resolving outside the project root or conformance root, the conformance test runner shall fail closed with exit code `2` and execute zero files.
- AC3: When `node --test tests/sdw_conformance_tests.test.cjs` is run, the system shall pass with regression coverage for both symlinked directory-root cases.

## Invariants & Edge Cases

- **Producers & consumers:** `conformance_tests.cjs` is consumed by `sdw-run` Step 4 and `sdw-ship-pr` Step 8; both must observe fail-closed exit code `2` for escaping directory roots.
- **Ordering keys:** n/a (directory walk order remains deterministic sorted POSIX paths).
- **Legacy data:** Normal directories with no symlinked roots and absent conformance directories keep existing skip (`no-conformance-tests`) behavior unchanged.
- **Multi-attempt/failure-after-success sequences:** Removing the offending directory symlink restores normal discovery on the next `run` or `check` call.

### Negative scenarios

- `tests/conformance/spec-link -> /tmp/outside/spec-link` with `outer.test.cjs` inside must exit `2` and never create a marker or execute `outer.test.cjs`.
- `tests/conformance -> /tmp/outside/conformance` must exit `2` and never traverse or execute external tests.

### Validation commands

- `node --test tests/sdw_conformance_tests.test.cjs`
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>`

## Memory Reconciliation

- Consulted: `sdw-memory.cjs query` during watch-verify returned no conflicting trap or spec for conformance directory-root symlink containment.
- Fixed by this spec: n/a (newly filed watch-verify follow-up issue).
- Not fixed: n/a.
