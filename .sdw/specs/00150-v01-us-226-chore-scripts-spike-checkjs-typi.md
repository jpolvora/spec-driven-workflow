---
id: "226"
slug: 00150-v01-us-226-chore-scripts-spike-checkjs-typi
title: "chore(scripts): spike checkJs typing and per-entry bundle to evaluate a TypeScript migration"
source: github
sourceIssue: 226
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/226
type: feature
status: draft
specDate: 2026-12-15
---
# Specification — chore(scripts): spike checkJs typing and per-entry bundle to evaluate a TypeScript migration

## Part 1 — For humans

Goal: Measure whether JSDoc typing with `tsc --checkJs` over the existing `.cjs`
sources, and a per-entry-point esbuild bundle and minify step at packaging time,
deliver enough type-safety and size or startup benefit to justify a later full
TypeScript migration. The deliverable is a time-boxed spike: measured findings
and a written recommendation in issue #226, with the shipped `.cjs` runtime,
direct `node <path>.cjs` invocation, and plain file-copy deployment left as
they are today.

Why: Without measurements, a TypeScript migration could be adopted for assumed
speed or size gains. TypeScript compiles to JavaScript, so the language alone
speeds up nothing and shrinks nothing; only bundling, minification, or
tree-shaking can change size or startup, and those options stand apart from
TypeScript. Today's scripts total 42 files, 33,313 lines, and 1.36 MiB raw,
yet representative startup overhead sits near a 45 ms ceiling while real runs
spend seconds to minutes in LLM, `gh`, and `git` subprocesses. A full migration
also carries a wide blast radius: 110 test files `require()` `.cjs` paths
directly, skills reach across each other with relative requires, and skill
prose carries every invocation string. This spike replaces assumed gains with
measured deltas and a checkJs defect yield before anyone proposes a migration
epic.

User-visible change: People using the skills today see no change in
installation or invocation during the spike. The visible result is a public
evidence record on issue #226: baseline and post-experiment startup time and
installed size per representative invocation, checkJs error counts, real
defects caught, and effort per file, plus the named risks. Any later change in
how skills ship or run arrives only through a separate adoption decision and
its own specification.

Scope: Baseline first, on pinned Node 22, for a small invocation
(`sdw-rules doctor`) and large ones (`sdw-run --help`, `sdw-ship-pr` help):
startup time and installed size before any experiment change. Then two scratch
experiments: `checkJs` typing over one or two representative skills, starting
with `sdw-rules` plus `sdw-config` types as shared contracts, with JSDoc added
incrementally and no runtime behavior change; and per-entry-point esbuild
bundles (bundle plus minify, CJS format) built into scratch output only,
compared against the baseline including the small-invocation regression case,
and run from a temporary consumer-layout copy under `.agents/skills/`.
Findings and a per-option recommendation land in issue #226.

Out of scope: the migration itself,
a full `.cjs` to `.ts` migration, a change to the single-file versus per-skill
entry-point CLI shape, changes to skill invocation paths in `SKILL.md` files,
and shipping bundled or minified artifacts or adopting `checkJs` or bundling
as the delivered standard. Adoption of any option follows only from the
recommendation in issue #226 and a later separate decision.

Human-owned decisions: The maintainer owns the spike-versus-adopt decision
after the findings land, option by option: adopt `checkJs` only, adopt
bundling at packaging time only, proceed to a phased TypeScript migration
epic, or drop the idea. The maintainer also confirms the provisional starting
scope and measurement method (no numeric adopt/drop threshold is preset, and
none is invented in Area 2), and approves any explicit deployment change if a
build step becomes part of delivery. Confirming the checkJs starting scope,
the adopt/drop basis, and the measurement method stays open for the human; the
experiment tooling boundary (`tsc` and esbuild stay experiment-only, with zero
runtime dependencies added) is already settled.

## Part 2 — For the implementing agent

### Steps

