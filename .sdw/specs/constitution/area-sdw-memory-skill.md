# Area — sdw-memory-skill
<!-- sdw-constitution:managed area:sdw-memory-skill -->
## Current state

Product knowledge (traps, gaps, patterns, errors) was read and written through scattered paths: `sdw-fixer` grepped `.sdw/traps.md` directly plus shelled out to the `memo` vault, `sdw-rules log-trap` appended rows with an optional sync hook, while no single contract defined entry shape, backend routing, or deduplication.

This specification introduces `sdw-memory`, the single central wrapper for all product knowledge operations. The skill exposes `query`, `record`, `consolidate`, `classify`, plus `doctor` subcommands over a unified entry model (`trap|gap|pattern|error`) and delegates to pluggable store backends implemented as separated files under `skills/sdw-memory/scripts/backends/` (contract `base.cjs`): native `ws-memo` vault support plus local `.sdw/memory/traps.md` file fallback plus read-only memory files. `sdw-rules` gains a dependency on `sdw-memory` plus a MEMORY-FIRST rule mandatory for every skill. This spec supersedes plus replaces `00007-sdw-memory-skill`.

### Design Intent

Establish one auditable knowledge authority so implementing, fixing, reviewing, plus orchestrating flows share identical query semantics and write paths. Keep backends pluggable behind a stable CLI plus programmatic contract, default to the `ws-memo` vault where reachable, degrade to the local traps file offline, never auto-delete vault records, never store secrets.

## Delivered by

| Prefix | Slug |
|---|---|
| 00034 | 00034-sdw-memory-skill |
<!-- /sdw-constitution:managed -->
