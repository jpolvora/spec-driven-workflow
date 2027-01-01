---
id: "576"
slug: 00576-us-576-fix-sdw-run-include-exact-files
title: "fix(sdw-run): include Exact-files new paths in writeSetDeclarations and respect dependency order in dag_planner"
source: github
sourceIssue: 576
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/576
type: bugfix
status: implemented
specDate: 2026-12-31
---
# fix(sdw-run): include Exact-files new paths in writeSetDeclarations and respect dependency order in dag_planner

Goal: Fix two DAG planning and write-set enforcement defects in `sdw-run` so (1) `validateWriteSet` and `cmdTaskFinish` accept `writeSetDeclarations` for paths declared in `Exact files and symbols` (including not-yet-existing new files) rather than only paths returned by `extractSpecReferencedTargetFiles`, and (2) `dag_planner.cjs` keeps tightly coupled new leaf directory modules together ahead of existing consumer facades that import them.

Why: Observed during execution of spec `00573` (`run-1798750778353-00573-us-573-refactor-sdw-run-`), two defects blocked an honest task finish:
1. `dag_planner.cjs` inverted module dependency order across tasks: `task-1-impl` received the four existing consumer facades (`harness_adapters.cjs`, `sdw_runner.cjs`, `llm_config.cjs`, `sdw_config.cjs`) plus only `runners/base_runner.cjs`, while `task-2-impl` received `runners/registry.cjs` plus four runner implementations and `task-3-impl` received the remaining three runners plus docs. Because `task-1-test` (AC1–AC3) tests `runners/registry.cjs` and concrete runners, and the four consumer facades depend on `runners/registry.cjs`, `task-1-impl` could never satisfy its assigned criteria inside its write set.
2. `extractSpecReferencedTargetFiles` explicitly strips every path returned by `extractExactFiles`, returning only `['tests/sdw_config.test.cjs']` on `00573` while `extractExactFiles` returned all 20 declared files (including the 9 new `skills/sdw-run/scripts/runners/*.cjs` files). Because `cmdTaskFinish` passed only `extractSpecReferencedTargetFiles` to `validateWriteSet`, honest `writeSetDeclarations` for the specification's own declared new Exact files were rejected.

User-visible change: Workers implementing a specification that declares new leaf modules under `Exact files and symbols` receive DAG tasks ordered leaf-first (with sibling modules in a new leaf directory grouped contiguously ahead of existing consumer facades), and `task finish` accepts truthful `writeSetDeclarations` with a non-empty reason for any path declared in `Exact files and symbols` (including new files) while keeping hard rejection for unrelated, undeclared, empty-reason, `.sdw/state/`, and implementation-modified test paths.

Scope: Extend `validateWriteSet` in `skills/sdw-run/scripts/evidence_validator.cjs` and its caller `cmdTaskFinish` in `skills/sdw-run/scripts/sdw_run.cjs` to authorize declared `extractExactFiles` paths for `writeSetDeclarations`; update complex-unit ordering and Exact-files reassignment in `skills/sdw-run/scripts/dag_planner.cjs` to keep new leaf directory modules contiguous ahead of existing consumer facades; synchronize the write-set gate description in `skills/sdw-run/references/orchestrator_protocol.md` and `skills/sdw-run/templates/evidence-notes.md`; add durable nested regression tests inside `tests/sdw_run_evidence_schema.test.cjs` and `tests/sdw_dag_workflows.test.cjs`.

Out of scope: Static AST import-graph parsing across arbitrary programming languages, altering `dag.maxUnits` or `dag.maxFilesPerUnit` defaults, relaxing role segregation for implementation tasks, changing `00169` `exact-files-uncovered` refusal semantics, or modifying completed run states.

Human-owned decisions: Confirm the settled defaults in `## Assumptions & Open Questions` — using pre-implementation disk non-existence plus parent-directory grouping (not static AST parsing or hardcoded folder names) to identify new leaf directories, preserving `extractSpecReferencedTargetFiles` unchanged for planning while passing `exactFiles` explicitly into `validateWriteSet`, and keeping all new tests as nested `await t.test(...)` blocks inside existing product suites to honor the `00434` corpus ceiling (`1,938` top-level `test()` calls).

