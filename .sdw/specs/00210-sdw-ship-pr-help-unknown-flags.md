---
id: null
slug: 00210-sdw-ship-pr-help-unknown-flags
title: "fix(sdw-ship-pr): add --help and reject unknown flags before shipping"
source: local
type: bugfix
status: implemented
specDate: 2026-12-23
---
# fix(sdw-ship-pr): add --help and reject unknown flags before shipping

## Description

`sdw-ship-pr` has no `--help` handling and `parseArgs()` silently ignores unknown flags. Running `node skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs --help` from a checked-out branch falls through to `runShipPr()`, which executes the full pre-PR gate and shipping routine. The same fall-through happens for any typo such as `--dry-runn`: the intended safety flag is dropped and a real ship runs.

## Goal

Make the CLI self-describing and fail closed on malformed invocations: `--help`/`-h` must print usage and exit `0` with zero side effects, and unknown flags or options missing their value must print an error and exit non-zero before any git mutation, state write, pre-PR gate, or provider call.

## Why

An operator or agent probing the CLI for its option list must not accidentally push a branch, create a pull request, or modify run state. Typo'd flags must not silently downgrade a dry-run into a real ship.

## User-visible change

`sdw-ship-pr --help` prints subcommands and options and exits without shipping. Unknown flags and missing option values are refused with a clear error and no side effects. Existing known flags and subcommands keep their current behavior.

## Scope

`skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs`: argument parsing, usage text, and CLI entrypoint dispatch; `skills/sdw-ship-pr/SKILL.md` only if the published option list needs a `--help` note; regression tests in `tests/sdw_ship_pr_help.test.cjs`.

## Out of scope

Changing shipping behavior, gate definitions, provider adapters, or flags that are already valid. No real remote operation in tests.

## Human-owned decisions

None. Existing flag spellings and aliases stay unchanged; the new failure paths are additive and fail closed.

## Implementation Plan

### Design Intent

Parse first, validate completely, and only then dispatch. Help and argument errors are decided in the CLI entrypoint before `runShipPr` or any subcommand handler is called, so the safety property is structural rather than a check inside the shipping pipeline.

### Prior Work Sweep

- `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs` `parseArgs()` handles known flags in an `if`/`else if` chain with no `--help` branch and no rejecting `else`; the entrypoint unconditionally calls `runShipPr(options)` unless a known subcommand is present.
- The existing test suites (`tests/sdw_ship_pr.test.cjs`, `tests/sdw_ship_pr_convergence_checks.test.cjs`, `tests/sdw_ship_pr_merge_settle.test.cjs`) treat `--help` only as a provider CLI probe (`gh pr checks --help`), not as an `sdw-ship-pr` mode, so this defect has no regression test.
- Trap `ship-pr-has-no-help-flag` records the incident: probing `--help` ran the full ship routine and pushed `develop` until the same-base guard stopped it.
- `skills/sdw-ship-pr/SKILL.md` lists subcommands and flags but does not document a help mode.

### Ordered Steps

1. **Make `parseArgs()` fail closed and recognize help.** Add `help` and `unknownArgs`/`missingValue` handling so `--help` and `-h` set `options.help = true`, every unrecognized token starting with `-` is recorded as an error, and any option requiring a value records an error when its value is absent or is another flag. Keep all existing known aliases and defaults byte-identical for valid invocations.
   Done when: unit calls to `parseArgs(['--help'])`, `parseArgs(['--bogus'])`, `parseArgs(['--spec'])`, and `parseArgs(['--dry-run'])` return the expected help/error/normal results, and existing `parseArgs` usage in tests still passes.

2. **Add usage text and handle help/errors before dispatch.** Add a `formatUsage()`/`showHelp()` function naming subcommands (`list-threads`, `resolve-thread`, `check-status`, `dirty-plan`) and all current options. In the `require.main === module` block, check help first (print to stdout, exit `0`), then argument errors (print the error plus a short usage hint to stderr, exit `1`) before any subcommand or `runShipPr` call.
   Done when: `node skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs --help` prints usage and exits `0`; `--bogus` and missing-value invocations print an error and exit non-zero; none call `runShipPr` or any provider CLI.