1. Capture the baseline before any experiment change on pinned Node 22: startup time and installed size for `sdw-rules doctor` (`skills/sdw-rules/scripts/sdw_rules.cjs`), `sdw-run --help` (`skills/sdw-run/scripts/sdw_run.cjs`), and `sdw-ship-pr` help (`skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs`), stating the measurement method actually used so deltas stay reproducible.
   Done when: baseline startup times and installed sizes for all three representative invocations are recorded before any experiment file or scratch output exists (AC1, AC2).
2. Run the checkJs experiment: add a `tsconfig.json` with `checkJs` (noEmit or emit-neutral) scoped to `sdw-rules` (`skills/sdw-rules/scripts/sdw_rules.cjs`) plus `sdw-config` types as shared contracts (`skills/sdw-config/scripts/sdw_config.cjs`), within one or two representative skills, add JSDoc types incrementally, and run `tsc --checkJs` with the exact invocation recorded in the findings.
   Done when: the `tsc --checkJs` run is recorded, the error count, real defects caught, and effort per file are reported, and the experiment merges no runtime behavior change (AC3, AC4, AC5).
3. Run the bundle experiment into scratch output only, not shipped artifacts: build per-entry-point esbuild bundles (bundle plus minify, CJS format) for `sdw_rules.cjs`, `sdw_run.cjs`, and `sdw_ship_pr.cjs` entry points, then compare bundle size and startup time against the step 1 baselines, including the small-invocation regression case represented by `sdw-rules`.
   Done when: scratch bundle outputs exist per entry point and the size and startup comparison, net of the small-invocation regression, is recorded (AC6, AC7).
4. Verify a bundled entry point from a temporary consumer-layout copy under `.agents/skills/` in a temp consumer dir, executing the bundled entry point from that copy rather than from the repo tree.
   Done when: the execution result from the temp copy, success or failure with its cause, is recorded in the findings (AC8).
5. Evaluate the named risks and the deployment fit: Node 22 type-stripping limits (erasable-syntax only), tests requiring internal modules, and consumer copies updated mid-flight, plus how any build step needed for delivery fits plain file-copy deployment with zero runtime dependencies or names the explicit deployment change required.
   Done when: every named risk is addressed in the findings draft and the build-step deployment statement is present (AC9, AC13).
6. Post findings and the per-option recommendation in issue #226: measured deltas, checkJs defect yield, the named risks, and a clear adopt or drop decision per option (adopt `checkJs` only, adopt bundle-at-packaging only, proceed to a phased TypeScript migration epic, or drop); if the recommendation favors a phased epic, include the per-skill phased outline and the breakage window note.
   Done when: the findings and recommendation posts are visible on issue #226 with a decision per option and the per-skill phased outline present whenever the epic is favored (AC9, AC10, AC11).
7. Hold the guardrails throughout the spike: do not change the single-file versus per-skill entry-point CLI shape or any `SKILL.md` invocation path, and keep `tsc` and esbuild as experiment tooling only with zero runtime npm dependencies added.
   Done when: the delivered diff shows no CLI shape or `SKILL.md` invocation path change and no runtime dependency added (AC5, AC12, AC13).

Exact files and symbols:

- `skills/sdw-rules/scripts/sdw_rules.cjs` (`doctor`): small representative invocation, baseline and bundle regression case.
- `skills/sdw-run/scripts/sdw_run.cjs` (`--help`): large representative invocation, baseline and bundle comparison.
- `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs` (help invocation): large representative invocation, baseline and bundle comparison.
- `skills/sdw-config/scripts/sdw_config.cjs`: shared contract types for the checkJs starting scope.
- `tsconfig.json` (spike-scoped, `checkJs`, noEmit or emit-neutral): experiment configuration; its exact location and invocation are recorded in the findings.
- Scratch esbuild outputs (per entry point, bundle plus minify, CJS format) and the temporary consumer-layout copy under `.agents/skills/`: throwaway experiment material, with execution evidence recorded in the findings.
- `skills/*/SKILL.md` invocation strings (`node <path>.cjs`): read-only inputs that stay unchanged during the spike.
- Issue #226: the findings and per-option recommendation post, the single deliverable channel for the spike decision.