### Problem

1. **`dag_planner.cjs` inverted module dependency order across tasks:** On `00573`, `task-1-impl` received existing consumer facades (`harness_adapters.cjs`, `sdw_runner.cjs`, `llm_config.cjs`, `sdw_config.cjs`) and only `runners/base_runner.cjs`; `task-2-impl` received `runners/registry.cjs` + 4 runners; `task-3-impl` received the remaining 3 runners + docs. Because `task-1-test` (AC1–AC3) tests `runners/registry.cjs` and concrete runners, and consumer facades depend on `runners/registry.cjs`, `task-1-impl` could not satisfy its assigned criteria within its write set.
2. **`validateWriteSet` excludes declared `Exact files` (including new paths):** On `00573`, `dagPlanner.extractExactFiles(...)` returned all 20 declared paths (including the 9 new `skills/sdw-run/scripts/runners/*.cjs` files), whereas `dagPlanner.extractSpecReferencedTargetFiles(...)` subtracted `exactSet` and returned only `['tests/sdw_config.test.cjs']`, causing `evidenceValidator.validateWriteSet` to reject honest `writeSetDeclarations` for the specification's own declared new files.

### Expected behavior

1. `validateWriteSet` accepts `writeSetDeclarations` for files declared in `extractExactFiles` (including not-yet-existing new files) when paired with a non-empty reason, not only paths returned by `extractSpecReferencedTargetFiles`.
2. `dag_planner.cjs` keeps tightly coupled new leaf directories (`runners/*.cjs` + `registry.cjs`, and generally any new leaf directory modules imported by existing consumer facades) together ahead of existing consumer facades, rather than splitting `base_runner.cjs` from `registry.cjs` and assigning consumer facades to an earlier task.

### Design Intent

Fix the write-set extension anchor and complex DAG task file ordering with minimal, deterministic, language-agnostic changes that preserve `00169` write fencing, `00194` bounded extensions, and `00202` Exact-files coverage completeness without introducing runtime dependencies or regressions on all-existing specifications.

## Implementation Plan

### Prior Work Sweep

Verified directly against the current repository working tree:

- **`skills/sdw-run/scripts/evidence_validator.cjs` (`validateWriteSet`, lines 61–104):** Accepts `options = { taskRole, testPatterns, specReferencedFiles, writeSetDeclarations }`. Authorizes out-of-set `filesChanged` entries only when `referenced.has(normalized) && declarations.has(normalized)` (line 94), after enforcing implementation-role test-file rejection (lines 87–90). Has no `exactFiles` option.
- **`skills/sdw-run/scripts/sdw_run.cjs` (`cmdTaskFinish`, lines 7710–7742):** Calls `dagPlanner.extractSpecReferencedTargetFiles(specContent, targetRoot)` at line 7719 and passes only `specReferencedFiles` into `evidenceValidator.validateWriteSet` at line 7721. Immediately afterward (line 7740), it calls `dagPlanner.extractExactFiles(specContent, { targetRoot })` for Exact-file waiver checking, but never supplies those Exact files to `validateWriteSet`.
- **`skills/sdw-run/scripts/dag_planner.cjs`:**
  - `extractSpecReferencedTargetFiles` (lines 229–326) intentionally deletes every `exactSet` entry at line 323 (`if (exactSet.has(f)) files.delete(f)`) so `generateDagPlan` does not auto-absorb unassignable inline Exact files and break `00169`/`00202` `exact-files-uncovered` refusals (`tests/sdw_dag_workflows.test.cjs:1726`). Therefore `extractSpecReferencedTargetFiles` must keep its subtraction for planning, while `validateWriteSet` + `cmdTaskFinish` accept `exactFiles` directly.
  - `generateDagPlan` (lines 938–1616) receives `opts.blueprint.targetFiles` in whole-spec document order (where `Prior Work Sweep` mentions existing consumer facades before `Exact files` declares new leaf directories), slices `prodTargetFiles` flatly by index in `complex` mode (lines 1168–1174), and then runs the Exact-files reassignment loop (lines 1410–1458), which strips an already-assigned new leaf file (`runners/registry.cjs`) from `task-1-impl` and demotes it into `task-2-impl` when a downstream consumer AC (e.g. `00573` AC5) cites its full path.
  - `resolveDeclaredTargetFiles` (lines 187–211) already unions both `extractSpecReferencedTargetFiles` and `extractExactFiles` for turbo and batch counting; no change is needed there.
