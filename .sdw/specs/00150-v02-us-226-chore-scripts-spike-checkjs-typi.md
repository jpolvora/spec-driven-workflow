---
id: "226"
slug: 00150-v02-us-226-chore-scripts-spike-checkjs-typi
title: "chore(scripts): spike checkJs typing over sdw-config and core sdw-run modules"
source: github
sourceIssue: 226
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/226
type: task
priority: mid
status: draft
specDate: 2026-12-29
---

# chore(scripts): spike checkJs typing over sdw-config and core sdw-run modules

Goal: Measure whether incremental JSDoc typing checked with `tsc --checkJs` (emit-disabled / `noEmit`) over `sdw-config` (`sdw_config.cjs`, `llm_config.cjs`, `config_defaults.cjs`) and core `sdw-run` modules (`harness_adapters.cjs`, `state_manager.cjs`, `evidence_validator.cjs`) catches enough real defects to justify adopting `checkJs` as a development check or scoping a phased TypeScript epic. The deliverable is a time-boxed spike report with measured error counts, real defects found, effort per file, and an explicit adopt/drop decision per option. Shipped `.cjs` CommonJS runtime behavior, zero runtime dependencies, direct `node <path>.cjs` CLI invocations, and plain file-copy deployment stay unchanged.

Why: This v02 revision replaces the stale 2026-12-15 v01 spike (`00150-v01-us-226-chore-scripts-spike-checkjs-typi.md`) after `v0.14.0` -> `v0.29.0` growth (1,302 commits; 215 touching `sdw-run`, `sdw-ship-pr`, or `sdw-config` scripts). Script volume nearly doubled from 42 files / 33,313 lines / 1.36 MiB to 61 files / 62,401 lines / 2.60 MiB raw (686.8 KiB gzipped sum), led by `sdw_run.cjs` (455.5 KiB, 9,698 lines), `sdw_ship_pr.cjs` (232.6 KiB, 5,001 lines), and `sdw_config.cjs` (177.9 KiB, 3,917 lines). The earlier `sdw_rules.cjs` pilot (696 lines) was too small to represent defect yield on the codebase's real hot spots. Meanwhile, the esbuild bundling and minification half from v01 is dropped: startup overhead on Node `v22.23.5` remains minor relative to LLM, `gh`, and `git` subprocesses (`sdw_rules.cjs doctor` 71.0 ms vs. bare `node` 56.6 ms; `sdw_run.cjs --help` 142.7 ms; `sdw_ship_pr.cjs --help` 132.1 ms), bundling conflicts with 21 dynamic `require()` calls and 93 cross-skill relative `require()` sites, and the product guarantees explicitly forbid a TypeScript build step or runtime dependencies.

User-visible change: Consumers and skill users see no installation, CLI, or runtime change during this spike. The output is a reproducible evidence report at `.sdw/state/00150-checkjs-spike-report.md` recording the baseline test/environment facts, the exact `tsc --checkJs` configuration and invocation, raw error counts, verified real defects caught, effort per file, compatibility notes across Node `>=22.20.0` (CI matrix `[22, 26]`), and an adopt/drop recommendation per option. Issue `#226` was closed on 2026-12-17 (`backlog` label, 0 comments), so posting to GitHub is no longer a gate unless the maintainer explicitly reopens `#226` or requests a comment.

Scope: Capture the pre-experiment baseline across supported Node versions (`>=22.20.0`, CI matrix `[22, 26]`, including `npm test`, `node scripts/verify_skills.cjs`, and `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`). Add a spike-scoped `tsconfig.json` (`checkJs: true`, `allowJs: true`, `noEmit: true`) targeting the 6 scoped CommonJS files in `sdw-config` and `sdw-run`. Add incremental JSDoc annotations only as needed to evaluate defect yield without changing runtime behavior. Run `tsc --checkJs` via experiment-only tooling (`npx` or scratch install; zero runtime or shipped dependencies added). Record findings and per-option recommendations (`adopt checkJs dev-check only`, `proceed to phased TypeScript migration epic`, or `drop`) in `.sdw/state/00150-checkjs-spike-report.md`.

Out of scope: esbuild bundling or minification experiments, startup-size optimization claims, migrating `.cjs` files to `.ts`, adding runtime npm dependencies or a build/transpile step to packaging, editing `SKILL.md` invocation strings or CLI shapes, modifying `sdw_ship_pr.cjs` or `sdw_run.cjs` executable logic, and reopening or commenting on closed GitHub issue `#226`.

