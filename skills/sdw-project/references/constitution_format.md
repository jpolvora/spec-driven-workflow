# Product Constitution format

The constitution is wholly managed between markers; manual edits inside managed sections may be overwritten by the next update, except agent-state blocks (below), which `update` and non-force `bootstrap` preserve verbatim. Content derives only from implemented specification files; delivered code named by a specification only confirms its declared concrete surfaces and never originates features.

## Router file

Written at `constitution.file` (default `{specsDir}/constitution.md`), wholly managed:

```markdown
# Product Constitution — <project name from the project root folder>
<!-- sdw-constitution:managed -->
- Updated: YYYY-MM-DD · Specs folded: N · Areas: M
## Project summary
<2–5 lines: what the product is today, synthesized from the areas>
## Project architecture
- <folded architecture/stack bullets merged across areas; binding observable contracts are distinguished from the current replaceable stack choice>
## Areas
| Area | Summary | Specs | Details |
|---|---|---|---|
| <area> | <one-line current summary> | <specification count, e.g. 12> | [area-<slug>.md](constitution/area-<slug>.md) |
## Implemented specs
| Order | Prefix | Slug | Title | Area |
|---|---|---|---|---|
| 1 | 00001 | 00001-... | ... | <area> |
<!-- /sdw-constitution:managed -->
```

Below `constitution.splitLines` the router carries the full area sections inline (`### <area>` followed by its current-state prose or agent-state block and its reconstructive detail as `####` subsections) instead of the split table, and no area subfiles exist.

## Area subfiles

Written at `{areasDir}/area-<slug>.md` (default `{fileDir}/constitution/area-<slug>.md`) when the unsplit router would exceed `constitution.splitLines` lines:

```markdown
# Area — <name>
<!-- sdw-constitution:managed area:<slug> -->
## Current state
<!-- sdw-constitution:agent-state area:<slug> -->
<!-- synthesized-through: 12 -->
<synthesized prose>
<!-- /sdw-constitution:agent-state -->
## Requirements
- <folded requirement bullets, supersession applied>
## Acceptance criteria
- <folded acceptance bullets, including invariants and failure cases>
## Architecture & stack
- <folded architecture/stack bullets; binding observable contracts distinguished from the current replaceable stack choice>
## Business rules
- <folded business-rule bullets>
## Features / behavior
- <folded feature/behavior bullets>
## Data & state
- <folded data/state bullets>
## Configuration
- <folded config-key bullets confirmed in named delivered code>
## Interfaces
- <folded interface, CLI, and exit-code bullets confirmed in named delivered code>
## Constraints
- <folded constraint bullets>
## Vocabulary
- <folded vocabulary bullets>
## Target files
- `<named target file that exists in delivered code>`
## Delivered features
| Prefix | Feature |
|---|---|
| 00001 | <specification title> |
<!-- /sdw-constitution:managed -->
```

When split, the router keeps only the one-line area summary, the specification count per area, and a relative, resolvable link to each subfile.

## Agent-state blocks and synthesis

- Area prose may live in a marked block inside *Current state*, in area subfiles and in inline router sections alike: `<!-- sdw-constitution:agent-state area:<slug> -->` ... `<!-- /sdw-constitution:agent-state -->`. The block may carry a first line `<!-- synthesized-through: <order> -->` recording the highest ledger order folded into the prose when it was written.
- Preservation: `update` and non-force `bootstrap` extract existing agent blocks per area and re-emit them verbatim, markers included; unmarked prose is script-owned draft text and is regenerated. `bootstrap --force` discards agent prose and ledger assignments and resets to the mechanical draft.
- Fallback prose (no agent block): a capped lead paragraph from the newest specification in the area, derived from its Summary lead text only, never its full Description section verbatim. Earlier specifications remain visible through the *Delivered features* table and the ledger. Reconstructive detail sections (next section) are folded separately after *Current state* from structured bullets only, so the fallback rule for *Current state* prose is unchanged.
- Synthesis is incremental supersession. Worked example: spec A delivers a save button in popup XYZ labeled "Gravar" that submits on click; spec B renames the label to "Armazenar" with click behavior unchanged. After both fold into the same coarse area, *Current state* prose states only today's truth ("button labeled Armazenar; clicking submits"), with the superseded "Gravar" wording rewritten out, never appended as history. History survives only in *Delivered features* / ledger rows. Preserved agent prose is emitted verbatim, so the script never resurrects superseded wording from earlier spec summaries.
- The host agent folds specifications one by one in registry order, merges or reassigns areas through the ledger `Area` column, refreshes an area's prose and its `synthesized-through` marker in the same delivery that folds a new spec into it, and verifies with `check`.