### Evaluation criteria

The evaluation criteria are the measurements and counts from the steps above.
The recommendation states, per option, whether the measured type-safety yield
(checkJs error count, real defects caught, effort per file) or the measured
size and startup delta (per-entry bundle, net of the small-invocation
regression) justifies proceeding. That judgment is stated against the product
guarantees of zero runtime npm dependencies, Node 22 standard library,
deterministic CLI anchors, and plain file-copy deployment. The legacy states
are the recorded measurements themselves: a bundle that regresses the small
invocation, a bundle that fails from the temp consumer copy, and a checkJs run
that surfaces errors are all recorded as findings, with shipped `.cjs` paths
untouched. No numeric adopt or drop threshold is preset, and none is invented
here; the recommendation states its decision basis from measured deltas,
defect yield, effort, and risks.

### Acceptance Criteria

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

### Prior Work Sweep

Existing surfaces referenced by the issue and reviewed for this specification: the 42 `skills/**/scripts/*.cjs` sources and their measured sizes/startup on 2026-12-15, the plain file-copy deployment (`npx skills`, installer into `.agents/skills/`, direct `node <path>.cjs` invocation from `SKILL.md` prose, zero runtime dependencies), the 110 test files that `require()` `.cjs` paths directly, cross-skill relative requires (`sdw-run` into `sdw-config`, `sdw-spec`, and `sdw-memory`), and every invocation string in skill docs. The issue references no prior checkJs, `tsc`, or esbuild bundle experiment in this repository; its measured context is the baseline this spike extends.

### Evidence and design intent

- 42 script files under `skills/**/scripts/*.cjs`: 33,313 lines, 1.36 MiB raw, 363 KiB gzipped (per-file sum), measured on this repo on 2026-12-15. Largest: `sdw_run.cjs` 264 KiB, `sdw_ship_pr.cjs` 148 KiB, `sdw_config.cjs` 98 KiB.
- Startup under pinned Node 22: bare `node` ~71 ms, `sdw_rules.cjs doctor` ~91 ms, `sdw_run.cjs --help` ~117 ms despite loading ~10 sibling modules. The load/parse overhead ceiling is ~45 ms; real runs are dominated by LLM, `gh`, and `git` subprocesses (seconds to minutes).
- TypeScript compiles to JavaScript, so TypeScript alone cannot speed execution or shrink output. Only bundling, minification, or tree-shaking can, and those do not require TypeScript. A single-file bundle would also make small invocations (for example `sdw-rules`, 15 KiB) parse 1.36 MiB, so it can be slower per small call.
- Deployment today is a plain file copy (`npx skills`, installer into `.agents/skills/`) with zero runtime dependencies and direct `node <path>.cjs` invocation from `SKILL.md` prose. Any build step must fit that path or change it explicitly.
- Blast radius of a full migration: 110 test files `require()` `.cjs` paths directly, cross-skill relative requires (`sdw-run` reaches into `sdw-config`, `sdw-spec`, and `sdw-memory`), and every invocation string in skill docs.
- Design intent: establish an evidence-based adopt/drop decision for checkJs typing, per-entry bundling at packaging time, and a possible phased TypeScript migration epic, without committing to any of them. The spike preserves the shipped `.cjs` runtime, its direct `node <path>.cjs` invocation, and the zero-runtime-dependency deployment; experiment tooling (`tsc`, esbuild) informs the decision and does not become a runtime dependency through this spec.
- Spike, not migration: the deliverable is measured findings plus a per-option adopt/drop recommendation in issue #226 (AC9, AC10). Any adoption (checkJs as standard, bundle-at-packaging, or a phased TS epic) needs its own later decision.
- All shipped helper scripts and tooling anchors remain Node.js CommonJS (.cjs) using standard library modules only; zero runtime npm dependencies, Node 22 standard library, and deterministic CLI anchors are preserved. `tsc` and esbuild are experiment tooling for this spike, not runtime dependencies added by it.

### Negative scenarios

