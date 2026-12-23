# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00129-us-193-sdw-retro-session-transcript-fin
- **Run ID:** run-1797198290995-00129-us-193-sdw-retro-session
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-13T21:44:51.846Z

## Decision Gaps & Resolutions

Clean check: all decision dimensions covered. No gaps required resolution.

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 4
- **Gaps Resolved:** 0

## Technical Blueprint

- **Architectural Approach:** Establish deterministic architectural standards, test criteria, and automated verification boundaries for sdw-retro: session transcript finder misses the current OpenCode session (roots exclude the opencode data directory).
- **Test Plan:** Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
- **Target Files:**
  - `skills/sdw-retro/scripts/find_session_transcript.cjs`

## Refined Spec Snapshot

```markdown
---
id: "193"
slug: 00129-us-193-sdw-retro-session-transcript-fin
title: "sdw-retro: session transcript finder misses the current OpenCode session (roots exclude the opencode data directory)"
source: github
sourceIssue: 193
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/193
type: feature
status: ready-to-implement
specDate: 2026-12-13
---
# Specification — sdw-retro: session transcript finder misses the current OpenCode session (roots exclude the opencode data directory)

## Description

Retro candidate RETRO-002 (sdw-retro run over run-1797190751036-00126, 2026-12-13; finder invoked in this OpenCode session).

## Evidence
- `node skills/sdw-retro/scripts/find_session_transcript.cjs --json` returned `found: false` with `sessionId` present and `entriesScanned: 2918` in 102 ms.
- The reported roots were unrelated environment paths (`FONTCONFIG_PATH=/etc/fonts`, `HOME`, `NVM_DIR`, `XDG_RUNTIME_DIR`); root construction/selection is in `skills/sdw-retro/scripts/find_session_transcript.cjs` lines 139-190.
- OpenCode session data does not live under those roots as constructed, so the current session is unscored/unfound even though entries were scanned.

## Impact
`sdw-retro` Step 2 falls back to manual capture packages and loses host-transcript signals (`repeated_run_invocation`, `transcript_unreadable` with real line refs) for the most common harness (OpenCode). Automatic retro after sdw-run delivery inherits the same blind spot.

## Proposed fix
- Include the OpenCode data/state directories (XDG data home `opencode` paths) as first-class finder roots for OpenCode sessions, ahead of generic env-var roots.
- Add a finder regression test with a synthetic OpenCode session layout asserting `found: true`, correct `source`, and no transcript content in output (existing invariant: never print content, only paths/scores).

## Acceptance sketch
- Finder returns the current OpenCode session transcript in a live session.
- Existing finder tests still pass; output still contains no transcript bodies.

### Design Intent

Establish deterministic architectural standards, test criteria, and automated verification boundaries for sdw-retro: session transcript finder misses the current OpenCode session (roots exclude the opencode data directory).

### Prior Work Sweep

Reviewed existing workspace implementations and tracker references prior to specification formulation.

## Acceptance Criteria

- AC1: When the host is OpenCode, the system shall include the OpenCode data directory roots in transcript-finder search roots ahead of generic environment-variable roots.
- AC2: When the current OpenCode session transcript exists under the searched roots, the system shall return found:true with its path, source, sessionId, and score, and shall print no transcript content.
- AC3: When no transcript matches within the configured bounds, the system shall return found:false with roots, entriesScanned, and elapsedMs, and shall write no files.

## Invariants & Edge Cases

- Producers: host-fact and root discovery in `skills/sdw-retro/scripts/find_session_transcript.cjs` produces the ordered root list; the OpenCode data directory is a producer input added by this change.
- Consumers: `sdw-retro` Step 2 transcript location and the `sdw-run` automatic retro after delivery consume `found`, `path`, `source`, and `score` only.
- Ordering keys: root preference order (preferred platform roots first, then the rest, sliced to MAX_ROOTS) and candidate score decide ties; no timestamp or mtime selection is introduced.
- Legacy data: existing captured-mode fallback files (`.sdw/state/retro-session-{runId}.md`) keep working unchanged; the finder stays read-only and writes nothing in either outcome.
- Multi-attempt and failure-after-success sequences: repeated finder invocations are idempotent and read-only; failure-after-success is `n/a because` the finder has no persistent state or success record to invalidate.
- Invariants touched (retro hint): Transcript discovery must never print transcript content, only paths and scores
- Known consumers (retro hint): sdw-retro Step 2 transcript location
- Known consumers (retro hint): sdw-run automatic retro after delivery when retro.enabled is true

## Notes

- Imported from github as item #193.
- All helper scripts and tooling anchors must use Node.js CommonJS (.cjs) using standard library modules only.
- Adhere strictly to the 3-Tier skill authoring standard and EARS acceptance criteria conventions.
- Execution (maintainer order 2026-12-13): delivered through the sdw-batch queue over specs 00129-00132 in order; the version bump is included in the next release after the batch merges.

## Out of Scope

| Feature | Reason |
|---------|--------|
| Unrelated architecture refactoring | Scope is strictly bounded to the requirements of 00129-us-193-sdw-retro-session-transcript-fin |

## Assumptions & Open Questions

| Assumption | Chosen default | Rationale | Confirmed |
|------------|----------------|-----------|-----------|
| Workspace directory standards | Follow canonical .sdw workspace guidelines | Consistent developer ergonomics across projects | y |

## Definition of Ready (DoR)

| Readiness Item | Requirement | Verification Method |
|----------------|-------------|---------------------|
| Specification schema | YAML frontmatter and EARS acceptance criteria valid | Run validate_spec.cjs in authoring mode |
| Directory layout | Target workspace directories exist and are writable | File system check |

## Validation & Observation Notes

### Telemetry & Observable Signals

- Deterministic command execution logs and structured console progress reports.
- Non-zero exit codes returned upon validation or verification failures.

### Negative & Failing Test Scenarios

- Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
```
