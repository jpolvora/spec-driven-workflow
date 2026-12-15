---
name: sdw-project
description: Maintain the optional auto-generated Product Constitution, a current-state rollup derived only from implemented specifications.
invocation_names:
  - sdw-project
  - sdw-project init
  - sdw-project update
  - sdw-project bootstrap
  - sdw-project check
  - sdw-project reverse-specs
---
# sdw-project

> When this skill is loaded, output "sdw-project loaded."
> Version: read `version` from `package.json` and render it as `v<version>`; never hardcode the version in this skill.

Maintains the Product Constitution: a mutable, always-current rollup of the product, generated from the implemented specifications alone. Specifications stay immutable history; the constitution is the reading surface that supersedes them.

> **Rules:** apply [`sdw-rules`](../sdw-rules/SKILL.md) before changing project files.

## Configuration

Resolved from `.sdw/config.json` `constitution.*` (see [`sdw-config`](../sdw-config/SKILL.md)): `enabled` (default `false`), `file` (default `{specsDir}/constitution.md`), `areasDir` (default `{fileDir}/constitution`), `splitLines` (default `300`). While `enabled` is not `true`, every subcommand except `init` exits `0` writing nothing; `init` scaffolds a new project and flips only `constitution.enabled` to `true`.

## Steps

1. **Fold one specification after delivery**

   ```bash
   node skills/sdw-project/scripts/sdw_project.cjs update --spec <slug> [--root <path>] [--json]
   ```

   Appends the spec to the ledger and rewrites only its coarse area; agent-state prose in every area is preserved verbatim, and the spec folds mechanically when no agent prose exists. The fold captures the spec's structured detail (requirements, acceptance criteria including invariants and failure cases, architecture/stack, business rules, features/behavior, data/state, config keys, interfaces, constraints, vocabulary, named target files). Unknown or non-implemented slug, or a `--spec` with no slug value: exit `1`, write nothing.
   - Done when: the command exits `0` and the area section and ledger entry record the spec.

2. **Rebuild the complete constitution**

   ```bash
   node skills/sdw-project/scripts/sdw_project.cjs bootstrap [--force] [--root <path>] [--json]
   ```

   Processes every implemented specification in registry order (`index.specs.md` completed rows; fallback `specDate`, then prefix) and produces the complete constitution from those specifications alone. Non-force `bootstrap` preserves agent-state prose and ledger `Area` assignments and prunes superseded area files; `--force` overwrites existing managed files even when identical, discards agent-state prose and ledger assignments, and regenerates the purely mechanical draft.
   - Done when: the router ledger lists every implemented spec in processing order.

3. **Report drift**

   ```bash
   node skills/sdw-project/scripts/sdw_project.cjs check [--root <path>] [--strict] [--json]
   ```

   Reports implemented specs missing from the ledger, ledger entries without a specification file, orphan area files, `stale area prose: <area>` when a `synthesized-through` marker is lower than the highest ledger order folded into that area (a missing marker or unmarked draft prose never flags), and `spec-vs-code discrepancy:` lines for declared surfaces (interfaces, config keys, target files, exit codes) that the delivered code named by the spec does not confirm. It also emits `warning:` lines when an area (or the project-level architecture) is missing a reconstructive section (architecture/stack, business rules, features/behavior, data/state, interfaces, configuration, constraints, vocabulary) or carries it placeholder-only; warnings do not fail a default check, while `--strict` fails on them. Exit `1` on drift, invalid config, or (`--strict` with) warnings, `0` when clean or disabled.
   - Done when: the exit code reflects the drift state.

4. **Generate experimental reverse-specs from the constitution only**

   ```bash
   node skills/sdw-project/scripts/sdw_project.cjs reverse-specs [--force] [--root <path>] [--json]
   ```

   Experimental, explicit manual invocation only: no delivery hook ever runs it. Reads only the constitution bundle (the router file plus files its links resolve to inside `constitution.areasDir`, in split or inline mode); it never reads original specification files, `index.specs.md`, or product code. Writes locally numbered (`00001-<slug>.md`, …) current-state specifications only under `{areasDir}/reverse-specs`, one per constitution area in router order plus a project architecture specification first when project-level architecture content exists. A non-empty output directory is refused untouched without `--force`; with `--force` the whole directory is replaced generate-then-swap, so a failed generation leaves the previous directory intact. Broken links and missing detail are reported and marked as gaps in the output while conversion continues from the readable remainder; a missing or unreadable router file fails non-zero writing nothing. Generated files carry only neutral constitution provenance. While `constitution.enabled` is not `true`, the subcommand exits `0` writing nothing like every other constitution subcommand.
   - Done when: the command exits `0`, every generated file passes `sdw-spec` authoring validation, and original specifications plus `index.specs.md` are hash-identical.