- **Documentation anchors:** `skills/sdw-run/references/orchestrator_protocol.md` (line 201) and `skills/sdw-run/templates/evidence-notes.md` (line 5) describe `writeSetDeclarations` as anchored only to normative-section references and need a one-clause sync to include declared `Exact files and symbols`.
- **Related prior specs and memory:** `00169` (write-set fencing and `exact-files-uncovered` refusal), `00194` (`writeSetDeclarations` bounded extensions and `extractSpecReferencedTargetFiles`), `00202` (Exact-files assignment completeness and `overflowUnit`), and trap `overflow-unit-finish-empty-acids` (overflow units with `coveredAcs: []`).
- **Corpus baseline (`00434`):** `node skills/sdw-run/scripts/conformance_tests.cjs audit --json` reports `87` files and `1,938` top-level `test()` calls against the ceiling of `100` files / `1,938` calls (`0` unexplained candidates). All new assertions must be added as nested `await t.test(...)` blocks inside existing top-level tests in `tests/sdw_run_evidence_schema.test.cjs` and `tests/sdw_dag_workflows.test.cjs` so the top-level count remains `1,938`.

### Steps

1. **Accept `exactFiles` in `validateWriteSet` and wire `cmdTaskFinish`.**
   In `skills/sdw-run/scripts/evidence_validator.cjs` (`validateWriteSet`), add optional `options.exactFiles` (array of project-relative paths normalized with `normalizeWriteSetPath`, excluding `.sdw/state/**` paths) and union it with `specReferencedFiles` when checking whether an out-of-set `filesChanged` entry with a non-empty `writeSetDeclarations` reason qualifies as an accepted extension. Keep implementation-role test-file rejection first so implementation tasks still cannot modify test files even when declared in `exactFiles`. In `skills/sdw-run/scripts/sdw_run.cjs` (`cmdTaskFinish`), extract `specExactFiles` via `dagPlanner.extractExactFiles(specContent, { targetRoot })`, filter out `.sdw/state/**` and the specification's own `.sdw/specs/<slug>.md` path, and pass `exactFiles: specExactFiles` to `evidenceValidator.validateWriteSet(...)`. Leave `dagPlanner.extractSpecReferencedTargetFiles` untouched so `00169`/`00202` planning refusals stay intact.
   Done when: `validateWriteSet` and `cmdTaskFinish` accept a `writeSetDeclarations` entry with a non-empty reason for a new or existing path from `extractExactFiles`, record it in `writeSetExtensions`, and reject missing declarations, empty reasons, unrelated paths, `.sdw/state/**` paths, and implementation test-file edits.

2. **Order new leaf directories ahead of existing consumer facades and prevent demotion in `dag_planner.cjs`.**
   In `skills/sdw-run/scripts/dag_planner.cjs` (`generateDagPlan`), before `complex` unit slicing, add a deterministic helper that partitions `prodTargetFiles` only when at least one non-markdown target does not yet exist on disk (`!fs.existsSync(path.join(targetRoot, file))`): place non-existing non-markdown files first, grouped contiguously by parent directory (`path.posix.dirname(file)`) in `Exact files` declaration order (falling back to original order), followed by existing files (consumer facades and docs) in their preserved relative order. When slicing `complex` units, keep any new leaf directory whose size is `<= maxFilesPerUnit` whole inside one unit without mixing existing consumer facades ahead of unfinished leaf directory units whenever remaining units can hold the existing files within `maxFilesPerUnit`. In the Exact-files reassignment loop (`dag_planner.cjs:1410–1458`), never demote an already-assigned new leaf file from an earlier implementation task to a higher-level task just because a downstream consumer AC cites its path. When all production targets already exist on disk, preserve the existing ordering and reassignment behavior identically.
   Done when: planning a `00573`-shaped fixture (non-existent leaf runner modules + existing consumer facades) places `base_runner.cjs` and `registry.cjs` together in `task-1-impl` ahead of all four existing consumer facades, and all existing `00169`/`00199`/`00200`/`00202` tests in `tests/sdw_dag_workflows.test.cjs` pass without modification.

