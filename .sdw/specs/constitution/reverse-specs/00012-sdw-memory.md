---
id: "00012"
slug: "00012-sdw-memory"
title: "sdw-memory reverse specification"
source: "local"
status: "draft"
specDate: "2026-12-18"
type: "feature"
---
# sdw-memory reverse specification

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

Goal: `sdw-memory` is the central product-knowledge wrapper: `query`, `record`, `consolidate`,

Why: The Product Constitution records the current behavior of sdw-memory.

User-visible change: `sdw-memory` is the central product-knowledge wrapper: `query`, `record`, `consolidate`,

Scope: Current-state behavior recorded in the Product Constitution for sdw-memory.

Out of scope: Superseded behavior, history, and implementation details not recorded in the Product Constitution.

Human-owned decisions: The Product Constitution for sdw-memory is the current-state source of truth.

## Implementation Plan

Provenance: experimentally generated from the Product Constitution.

### Design Intent

Establish a self-contained current-state specification for sdw-memory that a builder can use without the original material.

### Steps

1. Preserve the current-state behavior recorded in this specification as the acceptance target for a builder.
   Done when: the delivered behavior matches the current-state description and acceptance criteria.
2. Have a builder produce the recorded behavior as a separate deliverable, keeping this specification's acceptance criteria satisfied.
   Done when: the acceptance criteria and negative scenarios pass.
3. Keep the generated specification authoring-valid through validation.
   Done when: `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>` reports PASS.

Exact files and symbols:
- `skills/sdw-spec/scripts/validate_spec.cjs`

### Acceptance criteria

- The system shall provide a standalone skill `sdw-memory` under `skills/sdw-memory/` following the 3-tier progressive disclosure standard.
- The system shall implement `sdw-memory` with zero external runtime dependencies using Node.js 22 standard library only.
- When memory query is invoked, the system shall search enabled backends for related entries capped at the requested limit.
- When memory record is invoked, the system shall validate kind, title, avoid, plus action before persisting.
- When an entry with an existing slug is recorded, the system shall refuse duplication with an explicit reason.
- While the `ws-memo` backend is reachable, the system shall route writes through the vault plus tag entries with the original kind.
- Where the vault is unreachable, the system shall fall back to the local traps file without failing the call.
- When memory consolidate is invoked, the system shall merge duplicate local rows while reporting vault duplicates without deleting them.
- The system shall classify free text into trap, gap, pattern, or error through a deterministic keyword rubric.
- If a memory payload contains secret material, then the system shall reject the write before any backend mutation.
- The system shall declare an `sdw-memory` dependency inside `sdw-rules` plus enforce a MEMORY-FIRST rule for every skill.
- The system shall register `sdw-memory` intents in `sdw-router` routing plus `sdw-doctor` expected skills.
- The system shall implement each backend as a separated file implementing the backend contract under `skills/sdw-memory/scripts/backends/`.
- The system shall select enabled backends per user from `.sdw/config.json memory.backends` with missing keys defaulting to enabled.
- When no backend is enabled or reachable, the system shall complete queries with empty hints plus records with a no-op report instead of failing.
- When `constitution.enabled` is true, the system shall return constitution hints with area and provenance for a `sdw-memory query` against the constitution backend or auto discovery.
- If the constitution is disabled or missing, then the system shall report `constitution:consult-skipped`, exit 0, and return empty hints without blocking the caller.
- When spec authoring consults memory for a new specification in an existing area, the authoring step shall surface the matching constitution current-state and related history before the specification is finalized.
- When a completed run or fix round is queried by spec slug, task id, and touched file, the system shall return what was asked and decided, with secrets redacted and no duplicate records on re-indexing.
- While `sdw-run` dispatches an implement or review-fix task, the dispatch prompt shall contain a bounded Project context section with provenance labels within the agreed budget.
- When `sdw-fixer` reports per finding, the report shall list constitution and history in `sourcesConsulted`, or record them as consult-skipped with a reason.
- The system shall degrade every enabled, disabled, or missing memory backend to empty hints so no backend failure blocks a caller.
- While Step 5 scoring runs, the judge bundle shall exclude enriched memory context and contain criteria and diff only.
- The `sdw-rules` MEMORY-FIRST directive shall name authoring and dispatch consult points and constitution and history sources within its 80-line budget, with mechanism only in `memory_protocol.md`.
- Producers: `sdw-project` writes constitution router and area subfiles (owned there, read here read-only); `sdw-run` state/artifacts, `sdw-fixer` reports, retro output, and changelog records produce execution history on disk; `sdw-memory record` remains the only vault write path.
- Consumers: `sdw-memory query`/`consultMemory` callers in `sdw-spec` authoring, `sdw-run` implement/fix dispatch, and `sdw-fixer` per-finding discovery; the Step 5 judge is an explicit non-consumer.
- Ordering keys: deterministic ranking puts path/area matches before keyword matches; history ordering keys are spec slug, task id, and run timestamp, with identical content deduplicated on re-index.
- Legacy data: existing traps/files/vault records and `queryTraps` results keep their current shape (additive extension); constitutions written before 00134 remain readable and simply yield thinner hints.
- Multi-attempt and failure-after-success sequences: re-indexing the same run is idempotent, and a backend failure after partial results degrades to empty hints with a recorded skip reason rather than failing the caller.

### Architecture & stack

- Current stack choice: Node.js >=22.20.0 <23; package dependencies: @opencode/cli; this current stack is replaceable by an equivalent stack.
- Binding observable contracts: CLI surface, configuration schema, interfaces, file formats, and exit codes must stay observable on a rebuild.

### Business rules

- `sdw-memory` is the single wrapper over every memory store; direct backend edits are outside the contract. Disabled or missing constitution backends report `constitution:consult-skipped` with exit 0 and no hints, never blocking callers. Memory writes preserve existing records; consolidation and deletion follow explicit protocol rules.

