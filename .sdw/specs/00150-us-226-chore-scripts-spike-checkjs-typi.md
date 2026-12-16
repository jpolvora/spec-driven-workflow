---
id: "226"
slug: 00150-us-226-chore-scripts-spike-checkjs-typi
title: "chore(scripts): spike checkJs typing and per-entry bundle to evaluate a TypeScript migration"
source: github
sourceIssue: 226
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/226
type: feature
status: ready-to-implement
specDate: 2026-12-15
---
# Specification — chore(scripts): spike checkJs typing and per-entry bundle to evaluate a TypeScript migration

## Description

Spike: measure whether (a) JSDoc plus `tsc --checkJs` typing over the existing `.cjs` sources and (b) a per-entry-point esbuild bundle/minify step at packaging time deliver enough type-safety and size/startup benefit to justify a later full TypeScript migration. This is a time-boxed investigation with a written recommendation; it is not the migration itself.

## Evidence

- 42 script files under `skills/**/scripts/*.cjs`: 33,313 lines, 1.36 MiB raw, 363 KiB gzipped (per-file sum), measured on this repo on 2026-12-15. Largest: `sdw_run.cjs` 264 KiB, `sdw_ship_pr.cjs` 148 KiB, `sdw_config.cjs` 98 KiB.
- Startup under pinned Node 22: bare `node` ~71 ms, `sdw_rules.cjs doctor` ~91 ms, `sdw_run.cjs --help` ~117 ms despite loading ~10 sibling modules. The load/parse overhead ceiling is ~45 ms; real runs are dominated by LLM, `gh`, and `git` subprocesses (seconds to minutes).
- TypeScript compiles to JavaScript, so TypeScript alone cannot speed execution or shrink output. Only bundling, minification, or tree-shaking can, and those do not require TypeScript. A single-file bundle would also make small invocations (for example `sdw-rules`, 15 KiB) parse 1.36 MiB, so it can be slower per small call.
- Deployment today is a plain file copy (`npx skills`, installer into `.agents/skills/`) with zero runtime dependencies and direct `node <path>.cjs` invocation from `SKILL.md` prose. Any build step must fit that path or change it explicitly.
- Blast radius of a full migration: 110 test files `require()` `.cjs` paths directly, cross-skill relative requires (`sdw-run` reaches into `sdw-config`, `sdw-spec`, and `sdw-memory`), and every invocation string in skill docs.

## Impact

Without measurements, a TypeScript migration could be adopted on assumed speed or size gains that TypeScript cannot deliver, paying the migration blast radius above for no startup benefit. This spike replaces that assumption with measured deltas, a checkJs defect yield, and an explicit adopt/drop decision per option before any migration epic is proposed.

## Proposed fix

1. Baseline: record startup time and installed size for representative invocations (small: `sdw-rules doctor`; large: `sdw-run --help`, `sdw-ship-pr` help) on pinned Node 22, before any change.
2. checkJs experiment: add a `tsconfig.json` with `checkJs` (noEmit or emit-neutral) scoped to one or two representative skills first (suggested starting scope: `sdw-rules` plus `sdw-config` types as shared contracts), add JSDoc types incrementally, and report the error count found, real defects caught, and effort per file. No runtime behavior change.
3. Bundle experiment: run esbuild (bundle plus minify, CJS format) per skill entry point into a scratch output; measure output size and startup time versus the baseline from step 1, including the small-invocation regression case. Confirm the bundle still runs from a copied `.agents/skills/` layout in a temp consumer dir.
4. Write up findings in issue #226: measured deltas, checkJs defect yield, risks (Node 22 type-stripping is erasable-syntax only; tests requiring internal modules; consumer copies updated mid-flight), and a recommendation: adopt checkJs only, adopt bundle-at-packaging only, proceed to a phased TS migration epic, or drop.

Evaluation criteria are those measurements and counts: the recommendation must say, per option, whether the measured type-safety yield (checkJs) or the measured size/startup delta (per-entry bundle, net of the small-invocation regression) justifies proceeding, stated against the product guarantees of zero runtime npm dependencies, Node 22 standard library, deterministic CLI anchors, and plain file-copy deployment. The issue defines no numeric adopt/drop threshold; none is invented here (see Assumptions).

### Design Intent

Establish an evidence-based adopt/drop decision for checkJs typing, per-entry bundling at packaging time, and a possible phased TypeScript migration epic, without committing to any of them. The spike preserves the shipped `.cjs` runtime, its direct `node <path>.cjs` invocation, and the zero-runtime-dependency deployment; experiment tooling (`tsc`, esbuild) informs the decision and does not become a runtime dependency through this spec.

### Prior Work Sweep

Existing surfaces referenced by the issue and reviewed for this specification: the 42 `skills/**/scripts/*.cjs` sources and their measured sizes/startup on 2026-12-15, the plain file-copy deployment (`npx skills`, installer into `.agents/skills/`, direct `node <path>.cjs` invocation from `SKILL.md` prose, zero runtime dependencies), the 110 test files that `require()` `.cjs` paths directly, cross-skill relative requires (`sdw-run` into `sdw-config`, `sdw-spec`, and `sdw-memory`), and every invocation string in skill docs. The issue references no prior checkJs, `tsc`, or esbuild bundle experiment in this repository; its measured context is the baseline this spike extends.

