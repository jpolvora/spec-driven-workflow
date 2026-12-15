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

## Acceptance criteria

- AC1: The system shall provide a standalone skill `sdw-memory` under `skills/sdw-memory/` following the 3-tier progressive disclosure standard.
- AC2: The system shall implement `sdw-memory` with zero external runtime dependencies using Node.js 22 standard library only.
- AC3: When memory query is invoked, the system shall search enabled backends for related entries capped at the requested limit.
- AC4: When memory record is invoked, the system shall validate kind, title, avoid, plus action before persisting.
- AC5: When an entry with an existing slug is recorded, the system shall refuse duplication with an explicit reason.
- AC6: While the `ws-memo` backend is reachable, the system shall route writes through the vault plus tag entries with the original kind.
- AC7: Where the vault is unreachable, the system shall fall back to the local traps file without failing the call.
- AC8: When memory consolidate is invoked, the system shall merge duplicate local rows while reporting vault duplicates without deleting them.
- AC9: The system shall classify free text into trap, gap, pattern, or error through a deterministic keyword rubric.
- AC10: If a memory payload contains secret material, then the system shall reject the write before any backend mutation.
- AC11: The system shall declare an `sdw-memory` dependency inside `sdw-rules` plus enforce a MEMORY-FIRST rule for every skill.
- AC12: The system shall register `sdw-memory` intents in `sdw-router` routing plus `sdw-doctor` expected skills.
- AC13: The system shall implement each backend as a separated file implementing the backend contract under `skills/sdw-memory/scripts/backends/`.
- AC14: The system shall select enabled backends per user from `.sdw/config.json memory.backends` with missing keys defaulting to enabled.
- AC15: When no backend is enabled or reachable, the system shall complete queries with empty hints plus records with a no-op report instead of failing.

## Architecture & stack

- Current stack choice: Node.js >=22.20.0 <23; package dependencies: @opencode/cli; this current stack is replaceable by an equivalent stack.
- Binding observable contracts: CLI surface, configuration schema, interfaces, file formats, and exit codes must stay observable on a rebuild.

## Delivered features

| Prefix | Feature |
|---|---|
| 00034 | SDW Memory Skill — Central Knowledge Wrapper with Pluggable Store Backends |
<!-- /sdw-constitution:managed -->