Human-owned decisions: The maintainer decides after reviewing `.sdw/state/00150-checkjs-spike-report.md` whether to adopt `checkJs` as an opt-in/CI dev check, commission a phased TypeScript migration epic, or drop the effort. No numeric defect-yield or effort threshold is preset; the report states its decision basis empirically. Whether to keep the spike-scoped `tsconfig.json` (and any JSDoc-only edits) or discard them after recording findings also stays with the maintainer.

## Implementation Plan

### Prior Work Sweep

Reviewed existing repository surfaces on 2026-12-29:
- **Prior revision:** `.sdw/specs/00150-v01-us-226-chore-scripts-spike-checkjs-typi.md` (2026-12-15, `v0.14.0`, legacy `Part 1` / `Part 2` format, preserved untouched as history and listed in `.sdw/specs/legacy-exemptions.json`).
- **Node compatibility (`00147` v02):** `package.json` `engines.node` widened from `">=22.20.0 <23"` to `">=22.20.0"`; `.github/workflows/ci.yml` runs matrix `[22, 26]`; both `v22.23.5` and `v26.14.0` report `process.features.typescript === "strip"`.
- **Test corpus (`00434`):** 87 top-level `tests/*.test.cjs` files (78 directly calling `require()` on `.cjs` paths, 83 referencing `.cjs` scripts), down from 110 in v01.
- **Packaging and product guarantees:** `scripts/verify_skills.cjs` enforces zero external dependencies (Node built-ins only) and Tier 3 script existence; `skills/sdw-rules/references/product_guarantees.md` guarantees Node.js 22.20+ CommonJS with no TypeScript build step.
- **Target module layout:** `skills/sdw-config/scripts/` now comprises 3 files (`sdw_config.cjs` 3,917 lines, `llm_config.cjs` 595 lines, `config_defaults.cjs` 59 lines) with `sdw_config.cjs` importing `../../sdw-run/scripts/harness_adapters.cjs`. Candidate `sdw-run` modules are `harness_adapters.cjs` (679 lines), `state_manager.cjs` (596 lines), and `evidence_validator.cjs` (552 lines).
- **Issue channel:** GitHub issue `#226` was closed on `2026-12-17T15:11:58Z` with label `backlog` and 0 comments.

No prior `tsconfig.json`, `jsconfig.json`, `checkJs`, or TypeScript spike exists in the repository; existing `tsconfig` mentions appear only in `skills/sdw-run/scripts/test_selection.cjs` (path classification) and a code fence in `skills/sdw-spec/references/scm_contract.md`.

### Files & Symbols

- `skills/sdw-config/scripts/sdw_config.cjs` (3,917 lines): primary config contract surface; imports `llm_config.cjs`, `config_defaults.cjs`, and `../../sdw-run/scripts/harness_adapters.cjs`.
- `skills/sdw-config/scripts/llm_config.cjs` (595 lines): LLM role/model config helpers shared with `sdw_config.cjs` and `harness_adapters.cjs`.
- `skills/sdw-config/scripts/config_defaults.cjs` (59 lines): canonical defaults object shared with `sdw_config.cjs`.
- `skills/sdw-run/scripts/harness_adapters.cjs` (679 lines): cross-skill dependency imported by `sdw_config.cjs` and importing `sandbox.cjs` and `../../sdw-config/scripts/llm_config.cjs`.
- `skills/sdw-run/scripts/state_manager.cjs` (596 lines): run-state persistence contract (`loadState`, `saveState`, status transitions); high-churn `sdw-run` core module.
- `skills/sdw-run/scripts/evidence_validator.cjs` (552 lines): standalone `sdw-run` validator with Node built-ins only; clean baseline for comparing annotation effort.
- `tsconfig.checkjs-spike.json` (spike-scoped, `allowJs: true`, `checkJs: true`, `noEmit: true`, `module: "commonjs"`, `target: "ES2022"`): isolated config so no default repo `tsconfig.json` alters unrelated tooling or `test_selection.cjs`.
- `.sdw/state/00150-checkjs-spike-report.md`: durable spike deliverable holding baseline measurements, exact `tsc` invocation, error breakdown, verified defects, effort per file, Node 22+/26 type-stripping notes, and adopt/drop recommendations.
- `skills/*/SKILL.md`, `package.json`, `scripts/verify_skills.cjs`: read-only guardrails verified unchanged (no runtime deps, no CLI/invocation changes).
- `tests/` (classification per spec standard): no new test files required for this measurement-only spike; existing product validation tests (`npm test`) verify zero runtime regression if JSDoc comments touch `.cjs` files.

