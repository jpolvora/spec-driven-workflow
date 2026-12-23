# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00136-us-206-feat-sdw-memory-sdw-rules-query
- **Run ID:** run-1797309267952-00136-us-206-feat-sdw-memory-s
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-15T04:34:29.303Z

## Harness Reload

- **Previous Slug:** 00135-us-200-reverse-specs-from-constitution-only
- **Changed Files:**
  - `skills/sdw-project/SKILL.md`
  - `skills/sdw-project/references/constitution_format.md`
  - `skills/sdw-project/scripts/sdw_project.cjs`
  - `skills/sdw-router/SKILL.md`
  - `skills/sdw-router/references/routing_table.md`
- **At Head:** 515618f45568f8b2f8a54a7fb8814ef4d1b843e8

## Decision Gaps & Resolutions

| Dimension | Question | Resolution | Source |
|---|---|---|---|
| state_persistence | Where should session state be persisted across runs? | (Recommended) Persist to .sdw/state/{runId}.state.json | Recommended default |

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 3
- **Gaps Resolved:** 1

## Technical Blueprint

- **Architectural Approach:** One queryable knowledge surface in `sdw-memory` (traps/gaps/patterns/errors plus constitution current-state plus execution history), owned by `sdw-memory` as capability and by `sdw-rules` as obligation, consumed at each skill's own wiring point. No new in-repo memory files; additive extension of existing query contracts.
- **Test Plan:** Query with constitution disabled, missing, or unreadable: expect `constitution:consult-skipped`, exit 0, empty hints.
- **Target Files:**
  - `skills/sdw-memory/scripts/sdw_memory.cjs`
  - `.sdw/config.json`
  - `skills/sdw-memory/SKILL.md`
  - `references/memory_protocol.md`
  - `skills/sdw-run/references/orchestrator_protocol.md`
  - `skills/sdw-fixer/references/fixer_protocol.md`
  - `skills/sdw-rules/SKILL.md`
  - `skills/sdw-rules/scripts/sdw_rules.cjs`

## Refined Spec Snapshot

