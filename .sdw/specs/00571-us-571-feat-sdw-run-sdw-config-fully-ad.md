---
id: "571"
slug: 00571-us-571-feat-sdw-run-sdw-config-fully-ad
title: 'feat(sdw-run,sdw-config): fully adapt the claude-code harness for llmConfig agent "claude"'
source: github
sourceIssue: 571
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/571
type: feature
priority: mid
status: implemented
specDate: 2026-12-31
---
# feat(sdw-run,sdw-config): fully adapt the claude-code harness for llmConfig agent "claude"

Goal: Fully adapt the `claude-code` harness adapter, CLI dispatcher, host-subagent formatter, environment allowlist, and model catalog validation so roles configured with `agent: "claude"` (or `"claude-code"`) work reliably on both the host-subagent and headless `claude -p` execution paths.

Why: Live evidence on Claude Code 2.1.358 shows five gaps. Host detection recognizes `claude-code` only through `CLAUDE_CODE_SESSION_ID` and ignores `CLAUDECODE` and `CLAUDE_CODE_ENTRYPOINT`. Headless CLI dispatch emits only `claude -p <prompt> --model <id>`, omitting `--effort`, per-role `--permission-mode`, and headless prompt handling. Child processes inherit `CLAUDE_*` only while stripping `ANTHROPIC_*` auth, endpoint, and model variables. `formatHostNativeDispatch` has no `claude-code` branch and passes canonical IDs such as `claude-haiku-5-5` directly to the host Agent tool, which accepts only `sonnet`, `opus`, `haiku`, or `fable`. Finally, `resolveRoleConfig` returns `"claude"` instead of the canonical `"claude-code"` ID, and `sdw-config check` has no Claude model catalog source (Claude Code 2.1.358 has no `claude models` subcommand).

User-visible change: Claude Code sessions are detected from any of the live session markers (`CLAUDECODE`, `CLAUDE_CODE_ENTRYPOINT`, `CLAUDE_CODE_SESSION_ID`); host-subagent dispatch maps canonical Claude model IDs to Agent aliases and fails closed on unmapped IDs; `claude -p` passes `--effort`, per-role `--permission-mode`, and `--permission-prompts none`; Claude child processes receive an exact allowlist of `ANTHROPIC_*` auth, endpoint, and model variables; `resolveRoleConfig` returns canonical `"claude-code"` while accepting `"claude"` input; and `sdw-config check` validates Claude profiles against a deterministic Claude model catalog source documented in `llm_config_migration.md`.

Scope: `skills/sdw-config/scripts/llm_config.cjs`, `skills/sdw-config/scripts/sdw_config.cjs`, `skills/sdw-config/references/llm_config_migration.md`, `skills/sdw-run/scripts/harness_adapters.cjs`, `skills/sdw-run/scripts/sdw_runner.cjs`, and focused nested regression tests in `tests/sdw_harness_adapters.test.cjs`, `tests/sdw_run_dispatch.test.cjs`, and `tests/sdw_config.test.cjs`.

Out of scope: Changing the `opencode`, `antigravity`/`agy`, or `dsh` adapters; modifying `.sdw/config.json` or any user profile; adding `--dangerously-skip-permissions`; adding auto-selection rules to `AGENTS.md` §5.6 (documented only in `llm_config_migration.md`).

