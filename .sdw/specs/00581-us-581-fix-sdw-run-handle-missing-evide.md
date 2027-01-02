---
id: "581"
slug: 00581-us-581-fix-sdw-run-handle-missing-evide
title: "fix(sdw-run): handle missing --evidence file when opencode judge/reviewer prints valid JSON to stdout"
source: github
sourceIssue: 581
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/581
type: bugfix
status: implemented
specDate: 2027-01-02
---
# fix(sdw-run): handle missing --evidence file when opencode judge/reviewer prints valid JSON to stdout

Goal: Add a fail-closed stdout JSON recovery fallback in `skills/sdw-run/scripts/sdw_runner.cjs` so when a `judge` or `reviewer` dispatch exits `0` without writing `--evidence`, schema-valid JSON printed to `stdout` is validated and atomically written to `--evidence`.

Why: Observed 3 times during unattended `sdw-batch` execution with `opencode` (`00006` Step 5 judge, `00008` Step 5 judge, `00008` Step 7 review round 3), forcing manual extraction and re-submission.

User-visible change: Unattended judge and reviewer dispatches recover cleanly when `opencode` prints valid verdict/report JSON to `stdout` without writing the `--evidence` file, while invalid or missing JSON still fails closed with a clear diagnostic.

Scope: Add `extractJsonObjectFromStdout` and `recoverMissingEvidenceFromStdout` in `skills/sdw-run/scripts/sdw_runner.cjs`, wire into `runWatchdogDispatch`, and add nested `await t.test(...)` regression tests inside `tests/sdw_run_dispatch.test.cjs` (honoring the `00434` ceiling).

Out of scope: Changing verdict or report formats, modifying implement/test/fixer/ship/retro/refine dispatches, or raising the corpus cap.

Human-owned decisions: Confirm the settled defaults in `## Assumptions & Open Questions` (structural schema validation in the runner, atomic temp+rename write).

## Implementation Plan

### Prior Work Sweep

Reviewed `skills/sdw-run/scripts/sdw_runner.cjs` (`runSingleDispatchAttempt`, `runWatchdogDispatch`, `dispatchEnvelope`), `skills/sdw-run/scripts/score_evaluator.cjs` (`validateVerdict`), and `skills/sdw-run/scripts/review_evaluator.cjs` (`validateReviewReport`). Neither `sdw_runner.cjs` nor `sdw_run.cjs` currently attempts stdout JSON recovery when an `opencode` judge/reviewer dispatch exits `0` without writing `--evidence`.

Also checked `node skills/sdw-run/scripts/conformance_tests.cjs audit`: top-level `tests/` is at 87 files and 1,938 `test()` calls (at the 1,938 call ceiling). Regression tests are nested `await t.test(...)` subtests inside `tests/sdw_run_dispatch.test.cjs` (zero new top-level `test()` calls; honors the `00434` ceiling and keeps `tests/conformance/` empty).

### Steps

1. Add a focused helper `extractJsonObjectFromStdout(stdout)` in `skills/sdw-run/scripts/sdw_runner.cjs` that checks fenced ```` ```json ```` / ```` ``` ```` blocks first and then scans for a balanced top-level JSON object in `stdout`, returning the parsed object or `null` when no parseable JSON object is found.
   Done when: helper handles raw JSON, fenced JSON, and JSON surrounded by prose without throwing on malformed input.
2. Add `recoverMissingEvidenceFromStdout({ role, evidenceFile, stdout })` in `skills/sdw-run/scripts/sdw_runner.cjs`. Only trigger when `role` is `judge` or `reviewer` (after normalization), `evidenceFile` is set, and the file is missing or whitespace-empty. Validate the extracted object using `score_evaluator.cjs` `validateVerdict` (for `judge`) or `review_evaluator.cjs` `validateReviewReport` (for `reviewer`). On valid payload, write atomically (temp file + rename) to `evidenceFile` and return `{ recovered: true }`; on extraction or validation failure, do not write `evidenceFile` and return `{ recovered: false, reason }`.
   Done when: valid stdout JSON is persisted to `--evidence` only for missing/empty files on `judge`/`reviewer` roles, and existing non-empty evidence files are never overwritten.
3. Call `recoverMissingEvidenceFromStdout` in `runWatchdogDispatch` after the dispatch finishes with `ok === true` and `exitCode === 0`. If recovery fails when `evidenceFile` was missing/empty for `judge`/`reviewer`, record a clear warning/diagnostic message without silently faking an evidence file.
   Done when: `dispatchEnvelope` returns cleanly with the recovered evidence file on disk when stdout contains valid JSON, and reports a clear diagnostic when stdout lacks valid JSON.
4. Add nested `await t.test(...)` regression tests inside an existing top-level test in `tests/sdw_run_dispatch.test.cjs` (zero new top-level `test()` calls; honors the `00434` ceiling and keeps `tests/conformance/` empty) covering: judge fenced JSON recovery, reviewer raw/balanced JSON recovery, non-overwrite when `--evidence` already exists and is non-empty, rejection when JSON fails schema validation, rejection when stdout has no JSON, and non-trigger for unrelated roles (e.g., `implement`).
   Done when: `node --test tests/sdw_run_dispatch.test.cjs` passes.