## Reconstructive detail and code evidence

- Folded buckets, taken from structured bullets only (never narrative paragraphs from sections such as Motivation or Proposal, and never a verbatim Description dump): requirement bullets from *Description*, acceptance bullets from *Acceptance Criteria* (positive, invariant, and failure/negative cases as written), architecture/stack bullets from *Architecture & Stack*, business-rule bullets from *Business Rules*, feature/behavior bullets from *Features / Behavior*, data/state bullets from *Data & State*, config-key bullets from *Configuration*, interface/CLI/exit-code bullets from *Interfaces*, constraint bullets from *Constraints*, vocabulary bullets from *Vocabulary*, and path bullets from *Target Files*. Bullets referencing an original specification file are dropped, and markdown links or spec-file paths in folded text are stripped, so descriptive content stands alone with the originals absent; only the ledger and *Delivered features* rows retain specification history.
- Architecture/stack content (per area, and merged once at project level in the router's *Project architecture* section) distinguishes binding observable contracts (CLI surface, configuration schema, interfaces, file formats, exit codes) from the current stack choice, which is recorded as replaceable by an equivalent stack. Folded bullets carrying both distinctions are emitted verbatim; a missing distinction is supplied from detected stack evidence (`package.json` engines/dependencies, named target extensions) and the generic binding-contracts line.
- Completeness gate: `check` reads the bundle on disk and emits `warning:` lines naming the area (or the project-level architecture) and the section when a reconstructive section (architecture/stack, business rules, features/behavior, data/state, interfaces, configuration, constraints, vocabulary) is missing or placeholder-only (empty or `TBD`/`TODO`/`placeholder`-style body). Warnings do not fail a default `check` (exit stays `0` unless drift is present); `check --strict` fails on warnings. Pre-00134 constitutions therefore still read and check with warnings until the next `update` enriches the area.
- Supersession within an area, in registry order: a requirement or acceptance bullet replaces an older bullet on a shared requirement id (`REQ_...`), on an explicit supersedes/replaces signal with topic overlap, or on strong topic overlap; distinct bullets are preserved. Config keys merge by key, interfaces by interface name, by command-plus-flag when a backticked command names the flag (bare flag otherwise) or full bullet text when several exit codes are named, by exit-code number, and target files by path; the newest bullet for a surface wins.
- Code evidence (spec 00134): only target files a specification names are read. A declared config key folds only when the key string appears in those named files, an interface or CLI bullet only when its name or flag appears there, an exit-code bullet only when every number it names appears there, and a target file only when it exists inside the project root. Unconfirmed surfaces are omitted from the folded detail and `check` reports each one as a `spec-vs-code discrepancy:` line naming the surface; code-only behavior with no implemented specification is never scanned for, folded, or flagged. A specification that names no target files carries no evidence corpus: its declared and cue-derived surfaces fold as written and raise no discrepancy, because absent evidence is not contradicted evidence. Interface and configuration bullets with no concrete name, flag, exit-code, or key token are prose declarations with nothing for evidence to contradict, so they fold as written and key on their full text rather than a first word or a mentioned filename.
- A failed fold writes nothing: `update --spec` with no slug value (or an empty `--spec=`/`--root` value) is rejected with a descriptive `--spec requires a slug value` style error before any constitution file is written.

## Ledger and ordering

- The `Implemented specs` ledger records processing order, prefix, slug, title, and area for every folded specification. Its `Area` column is the persistent, agent-editable assignment register (precedence level 1): editing a ledger `Area` cell reassigns that specification on the next `update`/`bootstrap` without modifying the specification file.
- `bootstrap` processes every implemented specification in `index.specs.md` row order restricted to `completed` rows; without a registry it falls back to `specDate` ascending, then prefix ascending.
- `update --spec <slug>` keeps prior ledger entries and appends the folded specification; `update` without `--spec` folds every implemented specification missing from the ledger in registry order.
- Unknown or non-implemented slugs, and a `--spec` flag with no slug value, are rejected: exit `1`, write nothing.
- Identical output writes nothing and reports `skipped: unchanged`; writes are atomic (temp file plus rename).

## Area model

## Reverse-specs (experimental, spec 00135)

`sdw-project reverse-specs [--force] [--root <path>] [--json]` converts the constitution bundle back into specifications under the experiment fence; it is never invoked by any delivery hook and is a no-op exit `0` while `constitution.enabled` is not `true`.

- **Bundle-only reading:** input is the router file (`constitution.file`) plus files its relative links resolve to inside `constitution.areasDir` (split area subfiles, and related files linked from the router or an area inside that directory); inline bundles read the router's own area sections. Links escaping the constitution directory, and links into the output directory itself, are not followed and are reported. Original specification files, `index.specs.md`, and product code are never read.
- **Output fence:** files are written only under `{areasDir}/reverse-specs` (default `{specsDir}/constitution/reverse-specs`) as `00001-<slug>.md`, `00002-<slug>.md`, … with no index file; original specifications and the registry are never written. A non-empty output directory refuses without `--force` (every existing file untouched); `--force` replaces the whole directory generate-then-swap through a staging sibling, so a failed generation leaves the previous directory intact. No new config key: the directory derives from `areasDir`.
- **Granularity and order:** one reverse-spec per constitution area in router order, plus one project architecture specification first (`00001-project-architecture.md`) when project-level architecture content exists in the router. Numbering is a pure function of bundle content, so identical bundles produce identical numbering. `sdw-spec` scanning only reads the specifications root, so `reverse-specs/` output is never mistaken for real specifications.
- **Content:** each generated specification is a self-contained current-state rewrite, valid in `sdw-spec` authoring mode, with no references to original specification files and only neutral constitution provenance ("experimentally generated from the Product Constitution"). Binding behavior and observable contracts are expressed as requirements; the current stack recorded by the architecture content is expressed as the replaceable choice. Superseded behavior and history surfaces (ledger, Delivered features) are not carried over.
- **Gaps:** a broken constitution link or missing detail is reported (console and JSON `gaps`), marked in the generated specification under `### Gaps and assumptions`, and conversion continues from the readable remainder; summary-only pre-enrichment bundles still convert with such gaps. A missing or unreadable router file fails non-zero and writes nothing.

Each implemented specification belongs to exactly one coarse area. Assignment precedence, highest first:

1. **Existing ledger assignment**: the `Area` cell for the specification's slug in the current constitution ledger.
2. **Notes hint**: `- Area: <slug>` in the specification.
3. **Subsystem directory**: `Subsystem directory: <name>` in the specification.
4. **Skill token**: the first recognized `sdw-<name>` token in slug, then title, mapped through a small alias table to its current skill name or shared area (the legacy orchestrator alias and `sdw-implement` resolve to `sdw-run`; `sdw-router`, `sdw-rules` and `sdw-doctor` resolve to the shared `agent-entrypoints` area; `sdw-code-review` resolves to `review-quality`; other known `sdw-*` tokens keep their name).
5. **Keyword family**: ordered word families over the leading slug/title domain phrase (stopping at a trailing clause introduced by `with`/`for`/`and`/`while`/`via`/`using`/`when`), matching exact tokenized words only (`retro`, then `batch`, then `changelog`, then `security|secret|credentials`, then `packaging|install|hybrid`, then `scm|github|azure|tracker`, then `memory|memo|vault`), so a word inside a larger token (e.g. `secretary`) or only in a trailing clause does not assign the family area.
6. **`general`**: nothing matched. The slug suffix is never used as an area.

Area slugs are kebab-case and stable once created. A later specification touching an area rewrites its *Current state* (agent prose refreshed by the agent, or unmarked draft regenerated from the newest spec); the *Delivered features* table and the router ledger retain the full history. `update` never renames or deletes an area; `check` reports orphan area files and `stale area prose: <area>` when a block's `synthesized-through` is lower than the highest ledger order folded into that area (a missing marker or unmarked draft prose never flags). A non-force `bootstrap` prunes superseded managed `area-*.md` files after agent-side area merges.
