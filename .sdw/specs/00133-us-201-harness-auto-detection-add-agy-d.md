---
id: "201"
slug: 00133-us-201-harness-auto-detection-add-agy-d
title: "Harness auto-detection: add agy, dsh, muse, grok/Cursor SDK and refresh the adapter matrix"
source: github
sourceIssue: 201
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/201
type: feature
status: draft
specDate: 2026-12-14
---

# Specification — Harness auto-detection: add agy, dsh, muse, grok/Cursor SDK and refresh the adapter matrix

## Description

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
| `agy` | `antigravity` | `AGY_*`/`ANTIGRAVITY_*`, `~/.gemini/antigravity` | existing Antigravity emitter |
| `dsh` | `deepseek-harness` | `DSH_*` profile markers plus fs fallback | existing dsh emitter |
| `opencode` | `opencode2` | `OPENCODE_*` | `opencode run`, `opencode2` |
| `cursor` | `cursor-cli`, `grok` | `CURSOR_*`, Grok CLI markers | Cursor CLI emitter |
| `cursor-sdk` | `cursor-sdk-engine` | SDK env/engine marker | Cursor SDK invocation |
| `muse` | `meta-muse` | `MUSE_*`/Meta harness markers (confirm during authoring) | new emitter |
| `claude-code` | `claude` | `CLAUDE_*` | `claude -p` |
| `generic` | `unknown` | none | generic shell dispatch |

Requirements:

1. One source of truth: `VALID_ADAPTERS`, `detectHarness`, command emission, and diagnostics read the same registry; adding a harness is one table entry plus its emitter, not edits in three functions.
2. Both the canonical id and every alias are accepted by `--harness` and resolve to the same adapter.
3. Explicit precedence rule for overlapping markers (most specific wins), documented in the registry and covered by a collision test; a collision emits a diagnostics note naming both matches.
4. Unknown or unmatched harnesses resolve to `generic` with a diagnostics line listing the markers that were inspected.
5. Exact marker sets for `muse` (Meta) and `grok`/Cursor SDK are confirmed during spec authoring against the actual CLIs; placeholders are not acceptable in the delivered behavior.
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

- AC1: The system shall `--harness agy`, `--harness antigravity`, `--harness dsh`, `--harness deepseek-harness`, `--harness muse`, `--harness grok`, `--harness cursor`, `--harness cursor-sdk`, and `--harness opencode` each resolve to their documented adapter
- AC2: The system shall each adapter's detection markers are covered by a test that sets only those env keys and asserts the resolved id
- AC3: The system shall a marker-collision fixture asserts the documented precedence and the diagnostics note
- AC4: The system shall an unmatched environment resolves to `generic` and diagnostics lists the inspected markers
- AC5: The system shall diagnostics output names the resolved adapter, the matched marker, and the emitted command
- AC6: The system shall registry drives `VALID_ADAPTERS`; no adapter id can exist in one function but not another
- AC7: The system shall `node skills/sdw-rules/scripts/sdw_rules.cjs doctor` and `npm test` pass

## Invariants & Edge Cases

<!-- sdw-spec-import-scaffold: replace each prompt below with filled facts, or state n/a because <reason> -->
- Producers: name every known producer of each touched field, symbol, or state file (including other skills), or state `n/a because ...` when none applies.
- Consumers: name every known consumer of each touched field, symbol, or state file (including other skills), or state `n/a because ...` when none applies.
- Ordering keys: name the ordering keys selection logic depends on (timestamps, mtimes, sequence fields) and how ties or stale values are handled, or state `n/a because ...`.
- Legacy data: describe legacy on-disk data written before this change and how it is read or handled, or state `n/a because ...`.
- Multi-attempt and failure-after-success sequences: describe multi-attempt sequences, failure after success/completion, and read-only inputs, or state `n/a because ...`.

## Notes

- Imported from github as item #201.
- All helper scripts and tooling anchors must use Node.js CommonJS (.cjs) using standard library modules only.
- Adhere strictly to the 3-Tier skill authoring standard and EARS acceptance criteria conventions.

## Out of Scope

| Feature | Reason |
|---------|--------|
| Unrelated architecture refactoring | Scope is strictly bounded to the requirements of 00133-us-201-harness-auto-detection-add-agy-d |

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
