---
id: "294"
slug: 00187-us-294-fix-sdw-run-harness-detection-pr
title: "fix(sdw-run): harness detection prefers the running session over installed-harness markers so subagents inherit the session harness"
source: github
sourceIssue: 294
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/294
type: feature
status: implemented
specDate: 2026-12-18
---
# fix(sdw-run): harness detection prefers the running session over installed-harness markers so subagents inherit the session harness

### Goal

Automatic harness detection shall identify the harness that is actually running the current session, and every subagent dispatch shall inherit that harness in its envelope identity and command.

### Why

In an OpenCode session (`OPENCODE_SESSION_ID` present), `sdw-run` spec 00186 dispatched its first task with harness `dsh` and command `dsh headless ...`. Detection collects matches in registry precedence order and picks the first: the persistent `~/.dsh/profiles` install marker beats the session-scoped `OPENCODE_*` env markers, and a stale `~/.config/muse` directory also matches. Installed-but-not-running harnesses therefore win over the harness the operator is actually in, mislabeling subagent identity blocks and, in command mode, launching the wrong CLI entirely. The explicit `harness.adapter` config workaround proves the intended result; the automatic path should reach it on its own.

### User-visible change

- With `harness.adapter: "auto"`, an OpenCode session dispatches subagents with harness `opencode` and an `opencode run` command, with no config override needed.
- Dispatch identity blocks name the harness that spawned them, in every mode.

### Scope

Harness detection precedence in `skills/sdw-run/scripts/harness_adapters.cjs`: session-scoped environment evidence outranks persistent filesystem install markers, matches are ordered by evidence strength before registry order, and explicit `harness.adapter` configuration still wins over detection. The generic fallback is unchanged.

### Out of scope

Changing the explicit-config override, the adapter registry contents, effort resolution, or any harness command format. Detection stays a pure function of the passed env and homedir fixtures.

### Human-owned decisions

No open human-owned decision. The maintainer confirmed on 2026-12-17 that this session runs OpenCode and subagents should inherit that harness.

## Implementation Plan

### Prior Work Sweep

Reviewed `collectHarnessMatches`, `diagnoseHarness`, and `detectHarness` in `skills/sdw-run/scripts/harness_adapters.cjs` (spec 00133 registry), `formatDispatch` auto handling, the `harness.adapter` consumption sites in `sdw_run.cjs` and `prompt_templates.cjs`, and `tests/sdw_harness_adapters.test.cjs`. No synthetic session-scoped env markers exist for `dsh` comparable to `OPENCODE_SESSION_ID`; its filesystem markers are also the weakest evidence class in the registry.

### Evidence (verified in this repository, 2026-12-17)

- `diagnoseHarness(process.env)` in this OpenCode session returns matches `dsh` (`~/.dsh/profiles`), `opencode` (`OPENCODE_SESSION_ID`, `OPENCODE_TERMINAL`, `OPENCODE_API_KEY`), and `muse` (`~/.config/muse`), with adapter `dsh`.
- `formatDispatch('auto', ...)` renders harness `dsh` with command `dsh headless ...`; `formatDispatch('opencode', ...)` renders `opencode run ...`. Setting `harness.adapter: "opencode"` in `.sdw/config.json` was required to correct spec 00186 dispatches.
- Spec 00186 first task prompt identity block reads `Harness: dsh` while the host session is OpenCode.

### Ordered steps

1. **Rank session evidence above install markers.** Reorder detection so env-session matches win over filesystem-marker matches (registry order breaks ties within the same evidence class), keeping detection pure over injected env/homedir fixtures.
   Done when: a fixture env carrying `OPENCODE_SESSION_ID` plus a homedir containing `.dsh/profiles` detects `opencode`, and a fixture with only the `.dsh/profiles` marker still detects `dsh`.

2. **Codify inheritance at dispatch.** Add a fixture proving `formatDispatch('auto', ...)` under an OpenCode-session env emits harness `opencode` and an `opencode run` command, and that an explicit configured adapter still overrides detection.
   Done when: the auto and explicit fixtures both pass and the generic fallback fixture (no markers) still resolves `generic`.

### Exact files and symbols

`skills/sdw-run/scripts/harness_adapters.cjs` (`collectHarnessMatches`, `diagnoseHarness`, `detectHarness`, `formatDispatch`), `tests/sdw_harness_adapters.test.cjs`.

### Acceptance Criteria

- AC1: When the environment carries OpenCode session markers and the homedir also carries another harness install marker, the system shall detect `opencode` as the active harness.
- AC2: When `harness.adapter` is `auto` in an OpenCode session, the system shall dispatch subagents with harness `opencode` in the envelope identity and command.
- AC3: When no session or install markers match, the system shall keep the existing `generic` fallback unchanged.
- AC4: When `harness.adapter` names an explicit adapter, the system shall keep honoring that configuration over detection exactly as today.

## Invariants & Edge Cases

- Producers: `collectHarnessMatches` produces ordered matches; `diagnoseHarness` and `detectHarness` consume the first match; `formatDispatch` consumes the detected adapter only when configuration is `auto`.
- Consumers: dispatch envelope identity blocks in task, judge, reviewer, and fixer prompts, command-mode launch commands, and harness diagnosis output.
- Ordering keys: evidence class (session env before install markers), then registry precedence; no timestamp or filesystem recency decides the winner.
- Legacy data: run states already dispatched under a misdetected harness keep their recorded envelopes; explicit-config workspaces are unaffected.
- Multi-attempt and failure-after-success sequences: a re-dispatch after abandonment inherits the same detected harness as the original dispatch within one session environment.

### Negative scenarios

- Environment carries only `OPENCODE_API_KEY` in a non-OpenCode shell: expect detection to follow the documented marker set for `opencode` rather than inventing new session requirements in this change.
- Two session-env harnesses match at once: expect registry order within the session class to decide, as today.

### Validation

- `node --test tests/sdw_harness_adapters.test.cjs` passes under Node 22.
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/<issue-slug>.md` exits 0 and prints `PASS` for the imported specification.
- `npm test` passes with 0 failures.

## Memory Reconciliation

- Consulted: `memo bootstrap` returned active decisions including `llmconfig-mid-session-changes-honored-next-dispatch`; `memo search "harness detection dsh opencode auto precedence"` returned no records, and trap `harness-auto-detection-install-marker-wins` was recorded from the spec 00186 episode (auto detection picked `dsh` via `~/.dsh/profiles` over the OpenCode session env).
- Fixed by this spec: trap `harness-auto-detection-install-marker-wins`, by ranking session env evidence above install markers so auto detection and subagent inheritance name the running harness.
- Not fixed: n/a because no other consulted record covers harness detection precedence.