### Steps

1. Record the pre-experiment baseline on Node `>=22.20.0` (current host Node 22.x and 26.x if installed) before adding any spike config or JSDoc comments.
   - Run `node -v`, `npm test`, `node scripts/verify_skills.cjs`, and `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`.
   - Record current script counts/lines/sizes for the 6 scoped files and confirm `git status --short` is clean before edits.
   - Done when: baseline outputs, Node version(s), and scoped file metrics are captured in `.sdw/state/00150-checkjs-spike-report.md` (AC1).
2. Create the isolated spike configuration `tsconfig.checkjs-spike.json` with `allowJs: true`, `checkJs: true`, `noEmit: true`, `module: "commonjs"`, and `target: "ES2022"` covering only the 6 scoped files (and noting any transitive follow-on imports resolved via `require()`, such as `sandbox.cjs` or `sdw_security_checks.cjs`).
   - Run `tsc -p tsconfig.checkjs-spike.json --noEmit` (via ephemeral `npx`/scratch tooling without modifying `package.json` dependencies) and record the exact tool version and unannotated baseline diagnostic count per file.
   - Done when: unannotated `tsc --checkJs` run output and per-file error counts are recorded before any JSDoc edits (AC2).
3. Add incremental JSDoc annotations to the 6 scoped `.cjs` files (comments only, preserving all executable logic, exported signatures, CLI flags, and `require()` paths).
   - Re-run `tsc -p tsconfig.checkjs-spike.json --noEmit` after annotation and classify every finding as: (a) real runtime/contract defect, (b) missing/loose JSDoc or Node typing noise, or (c) dynamic/cross-skill `require()` boundary limitation.
   - Track annotation time/effort and lines of JSDoc added per file.
   - Done when: post-annotation diagnostic count, real defect list (with file:line references), classification breakdown, and effort per file are recorded in `.sdw/state/00150-checkjs-spike-report.md` (AC3, AC4).
4. Verify zero runtime regression and guardrails compliance after any JSDoc edits.
   - Run `npm test`, `node scripts/verify_skills.cjs`, and `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`.
   - Confirm `git diff` contains only JSDoc comment additions (no executable logic edits), `package.json` gains zero runtime or shipped dependencies, and no `SKILL.md` invocation string changed.
   - Done when: all three checks exit `0` and the diff audit confirms comment-only edits in `.cjs` files with `package.json` and `SKILL.md` untouched (AC5, AC8).
5. Document cross-version Node `>=22.20.0` (CI matrix `[22, 26]`) and migration-risk assessment, plus the explicit adopt/drop recommendation per option in `.sdw/state/00150-checkjs-spike-report.md`.
   - Cover: native type-stripping (`process.features.typescript === "strip"` on Node 22.23+/26.x, erasable-syntax-only constraint, CJS/relative-require compatibility), 21 dynamic `require()` calls and 93 cross-skill relative `require()` sites, 78 test files directly requiring `.cjs` paths, consumer copies updated mid-flight, and how any future dev-time check fits plain file-copy deployment and `product_guarantees.md`.
   - State an explicit adopt/drop recommendation for each option: (1) adopt `checkJs` as a dev-only/CI static check, (2) proceed to a phased TypeScript migration epic, or (3) drop. If a phased TypeScript epic is favored, include a per-skill phased outline and note the breakage window under the repo's breaking-changes-encouraged policy.
   - Do not post to closed GitHub issue `#226` unless explicitly instructed by the maintainer.
   - Done when: `.sdw/state/00150-checkjs-spike-report.md` contains the complete risk assessment, deployment-fit statement, and per-option decision table (AC6, AC7, AC9, AC10).

### Acceptance Criteria (EARS)