Human-owned decisions (resolved using minimal, repo-consistent defaults):
- Canonical agent ID: return `"claude-code"` from `resolveRoleConfig` while continuing to accept `"claude"` as a config input alias.
- Host-subagent effort: omit effort on Claude host-subagent Agent calls unless explicitly configured to a non-default ranked value (`low`, `medium`, `high`, `xhigh`, `max`).
- Headless permission policy: use per-role `--permission-mode` (`judge`, `reviewer`, `retro` -> `plan`; `implement`, `test`, `fixer`, `ship`, `refine` -> `acceptEdits`, mirroring `AGY_ROLE_MODES` and `DSH_ROLE_MODES`) together with `--permission-prompts none` (verified in `claude --help` on 2.1.358 so headless `-p` runs deny unapproved prompts automatically instead of hanging), avoiding permission-bypass flags.
- `AGENTS.md` §5.6 auto-selection: out of scope for code changes; document a Claude profile example and guidance in `skills/sdw-config/references/llm_config_migration.md` without modifying `.sdw/config.json` or user profiles.
- Claude model catalog source: because Claude Code 2.1.358 has no `claude models` CLI command, provide a deterministic Claude catalog source inside `resolveModelCatalog` (honoring `--models` and `config.availableModels` first) without shelling out to a nonexistent subcommand.

## Implementation Plan

### Prior Work Sweep

Inspected the live codebase before authoring:
- `skills/sdw-run/scripts/harness_adapters.cjs`: `ADAPTER_REGISTRY` (`claude-code` has `envPrefixes: ['CLAUDE_']`, missing `CLAUDECODE`), `SESSION_EVIDENCE_MARKERS` (lists `CLAUDE_CODE` and `CLAUDE_PROJECT_DIR`, missing `CLAUDECODE` and `CLAUDE_CODE_ENTRYPOINT`), `collectHarnessMatches`, `inspectedHarnessMarkers`, `formatDispatch` (`case 'claude-code'` emits only `claude -p "<prompt>" --model <id>`), and `formatHostNativeDispatch` (branches only for `opencode`, `antigravity`, and `generic`; no `claude-code` branch).
- `skills/sdw-run/scripts/sdw_runner.cjs`: `ENV_ALLOWLIST_BY_AGENT` (defines `dsh` only; no `claude-code` entry), `AGY_ROLE_MODES`, `DSH_ROLE_MODES`, `sanitizedEnv`, `buildDispatchArgv` (`case 'claude-code'` / `case 'claude'` emits only `['-p', promptText, '--model', model]`), and `normalizeAgent` (already maps `'claude'` to `'claude-code'`).
- `skills/sdw-config/scripts/llm_config.cjs`: `CANONICAL_AGENTS`, `normalizeAgentName` (does not map `'claude'` to `'claude-code'`), `SESSION_MARKERS_BY_ADAPTER` (`claude-code` lists `keys: ['CLAUDE_CODE', 'CLAUDE_PROJECT_DIR']` and `prefixes: ['CLAUDE_']`), `canonicalAgentForCompare`, `isModelCompatibleWithAgent` (already rejects `opencode-go/*` and `gemini-*` for `claude-code`), `expectedHarnessForProfile` (handles `antigravity` and `opencode*` only), and `validateProfileHarnessCompatibility` (single-harness branch checks only `antigravity` and `opencode`).
- `skills/sdw-config/scripts/sdw_config.cjs`: `resolveModelCatalog`, `detectActiveHarnessForCatalog`, `cmdCheck` (`llm_models_canonical` and `llm_profile_harness`).
- `skills/sdw-config/references/llm_config_migration.md`: documents `default`, `opencode-*`, and `antigravity` profiles only; no Claude profile or catalog note.
- Existing `claude` tests checked: `tests/sdw_harness_adapters.test.cjs` lines 78-79, 183-210, 619-639, 1062-1063, 1142, 2322, 2443, and 2542-2576; `tests/sdw_run_dispatch.test.cjs` lines 4597, 4867-4935, 5081-5144, and 5786-5832; `tests/sdw_config.test.cjs` lines 5662-5735 and 7313-7425; `tests/helpers/harness.cjs` line 54. Note that the two existing `00515 AC11` tests in `tests/sdw_harness_adapters.test.cjs` and `tests/sdw_run_dispatch.test.cjs` currently use `claude-code` as an unadapted generic-fallback fixture and must be updated to use an unadapted host for the generic-fallback comparison while testing the new concrete `claude-code` block.
- Live `claude --help` on Claude Code `2.1.358` verified: `--effort <level>` accepts `low, medium, high, xhigh, max`; `--model <model>` accepts alias (`fable`, `opus`, `sonnet`, `haiku`) or full name; `--permission-mode <mode>` accepts `acceptEdits`, `auto`, `bypassPermissions`, `manual`, `dontAsk`, `plan`; `--permission-prompts <target>` accepts `host` (default) or `none` (denies prompts automatically while permission mode governs everything else); and there is no `claude models` subcommand.
- Corpus audit baseline: `node skills/sdw-run/scripts/conformance_tests.cjs audit --check` reports `87` files and `1938` top-level `test()` calls against ceilings `100` files / `1938` `test()` calls. All new tests must be nested `await t.test(...)` blocks inside existing top-level tests.

