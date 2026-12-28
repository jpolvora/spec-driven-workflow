# Area — sdw-memory
<!-- sdw-constitution:managed area:sdw-memory -->
<!-- sdw-constitution:agent-state area:sdw-memory -->
<!-- synthesized-through: 173 -->
## Current state

`sdw-memory` is the central product-knowledge wrapper for traps, gaps, patterns, and errors. It exposes one uniform entry model and delegates every read and write to pluggable store backends under `skills/sdw-memory/scripts/backends/`, ensuring no other skill bypasses the wrapper to mutate memory stores directly.

In daily use, callers `classify` free text into a kind, slug, tags, and layer, `query` enabled backends for bounded hints before acting, `record` verified learnings carrying both an `avoid` and an `action`, and `consolidate` duplicate local rows. The `ws-memo` vault is the default backend, falling back to the local traps file and then memory files; read-only `constitution` and `history` backends enrich `sdw-spec` authoring, `sdw-run` implement/fix dispatch, and `sdw-fixer` discovery with area current-state and secret-redacted execution history.

Neighboring areas stay decoupled: `sdw-project` owns writing the Product Constitution that `sdw-memory` reads read-only; `sdw-run`, `sdw-fixer`, retro, and changelog artifacts supply execution history on disk; `sdw-rules` enforces the MEMORY-FIRST directive naming authoring and dispatch consult points; and the Step 5 judge is explicitly excluded from enriched memory context so scoring sees only criteria and diffs.

## Architecture & stack

- **Binding observable contracts:** the `sdw-memory` CLI subcommands and flags, unified entry model (`trap`, `gap`, `pattern`, `error`), backend contract under `skills/sdw-memory/scripts/backends/`, secret-rejection and no-op degradation guarantees, and `consult-skipped` reporting must remain observable across rebuilds.
- Current stack choice: Node.js >=22.20.0 (replaceable); implemented using CommonJS `.cjs` modules and standard-library APIs.

## Business rules

- Every memory read and write routes through `sdw-memory`; direct edits to backend files outside the wrapper violate the contract.
- `record` requires kind, title, `avoid`, and `action`; duplicate slugs are refused with an explicit reason rather than duplicated.
- Any payload containing secret material is rejected before mutating any backend.
- `consolidate` merges duplicate rows only in the local traps file; vault records are reported, never auto-deleted.
- Reviewer and recorder stay separate: an agent never self-approves a learning it just produced.
- Unreachable, disabled, or missing backends degrade cleanly to empty hints and `noop: true` records—never blocking a caller.
- Disabled or missing constitution sources report `constitution:consult-skipped` with exit `0`; missing `.sdw/state` reports `history:consult-skipped`.
- Step 5 judge bundles exclude enriched memory context and carry only criteria and diff.

## Features / behavior

- **Deterministic classification:** `classify` maps free text to `trap`, `gap`, `pattern`, or `error` with a suggested slug, tags, and layer using a keyword rubric.
- **Bounded multi-backend query:** merges hints from every enabled backend capped at `--limit`, ranking path/area matches before keyword matches and redacting secrets from history results.
- **Constitution and history enrichment:** when `constitution.enabled` is true, returns area and provenance hints from the router and area files; queries execution history by spec slug, task id, or touched file with idempotent deduplication on re-index.
- **Safe recording and fallback:** writes to the `ws-memo` vault when reachable (tagged with the original kind) and falls back to the local traps file without failing the call.
- **Health check:** `doctor` verifies skill layout, script syntax, zero-dependency compliance, and vault reachability.

## Data & state

- Writes to the `ws-memo` vault (default) or local `.sdw/memory/traps.md` and memory files as fallbacks.
- Reads the Product Constitution bundle and `.sdw/state` run/fix-round artifacts read-only.
- Orders history hints by spec slug, task id, and run timestamp, deduplicating identical records on re-index.

## Configuration

- `memory.backends`: object in `.sdw/config.json` with keys `wsMemo`, `traps`, `files`, `constitution`, and `history` (each enabled unless explicitly `false`).
- `constitution.enabled`: additionally required for the `constitution` backend to emit hints.
- `--backend`: pins the target backend per call; `SDW_MEMORY_NO_MEMO=1` disables the vault.

## Interfaces

- `node skills/sdw-memory/scripts/sdw_memory.cjs query "<text>" [--kind trap|gap|pattern|error] [--backend auto|ws-memo|traps|constitution|history] [--limit N] [--json]`
- `node skills/sdw-memory/scripts/sdw_memory.cjs record --kind <kind> --title "..." --avoid "..." --action "..." [--slug S] [--tags a,b] [--paths f] [--layer L] [--severity S] [--backend ...] [--json]`
- `node skills/sdw-memory/scripts/sdw_memory.cjs consolidate [--backend traps] [--dry-run] [--json]`
- `node skills/sdw-memory/scripts/sdw_memory.cjs classify "<text>" [--json]`
- `node skills/sdw-memory/scripts/sdw_memory.cjs doctor [--json]`

## Constraints

- Node.js >=22.20.0 with CommonJS `.cjs` modules and standard-library APIs only.
- Zero runtime npm dependencies and portable paths inside the project root.
- Memory operations never leak secrets and never halt a caller when backends are unavailable.

## Vocabulary

- **Memory hint**: a bounded `trap`, `gap`, `pattern`, or `error` record returned by `query` with provenance.
- **Backend**: a pluggable store (`ws-memo`, `traps`, `files`, `constitution`, or `history`) implementing the shared backend contract.
- **consult-skipped**: non-blocking diagnostic emitted when an optional source such as `constitution` or `history` is disabled or unavailable.

<!-- /sdw-constitution:agent-state -->

## Delivered features

| Prefix | Feature |
|---|---|
| 00034 | SDW Memory Skill — Central Knowledge Wrapper with Pluggable Store Backends |
| 00136 | feat(sdw-memory, sdw-rules): query constitution and execution history to enrich spec authoring and task/fix loops |
| 00209 | chore(memory): fix occurrence-ranked unfixed spec-memo traps for spec-driven-workflow (2026-12-23 audit) |
<!-- /sdw-constitution:managed -->