5. **Start a new project from an idea (guided init)**

   ```bash
   node skills/sdw-project/scripts/sdw_project.cjs init "<idea>" [--root <path>] [--force] [--json]
   ```

   The host agent (not the script) runs the guided flow following `sdw-spec` grilling discipline: ask one decision at a time, each question carrying a recommended default the user can accept or change, covering goal, primary users, scope in/out, stack preferences, data and integration constraints, and success criteria. Record the answers before drafting `PROJECT.PRD.md`. The script makes no questions and writes no prose: it scaffolds `.sdw/config.json` by reusing `sdw-config init` with only `constitution.enabled` flipped to `true`, a valid `.sdw/specs/index.specs.md`, the constitution directories, vendored `.agents/skills/`, the consumer agent-instructions file, and a `PROJECT.PRD.md` draft stub, naming every created or overwritten path in `--json` with each path in exactly one reporting bucket. Then present the `PROJECT.PRD.md` draft for user review, and break down only the approved PRD content into the first specifications through `sdw-spec`: present only drafts that pass `validate_spec.cjs --mode=authoring` and trace to a PRD section, each draft naming the PRD section it traces to. Init implements no specification and no application code; the first specs remain drafts awaiting a separate explicit sdw-run order, and implementation follows only on that order. In any existing SDW project directory without `--force` (including an `sdw-config init`-only scaffold or a legacy `.sdw/config.json`), init refuses non-destructively and names the `sdw-project check` and `sdw-rules doctor` path. Only a project carrying the own-scaffold marker written by a completed `sdw-project init` (`.sdw/.sdw-project-init`) may re-run without `--force`; that re-run is idempotent and leaves user-edited files such as `PROJECT.PRD.md`, the consumer agent-instructions file, `.sdw/config.json`, and vendored `.agents/skills/` intact.
   - Done when: a fresh directory gains the full skeleton, `--json` names each created path, the guided answers are recorded for the PRD draft, the draft has been presented for review with breakdown limited to approved content, every presented first-spec draft passes `validate_spec.cjs --mode=authoring` and traces to a PRD section, and no specification or application code has been implemented.

## Agent synthesis (Current state)

- Fold specifications one by one in registry order, merge or reassign areas through the ledger `Area` column, synthesize each area's current state inside agent-state markers with a `synthesized-through` line, and verify with `check` until clean; a final non-force `bootstrap` prunes superseded area files.
- Area prose lives in `<!-- sdw-constitution:agent-state area:<slug> -->` ... `<!-- /sdw-constitution:agent-state -->` (optionally starting with `<!-- synthesized-through: <order> -->`) inside the area subfile or inline router section. The script preserves that block verbatim across `update` and non-force `bootstrap`; unmarked Current state prose is script-owned draft regenerated from the newest spec's Summary lead only, followed by separately folded reconstructive detail sections (Requirements, Acceptance criteria, Architecture & stack, Business rules, Features / behavior, Data & state, Configuration, Interfaces, Constraints, Vocabulary, Target files) built from structured bullets, never narrative paragraphs; architecture/stack content distinguishes binding observable contracts from the current replaceable stack choice.
- Synthesis is incremental supersession: write only today's truth. Worked example: spec A delivers a save button in popup XYZ labeled "Gravar" that submits on click; spec B renames the label to "Armazenar" with click behavior unchanged. After both fold into the same coarse area, Current state states only "save button labeled Armazenar; clicking it submits"; the superseded "Gravar" wording is rewritten out, never appended as history. History survives only in the *Delivered features* table and ledger rows, and preserved agent prose must be emitted verbatim so the script never resurrects superseded wording from earlier spec summaries.
- When an agent folds a spec into an area carrying agent prose, refresh that prose and its `synthesized-through` marker in the same delivery; `check` flags the area as stale until then.
- Code evidence confirms and concretes, never originates: only files a spec names as targets are read, and a declared config key, interface, or exit code folds only when that named delivered code confirms it; unconfirmed surfaces are reported by `check` as spec-vs-code discrepancies instead of being silently folded, and code-only behavior with no implemented spec stays absent.
- Descriptive content stands alone: folded detail carries no copied narrative passages and no references to original specification files, so the bundle remains readable with the originals absent; history survives only in the ledger and Delivered features rows.

## Format and area model

- Router and area templates, managed markers, ledger and ordering rules: [`references/constitution_format.md`](references/constitution_format.md).
- Each spec belongs to exactly one coarse area by precedence: existing ledger assignment, then Notes `- Area: <slug>` hint, then subsystem directory, then `sdw-*` token alias resolution over slug and title, then ordered keyword families over the exact tokens of the leading slug/title phrase (incidental trailing-clause or in-token substrings do not count), then `general`; the slug suffix is never used as an area. Area slugs are kebab-case and stable.
- Each area serializes as a *Current state* section, any reconstructive detail sections that apply, then a *Delivered features* table of prefix and spec title; the router area table shows the spec count per area and the ledger retains prefix, slug, title, processing order, and area for every folded spec.
- Content derives only from implemented specification files; code named by a specification only confirms its declared surfaces, and code-only or prose-only features stay absent.
- Above `constitution.splitLines` the router keeps only summaries, counts, and relative links; full area content lives in `{areasDir}/area-<slug>.md` subfiles.
- Writes are atomic (temp file plus rename), standard library only; identical output writes nothing and reports `skipped: unchanged`.
