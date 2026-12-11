# Area — sdw-project
<!-- sdw-constitution:managed area:sdw-project -->
## Current state

<!-- sdw-constitution:agent-state area:sdw-project -->
<!-- synthesized-through: 58 -->
`sdw-project` maintains the optional Product Constitution: a mutable, always-current
rollup of the product, generated from the implemented specifications alone and kept
synchronized with every delivery.

- The constitution is off by default; while `constitution.enabled` is not `true`,
  `update`, `bootstrap`, and `check` exit `0` writing nothing.
- Configuration resolves `file`, `areasDir`, and `splitLines` from `.sdw/config.json`
  `constitution.*`, defaulting to `{specsDir}/constitution.md`,
  `{fileDir}/constitution`, and `300` lines respectively.
- `bootstrap` folds every implemented specification in registry order into the router
  ledger and area sections, and `update --spec <slug>` folds one delivered specification
  into its area.
- During delivery, the `sdw-ship-pr` hook runs `sdw-project update --spec <slug>` in the
  pre-PR gates when enabled, and the changed constitution files enter the delivery
  commit before push.
- `check` reports implemented specifications missing from the ledger, ledger entries
  without a specification file, and orphan area files, exiting `1` on drift and `0` when
  clean or disabled.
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
<!-- /sdw-constitution:managed -->