### Steps

1. Update Claude session detection and canonical agent normalization in `skills/sdw-config/scripts/llm_config.cjs` and `skills/sdw-run/scripts/harness_adapters.cjs`:
   - In `llm_config.cjs` `normalizeAgentName`, map `'claude'` to `'claude-code'` so `resolveRoleConfig` returns canonical `'claude-code'` while `CANONICAL_AGENTS` and config schema enums continue accepting `'claude'` as input.
   - In `llm_config.cjs` `SESSION_MARKERS_BY_ADAPTER`, include `CLAUDECODE` and `CLAUDE_CODE_ENTRYPOINT` alongside `CLAUDE_CODE` and `CLAUDE_PROJECT_DIR` for `claude-code` (with `CLAUDE_CODE_SESSION_ID` matched via the `SESSION_ID$` rule). Do not treat ambient `CLAUDE_CODE_USE_BEDROCK` or `ANTHROPIC_*` variables as session evidence.
   - In `harness_adapters.cjs`, add `'CLAUDECODE'` and `'CLAUDE_CODE_ENTRYPOINT'` to `SESSION_EVIDENCE_MARKERS`, inspect `CLAUDECODE` in `collectHarnessMatches` and `inspectedHarnessMarkers`, and ensure `detectHarness` and `diagnoseHarness` agree with `detectSessionHarness`.
   Done when: Passing a live env snapshot containing `CLAUDECODE`, `CLAUDE_CODE_ENTRYPOINT`, and `CLAUDE_CODE_SESSION_ID` detects `claude-code`; each marker alone detects `claude-code`; removing all three yields `generic`; ambient `CLAUDE_CODE_USE_BEDROCK` alone yields `generic`; and `resolveRoleConfig` with `agent: "claude"` returns `agent: "claude-code"`.

2. Add the concrete `claude-code` branch and model-alias mapper in `skills/sdw-run/scripts/harness_adapters.cjs`:
   - Add a deterministic helper `mapClaudeHostModel(model, role)` mapping `claude-opus-*` -> `opus`, `claude-sonnet-*` -> `sonnet`, `claude-haiku-*` -> `haiku`, `claude-fable-*` -> `fable`; pass through already-aliased `opus`, `sonnet`, `haiku`, and `fable`; keep `current` as host-inherited (omit explicit model override in the instruction). Fail closed by throwing an `Error` naming the role, rejected model, and allowed aliases for any unmapped ID (including `opencode-go/*`, `gemini-*`, and unknown `claude-*` strings).
   - In `formatHostNativeDispatch`, add a `claude-code` branch using the mapped Agent `model` alias and omitting effort instructions unless `effort` is explicitly provided as a non-default ranked level (`low`, `medium`, `high`, `xhigh`, `max`).
   Done when: `formatHostNativeDispatch('claude-code', ...)` emits a concrete Claude Agent instruction with the mapped alias, omits effort when absent or `default`, includes effort only when explicitly non-default, and throws before returning an envelope for unmapped model IDs.