3. **Synchronize write-set gate documentation and prompt notes.**
   Update the write-set gate sentence in `skills/sdw-run/references/orchestrator_protocol.md` (line 201) and the `writeSetDeclarations` bullet in `skills/sdw-run/templates/evidence-notes.md` (line 5) to state that out-of-set files referenced in a normative section or declared in `Exact files and symbols` (including newly created files) are accepted when accompanied by a non-empty reason.
   Done when: both files reflect the `Exact files` extension anchor and `node --test tests/sdw_run_evidence_schema.test.cjs` passes.

4. **Add durable regression tests within the `00434` corpus ceiling.**
   Add nested `await t.test(...)` blocks inside existing top-level tests in `tests/sdw_run_evidence_schema.test.cjs` (covering `validateWriteSet` accepting new and existing `exactFiles` with non-empty `writeSetDeclarations` reasons, and rejecting empty reason, missing declaration, unrelated path, `.sdw/state/**`, and implementation test-file edits) and `tests/sdw_dag_workflows.test.cjs` (covering a `00573`-shaped fixture with non-existent leaf runner modules + existing consumer facades, a smaller new leaf directory `<= maxFilesPerUnit` kept intact ahead of consumers, non-demotion of `registry.cjs` when a downstream AC cites it, and unchanged ordering when all targets exist on disk).
   Done when: `node --test tests/sdw_run_evidence_schema.test.cjs tests/sdw_dag_workflows.test.cjs`, `npm test`, and `node skills/sdw-run/scripts/conformance_tests.cjs audit --check` all exit `0` with top-level `test()` count remaining `1,938`.

Exact files and symbols:

- `skills/sdw-run/scripts/evidence_validator.cjs`: `validateWriteSet()` (lines 61–104), `normalizeWriteSetPath()`, `isTestFile()`
- `skills/sdw-run/scripts/sdw_run.cjs`: `cmdTaskFinish()` write-set enforcement block (lines 7710–7742)
- `skills/sdw-run/scripts/dag_planner.cjs`: `generateDagPlan()` complex unit ordering/slicing (lines 1138–1175) and Exact-files reassignment loop (lines 1410–1458); `extractExactFiles()`, `extractSpecReferencedTargetFiles()` (preserved unchanged)
- `skills/sdw-run/references/orchestrator_protocol.md`: Task Finish `Write-set gate` bullet (line 201)
- `skills/sdw-run/templates/evidence-notes.md`: `writeSetDeclarations` field guidance (line 5)
- `tests/sdw_run_evidence_schema.test.cjs`: durable nested subtests for `validateWriteSet` `exactFiles` acceptance and rejection (zero new top-level `test()` calls; honors `00434` ceiling)
- `tests/sdw_dag_workflows.test.cjs`: durable nested subtests for leaf-before-consumer ordering, directory co-location, non-demotion, and existing-file invariance (zero new top-level `test()` calls; honors `00434` ceiling)

## Acceptance Criteria

