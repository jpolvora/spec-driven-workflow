---
id: "580"
slug: 00580-us-580-fix-sdw-retro-check-antigravity
title: "fix(sdw-retro): check Antigravity transcript_full.jsonl directly before generic root scan"
source: github
sourceIssue: 580
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/580
type: bugfix
status: implemented
specDate: 2027-01-02
---
# fix(sdw-retro): check Antigravity transcript_full.jsonl directly before generic root scan

Goal: Add a direct fast-path `stat` probe for `<ANTIGRAVITY_APP_DATA_DIR>/brain/<sessionId>/.system_generated/logs/transcript_full.jsonl` in `skills/sdw-retro/scripts/find_session_transcript.cjs` before falling back to the bounded multi-root directory walk.

Why: In an Antigravity session, `find_session_transcript.cjs` returned `found: false` even though both `ANTIGRAVITY_APP_DATA_DIR` and `sessionId` were already known, because `DEFAULT_MAX_ENTRIES = 4000` was exhausted scanning sibling entries before reaching the active session transcript.

User-visible change: `/sdw-retro` transcript discovery in Antigravity sessions finds `transcript_full.jsonl` immediately with `entriesScanned: 0` and `source: 'antigravity-direct'` instead of failing after scanning 4,000 entries.

Scope: Add the direct Antigravity transcript probe and nested `await t.test(...)` regression tests inside `tests/sdw_retro_discovery.test.cjs` (honoring the `00434` ceiling).

Out of scope: Changing `DEFAULT_MAX_ENTRIES` or `MAX_DEPTH`, refactoring OpenCode transcript root discovery, or raising the corpus cap.

Human-owned decisions: Confirm the settled defaults in `## Assumptions & Open Questions` (`source: 'antigravity-direct'`, `entriesScanned: 0`).

## Implementation Plan

### Prior Work Sweep

Reviewed `skills/sdw-retro/scripts/find_session_transcript.cjs` (`collectFacts`, `searchRoots`, `scoreCandidate`, `isEligible`, `reportPath`, `main`) and existing discovery tests (`tests/sdw_retro_discovery.test.cjs`, `tests/sdw_retro_opencode_transcript_roots.test.cjs`). No direct Antigravity `brain/<sessionId>/.system_generated/logs/transcript_full.jsonl` fast-path probe currently exists; `collectFacts` only adds `ANTIGRAVITY_APP_DATA_DIR` as a generic root for `searchRoots`.

Also checked `node skills/sdw-run/scripts/conformance_tests.cjs audit`: top-level `tests/` is at 87 files and 1,938 `test()` calls (at the 1,938 call ceiling). Nested subtests inside `tests/sdw_retro_discovery.test.cjs` (zero new top-level `test()` calls) honor that ceiling and keep `tests/conformance/` empty, matching Step 3.

### Steps

1. Add a focused helper in `skills/sdw-retro/scripts/find_session_transcript.cjs` (e.g., `probeAntigravityTranscript(env, sessionId)`) that constructs `path.join(path.resolve(env.ANTIGRAVITY_APP_DATA_DIR), 'brain', sessionId, '.system_generated', 'logs', 'transcript_full.jsonl')` when both `env.ANTIGRAVITY_APP_DATA_DIR` and `sessionId` are non-empty, checks `fs.statSync` for a regular file, and verifies `isTextLike` and non-scratch eligibility without traversing sibling directories.
   Done when: `probeAntigravityTranscript` returns a scored candidate with `source: 'antigravity-direct'` (or `null` when absent/unreadable/non-file/non-text) without incrementing `entriesScanned` with a directory walk.
2. Invoke `probeAntigravityTranscript(process.env, facts.sessionId)` in `main` before calling `searchRoots`. When the direct probe succeeds, return its JSON result immediately with `found: true`, `entriesScanned: 0`, and `path` formatted through `reportPath`, skipping the bounded multi-root walk. When it returns `null`, run the existing `searchRoots` flow unchanged.
   Done when: Antigravity sessions with large `ANTIGRAVITY_APP_DATA_DIR` trees (>4000 entries) locate `transcript_full.jsonl` immediately with `found: true` and `entriesScanned: 0`, while missing/unreadable direct paths still fall back to `searchRoots`.
3. Add nested `await t.test(...)` regression tests inside an existing top-level test in `tests/sdw_retro_discovery.test.cjs` (zero new top-level `test()` calls; honors the `00434` ceiling and keeps `tests/conformance/` empty) covering: direct hit with >4000 unrelated files, fallback when `transcript_full.jsonl` is absent, fallback when `ANTIGRAVITY_APP_DATA_DIR` or `sessionId` is missing, and non-file/binary rejection at the direct path.
   Done when: `node --test tests/sdw_retro_discovery.test.cjs` passes.

Exact files and symbols:
- `skills/sdw-retro/scripts/find_session_transcript.cjs`: `probeAntigravityTranscript`, `main`, `reportPath`, `isTextLike`, `scoreCandidate`
- `tests/sdw_retro_discovery.test.cjs`: nested durable regression subtests

## Acceptance Criteria

