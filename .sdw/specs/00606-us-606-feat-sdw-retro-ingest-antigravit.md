---
id: "606"
slug: 00606-us-606-feat-sdw-retro-ingest-antigravit
title: "feat(sdw-retro): ingest Antigravity (agy) sqlite conversation transcripts"
source: github
sourceIssue: 606
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/606
type: feature
status: implemented
specDate: 2027-01-02
---
# feat(sdw-retro): ingest Antigravity (agy) sqlite conversation transcripts

Goal: Teach `sdw-retro` to discover Antigravity (`agy`) session transcripts under `~/.gemini/antigravity/` (preferring `transcript_full.jsonl` and supporting read-only `.db` extraction via Node built-in `node:sqlite` when available) without mutating live stores or adding runtime dependencies.
Why: Retro over `agy`-driven batches hit `transcript_unreadable: [{reason: not-text}]` when pointed at `~/.gemini/antigravity/conversations/<id>.db`, blinding `repeated_run_invocation` signals.
User-visible change: Passing an `agy` sqlite conversation `.db` to `sdw-retro` decodes text entries read-only into the line scanner when `node:sqlite` is available, and falls back to `transcript_unreadable` cleanly if unavailable or locked.
Scope: `skills/sdw-retro/scripts/retro.cjs`, `skills/sdw-retro/scripts/find_session_transcript.cjs`, and nested `await t.test(...)` regression subtests in `tests/sdw_retro_discovery.test.cjs`.
Out of scope: Adding third-party sqlite npm packages, writing to live `.db`/`.wal` files, or quoting transcript bodies in retro reports.
Human-owned decisions: Use read-only `node:sqlite` (`{ readOnly: true }`) when supported by the Node runtime, failing closed to `transcript_unreadable` otherwise.

## Implementation Plan

### Prior Work Sweep

`skills/sdw-retro/scripts/find_session_transcript.cjs` already probes `~/.gemini/antigravity/brain/<id>/.system_generated/logs/transcript_full.jsonl` directly. `skills/sdw-retro/scripts/retro.cjs` currently marks any non-text `.db` transcript as `transcript_unreadable` with `reason: not-text`.

### Steps

1. In `skills/sdw-retro/scripts/retro.cjs`, add a read-only sqlite transcript decoder helper using Node built-in `node:sqlite` (`DatabaseSync` with `{ readOnly: true }`) wrapped in `try/catch` that inspects table names and extracts text columns into virtual line entries in memory.
   Done when: A temporary test sqlite `.db` containing a repeated `sdw-run run` command string is decoded read-only and detected by `repeated_run_invocation`, while locked/missing/corrupt `.db` files exit `0` with `transcript_unreadable`.
2. In `skills/sdw-retro/scripts/find_session_transcript.cjs`, include `~/.gemini/antigravity/conversations` as a recognized Antigravity root when no `transcript_full.jsonl` exists for the session id, keeping existing depth/entry/time bounds unchanged.
   Done when: Known session id resolves `.db` within bounds only when `transcript_full.jsonl` is absent.
3. Add nested `await t.test(...)` regression subtests in `tests/sdw_retro_discovery.test.cjs` covering read-only sqlite decoding, non-mutation of the `.db` file, and graceful `transcript_unreadable` fallback on invalid/corrupt `.db`.
   Done when: All new nested subtests pass and `conformance_tests.cjs audit --check` exits `0`.

Exact files and symbols: `skills/sdw-retro/scripts/retro.cjs`, `skills/sdw-retro/scripts/find_session_transcript.cjs`, `tests/sdw_retro_discovery.test.cjs`.

## Acceptance Criteria

- AC1: When `sdw-retro` reads an Antigravity `.db` sqlite transcript and `node:sqlite` is available, the system shall open it read-only and feed extracted text lines into the existing signal scanner without modifying the `.db` or `-wal` files.
- AC2: When an Antigravity `.db` transcript contains repeated `sdw-run run` invocations, the system shall emit the `repeated_run_invocation` signal with path and line/row citations and without copying transcript bodies.
- AC3: If a `.db` file is corrupt, locked, or unreadable (or `node:sqlite` is unavailable), then the system shall exit `0` and record the `transcript_unreadable` signal.

## Invariants & Edge Cases

- Producers: Antigravity (`agy`) creates `~/.gemini/antigravity/conversations/<id>.db` and `brain/<id>/.system_generated/logs/transcript_full.jsonl` (AC1, AC2).
- Consumers: `sdw-retro` signal analyzers consume extracted lines (AC1, AC2).
- Ordering keys: Existing finder priority prefers `transcript_full.jsonl` over `.db`; existing depth/entry/time bounds stay intact (AC1).
- Legacy data: Plain `.jsonl`/`.md`/`.log` transcripts stay unchanged (AC1, AC2).
- Multi-attempt and failure-after-success sequences: Repeated scans of the same `.db` are pure and never alter file bytes (AC1, AC3).

## Notes

- Imported from github as item #606.
- Zero runtime npm dependencies; Node.js 22.20+ CommonJS (`.cjs`).

## Out of Scope

| Feature | Reason |
|---------|--------|
| Third-party sqlite drivers | Violates zero runtime npm dependency guarantee |
| Copying transcript bodies into reports | Privacy and retro citation contract |

## Assumptions & Open Questions

| Assumption | Chosen default | Rationale | Confirmed |
|------------|----------------|-----------|-----------|
| Runtime sqlite support | Use stdlib `node:sqlite` opportunistically | Zero deps on Node 22.20+/26.x with graceful fallback | y |

## Definition of Ready (DoR)

| Readiness Item | Requirement | Verification Method |
|----------------|-------------|---------------------|
| Specification schema | YAML frontmatter and EARS criteria valid | Run `validate_spec.cjs --mode=authoring` |
| Regression coverage | Nested subtests in `tests/sdw_retro_discovery.test.cjs` | Run `node --test` on touched file |

## Validation & Observation Notes

### Telemetry & Observable Signals

- Retro output reports scanned lines from readable `.db` files and `transcript_unreadable` for corrupt/missing files.

### Negative & Failing Test Scenarios

- A corrupt `.db` file exits `0` and records `transcript_unreadable` (AC3).
- A live `.db` file's byte hash is identical before and after scanning (AC1).

### Validation commands

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00606-us-606-feat-sdw-retro-ingest-antigravit.md`
- `node --test tests/sdw_retro_discovery.test.cjs`
- `node skills/sdw-run/scripts/conformance_tests.cjs audit --check`

## Memory Reconciliation

- Consulted: `sdw-memory` query returned no blocking trap for `node:sqlite` transcript decoding.
- Fixed by this spec: n/a because no tracked trap matches `agy` sqlite reading.
- Not fixed: n/a because no related trap was left unaddressed.
