---
id: "561"
slug: 00561-us-561-fix-sdw-config-sdw-project-sync
title: "fix(sdw-config,sdw-project): sync directory-structure template and preserve code spans in constitution router generation"
source: github
sourceIssue: 561
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/561
type: bugfix
status: implemented
specDate: 2026-12-30
---
# fix(sdw-config,sdw-project): sync directory-structure template and preserve code spans in constitution router generation

Goal: Keep the consumer directory-structure template embedded in `sdw-config` synchronized with `.sdw/directory-structure.md` and keep `sdw-project` constitution router generation from stripping inline code spans and filenames out of area architecture prose.

Why: The v0.31.1 documentation sync (PR #559) fixed `.sdw/directory-structure.md` and `.sdw/specs/constitution.md` by hand and logged two code-level follow-ups. In shipped code, `sdw-config init` still writes an outdated `.sdw/directory-structure.md` missing `faults.json`, `specs/index.specs.md`, `specs/constitution.md`, `specs/constitution/`, `verify/`, `sandbox/`, updated `worktrees/` wording, and the `## Inventory` entries for `state/` artifacts (`batch-{batchId}.json`, `runner/`, `cleanup-plans/`, `scm-created/`). Meanwhile, `sdw-project update` passes area architecture bullets through the reverse-spec redactor (`reverseBullets` / `cleanReverseText`), which deletes `index.specs.md` inside backticks and reverts `.sdw/specs/constitution.md` to an empty code span (`` `` nine-column escaped-pipe schema ``).

User-visible change: Consumers initializing a workspace with `sdw-config init` receive an accurate `.sdw/directory-structure.md` matching the documented consumer `.sdw/` layout and inventory, and running `sdw-project update` regenerates `.sdw/specs/constitution.md` idempotently while preserving inline code spans and filenames verbatim.

Scope: Synchronize `DEFAULT_DIRECTORY_STRUCTURE` in `skills/sdw-config/scripts/sdw_config.cjs` with the consumer-relevant `.sdw/directory-structure.md` baseline (excluding any repository-only paths such as `.sdw/harness/`), stop `projectArchitectureLines` in `skills/sdw-project/scripts/sdw_project.cjs` from invoking reverse-spec redaction while keeping `cleanReverseText` / `reverseBullets` / `reverseProse` intact for `reverse-specs`, and add durable regression subtests inside existing top-level test files without increasing top-level file or `test()` counts.

Out of scope: Rewriting constitution area prose, changing the documented `.sdw/` layout, altering `sdw-project reverse-specs` redaction semantics, or changing which files `sdw-config init` scaffolds or its `--force` behavior.

Human-owned decisions: The embedded `DEFAULT_DIRECTORY_STRUCTURE` template mirrors the consumer-relevant tree, inventory, and installation topologies documented in `.sdw/directory-structure.md` (which already excludes repo-only `.sdw/harness/`), pinned by an automated drift-detection test so future layout updates cannot land in `.sdw/directory-structure.md` alone. `reverse-specs` keeps its existing redaction behavior unchanged.

## Implementation Plan

### Prior Work Sweep

- Audited `.sdw/directory-structure.md` (lines 1-52): contains the consumer `.sdw/` tree (`faults.json`, `specs/index.specs.md`, `specs/constitution.md`, `specs/constitution/`, `verify/`, `sandbox/`, effective-mode `worktrees/`), `## Inventory` (including `state/` artifacts `batch-{batchId}.json`, `runner/`, `cleanup-plans/`, `scm-created/`), and `## Skills Installation Topologies`, and already omits repository-only `.sdw/harness/`.
- Audited `skills/sdw-config/scripts/sdw_config.cjs`: `DEFAULT_DIRECTORY_STRUCTURE` (lines 1578-1607) lacks `## Inventory`, omits `faults.json`, `index.specs.md`, `constitution.md`, `constitution/`, `verify/`, `sandbox/`, uses outdated `(command mode only)` wording on `worktrees/`, and is not currently exported in `module.exports` (lines 3893-3919). `cmdInit` (lines 2953-3040) writes `DEFAULT_DIRECTORY_STRUCTURE` at line 3010 when `.sdw/directory-structure.md` is absent or `--force` is set.
- Audited `skills/sdw-project/scripts/sdw_project.cjs`: `projectArchitectureLines` (lines 770-795) calls `reverseBullets` (line 778) and `reverseProse` (line 785), both of which route through `cleanReverseText` (lines 1118-1133) and strip `index.specs.md` (line 1127) and spec slugs/links (lines 1120-1126). `buildRouter` invokes `projectArchitectureLines` at line 815. Reverse-spec helpers (`cleanReverseText`, `reverseBullets`, `reverseProse`) are dedicated to `buildReverseSpecs` / `cmdReverseSpecs` and `areaDeclaredSurfaces` (lines 382, 392).
- Verified the trigger in `.sdw/specs/constitution/area-sdw-spec.md` (line 15, `` `index.specs.md` nine-column escaped-pipe schema ``) and `.sdw/specs/constitution.md` (line 16).
- Audited the `00434` top-level test corpus via `node skills/sdw-run/scripts/conformance_tests.cjs audit --check`: currently `87` files (ceiling `100`) and `1,938` top-level `test()` calls (ceiling `1,938`), `0` unexplained candidates. `extractTestCases` (`skills/sdw-run/scripts/conformance_tests.cjs:521`) counts standalone `test(` calls and ignores property calls `t.test(`, so adding nested `await t.test(...)` subtests inside existing top-level tests preserves `87` files and `1,938` `test()` calls.

### Steps

1. Update `DEFAULT_DIRECTORY_STRUCTURE` in `skills/sdw-config/scripts/sdw_config.cjs` to match the consumer-relevant tree, `## Inventory`, and `## Skills Installation Topologies` in `.sdw/directory-structure.md` (keeping repo-only `.sdw/harness/` absent), and export `DEFAULT_DIRECTORY_STRUCTURE` in `module.exports`.
   Done when: `DEFAULT_DIRECTORY_STRUCTURE.trim()` matches `.sdw/directory-structure.md` trimmed/normalized content, includes `faults.json`, `index.specs.md`, `constitution.md`, `constitution/`, `verify/`, `sandbox/`, effective-mode `worktrees/` wording, and `state/` artifacts (`batch-{batchId}.json`, `runner/`, `cleanup-plans/`, `scm-created/`), and `sdw-config init` writes it to `.sdw/directory-structure.md`.
2. Update `projectArchitectureLines` in `skills/sdw-project/scripts/sdw_project.cjs` to extract area architecture bullets (and non-bullet fallback prose lines) using `stripHtmlComments` without calling `reverseBullets`, `reverseProse`, or `cleanReverseText`, while leaving `cleanReverseText`, `reverseBullets`, and `reverseProse` untouched for `reverse-specs`.
   Done when: `projectArchitectureLines` preserves inline code spans and filenames such as `` `index.specs.md` nine-column escaped-pipe schema `` verbatim in both bullet and prose-fallback paths, emits no empty `` `` `` spans, deduplicates lines in area order, and leaves `reverse-specs` redaction unchanged.
3. Add durable regression subtests as nested `await t.test(...)` blocks inside `tests/sdw_config.test.cjs` (within the existing `async (t)` test starting at line 16) and `tests/sdw_project_constitution_reconstructive_workflows.test.cjs` (within the existing AC4 split-mode test at line 194 converted to `async (t)`).
   Done when: both new nested subtest suites pass via `node --test`, `node skills/sdw-run/scripts/conformance_tests.cjs audit --check` exits `0` with `87` files and `1,938` `test()` calls, and `npm test` passes.

### Exact files and symbols

- `skills/sdw-config/scripts/sdw_config.cjs`:
  - `DEFAULT_DIRECTORY_STRUCTURE` (lines 1578-1607): sync embedded template to `.sdw/directory-structure.md`.
  - `cmdInit` (lines 2953-3040; write at lines 3009-3014): consumer scaffold writer (existing `--force` / skip behavior preserved).
  - `module.exports` (lines 3893-3919): export `DEFAULT_DIRECTORY_STRUCTURE`.
- `.sdw/directory-structure.md` (lines 1-52, read-only canonical baseline): source of truth compared by the drift-detection test.
- `skills/sdw-project/scripts/sdw_project.cjs`:
  - `projectArchitectureLines` (lines 770-795): replace `reverseBullets` (line 778) and `reverseProse` (line 785) calls with verbatim bullet/prose extraction after `stripHtmlComments` (lines 1114-1116).
  - `buildRouter` (lines 797-848; call site at line 815), `cmdUpdate` (lines 996-1063): consumers of `projectArchitectureLines`.
  - `cleanReverseText` (lines 1118-1133), `reverseBullets` (lines 1144-1153), `reverseProse` (lines 1155-1182): unchanged, still used by `buildReverseSpecs` / `cmdReverseSpecs`.
- `tests/sdw_config.test.cjs` (durable product suite): add nested `await t.test(...)` inside `test('sdw-config: loadConfig parses {projectRoot} tokens and provides defaults', async (t) => { ... })` (line 16).
- `tests/sdw_project_constitution_reconstructive_workflows.test.cjs` (durable product suite): convert `test('AC4: split mode serializes agent-authored reconstructive sections in the area subfile and projects architecture into the router', (t) => { ... })` (line 194) to `async (t)` and add nested `await t.test(...)` subtests for router code-span preservation, prose fallback, consecutive `update` idempotency, and `reverse-specs` redaction preservation.

## Acceptance Criteria

- AC1: The system shall align `DEFAULT_DIRECTORY_STRUCTURE` in `skills/sdw-config/scripts/sdw_config.cjs` with the consumer-relevant tree, `## Inventory`, and `## Skills Installation Topologies` in `.sdw/directory-structure.md`, including `faults.json`, `specs/index.specs.md`, `specs/constitution.md`, `specs/constitution/`, `verify/`, `sandbox/`, effective-mode `worktrees/` wording, and `state/` artifacts (`batch-{batchId}.json`, `runner/`, `cleanup-plans/`, `scm-created/`), while excluding repository-only paths such as `.sdw/harness/`.
- AC2: When `sdw-config init` runs on a target root where `.sdw/directory-structure.md` does not exist or `--force` is supplied, the system shall write the synchronized `DEFAULT_DIRECTORY_STRUCTURE` content to `.sdw/directory-structure.md`.
- AC3: If `.sdw/directory-structure.md` already exists and `--force` is not supplied to `sdw-config init`, then the system shall preserve the existing `.sdw/directory-structure.md` content unchanged.
- AC4: When `projectArchitectureLines` in `skills/sdw-project/scripts/sdw_project.cjs` projects architecture bullets or fallback prose from area blocks into the constitution router, the system shall preserve inline code spans and filenames verbatim (including backticked `index.specs.md`) without producing empty `` `` `` code spans.
- AC5: When `sdw-project update` runs twice consecutively against an unchanged constitution whose area architecture section contains `` `index.specs.md` nine-column escaped-pipe schema ``, the system shall emit `` `index.specs.md` nine-column `` verbatim in `.sdw/specs/constitution.md` and report zero written files on the second run.
- AC6: While `sdw-project reverse-specs` generates reverse specifications from a constitution bundle, the system shall keep `cleanReverseText`, `reverseBullets`, and `reverseProse` redaction active so original specification filenames, spec slugs, `specs/` paths, and `index.specs.md` references remain stripped from reverse-spec output.
- AC7: The system shall verify template synchronization against `.sdw/directory-structure.md`, router architecture code-span preservation and `update` idempotency, and `reverse-specs` redaction through nested `await t.test(...)` durable regression subtests in `tests/sdw_config.test.cjs` and `tests/sdw_project_constitution_reconstructive_workflows.test.cjs` without exceeding the `00434` corpus ceiling (staying at 87 top-level files and 1,938 top-level `test()` calls).

## Invariants & Edge Cases

- Producers (AC1, AC2, AC4): `skills/sdw-config/scripts/sdw_config.cjs` (`DEFAULT_DIRECTORY_STRUCTURE`, `cmdInit`) is the sole producer of generated consumer `.sdw/directory-structure.md` files (delegated to by `sdw-project init` via CLI at `skills/sdw-project/scripts/sdw_project.cjs:2140`); `skills/sdw-project/scripts/sdw_project.cjs` (`projectArchitectureLines` -> `buildRouter`) is the sole producer of the `## Project architecture` section in `.sdw/specs/constitution.md`.
- Consumers (AC1, AC2, AC4, AC6): `sdw-config check` (`sdw_config.cjs:3619`), `sdw-doctor` (`sdw_doctor.cjs:289`), and `sdw-project init` (`sdw_project.cjs:2132`) consume `.sdw/directory-structure.md`; `sdw-project update`, `bootstrap`, `check`, and `render-html` consume the generated constitution router; `sdw-project reverse-specs` consumes the constitution bundle via `cleanReverseText` / `reverseBullets` / `reverseProse` and must retain redaction.
- Ordering keys (AC4, AC5): `projectArchitectureLines` iterates areas in `groupAreas(orderedSpecs).keys()` order and bullets/lines in source document order, deduplicating exact `- <line>` entries by first occurrence so repeated runs produce byte-identical router output.
- Legacy data (AC3, AC4): Existing consumer `.sdw/directory-structure.md` files created before this fix remain untouched on `sdw-config init` without `--force` and upgrade only with `--force`. Existing area subfiles containing HTML comments (such as `<!-- synthesized-through: N -->`) or task-list checkbox prefixes (`- [x] ...`) in `## Architecture & stack` continue to have HTML comments and checkbox prefixes stripped cleanly while preserving inline code spans verbatim.
- Multi-attempt and failure-after-success sequences (AC2, AC3, AC5): Running `sdw-config init` twice without `--force` skips `.sdw/directory-structure.md` on the second attempt; running `sdw-project update` twice consecutively against unchanged specs and area files writes on the first attempt only when content differs and reports `written: []` with byte-identical router content on the second attempt.
- Test-suite classification and `00434` corpus ceiling (AC7): All added tests verify durable product contracts (consumer init layout parity, constitution router projection fidelity/idempotency, and reverse-spec redaction boundary) that survive internal rewrites, so they belong in top-level `tests/` as nested `await t.test(...)` subtests inside existing files (`tests/sdw_config.test.cjs` and `tests/sdw_project_constitution_reconstructive_workflows.test.cjs`), adding 0 new files and 0 new top-level `test()` calls (corpus stays at 87 files <= 100 and 1,938 `test()` calls <= 1,938; no legacy candidate files touched or left unexplained).

### Negative scenarios

- Drift between `.sdw/directory-structure.md` and `DEFAULT_DIRECTORY_STRUCTURE`: if a future `.sdw/` entry is added to `.sdw/directory-structure.md` without updating `DEFAULT_DIRECTORY_STRUCTURE`, the sync subtest in `tests/sdw_config.test.cjs` fails naming the drift (AC1, AC7).
- Repository-only path leakage: if `.sdw/harness/` appears in `DEFAULT_DIRECTORY_STRUCTURE` or in `sdw-config init` output, the template contract test rejects it (AC1, AC2).
- Unforced overwrite of customized layout file: if `sdw-config init` runs without `--force` when `.sdw/directory-structure.md` already contains custom text, overwriting the file fails the preservation check (AC3).
- Empty backtick code span in router output: if `projectArchitectureLines` strips `index.specs.md` (or any backticked filename) in bullet mode or non-bullet prose fallback mode, leaving `` `` `` in `.sdw/specs/constitution.md`, the regression test fails (AC4, AC5).
- Non-idempotent consecutive `update`: if a second consecutive `sdw-project update` rewrites `.sdw/specs/constitution.md` or mutates architecture bullets on unchanged inputs, the idempotency check fails (AC5).
- Reverse-spec redaction regression: if fixing `projectArchitectureLines` accidentally disables `cleanReverseText` / `reverseBullets` / `reverseProse`, allowing original spec filenames (`00001-alpha-store.md`), spec slugs, or `index.specs.md` to leak into `reverse-specs` output, the reverse-specs redaction check fails (AC6, AC7).
- Corpus ceiling breach: if tests are added as new top-level `test()` declarations or new top-level test files, `node skills/sdw-run/scripts/conformance_tests.cjs audit --check` exits non-zero because top-level `testCallCount` exceeds 1,938 (AC7).

### Validation commands

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00561-us-561-fix-sdw-config-sdw-project-sync.md`
- `node --test tests/sdw_config.test.cjs tests/sdw_project_constitution_reconstructive_workflows.test.cjs tests/sdw_spec_dual_layer_reverse_scaffold.test.cjs`
- `node skills/sdw-run/scripts/conformance_tests.cjs audit --check`
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`
- `node skills/sdw-project/scripts/sdw_project.cjs check`
- `npm test`

## Out of Scope

| Item | Reason |
|---|---|
| Editing `.sdw/directory-structure.md` layout or `.sdw/specs/constitution/*.md` prose | PR #559 already corrected the docs; this bugfix fixes the generators/templates only |
| Changing `sdw-project reverse-specs` redaction rules | Redaction of spec filenames/slugs in reverse-specs is intentional and explicitly preserved |
| Creating new top-level test files or new top-level `test()` calls | Top-level corpus is at the 1,938 `test()` ceiling (`00434`); nested `await t.test(...)` in existing suites keeps counts flat |

## Assumptions & Open Questions

| Assumption | Chosen default | Rationale | Confirmed |
|---|---|---|---|
| Consumer template scope for `DEFAULT_DIRECTORY_STRUCTURE` | Mirror the consumer-relevant tree, `## Inventory`, and `## Skills Installation Topologies` in `.sdw/directory-structure.md`, omitting repo-only `.sdw/harness/` | `.sdw/directory-structure.md` is already the canonical consumer baseline (`AGENTS.md` §2.2) and excludes `.sdw/harness/`; pinning parity prevents silent drift | Yes |
| Reverse-spec redaction boundary | Keep `cleanReverseText`, `reverseBullets`, and `reverseProse` intact for `reverse-specs` while removing their use from `projectArchitectureLines` | Router architecture bullets come from agent-authored constitution area blocks where inline code spans like `` `index.specs.md` `` are intentional contract documentation, whereas `reverse-specs` must still strip spec filenames and slugs | Yes |

## Memory Reconciliation

- Consulted: ran `node skills/sdw-memory/scripts/sdw_memory.cjs query "00561 sdw-config sdw-project directory-structure constitution router" --backend auto` (returned `memory-traps:1 hints` [`ship-pr-needs-gh-json-checks`], `memory-files:consult-skipped`, `spec-memo:0 hints`, `constitution:2 hints` [`.sdw/specs/constitution/area-general.md`], `history:2 hints` [runs `00090` and `00223`]).
- Fixed by this spec: n/a because none of the consulted traps relate to `DEFAULT_DIRECTORY_STRUCTURE` drift or `projectArchitectureLines` inline-code stripping.
- Not fixed: `ship-pr-needs-gh-json-checks` (unrelated to this specification; applies to `gh >= 2.60` CLI version requirements during `sdw-ship-pr` review polling).