- AC1: When both `ANTIGRAVITY_APP_DATA_DIR` and a valid `sessionId` are present in the environment and `<ANTIGRAVITY_APP_DATA_DIR>/brain/<sessionId>/.system_generated/logs/transcript_full.jsonl` is a readable text-like regular file, the finder shall probe that path directly before calling `searchRoots` and return `found: true` with `path` formatted via `reportPath`, `sessionMatch: true` scoring, `source: 'antigravity-direct'`, and `entriesScanned: 0`.
- AC2: When the direct Antigravity transcript path does not exist, is not a regular file, fails `statSync`, or fails `isTextLike`, the finder shall ignore the direct candidate and fall back cleanly to the existing bounded multi-root `searchRoots` walk without throwing or changing the exit code `0` contract.
- AC3: When either `ANTIGRAVITY_APP_DATA_DIR` or `sessionId` is absent or empty, the finder shall skip the direct Antigravity probe and execute the existing `collectFacts` and `searchRoots` behavior unchanged.
- AC4: While executing the direct probe, the finder shall remain strictly read-only (never writing files, never printing transcript contents, and exiting `0` with one valid JSON object).
- AC5: When `sessionId` contains path separators or parent traversal segments, the finder shall reject the direct probe candidate and fall back to the existing behavior without escaping `<ANTIGRAVITY_APP_DATA_DIR>/brain`.

## Invariants & Edge Cases

- INV1 (Producers, AC1, AC3): `ANTIGRAVITY_APP_DATA_DIR` and session ID environment variables (`SESSION_VARIABLE` matched in `collectFacts`) are produced by the Antigravity host; `find_session_transcript.cjs` only reads `process.env`.
- INV2 (Consumers, AC1, AC4): `sdw-retro` consumes the single JSON line printed to stdout (`found`, `path`, `score`, `source`, `sessionId`, `entriesScanned`, `elapsedMs`, `roots`). All existing output keys remain present with matching types.
- INV3 (Ordering keys, AC1, AC2): The direct probe runs before `searchRoots` so `DEFAULT_MAX_ENTRIES = 4000` can never starve discovery of the active session's exact `transcript_full.jsonl`. When the direct probe misses, existing score/mtime/path tie-breaking in `main` is unchanged.
- INV4 (Legacy data, AC2, AC3): Non-Antigravity hosts (including OpenCode XDG roots and generic env roots) and older sessions lacking `transcript_full.jsonl` continue through `searchRoots` unchanged.
- INV5 (Multi-attempt and failure-after-success, AC2, AC4): Because the finder is stateless and read-only, repeated invocations return deterministic results; a transient `statSync` failure on the direct path falls back to `searchRoots` cleanly without leaving partial state.

## Validation & Observation Notes

### Negative & Failing Test Scenarios

- NS1 (AC2): Direct path exists as a directory rather than a regular file -> direct probe returns `null` and falls back to `searchRoots`, exiting `0`.
- NS2 (AC2): Direct path exists as a binary file containing null/control bytes -> `isTextLike` returns `false`, direct probe returns `null`, and finder falls back to `searchRoots`.
- NS3 (AC5): `sessionId` is missing or fails `SESSION_ID` regex (e.g., contains `../`) -> direct probe is skipped, no path traversal outside `ANTIGRAVITY_APP_DATA_DIR/brain` occurs, and finder exits `0`.
- NS4 (AC1): `ANTIGRAVITY_APP_DATA_DIR` contains more than 4,000 unrelated files before `brain/<sessionId>` -> direct probe still succeeds with `found: true` and `entriesScanned: 0`.

### Validation commands

- `node --test tests/sdw_retro_discovery.test.cjs`
- `node --test tests/sdw_retro_discovery.test.cjs tests/sdw_retro_opencode_transcript_roots.test.cjs`
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00580-us-580-fix-sdw-retro-check-antigravity.md`

## Out of Scope

| Feature | Reason |
|---------|--------|
| Changing `DEFAULT_MAX_ENTRIES` or `MAX_DEPTH` | Direct probe solves the Antigravity starvation bug without raising walk budgets |
| Refactoring OpenCode transcript root discovery | Covered by existing tests and unrelated to #580 |
| Modifying top-level `tests/` count | Top-level suite is at the 1,938 `test()` ceiling; nested subtests inside `tests/sdw_retro_discovery.test.cjs` add zero new top-level `test()` calls instead |

## Assumptions & Open Questions

| Assumption | Chosen default | Rationale | Confirmed |
|------------|----------------|-----------|-----------|
| Direct probe `source` value | `'antigravity-direct'` | Distinct observable source label without breaking consumers that check `found` and `path` | y |
| `entriesScanned` on direct hit | `0` | No directory entries were walked for a single `statSync` probe | y |

## Definition of Ready (DoR)

| Readiness Item | Requirement | Verification Method |
|----------------|-------------|---------------------|
| Specification schema | YAML frontmatter and EARS acceptance criteria valid | `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00580-us-580-fix-sdw-retro-check-antigravity.md` |
| Target file exists | `skills/sdw-retro/scripts/find_session_transcript.cjs` present and readable | Verified during spec refinement |

## Memory Reconciliation

- Consulted: `sdw-memory` query returned `area-sdw-run.md` constitution, `single-use-abstractions` trap (avoid speculative class factories), and `00129` retro transcript history.
- Fixed by this spec: n/a because no consulted trap is directly resolved by adding the Antigravity fast-path probe.
- Not fixed: `single-use-abstractions` remains a standing design rule honored by using one plain helper function rather than new abstractions.
