---
id: "618"
slug: 00618-us-618-fix-sdw-watch-verify-auto-produc
title: "fix(sdw-watch-verify): --auto produced no probes or issues (collapse into sdw-batch); add deterministic runner anchor"
source: github
sourceIssue: 618
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/618
type: bugfix
priority: high
status: implemented
specDate: 2027-01-02
---
# fix(sdw-watch-verify): --auto produced no probes or issues (collapse into sdw-batch); add deterministic runner anchor

Goal: Add a deterministic Node CJS anchor (`skills/sdw-watch-verify/scripts/watch_verify.cjs`) and explicit read-only guard so `sdw-watch-verify --auto` actually executes per-PR isolated `/tmp` probes, records durable state, and refuses mutating `sdw-run`/`sdw-batch` calls.
Why: In batch `batch-1798874508731`, an `agy` session invoked as `sdw-watch-verify --auto` had no executable script anchor (`scripts/` held only `.gitkeep`), collapsed into starting `sdw-batch --loop`, ran zero `sdw_monitor --until` waits, zero `/tmp` probes, and filed zero issues.
User-visible change: Running `node skills/sdw-watch-verify/scripts/watch_verify.cjs` snapshots/records watcher state under `.sdw/verify/` with explicit `probed`, `unprobed`, and `filedIssues` entries, and rejects mutating `sdw-run`/`sdw-batch` invocations inside a watcher session.
Scope: `skills/sdw-watch-verify/scripts/watch_verify.cjs`, `skills/sdw-watch-verify/SKILL.md`, `skills/sdw-watch-verify/references/watch_verify_protocol.md`, and nested `await t.test(...)` regression subtests in `tests/sdw_router.test.cjs`.
Out of scope: Halted-batch open PR coverage (delivered in `00607`), auto-merging PRs, editing the watched repository, or resolving review threads.
Human-owned decisions: Keep zero runtime npm dependencies and harness agnosticism; auto mode keeps validated `sdw-spec issue create` filing only via scratch files outside the repo.

## Implementation Plan

### Design Intent

Provide a minimal, deterministic CJS script anchor that enforces watch-verify's read-only boundary, records durable per-PR probe state so silent skips are impossible to hide, and integrates cleanly with `sdw_monitor` without duplicating its event loop.

### Prior Work Sweep

`skills/sdw-watch-verify/scripts/` currently contains only `.gitkeep`. `skills/sdw-watch-verify/SKILL.md` and `references/watch_verify_protocol.md` define the prompt workflow (updated by `00607` for halted-batch open PRs).

### Steps

1. Create `skills/sdw-watch-verify/scripts/watch_verify.cjs` (zero runtime dependencies, Node 22.20+ CommonJS) supporting state initialization/recording under `.sdw/verify/<batchId>.json` (last seen event, probed PRs, unprobed PRs, probe outcomes, filed issue URLs), isolated `/tmp/sdw-verify-*` extraction with cleanup trap helper, and a `guardReadOnlyCommand` helper rejecting mutating `sdw-run`/`sdw-batch` commands with a non-zero exit code.
   Done when: `node skills/sdw-watch-verify/scripts/watch_verify.cjs --help` exits `0` and records/validates state JSON deterministically.
2. Update `skills/sdw-watch-verify/SKILL.md` and `skills/sdw-watch-verify/references/watch_verify_protocol.md` to invoke `watch_verify.cjs` for watcher state anchoring and explicitly forbid invoking mutating `sdw-run`/`sdw-batch` commands from a watcher session.
   Done when: Both docs reference `watch_verify.cjs` and `sdw_rules.cjs doctor` exits `0`.
3. Add nested `await t.test(...)` subtests in `tests/sdw_router.test.cjs` covering state artifact recording (probed vs unprobed visibility), read-only guard rejection of `sdw-batch run`/`sdw-run`, and clean `/tmp` archive lifecycle.
   Done when: `node --test tests/sdw_router.test.cjs` passes and top-level test count remains unchanged.

Exact files and symbols: `skills/sdw-watch-verify/scripts/watch_verify.cjs`, `skills/sdw-watch-verify/SKILL.md`, `skills/sdw-watch-verify/references/watch_verify_protocol.md`, `docs/index.html`, `tests/sdw_router.test.cjs`.

## Acceptance Criteria

- AC1: When `watch_verify.cjs` records an auto-mode watch-verify run over a batch, the system shall write a JSON state artifact under `.sdw/verify/` listing every merged PR probed, each probe outcome, any filed issue URLs, and explicitly marking any unprobed merged PR so silent skips are visible.
- AC2: When a watch-verify session attempts to invoke a mutating `sdw-batch` or `sdw-run` command through the watcher guard, the system shall reject the command with a non-zero exit code and diagnostic message instead of replacing verification.
- AC3: When `watch_verify.cjs` prepares and finalizes a merged-PR probe, the system shall extract the commit into an isolated `/tmp` directory, remove that directory in a guaranteed cleanup path, and never mutate the watched repository working tree.
- AC4: When `sdw-watch-verify/SKILL.md` and `references/watch_verify_protocol.md` are read, the system shall direct agents to anchor every auto run through `watch_verify.cjs` and enforce the read-only watcher boundary.

## Invariants & Edge Cases

- Producers: `watch_verify.cjs` writes `.sdw/verify/<batchId>.json` atomically (AC1).
- Consumers: Operators and post-run summaries read `.sdw/verify/<batchId>.json` (AC1, AC4).
- Ordering keys: PR entries preserve queue/merge order without duplicate entries for the same PR number (AC1).
- Legacy data: Existing markdown reports under `.sdw/verify/` remain untouched (AC1).
- Multi-attempt and failure-after-success sequences: Re-recording an already-probed PR updates its status idempotently; cleanup runs even when a probe fails (AC1, AC3).

## Notes

- Imported from github as item #618.
- Distinct from `00607` (halted-batch open PR coverage).

## Out of Scope

| Feature | Reason |
|---------|--------|
| Halted-batch open PR coverage | Delivered separately in `00607` |
| Auto-merging or editing watched repo | Violates read-only watcher boundary |

## Assumptions & Open Questions

| Assumption | Chosen default | Rationale | Confirmed |
|------------|----------------|-----------|-----------|
| Runtime dependencies | Zero (Node 22.20+ stdlib only) | Repository rule | y |
| State artifact path | `.sdw/verify/<batchId>.json` | Existing verify artifact directory | y |

## Definition of Ready (DoR)

| Readiness Item | Requirement | Verification Method |
|----------------|-------------|---------------------|
| Specification schema | YAML frontmatter and EARS criteria valid | Run `validate_spec.cjs --mode=authoring` |
| Test ceiling compliance | Nested `await t.test(...)` only | Run `conformance_tests.cjs audit --check` |

## Validation & Observation Notes

### Telemetry & Observable Signals

- `.sdw/verify/<batchId>.json` lists `probed`, `unprobed`, `probeResults`, and `filedIssues`.

### Negative & Failing Test Scenarios

- Passing `sdw-batch run` or `sdw-run` to the guard fails with non-zero exit code (AC2).
- Missing probe for a merged PR appears under `unprobed` (AC1).

### Validation commands

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00618-us-618-fix-sdw-watch-verify-auto-produc.md`
- `node --test tests/sdw_router.test.cjs`
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`

## Memory Reconciliation

- Consulted: `sdw-memory` checked; `00607` already covers halted-batch open PR docs in `sdw-watch-verify`.
- Fixed by this spec: n/a because no tracked trap matches `watch_verify.cjs` missing anchor.
- Not fixed: n/a because no related trap was left unaddressed.