3. Update headless `claude -p` dispatch in `skills/sdw-run/scripts/sdw_runner.cjs` and `skills/sdw-run/scripts/harness_adapters.cjs`:
   - Define `CLAUDE_ROLE_MODES` mirroring `AGY_ROLE_MODES` and `DSH_ROLE_MODES`: `judge: 'plan'`, `reviewer: 'plan'`, `retro: 'plan'`, `implement: 'acceptEdits'`, `test: 'acceptEdits'`, `fixer: 'acceptEdits'`, `ship: 'acceptEdits'`, `refine: 'acceptEdits'`.
   - In `buildDispatchArgv` (`sdw_runner.cjs`) and `formatDispatch` (`harness_adapters.cjs`), emit `--permission-mode <mode>` from `CLAUDE_ROLE_MODES`, `--permission-prompts none`, and `--effort <level>` when `effort` is a valid non-default level (`low`, `medium`, `high`, `xhigh`, `max`). Never emit `--dangerously-skip-permissions`.
   - Keep `claude` CLI `--model <id>` passing canonical model IDs verbatim (live Claude Code 2.1.358 accepts canonical IDs on `-p`).
   Done when: Both `buildDispatchArgv` and `formatDispatch` emit the role-appropriate `--permission-mode`, `--permission-prompts none`, and conditional `--effort` while keeping `--model` canonical and never emitting `--dangerously-skip-permissions`.

4. Add the exact `ANTHROPIC_*` allowlist for `claude-code` in `skills/sdw-run/scripts/sdw_runner.cjs`:
   - Extend `ENV_ALLOWLIST_BY_AGENT` with `'claude-code'` containing exact auth, endpoint, and model variable names only (never the `ANTHROPIC_` prefix): `ANTHROPIC_API_KEY`, `ANTHROPIC_AUTH_TOKEN`, `ANTHROPIC_BASE_URL`, `ANTHROPIC_CUSTOM_HEADERS`, `ANTHROPIC_MODEL`, `ANTHROPIC_SMALL_FAST_MODEL`, `ANTHROPIC_DEFAULT_OPUS_MODEL`, `ANTHROPIC_DEFAULT_SONNET_MODEL`, `ANTHROPIC_DEFAULT_HAIKU_MODEL`, `ANTHROPIC_DEFAULT_FABLE_MODEL`.
   Done when: `sanitizedEnv(env, 'claude-code')` (and `'claude'`) preserves exactly those allowlisted keys plus `CLAUDE_*` and `ENV_ALLOWLIST`, strips unrelated `ANTHROPIC_*` keys and foreign harness markers, and non-Claude children (`opencode`, `antigravity`, `dsh`) do not inherit `ANTHROPIC_*` keys.

5. Add Claude model catalog resolution, mixed-profile validation, and documentation in `skills/sdw-config/scripts/sdw_config.cjs`, `skills/sdw-config/scripts/llm_config.cjs`, and `skills/sdw-config/references/llm_config_migration.md`:
   - In `llm_config.cjs`, extend `expectedHarnessForProfile` to return `'claude-code'` for `'claude'` or `profile.startsWith('claude-')`, and extend the single-harness branch of `validateProfileHarnessCompatibility` to reject `opencode-go/*` and `gemini-*` when `normalizedHarness === 'claude-code'` (matching the existing `enableMultiAgent: true` check via `isModelCompatibleWithAgent`).
   - In `sdw_config.cjs` `resolveModelCatalog`, keep `--models <file>` and non-empty `config.availableModels` at highest precedence. When neither is set and the active harness is `'claude-code'`, return a deterministic built-in Claude catalog source (`source: 'claude-aliases'`) recognizing the host aliases (`opus`, `sonnet`, `haiku`, `fable`) and configured `ANTHROPIC_*MODEL` env model IDs (without printing values), or matching canonical `claude-(opus|sonnet|haiku|fable)-*` IDs only when validating against the `claude-aliases` source — never shelling out to a nonexistent `claude models` CLI subcommand and never altering `opencode models` / `agy models` ordering for other harnesses.
   - Update `skills/sdw-config/references/llm_config_migration.md` to document the Claude catalog source, alias mapping, a validated `claude` profile example, and that `AGENTS.md` §5.6 auto-selection is out of scope (no edits to `.sdw/config.json`).
   Done when: `sdw-config check` validates a `claude` profile cleanly under `claude-code` without requiring `availableModels`, fails closed on mixed `agent: "claude"` with `opencode-go/*` or `gemini-*`, and `llm_config_migration.md` documents the Claude profile and catalog.

