---
id: "475"
slug: 00475-us-475-expose-watchdog-state-dir-eviden
title: "Expose watchdog state-dir, evidence, and runner flags in the sdw-yolo plan CLI"
source: github
sourceIssue: 475
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/475
type: feature
status: implemented
specDate: 2026-12-27
---
# Expose watchdog state-dir, evidence, and runner flags in the sdw-yolo plan CLI

**Goal:** Let the `sdw-yolo` plan CLI pass a configured state directory, evidence artifact path, and custom `runner.*` watchdog values into the disclosed multi-agent dispatch command, instead of always disclosing built-in defaults with no `--state-dir` and no `--evidence`.

**Why:** Post-merge watch verification of PR #472 (spec 00468, merge `320a14df6b2f992e07de30dc2e8270d3325977f5`) found that `buildMultiAgentDisclosure` in `skills/sdw-yolo/scripts/sdw_yolo.cjs` already forwards `stateDir`, `evidenceFile`, and a `runner` object when a host passes them directly, and the AC8 regression test exercises exactly that object path. The shipped CLI, however, has no flags for them: `parsePlanArgs` accepts only `--agent`, `--model`, `--effort`, `--prompt-file`, and `--cwd`, the skill instructions tell the host to pass only `--multi-agent --agent/--model/--effort`, and probing the CLI with `--state-dir` exits `1` with `unknown flag "--state-dir"`. A probe run from a workspace whose `.sdw/config.json` sets custom `runner` values (poll `1234`, idle `23456`, grace `3456`/`4567`, retries `2`) still disclosed the built-in defaults (`5000`/`300000`/`15000`/`5000`/`1`) and omitted `--state-dir` and `--evidence` entirely. Spec 00468 AC8 requires watchdog flags and artifact paths propagated through `sdw_yolo.cjs`; the object-level helper satisfies this only for programmatic callers, while every CLI-driven confirmation prompt discloses a command that cannot harvest completed work and ignores repository watchdog tuning.

**User-visible change:** Hosts can pass `--state-dir`, `--evidence`, and per-key runner overrides (for example `--poll-interval-ms`, `--idle-timeout-ms`, `--completion-grace-ms`, `--kill-grace-ms`, `--max-retries`) to `sdw_yolo.cjs plan`; the disclosed runner command carries them, with built-in defaults only for values the host did not supply.

**Scope:** Add the state-dir/evidence/runner value flags to `parsePlanArgs` and the usage text in `skills/sdw-yolo/scripts/sdw_yolo.cjs`, thread them into `buildMultiAgentDisclosure`, update the multi-agent paragraph in `skills/sdw-yolo/SKILL.md` to name the new flags, and add CLI-level regression coverage in `tests/sdw_run_dispatch.test.cjs` that spawns the plan CLI instead of only calling the disclosure helper. Keep the plan step zero-write and spawn-free.

**Out of scope:** Automatic git commit or push, and remote or cross-machine syncing.

**Human-owned decisions:** None.

## Implementation Plan

### Prior Work Sweep

Inspected merged `skills/sdw-yolo/scripts/sdw_yolo.cjs` (`buildMultiAgentDisclosure`, `parsePlanArgs`, `printUsage`, `main`), `skills/sdw-yolo/SKILL.md`, and the AC8 test in `tests/sdw_run_dispatch.test.cjs`. Confirmed the helper forwards `stateDir`/`evidenceFile`/`runner` object fields, confirmed the CLI rejects `--state-dir` with exit `1`, and confirmed a CLI probe under a custom-`runner` config disclosed built-in defaults with no `--state-dir` or `--evidence`.

### Ordered Steps