Exact files and symbols:
- `skills/sdw-run/scripts/sdw_runner.cjs`: `extractJsonObjectFromStdout`, `recoverMissingEvidenceFromStdout`, `runWatchdogDispatch`
- `skills/sdw-run/scripts/score_evaluator.cjs`: `validateVerdict` (read-only reuse)
- `skills/sdw-run/scripts/review_evaluator.cjs`: `validateReviewReport` (read-only reuse)
- `tests/sdw_run_dispatch.test.cjs`: nested durable regression subtests

## Acceptance Criteria

- AC1: When a `judge` or `reviewer` dispatch completes with `ok: true` and `exitCode: 0`, `--evidence` is specified, and the target file does not exist or is whitespace-empty, the runner shall attempt to extract a JSON object from `stdout` (checking fenced JSON blocks first, then balanced JSON object braces).
- AC2: When an extracted JSON object passes `scoreEvaluator.validateVerdict` (for `judge`) or `reviewEvaluator.validateReviewReport` (for `reviewer`), the runner shall ensure the parent directory exists and write the JSON atomically to the `--evidence` path before returning.
- AC3: While the `--evidence` file already exists and contains non-whitespace bytes, the runner shall leave the file untouched and shall not overwrite it from `stdout`.
- AC4: When `stdout` contains no parseable JSON object or the extracted object fails the role's schema validator, the runner shall write no file to `--evidence` and shall include a clear diagnostic message describing the extraction or validation failure.
- AC5: While the dispatch role is neither `judge` nor `reviewer`, or the dispatch did not succeed (`exitCode !== 0` or `ok !== true`), the runner shall not run stdout JSON evidence recovery.

## Invariants & Edge Cases

- INV1 (Producers, AC1, AC2): `opencode` (or any compatible CLI agent) produces `stdout`; `sdw_runner.cjs` writes the recovered file using the same `--evidence` path already passed to the subprocess.
- INV2 (Consumers, AC2, AC4): `sdw_run.cjs` `score submit` and `review submit` read the `--evidence` JSON file directly; recovering schema-valid JSON preserves the exact downstream contract with no extra wrapper envelope.
- INV3 (Ordering keys, AC3): Disk-written `--evidence` takes absolute precedence over `stdout`; recovery runs only when the file is absent or whitespace-empty after process exit.
- INV4 (Legacy data, AC3, AC5): Dispatches that already write `--evidence` to disk (and non-judge/reviewer roles such as `implement`, `test`, `fixer`, `ship`, `retro`, `refine`) follow the existing code path unchanged.
- INV5 (Multi-attempt and failure-after-success, AC2, AC4): Recovery executes once on the settled `ok: true` outcome in `runWatchdogDispatch` using temp-file-plus-rename, so a failed write or invalid JSON never leaves a partial/corrupt `--evidence` file on disk.

## Validation & Observation Notes

### Negative & Failing Test Scenarios

- NS1 (AC4): `judge` exits `0` with missing `--evidence` and plain prose `stdout` containing no JSON -> no file is written and diagnostic explains extraction failure.
- NS2 (AC4): `reviewer` exits `0` with missing `--evidence` and JSON missing required fields -> `validateReviewReport` rejects it, no file is written, and diagnostic explains schema validation failure.
- NS3 (AC3): `judge` exits `0` with an already-populated `--evidence` file and different JSON on `stdout` -> existing `--evidence` file bytes remain unchanged.
- NS4 (AC5): `implement` exits `0` with missing `--evidence` and JSON on `stdout` -> recovery does not run and no file is written.
- NS5 (AC5): `judge` exits `1` with valid JSON on `stdout` -> recovery does not run because the dispatch did not succeed.

### Validation commands

- `node --test tests/sdw_run_dispatch.test.cjs`
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00581-us-581-fix-sdw-run-handle-missing-evide.md`

## Out of Scope

| Feature | Reason |
|---------|--------|
| Modifying `score_evaluator.cjs` or `review_evaluator.cjs` schemas | Reuse existing validators as-is |
| Recovering evidence for non-judge/reviewer roles | Issue #581 targets judge and reviewer dispatches only |
| Modifying top-level `tests/` count | Top-level suite is at the 1,938 `test()` ceiling; nested subtests inside `tests/sdw_run_dispatch.test.cjs` are used instead (zero new top-level `test()` calls) |

## Assumptions & Open Questions

| Assumption | Chosen default | Rationale | Confirmed |
|------------|----------------|-----------|-----------|
| Validation context when `validateVerdict` runs in `sdw_runner.cjs` | Validate structural schema without inventing AC/risk lists unavailable in the runner | `sdw_run.cjs` still performs full AC/risk validation during `score submit` / `review submit` | y |
| Write strategy | Atomic temp file + `fs.renameSync` | Avoids leaving truncated JSON at `--evidence` | y |

## Definition of Ready (DoR)

| Readiness Item | Requirement | Verification Method |
|----------------|-------------|---------------------|
| Specification schema | YAML frontmatter and EARS acceptance criteria valid | `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00581-us-581-fix-sdw-run-handle-missing-evide.md` |
| Target files exist | `skills/sdw-run/scripts/sdw_runner.cjs`, `score_evaluator.cjs`, `review_evaluator.cjs` exist | Verified during spec refinement |

## Memory Reconciliation

- Consulted: `sdw-memory` query returned `area-sdw-run.md` constitution and `single-use-abstractions` trap.
- Fixed by this spec: n/a because no consulted trap is directly resolved by stdout evidence recovery.
- Not fixed: `single-use-abstractions` remains respected by using two small functions inside `sdw_runner.cjs` rather than a new module.
