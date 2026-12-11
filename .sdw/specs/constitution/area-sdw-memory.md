# Area — sdw-memory
<!-- sdw-constitution:managed area:sdw-memory -->
## Current state

<!-- sdw-constitution:agent-state area:sdw-memory -->
<!-- synthesized-through: 22 -->
`sdw-memory` is the central product-knowledge wrapper: `query`, `record`, `consolidate`,
and `classify` over one entry model (`trap`, `gap`, `pattern`, `error`), delegated to
pluggable store backends.

- Every memory read and write routes through this wrapper; no other skill writes memory
  through a separate path.
- The `ws-memo` vault is the default backend, with the local traps file and then memory
  files as fallbacks; `memory.backends` selects per project, `--backend` pins one
  backend, and `SDW_MEMORY_NO_MEMO=1` disables the vault.
- `classify` deterministically suggests kind, slug, tags, and layer for free text before
  anything is written.
- `query` merges capped hints from every enabled backend for the task at hand, so acting
  agents consult recorded traps and patterns before editing.
- `record` validates and persists only entries carrying an avoid and an action,
  deduplicated by slug, and reports the recording backend.
- `consolidate` merges duplicate local-trap rows by slug; vault records are reported,
  never auto-deleted.
- When no backend is enabled or reachable, queries return empty hints and records report
  `noop: true`, so callers never block on memory availability.
- `doctor` reports skill layout and syntax validity, the zero-dependency guarantee, and
  vault reachability.
<!-- /sdw-constitution:agent-state -->

## Delivered features

| Prefix | Feature |
|---|---|
| 00034 | SDW Memory Skill — Central Knowledge Wrapper with Pluggable Store Backends |
<!-- /sdw-constitution:managed -->
