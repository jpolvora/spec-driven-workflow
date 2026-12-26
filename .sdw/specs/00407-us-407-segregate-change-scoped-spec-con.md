---
id: "407"
slug: 00407-us-407-segregate-change-scoped-spec-con
title: "Segregate change-scoped spec conformance tests from the product validation suite"
source: github
sourceIssue: 407
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/407
type: feature
status: implemented
specDate: 2026-12-26
---
# Segregate change-scoped spec conformance tests from the product validation suite

Goal: Introduce a first-class two-suite test model: change-scoped spec conformance tests that validate one spec and the agent's work during its run, versus durable product validation tests that stay in the regression suite forever. Keep product pre-PR and CI time proportional to durable product contracts, not to the number of delivered specs.

Why: Every delivered spec adds 10-15 tests and no tests are removed. In this repository on 2026-12-26, `tests/` holds 201 `*.test.cjs` files with about 3,735 `test(...)` calls; `git log --since=2026-12-15 --name-status -- tests` shows 87 test files added, 389 modified, and 0 deleted in 11 days. The full product command `npm test` (`node --test tests/*.test.cjs`) runs at the `sdw-ship-pr` pre-PR gate under `runAllTests`, three times per pull request in `.github/workflows/ci.yml` (Node 22/24/26), and again in `release.yml`. Affected-test selection (specs 00152/00153) and gate-record dedupe (spec 00178) cut repeated runs, but the full gate still executes every test file ever added. Many spec tests pin implementation details, prompt strings, internal wiring, or one-spec edge cases; they are change evidence, not permanent product contracts. Mixing both in one suite makes CI and pre-PR latency grow with every spec.

User-visible change:
- Top-level `tests/` stays the product validation suite. `npm test`, `verification.testCommand`, the Step 8 ship gate, and CI execute only product tests.
- Change-scoped spec conformance tests live under `tests/conformance/{specSlug}/`. Product test discovery and affected-test selection exclude that directory, so conformance tests stay outside `npm test` and historical CI runs.
- A deterministic conformance command runs only the active spec's conformance files: `sdw-run` Step 4 records it as `gates.conformance`, and `sdw-ship-pr` runs it as a pre-PR gate beside the product suite.
- Before a spec is delivered, every conformance test is dispositioned: promoted into top-level `tests/` as a durable product regression test, or retired (deleted). The pre-PR gate fails closed when `tests/conformance/{specSlug}/` still holds undisposed test files, and the delivery evidence names promoted and retired files.
- An inventory report lists existing spec-numbered test files as migration candidates; no existing test is moved or deleted in this delivery.

Scope: two-suite convention and shared module; config key `verification.conformanceTestCommand`; `sdw-run` Step 4 conformance gate; `sdw-ship-pr` pre-PR conformance and disposition gates; product discovery/selection exclusion of conformance paths; agent instruction, contract, and documentation updates; regression tests; read-only inventory of existing tests.

Out of scope: bulk reclassification of the current corpus; altering selection mechanics; judge scoring; issue #406 harness work.

Human-owned decisions:
- Delivery disposition enforcement point and mechanism: block Step 8 pre-PR until each conformance file is promoted or retired (recommended), versus retain conformance suites in-tree with archive-time cleanup.
- Whether CI must rerun the current spec's conformance suite before merge, or trust the local Step 4/Step 8 conformance evidence plus promoted product tests.
- Whether the conformance directory stays fixed at `tests/conformance/{specSlug}/` in v1 or becomes configurable for consumer projects with different test layouts.

## Implementation Plan

### Prior Work Sweep

Reviewed `skills/sdw-run/scripts/sdw_run.cjs` (`runVerificationGates`, `gates.test`, Step 8 internal gate), `skills/sdw-run/scripts/test_selection.cjs` (`discoverTestFiles`, `selectAffectedTests`, `isTestFile`, `resolveTestScope`), `skills/sdw-run/scripts/gate_record.cjs` (tree-hash gate record reuse), `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs` (pre-PR board, `runAllTests` gate, review-fix verification), `skills/sdw-config/scripts/sdw_config.cjs` (`verification` defaults, schema, validation), `skills/sdw-spec/scripts/spec_index.cjs` (`archiveSpec`), `skills/sdw-spec/scripts/spec_creator.cjs`, `.github/workflows/ci.yml`, `.github/workflows/release.yml`, `package.json`, `skills/sdw-run/templates/test-author-instructions.md`, `skills/sdw-run/templates/test-discipline.md`, `skills/sdw-run/templates/role_briefs.md`, and specs 00151/00152/00153/00164/00178. Searched the memory vault for `conformance test`, `test suite growth`, `gate record affected test selection`, and `test segregation`: no matching records. Existing open issue #406 splits deterministic harness-contract tests from opt-in live CLI integration tests; it is a different axis and neither conflicts with nor replaces this split.