- AC1: When the spike begins, the system shall record the pre-experiment baseline (`node -v`, `npm test`, `verify_skills.cjs`, `sdw_rules.cjs doctor`, and scoped file sizes/line counts) in `.sdw/state/00150-checkjs-spike-report.md` before any spike config or JSDoc edit is applied.
- AC2: When the unannotated `checkJs` pass runs, the system shall execute `tsc -p tsconfig.checkjs-spike.json --noEmit` (`allowJs: true`, `checkJs: true`, `noEmit: true`) over the 6 scoped files (`sdw_config.cjs`, `llm_config.cjs`, `config_defaults.cjs`, `harness_adapters.cjs`, `state_manager.cjs`, `evidence_validator.cjs`) and record the exact `tsc` version, command, and per-file error counts.
- AC3: When incremental JSDoc annotations are applied and `tsc` is re-run, the system shall classify every reported diagnostic into real defect, annotation/typing noise, or dynamic/cross-skill `require()` boundary limitation, and record annotation effort per file in `.sdw/state/00150-checkjs-spike-report.md`.
- AC4: The system shall list each real defect discovered (with file path, line reference, and defect summary) separately from typing noise, without fixing unrelated runtime behavior inside this spike.
- AC5: While the spike runs, the system shall introduce zero runtime behavior changes in shipped `.cjs` files, verified by diff inspection and passing `npm test`, `verify_skills.cjs`, and `sdw_rules.cjs doctor`.
- AC6: When the investigation completes, the system shall document Node `>=22.20.0` (CI matrix `[22, 26]`) type-stripping constraints, the 93 cross-skill relative `require()` / 21 dynamic `require()` risk surface, the 78 test files requiring `.cjs` paths directly, and consumer-copy mid-flight update risks in `.sdw/state/00150-checkjs-spike-report.md`.
- AC7: When the recommendation is written, the system shall state an explicit adopt or drop decision for each option: (1) `checkJs` dev-only/CI static check, (2) phased TypeScript migration epic, and (3) drop.
- AC8: While the spike runs, the system shall leave `package.json` dependencies, `SKILL.md` invocation strings, CLI entry-point shapes, and plain file-copy deployment unchanged (zero runtime dependencies added; `tsc` remains experiment-only).
- AC9: If the recommendation favors adopting `checkJs` or a phased TypeScript migration epic, then the system shall state how the proposed check or build step fits `product_guarantees.md` (Node 22.20+ CommonJS, zero runtime dependencies, plain file-copy deployment) or name the explicit guarantee change required.
- AC10: If the recommendation favors a phased TypeScript migration epic, then the system shall include a per-skill phased outline and note the breakage window under the repo policy encouraging breaking changes.

## Invariants & Edge Cases

- **Producers:** the spike produces `tsconfig.checkjs-spike.json`, optional comment-only JSDoc annotations in the 6 scoped `.cjs` files, and the findings report `.sdw/state/00150-checkjs-spike-report.md` (AC1, AC2, AC3, AC4).
- **Consumers:** existing runtime consumers — `SKILL.md` `node <path>.cjs` invocations, 78 top-level test files calling `require()` on `.cjs` paths, 93 cross-skill relative `require()` sites, and plain file-copy deployment — remain unaffected during the spike (AC5, AC8).
- **Ordering keys:** baseline capture (AC1) precedes unannotated `tsc` (AC2), which precedes JSDoc annotation and classification (AC3), which precedes final verification and recommendations (AC5, AC7); no persisted sequence or runtime ordering key is introduced (AC1, AC2, AC3).
- **Legacy data:** `.sdw/specs/00150-v01-us-226-chore-scripts-spike-checkjs-typi.md` remains untouched on disk as history, and existing `.cjs` files remain readable and runnable without compilation; no on-disk data format is migrated (AC5, AC8).
- **Multi-attempt and failure-after-success sequences:** `tsc --checkJs` runs are repeatable and emit-disabled (`noEmit: true`). If `tsc` fails to install or exits non-zero with diagnostics (expected on untyped JS), the failure/diagnostics are recorded as findings rather than silently skipped or fixed by modifying runtime logic (AC2, AC3, AC4).

### Negative scenarios