## Acceptance Criteria

- AC1: When the spike begins, the system shall record baseline startup times on pinned Node 22 for `sdw-rules doctor`, `sdw-run --help`, and `sdw-ship-pr` help before any experiment change.
- AC2: When the spike begins, the system shall record baseline installed size for the representative invocations in AC1 before any experiment change.
- AC3: When the checkJs experiment runs, the system shall run `tsc --checkJs` (noEmit or emit-neutral) over the scoped representative `.cjs` skills with JSDoc types added incrementally.
- AC4: When the checkJs experiment completes, the system shall report the error count found, the real defects caught, and the effort per file in the spike findings.
- AC5: The system shall merge no runtime behavior change originating from the checkJs experiment itself.
- AC6: When the bundle experiment runs, the system shall build per-entry-point esbuild bundles (bundle plus minify, CJS format) into scratch output only.
- AC7: When the bundle experiment completes, the system shall compare bundle size and startup time against the AC1 and AC2 baselines, including the small-invocation regression case represented by `sdw-rules`.
- AC8: When a bundled entry point is placed in a temporary consumer-layout copy under `.agents/skills/`, the system shall execute that bundled entry point successfully from the copy.
- AC9: When the spike investigation completes, the system shall post findings in issue #226 covering measured deltas, checkJs defect yield, and the named risks (Node 22 type-stripping limits, tests requiring internal modules, consumer copies updated mid-flight).
- AC10: When the recommendation is posted, the system shall state a clear adopt/drop decision for each option: checkJs only, bundle-at-packaging only, a phased TypeScript migration epic, or drop.
- AC11: If the recommendation favors a phased TypeScript migration epic, then the system shall include a per-skill phased outline and note the breakage window under the current repo policy encouraging breaking changes.
- AC12: While the spike runs, the system shall leave the single-file versus per-skill entry-point CLI shape and every `SKILL.md` invocation path unchanged.
- AC13: If an experiment needs a build step for delivery, then the system shall state how that step fits the plain file-copy deployment with zero runtime dependencies or name the explicit deployment change required.

## Invariants & Edge Cases

- Producers: the spike produces baseline measurements, a `checkJs` `tsconfig.json` with incremental JSDoc types over scoped `.cjs` sources, scratch per-entry esbuild output, and the findings/recommendation posted in issue #226. Shipped `.cjs` producers of runtime behavior are untouched except that JSDoc comments carry no runtime behavior change (AC5).
- Consumers: the maintainer deciding per option from the issue #226 findings; existing runtime consumers that must keep working unchanged: `SKILL.md` prose invoking `node <path>.cjs` directly, the 110 test files that `require()` `.cjs` paths, cross-skill relative requires (`sdw-run` into `sdw-config`, `sdw-spec`, `sdw-memory`), and plain file-copy deployment into `.agents/skills/` (including the temp consumer-layout copy in AC8).
- Ordering keys: step order (baseline before experiments, AC1/AC2 before AC3/AC6) and per-entry-point identity (small versus large invocations) key every size/startup comparison in AC7. `n/a because` the spike introduces no persisted ordering keys, sequence fields, or selection logic over stored state; scratch bundles and findings are report-only artifacts.
- Legacy data: existing `.cjs` sources, tests requiring them, and consumer copies already installed under `.agents/skills/` remain valid and readable as-is. The spike defines no new on-disk format and migrates no legacy data; scratch bundle output is throwaway experiment material, and consumer copies updated mid-flight are a named risk in AC9.
- Multi-attempt and failure-after-success sequences: experiments are repeatable scratch runs that may be revised before findings are posted; a bundle that regresses the small-invocation case (AC7) or fails to execute from the temp consumer copy (AC8) is recorded as a finding/risk, not shipped, so no consumer-facing failure-after-success sequence arises because shipped `.cjs` paths and `SKILL.md` invocation paths stay unchanged (AC12). Read-only inputs are the shipped `.cjs` tree and installed consumer copies.

## Notes

- Imported from github as item #226; rewritten 2026-12-15 to the current spec standard (EARS criteria, filled invariants, final Memory Reconciliation section).
- Spike, not migration: the deliverable is measured findings plus a per-option adopt/drop recommendation in issue #226 (AC9, AC10). Any adoption (checkJs as standard, bundle-at-packaging, or a phased TS epic) needs its own later decision.
- All shipped helper scripts and tooling anchors remain Node.js CommonJS (.cjs) using standard library modules only; zero runtime npm dependencies, Node 22 standard library, and deterministic CLI anchors are preserved. `tsc` and esbuild are experiment tooling for this spike, not runtime dependencies added by it.
- Adhere strictly to the 3-Tier skill authoring standard and EARS acceptance criteria conventions.
- Named risks to carry into findings: Node 22 type-stripping is erasable-syntax only; tests requiring internal modules; consumer copies updated mid-flight.