1. Add `--state-dir`, `--evidence`, `--poll-interval-ms`, `--idle-timeout-ms`, `--completion-grace-ms`, `--kill-grace-ms`, and `--max-retries` value flags to `parsePlanArgs` in `skills/sdw-yolo/scripts/sdw_yolo.cjs` (including `=` forms), collect them into the `multiAgent` object (`stateDir`, `evidenceFile`, `runner` overrides), and document them in `printUsage`; invalid or non-positive numeric values must fail with the existing clear flag error instead of silently falling back.
   - Done when: the CLI probe with custom values discloses `--state-dir`, `--evidence`, and the custom watchdog numbers, and unknown/malformed flags still exit `1`.

2. Update the multi-agent paragraph in `skills/sdw-yolo/SKILL.md` so hosts resolve `stateDir`, the evidence artifact, and `runner.*` values from config and pass the new flags to the plan step, keeping the zero-write/spawn-free plan guarantee.
   - Done when: the skill text names the new flags and the disclosed command shape matches step 1.

3. Add a spawn-level CLI regression test in `tests/sdw_run_dispatch.test.cjs` asserting the disclosed `runnerCommand` from `sdw_yolo.cjs plan --json` carries the passed state dir, evidence path, and custom watchdog values, plus the existing helper-level assertions.
   - Done when: focused tests pass and fail if the CLI cannot carry state-dir/evidence/custom runner values.

### Exact Files and Symbols

- `skills/sdw-yolo/scripts/sdw_yolo.cjs` (`parsePlanArgs`, `printUsage`, `buildMultiAgentDisclosure` caller wiring in `buildPlan`/`main`)
- `skills/sdw-yolo/SKILL.md` (multi-agent disclosure paragraph)
- `tests/sdw_run_dispatch.test.cjs` (watchdog AC8/NS6 CLI-level case)

### Acceptance Criteria

- AC1: When `sdw_yolo.cjs plan` runs with `--state-dir`, `--evidence`, and runner override flags, the disclosed `runnerCommand` shall include `--state-dir`, `--evidence`, and the supplied watchdog values verbatim.
- AC2: When no state-dir/evidence/runner flags are supplied, the disclosed command shall keep the current built-in default watchdog values and omit `--state-dir`/`--evidence`, byte-identical to today apart from flag acceptance.
- AC3: When an unknown flag or a non-positive/non-integer watchdog value is supplied, the CLI shall exit `1` with a clear error and disclose no runner command.
- AC4: When `node --test tests/sdw_run_dispatch.test.cjs` runs, the system shall pass with exit code `0`, including the spawn-level CLI case.

## Invariants & Edge Cases

- **Producers & consumers:** The host agent passes resolved config values; `sdw_yolo.cjs plan` discloses them; after confirmation the operator runs the disclosed `sdw_runner.cjs dispatch` command, which consumes `--state-dir`/`--evidence`/watchdog flags.
- **Ordering keys:** None; disclosed flags appear in the helper's existing deterministic order.
- **Legacy data:** Existing invocations without the new flags disclose exactly today's defaults.
- **Multi-attempt/failure-after-success sequences:** None; the plan step stays zero-write and spawn-free in all cases.

### Negative scenarios

- NS1 (AC1): A disclosed command missing `--state-dir` or `--evidence` after the host supplied them must fail the CLI regression test.
- NS2 (AC3): `--max-retries -1` or `--poll-interval-ms 0` must exit `1`, never disclose defaults silently.
- NS3 (AC4): The focused dispatch test file failing must block delivery.

### Validation commands

- `node --test tests/sdw_run_dispatch.test.cjs`
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>`
- `npm test`

## Memory Reconciliation

- Consulted: merged spec 00468 AC8, `skills/sdw-yolo/scripts/sdw_yolo.cjs` and `skills/sdw-yolo/SKILL.md` at merge `320a14df6b2f992e07de30dc2e8270d3325977f5`; evidence from isolated `/tmp` CLI probes during post-merge watch verification of PR #472.
- Fixed by this spec: the sdw-yolo CLI disclosing default watchdog values without state-dir/evidence paths.
- Not fixed: n/a.