- AC1: When `validateWriteSet` evaluates `filesChanged` against a task write set, the system shall accept an out-of-set file declared in `options.exactFiles` when `writeSetDeclarations` supplies a non-empty reason and record the path and reason in `extensions`.
- AC2: When `cmdTaskFinish` validates a task write set, the system shall pass `dagPlanner.extractExactFiles` paths excluding `.sdw/state/` and the specification's own path alongside `extractSpecReferencedTargetFiles` so newly declared Exact files qualify for `writeSetDeclarations` extensions.
- AC3: If an out-of-set file is absent from both `specReferencedFiles` and `exactFiles`, lacks a non-empty declaration reason, targets `.sdw/state/`, or is a test file modified by an implementation task, then the system shall reject the file in `violations`.
- AC4: When `generateDagPlan` decomposes a complex specification containing new leaf directory modules not yet on disk alongside existing consumer facades, the planner shall order new leaf directories ahead of existing consumer facades.
- AC5: While slicing production files across complex DAG units, the planner shall keep sibling files in a new leaf directory contiguous in declaration order without splitting a directory that fits within `maxFilesPerUnit` across consumer units when remaining units fit existing files.
- AC6: When the Exact-files reassignment pass runs on a complex plan, the planner shall not demote an already-assigned new leaf module to a later task because a downstream consumer criterion cites its path.
- AC7: When all declared production target files already exist on disk, the planner shall preserve existing relative file ordering, `00169` `exact-files-uncovered` refusals, and `00199`/`00200`/`00202` task assignments.
- AC8: When the fix lands, the system shall synchronize `writeSetDeclarations` documentation in `orchestrator_protocol.md` and `evidence-notes.md` and pass `npm test` plus `conformance_tests.cjs audit --check` within the `00434` corpus ceiling.

## Invariants & Edge Cases

- Producers: `dagPlanner.extractExactFiles` produces the specification's declared Exact file list (including not-yet-existing slash paths); `dagPlanner.extractSpecReferencedTargetFiles` produces normative non-Exact references; `dagPlanner.generateDagPlan` produces per-task `targetFiles` write sets and `exactFileCoverage`; workers produce `filesChanged` and `writeSetDeclarations`; `cmdTaskFinish` produces `writeSetExtensions` or `writeSetViolations` on `state.steps[4].tasks[taskId]`.
- Consumers: `evidenceValidator.validateWriteSet` consumes `filesChanged`, `writeSet`, `specReferencedFiles`, `exactFiles`, and `writeSetDeclarations`; `cmdTaskFinish` in `sdw_run.cjs` consumes `validateWriteSet` results to accept/reject finish and stage `filesChanged` into checkpoint commits; `sdw_run.cjs` Step 3 (`cmdRun` and `dag preview`) consumes `dagPlanner.generateDagPlan` task write sets and levels.
- Ordering keys: New-leaf ordering partitions `prodTargetFiles` by pre-implementation existence (`!fs.existsSync(path.join(targetRoot, file))` for non-markdown files first, existing files second), groups new files contiguously by `path.posix.dirname(file)` in first-seen `Exact files` declaration order (falling back to original order), and compares implementation task `level` during Exact-files reassignment so earlier leaf assignments (`currentTask.level < preferredTask.level`) are never demoted.
- Legacy data: Existing run state files (`state.steps[4].tasks[taskId]`) and direct callers of `validateWriteSet(filesChanged, writeSet, options)` that omit `options.exactFiles` remain fully valid because `options.exactFiles` defaults to an empty list and no state-file schema field changes.
- Multi-attempt and failure-after-success sequences: If a worker omits `writeSetDeclarations` or supplies an empty reason on attempt 1, `cmdTaskFinish` records `writeSetViolations`, creates no checkpoint commit, and leaves the task dispatched; when attempt 2 supplies a valid declaration for an Exact file, `cmdTaskFinish` clears `writeSetViolations`, records `writeSetExtensions`, and checkpoints all corroborated `filesChanged`.
- INV1 (AC1, AC3): Role segregation and hard fencing remain strictly ahead of extension matching — `validateWriteSet` rejects test-pattern files on `taskRole === 'implementation'` and rejects `.sdw/state/**` paths even if both appear in `options.exactFiles` and `writeSetDeclarations`.
- INV2 (AC2, AC7): `extractSpecReferencedTargetFiles` continues excluding `exactSet` during planning so unassignable inline-declared Exact files still fail closed with `exact-files-uncovered` (`00169`/`00202`).
- INV3 (AC4, AC5, AC6): Every file in `prodTargetFiles` appears in the complex unit partition with zero dropped or duplicated paths, preserving `exactFileCoverage` completeness and `00202` overflow-unit behavior (never creating bogus `overflowUnit` tasks for files already placed in unit slices).
- INV4 (AC8): All added tests live inside nested `await t.test(...)` blocks within existing product suites so the `00434` corpus count stays at `87` files / `1,938` top-level `test()` calls (`<= 100` / `1,938`).

