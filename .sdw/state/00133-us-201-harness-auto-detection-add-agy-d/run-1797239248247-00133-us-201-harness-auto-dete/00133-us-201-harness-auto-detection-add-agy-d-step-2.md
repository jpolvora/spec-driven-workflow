# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00133-us-201-harness-auto-detection-add-agy-d
- **Run ID:** run-1797239248247-00133-us-201-harness-auto-dete
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-14T09:07:29.044Z

## Harness Reload

- **Previous Slug:** 00131-us-194-sdw-spec-import-synthesized-acce
- **Changed Files:**
  - `skills/sdw-spec/SKILL.md`
  - `skills/sdw-spec/references/spec_standard.md`
  - `skills/sdw-spec/scripts/spec_creator.cjs`
- **At Head:** 16e74031519f41bf05f3f511f16705a5d2adbefe

## Decision Gaps & Resolutions

| Dimension | Question | Resolution | Source |
|---|---|---|---|
| state_persistence | Where should session state be persisted across runs? | (Recommended) Persist to .sdw/state/{runId}.state.json | Recommended default |

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 3
- **Gaps Resolved:** 1

## Technical Blueprint

- **Architectural Approach:** Establish deterministic architectural standards, test criteria, and automated verification boundaries for Harness auto-detection: add agy, dsh, muse, grok/Cursor SDK and refresh the adapter matrix.
- **Test Plan:** Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
- **Target Files:**
  - `skills/sdw-run/scripts/harness_adapters.cjs`
  - `.github/workflows/agentic-code-review.yml`
  - `skills/sdw-run/references/orchestrator_protocol.md`
  - `skills/sdw-config/references/config.schema.json`
  - `skills/sdw-router/references/consumer_agents_setup.md`
  - `skills/sdw-rules/scripts/sdw_rules.cjs`
  - `.sdw/specs/00078-sdw-harness-adapters-and-agent-agnostic-dispatch.md`
  - `.sdw/specs/00091-feat-add-dsh-deepseek-harness-as-an-auto.md`
  - `.sdw/specs/00022-sdw-harness-diagnostics.md`
  - `.sdw/config.schema.json`
  - `skills/sdw-config/scripts/sdw_config.cjs`
  - `tests/sdw_harness_adapters.test.cjs`

## Refined Spec Snapshot

