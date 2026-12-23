# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00134-us-200-feat-reconstructable-constitutio
- **Run ID:** run-1797300431768-00134-us-200-feat-reconstructa
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-15T02:07:12.582Z

## Harness Reload

- **Previous Slug:** 00139-us-209-fix-sdw-spec-import-stop-duplica
- **Changed Files:**
  - `skills/sdw-spec/scripts/spec_creator.cjs`
- **At Head:** f3e0f3560114adf22c96bcd0ae5816c60a230c78

## Decision Gaps & Resolutions

| Dimension | Question | Resolution | Source |
|---|---|---|---|
| state_persistence | Where should session state be persisted across runs? | (Recommended) Persist to .sdw/state/{runId}.state.json | Recommended default |

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 3
- **Gaps Resolved:** 1

## Technical Blueprint

- **Architectural Approach:** Establish deterministic architectural standards, test criteria, and automated verification boundaries for feat: reconstructable constitution — detailed current-state bundle + experimental reverse-specs generated only from constitution.
- **Test Plan:** Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
- **Target Files:**
  - `skills/sdw-project/scripts/sdw_project.cjs`
  - `skills/sdw-project/references/constitution_format.md`
  - `skills/sdw-project/SKILL.md`
  - `references/constitution_format.md`
  - `.sdw/specs/constitution/area-sdw-project.md`

## Refined Spec Snapshot