### Negative scenarios

- NS1 (AC1, AC3): Submitting a `writeSetDeclarations` entry for an out-of-set Exact file with an empty or whitespace-only `reason` (or omitting the declaration entirely) is rejected by `validateWriteSet` with the path listed in `violations` and empty `extensions`.
- NS2 (AC1, AC3): Submitting a `writeSetDeclarations` entry with a non-empty reason for an unrelated file absent from both `specReferencedFiles` and `exactFiles` (or for a `.sdw/state/...` path) is rejected in `violations`.
- NS3 (AC1, AC3): Submitting a `writeSetDeclarations` entry from an `implementation` task for a test file listed in `exactFiles` (e.g. `tests/sdw_config.test.cjs`) is rejected in `violations` by role segregation.
- NS4 (AC4, AC5, AC6): Planning a `00573`-shaped spec where `Prior Work Sweep` lists existing consumer facades first and a downstream consumer AC (AC5) cites `skills/sdw-run/scripts/runners/registry.cjs` must never assign existing consumer facades to `task-1-impl` ahead of `runners/` and must never split `runners/base_runner.cjs` from `runners/registry.cjs`.
- NS5 (AC7): Planning an inline-declared unassignable Exact file (the `00169`/`00202` inline-Exact fixture) still fails closed with `reason: 'exact-files-uncovered'` naming the uncovered path.

### Validation commands

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00576-us-576-fix-sdw-run-include-exact-files.md`
- `node skills/sdw-rules/scripts/sdw_rules.cjs audit-spec .sdw/specs/00576-us-576-fix-sdw-run-include-exact-files.md`
- `node --test tests/sdw_run_evidence_schema.test.cjs tests/sdw_dag_workflows.test.cjs`
- `npm test`
- `node skills/sdw-run/scripts/conformance_tests.cjs audit --check`

## Out of Scope

| Feature | Reason |
|---------|--------|
| Static AST import-graph resolution across languages | SDW preserves zero runtime npm dependencies and language-agnostic planning; pre-implementation disk existence plus parent-directory grouping solves leaf-before-consumer ordering deterministically without language parsers. |
| Changing `dag.maxUnits`, `dag.maxAcsPerUnit`, or `dag.maxFilesPerUnit` defaults | Issue #576 addresses write-set authorization and dependency ordering, not capacity thresholds. |
| Weakening implementation role segregation or making write-set validation advisory | Preserves `00169` and `00194` hard fencing guarantees for unrelated files and test files. |
| Rewriting historical run state files from `00573` or earlier runs | Completed run records are immutable history. |

## Assumptions & Open Questions

| Assumption | Chosen default | Rationale | Confirmed |
|------------|----------------|-----------|-----------|
| How `validateWriteSet` receives Exact files | Add optional `options.exactFiles` to `validateWriteSet` and pass `dagPlanner.extractExactFiles(...)` (excluding `.sdw/state/` and own spec path) from `cmdTaskFinish` | Keeps `extractSpecReferencedTargetFiles` unchanged so `00169`/`00202` `exact-files-uncovered` planning refusals never regress, while authorizing new and existing Exact files at finish time. | n |
| How `dag_planner.cjs` identifies new leaf directories vs existing consumer facades | Check `!fs.existsSync(path.join(targetRoot, file))` for non-markdown files, group new files contiguously by `path.posix.dirname(file)` in `Exact files` declaration order, and prevent later-task AC demotion | Zero runtime dependencies, language-agnostic, deterministic at Step 3 (before new files exist on disk), and 100% no-op when all target files already exist on disk (`00199`/`00200`). | n |
| Test placement under `00434` corpus ceiling | Add nested `await t.test(...)` blocks inside existing top-level tests in `tests/sdw_run_evidence_schema.test.cjs` and `tests/sdw_dag_workflows.test.cjs` | Current corpus sits at `87` files / `1,938` top-level `test()` calls (`1,938` cap), so nested subtests add full durable coverage without breaching the ceiling. | n |

## Definition of Ready (DoR)

| Readiness Item | Requirement | Verification Method |
|----------------|-------------|---------------------|
| Specification schema | YAML frontmatter, canonical dual-layer headings, EARS ACs, and mapped risks valid | `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00576-us-576-fix-sdw-run-include-exact-files.md` |
| Scope discipline | Minimal scope enclosure bounded strictly to the two defects in issue #576 | `node skills/sdw-rules/scripts/sdw_rules.cjs audit-spec .sdw/specs/00576-us-576-fix-sdw-run-include-exact-files.md` |
| Root-cause reproduction | Both defects reproduced against `dag_planner.cjs`, `evidence_validator.cjs`, `sdw_run.cjs`, and spec `00573` | Prior Work Sweep in `## Implementation Plan` |
| Test corpus ceiling (`00434`) | New durable assertions planned as nested `await t.test(...)` blocks (`87` files / `1,938` calls <= `100` / `1,938`) | `node skills/sdw-run/scripts/conformance_tests.cjs audit --check` |

