# Area — sdw-memory
<!-- sdw-constitution:managed area:sdw-memory -->
<!-- sdw-constitution:agent-state area:sdw-memory -->
<!-- synthesized-through: 106 -->
## Current state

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

## Acceptance criteria

- AC1: The system shall provide a standalone skill `sdw-memory` under `skills/sdw-memory/` following the 3-tier progressive disclosure standard.
- AC2: The system shall implement `sdw-memory` with zero external runtime dependencies using Node.js 22.20+ standard library only.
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
- AC1: When `constitution.enabled` is true, the system shall return constitution hints with area and provenance for a `sdw-memory query` against the constitution backend or auto discovery.
- AC2: If the constitution is disabled or missing, then the system shall report `constitution:consult-skipped`, exit 0, and return empty hints without blocking the caller.
- AC3: When spec authoring consults memory for a new specification in an existing area, the authoring step shall surface the matching constitution current-state and related history before the specification is finalized.
- AC4: When a completed run or fix round is queried by spec slug, task id, and touched file, the system shall return what was asked and decided, with secrets redacted and no duplicate records on re-indexing.
- AC5: While `sdw-run` dispatches an implement or review-fix task, the dispatch prompt shall contain a bounded Project context section with provenance labels within the agreed budget.
- AC6: When `sdw-fixer` reports per finding, the report shall list constitution and history in `sourcesConsulted`, or record them as consult-skipped with a reason.
- AC7: The system shall degrade every enabled, disabled, or missing memory backend to empty hints so no backend failure blocks a caller.
- AC8: While Step 5 scoring runs, the judge bundle shall exclude enriched memory context and contain criteria and diff only.
- AC9: The `sdw-rules` MEMORY-FIRST directive shall name authoring and dispatch consult points and constitution and history sources within its 80-line budget, with mechanism only in `memory_protocol.md`.
- Producers: `sdw-project` writes constitution router and area subfiles (owned there, read here read-only); `sdw-run` state/artifacts, `sdw-fixer` reports, retro output, and changelog records produce execution history on disk; `sdw-memory record` remains the only vault write path.
- Consumers: `sdw-memory query`/`consultMemory` callers in `sdw-spec` authoring, `sdw-run` implement/fix dispatch, and `sdw-fixer` per-finding discovery; the Step 5 judge is an explicit non-consumer.
- Ordering keys: deterministic ranking puts path/area matches before keyword matches; history ordering keys are spec slug, task id, and run timestamp, with identical content deduplicated on re-index.
- Legacy data: existing traps/files/vault records and `queryTraps` results keep their current shape (additive extension); constitutions written before 00134 remain readable and simply yield thinner hints.
- Multi-attempt and failure-after-success sequences: re-indexing the same run is idempotent, and a backend failure after partial results degrades to empty hints with a recorded skip reason rather than failing the caller.

## Architecture & stack

- Current stack choice: Node.js >=22.20.0; package dependencies: @opencode/cli; this current stack is replaceable by an equivalent stack.
- Binding observable contracts: CLI surface, configuration schema, interfaces, file formats, and exit codes must stay observable on a rebuild.

## Business rules

`sdw-memory` is the single wrapper over every memory store; direct backend edits are outside the contract.
Disabled or missing constitution backends report `constitution:consult-skipped` with exit 0 and no hints, never blocking callers.
Memory writes preserve existing records; consolidation and deletion follow explicit protocol rules.

## Features / behavior

Queries, records, consolidates, and deletes memory entries across configured backends.
Surfaces constitution current-state and related run history as query hints.

## Data & state

Stores memory entries in configured backends (ws-memo vault by default, with local `.sdw/memory/traps.md` fallback) and reads the constitution bundle and run history.

## Configuration

- AC1: When `constitution.enabled` is true, the system shall return constitution hints with area and provenance for a `sdw-memory query` against the constitution backend or auto discovery.

## Interfaces

`node skills/sdw-memory/scripts/sdw_memory.cjs query|record|consolidate ... [--backend auto] [--json]`

## Constraints

Node.js >=22.20.0 standard library only with zero runtime npm dependencies.
Memory operations never leak secrets and never block a workflow when a backend is unavailable.

## Vocabulary

- **Memory hint**: trap, gap, pattern, or error record returned by a query.
- **Backend**: vault, traps, JSON, constitution, or history memory store.

<!-- /sdw-constitution:agent-state -->

## Delivered features

| Prefix | Feature |
|---|---|
| 00034 | SDW Memory Skill — Central Knowledge Wrapper with Pluggable Store Backends |
| 00136 | feat(sdw-memory, sdw-rules): query constitution and execution history to enrich spec authoring and task/fix loops |
| 00209 | chore(memory): fix occurrence-ranked unfixed spec-memo traps for spec-driven-workflow (2026-12-23 audit) |
<!-- /sdw-constitution:managed -->
