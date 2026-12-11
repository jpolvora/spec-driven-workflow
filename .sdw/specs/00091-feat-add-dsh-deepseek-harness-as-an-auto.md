---
id: null
slug: 00091-feat-add-dsh-deepseek-harness-as-an-auto
title: "feat: add dsh harness adapter and refresh official CLI dispatch parameters"
source: local
type: feature
status: implemented
specDate: 2026-12-11
---
# Specification — feat: add dsh harness adapter and refresh official CLI dispatch parameters

## Description

## Summary

Add **`dsh`** (DeepSeek Harness, `@deepseek-ai/dsh`) as a first-class value of `harness.adapter`: selectable explicitly in `.sdw/config.json` and auto-detected while `harness.adapter` is `auto`. Dispatch follows the existing `opencode` CLI-adapter shape: a one-shot headless DeepSeek Harness run executing the task prompt. In the same change, refresh the other adapters' dispatch parameters against each vendor's official CLI documentation: `opencode run` gains `--variant` for resolved effort, `claude-code` moves from the nonexistent `claude agent --prompt` instruction to `claude -p`, `cursor` moves from prose instructions to `agent -p --trust --force`, and `antigravity` moves from an unverified PascalCase invoke envelope to `agy -p` with `--model` and `--effort`. Detection precedence for existing markers, the invalid-value fallback, generic dispatch, and subagent model/effort resolution remain unchanged.

## Motivation

`harness.adapter` (`auto|antigravity|claude-code|opencode|cursor|generic`, spec 00078) decides how `sdw-run` emits subagent dispatch envelopes. DeepSeek Harness is now a real host on development machines: the `dsh` launcher (verified on this host: `dsh --version` reports `0.2.2-rc.5`, profiles `web`, `tui`, `headless` under `~/.dsh/profiles`) boots profile apps and offers a one-shot mode, `dsh headless "<task>"`, that answers one task, prints the result, and exits: exactly the `opencode run` one-shot shape an unattended dispatcher needs.

Today a session booted inside dsh is misdetected (no marker matches, so dispatch falls back to `generic` instructions), and there is no way to pin dsh explicitly. Adding the adapter makes sdw-run dispatch correctly from inside dsh sessions and lets maintainers pin it deterministically.

An official-documentation audit performed while authoring this specification found the older adapters' dispatch parameters stale: the `claude-code` envelope emits `claude agent --prompt`, a subcommand Claude Code does not provide; `cursor` emits prose instead of the documented `agent -p` headless CLI; `antigravity` emits a PascalCase invoke envelope instead of the documented `agy -p` CLI; and `opencode` silently drops the resolved reasoning effort even though `opencode run --variant` exists for it. Refreshing those parameters in this change keeps every configurable harness executable, not merely selectable.

## Detection evidence (verified against the installed launcher)

- `dsh` is the npm package `@deepseek-ai/dsh`; `Usage: dsh [--profile] <name> [options] [app-args...]`, with `dsh headless "run the tests"` documented as "answer one task, print the result, and exit".
- The launcher's profile boot sets an environment marker inherited by the booted app: `DSH_USER_AGENT_SUFFIX` with value `dsh-profile/<profile>` (for example `dsh-profile/headless`). This is the dsh analogue of the existing `OPENCODE_RUN` marker.
- `DSH_LAUNCH_ENVIRONMENT_KEY` is an internal dependency-injection key inside the launcher, not an environment variable; it is not a detection signal.
- `~/.dsh` (default `DSH_HOME`) existing on disk only proves dsh is installed, not that the current session runs inside it; developer hosts commonly have several harnesses installed at once (this host has `~/.dsh` while running OpenCode).

## Design

### Config surface

- Add `"dsh"` to the `harness.adapter` enum in both byte-identical schema copies: `.sdw/config.schema.json` and `skills/sdw-config/references/config.schema.json`. No new config key: the profile used at dispatch is always the shipped `headless` profile in this iteration.
- Default remains `auto`; existing configurations are unaffected. `sdw-config check` accepts `adapter: "dsh"` and rejects anything outside the enum as today.

### Auto-detection

- `detectHarness()` in `skills/sdw-run/scripts/harness_adapters.cjs` gains one check, placed immediately after the Antigravity block and before Claude Code: when `DSH_USER_AGENT_SUFFIX` is a string starting with `dsh-profile/`, return `'dsh'`.
- Detection is env-marker only. There is deliberately **no filesystem fallback** (`~/.dsh` presence): installation is not session identity, and a filesystem probe would false-positive every multi-harness developer host.
- All existing markers, their relative order, and the `generic` fallthrough are unchanged. An explicitly configured adapter (including `dsh`) still bypasses detection; an unrecognized adapter value still warns and falls back to `generic`.

### Dispatch envelope

All CLI adapters share one prompt-text construction (`Read <promptFile> and execute it exactly as written, then report back per its report contract.` when a prompt file exists, else the provided prompt content) and embed that text, shell-escaped for double quotes, instead of passing a bare prompt-file path as the message. Resolved `model`/`effort` are always recorded on the envelope.