```markdown
---
id: "206"
slug: 00136-us-206-feat-sdw-memory-sdw-rules-query
title: "feat(sdw-memory, sdw-rules): query constitution and execution history to enrich spec authoring and task/fix loops"
source: github
sourceIssue: 206
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/206
type: feature
status: draft
specDate: 2026-12-14
---

# Specification — feat(sdw-memory, sdw-rules): query constitution and execution history to enrich spec authoring and task/fix loops

## Description

Improve `sdw-memory` so product knowledge can be queried, not just recorded: the Product Constitution maintained by `sdw-project` becomes a first-class read source, and execution history (tasks/jobs run, dispatch prompts, questions and decisions made along the way) becomes retrievable context. Callers that author the next spec or issue, and the task/fix loops that implement it, then receive enriched, provenance-tagged context instead of only slug-matched traps.

## Evidence

- `sdw-memory` backends are only `traps`, `files`, and the `ws-memo` vault (`skills/sdw-memory/scripts/sdw_memory.cjs`, `scripts/backends/{traps,files,wsmemo}.cjs`); no consumer queries the constitution before authoring a spec or issue.
- `sdw-run` dispatch sites call `queryTraps({ slug: specSlug })` and flatten to slug/scenario/recommendation/rule; `sdw-fixer` consults by rule token only. Neither sees constitution current-state or prior attempts on the same files.
- Run state, dispatch prompts, grilling questions/decisions, fixer reports, retro output, and changelog records exist on disk but are not indexed through `sdw-memory`.
- Enrichment consult 2026-12-14: `sdw-memory query` for each new spec topic in this batch returned `spec-memo:0 hints` on the vault backend every time, while the local traps backend returned loose token matches; constitution current state (`area-sdw-memory.md`, synthesized-through 22) confirms `consolidate` never deletes vault records and disabled backends report `noop`.

## Impact

Every spec authoring and every task/fix dispatch re-derives context that the product already recorded, and constitution prose written at delivery is never read back as current-state input to the next change.

## Proposed fix

1. Read-only constitution backend in `sdw-memory`: resolve `constitution.file`/`constitution.areasDir` from `.sdw/config.json` honoring `constitution.enabled`; query by free text, area slug, spec slug, and touched paths; return snippets with area and source-file provenance; disabled/missing yields `constitution:consult-skipped` with exit 0. Prefer delegating parsing/resolution to `sdw-project` over a third copy of the resolver.
2. Execution-history source indexing existing artifacts (run state and dispatch prompts, grilling questions/decisions, fixer reports, retro output, changelog records), queryable by spec slug, task id, file path, area, and keywords; vault writes only through `sdw-memory record`; secrets redacted; bounded excerpt plus reference, no duplicates on re-index.
3. Enriched `query`/`consultMemory` contract: source filters, provenance (`source`, `area`, `specSlug`, `path`, kind), deterministic ranking (path/area match before keyword), hard caps via existing `--limit` plus a per-hint character budget; snippets stay framed as untrusted hints.
4. Consumer wiring: `sdw-spec` authoring consults before finalizing; `sdw-run` implement/fix dispatch inlines a bounded `Project context (sdw-memory)` section; `sdw-fixer` consults per finding by file/area/rule and records sources consulted. The Step 5 judge bundle stays fenced (criteria + diff only).
5. `sdw-rules` MEMORY-FIRST extended to name spec/issue authoring and task/fix dispatch as consult points and constitution/history as sources, obligation only, within the 80-line Tier-1 budget.

### Design Intent

One queryable knowledge surface in `sdw-memory` (traps/gaps/patterns/errors plus constitution current-state plus execution history), owned by `sdw-memory` as capability and by `sdw-rules` as obligation, consumed at each skill's own wiring point. No new in-repo memory files; additive extension of existing query contracts.

### Prior Work Sweep

Existing surfaces reviewed: `skills/sdw-memory/SKILL.md` and `references/memory_protocol.md` (backend discovery order, report schemas), `skills/sdw-memory/scripts/sdw_memory.cjs` (`consultMemory`, `queryMemory`, `queryTraps`), `skills/sdw-project` constitution model (`constitution.file`, `constitution.areasDir`, router/area split), `skills/sdw-run/references/orchestrator_protocol.md` context fencing, `skills/sdw-fixer/references/fixer_protocol.md` discovery order, and `skills/sdw-rules/SKILL.md` MEMORY-FIRST. Constitution enrichment itself is spec 00134; this spec only reads it.

## Acceptance Criteria

- AC1: When `constitution.enabled` is true, the system shall return constitution hints with area and provenance for a `sdw-memory query` against the constitution backend or auto discovery.
- AC2: If the constitution is disabled or missing, then the system shall report `constitution:consult-skipped`, exit 0, and return empty hints without blocking the caller.
- AC3: When spec authoring consults memory for a new specification in an existing area, the authoring step shall surface the matching constitution current-state and related history before the specification is finalized.
- AC4: When a completed run or fix round is queried by spec slug, task id, and touched file, the system shall return what was asked and decided, with secrets redacted and no duplicate records on re-indexing.
- AC5: While `sdw-run` dispatches an implement or review-fix task, the dispatch prompt shall contain a bounded Project context section with provenance labels within the agreed budget.
- AC6: When `sdw-fixer` reports per finding, the report shall list constitution and history in `sourcesConsulted`, or record them as consult-skipped with a reason.
- AC7: The system shall degrade every enabled, disabled, or missing memory backend to empty hints so no backend failure blocks a caller.
- AC8: While Step 5 scoring runs, the judge bundle shall exclude enriched memory context and contain criteria and diff only.
- AC9: The `sdw-rules` MEMORY-FIRST directive shall name authoring and dispatch consult points and constitution and history sources within its 80-line budget, with mechanism only in `memory_protocol.md`.

## Invariants & Edge Cases

- Producers: `sdw-project` writes constitution router and area subfiles (owned there, read here read-only); `sdw-run` state/artifacts, `sdw-fixer` reports, retro output, and changelog records produce execution history on disk; `sdw-memory record` remains the only vault write path.
- Consumers: `sdw-memory query`/`consultMemory` callers in `sdw-spec` authoring, `sdw-run` implement/fix dispatch, and `sdw-fixer` per-finding discovery; the Step 5 judge is an explicit non-consumer.
- Ordering keys: deterministic ranking puts path/area matches before keyword matches; history ordering keys are spec slug, task id, and run timestamp, with identical content deduplicated on re-index.
- Legacy data: existing traps/files/vault records and `queryTraps` results keep their current shape (additive extension); constitutions written before 00134 remain readable and simply yield thinner hints.
- Multi-attempt and failure-after-success sequences: re-indexing the same run is idempotent, and a backend failure after partial results degrades to empty hints with a recorded skip reason rather than failing the caller.

## Notes

- Imported from github as item #206; rewritten 2026-12-14 to the current spec standard (EARS criteria, filled invariants, final Memory Reconciliation section).
- Sibling frontier: spec 00141 (#211) is the end-of-delivery counterpart (forgetting traps a spec fixed); this spec covers the input-side query only and consumes no 00141 surface.
- All helper scripts and tooling anchors must use Node.js CommonJS (.cjs) using standard library modules only.
- Adhere strictly to the 3-Tier skill authoring standard and EARS acceptance criteria conventions.
- Zero new runtime dependencies (Node 22 standard library only); portable `/` paths.

## Out of Scope

| Feature | Reason |
|---------|--------|
| Embeddings, vector store, or LLM summarization service | Deterministic area/path/keyword matching first; no new runtime dependency class |
| New in-repo memory files | Constitution stays owned by `sdw-project`; vault records stay external via `sdw-memory` |
| Judge context enrichment or auto-editing constitution prose from query results | Preserves Step 5 fencing and single ownership of constitution writes |

## Assumptions & Open Questions
| state_persistence | Persist to .sdw/state/{runId}.state.json | Grilling decision confirmed | y |


| Assumption | Chosen default | Rationale | Confirmed |
|------------|----------------|-----------|-----------|
| Workspace directory standards | Follow canonical .sdw workspace guidelines | Consistent developer ergonomics across projects | y |
| History capture fidelity | Bounded excerpt plus run/artifact reference, secrets redacted | Verbatim prompts aid debugging but bloat bounded dispatch context; references keep budget without losing retrievability | n |
| Constitution resolution ownership | `sdw-memory` routes to `sdw-project` resolution instead of a third resolver copy | `sdw-ship-pr` already duplicates the resolution; a third copy drifts | n |
| Config surface | Additive `memory.backends` keys (`constitution`, `history`); missing key means enabled | Matches current missing-key semantics; no breaking change for existing configs | y |

## Definition of Ready (DoR)

| Readiness Item | Requirement | Verification Method |
|----------------|-------------|---------------------|
| Specification schema | YAML frontmatter and EARS acceptance criteria valid | Run validate_spec.cjs in authoring mode |
| Directory layout | Target workspace directories exist and are writable | File system check |
| Constitution backend | Disabled and missing constitution degrade to skip without blocking | Fixture runs of `sdw-memory query` in both states |
| Rules budget | Tier-1 stays within 80 lines with cross-references intact | `node skills/sdw-rules/scripts/sdw_rules.cjs doctor` |

## Validation & Observation Notes

### Telemetry & Observable Signals

- `sdw-memory query` output names source, area, specSlug, and path provenance per hint, or `consult-skipped` with reason.
- Dispatch prompts show the bounded Project context section; its size respects the pinned budget in tests.

### Negative & Failing Test Scenarios

- Query with constitution disabled, missing, or unreadable: expect `constitution:consult-skipped`, exit 0, empty hints.
- Re-index the same completed run twice: expect one record per prompt/decision, secrets redacted.
- Oversized history corpus: expect caps to truncate deterministically with path/area matches retained first.

## Memory Reconciliation

- Consulted: per-spec enrichment consult on 2026-12-14 (`sdw-memory query "00136 sdw-memory constitution query"`, `memo search "constitution query memory"`, constitution `area-sdw-memory.md` read). Vault search returned no trap for this gap; wrapper query returned only generic local-trap hints (`ship-pr-needs-gh-json-checks`, `sdw-spec-import-duplicate-ac-section`, `ci-spec-validation-loop-excludes-constitution`, `node22-pin-for-sdw-run-gates`). Bootstrap decisions consulted were `llmconfig-per-role-resolution`, `sandbox-local-clone-isolation`, and `scm-provider-module-layout`.
- Fixed by this spec: n/a because no active trap records this gap; the defect is an absent capability, not a recorded trap.
- Not fixed: the generic hints returned by the consult remain active on their own backends and are retired, if at all, by their own fix specs (00137, 00138, 00139); none describes this specification's gap.
```
