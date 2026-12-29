---
id: "535"
slug: 00535-us-535-fix-sdw-cleanup-classify-complet
title: "fix(sdw-cleanup): classify completed batch manifests, ship logs, runner payloads, and scm-created receipts"
source: github
sourceIssue: 535
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/535
type: feature
status: implemented
specDate: 2026-12-29
---
# fix(sdw-cleanup): classify completed batch manifests, ship logs, runner payloads, and scm-created receipts

**Goal:** Teach the shared `sdw-cleanup` classifier to recognize four state artifact shapes that currently fall back to `keep` or `warn` forever, so completed work stops accumulating as permanent working-tree clutter.
**Why:** After 00531 delivered `sdw-cleanup`, a confirmed plan deleted 134 disposable completed-spec artifacts on 2026-12-29, yet a fresh scan still reports 113 leftover entries with 0 disposable: 71 `runner/` dispatch records and 12 `scm-created/` receipts classified `keep`, plus 22 `warn` entries including 4 completed batch manifests and 13 ship-pr logs. The classifier already reads batch manifests and run states as lease evidence, but has no classification pattern for those files themselves.
**User-visible change:** Maintainers running `sdw-cleanup scan` will see completed batch manifests, finished ship logs, terminal runner records, and resolved scm-created receipts move from `keep`/`warn` to `disposable`, eligible for the existing plan-gated apply. Unresolvable artifacts stay `keep` or `warn` exactly as today.
**Scope:** Classification logic and evidence collection in `skills/sdw-cleanup/scripts/cleanup_core.cjs`, plus temp-git-repository conformance fixtures. No CLI surface change.
**Out of scope:** Hand-deleting artifacts outside a confirmed cleanup plan, changing plan/apply semantics, issuing verdicts from names, sizes, or timestamps without terminal evidence, and editing batch, ship-pr, runner, or receipt producer code.
**Human-owned decisions:** None open; terminal-evidence rules below define the contract, and ambiguous shapes must fail safe to `keep` or `warn`.

## Description

Live evidence from the 2026-12-29 scan of this repository after plan `manual-20261229` applied: `git status` shows only `.sdw/state/` and `.sdw/verify/` leftovers, the tracked tree is clean, and `sdw_cleanup.cjs scan` reports disposable 0, keep 91, warn 22. The keep set is 71 files under `.sdw/state/runner/` (dispatch records whose `evidenceFile` path names a run directory), 12 files under `.sdw/state/scm-created/` (hash-named JSON receipts), and 8 cleanup plan artifacts that are evidence records by design. The warn set includes top-level `batch-<id>.json` manifests for completed batches, `ship-pr-run-<runId>-<spec>.log` files for merged specs, two conformance disposition files, one unknown prompt file, the verify history entry, and one symlink resolving outside the root. These shapes regenerate on every batch, ship, dispatch, and remote issue creation, so without classifier patterns the working tree refills with permanent `keep`/`warn` clutter even though the underlying work is terminal.

## Implementation Plan

### Prior Work Sweep

00531 delivered the centralized core in `skills/sdw-cleanup/scripts/cleanup_core.cjs`: classification, plan writing, confinement, and the single `applyPlan` removal used by the CLI, the batch finish hook, and sandbox teardown. Its evidence rules already consume batch manifests and run state files to block disposable verdicts for non-terminal work, but `classifyStatePath` has no disposable pattern for top-level batch manifests, ship-pr logs, runner dispatch records, or scm-created receipts, so those shapes hit the unknown-shape fallback. This specification extends only those classification patterns on the same evidence.

### Files & Symbols

