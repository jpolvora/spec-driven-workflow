---
id: "200"
slug: 00134-us-200-feat-reconstructable-constitutio
title: "feat: reconstructable constitution — detailed current-state bundle + experimental reverse-specs generated only from constitution"
source: github
sourceIssue: 200
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/200
type: feature
status: draft
specDate: 2026-12-14
---

# Specification — feat: reconstructable constitution — detailed current-state bundle + experimental reverse-specs generated only from constitution

## Description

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

### 1. Improve the constitution generator to emit reconstructive detail

- **Fold more than Summary.** When looping each implemented spec, extract structured detail: purpose, Description requirements, EARS acceptance criteria (positive, invariant, and failure/negative cases), config keys and defaults, CLI/API/file interfaces, state and data, constraints, and named target files/modules. Merge across specs in the same area with supersession applied: only today's truth survives, rewritten cleanly.
- **Loop the code as evidence.** Cross-check spec intent against the delivered code (interfaces actually exposed, config keys actually read, files/modules that actually exist, exit codes/messages) and fold that concrete detail into the constitution. Where spec and code disagree, surface the discrepancy (e.g. via `check`) instead of silently inventing behavior. Code-only behavior with no implemented spec remains a decision point (see Open questions) — the current "specs only" source rule (spec 00089 AC8) is explicitly revisited by this issue, not silently dropped.
- **No copying, no referencing.** Reconstructed detail is a clean current-state rewrite: no verbatim spec passages, and no links/references to original spec files that a reader would need to follow to understand or rebuild the product. The ledger and *Delivered features* tables may keep prefix/slug/title history (existing behavior); the descriptive content must stand alone.
- **Reconstructive areas/sections.** Organize detail so a rebuilder can act on it, for example:
  - **Architecture & stack** — current stack (languages, runtimes, frameworks, layout) recorded as the *current choice*. Durable parts (observable contracts: CLI surface, config schema, file formats, exit codes, protocols) are distinguished from replaceable parts: a rebuild may substitute an equivalent stack (e.g. another language), provided the contracts and behavior are preserved. The reverse-specs must encode this distinction, not hard-wire the original stack as a requirement.
  - **Business rules** — domain rules, invariants, validations, edge/error cases: what must always/quasi-always hold, in testable (EARS-style) form.
  - **Features / capabilities** — per area: user-visible behavior, flows, inputs/outputs, state transitions.
  - Plus, where applicable: data & state model, external interfaces/integrations, configuration surface, non-functional constraints (performance, security, determinism), and domain vocabulary.
  - Keep the existing coarse area model and `splitLines` behavior; the reconstructive sections live inside area subfiles (or inline when unsplit), with the router remaining summary + links.
- **Completeness gate.** Extend `check` (or an opt-in strict mode, decided during spec authoring) to flag areas whose reconstructive sections are missing or placeholder-only, so "detailed enough to rebuild" is verifiable rather than aspirational.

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

Reviewed existing workspace implementations and tracker references prior to specification formulation.

## Acceptance Criteria

- AC1: The system shall `bootstrap`/`update`, when folding an implemented specification, shall capture its requirements, acceptance criteria, invariants, and failure cases — not only its Summary lead — and shall rewrite them as clean current-state detail with supersession applied.
- AC2: The system shall folding shall cross-check delivered code evidence (exposed interfaces, config keys, module/file layout) and `check` shall report spec-vs-code discrepancies instead of silently folding contradictory detail.
- AC3: The generated constitution shall be understandable and actionable with the original specification files absent: descriptive content shall contain no copied spec passages and no references to original spec files needed for reconstruction.
- AC4: The system shall each area (and the project-level architecture content) shall carry reconstructive sections covering, as applicable: architecture/stack, business rules, features/behavior, data/state, interfaces, configuration, constraints, and vocabulary; `check` shall flag areas missing them.
- AC5: The system shall stack content shall distinguish binding observable contracts from the current replaceable stack choice, so reconstruction on an equivalent different stack remains possible.
- AC6: The system shall `sdw-project reverse-specs` shall read only the constitution bundle (`constitution.file`, its linked area/related files) and shall not read original spec files, the spec registry, or product code.
- AC7: The system shall `reverse-specs` shall write only under `{constitution directory}/reverse-specs` (default `{areasDir}/reverse-specs`), shall never overwrite original specs or `index.specs.md`, and shall refuse a non-empty output directory without `--force`, leaving existing files untouched.
- AC8: The system shall generated reverse-specs shall be self-contained, current-state specs valid in `sdw-spec` authoring mode, with no references to original spec files.
- AC9: If constitution detail needed for a generated spec is missing or a constitution link is broken, then the system shall then `reverse-specs` shall report it and mark the gap in the output rather than fetching content from elsewhere.
- AC10: The system shall while `constitution.enabled` is not `true`, `reverse-specs` shall exit `0` writing nothing; it shall never run automatically as part of a delivery hook.
- AC11: The system shall in a fixture with the original specs (and code) removed after bootstrap, `reverse-specs` shall still succeed from the constitution bundle alone, and the generated specs shall pass `validate_spec.cjs --mode=authoring`.
- AC12: The system shall all writes shall remain atomic, standard-library-only, and inside the project root, per existing constitution guarantees; `sdw-spec` scanners shall never mistake `reverse-specs/` output for real specifications.

## Invariants & Edge Cases

<!-- sdw-spec-import-scaffold: replace each prompt below with filled facts, or state n/a because <reason> -->
- Producers: name every known producer of each touched field, symbol, or state file (including other skills), or state `n/a because ...` when none applies.
- Consumers: name every known consumer of each touched field, symbol, or state file (including other skills), or state `n/a because ...` when none applies.
- Ordering keys: name the ordering keys selection logic depends on (timestamps, mtimes, sequence fields) and how ties or stale values are handled, or state `n/a because ...`.
- Legacy data: describe legacy on-disk data written before this change and how it is read or handled, or state `n/a because ...`.
- Multi-attempt and failure-after-success sequences: describe multi-attempt sequences, failure after success/completion, and read-only inputs, or state `n/a because ...`.

## Notes

- Imported from github as item #200.
- All helper scripts and tooling anchors must use Node.js CommonJS (.cjs) using standard library modules only.
- Adhere strictly to the 3-Tier skill authoring standard and EARS acceptance criteria conventions.

## Out of Scope

| Feature | Reason |
|---------|--------|
| Unrelated architecture refactoring | Scope is strictly bounded to the requirements of 00134-us-200-feat-reconstructable-constitutio |

## Assumptions & Open Questions

| Assumption | Chosen default | Rationale | Confirmed |
|------------|----------------|-----------|-----------|
| Workspace directory standards | Follow canonical .sdw workspace guidelines | Consistent developer ergonomics across projects | y |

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