6. Add nested durable regression tests and run live smoke checks:
   - Add nested `await t.test(...)` blocks inside existing top-level tests in `tests/sdw_harness_adapters.test.cjs`, `tests/sdw_run_dispatch.test.cjs`, and `tests/sdw_config.test.cjs` (zero new `tests/*.test.cjs` files, zero new top-level `test()` calls).
   - Update the two existing `00515 AC11` tests (`tests/sdw_harness_adapters.test.cjs` and `tests/sdw_run_dispatch.test.cjs`) that previously used `claude-code` as a generic-fallback fixture to compare against an unadapted host (`cursor`) while asserting the new concrete `claude-code` behavior.
   - During implementation verification, run a live smoke check confirming a mapped Claude host-subagent Agent call succeeds and a headless `claude -p --permission-mode acceptEdits --permission-prompts none` smoke test confirms `implement` writes a file in a temp directory.
   Done when: Targeted tests pass, `conformance_tests.cjs audit --check` stays at `87` files / `1938` top-level `test()` calls, and live smoke checks succeed (or any external-credential block is documented transparently).

Exact files and symbols:
- `skills/sdw-config/scripts/llm_config.cjs` (`normalizeAgentName`, `SESSION_MARKERS_BY_ADAPTER`, `detectSessionHarness`, `resolveRoleConfig`, `expectedHarnessForProfile`, `validateProfileHarnessCompatibility`, `isModelCompatibleWithAgent`)
- `skills/sdw-config/scripts/sdw_config.cjs` (`detectActiveHarnessForCatalog`, `resolveModelCatalog`, `cmdCheck`)
- `skills/sdw-config/references/llm_config_migration.md` (Claude profile, catalog source, and alias documentation)
- `skills/sdw-run/scripts/harness_adapters.cjs` (`ADAPTER_REGISTRY`, `SESSION_EVIDENCE_MARKERS`, `CLAUDE_ROLE_MODES`, `collectHarnessMatches`, `inspectedHarnessMarkers`, `detectHarness`, `diagnoseHarness`, `mapClaudeHostModel`, `formatDispatch`, `formatHostNativeDispatch`)
- `skills/sdw-run/scripts/sdw_runner.cjs` (`CLAUDE_ROLE_MODES`, `ENV_ALLOWLIST_BY_AGENT`, `sanitizedEnv`, `buildDispatchArgv`)
- `tests/sdw_harness_adapters.test.cjs` (nested subtests + `00515 AC11` fallback fixture update)
- `tests/sdw_run_dispatch.test.cjs` (nested subtests + `00515 AC11` fallback fixture update)
- `tests/sdw_config.test.cjs` (nested subtests for `claude-code` detection, canonical `resolveRoleConfig` ID, catalog source, and mixed-profile rejection)

### Acceptance Criteria