```markdown
---
id: "201"
slug: 00133-us-201-harness-auto-detection-add-agy-d
title: "Harness auto-detection: add agy, dsh, muse, grok/Cursor SDK and refresh the adapter matrix"
source: github
sourceIssue: 201
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/201
type: feature
status: ready-to-implement
specDate: 2026-12-14
---
# Specification — Harness auto-detection: add agy, dsh, muse, grok/Cursor SDK and refresh the adapter matrix

## Description

Replace ad-hoc harness detection in `skills/sdw-run/scripts/harness_adapters.cjs` with one declarative adapter registry that drives detection, alias resolution, command emission, config validation, and diagnostics. Canonical adapter ids stay `antigravity`, `claude-code`, `opencode`, `cursor`, `dsh`, and `generic` so existing return contracts and configs keep working; short names (`agy`, `claude`, `opencode2`, `deepseek-harness`, `grok`, `cursor-cli`, `meta-muse`, `cursor-sdk-engine`, `unknown`) resolve as aliases. `muse` and `cursor-sdk` are new canonical adapters. Marker collisions resolve by a documented precedence order, and diagnostics name every inspected marker, every match, the winner, and the emitted command.

## Context

`skills/sdw-run/scripts/harness_adapters.cjs` owns harness detection and command emission for dispatch. Current state:

- `VALID_ADAPTERS = ['auto', 'antigravity', 'claude-code', 'opencode', 'cursor', 'generic', 'dsh']`
- `detectHarness(env, options)` markers:
  - `antigravity`: `ANTIGRAVITY_APP`, `AGY_SESSION_ID`, or `~/.gemini/antigravity`
  - `dsh`: `DSH_USER_AGENT_SUFFIX` starting with `dsh-profile/` (env only, no filesystem fallback)
  - `claude-code`: `CLAUDE_CODE`, `CLAUDE_PROJECT_DIR`
  - `opencode`: `OPENCODE_API_KEY`, `OPENCODE_RUN`
  - `cursor`: `CURSOR_PROJECT_DIR`
  - fallback: `generic`

Related specs: 00022 (harness diagnostics), 00078 (harness adapters and agent-agnostic dispatch), 00091 (dsh as an auto-detected harness).

## Problem

The detection matrix is stale relative to the harnesses the project is now used with, and its implicit precedence is undocumented and untested:

1. `agy` (Antigravity) is present only under the `antigravity` id; there is no `agy` alias, so host config that uses the short name falls through to `generic`.
2. `dsh` (DeepSeek Harness) has an env-only marker, so a dsh session without `DSH_USER_AGENT_SUFFIX` is misdetected, and there is no diagnostics output naming the marker that matched.
3. `muse` (Meta) has no adapter, no detection marker, and no command emitter; dispatch falls back to `generic`.
4. `grok` CLI is not represented at all, and Cursor coverage is a single env marker (`CURSOR_PROJECT_DIR`) with no distinction between the Cursor CLI and the Cursor SDK engine (the repo already supports a `cursor-sdk` review engine in `.github/workflows/agentic-code-review.yml`).
5. Marker collisions are resolved by `if` order rather than a stated rule: for example a Cursor session that also exports `OPENCODE_API_KEY` resolves to `opencode`, and a dsh session inside Antigravity resolves to `antigravity`, with no warning.
6. There is no `harness diagnose`-style output listing every candidate marker, the matched one, the resolved adapter, and the emitted command, which makes misdetection silent.

## Proposed fix

Replace ad-hoc detection with one declarative adapter registry that drives detection, command emission, validation, and diagnostics:

| Harness id | Aliases | Detection markers (env, fs) | Command shape |
|---|---|---|---|
| `antigravity` | `agy` | `ANTIGRAVITY_APP`, `AGY_SESSION_ID`, `AGY_*`/`ANTIGRAVITY_*` prefixes, `~/.gemini/antigravity` | existing Antigravity emitter (`agy -p`) |
| `dsh` | `deepseek-harness` | `DSH_USER_AGENT_SUFFIX` starting `dsh-profile/`, `DSH_HOME` set, fs `$DSH_HOME/profiles` or `~/.dsh/profiles` | existing dsh emitter |
| `claude-code` | `claude` | `CLAUDE_CODE`, `CLAUDE_PROJECT_DIR`, `CLAUDE_*` prefix | `claude -p` |
| `cursor-sdk` | `cursor-sdk-engine` | `CURSOR_SDK_*` prefix | instruction-mode SDK dispatch (no CLI binary exists; same envelope shape as generic) |
| `cursor` | `cursor-cli`, `grok` | `CURSOR_PROJECT_DIR`, `CURSOR_*` prefix, `GROK_*` prefix | Cursor CLI emitter (`agent -p`) |
| `opencode` | `opencode2` | `OPENCODE_API_KEY`, `OPENCODE_RUN`, `OPENCODE_*` prefix | `opencode run` |
| `muse` | `meta-muse` | `MUSE_*` prefix, fs `$XDG_CONFIG_HOME/muse` or `~/.config/muse` | new emitter: `muse exec [--model] [--reasoning-effort]` |
| `generic` | `unknown` | none | generic shell dispatch |

Precedence (most specific first, total order, no ties): `antigravity` > `dsh` > `claude-code` > `cursor-sdk` > `cursor` > `opencode` > `muse` > `generic`. Rationale: session-specific env markers win over ambient keys (`OPENCODE_API_KEY` is exported by unrelated tooling, so `cursor` now beats `opencode` where the old if-order made a Cursor session resolve to opencode); the `muse` fs marker is install-presence, not proof of a live session, so `muse` ranks weakest among the specific adapters. Existing antigravity-over-dsh precedence (spec 00091) is preserved.

Requirements:

1. One source of truth: `VALID_ADAPTERS`, `detectHarness`, command emission, and diagnostics read the same registry; adding a harness is one table entry plus its emitter, not edits in three functions.
2. Both the canonical id and every alias are accepted by `--harness` and resolve to the same adapter.
3. Explicit precedence rule for overlapping markers (most specific wins), documented in the registry and covered by a collision test; a collision emits a diagnostics note naming both matches.
4. Unknown or unmatched harnesses resolve to `generic` with a diagnostics line listing the markers that were inspected.
5. Marker sets confirmed against the CLIs on the authoring host (2026-12-14): `agy`, `dsh`, `muse`, `opencode`, `opencode2` installed; `muse exec --help` confirms the headless shape and `--model`/`--reasoning-effort` flags; `~/.config/muse` and `~/.dsh/profiles` exist as fs markers. `grok` and `cursor` CLIs are not installed on the authoring host, so their marker contract is the prefix rule in the table (`GROK_*`, `CURSOR_*`), recorded here as the established contract rather than verified live behavior. `cursor-sdk` has no CLI binary (it is the SDK review engine in `.github/workflows/agentic-code-review.yml`), so its emitter is instruction-mode and its marker contract is the `CURSOR_SDK_*` prefix. A direct `muse exec` model probe failed with Meta billing error 402, so no live muse session env was observed; `MUSE_*` prefix matching covers envs that set such keys.
6. Docs stay in sync: `skills/sdw-run/references/orchestrator_protocol.md`, `skills/sdw-config/references/config.schema.json` if harness values are enumerated, and `skills/sdw-router/references/consumer_agents_setup.md`.

## Acceptance sketch

- [ ] `--harness agy`, `--harness antigravity`, `--harness dsh`, `--harness deepseek-harness`, `--harness muse`, `--harness grok`, `--harness cursor`, `--harness cursor-sdk`, and `--harness opencode` each resolve to their documented adapter
- [ ] Each adapter's detection markers are covered by a test that sets only those env keys and asserts the resolved id
- [ ] A marker-collision fixture asserts the documented precedence and the diagnostics note
- [ ] An unmatched environment resolves to `generic` and diagnostics lists the inspected markers
- [ ] Diagnostics output names the resolved adapter, the matched marker, and the emitted command
- [ ] Registry drives `VALID_ADAPTERS`; no adapter id can exist in one function but not another
- [ ] `node skills/sdw-rules/scripts/sdw_rules.cjs doctor` and `npm test` pass

## Out of scope

- Changing model/provider selection (`llmConfig`) or adding provider fallbacks
- Reworking the dispatch DAG or review engines
- Installing or authenticating any of the listed CLIs on developer machines

## References

- `skills/sdw-run/scripts/harness_adapters.cjs` (`VALID_ADAPTERS`, `detectHarness`, emitters)
- `.sdw/specs/00078-sdw-harness-adapters-and-agent-agnostic-dispatch.md`
- `.sdw/specs/00091-feat-add-dsh-deepseek-harness-as-an-auto.md`
- `.sdw/specs/00022-sdw-harness-diagnostics.md`
- `.github/workflows/agentic-code-review.yml` (`cursor-sdk` engine, `SDW_CODE_REVIEW_ENGINE`)


### Design Intent

Establish deterministic architectural standards, test criteria, and automated verification boundaries for Harness auto-detection: add agy, dsh, muse, grok/Cursor SDK and refresh the adapter matrix.

### Prior Work Sweep

Reviewed existing workspace implementations and tracker references prior to specification formulation.

## Acceptance Criteria

- AC1: When an adapter name is given as a canonical id or a registered alias (`agy`, `antigravity`, `dsh`, `deepseek-harness`, `muse`, `meta-muse`, `grok`, `cursor`, `cursor-cli`, `cursor-sdk`, `cursor-sdk-engine`, `opencode`, `opencode2`, `claude`, `claude-code`, `unknown`, `generic`), the system shall resolve it to the documented canonical adapter.
- AC2: When only the markers of one adapter are present, the system shall detect that adapter, with a per-adapter test setting only those markers.
- AC3: When markers of more than one adapter match, the system shall resolve the winner by the documented precedence order and diagnostics shall name every matching adapter and marker.
- AC4: When no adapter markers match, the system shall resolve to `generic` and diagnostics shall list the inspected markers.
- AC5: When harness diagnostics are requested for a task context, the system shall name the resolved adapter, the matched marker (or none), and the emitted dispatch command.
- AC6: The system shall drive `VALID_ADAPTERS` and the `harness.adapter` config schema enum from the one registry, so no adapter id or alias exists in one place but not another.
- AC7: The system shall pass `node skills/sdw-rules/scripts/sdw_rules.cjs doctor` and `npm test`.

## Invariants & Edge Cases

- Producers: the adapter registry in `skills/sdw-run/scripts/harness_adapters.cjs` is the single producer of canonical ids, aliases, markers, and precedence; the `harness.adapter` enum in `skills/sdw-config/references/config.schema.json`, its mirror `.sdw/config.schema.json`, and `DEFAULT_SCHEMA` in `skills/sdw-config/scripts/sdw_config.cjs` derive from it. The protocol doc section 11 (`skills/sdw-run/references/orchestrator_protocol.md`) describes the same table.
- Consumers: `detectHarness`, `formatDispatch`, and `formatConfirmation` in `harness_adapters.cjs`; `sdw-run` dispatch envelope emission; `sdw-config` validation of `harness.adapter`; `tests/sdw_harness_adapters.test.cjs`.
- Ordering keys: the documented precedence list is a total order over canonical adapters, so collisions never tie; detection is a pure function of the passed env object and homedir, never of process state beyond defaults.
- Legacy data: existing config values (`antigravity`, `claude-code`, `opencode`, `cursor`, `dsh`, `generic`, `auto`) remain canonical and keep their current resolved ids and command shapes; no config migration. The one deliberate behavior change is dsh gaining filesystem/`DSH_HOME` markers (spec 00091 tests asserting env-only detection are superseded by this spec), and `cursor` now outranking `opencode` on collisions.
- Multi-attempt and failure-after-success sequences: `n/a because` detection and dispatch formatting are pure, read-only evaluations with no persisted state; an unrecognized adapter name still warns and falls back to `generic` exactly as today.
- Invariants touched (retro hint): One registry drives `VALID_ADAPTERS`, detection, emission, schema enum, and diagnostics; canonical ids antigravity/claude-code/opencode/cursor/dsh/generic and their command shapes are preserved.

## Notes

- Imported from github as item #201.
- Grill (host, 2026-12-14): marker sets confirmed against installed CLIs (agy, dsh, muse, opencode present; grok/cursor/claude absent); canonical ids preserved with short names as aliases; precedence order and cursor-over-opencode fix recorded in Proposed fix; cursor-sdk is instruction-mode (no CLI binary). Maintainer ordered implementation in batch position 3 (00132, 00131, 00133) on 2026-12-14.
- All helper scripts and tooling anchors must use Node.js CommonJS (.cjs) using standard library modules only.
- Adhere strictly to the 3-Tier skill authoring standard and EARS acceptance criteria conventions.

## Out of Scope

| Feature | Reason |
|---------|--------|
| Unrelated architecture refactoring | Scope is strictly bounded to the requirements of 00133-us-201-harness-auto-detection-add-agy-d |

## Assumptions & Open Questions
| state_persistence | Persist to .sdw/state/{runId}.state.json | Grilling decision confirmed | y |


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