- `skills/sdw-cleanup/scripts/cleanup_core.cjs`: `parseRegistry` (extend or pair with registry metadata so `slug`, `prefix`, `source`, and `title` resolve unambiguously), `collectRunEvidence` (already parses top-level `batch-*.json` manifests and canonical `*.state.json` files for leases; extend it to read both `queue` and `items` arrays on batch manifests and expose terminal batch and run-id maps), `classifyStatePath` (add branches before the unknown-shape fallback), `classifyEntry` (confinement checks stay first), `KNOWN_STATE_SUFFIX`.
- `skills/sdw-cleanup/scripts/sdw_cleanup.cjs`: `scan` consumer; no surface change expected.
- `skills/sdw-batch/scripts/batch_queue.cjs`: batch manifest producer (read-only evidence: manifest `status` and per-item `status`/`runId`/`slug` under `queue` or `items`).
- `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs`: ship-pr log producer (read-only evidence: run id in the `ship-pr-<runId>.log` filename matching canonical `<runId>.state.json`).
- Runner dispatch records under `.sdw/state/runner/` (read-only evidence: record `status`, `endedAt`, and `evidenceFile` path resolving under a `<stateDir>/<slug>/<runId>/` run directory).
- SCM-created receipts under `.sdw/state/scm-created/` (read-only evidence: receipt content naming `slug`, `(provider, id)`, or unique `title`/`itemTitle` matched against `index.specs.md`).
- `skills/sdw-cleanup/references/cleanup_protocol.md`: document the four newly recognized terminal state artifact verdicts.
- `tests/conformance/00535-us-535-fix-sdw-cleanup-classify-complet/sdw_cleanup_state_artifacts.test.cjs`: new change-scoped temp-git-repository conformance suite (to be dispositioned before Step 8 under the 00434 corpus ceiling: currently 87 files / 1,938 test calls, ceiling 100 files / 1,938 test calls).

### Steps

1. Extend evidence collection in `cleanup_core.cjs` so classification can resolve, per artifact, a terminal batch manifest, a terminal canonical run state by run id, a runner record terminal status with its `evidenceFile` run directory, and an scm-created receipt spec reference.
   Done when: temp-git-repository fixtures for each shape resolve terminal evidence or correctly report it missing.
2. Add classification branches for the four artifact shapes named in the Acceptance Criteria before the unknown-shape fallback, preserving symlink confinement, cleanup-plan `keep` treatment, and every 00531 fail-safe rule.
   Done when: terminal fixtures classify `disposable` with cited evidence and every non-terminal or unresolvable fixture stays `keep` or `warn`.
3. Add temp-git-repository conformance fixtures covering terminal, non-terminal, and missing-evidence cases for all four shapes, plus scan purity and determinism regression checks inherited from 00531.
   Done when: the validation commands below pass and the test-count audit disposition stays balanced under the repository ceiling rules.
4. Sync `skills/sdw-cleanup/references/cleanup_protocol.md` with the implemented verdicts before delivery.
   Done when: `sdw-rules doctor` passes and the protocol text matches the implemented verdicts.

### Acceptance Criteria (EARS)

- AC1: When a top-level batch manifest under the resolved stateDir has terminal batch status and every queue item is terminal, the system shall classify that manifest as `disposable`; while any item is non-terminal, the system shall classify it as `keep`.
- AC2: When a ship-pr run log names a run whose canonical run state is terminal completed, the system shall classify that log as `disposable`; while the named run state is missing or non-terminal, the system shall classify the log as `keep` or `warn`.
- AC3: When a runner dispatch record has terminal dispatch status with an `endedAt` value and its `evidenceFile` path resolves under a terminal run directory, the system shall classify that record as `disposable`; while the dispatch record or its run is non-terminal or unresolvable, the system shall classify it as `keep`.
- AC4: When an scm-created receipt names a specification whose registry status is completed or archived, the system shall classify that receipt as `disposable`; while the receipt reference is unresolvable or the specification is non-terminal, the system shall classify it as `keep` or `warn`.
- AC5: The system shall never classify a path as `disposable` from filename shape, file size, or filesystem timestamps alone; every new disposable verdict shall cite terminal batch, run-state, registry, dispatch-record, or receipt evidence in its reason and evidence fields.
- AC6: While a batch manifest, ship log, runner record, or scm-created receipt cannot be resolved to terminal evidence, the system shall classify it as `keep` or `warn` and shall propose no deletion for it.
- AC7: When scan runs twice on an unchanged tree, the system shall emit byte-identical JSON, and cleanup plan artifacts, verify history entries, and unknown legacy shapes shall keep their 00531 classifications of `keep` or `warn`, never `disposable`.