### Evidence (verified in this repository, 2026-12-26)

- `tests/` contains 201 `*.test.cjs` files and about 3,735 `test(...)` invocations (`node -e` scan); 44 files carry spec-numbered names such as `tests/sdw_00161_parallel_dag_config.test.cjs` and `tests/sdw_00166_project.test.cjs`.
- `git log --since=2026-12-15 --name-status -- tests` reports 87 added files, 389 modified files, 0 deleted files.
- `package.json` line 11: `"test": "node --test tests/*.test.cjs"`; top-level glob excludes nested directories already, which supports a nested conformance root without changing `npm test`.
- `.github/workflows/ci.yml` lines 13-63: matrix `node-version: [22, 24, 26]`, each job runs `npm test`; `.github/workflows/release.yml` line 67 repeats `npm test`; `node skills/sdw-run/scripts/node_version_check.cjs` is the `pretest` hook.
- `.sdw/config.json`: `enableTestingFeatures: true`, `runAllTests: true`, `verification.testCommand: "npm test"`, `verification.testScope: "affected"`, `verification.affectedTestCommand: "node --test {files}"`; `implementation.testPatterns` defaults to `["tests/**", "**/*.test.*", "**/*.spec.*"]`.
- `skills/sdw-run/scripts/test_selection.cjs` `discoverTestFiles` walks files and applies `testPatterns`; a nested `tests/conformance/{slug}/*.test.cjs` matches both `tests/**` and `**/*.test.*`, so product selection would include conformance files unless excluded.
- `skills/sdw-run/scripts/sdw_run.cjs` `runVerificationGates` (line 1344) writes `gates.test`; Step 4 records `scope`, `fallbackReason`, `selected`, `total`, `durationMs`, `selectorMs`, and `treeFingerprint`. `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs` (line 2380 onward) runs the `runAllTests` product gate, reuses the Step 4 gate record on an identical tree hash, and appends `prePrBoard` rows.
- `skills/sdw-run/templates/test-author-instructions.md` directs test authors to write failing tests for assigned acceptance criteria without a suite classification; `skills/sdw-run/templates/test-discipline.md` defines focused worker checks and declared regression tests.
- No `tests/conformance/` directory, conformance config key, disposition record, or test-suite classification exists today.

### Ordered steps

1. **Create the shared conformance module and CLI anchor.** Add `skills/sdw-run/scripts/conformance_tests.cjs` (Node.js standard library only) exporting `CONFORMANCE_ROOT` (`tests/conformance`), `conformanceDir(specSlug)`, `isConformancePath(rel)`, `discoverConformanceTests(root, specSlug, testPatterns)`, `resolveConformanceCommand(verification, files)`, and a deterministic CLI with `run --spec <slug>`, `check --spec <slug>`, and `inventory`. `run` discovers `tests/conformance/{specSlug}/*.test.cjs`, substitutes quoted files into the command template, executes it, and exits `0` on pass, `1` on test failure, `2` on invalid/unreadable input. `check` reports remaining undisposed conformance files per spec. `inventory` emits a read-only JSON/Markdown report of existing `tests/*.test.cjs` files with spec-numbered names or explicit spec references as migration candidates. Reject path traversal and invalid slugs fail-closed; normalize paths to `/`.
   Done when: unit checks show discovery only returns the named spec's files, a command template with `{files}` quotes paths for POSIX and Windows, `run` returns `0`/`1`/`2` on passing/failing/invalid fixtures, and `inventory` writes no files.

2. **Add config plumbing for the conformance command.** Add `verification.conformanceTestCommand` (string or null, default `"node --test {files}"`) to `skills/sdw-config/scripts/sdw_config.cjs` `DEFAULT_CONFIG`, `DEFAULT_SCHEMA`, and enum/type validation; mirror it in `skills/sdw-config/references/config.schema.json`, `.sdw/config.schema.json`, `skills/sdw-config/references/config_spec.md`, and `.sdw/config.json`. Keep `testCommand`, `affectedTestCommand`, `testScope`, and `runAllTests` semantics unchanged.
   Done when: `node skills/sdw-config/scripts/sdw_config.cjs check --root .` accepts the template config, rejects a non-string/non-null `verification.conformanceTestCommand` naming the key, and existing config tests remain green.