- Small-invocation regression: a per-entry bundle forces `sdw-rules` (15 KiB) to parse the full 1.36 MiB tree; expect this recorded as a measured startup regression or risk in AC7/AC9 findings, not a shipped change.
- Bundle fails to execute from a temp consumer-layout `.agents/skills/` copy: expect the failure and its cause recorded as a finding under AC8/AC9, with shipped `.cjs` paths untouched.
- checkJs experiment surfaces errors: expect the error count and any real defects reported under AC4, with no merged runtime behavior change under AC5 regardless of yield.
- A build step that cannot fit plain file-copy deployment: expect AC13 to name the explicit deployment change required instead of silently changing deployment.

### Definition of Ready (DoR)

| Readiness Item | Requirement | Verification Method |
|----------------|-------------|---------------------|
| Specification schema | YAML frontmatter and EARS acceptance criteria valid | Run validate_spec.cjs in authoring mode |
| Directory layout | Target workspace directories exist and are writable | File system check |
| Baseline capture | Representative invocations run on pinned Node 22 before any experiment change | Recorded AC1/AC2 baseline numbers in the spike findings |
| Temp consumer layout | A copied `.agents/skills/` layout in a temp dir can execute a bundled entry point | AC8 execution from the temp copy, recorded in the findings |
| Findings channel | Issue #226 accepts the findings and recommendation write-up | AC9/AC10 posts visible on the issue |

### Chosen defaults the execution depends on

- Workspace directory standards: follow canonical .sdw workspace guidelines (Confirmed: y).
- checkJs starting scope (provisional, human-owned): `sdw-rules` plus `sdw-config` types as shared contracts, within one or two representative skills; the spike report states the scope actually run (Confirmed: n).
- Adopt/drop thresholds (provisional, human-owned): no numeric threshold is preset; the recommendation states its decision basis from measured deltas, defect yield, effort, and risks (Confirmed: n).
- Measurement method (provisional, human-owned): baselines and post-change numbers use pinned Node 22 and the representative invocations in AC1, with the method actually used stated in the findings so deltas are reproducible (Confirmed: n).
- Experiment tooling boundary: `tsc` and esbuild are used only for the spike and its scratch output; no runtime dependency is added (Confirmed: y).

### Validation commands

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00150-v01-us-226-chore-scripts-spike-checkjs-typi.md`
- Baseline, small: `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`
- Baseline, large: `node skills/sdw-run/scripts/sdw_run.cjs --help`
- Baseline, large: `node skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs` help invocation, with the exact invocation recorded in the findings
- checkJs experiment: `tsc --checkJs` (noEmit or emit-neutral, exact invocation recorded in the findings)
- Bundle experiment: per-entry-point esbuild bundle plus minify in CJS format into scratch output, with the exact command recorded in the findings

### Telemetry and observable signals

- Spike findings in issue #226 name baseline and post-change startup time and installed size per representative invocation (AC1, AC2, AC7), the checkJs error count, real defects caught, and effort per file (AC4), and the per-option adopt/drop decision (AC10).
- Bundle experiment evidence names the scratch output per entry point and its execution result from a temp consumer-layout copy (AC6, AC8).
- Deterministic command lines for the baseline, `tsc --checkJs`, and esbuild runs are recorded in the findings so the measurements can be re-run.

## Memory Reconciliation

- Consulted: `sdw-memory query "00150 checkJs spike dual-layer rewrite" --backend auto` on 2026-12-15 (pinned Node 22). Result: 5 hints (`memory-traps:0 hints`, `memory-files:consult-skipped`, `spec-memo:0 hints`, `constitution:3 hints`, `history:2 hints` from unrelated spec 00089/00090 run evidence). No returned hint names checkJs, a TypeScript migration, esbuild bundling, or `.cjs` typing, so no hint was applied as spike-specific guidance.
- Fixed by this spec: n/a because no applicable trap was returned; this spec is an evidence-gathering spike and fixes no recorded trap.
- Not fixed: the generic constitution and history hints returned by the consult remain active on their own backends and are neither consumed nor retired by this spike; any later adoption or migration spec must re-consult memory for its own scope.
