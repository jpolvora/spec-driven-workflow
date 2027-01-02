---
id: "608"
slug: 00608-us-608-fix-sdw-retro-finder-must-find-a
title: "fix(sdw-retro): finder must find active OpenCode session within entry budget"
source: github
sourceIssue: 608
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/608
type: bugfix
status: implemented
specDate: 2027-01-02
---
# fix(sdw-retro): finder must find active OpenCode session within entry budget

Goal: Ensure `find_session_transcript.cjs` prioritizes OpenCode session roots and skips unrelated env-derived roots (such as `FONTCONFIG_PATH` or `XDG_CACHE_HOME`) so it locates the active OpenCode session before exhausting the 4,000-entry budget.
Why: In OpenCode sessions on large home directories, unrelated env roots burned the shared 4,000-entry budget before the finder searched the OpenCode data/state directories.
User-visible change: `find_session_transcript.cjs` returns `found: true` for an active OpenCode session even when unrelated env roots or large `HOME` directories are present.
Scope: `skills/sdw-retro/scripts/find_session_transcript.cjs` and nested `await t.test(...)` regression subtests in `tests/sdw_retro_opencode_transcript_roots.test.cjs`.
Out of scope: Raising global search bounds above depth 4 / 4,000 entries / 2,000 ms, or changing transcript citation/no-content guarantees.
Human-owned decisions: Keep bounded search caps intact while fixing root prioritization and pruning non-session env vars.

## Implementation Plan

### Prior Work Sweep

`skills/sdw-retro/scripts/find_session_transcript.cjs` gathers candidate roots from env vars containing `HOME`/`DIR`/`ROOT`/`DATA`/`CONFIG`/`PROFILE`, capped at 6 roots, and searches with one shared 4,000-entry budget. Low-value dirs like `FONTCONFIG_PATH` (`/etc/fonts`) and `XDG_CACHE_HOME` can fill the 6-root cap and exhaust the budget.

### Steps

1. In `skills/sdw-retro/scripts/find_session_transcript.cjs`, exclude obvious non-session env-var names/paths (such as `FONTCONFIG*`, `XDG_CACHE_HOME`, `TMP*`, `/etc/*`) from candidate root discovery and order explicit host roots (`OPENCODE_DATA_DIR`, `OPENCODE_STATE_DIR`, `~/.local/share/opencode`, `~/.local/state/opencode`) ahead of generic `HOME` / `XDG_CONFIG_HOME` roots.
   Done when: Candidate roots exclude fontconfig/cache/etc paths and place OpenCode data/state roots before generic `HOME`.
2. Stop traversal immediately when a known session-id match is found in a prioritized root so large generic `HOME` directories cannot starve or overwrite the hit.
   Done when: A synthetic large `HOME` fixture with an active OpenCode session id under `OPENCODE_DATA_DIR` returns `found: true` well inside the 4,000-entry budget.
3. Add nested `await t.test(...)` regression subtests in `tests/sdw_retro_opencode_transcript_roots.test.cjs` verifying root pruning, OpenCode priority ordering, and finding the session inside a large `HOME` within bounds.
   Done when: All new and existing finder tests pass and `conformance_tests.cjs audit --check` exits `0`.

Exact files and symbols: `skills/sdw-retro/scripts/find_session_transcript.cjs`, `tests/sdw_retro_opencode_transcript_roots.test.cjs`.

## Acceptance Criteria

- AC1: When `find_session_transcript.cjs` builds candidate search roots, the system shall exclude non-session roots (`FONTCONFIG_PATH`, `XDG_CACHE_HOME`, `/etc/*`) and order OpenCode data/state roots ahead of generic `HOME`.
- AC2: When a matching active OpenCode session file exists under a prioritized OpenCode root alongside a large `HOME` directory, the system shall return `found: true` within the 4,000-entry budget.
- AC3: While searching candidate roots, the system shall preserve the existing depth/entry/time bounds and no-content-output guarantees with `entriesScanned` and `elapsedMs` still reported.

## Invariants & Edge Cases

- Producers: Host environment variables and OpenCode session storage produce candidate roots and transcript files (AC1, AC2).
- Consumers: `sdw-retro` Step 2 consumes the JSON result of `find_session_transcript.cjs` (AC2, AC3).
- Ordering keys: Prioritized host roots run before generic `HOME` (AC1, AC2).
- Legacy data: Existing explicit `--root` and OpenCode root fixtures continue to work unchanged (AC3).
- Multi-attempt and failure-after-success sequences: Search is read-only and deterministic across repeated calls (AC3).

## Notes

- Imported from github as item #608.
- Zero runtime npm dependencies; Node.js 22.20+ CommonJS (`.cjs`).

## Out of Scope

| Feature | Reason |
|---------|--------|
| Removing depth/entry/time caps | Bounded search protects retro latency |
| Printing transcript contents | Violates no-content-output guarantee |

## Assumptions & Open Questions

| Assumption | Chosen default | Rationale | Confirmed |
|------------|----------------|-----------|-----------|
| Root pruning strategy | Skip fontconfig/cache/etc and prioritize OpenCode roots | Fixes starvation without raising bounds | y |

## Definition of Ready (DoR)

| Readiness Item | Requirement | Verification Method |
|----------------|-------------|---------------------|
| Specification schema | YAML frontmatter and EARS criteria valid | Run `validate_spec.cjs --mode=authoring` |
| Regression coverage | Nested subtests in `tests/sdw_retro_opencode_transcript_roots.test.cjs` | Run `node --test` on touched file |

## Validation & Observation Notes

### Telemetry & Observable Signals

- JSON output reports `found: true`, `entriesScanned <= 4000`, and `elapsedMs`.

### Negative & Failing Test Scenarios

- `FONTCONFIG_PATH=/etc/fonts` and `XDG_CACHE_HOME` are excluded from searched roots (AC1).
- When no matching transcript exists, bounds still stop the scan cleanly at or below 4,000 entries (AC3).

### Validation commands

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00608-us-608-fix-sdw-retro-finder-must-find-a.md`
- `node --test tests/sdw_retro_opencode_transcript_roots.test.cjs`
- `node skills/sdw-run/scripts/conformance_tests.cjs audit --check`

## Memory Reconciliation

- Consulted: `sdw-memory` query returned no blocking trap for OpenCode root ordering.
- Fixed by this spec: n/a because no tracked trap matches `FONTCONFIG_PATH` root starvation.
- Not fixed: n/a because no related trap was left unaddressed.