3. **Exclude conformance paths from product discovery and affected selection.** Update `skills/sdw-run/scripts/test_selection.cjs` so `discoverTestFiles` and `selectAffectedTests` exclude `tests/conformance/**` from product test discovery and product affected-type selection while `isTestFile` continues to recognize conformance files as tests for `implementation.testPatterns` consumers; active-spec conformance files are selected explicitly by slug through `conformance_tests.cjs`. Keep the `package.json` `test` script product-only.
   Done when: fixtures assert a changed conformance file is not selected as an affected product test, `discoverTestFiles(root, ['tests/**'])` returns zero conformance paths, and `node --test tests/*.test.cjs` does not execute a fixture under `tests/conformance/`.

4. **Wire the Step 4 conformance gate.** In `skills/sdw-run/scripts/sdw_run.cjs` `runVerificationGates`, run the active spec's conformance files through `conformance_tests.cjs` when `enableTestingFeatures` is true and the spec has conformance tests; record `gates.conformance` with `status`, `command`, `files`, `durationMs`, `treeFingerprint`, and selected/total counts. Re-run conformance inside the existing fix-attempt loop after production edits. When the spec has no conformance directory, record `{ status: "skipped", reason: "no-conformance-tests" }`; when `enableTestingFeatures` is false, record the same skipped reason as the product test gate and invoke no command. A failing conformance gate fails Step 4 and blocks delivery through the existing failed-gate path.
   Done when: a fixture spec executes only its own `tests/conformance/{slug}` files, records `gates.conformance` in run state, a failing conformance test blocks Step 4, an absent directory records the named skip reason, and existing Step 4 product-gate behavior is unchanged.

5. **Wire the Step 8 pre-PR conformance and disposition gates.** In `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs`, add two `prePrBoard` rows beside `tests`: `conformance` runs the active spec's conformance files via `conformance_tests.cjs` (fail closed on failure); `conformance-disposition` fails closed and lists the files when `tests/conformance/{specSlug}/` still contains test files after disposition. Record delivered disposition evidence naming promoted and retired files in the report and in `.sdw/state/{specSlug}.conformance-disposition.json` (versioned plain JSON, written atomically, resolved through the configured state directory). Promoted files live under top-level `tests/`; retired files are removed from the tree. Dry-run reports both rows as skipped; standalone `sdw-ship-pr --spec <slug>` and delegated `--run-id` modes share the same evaluation.
   Done when: a fixture with a leftover conformance file fails the `conformance-disposition` row before push or PR creation and names the file; a fully promoted or retired spec passes; a failing conformance test fails the `conformance` row; the existing `tests` product gate record and reuse behavior are unchanged.

6. **Integrate disposition into the agent workflow and prompts.** Update `skills/sdw-run/templates/test-author-instructions.md`, `skills/sdw-run/templates/test-discipline.md`, `skills/sdw-run/templates/role_briefs.md` (`test_author`, `implementation`, `conformance_judge`, `code_reviewer`, `review_fixer`), `skills/sdw-run/references/orchestrator_protocol.md` (Step 4 gates, Step 6 delivery guard, Step 8 delegation), `skills/sdw-ship-pr/references/ship_protocol.md` (gate table), and `skills/sdw-spec/references/spec_standard.md` with the classification rule: if a test would still be valid after rewriting the implementation without changing the external contract, it belongs in the product suite; otherwise it is a change-scoped conformance test under `tests/conformance/{specSlug}/`. Specs declare durable regression tests in top-level `tests/` and conformance-only validation tests under `tests/conformance/{specSlug}/`. The delivery/cleanup flow dispositions every conformance file before Step 8 passes.
   Done when: rendered worker, fixer, judge, and reviewer briefs state the classification rule and conformance path; no instruction directs spec-scoped validation tests into the top-level product suite.

7. **Keep CI and release product-only and pin the separation.** Verify `.github/workflows/ci.yml` and `.github/workflows/release.yml` remain on `npm test` product execution, and add a regression test proving `node --test tests/*.test.cjs` does not execute `tests/conformance/**`. Document in `skills/sdw-run/references/orchestrator_protocol.md` that CI runs only the durable product suite and that conformance evidence lives in the run/ship gates.
   Done when: the CI command with a fixture conformance test present executes zero conformance tests, workflow files need no product-suite weakening, and the pinning test passes.

