---
id: "421"
slug: 00421-us-421-fix-opencode-run-command-format
title: "Fix opencode run command format in sdw_runner.cjs and harness_adapters.cjs (use -m model#variant instead of --variant)"
source: github
sourceIssue: 421
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/421
type: feature
status: implemented
specDate: 2026-12-27
---
# Fix opencode run command format in sdw_runner.cjs and harness_adapters.cjs (use -m model#variant instead of --variant)

**Goal:** Update `skills/sdw-run/scripts/sdw_runner.cjs` and `skills/sdw-run/scripts/harness_adapters.cjs` so OpenCode invocations pass the effort variant inline via `-m provider/model#variant` (and `--auto` for non-interactive runner execution) instead of the invalid `--variant` flag.

**Why:** Live multi-agent dispatch via `sdw_runner.cjs` against `opencode v2.6.7` (`opencode2`) failed immediately with exit code `1`: `ERROR: Unrecognized flag: --variant in command opencode run`. Per `opencode run --help`, `opencode run` expects `--model, -m string` in `provider/model#variant` format and has no `--variant` flag.

**User-visible change:** `sdw_runner.cjs dispatch --agent opencode --model <model> --effort <effort>` and `harness_adapters.cjs` emit valid `opencode run -m <model>#<effort>` commands that execute cleanly against `opencode v2.6.7`.

**Scope:** Update `case 'opencode'` in `skills/sdw-run/scripts/sdw_runner.cjs` (`buildCommandArgs`) and `skills/sdw-run/scripts/harness_adapters.cjs` (`formatDispatchCommand`), plus update unit assertions in `tests/sdw_runner.test.cjs` and `tests/sdw_harness_adapters.test.cjs`.

**Out of scope:** Altering non-OpenCode CLIs (`antigravity`, `dsh`, `claude`, `cursor`, `muse`), changing `llmConfig` schema, or modifying Step 8 shipping logic.

**Human-owned decisions:** None — clear CLI flag mismatch verified directly against `opencode v2.6.7`.

## Implementation Plan

### Ordered Steps

1. Update `case 'opencode'` in `skills/sdw-run/scripts/sdw_runner.cjs` (`buildCommandArgs`) to append `#${effort}` to `model` (avoiding double `#variant` if `model` already carries `#`) rather than passing `--variant ${effort}`, and pass `--auto` on `opencode run` so non-interactive subprocesses do not block on permission prompts.
   - Done when: `sdw_runner.cjs dispatch --agent opencode --model opencode-go/muse-ember-1.1 --effort max` passes `['run', '--auto', '-m', 'opencode-go/muse-ember-1.1#max', <prompt>]`.

2. Update `case 'opencode'` in `skills/sdw-run/scripts/harness_adapters.cjs` (`formatDispatchCommand`) to format `opencode run -m <model>#<effort>` instead of `--variant <effort>`.
   - Done when: `harness_adapters.cjs` and `sdw_runner.cjs` agree on the `opencode run` `-m <model>#<effort>` format.

3. Update assertions in `tests/sdw_runner.test.cjs` and `tests/sdw_harness_adapters.test.cjs` (plus any other test asserting `--variant` on `opencode run`), and run `npm test` / targeted suites.
   - Done when: all updated tests pass with exit code `0`.

### Exact Files and Symbols

- `skills/sdw-run/scripts/sdw_runner.cjs` (`buildCommandArgs`)
- `skills/sdw-run/scripts/harness_adapters.cjs` (`formatDispatchCommand`)
- `tests/sdw_runner.test.cjs`, `tests/sdw_harness_adapters.test.cjs`

### Prior Work Sweep

- Checked `skills/sdw-run/scripts/sdw_runner.cjs` (line 226) and `skills/sdw-run/scripts/harness_adapters.cjs` (line 407): both emit `--variant ${effort}` on `opencode run`, which fails on `opencode v2.6.7`.

### Acceptance Criteria

- AC1: When `sdw_runner.cjs` builds arguments for `--agent opencode` with a model and non-`default` effort, the system shall pass `-m <model>#<effort>` (without `--variant`) and `--auto`.
- AC2: When `harness_adapters.cjs` formats a dispatch command for `opencode` with a model and non-`default` effort, the system shall emit `-m <model>#<effort>` without `--variant`.
- AC3: If `model` already contains `#<variant>`, then the system shall preserve it without appending a duplicate `#<effort>`.
- AC4: When `node --test tests/sdw_runner.test.cjs tests/sdw_harness_adapters.test.cjs` is run, the system shall pass with exit code `0`.

## Invariants & Edge Cases

- **Producers & consumers:** `harness_adapters.cjs` and `sdw_runner.cjs` must stay aligned on `opencode run` CLI flags.
- **Ordering keys:** n/a (stateless argument builder).
- **Legacy data:** Models without `#variant` and `effort: "default"` emit `-m <model>` with no `#default` suffix.
- **Multi-attempt/failure-after-success sequences:** n/a.

### Negative scenarios

- `effort: "default"` or omitted `effort` must not append `#default` to `-m <model>`.
- `opencode run` argv must never include `--variant`.

### Validation commands

- `node --test tests/sdw_runner.test.cjs tests/sdw_harness_adapters.test.cjs`
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>`

## Memory Reconciliation

- Consulted: n/a because this issue was discovered from a live `sdw_runner.cjs` failure against `opencode v2.6.7`.
- Fixed by this spec: n/a (newly filed bugfix issue).
- Not fixed: n/a.