## Out of Scope

| Feature | Reason |
|---------|--------|
| Full `.cjs` to `.ts` migration | Separate epic if the spike recommends it; this issue is a time-boxed investigation with a written recommendation, not the migration itself |
| Changing the single-file versus per-skill entry-point CLI shape | Explicitly out of scope in the issue; the spike measures per-entry bundles without changing entry-point shape (AC12) |
| Any change to skill invocation paths in `SKILL.md` files | Explicitly out of scope in the issue; deployment stays direct `node <path>.cjs` invocation from prose during the spike (AC12) |
| Shipping bundled/minified artifacts or adopting checkJs/bundling as the delivered standard | Bundle output is scratch experiment material (AC6) and checkJs merges no runtime behavior change (AC5); adoption follows only from the AC10 recommendation |

## Assumptions & Open Questions

| Assumption | Chosen default | Rationale | Confirmed |
|------------|----------------|-----------|-----------|
| Workspace directory standards | Follow canonical .sdw workspace guidelines | Consistent developer ergonomics across projects | y |
| checkJs starting scope | `sdw-rules` plus `sdw-config` types as shared contracts, within one or two representative skills | The issue suggests this scope first because `sdw-config` types are shared contracts; the spike report states the scope actually run | n |
| Adopt/drop thresholds | No numeric threshold is preset; the recommendation states its decision basis from measured deltas, defect yield, effort, and risks | The issue requires a clear decision per option but defines no numeric cutoff; inventing one would fabricate evaluation criteria | n |
| Measurement method | Baselines and post-change numbers use pinned Node 22 and the representative invocations in AC1, with the method actually used stated in the findings so deltas are reproducible | The issue fixes the representative invocations and pinned Node 22 but specifies no repetition or aggregation protocol | n |
| Experiment tooling boundary | `tsc` and esbuild are used only for the spike and its scratch output; no runtime dependency is added | Preserves zero runtime dependencies and plain file-copy deployment, the product guarantees this spike must not silently break | y |

## Definition of Ready (DoR)

| Readiness Item | Requirement | Verification Method |
|----------------|-------------|---------------------|
| Specification schema | YAML frontmatter and EARS acceptance criteria valid | Run validate_spec.cjs in authoring mode |
| Directory layout | Target workspace directories exist and are writable | File system check |
| Baseline capture | Representative invocations run on pinned Node 22 before any experiment change | Recorded AC1/AC2 baseline numbers in the spike findings |
| Temp consumer layout | A copied `.agents/skills/` layout in a temp dir can execute a bundled entry point | AC8 execution from the temp copy, recorded in the findings |
| Findings channel | Issue #226 accepts the findings and recommendation write-up | AC9/AC10 posts visible on the issue |

## Validation & Observation Notes

### Telemetry & Observable Signals

- Spike findings in issue #226 name baseline and post-change startup time and installed size per representative invocation (AC1, AC2, AC7), the checkJs error count, real defects caught, and effort per file (AC4), and the per-option adopt/drop decision (AC10).
- Bundle experiment evidence names the scratch output per entry point and its execution result from a temp consumer-layout copy (AC6, AC8).
- Deterministic command lines for the baseline, `tsc --checkJs`, and esbuild runs are recorded in the findings so the measurements can be re-run.

### Negative & Failing Test Scenarios

- Small-invocation regression: a per-entry bundle forces `sdw-rules` (15 KiB) to parse the full 1.36 MiB tree; expect this recorded as a measured startup regression or risk in AC7/AC9 findings, not a shipped change.
- Bundle fails to execute from a temp consumer-layout `.agents/skills/` copy: expect the failure and its cause recorded as a finding under AC8/AC9, with shipped `.cjs` paths untouched.
- checkJs experiment surfaces errors: expect the error count and any real defects reported under AC4, with no merged runtime behavior change under AC5 regardless of yield.
- A build step that cannot fit plain file-copy deployment: expect AC13 to name the explicit deployment change required instead of silently changing deployment.

## Memory Reconciliation

- Consulted: `sdw-memory query "00150 checkJs typing bundle TypeScript migration spike scripts" --backend auto` on 2026-12-15. Result: 5 hints (`memory-traps:0 hints`, `memory-files:consult-skipped`, `spec-memo:0 hints`, `constitution:3 hints` from `area-general.md` and `area-sdw-memory.md`, `history:2 hints` from unrelated spec 00080 run evidence and spec 00090 review prompt). No returned hint names checkJs, a TypeScript migration, esbuild bundling, or `.cjs` typing, so no hint was applied as spike-specific guidance.
- Fixed by this spec: n/a because no applicable trap was returned; this spec is an evidence-gathering spike and fixes no recorded trap.
- Not fixed: the generic constitution and history hints returned by the consult remain active on their own backends and are neither consumed nor retired by this spike; any later adoption or migration spec must re-consult memory for its own scope.
