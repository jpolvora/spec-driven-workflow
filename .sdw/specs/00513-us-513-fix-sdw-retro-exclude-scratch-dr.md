---
id: "513"
slug: 00513-us-513-fix-sdw-retro-exclude-scratch-dr
title: "fix(sdw-retro): Exclude scratch draft files from find_session_transcript.cjs discovery"
source: github
sourceIssue: 513
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/513
priority: mid
type: feature
status: implemented
specDate: 2026-12-28
---
# fix(sdw-retro): Exclude scratch draft files from find_session_transcript.cjs discovery

**Priority:** mid

**Goal:** Prevent `skills/sdw-retro/scripts/find_session_transcript.cjs` from selecting scratch/draft markdown files (such as `scratch/issue-*.md`) ahead of real conversation transcripts (such as `.system_generated/logs/transcript.jsonl`).

**Why:** Running `node skills/sdw-retro/scripts/find_session_transcript.cjs --root . --json` during the `00504`/`00505` retrospective returned `.../brain/<convId>/scratch/issue-00501-brittle-synthesized-through-test.md` (score `100`) instead of `.../brain/<convId>/.system_generated/logs/transcript.jsonl`. Because it picked a draft issue file instead of the session transcript, `sdw-retro` would have scanned the wrong file and missed real session command slips.

**User-visible change:** `find_session_transcript.cjs` deprioritizes or excludes `scratch/` draft artifacts and prefers structured session transcript files (`transcript.jsonl`, `transcript_full.jsonl`, known harness log directories) when scoring candidates.

**Scope:**
- `skills/sdw-retro/scripts/find_session_transcript.cjs` (candidate filtering/scoring rules).
- Existing `tests/sdw_retro*.test.cjs` (add regression test with both a `scratch/issue-*.md` file and `.system_generated/logs/transcript.jsonl` present under a mock brain dir).

**Out of scope:**
- Changing `retro.cjs` `--transcript` parsing or `--transcript-mode` semantics.
- Scanning unconfigured transcripts automatically inside `retro.cjs`.

**Human-owned decisions:**
- Exclude `scratch/` paths (or rank real `.system_generated/logs/transcript*.jsonl` logs strictly ahead of generic `.md` files) without hardcoding OS-specific absolute paths.

## Implementation Plan

### Prior Work Sweep
- `skills/sdw-retro/scripts/find_session_transcript.cjs` defines `SKIP_DIRS`, `TRANSCRIPT_EXTENSIONS`, `TRANSCRIPT_ONLY_EXTENSIONS`, `scoreCandidate`, and `isEligible` (lines 16–115).
- `tests/sdw_retro_discovery.test.cjs` owns durable regression tests for transcript discovery (no new top-level test file needed).

### Files & Symbols
- `skills/sdw-retro/scripts/find_session_transcript.cjs` (`SKIP_DIRS`, `scoreCandidate`, and `isEligible`).
- `tests/sdw_retro_discovery.test.cjs` (add regression test with both a `scratch/issue-*.md` file and `.system_generated/logs/transcript.jsonl` present under a mock brain dir).

### Steps
1. **Inspect scoring/filtering in `find_session_transcript.cjs`.**
   Determine why `scratch/issue-00501-brittle-synthesized-through-test.md` scored `100` ahead of `.system_generated/logs/transcript.jsonl` (note `scoreCandidate` awards +20 for `.md`, +60 for `sessionMatch`, +10 for recent, +10 for `dataLike` while `SKIP_DIRS` does not exclude `scratch`).
   - Done when: the exact rule causing the mis-rank is identified.

2. **Exclude scratch artifacts and prefer structured transcript logs.**
   Add `'scratch'` to `SKIP_DIRS` (or skip `/scratch/` path segments cross-platform) and score structured transcript logs (`transcript.jsonl` / `.system_generated/logs/` / `TRANSCRIPT_ONLY_EXTENSIONS`) strictly above generic `.md` files.
   - Done when: given both files in a temp Antigravity-like directory, the finder returns `.system_generated/logs/transcript.jsonl`.

3. **Add regression test in `tests/sdw_retro_discovery.test.cjs`.**
   Create a fixture containing a newer `scratch/issue-draft.md` alongside `.system_generated/logs/transcript.jsonl` and assert the finder picks `transcript.jsonl`, and returns `found: false` when only `scratch/*.md` exists.
   - Done when: `node --test tests/sdw_retro_discovery.test.cjs` passes.

### Acceptance Criteria (EARS)
- AC1: When a harness session directory contains both a newer `scratch/*.md` file and `.system_generated/logs/transcript.jsonl`, the system shall select `.system_generated/logs/transcript.jsonl`.
- AC2: When only `scratch/*.md` exists in a search root, the system shall return `found: false` instead of returning a `scratch/` draft artifact.

## Invariants & Edge Cases
- INV1: `find_session_transcript.cjs` remains strictly read-only and never prints transcript file contents (AC1, AC2).
- INV2: Path matching uses normalized `/` separators and works cross-platform with no hardcoded OS user paths (AC1, AC2).

### Negative scenarios
- NS1: A `scratch/issue-999.md` file with a newer `mtimeMs` and matching project slug keywords must not beat or replace `.system_generated/logs/transcript.jsonl` (AC1, AC2).

### Validation commands
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00513-us-513-fix-sdw-retro-exclude-scratch-dr.md`
- `node --test tests/sdw_retro_discovery.test.cjs`

## Memory Reconciliation
- Consulted: `sdw-memory` query surfaced `constitution/area-general.md` and prior retro/session history.
- Fixed by this spec: Prevents `find_session_transcript.cjs` from returning `scratch/` draft markdown files instead of real session transcripts (`00504`/`00505` retro slip).
- Not fixed: n/a because `retro.cjs` `--transcript` parsing is out of scope.
