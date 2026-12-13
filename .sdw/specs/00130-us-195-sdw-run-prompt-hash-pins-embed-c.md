---
id: "195"
slug: 00130-us-195-sdw-run-prompt-hash-pins-embed-c
title: "sdw-run prompt hash pins embed checkout-absolute paths and fail on other machines"
source: github
sourceIssue: 195
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/195
type: feature
status: ready-to-implement
specDate: 2026-12-13
---
# Specification — sdw-run prompt hash pins embed checkout-absolute paths and fail on other machines

## Description

Retro candidate RETRO-004 (observed in CI on PR #190, 2026-12-13; candidate validated with validate_candidates.cjs).

## Evidence
- `skills/sdw-run/scripts/implementation_runner.cjs` line 252 builds the finish command from `path.join(__dirname, 'sdw_run.cjs')`, an absolute checkout path embedded in every rendered implementation prompt.
- The AC3 hash pin in `tests/sdw_run_prompt_templates.test.cjs` initially hashed that absolute path verbatim: green locally, red in CI (`actual` hash differed solely by checkout location). Fixed there by normalizing the path before hashing (spec 00127 note updated accordingly).

## Impact
Any future hash/golden pin over rendered prompts silently encodes the author's checkout path and fails in CI or other clones. The same class can hide in step artifacts, judge prompts, or sandbox absolutePaths variants.

## Proposed fix
- Audit test pins/hashes over rendered prompts for absolute-path embedding; standardize normalization (checkout root and script paths) before hashing.
- Consider rendering the finish command with a project-relative script path when absolutePaths is off, if no consumer depends on the absolute form.

## Acceptance sketch
- Prompt hash/golden tests pass from at least two different checkout roots (simulated by fixture roots) without per-machine hash edits.
- Full suite green in CI.

### Design Intent

Establish deterministic architectural standards, test criteria, and automated verification boundaries for sdw-run prompt hash pins embed checkout-absolute paths and fail on other machines.

### Prior Work Sweep

Reviewed existing workspace implementations and tracker references prior to specification formulation.

## Acceptance Criteria

- AC1: When prompt hash pins are computed in tests, the system shall normalize checkout-absolute paths, including the rendered finish-command script path, before hashing.
- AC2: When the same fixture renders from two different checkout roots, the system shall produce identical normalized hashes for implementation, judge, reviewer, and fixer prompts.
- AC3: The system shall audit existing prompt hash and golden pins for absolute-path embedding and shall normalize every pin found to the same convention.

## Invariants & Edge Cases

- Producers: `renderTaskPrompt` in `skills/sdw-run/scripts/implementation_runner.cjs` produces the finish-command absolute script path; `tests/sdw_run_prompt_templates.test.cjs` produces the pinned hashes.
- Consumers: CI and local `npm test` on any checkout root consume the pins; the golden harness evidence for spec 00127 consumed the pre-normalization local pin.
- Ordering keys: `n/a because` hashing follows fixed fixture construction order and no selection logic reads timestamps, mtimes, or sequence fields.
- Legacy data: the pre-normalization local hash pin is superseded by the normalized pin; no persisted artifact, run state, or consumer file depends on the raw hash value.
- Multi-attempt and failure-after-success sequences: re-renders are deterministic after normalization; repeated test runs are idempotent, and failure-after-success is `n/a because` no completion state is recorded by hashing.
- Invariants touched (retro hint): Rendered dispatch prompts remain byte-identical for identical inputs across checkout roots after path normalization
- Known consumers (retro hint): implementation_runner.cjs finish command path
- Known consumers (retro hint): tests/sdw_run_prompt_templates.test.cjs hash pins

## Notes

- Imported from github as item #195.
- All helper scripts and tooling anchors must use Node.js CommonJS (.cjs) using standard library modules only.
- Adhere strictly to the 3-Tier skill authoring standard and EARS acceptance criteria conventions.
- Execution (maintainer order 2026-12-13): delivered through the sdw-batch queue over specs 00129-00132 in order; the version bump is included in the next release after the batch merges.

## Out of Scope

| Feature | Reason |
|---------|--------|
| Unrelated architecture refactoring | Scope is strictly bounded to the requirements of 00130-us-195-sdw-run-prompt-hash-pins-embed-c |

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