- **High typing-noise / low defect yield:** if `checkJs` surfaces hundreds of untyped-JS errors or Node/CJS dynamic-`require()` warnings with near-zero real defects, expect the report to classify them honestly and recommend `drop` (or targeted JSDoc only) rather than fabricating a passing threshold (AC3, AC4, AC7).
- **Accidental runtime edit during annotation:** if a JSDoc pass accidentally alters executable code or triggers a test failure, expect diff inspection and `npm test` to catch it and reject the change before finalizing the spike (AC5).
- **Transitive/circular cross-skill imports stall `tsc`:** `sdw_config.cjs` requires `../../sdw-run/scripts/harness_adapters.cjs`, which in turn requires `../../sdw-config/scripts/llm_config.cjs` and `./sandbox.cjs`; if `checkJs` pulls in out-of-scope files or hits circular-type errors, expect the boundary limitation to be logged under AC3/AC6 rather than silently expanding scope to all 61 files (AC2, AC3, AC6).
- **Experiment tooling leaks into `package.json` or packaging:** if `typescript` is added to `package.json` `dependencies`/`devDependencies` or triggers a `verify_skills.cjs` failure, expect AC8 and `verify_skills.cjs` to fail closed (AC5, AC8).
- **Bundle/build scope creep:** if a future step attempts to re-introduce esbuild bundling, `.ts` file conversion, or a post to closed GitHub issue `#226`, expect it to be rejected as out of scope for v02 (AC7, AC8, AC9).

### Validation commands

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00150-v02-us-226-chore-scripts-spike-checkjs-typi.md`
- `node -v && npm test`
- `node scripts/verify_skills.cjs`
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`
- `npx --yes -p typescript tsc -p tsconfig.checkjs-spike.json --noEmit` (exact resolved `typescript` version recorded in `.sdw/state/00150-checkjs-spike-report.md`; alternatively run from a temp directory outside the repo so `package.json` and `node_modules/` stay untouched)
- `git diff --stat` (confirm no `package.json`, `SKILL.md`, or runtime behavior changes)

### Definition of Ready (DoR)

| Readiness Item | Requirement | Verification Method |
|---|---|---|
| Specification schema | YAML frontmatter, dual-layer format, and EARS ACs valid | `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00150-v02-us-226-chore-scripts-spike-checkjs-typi.md` |
| Baseline runtime | Supported Node `>=22.20.0` available and baseline tests pass | `node -v && npm test && node scripts/verify_skills.cjs` |
| Scoped files present | All 6 scoped `.cjs` files exist under `skills/sdw-config/scripts/` and `skills/sdw-run/scripts/` | Filesystem check in Step 1 |
| Tooling isolation | `tsc` runnable without editing `package.json` dependencies | Temp dir or ephemeral `npx --yes` invocation recorded in report |
| Report destination | `.sdw/state/` exists and is writable for `00150-checkjs-spike-report.md` | File write verification in Step 1/5 |

### Chosen defaults the execution depends on

- Scope limited to `checkJs` only; esbuild bundling dropped from v02 (Confirmed: y — maintainer selected Option A on 2026-12-29).
- Starting pilot scope: `sdw-config` (`sdw_config.cjs`, `llm_config.cjs`, `config_defaults.cjs`) plus `sdw-run` (`harness_adapters.cjs`, `state_manager.cjs`, `evidence_validator.cjs`) (Confirmed: n — provisional; report states exact files checked if circular/transitive limits narrow it).
- Deliverable path: `.sdw/state/00150-checkjs-spike-report.md` instead of closed GitHub issue `#226` (Confirmed: n — provisional; maintainer may request reopening/commenting `#226`).
- Adopt/drop decision basis: empirical (no preset numeric threshold) (Confirmed: n).
- Tooling boundary: `tsc` is experiment-only; zero runtime dependencies added to `package.json` or shipped skills (Confirmed: y).

## Memory Reconciliation

- Consulted: `node skills/sdw-memory/scripts/sdw_memory.cjs query "00150 checkJs spike sdw-config sdw-run harness_adapters" --backend auto` on 2026-12-29 (Node `v22.23.5`). Result: 5 hints (`memory-traps:1 hints`, `memory-files:consult-skipped`, `spec-memo:consult-skipped`, `constitution:2 hints`, `history:2 hints`). Returned items: `constitution` (`area-general.md`), `traps` (`ship-pr-needs-gh-json-checks`), and `history` (unrelated spec `00080` LLM model config run evidence referencing `llm_config.cjs`, `sdw_config.cjs`, `harness_adapters.cjs`). No hint mentions `checkJs`, `tsc`, `tsconfig`, or TypeScript migration.
- Fixed by this spec: n/a because this spec is an authoring revision of an evidence-gathering spike and fixes no recorded trap.
- Not fixed: `ship-pr-needs-gh-json-checks` and `area-general.md` remain active in their own stores and are untouched by this spike; the executing run should re-consult memory before implementing.
