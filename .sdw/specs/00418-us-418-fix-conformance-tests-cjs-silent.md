---
id: "418"
slug: 00418-us-418-fix-conformance-tests-cjs-silent
title: "Fix conformance_tests.cjs silently skipping symlinks instead of failing closed with exit 2"
source: github
sourceIssue: 418
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/418
type: feature
status: implemented
specDate: 2026-12-27
---
# Fix conformance_tests.cjs silently skipping symlinks instead of failing closed with exit 2

**Goal:** Update `discoverConformanceTests` in `skills/sdw-run/scripts/conformance_tests.cjs` so a symlink inside `tests/conformance/{specSlug}/` (especially one traversing outside the project root or `tests/conformance/`) fails closed with exit code `2` instead of silently returning `status: "skipped"` with exit code `0`.

**Why:** Isolated `/tmp` `sdw-verify` probing of PR #417 (spec `00407`, commit `01649b00`) tested the spec's negative scenario: *"A conformance file symlink or path traversing outside the project root: expect the conformance command to fail closed with exit code `2` and no file execution."* While `conformance_tests.cjs run` did not execute the target file, it silently skipped the symlink during `readdirSync` (`withFileTypes: true` where `isFile()` is `false` for symbolic links) and exited `0` with `{"spec":"00407-sym","files":[],"status":"skipped","reason":"no-conformance-tests"}`.

**User-visible change:** Running `conformance_tests.cjs run` or `check` on a conformance directory containing a symlink that escapes the project root (or `tests/conformance/`) fails closed with exit code `2` and an actionable error message, matching spec `00407`.

**Scope:** Update `discoverConformanceTests` (and symlink inspection) in `skills/sdw-run/scripts/conformance_tests.cjs` and add a regression test in `tests/sdw_conformance_tests.test.cjs`.

**Out of scope:** Altering product suite selection, disposition reporting, or config schemas.

**Human-owned decisions:** None — confirmed negative-scenario gap discovered by `sdw-watch-verify --auto` on PR #417.

### Design Intent

Make conformance discovery fail closed for symlink hazards: a symlink inside `tests/conformance/{specSlug}/` is acceptable only when it resolves inside that conformance directory and the project root are verifiable; broken or escaping symlinks throw during discovery so the CLI exits with code `2` before executing any file. Normal directories and absent conformance directories keep their existing behavior.

## Implementation Plan

### Prior Work Sweep

Inspected `skills/sdw-run/scripts/conformance_tests.cjs` (`discoverConformanceTests`, `runCli`), `tests/sdw_conformance_tests.test.cjs`, spec `00407` (negative scenarios), and `skills/sdw-spec/references/spec_standard.md`. The current discovery walk recognizes `entry.isSymbolicLink()` and checks `fs.realpathSync`, but silently `continue`s for escaping symlinks and swallows broken-symlink errors, returning an empty file list (`status: "skipped"`, exit `0`); `runCli` already maps thrown discovery errors to exit code `2`. Queried memory through `sdw-memory`: no conflicting trap or spec.

### Ordered Steps

1. Update directory traversal in `skills/sdw-run/scripts/conformance_tests.cjs` (`discoverConformanceTests`) to check `entry.isSymbolicLink()` explicitly, resolve `fs.realpathSync` (or catch broken symlinks), and throw a traversal/symlink error mapped to exit code `2` whenever a symlink points outside `tests/conformance/{specSlug}/` or outside the project root.
   - Done when: `node skills/sdw-run/scripts/conformance_tests.cjs run --spec 00407-sym --root <tmp>` exits with code `2` and executes zero files when `link.test.cjs` points outside `<tmp>`.

2. Add a regression test in `tests/sdw_conformance_tests.test.cjs` covering both an escaping file symlink and a broken/escaping directory symlink inside `tests/conformance/{specSlug}/`.
   - Done when: `node --test tests/sdw_conformance_tests.test.cjs` passes with exit code `0`.

### Exact Files and Symbols

- `skills/sdw-run/scripts/conformance_tests.cjs` (`discoverConformanceTests`, `runConformanceTests`, `runCli`)
- `tests/sdw_conformance_tests.test.cjs`

### Acceptance Criteria

- AC1: When `tests/conformance/{specSlug}/` contains a symlink pointing outside `tests/conformance/{specSlug}/` or outside the project root, the conformance test runner shall fail closed with exit code `2` and execute zero files.
- AC2: When `tests/conformance/{specSlug}/` contains a broken symlink, the conformance test runner shall fail closed with exit code `2` rather than silently skipping it as `no-conformance-tests`.
- AC3: When `node --test tests/sdw_conformance_tests.test.cjs` is run, the system shall pass with regression coverage for escaping and broken symlinks.

## Invariants & Edge Cases

- **Producers & consumers:** `conformance_tests.cjs` is consumed by `sdw-run` Step 4 and `sdw-ship-pr` Step 8; both must see the fail-closed exit code `2` rather than a false `skipped` status.
- **Ordering keys:** n/a (directory walk order remains deterministic sorted POSIX paths).
- **Legacy data:** Normal directories with no symlinks and specs with no `tests/conformance/{specSlug}/` directory keep existing `skipped` (`no-conformance-tests`) behavior unchanged.
- **Multi-attempt/failure-after-success sequences:** Removing the offending symlink allows subsequent `run`/`check` calls to succeed cleanly.

### Negative scenarios

- Symlink `tests/conformance/00407-sym/link.test.cjs -> /tmp/outside/evil.test.cjs` must exit `2` and never execute `evil.test.cjs`.
- Directory symlink `tests/conformance/00407-sym/sub -> /tmp/outside` must exit `2` and never traverse or execute files outside the root.

### Validation commands

- `node --test tests/sdw_conformance_tests.test.cjs`
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>`

## Memory Reconciliation

- Consulted: n/a because this issue was filed automatically by `sdw-watch-verify --auto` from isolated `/tmp` verification of PR #417 (`01649b00`).
- Fixed by this spec: n/a (newly filed bugfix issue).
- Not fixed: n/a.
