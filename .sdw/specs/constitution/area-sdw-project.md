# Area — sdw-project
<!-- sdw-constitution:managed area:sdw-project -->
## Current state

<!-- sdw-constitution:agent-state area:sdw-project -->
<!-- synthesized-through: 59 -->
`sdw-project` maintains the optional Product Constitution: a mutable, always-current
rollup of the product, generated from the implemented specifications alone and kept
synchronized with every delivery.

- The constitution is off by default; while `constitution.enabled` is not `true`,
  `update`, `bootstrap`, and `check` exit `0` writing nothing.
- Configuration resolves `file`, `areasDir`, and `splitLines` from `.sdw/config.json`
  `constitution.*`, defaulting to `{specsDir}/constitution.md`,
  `{fileDir}/constitution`, and `300` lines respectively.
- Each implemented specification belongs to exactly one coarse area, assigned by
  precedence: existing ledger assignment, then a `- Area:` Notes hint, then a
  `- Subsystem directory:` Notes list line, then `sdw-*` token alias resolution over
  slug and title, then ordered keyword families, then `general`; the slug suffix is
  never used as an area, and prose examples of the hint formats outside Notes list
  lines never assign an area.
- `bootstrap` folds every implemented specification in registry order into the router
  ledger and area sections, `update --spec <slug>` folds one delivered specification
  into its area, and `update` without `--spec` folds every implemented specification
  missing from the ledger. The ledger `Area` column is the persistent, agent-editable
  assignment register: editing it reassigns a specification on the next `update` or
  non-force `bootstrap` without modifying the specification file.
- Each area's *Current state* carries only today's truth inside an agent-state block;
  a later specification touching an area rewrites superseded behavior out, while the
  *Delivered features* table and router ledger keep the full history. `update` and
  non-force `bootstrap` preserve agent-state prose verbatim (including its
  `synthesized-through` marker), collecting router inline blocks before area subfiles
  so the current location wins over orphaned subfiles after a split-mode switch;
  unmarked prose is script-owned draft regenerated from the newest specification's
  Summary lead only, never its full Description. `bootstrap --force` discards agent
  prose and ledger assignments, overwrites managed files even when identical, and
  resets to the purely mechanical draft; a non-force `bootstrap` also prunes
  superseded managed area files, while `update` never renames or deletes an area.
- `update` refuses to rewrite when a ledger entry has no implemented specification
  file, preserving the row as drift evidence; `bootstrap` is the full-rebuild path
  that drops such rows.
- During delivery, the `sdw-ship-pr` hook runs `sdw-project update --spec <slug>` in the
  pre-PR gates when enabled, and the changed constitution files enter the delivery
  commit before push; the unattended fold alters only the delivered specification's
  area and the ledger, leaving other areas' prose byte-identical.
- `check` reports implemented specifications missing from the ledger, ledger entries
  without a specification file, and orphan area files, and flags
  `stale area prose: <area>` when an area's `synthesized-through` marker lags the
  highest ledger order folded into that area (a missing marker or unmarked draft
  prose never flags); it exits `1` on drift and `0` when clean or disabled.
- Content derives only from implemented specification files; code-only or prose-only
  features stay absent from the rollup.
- Above `splitLines` the router keeps area summaries, specification counts, and relative
  links while full area content lives in `area-<slug>.md` subfiles; below the threshold
  the area sections stay inline in the router.
- Writes are atomic (temp file plus rename) using only the Node.js standard library, and
  identical output writes nothing and reports `skipped: unchanged`.
<!-- /sdw-constitution:agent-state -->

## Delivered features

| Prefix | Feature |
|---|---|
| 00089 | feat: product constitution — optional auto-maintained current-state document (sdw-project skill) |
| 00090 | fix: sdw-project constitution coarse feature areas and agent-synthesized current state |
<!-- /sdw-constitution:managed -->