- AC1: When `detectHarness`, `diagnoseHarness`, or `detectSessionHarness` inspects an environment snapshot containing `CLAUDECODE`, `CLAUDE_CODE_ENTRYPOINT`, or `CLAUDE_CODE_SESSION_ID`, the system shall detect `claude-code` from each marker independently and return `generic` when all session markers are removed in `skills/sdw-config/scripts/llm_config.cjs` and `skills/sdw-run/scripts/harness_adapters.cjs`.
- AC2: When `formatHostNativeDispatch` builds a host-subagent dispatch for `claude-code`, the system shall map `claude-opus-*` to `opus`, `claude-sonnet-*` to `sonnet`, `claude-haiku-*` to `haiku`, and `claude-fable-*` to `fable`, pass existing aliases verbatim, omit model override for `current`, omit effort unless explicitly configured to a non-default ranked value, and fail closed before reaching the host for any unmapped model ID in `skills/sdw-run/scripts/harness_adapters.cjs`.
- AC3: When `buildDispatchArgv` or `formatDispatch` emits a headless `claude -p` command, the system shall pass `--effort <level>` for valid non-default efforts, `--permission-mode` per role (`judge`/`reviewer`/`retro`: `plan`; `implement`/`test`/`fixer`/`ship`/`refine`: `acceptEdits`), and `--permission-prompts none`, while keeping canonical `--model` IDs and never emitting `--dangerously-skip-permissions` in `skills/sdw-run/scripts/sdw_runner.cjs` and `skills/sdw-run/scripts/harness_adapters.cjs`.
- AC4: When `sanitizedEnv` constructs the child environment for `claude-code` (or alias `claude`), the system shall include only the exact allowlist of `ANTHROPIC_*` auth, endpoint, and model variables in `ENV_ALLOWLIST_BY_AGENT` alongside `CLAUDE_*` and `ENV_ALLOWLIST`, excluding unrelated `ANTHROPIC_*` keys and foreign harness markers without logging variable values in `skills/sdw-run/scripts/sdw_runner.cjs`.
- AC5: When `resolveRoleConfig` resolves `agent: "claude"` or `sdw-config check` validates a Claude profile under `claude-code`, the system shall return canonical `claude-code`, validate against the Claude alias catalog source without invoking `claude models`, reject `opencode-go/*` and `gemini-*`, and document the profile in `skills/sdw-config/references/llm_config_migration.md`.
- AC6: When adding or updating regression tests for `claude-code`, the system shall keep all new tests nested inside existing top-level tests in `tests/sdw_harness_adapters.test.cjs`, `tests/sdw_run_dispatch.test.cjs`, and `tests/sdw_config.test.cjs` so `conformance_tests.cjs audit --check` remains within the corpus ceiling (`87` files / `1938` top-level `test()` calls, ceiling `100` / `1938`) and leave `opencode`, `antigravity`, `dsh`, and `.sdw/config.json` unchanged.

## Invariants & Edge Cases

- Producers: `SESSION_MARKERS_BY_ADAPTER` / `detectSessionHarness` in `skills/sdw-config/scripts/llm_config.cjs` and `SESSION_EVIDENCE_MARKERS` / `collectHarnessMatches` in `skills/sdw-run/scripts/harness_adapters.cjs` remain synchronized so `detectHarness` and `diagnoseHarness` never disagree on `CLAUDECODE`, `CLAUDE_CODE_ENTRYPOINT`, or `CLAUDE_CODE_SESSION_ID`. (AC1)
- Consumers: `implementation_runner.cjs`, `score_evaluator.cjs`, and `review_evaluator.cjs` call `formatHostNativeDispatch` directly; returning the mapped alias (or throwing before dispatch on unmapped IDs) protects every role without changing those callers. (AC2)
- Ordering keys: `resolveModelCatalog` precedence stays strictly `--models <file>` > non-empty `config.availableModels` > active-harness catalog (`claude-aliases` for `claude-code`; `agy models` then `opencode models` for `antigravity`; `opencode models` then `agy models` otherwise). (AC5)
- Legacy data: `CLAUDE_CODE` and `CLAUDE_PROJECT_DIR` remain recognized as session markers for existing fixtures and tests, and config input `agent: "claude"` remains accepted by `CANONICAL_AGENTS` and config schema enums while normalizing to `"claude-code"` in `resolveRoleConfig`. (AC1, AC5)
- Cross-harness isolation: `opencode`, `antigravity`, and `dsh` adapters, dispatch flags, catalog command order, and child env allowlists remain unchanged; non-Claude children never receive `ANTHROPIC_*` allowlist entries. (AC3, AC4, AC6)
- Security and secret hygiene: child env allowlist uses exact key names (never an `ANTHROPIC_` prefix); tests assert key presence or `undefined` only and never print or log secret values. (AC4, AC6)
- Effort omission and non-default forwarding: `effort: undefined`, `null`, or `'default'` emits no `--effort` flag on `claude -p` and no effort instruction on Claude host-subagent calls; explicit `low`, `medium`, `high`, `xhigh`, or `max` forwards to both. (AC2, AC3)
- Permission safety: headless `claude -p` never emits `--dangerously-skip-permissions` and always pairs per-role `--permission-mode` with `--permission-prompts none`. (AC3)