8. **Sync docs, glossary, and site.** Add glossary entries for product validation suite and spec conformance suite, update `FEATURES.md` and `README.md` test-suite claims, and when claims change update `docs/index.html` copy and regenerate the island with `node scripts/build-site.cjs` (never hand-edit the island), then run site tests.
   Done when: no document claims every delivered spec test enters the permanent product suite; `GLOSSARY.md` defines both suite types; site tests pass.

9. **Pin the behavior with regression tests.** Add `tests/sdw_conformance_tests.test.cjs` covering module discovery, command substitution, run exit codes, disposition check, and inventory; extend `tests/sdw_config.test.cjs` for the new key; extend `tests/sdw_ship_pr.test.cjs` and `tests/sdw_00152_review_fix_round1.test.cjs` (or focused new fixtures) for Step 4 `gates.conformance`, pre-PR `conformance` and `conformance-disposition` rows, promoted/retired paths, dry-run skips, and selector exclusion.
   Done when: new tests fail before implementation, pass after, and existing product tests stay green.

### Exact files and symbols

- `skills/sdw-run/scripts/conformance_tests.cjs` (new: `CONFORMANCE_ROOT`, `conformanceDir`, `isConformancePath`, `discoverConformanceTests`, `resolveConformanceCommand`, CLI `run`/`check`/`inventory`)
- `skills/sdw-run/scripts/sdw_run.cjs` (`runVerificationGates`, `gates.conformance`, Step 4 fix-attempt loop)
- `skills/sdw-run/scripts/test_selection.cjs` (`discoverTestFiles`, `selectAffectedTests`, `isTestFile`)
- `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs` (`prePrBoard` rows `conformance` and `conformance-disposition`, test gate block, report JSON)
- `skills/sdw-config/scripts/sdw_config.cjs` (`DEFAULT_CONFIG`, `DEFAULT_SCHEMA`, validation), `skills/sdw-config/references/config.schema.json`, `.sdw/config.schema.json`, `skills/sdw-config/references/config_spec.md`, `.sdw/config.json`
- `skills/sdw-run/templates/test-author-instructions.md`, `skills/sdw-run/templates/test-discipline.md`, `skills/sdw-run/templates/role_briefs.md`, `skills/sdw-run/references/orchestrator_protocol.md`, `skills/sdw-ship-pr/references/ship_protocol.md`, `skills/sdw-spec/references/spec_standard.md`
- `tests/sdw_conformance_tests.test.cjs` (new), `tests/sdw_config.test.cjs`, `tests/sdw_ship_pr.test.cjs`, `tests/sdw_00152_review_fix_round1.test.cjs`
- `README.md`, `FEATURES.md`, `GLOSSARY.md`, `docs/index.html` (regenerated by `scripts/build-site.cjs`)

### Acceptance Criteria

- AC1: The system shall define the product validation suite as the top-level tests executed by the configured product test command and shall exclude `tests/conformance/**` from that command and from product affected-test selection.
- AC2: The system shall place change-scoped spec conformance tests under `tests/conformance/{specSlug}/` and expose a deterministic command that runs only that spec's conformance files and returns a pass or fail exit code.
- AC3: While a spec run executes a Step 4 verification gate, the system shall execute the active spec's conformance tests and record the result in `gates.conformance` with status, command, files, and duration.
- AC4: When the active spec has no conformance directory, the system shall record `gates.conformance` as skipped with reason `no-conformance-tests` and shall not fail the gate.
- AC5: When an active spec conformance test fails, the system shall fail the conformance gate and block delivery.
- AC6: When `sdw-ship-pr` evaluates pre-PR gates, the system shall run the active spec's conformance tests and fail closed listing the offending files when undisposed test files remain under `tests/conformance/{specSlug}/`.
- AC7: When a conformance test is promoted, the system shall move it into the top-level product suite so the product test command executes it; when it is retired, the system shall remove it and record the retirement in delivery evidence.
- AC8: The system shall keep CI product test execution free of `tests/conformance/**` and free of historical spec conformance suites.
- AC9: The system shall emit a read-only inventory of existing spec-numbered test files as migration candidates without deleting or moving any existing test.

