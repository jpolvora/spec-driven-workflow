# Product Constitution format

The constitution is wholly managed between markers; manual edits inside managed sections may be overwritten by the next update. Content derives only from implemented specification files.

## Router file

Written at `constitution.file` (default `{specsDir}/constitution.md`), wholly managed:

```markdown
# Product Constitution — <project name from the project root folder>
<!-- sdw-constitution:managed -->
- Updated: YYYY-MM-DD · Specs folded: N · Areas: M
## Project summary
<2–5 lines: what the product is today, synthesized from the areas>
## Areas
| Area | Summary | Specs | Details |
|---|---|---|---|
| <area> | <one-line current summary> | <prefix list> | [area-<slug>.md](constitution/area-<slug>.md) |
## Implemented specs
| Order | Prefix | Slug | Title | Area |
|---|---|---|---|---|
| 1 | 00001 | 00001-... | ... | <area> |
<!-- /sdw-constitution:managed -->
```

Below `constitution.splitLines` the router carries the full area sections inline instead of the split table, and no area subfiles exist.

## Area subfiles

Written at `{areasDir}/area-<slug>.md` (default `{fileDir}/constitution/area-<slug>.md`) when the unsplit router would exceed `constitution.splitLines` lines:

```markdown
# Area — <name>
<!-- sdw-constitution:managed area:<slug> -->
## Current state
<synthesized description of how this area works today; behavior superseded
by later specifications is rewritten out, never appended as history>
## Delivered by
| Prefix | Slug |
|---|---|
| 00001 | 00001-... |
<!-- /sdw-constitution:managed -->
```

When split, the router keeps only the one-line area summary and a relative, resolvable link to each subfile.

## Ledger and ordering

- The `Implemented specs` ledger records processing order, prefix, slug, title, and area for every folded specification.
- `bootstrap` processes every implemented specification in `index.specs.md` row order restricted to `completed` rows; without a registry it falls back to `specDate` ascending, then prefix ascending.
- `update --spec <slug>` keeps prior ledger entries and appends the folded specification; `update` without `--spec` folds every implemented specification missing from the ledger in registry order.
- Unknown or non-implemented slugs are rejected: exit `1`, write nothing.
- Identical output writes nothing and reports `skipped: unchanged`; writes are atomic (temp file plus rename).

## Area model

- Each implemented specification belongs to exactly one area, named by the specification's Notes `- Area: <slug>` hint, else its subsystem directory, else its slug suffix. Area slugs are kebab-case and stable once created.
- A later specification touching an area rewrites its *Current state*; the *Delivered by* list and the router ledger retain the full history.
- `update` never renames or deletes an area; `check` reports orphan area files.
