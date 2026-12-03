---
id: "100"
slug: 00082-us-100-sdw-spec-index-specs-md-round-tr
title: "sdw-spec: index.specs.md round-trip corrupts rows when a spec title contains a pipe (parse ignores escaped pipes)"
source: github
type: feature
status: ready-to-implement
specDate: 2026-11-30
---
# Specification — sdw-spec: index.specs.md round-trip corrupts rows when a spec title contains a pipe (parse ignores escaped pipes)

## Description

## Summary

`spec_index.cjs` escapes pipes when writing index rows but splits on raw `|` when reading them, so any spec title containing `|` corrupts the 9-column row on the next `sync`/`status` rewrite — repeatedly, regressing every manual repair.

## Root cause

- Writer: `skills/sdw-spec/scripts/spec_index.cjs` `writeIndex()` L255: `const title = (e.title || '').replace(/\|/g, '\\|');` — correct escaping.
- Reader: same file L153 (and header detection L140): `const cells = line.split('|').slice(1, -1).map(c => c.trim());` — does NOT respect `\|`, so an escaped title splits into extra cells and the column mapping shifts (title truncated at first pipe; status/priority/source/date/validation cells misassigned).
- `validate_spec.cjs` L156/L202 uses the same naive split for table cells.

## Reproduction (wzp, specs 00022/00023)

1. Import a GitHub issue whose title contains `|` (e.g. "Chatbot subcommands: /help and /memory add|edit|delete|show ...").
2. Run any `sdw_spec.cjs sync` or `status` transition.
3. Row becomes: `| 00022 | slug | Chatbot subcommands: /help and /memory add\ | edit\ | medium | show backed by ... | completed | medium | github |` — wrong column count, dropped Spec Date/Validation cells.
4. Manually repair the row; the next sync re-corrupts it. Observed 3x in one session (repair commits 7fc30a1, 0095127, ca4aae6 in jpolvora/wzp, each regressed by the following sync).

## Expected

Parse respects `\|` escapes (split on unescaped pipes only, then unescape cells), so write/parse round-trips are lossless for pipe-bearing titles.

## Suggested fix

Replace the naive `split('|')` with an escape-aware splitter (e.g. split on `/(?<!\\)\|/` then unescape `\|` -> `|`), applied at spec_index.cjs L140/L153 and validate_spec.cjs L156/L202. Add a regression test: a title with pipes survives init -> sync -> status round-trip with intact 9 columns.

Found via sdw-retro analysis of wzp runs run-1796010907324 (spec 00022) and run-1796016328433 (spec 00023); candidate RETRO-001 (high).

### Design Intent

Establish deterministic architectural standards, test criteria, and automated verification boundaries for sdw-spec: index.specs.md round-trip corrupts rows when a spec title contains a pipe (parse ignores escaped pipes).

### Prior Work Sweep

Reviewed existing workspace implementations and tracker references prior to specification formulation.

## Acceptance Criteria

- AC1: The system shall deliver requirements for remote work item #100: sdw-spec: index.specs.md round-trip corrupts rows when a spec title contains a pipe (parse ignores escaped pipes)

## Notes

- Imported from github as item #100.
- All helper scripts and tooling anchors must use Node.js CommonJS (.cjs) using standard library modules only.
- Adhere strictly to the 3-Tier skill authoring standard and EARS acceptance criteria conventions.

## Out of Scope

| Feature | Reason |
|---------|--------|
| Unrelated architecture refactoring | Scope is strictly bounded to the requirements of 00082-us-100-sdw-spec-index-specs-md-round-tr |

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