## Invariants & Edge Cases

- Producers: `conformance_tests.cjs` produces discovery, command resolution, disposition checks, and the inventory report; `runVerificationGates` in `sdw_run.cjs` produces `gates.conformance`; `sdw_ship_pr.cjs` produces the pre-PR `conformance` and `conformance-disposition` board rows and the disposition record.
- Consumers: `sdw-run` Step 4/Step 5 judge evidence, `sdw-ship-pr` pre-PR gates, and `sdw-spec` archive/reporting consume the same module and disposition record; product `npm test` and CI consume only top-level product tests.
- Ordering keys: the Step 4 conformance gate runs with the test gate before Step 5 judge capture; the Step 8 conformance gate runs before the disposition check, and both run before push or PR creation; disposition records are keyed by spec slug and project-relative paths.
- Legacy data: existing top-level `tests/*.test.cjs` remain product validation untouched; specs without `tests/conformance/{specSlug}/` skip cleanly; legacy run states and configs without conformance fields read as skipped or default; legacy gate records without conformance fields stay reusable.
- Multi-attempt and failure-after-success sequences: each fix attempt re-runs conformance over the current files; a conformance file edit after a passing Step 4 gate invalidates prior evidence for the ship gate; repeated `sdw-ship-pr` runs with an already-complete disposition are idempotent; a failed disposition gate leaves files in place for retry.
- Portable paths: discovery, report entries, and CLI output normalize separators to `/`, quote file arguments, and reject traversal outside `tests/conformance/`.

### Negative scenarios

- A failing spec conformance test at Step 4: expect `gates.conformance.status: "failed"`, a failed Step 4 gate, and blocked delivery.
- A leftover undisposed conformance file at Step 8: expect `sdw-ship-pr` to exit non-zero naming the file before any push or PR call.
- An invalid `verification.conformanceTestCommand` value such as a number: expect `sdw-config check` to exit non-zero naming `verification.conformanceTestCommand` before any gate runs.
- `enableTestingFeatures: false`: expect conformance gates to record skipped and the conformance command never to spawn.
- A conformance file symlink or path traversing outside the project root: expect the conformance command to fail closed with exit code `2` and no file execution.
- A product suite with no conformance directory: expect `npm test` results and test counts to remain unchanged.

### Validation commands

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>`
- `node skills/sdw-config/scripts/sdw_config.cjs check --root .`
- `node --test tests/sdw_conformance_tests.test.cjs tests/sdw_config.test.cjs tests/sdw_ship_pr.test.cjs`
- `npm test`

## Out of Scope

| Feature | Reason |
|---------|--------|
| Bulk migration or retirement of the existing 201 test files | Needs coverage and AC audit; this delivery ships the mechanism plus a read-only inventory report first |
| Changing the deterministic-vs-live harness test split from issue #406 | Separate axis; both splits compose independently |
| Changing affected-test selection, gate-record dedupe, or judge gate reuse semantics | Existing mechanisms stay intact; conformance gates sit beside the product test gate |
| Scheduled nightly full conformance sweep | Change-scoped conformance files are disposed at delivery; revisit only if retained suites become a requirement |

## Assumptions & Open Questions

| Assumption | Chosen default | Rationale | Confirmed |
|------------|----------------|-----------|-----------|
| Delivery disposition enforcement | Promote to the product suite or retire before the Step 8 pre-PR gate passes | Prevents unbounded suite and CI growth while keeping durable regression value | n (maintainer to confirm) |
| Conformance directory layout | Fixed `tests/conformance/{specSlug}/` in v1 | Deterministic discovery without a new path knob matches existing repository conventions | y |
| Conformance command template | `verification.conformanceTestCommand` defaults to `node --test {files}` | Mirrors `verification.affectedTestCommand` token substitution across runners | y |
| Existing test corpus | Inventory report only in this delivery | Bulk reclassification risks coverage loss without review | y |
| CI conformance execution | CI stays product-only `npm test`; current-spec conformance runs in local run and ship gates | Conformance files are disposed at delivery, so historical suites cannot bloat CI | n (confirm if PR CI must rerun current-spec conformance before merge) |

## Memory Reconciliation

- Consulted: n/a because this issue records a new enhancement directive; vault search found no prior conformance-suite test records.
- Fixed by this spec: n/a because this issue is newly authored and not yet implemented.
- Not fixed: n/a because no defect is asserted by this issue body.