## Validation & Observation Notes

### Telemetry & Observable Signals

- `evidenceValidator.validateWriteSet` returns `{ allowed: true, violations: [], extensions: [{ path, reason }] }` when an out-of-set Exact file is declared with a non-empty reason, and `{ allowed: false, violations: [...], extensions: [...] }` otherwise.
- `cmdTaskFinish` records accepted Exact-file extensions under `state.steps[4].tasks[taskId].writeSetExtensions` and clears stale `writeSetViolations`.
- `sdw_run.cjs dag preview --spec <path> --json` and Step 3 `generateDagPlan` emit deterministic task `targetFiles` with new leaf directories ordered ahead of existing consumer facades.

### Negative & Failing Test Scenarios

- Out-of-set Exact file with missing declaration or empty/whitespace reason fails `validateWriteSet` naming the path in `violations` (NS1, AC1, AC3).
- Out-of-set unrelated file or `.sdw/state/` path with a non-empty `writeSetDeclarations` reason fails `validateWriteSet` naming the path in `violations` (NS2, AC1, AC3).
- Implementation task modifying an Exact-declared test file fails `validateWriteSet` under role segregation even with a `writeSetDeclarations` entry (NS3, AC1, AC3).
- Complex `00573`-shaped plan with consumer facades mentioned before new `runners/*.cjs` files and AC5 citing `runners/registry.cjs` must not place consumer facades in `task-1-impl` or demote `registry.cjs` out of `task-1-impl` (NS4, AC4, AC5, AC6).
- Inline-declared unassignable Exact file still triggers `exact-files-uncovered` refusal at Step 3 (NS5, AC7).

## Memory Reconciliation

- Consulted: `00194-us-315-sdw-run-dag-planner-task-write-s` (constitution / prior spec defining `writeSetDeclarations` and `extractSpecReferencedTargetFiles`), `00202-us-327-fix-sdw-run-dag-planner-extracts` (constitution / prior spec defining Exact-files completeness, AC reassignment, and `overflowUnit`), `overflow-unit-finish-empty-acids` (traps — overflow DAG units with `coveredAcs: []` rejected by evidence validator), `00169-us-254-fix-sdw-run-dag-task-fences-can` (history / prior spec defining write-set fencing and `exact-files-uncovered` refusal), and `.sdw/specs/constitution/area-general.md` (constitution) via `sdw-memory query`.
- Fixed by this spec: n/a because no consulted trap in the memory vault is directly retired by this spec (`overflow-unit-finish-empty-acids` was already mitigated by `overflowUnit` sentinel handling in `evidence_validator.cjs` and is preserved as an invariant here; `00169`, `00194`, and `00202` are foundational contracts extended cleanly by this bugfix).
- Not fixed: `overflow-unit-finish-empty-acids` remains a standing regression guardrail on overflow-unit finishes and is honored (not altered) by this specification.