### Negative scenarios

- NS1: A batch manifest with a non-terminal item must classify `keep` and must never enter a disposable plan. (AC1)
- NS2: A ship-pr log naming a missing or paused run must classify `keep` or `warn`, even if its embedded spec slug belongs to a completed specification. (AC2)
- NS3: A runner record with in-progress status, no `endedAt`, or an `evidenceFile` outside every run directory must classify `keep`. (AC3)
- NS4: An scm-created receipt naming a pending, missing, or ambiguous specification must classify `keep` or `warn`. (AC4)
- NS5: A symlink under stateDir resolving outside the project root must stay `warn` regardless of any new pattern matching its name. (AC5)

### Validation commands

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00535-us-535-fix-sdw-cleanup-classify-complet.md`
- `node --test tests/conformance/00535-us-535-fix-sdw-cleanup-classify-complet/sdw_cleanup_state_artifacts.test.cjs`
- `node skills/sdw-cleanup/scripts/sdw_cleanup.cjs scan --root . --json` with `git status --porcelain` and `git stash list` compared before and after
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`
- `npm test`

## Invariants & Edge Cases

- INV1 (Producers): `sdw-batch` manifests, `sdw-ship-pr` logs, runner dispatch records, and scm-created receipts are read as classification evidence only; this change writes none of them. (AC1, AC2, AC3, AC4, AC5)
- INV2 (Consumers): the `sdw-cleanup` CLI scan, the batch finish hook, and sandbox teardown keep consuming the same scan and plan schema; no consumer parses new human text. (AC5, AC7)
- INV3 (Ordering keys): report and plan entries stay sorted by project-relative path, and scan JSON stays byte-identical across repeated runs on an unchanged tree. (AC7)
- INV4 (Legacy data): pre-existing manifests, logs, records, and receipts classify by the same terminal-evidence rules, and unknown legacy shapes fall back to `keep` or `warn`. (AC6, AC7)
- INV5 (Multi-attempt/failure-after-success sequences): a repeated scan after a partial apply still reports missing paths as skipped, and a plan written before a run reaches terminal state is refused on re-scan until a new plan is written. (AC1, AC2, AC3, AC6)

## Definition of Ready (DoR)

| Readiness Item | Requirement | Verification Method |
|----------------|-------------|---------------------|
| Specification schema | YAML frontmatter and EARS acceptance criteria valid | Run validate_spec.cjs in authoring mode |
| Classifier evidence inventory | Live 2026-12-29 counts recorded: disposable 0, keep 91, warn 22 after plan manual-20261229 applied | Run sdw_cleanup.cjs scan and compare category counts |
| Directory layout | Target workspace directories exist and are writable | File system check |

## Validation & Observation Notes

### Telemetry & Observable Signals

- Scan JSON category counts and per-entry reason and evidence fields for every new disposable verdict.
- `git status --porcelain` and `git stash list` hashes identical before and after a scan.
- Non-zero exit from a confirmed apply naming every refused or failed entry.

### Negative & Failing Test Scenarios

- Non-terminal batch item fixture: manifest classifies `keep` and a manual plan containing it refuses apply.
- Missing run-state ship log fixture: log classifies `keep` or `warn` and never enters disposablePaths.
- In-progress runner record fixture: record classifies `keep` even when its spec slug is completed in the registry.
- Receipt for a pending spec fixture: receipt classifies `keep` or `warn` with no deletion proposed.

## Memory Reconciliation

- Consulted: `sdw-memory query "sdw-cleanup cleanup_core batch ship-pr runner scm-created" --backend auto` returned 5 hints (`area-general.md`, `ship-pr-needs-gh-json-checks`, and prior run history; `spec-memo` skipped because `memo` CLI is absent from `PATH`); none conflict with or directly govern `cleanup_core.cjs` classification.
- Fixed by this spec: n/a because no consulted trap is recorded for this change.
- Not fixed: n/a because no consulted trap is recorded for this change.