### Features / behavior

- Queries, records, consolidates, and deletes memory entries across configured backends. Surfaces constitution current-state and related run history as query hints.

### Data & state

- Stores memory entries in configured backends (ws-memo vault by default, with local `.sdw/memory/traps.md` fallback) and reads the constitution bundle and run history.

### Configuration

- When `constitution.enabled` is true, the system shall return constitution hints with area and provenance for a `sdw-memory query` against the constitution backend or auto discovery.

### Interfaces

- `node skills/sdw-memory/scripts/sdw_memory.cjs query|record|consolidate... [--backend auto] [--json]`

### Constraints

- Node.js >=22.20.0 <23 standard library only with zero runtime npm dependencies. Memory operations never leak secrets and never block a workflow when a backend is unavailable.

### Vocabulary

- **Memory hint**: trap, gap, pattern, or error record returned by a query.
- **Backend**: vault, traps, JSON, constitution, or history memory store.

### Acceptance Criteria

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
- AC16: When `constitution.enabled` is true, the system shall return constitution hints with area and provenance for a `sdw-memory query` against the constitution backend or auto discovery.
- AC17: If the constitution is disabled or missing, then the system shall report `constitution:consult-skipped`, exit 0, and return empty hints without blocking the caller.
- AC18: When spec authoring consults memory for a new specification in an existing area, the authoring step shall surface the matching constitution current-state and related history before the specification is finalized.
- AC19: When a completed run or fix round is queried by spec slug, task id, and touched file, the system shall return what was asked and decided, with secrets redacted and no duplicate records on re-indexing.
- AC20: While `sdw-run` dispatches an implement or review-fix task, the dispatch prompt shall contain a bounded Project context section with provenance labels within the agreed budget.
- AC21: When `sdw-fixer` reports per finding, the report shall list constitution and history in `sourcesConsulted`, or record them as consult-skipped with a reason.
- AC22: The system shall degrade every enabled, disabled, or missing memory backend to empty hints so no backend failure blocks a caller.
- AC23: While Step 5 scoring runs, the judge bundle shall exclude enriched memory context and contain criteria and diff only.
- AC24: The `sdw-rules` MEMORY-FIRST directive shall name authoring and dispatch consult points and constitution and history sources within its 80-line budget, with mechanism only in `memory_protocol.md`.
- AC25: The sdw-memory system shall producers: `sdw-project` writes constitution router and area subfiles (owned there, read here read-only); `sdw-run` state/artifacts, `sdw-fixer` reports, retro output, and changelog records produce execution history on disk; `sdw-memory record` remains the only vault write path.
- AC26: The sdw-memory system shall consumers: `sdw-memory query`/`consultMemory` callers in `sdw-spec` authoring, `sdw-run` implement/fix dispatch, and `sdw-fixer` per-finding discovery; the Step 5 judge is an explicit non-consumer.
- AC27: The sdw-memory system shall ordering keys: deterministic ranking puts path/area matches before keyword matches; history ordering keys are spec slug, task id, and run timestamp, with identical content deduplicated on re-index.
- AC28: The sdw-memory system shall legacy data: existing traps/files/vault records and `queryTraps` results keep their current shape (additive extension); constitutions written before 00134 remain readable and simply yield thinner hints.
- AC29: The sdw-memory system shall multi-attempt and failure-after-success sequences: re-indexing the same run is idempotent, and a backend failure after partial results degrades to empty hints with a recorded skip reason rather than failing the caller.
- AC30: The sdw-memory system shall `sdw-memory` is the single wrapper over every memory store; direct backend edits are outside the contract. Disabled or missing constitution backends report `constitution:consult-skipped` with exit 0 and no hints, never blocking callers. Memory writes preserve existing records; consolidation and deletion follow explicit protocol rules.
- AC31: The sdw-memory system shall queries, records, consolidates, and deletes memory entries across configured backends. Surfaces constitution current-state and related run history as query hints.
- AC32: The sdw-memory system shall stores memory entries in configured backends (ws-memo vault by default, with local `.sdw/memory/traps.md` fallback) and reads the constitution bundle and run history.
- AC33: The sdw-memory system shall `node skills/sdw-memory/scripts/sdw_memory.cjs query|record|consolidate... [--backend auto] [--json]`.
- AC34: The sdw-memory system shall node.js >=22.20.0 <23 standard library only with zero runtime npm dependencies. Memory operations never leak secrets and never block a workflow when a backend is unavailable.
- AC35: The sdw-memory system shall memory hint: trap, gap, pattern, or error record returned by a query.
- AC36: The sdw-memory system shall backend: vault, traps, JSON, constitution, or history memory store.
- AC37: The sdw-memory system shall current stack choice: Node.js >=22.20.0 <23; package dependencies: @opencode/cli; this current stack is replaceable by an equivalent stack.
- AC38: The sdw-memory system shall binding observable contracts: CLI surface, configuration schema, interfaces, file formats, and exit codes must stay observable on a rebuild.

### Invariants & Edge Cases

- Producers: the reverse-specs command generates this file from the Product Constitution bundle alone.
- Consumers: human experimenters reading the generated specifications.
- Ordering keys: router area order determines local numbering, with the project architecture specification first when present.
- Legacy data: summary-only constitution bundles still convert, with missing detail marked as gaps.
- Multi-attempt sequences: a repeated run without the force flag refuses untouched, and forced regeneration swaps only after successful generation.

### Negative scenarios

- A broken constitution link is reported as a gap and conversion continues from the readable remainder.
- A non-empty output directory without the force flag is refused untouched.
- A generated specification that fails authoring validation aborts before the output directory swap.

### Validation commands

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>`