```markdown
---
id: "200"
slug: 00134-us-200-feat-reconstructable-constitutio
title: "feat: reconstructable constitution — detailed current-state bundle + experimental reverse-specs generated only from constitution"
source: github
sourceIssue: 200
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/200
type: feature
status: awaiting-approval
specDate: 2026-12-14
---
# Specification — feat: reconstructable constitution — detailed current-state bundle + experimental reverse-specs generated only from constitution

## Description

Enrich the Product Constitution generator (`sdw-project bootstrap`/`update`/`check`) so the constitution bundle becomes a standalone reconstruction source: folding implemented specs captures requirements, EARS acceptance criteria, invariants, and failure cases (not only Summary leads), cross-checks delivered code evidence for concrete surfaces, and writes clean current-state detail with supersession applied. Each area (and the project-level architecture content) carries reconstructive sections; `check` warns on missing/placeholder sections by default and fails under `--strict`. Split by grill decision (2026-12-14): the experimental constitution-to-specs conversion lives in sibling spec 00135, blocked on this spec.

## Problem

The Product Constitution (`sdw-project`, spec 00089 / #114) is a current-state rollup derived from implemented specifications, but it is **not reconstructive**: today it summarizes, it does not describe the product in enough detail to rebuild it if the original specifications were lost.

Evidence in the current implementation:

- `skills/sdw-project/scripts/sdw_project.cjs` — `parseSpecFile` extracts only the `Summary` section of each spec; `summaryLead` (the no-agent-prose fallback) keeps only the newest spec's Summary lead per area. Description, EARS acceptance criteria, invariants, negative/error cases, config keys, interfaces, and file/module maps are never folded in.
- `skills/sdw-project/references/constitution_format.md` — fallback prose is explicitly "a capped lead paragraph from the newest specification".
- `sdw-project check` reports only ledger drift (missing/ghost specs, orphan areas, stale `synthesized-through`). It never checks whether an area carries enough detail to reconstruct anything.
- The generator loops specification files only. It never loops the delivered code, so interfaces, config surfaces, and module layout actually shipped are absent from the constitution.
- Resulting failure mode: delete (or hide) the original spec files and try to rebuild the product from the constitution alone — the information needed (behavior rules, edge cases, contracts, constraints) is simply not there. The constitution's area prose is a reading summary, not a rebuild source.

## Goal

Make the constitution bundle a **standalone reconstruction source**:

> Given **only** the full constitution source — the router file plus its linked related files (area subfiles and any files they link to inside the constitution directory) — it must be possible to regenerate specifications detailed enough to rebuild the same, most-similar-possible product, **without access to the original implemented specifications**.

Two distinct conversions are in scope:

1. **Generator enrichment** (`bootstrap` / `update`): while looping the implemented spec files **and the delivered code**, write a constitution detailed enough for reconstruction — a clean current-state rewrite, not copied spec text and not references/links to the original specs.
2. **Experimental reverse conversion**: a new feature that converts the constitution into specs, reading **only** the constitution bundle, writing to `{constitution directory}/reverse-specs`, and never overwriting the original specs.

"Most-similar-possible" is the bar, not byte-identical: superseded behavior stays superseded (existing incremental-supersession rule), and implementation choices may change (see Architecture below) as long as durable behavior and observable contracts are preserved.

## Proposal

> Scope split (grill, 2026-12-14): sections 2 and 3 below (experimental `reverse-specs` conversion and its round-trip proof) moved to sibling spec `00135-us-200-reverse-specs-from-constitution-only`, blocked on this spec. This spec covers section 1 only. The moved text is kept here as context; 00135 is authoritative for it.

### 1. Improve the constitution generator to emit reconstructive detail

- **Fold more than Summary.** When looping each implemented spec, extract structured detail: purpose, Description requirements, EARS acceptance criteria (positive, invariant, and failure/negative cases), config keys and defaults, CLI/API/file interfaces, state and data, constraints, and named target files/modules. Merge across specs in the same area with supersession applied: only today's truth survives, rewritten cleanly.
- **Loop the code as evidence.** Cross-check spec intent against the delivered code (interfaces actually exposed, config keys actually read, files/modules that actually exist, exit codes/messages) and fold that concrete detail into the constitution. Where spec and code disagree, surface the discrepancy (e.g. via `check`) instead of silently inventing behavior. Settled by grill (2026-12-14): code confirms and concretes, never originates — code-only behavior with no implemented spec is not folded in as a feature and stays absent per spec 00089 AC8; this spec revisits AC8 narrowly for concrete-surface evidence only, not silently.
- **No copying, no referencing.** Reconstructed detail is a clean current-state rewrite: no verbatim spec passages, and no links/references to original spec files that a reader would need to follow to understand or rebuild the product. The ledger and *Delivered features* tables may keep prefix/slug/title history (existing behavior); the descriptive content must stand alone.
- **Reconstructive areas/sections.** Organize detail so a rebuilder can act on it, for example:
  - **Architecture & stack** — current stack (languages, runtimes, frameworks, layout) recorded as the *current choice*. Durable parts (observable contracts: CLI surface, config schema, file formats, exit codes, protocols) are distinguished from replaceable parts: a rebuild may substitute an equivalent stack (e.g. another language), provided the contracts and behavior are preserved. The reverse-specs must encode this distinction, not hard-wire the original stack as a requirement.
  - **Business rules** — domain rules, invariants, validations, edge/error cases: what must always/quasi-always hold, in testable (EARS-style) form.
  - **Features / capabilities** — per area: user-visible behavior, flows, inputs/outputs, state transitions.
  - Plus, where applicable: data & state model, external interfaces/integrations, configuration surface, non-functional constraints (performance, security, determinism), and domain vocabulary.
  - Keep the existing coarse area model and `splitLines` behavior; the reconstructive sections live inside area subfiles (or inline when unsplit), with the router remaining summary + links.
- **Completeness gate.** Extend `check` to flag areas whose reconstructive sections are missing or placeholder-only, so "detailed enough to rebuild" is verifiable rather than aspirational. Settled by grill (2026-12-14): missing sections are warnings under default `check` (existing constitutions must not instantly fail), and `check --strict` makes them failures.

### 2. Experimental: convert constitution into specs (`reverse-specs`)

- New explicit `sdw-project` subcommand, e.g. `sdw-project reverse-specs [--root <path>] [--json] [--force]` (final name decided during spec authoring), routed by `sdw-router` like the existing subcommands.
- **Input is only the constitution bundle:** start at `constitution.file`, follow its relative links (area subfiles under `constitution.areasDir`, and any related files linked from router/areas inside the constitution directory). The conversion **must not read** original specification files, `index.specs.md`, or the product codebase to fill gaps. If the constitution bundle lacks detail, the output spec must say so (gap/assumption note) instead of fetching it elsewhere; a broken constitution link is reported, not silently skipped.
- **Output location:** `{constitution directory}/reverse-specs/` (default: `{areasDir}/reverse-specs`, i.e. `{specsDir}/constitution/reverse-specs`). Files are locally numbered (`00001-<slug>.md`, …) inside that directory only.
- **Never overwrite originals:** the command writes only under `reverse-specs/`; it never writes to the specs directory root, never edits `index.specs.md`, and refuses to overwrite a non-empty `reverse-specs/` directory unless explicit `--force` is given (refusal leaves every existing file untouched).
- **Self-contained output specs:** each generated spec is a clean rewrite that stands alone — no copied original spec text, no references/links to original spec files — and is valid in `sdw-spec` authoring mode (`validate_spec.cjs`). Provenance is limited to neutral metadata such as "experimentally generated from the Product Constitution".
- **Granularity:** one reverse-spec per area or per coherent capability cluster reconstructed from current-state content (not one per historical ledger row; superseded behavior is not replayed). Exact rule decided during spec authoring.
- **Stack-agnostic rebuild:** where the constitution's architecture area records the current stack, the reverse-spec expresses behavior/contracts as binding and the stack as the current, replaceable choice, so the same reverse-specs can rebuild the product on a different stack.
- **Experimental framing:** explicit manual invocation only — no automatic delivery hook (`sdw-ship-pr` must not run it), labeled experimental in `sdw-project` docs/help. While `constitution.enabled` is not `true`, it is a no-op exit `0` like every other subcommand.
- **Existing product guarantees hold:** script-side work is deterministic, Node.js standard library only, atomic writes; prose synthesis remains host-agent work guided by the skill (no LLM/API calls from the script), mirroring the current constitution synthesis contract.

### 3. Round-trip proof (the experiment's success scenario)

In a fixture: bootstrap the enriched constitution from several implemented specs (including at least one supersession), then **remove/hide the original specs and code**, run `reverse-specs` reading only the constitution bundle, and show that the generated specs are detailed enough for a fresh builder to reconstruct the most-similar product — including on a substituted stack where the architecture area allows it.

## Out of scope

- Promoting, merging, or auto-installing reverse-specs as real specifications (output stays in `reverse-specs/` until a human decides otherwise).
- Byte-identical or history-replaying reconstruction (superseded wording/behavior stays out, per the existing supersession rule).
- Script-side LLM/API synthesis calls or any new runtime dependency.
- Deriving the constitution from git history alone.
- Guaranteeing identical internal code structure or stack on rebuild, where the architecture area permits substitution.

## Open questions (decide during spec authoring)

> Settled by grill (2026-12-14): Q1 split (00135 owns reverse-specs granularity/numbering); Q2 no new config key; Q3 code confirms/concretes only; Q4 whole-directory `--force` replace (00135); Q5 warnings default, `--strict` fails. Kept below as the historical decision list.

1. Granularity of reverse-specs: per area vs per capability cluster, and the local numbering/`index` inside `reverse-specs/`.
2. Config surface: derive the output directory from `areasDir`, or add an explicit key (e.g. under `constitution.*`); likewise whether a separate default-off toggle beyond `enabled` is warranted.
3. Code as a source: may code evidence add detail no spec states, or only confirm/flag? (Current rule forbids code-only features; this issue proposes revisiting it explicitly.)
4. `--force` semantics for `reverse-specs`: replace whole directory, or per-file?
5. Should the completeness gate live in `check` by default or behind a strict flag, given existing constitutions would immediately flag?

## Verification plan (for the implementing spec)

- Fixture round-trip: two-plus implemented specs in one area with a supersession → enriched `bootstrap` → delete originals/code → `reverse-specs` → authoring validation passes; assert superseded wording absent, original-spec references absent, architecture stack marked replaceable.
- Safety fixtures: originals hash-identical after conversion; second run refuses without `--force`; disabled constitution is a no-op; inline (unsplit) and split modes both convert; broken area link reported.
- Regression: existing `sdw_project_constitution_*` tests still pass; `sdw-spec` scanning/indexing ignores `reverse-specs/`; `npm test` green.
- Docs sync when implemented: `skills/sdw-project/SKILL.md`, `references/constitution_format.md`, `GLOSSARY.md`, `FEATURES.md`, `README.md`, `sdw-router` intent row, and the site copy/island if claims change.


### Design Intent

Establish deterministic architectural standards, test criteria, and automated verification boundaries for feat: reconstructable constitution — detailed current-state bundle + experimental reverse-specs generated only from constitution.

### Prior Work Sweep

Reviewed existing workspace implementations and tracker references prior to specification formulation. Constitution current state in `.sdw/specs/constitution/area-sdw-project.md` (synthesized-through 61): bundle is off by default, resolves `file`/`areasDir`/`splitLines` (default 300) from `constitution.*` config, and rewrites superseded behavior inside per-area agent-state blocks.

## Acceptance Criteria

- AC1: When `sdw-project bootstrap` or `update` folds an implemented specification, the system shall capture its requirements, acceptance criteria (including invariants and failure cases), config keys, interfaces, and named target files, and shall rewrite them as clean current-state detail with supersession applied.
- AC2: When folding, the system shall cross-check delivered code evidence for concrete surfaces (exposed interfaces, config keys actually read, existing files/modules, exit codes), shall report spec-vs-code discrepancies through `check` instead of silently folding contradictory detail, and shall not fold code-only behavior with no implemented specification as a feature.
- AC3: The generated constitution descriptive content shall stand alone with original specification files absent: it shall contain no copied spec passages and no references to original spec files needed for reconstruction (ledger and Delivered-features history rows excepted).
- AC4: The system shall include the reconstructive sections that apply (architecture/stack, business rules, features/behavior, data/state, interfaces, configuration, constraints, vocabulary) in each constitution area and in the project-level architecture content, and `check` shall warn when a required section is missing or placeholder-only.
- AC5: The system shall distinguish binding observable contracts from the current replaceable stack choice within architecture/stack content, so reconstruction on an equivalent different stack remains possible.
- AC6: When `sdw-project check` runs without `--strict`, the system shall report missing reconstructive sections as warnings that do not fail the command; when `check` runs with `--strict`, the system shall fail the command on missing reconstructive sections.
- AC7: The system shall keep all constitution writes atomic, Node.js standard-library-only, and inside the project root, including under `constitution.enabled` gating.

## Invariants & Edge Cases

- Producers: `sdw-project bootstrap`/`update` folding in `skills/sdw-project/scripts/sdw_project.cjs` (spec files via registry order, delivered code as concrete-surface evidence) writes `constitution.md` router plus area subfiles under `constitution.areasDir`; the `sdw-ship-pr` constitution hook invokes `update` at delivery when `constitution.enabled` is true.
- Consumers: human readers rebuilding from the bundle alone; sibling spec 00135 (`reverse-specs`, bundle-only reader); `sdw-project check` completeness/drift reporting. `sdw-spec` scanning of `{specsDir}` must keep treating `constitution/` content as non-specification material.
- Ordering keys: specs fold in registry order; supersession is incremental via the ledger `Area` column and per-area `synthesized-through` marker — newest folded truth wins and stale detail is rewritten, never accumulated historically.
- Legacy data: pre-00134 constitutions (Summary-lead prose, capped fallback paragraphs) remain readable; missing reconstructive sections surface as `check` warnings (not failures) until the next `update` enriches the area. Split (`splitLines`) and inline modes both carry the new sections.
- Multi-attempt and failure-after-success sequences: `bootstrap`/`update` reruns are idempotent for identical inputs (existing guarantees); a failed fold must not partially rewrite an area (atomic writes per AC7); `check` is read-only.
- Invariants touched (retro hint): Constitution descriptive content stands alone (no copied passages, no reconstruction-needed references to original specs); code evidence concretes surfaces but never originates features (00089 AC8 narrowed, not dropped).

## Notes

- Imported from github as item #200.
- Rewrite 2026-12-14 (all-open-issues import batch, specs 00136-00141): added the final Memory Reconciliation section per the standing end-of-spec rule; status unchanged.
- Grill (maintainer, 2026-12-14): split approved — this spec covers generator enrichment + completeness gate only; experimental `reverse-specs` moved to sibling 00135 (blocked on this spec). Code confirms/concretes, never originates (00089 AC8 narrowed). Completeness: warnings by default, `check --strict` fails. No new config key. Remaining rounds settled with recommended defaults per maintainer instruction; ACs rewritten in clean EARS form (prior shall-mangled text replaced).
- All helper scripts and tooling anchors must use Node.js CommonJS (.cjs) using standard library modules only.
- Adhere strictly to the 3-Tier skill authoring standard and EARS acceptance criteria conventions.

## Out of Scope

| Feature | Reason |
|---------|--------|
| Unrelated architecture refactoring | Scope is strictly bounded to the requirements of 00134-us-200-feat-reconstructable-constitutio |

## Assumptions & Open Questions
| state_persistence | Persist to .sdw/state/{runId}.state.json | Grilling decision confirmed | y |


| Assumption | Chosen default | Rationale | Confirmed |
|------------|----------------|-----------|-----------|
| Workspace directory standards | Follow canonical .sdw workspace guidelines | Consistent developer ergonomics across projects | y |
| Scope split | 00134 = enrichment + gate; 00135 = experimental reverse-specs (blocked on 00134) | One independently deliverable feature per spec; round-trip experiment droppable without losing enrichment value | y |
| Code as source | Code confirms/concretes surfaces and feeds discrepancy warnings; never originates features | Preserves 00089 AC8 narrowed; avoids canonizing accidental code detail as requirements | y |
| Completeness severity | Warnings by default; `check --strict` fails | Existing constitutions would instantly fail a default-on gate and train users to ignore `check` | y |
| Config surface | No new key; no toggle beyond `constitution.enabled` | Derived/simple surface per product guarantees | y |
| Section set | Architecture/stack, business rules, features/behavior, data/state, interfaces, configuration, constraints, vocabulary, as applicable per area | Matches Proposal section list; router stays summary+links, sections live in area subfiles or inline | y |

## Definition of Ready (DoR)

| Readiness Item | Requirement | Verification Method |
|----------------|-------------|---------------------|
| Specification schema | YAML frontmatter and EARS acceptance criteria valid | Run validate_spec.cjs in authoring mode |
| Directory layout | Target workspace directories exist and are writable | File system check |

## Validation & Observation Notes

### Telemetry & Observable Signals

- Deterministic command execution logs and structured console progress reports.
- Non-zero exit codes returned upon validation or verification failures.

### Negative & Failing Test Scenarios

- Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.

## Memory Reconciliation

- Consulted: per-spec enrichment consult on 2026-12-14 (`sdw-memory query "00134 constitution sdw-project"` plus `memo search`) returned trap `ci-spec-validation-loop-excludes-constitution` (active); constitution area `area-sdw-project.md` read as current-state input. Earlier vault search for constitution generation traps returned none.
- Fixed by this spec: n/a because no consulted trap records a defect this specification retires.
- Not fixed: `ci-spec-validation-loop-excludes-constitution` remains active on purpose as an implementation guard (authoring-validation loops must exclude constitution material, including any future reverse-specs content); the sibling reverse-specs conversion is tracked in spec 00135, blocked on this specification.
```