- **`dsh`**: returns `mode: 'cli'` with a `command` of the shape `dsh headless "<promptText>"`. The resolved model is recorded but **not** passed as a CLI flag: dsh model selection lives in the profile configuration, mirroring how `current` is never forwarded as a model id to opencode. Effort likewise stays envelope metadata in this iteration.
- **`opencode`**: returns `mode: 'cli'` with `opencode run [-m <model>] [--variant <effort>] "<promptText>"`. The `-m` flag is omitted when the resolved model is `current` or absent; `--variant` carries a resolved valid effort (`low|medium|high`) and is omitted when no valid effort is resolved.
- **`claude-code`**: returns `mode: 'cli'` with `claude -p "<promptText>" [--model <model>]`, replacing the instruction-only envelope that used the nonexistent `claude agent --prompt` subcommand. The `--model` flag is omitted when the resolved model is `current` or absent. Effort stays envelope metadata because no generic Claude Code effort CLI flag was verified in the official headless documentation.
- **`cursor`**: returns `mode: 'cli'` with `agent -p --trust --force [--model <model>] "<promptText>"`, replacing the prose instruction envelope. `--trust` (headless-only workspace trust) and `--force` (apply edits/commands without prompting) are the documented flags an unattended Cursor CLI worker needs to actually perform a task; `--model` is omitted when the resolved model is `current` or absent. Effort stays envelope metadata because Cursor effort is encoded in model slugs, not a separate verified flag. The binary name is `agent`, as used throughout the official Cursor CLI documentation.
- **`antigravity`**: returns `mode: 'cli'` with `agy -p "<promptText>" [--model <model>] [--effort <effort>]`, replacing the PascalCase `invoke_subagent` envelope. `--model` is omitted when the resolved model is `current` or absent; `--effort` carries a resolved valid effort (`low|medium|high`, a subset of the vendor's `low` through `max`) and is omitted when no valid effort is resolved.
- **`generic`**: unchanged instruction envelope.

The confirmation/prompt modality helper gains no dsh-specific branch beyond joining the existing `readline` group with `claude-code`, `opencode`, and `cursor`; `dsh` therefore resolves to the same modality as `generic`, and `antigravity` keeps `ask_question`.

### Documentation sync

- Where adapter values are enumerated for users (`FEATURES.md` harness-adapters description, config reference tables if present), add `dsh` with its detection marker and headless dispatch, and update the same listings to name the refreshed dispatch shapes (`opencode run --variant`, `claude -p`, `agent -p --trust --force`, `agy -p --model --effort`). No other docs change.

## Decisions already taken

- **Detection signal**: `DSH_USER_AGENT_SUFFIX` prefix `dsh-profile/` (verified in the installed launcher), env-only, no `~/.dsh` filesystem probe.
- **Dispatch shape**: `dsh headless "<promptText>"` one-shot CLI envelope, parallel to the `opencode` branch; no model flag, because the dsh profile owns model selection.
- **No profile configurability**: a future `harness.dsh.profile` key is out of scope until a second real use case appears (YAGNI, per `sdw-rules`).
- **Existing-adapter parameters refresh from official docs**: OpenCode `opencode run --model/--variant` (opencode.ai CLI docs), Claude Code `claude -p [--model]` (code.claude.com headless docs), Cursor `agent -p --trust --force [--model]` (cursor.com CLI headless/parameters docs), Antigravity `agy -p [--model] [--effort]` (antigravity.google CLI reference/headless docs), all verified by web search/fetch during authoring. Cursor `agent` (not the `cursor-agent` alias) is the spelling the official docs use in examples.
- **Permission flags stay minimal**: the only automatic-approval flags added are Cursor's documented headless `--trust`/`--force`, which a file-editing worker cannot complete without. OpenCode `--auto` and Claude `--allowedTools`/`--permission-mode` are not added: no verified need, and broad auto-approval is a security decision outside this change.
- **Tests stay hermetic**: detection/dispatch tests inject env objects and assert envelope shapes; no test boots a real dsh, Claude, Cursor, Antigravity, or OpenCode session or requires those binaries in CI.

## Out of Scope

| Feature | Reason |
|---|---|
| `harness.dsh.profile` or any new config key | One shipped `headless` profile covers the dispatch use case; add a key only on real demand |
| Passing model/effort as dsh CLI flags | dsh selects models via profile config; there is no verified flag contract |
| Filesystem detection via `~/.dsh` / `DSH_HOME` | Installation presence is not session identity; would false-positive multi-harness hosts |
| Installing or bundling `dsh` | It is a host tool like `opencode`; SDW detects and dispatches to it, never vendors it |
| Changes to existing detection markers, precedence, or the invalid-value fallback | Only the dsh check is inserted, after Antigravity; existing sessions detect identically |
| Permission-broadening flags beyond Cursor `--trust`/`--force` (OpenCode `--auto`, Claude `--allowedTools`/`--permission-mode`, Antigravity sandbox changes) | Not needed to name the correct invocation shape; separate security decision |

## Acceptance Criteria

- AC1: The system shall accept `dsh` as a `harness.adapter` value in config schema validation (`sdw-config check` passes with `adapter: "dsh"`), and both schema copies (`.sdw/config.schema.json`, `skills/sdw-config/references/config.schema.json`) shall list it in the enum.
- AC2: When `harness.adapter` is `auto` and the environment carries `DSH_USER_AGENT_SUFFIX` starting with `dsh-profile/`, the system shall detect the active harness as `dsh`.
- AC3: When `DSH_USER_AGENT_SUFFIX` is absent or lacks the `dsh-profile/` prefix, the system shall not detect `dsh`, regardless of any `~/.dsh` directory present on disk (no filesystem fallback).
- AC4: When dispatch formats a task for the `dsh` adapter, the system shall emit a `cli` envelope whose command starts with `dsh headless ` and carries the shared prompt instruction text (prompt-file instruction when a prompt file exists, otherwise the provided prompt content).
- AC5: The `dsh` dispatch envelope shall record the resolved model and effort, and shall not pass the resolved model as a CLI flag token in the command.
- AC6: The system shall keep every existing adapter's detection behavior unchanged, including marker precedence for antigravity, claude-code, opencode and cursor, the `generic` fallthrough, and the warn-and-fall-back behavior for unrecognized adapter values.
- AC7: The harness confirmation/prompt modality for `dsh` shall resolve to the same default as `generic`.
- AC8: When `harness` is absent from `.sdw/config.json`, the system shall keep defaulting `adapter` to `auto` and `sdw-config check` shall pass the scaffolded default configuration.
- AC9: The system shall enumerate `dsh`, with its `DSH_USER_AGENT_SUFFIX` detection marker and headless dispatch, in user-facing adapter listings (the `FEATURES.md` harness-adapters description and any config reference table that lists adapter values).
- AC10: When dispatch formats an `opencode` or `antigravity` task, the system shall emit `opencode run` with `-m` omitted for `current`/absent model and `--variant` carrying a resolved valid effort, or `agy -p` with `--model` omitted for `current`/absent model and `--effort` carrying a resolved valid effort.
- AC11: When dispatch formats a `claude-code` or `cursor` task, the system shall emit a `cli` envelope with `claude -p` or `agent -p --trust --force` respectively, omitting `--model` when the resolved model is `current` or absent.
- AC12: When any `cli`-mode adapter dispatch carries a prompt file, the system shall embed the shared prompt instruction text (the `Read <promptFile> ...` instruction) in the command instead of the bare prompt-file path, and shall shell-escape embedded double quotes in the prompt argument.

### Design Intent

Establish deterministic architectural standards, test criteria, and automated verification boundaries for feat: add dsh (DeepSeek Harness) as an auto-detectable configurable harness adapter (extension of spec 00078 harness adapters).

### Prior Work Sweep

Spec 00078 (harness adapters and agent-agnostic dispatch): adapter enum, env-marker detection, per-adapter dispatch envelopes, confirmation modality, `harness.subagent` defaults. Spec 00085/00088 (llmConfig resolution): `harness.subagent.*` are legacy fallbacks below explicit `llmConfig` roles, untouched here. Installed-host evidence for dsh itself is recorded in the Description above.

## Notes

- All helper scripts and tooling anchors must use Node.js CommonJS (.cjs) using standard library modules only.
- Adhere strictly to the 3-Tier skill authoring standard and EARS acceptance criteria conventions.
- Files in scope: `skills/sdw-run/scripts/harness_adapters.cjs`, `skills/sdw-config/scripts/sdw_config.cjs` (scaffold `DEFAULT_SCHEMA` adapter enum), `.sdw/config.schema.json`, `skills/sdw-config/references/config.schema.json`, `tests/sdw_harness_adapters.test.cjs`, `FEATURES.md` (and adapter-enumerating config reference tables if any).

## Out of Scope

| Feature | Reason |
|---------|--------|
| Unrelated architecture refactoring | Scope is strictly bounded to the requirements of 00091-feat-add-dsh-deepseek-harness-as-an-auto |

## Assumptions & Open Questions

| Assumption | Chosen default | Rationale | Confirmed |
|------------|----------------|-----------|-----------|
| Detection marker | `DSH_USER_AGENT_SUFFIX` with `dsh-profile/` prefix, env-only | Verified set by the installed launcher's profile boot; inherited by booted apps | y |
| Dispatch profile | Shipped `headless` profile, no config key | One-shot task mode matches the opencode `run` shape; YAGNI on profile options | y |
| Model passing | Envelope metadata only, no CLI flag | dsh owns model selection via profile config | y |
| Existing CLI shapes | `opencode run --variant`, `claude -p`, `agent -p --trust --force`, `agy -p --effort` from official vendor docs | Web-verified during authoring (opencode.ai, code.claude.com, cursor.com, antigravity.google) | y |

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