3. **Add regression tests proving zero side effects.** In a new test file run the CLI entrypoint with a fake `gh` executable on `PATH` that logs every invocation to a temp file and a temp git repo with a dirty state, then assert `--help` exits `0` with an empty call log and unchanged worktree/state, and unknown/`missing-value` flags exit non-zero with an empty call log and unchanged worktree/state. Do not use any real provider; also assert valid flags still parse as before.
   Done when: the new tests fail before the implementation (help falls through to ship) and pass after it; existing ship-pr suites stay green.

### Exact files and symbols

`skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs` (`parseArgs`, new `formatUsage` or `showHelp`, `require.main === module` entrypoint), `tests/sdw_ship_pr_help.test.cjs` (new regression tests), and `skills/sdw-ship-pr/SKILL.md` only if a `--help` note is added.

### Acceptance Criteria

- AC1: When `--help` or `-h` is passed to the `sdw-ship-pr` CLI, the system shall print usage naming the supported subcommands and options and exit with code `0`.
- AC2: While handling `--help` or `-h`, the system shall perform no git mutation, no run-state or spec-file write, no pre-PR gate execution, and no SCM provider invocation.
- AC3: If an unknown flag or an option missing its required value is passed, then the system shall print an error naming the offending argument and exit non-zero before dispatching any subcommand or `runShipPr()`.
- AC4: When only valid known flags, aliases, or subcommands are passed, the system shall preserve the existing parse result and shipping behavior unchanged.
- AC5: The system shall ensure that neither help nor argument-error paths reach `runShipPr()`, verified by an empty fake-CLI call log and an unchanged worktree and run state in the regression tests.

### Invariants & Edge Cases

- Producers: `parseArgs()` consumes `process.argv.slice(2)`; the CLI entrypoint produces usage text and error messages.
- Consumers: CLI operators, agent probes, tests, and callers importing `parseArgs` directly.
- Ordering keys: help check runs before argument-error check, and both run before subcommand dispatch or `runShipPr()`; provider capability probes must not run on either path.
- Legacy data: existing flags (`--pr`, `--spec`, `--run-id`, `--push`, `--merge`, `--dry-run`, `--json`, etc.), aliases, defaults, and subcommand names remain unchanged; no persisted state format changes.
- Multi-attempt and failure-after-success sequences: repeated `--help` or invalid invocations remain forever side-effect free; an invalid invocation after a successful ship must not mutate the repo or PR state, and a valid invocation after help must ship normally.

### Negative scenarios

- If `--help` performs any fake `gh` call, git mutation, or run-state write, then AC2/AC5 verification fails.
- If an unknown flag (for example `--dry-runn`) reaches `runShipPr()` and starts shipping, then AC3/AC5 verification fails.
- If a recognized option with a missing value (for example trailing `--spec`) is silently ignored, then AC3 verification fails.
- If adding help changes a valid flag's parse result or an existing ship-pr test, then AC4 verification fails.

### Validation commands

- `node skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs --help`
- `node skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs --bogus`
- `node --test tests/sdw_ship_pr_help.test.cjs tests/sdw_ship_pr.test.cjs`
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00210-sdw-ship-pr-help-unknown-flags.md`
- `npm test`

## Memory Reconciliation

- Consulted: `sdw-memory query "ship-pr help unknown flag usage parseArgs"` returned the trap `ship-pr-needs-gh-json-checks` (not relevant to argument parsing), the `sdw-ship-pr` and `general` constitution areas, and related history hints; `memo get --id ship-pr-has-no-help-flag` supplied the incident details. The constitution area says `sdw-ship-pr` owns gates, publishing, and convergence and documents no help mode.
- Fixed by this spec: trap `ship-pr-has-no-help-flag` (issue #340 trap 24).
- Not fixed: `ship-pr-needs-gh-json-checks` remains unrelated because this spec does not alter review polling or its `gh` version requirement.