### Negative scenarios

- Removing `CLAUDECODE`, `CLAUDE_CODE_ENTRYPOINT`, and `CLAUDE_CODE_SESSION_ID` from a live env snapshot (with no legacy `CLAUDE_CODE`/`CLAUDE_PROJECT_DIR`) must detect `generic`, and setting only ambient `CLAUDE_CODE_USE_BEDROCK=1` or `ANTHROPIC_API_KEY` must also detect `generic`. (AC1)
- Calling `formatHostNativeDispatch('claude-code', { role: 'implement', model: 'claude-unknown-9', effort: 'high' })`, `model: 'opencode-go/beam-contributor'`, or `model: 'gemini-helium-medium'` must throw fail-closed naming the role, rejected model, and allowed aliases (`opus`, `sonnet`, `haiku`, `fable`). (AC2)
- Calling `buildDispatchArgv` or `formatDispatch` for `claude-code` with `effort: 'default'` or omitted effort must not emit `--effort`, and no role may ever emit `--dangerously-skip-permissions`. (AC3)
- Passing `ANTHROPIC_UNRELATED_SECRET` alongside `ANTHROPIC_API_KEY` to `sanitizedEnv(env, 'claude-code')` must retain `ANTHROPIC_API_KEY` and strip `ANTHROPIC_UNRELATED_SECRET` as well as foreign `OPENCODE_*`, `ANTIGRAVITY_*`, and `DSH_*` variables; calling `sanitizedEnv(env, 'opencode')`, `sanitizedEnv(env, 'antigravity')`, or `sanitizedEnv(env, 'dsh')` must strip all `ANTHROPIC_*` variables. (AC4)
- Running `sdw-config check` on a config with `agent: "claude"` and `model: "opencode-go/beam-contributor"` (or `gemini-helium-medium`) under `claude-code` must fail closed in `llm_profile_harness`, and `resolveModelCatalog` under `claude-code` must never execute `claude models`. (AC5)
- Adding tests as new top-level `test()` calls or new `tests/*.test.cjs` files would breach the `00434` corpus ceiling (`1938` `test()` calls); all new assertions must stay nested inside existing `await t.test(...)` blocks. (AC6)

### Validation commands

- `node --test tests/sdw_harness_adapters.test.cjs tests/sdw_run_dispatch.test.cjs tests/sdw_config.test.cjs`
- `node skills/sdw-run/scripts/conformance_tests.cjs audit --check`
- `node skills/sdw-config/scripts/sdw_config.cjs check`
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00571-us-571-feat-sdw-run-sdw-config-fully-ad.md`
- `node skills/sdw-rules/scripts/sdw_rules.cjs audit-spec .sdw/specs/00571-us-571-feat-sdw-run-sdw-config-fully-ad.md`

## Memory Reconciliation

- Consulted: `node skills/sdw-memory/scripts/sdw_memory.cjs query "00571 claude-code claude harness sdw_runner harness_adapters llmConfig" --backend auto` (returned 5 hints: `surgical-diff-hygiene`, constitution `area-general.md`, and `00124` history; `spec-memo: 0 hints`).
- Fixed by this spec: n/a because this is the authoring specification only; no production code, tests, or `.sdw/config.json` were modified.
- Not fixed: `AGENTS.md` §5.6 automatic `claude` profile selection and any edits to user profiles in `.sdw/config.json` remain explicitly out of scope per issue non-goals and task instructions.
