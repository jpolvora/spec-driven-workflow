---
id: "536"
slug: 00536-us-536-feat-sdw-run-sdw-config-adapt-ds
title: "feat(sdw-run,sdw-config): adapt dsh CLI dispatch for per-role model, effort, and opencode-go provider selection"
source: github
sourceIssue: 536
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/536
priority: mid
type: feature
status: awaiting-approval
specDate: 2026-12-29
---
# feat(sdw-run,sdw-config): adapt dsh CLI dispatch for per-role model, effort, and opencode-go provider selection

**Priority:** mid

**Goal:** Enable per-role `agent: "dsh"` (DeepSeek Harness) dispatch in `.sdw/config.json` with full provider, model, reasoning effort, permission-mode, and `opencode-go` authentication support, matching the capabilities of `opencode` and `antigravity` role agents.

**Why:** `.sdw/config.schema.json`, `harness_adapters.cjs`, and `sdw_runner.cjs` already register `dsh` (`deepseek-harness`) as a canonical agent and binary, but today `dsh` dispatch emits a bare `dsh headless "<prompt>"` command that drops `model`, `effort`, and `role` permissions. In addition, `llm_config.cjs` rejects `opencode-go/*` models for any agent other than `opencode`, and `sdw_runner.cjs` strips `OPENCODE_API_KEY` from `dsh` child environments while `dsh headless` disables its managed credential store by default. Because `dsh` (verified on `0.2.2-rc.5`) has no `--model` or `--effort` CLI flags and configures model selection through `--patch <file>` overlays targeting `@deepseek-ai/dsh-agent-default-model` (`provider`, `model`, `reasoningEffort`), SDW must adapt `dsh` dispatch to generate and clean up a per-dispatch YAML patch overlay and pass the required headless flags and provider auth.

**User-visible change:** Setting a role's `agent` to `"dsh"` with a `provider/model` ID (such as `opencode-go/deepseek-v4.1-flash` or `opencode-go/beam-contributor`) and optional `effort` passes `sdw-config check` and dispatches `dsh headless` with a generated `--patch` overlay, role-appropriate `--permission-mode`, `--approval-policy never`, and working `opencode-go` / saved-credential authentication.

**Scope:**
- Allow `opencode-go/*` models for `dsh` in `isModelCompatibleWithAgent` and `validateProfileHarnessCompatibility` in `skills/sdw-config/scripts/llm_config.cjs`.
- Adapt `buildDispatchArgv` and `dispatchEnvelope` in `skills/sdw-run/scripts/sdw_runner.cjs` (and `formatDispatch` in `skills/sdw-run/scripts/harness_adapters.cjs`) to configure `dsh headless` model, provider, reasoning effort, provider route activation, and saved-credential restoration via a `--patch <file>` YAML overlay.
- Parse canonical `provider/model` IDs for `dsh` by splitting on the first `/` into `agent-default-model.config.provider` and `agent-default-model.config.model` (stripping any `#effort` suffix), and map non-`"default"` SDW `effort` (`low`, `medium`, `high`, `xhigh`, `max`) to `agent-default-model.config.reasoningEffort`.
- Restore `dsh` saved credentials in headless mode (`credentials`, `authorization`, `deepseek-account` disabled: `false` as needed) and allow provider API-key env vars (`OPENCODE_API_KEY`, `OPENCODE_GO_API_KEY`, `DEEPSEEK_API_KEY`) in `sanitizedEnv` for `dsh` without leaking foreign session markers (`OPENCODE_SESSION_ID`, `OPENCODE_RUN`).
- Pass non-interactive `--approval-policy never` and role-appropriate `--permission-mode` (`read-only` for `judge`/`reviewer`; `workspace-write` for `implement`/`test`/`fixer`) to `dsh headless`.
- Clean up ephemeral per-dispatch `dsh` patch files after `sdw_runner.cjs` settles so no stray files remain in the working tree or runner directory.
- Add unit tests covering config validation, patch YAML generation, argv construction, env sanitization, and cleanup.

**Out of scope:**
- Changing `dsh` itself or installing `dsh` profiles/plugins automatically.
- Adding a built-in `dsh` profile preset to `.sdw/config.json` (consumers define custom profiles or per-role `llmConfig` entries).
- Changing `dsh` host-native subagent dispatch (`formatHostNativeDispatch` continues using the generic host-native fallback when `dsh` is the host).
- Modifying `opencode`, `antigravity`, `claude-code`, `cursor`, or `muse` CLI dispatch behavior.

**Human-owned decisions:**
- Model and effort selection for `dsh` uses `dsh`'s native `--patch <file>` overlay targeting `agent-default-model` (`provider`, `model`, `reasoningEffort`) because `dsh headless` exposes no `--model` or `--effort` CLI flags.
- Canonical SDW `provider/model` IDs (e.g. `opencode-go/deepseek-v4.1-flash`) map directly to `provider: opencode-go` and `model: deepseek-v4.1-flash`; when `model` is `"current"` or omitted, no `agent-default-model` override is emitted and `dsh` uses its profile default.
- For `opencode-go` (and other pi-ai catalog providers), the overlay enables `llm-pi-ai.config.providers.<provider>: {}` and re-enables `credentials` (`disabled: false`) so `dsh headless` honors both saved `$DSH_HOME/.credentials.yaml` auth and `OPENCODE_API_KEY` env fallback.
- Foreign harness session variables (`OPENCODE_SESSION_ID`, `OPENCODE_RUN`, `ANTIGRAVITY_*`, `AGY_*`) remain strictly stripped from `dsh` child environments per Spec 00515 AC8.

## Implementation Plan

### Prior Work Sweep
- `skills/sdw-run/scripts/harness_adapters.cjs`: `ADAPTER_REGISTRY` already lists `{ id: 'dsh', aliases: ['deepseek-harness'], envPrefixes: [] }`, and `collectHarnessMatches` detects `DSH_USER_AGENT_SUFFIX`, `DSH_HOME`, and `~/.dsh/profiles`. However, `formatDispatch` line 444 returns `dsh headless "${escapedPromptText}"` and ignores `model`, `effort`, and `llmRole`.
- `skills/sdw-run/scripts/sdw_runner.cjs`: `AGENT_BINARIES` already maps `dsh: 'dsh'` and `ENV_PREFIXES_BY_AGENT` maps `dsh: ['DSH_']`. However, `buildDispatchArgv` line 838 returns `{ binary: 'dsh', argv: ['headless', promptText] }` without model/effort/permission flags, and `sanitizedEnv` drops `OPENCODE_API_KEY` / `DEEPSEEK_API_KEY`.
- `skills/sdw-config/scripts/llm_config.cjs`: `CANONICAL_AGENTS` already includes `'dsh'` and `normalizeAgentName` maps `'deepseek-harness'` to `'dsh'`. However, `isModelCompatibleWithAgent` (line 100) and `validateProfileHarnessCompatibility` (line 472) both reject `opencode-go/*` whenever `agent !== 'opencode'`.
- `.sdw/config.schema.json` and `skills/sdw-config/references/config.schema.json`: already accept `"dsh"` in per-role `agent` enums and `"dsh"` / `"deepseek-harness"` in `harness.adapter`.
- Verified `dsh` CLI (`0.2.2-rc.5`): `dsh headless --help` accepts `--json`, `--session-id`, `--permission-mode <preset>`, `--approval-policy <ask|never>`, `--add-dir <path>`, and launcher option `--patch <path>` (repeatable). `dsh headless --dump-config` confirms `agent-default-model` (`@deepseek-ai/dsh-agent-default-model`) schema `{ provider, model, reasoningEffort }`, `llm-pi-ai` built-in provider `'opencode-go': { env: ['OPENCODE_API_KEY'] }`, and `credentials` (`@deepseek-ai/dsh-credentials-local`) set to `disabled: true` in the shipped headless profile.

### Files & Symbols
- `skills/sdw-config/scripts/llm_config.cjs`: update `isModelCompatibleWithAgent` and `validateProfileHarnessCompatibility` so `opencode-go/*` models are valid for both `opencode` and `dsh` agents (while slashless `gemini-*` models remain restricted to `antigravity`).
- `skills/sdw-run/scripts/harness_adapters.cjs`: add `DSH_ROLE_MODES` (`judge`/`reviewer` -> `read-only`; `implement`/`test`/`fixer` -> `workspace-write`), a deterministic helper `buildDshPatchYaml({ model, effort })` / `parseDshModelRef(model)`, and update `case 'dsh'` in `formatDispatch` to include `--patch <patchPath>` (when provided or parameterized), `--permission-mode`, and `--approval-policy never`.
- `skills/sdw-run/scripts/sdw_runner.cjs`:
  - Add `ENV_ALLOWLIST_BY_AGENT` (or explicit per-agent API-key allowlist) for `dsh` permitting `OPENCODE_API_KEY`, `OPENCODE_GO_API_KEY`, and `DEEPSEEK_API_KEY` without matching `OPENCODE_SESSION_ID` or `OPENCODE_RUN`.
  - Update `buildDispatchArgv` `case 'dsh'` to accept `patchFile` and emit `['--profile', 'headless', ...patchArgs, ...permissionArgs, '--approval-policy', 'never', promptText]` (launcher flag `--patch <file>` after `--profile headless` and before headless app flags, verified on `dsh 0.2.2-rc.5` where putting `--patch` before `headless` fails).
  - In `dispatchEnvelope`, materialize the ephemeral patch YAML under `{stateDir}/runner/{dispatchId}.dsh-patch.yml` (or temp dir when no `stateDir` is writable) before spawning `dsh`, and unlink it when the dispatch attempt/envelope settles.
- `tests/sdw_harness_adapters.test.cjs`, `tests/sdw_profile_harness_validation.test.cjs`, `tests/sdw_run_dispatch.test.cjs`, `tests/sdw_config.test.cjs`: add tests for `dsh` + `opencode-go/*` validation, patch YAML generation, argv flags, env isolation, and patch file cleanup.

### Design Intent
- **Model & provider patch format:**
  When `model` is a `provider/model` string (e.g. `opencode-go/deepseek-v4.1-flash`), split on the first `/` into `provider = "opencode-go"` and `modelId = "deepseek-v4.1-flash"` (stripping any `#effort` suffix). Emit a YAML array for `dsh --patch`:
  ```yaml
  - id: agent-default-model
    name: "@deepseek-ai/dsh-agent-default-model"
    config:
      provider: opencode-go
      model: deepseek-v4.1-flash
      reasoningEffort: high
  - id: llm-pi-ai
    name: "@deepseek-ai/dsh-llm-pi-ai"
    config:
      providers:
        opencode-go: {}
  - id: credentials
    disabled: false
  ```
  - Omit `reasoningEffort` when `effort` is absent or `"default"`.
  - When `provider` is `deepseek-account`, also include `- id: authorization` / `disabled: false` and `- id: deepseek-account` / `disabled: false`.
  - When `provider` is `deepseek-official` or `deepseek-account`, omit the `llm-pi-ai` block (those are native DeepSeek adapters, not `pi-ai` routes).
  - When `model` is slashless (no `/`) and not `"current"`, set only `agent-default-model.config.model` (plus `reasoningEffort` if present) without overriding `provider`.
  - When `model` is `"current"` or omitted, omit `agent-default-model` and `llm-pi-ai` overrides (only restore `credentials: disabled: false` when needed or omit `--patch` if no overrides apply).
- **Zero runtime dependencies:** serialize the small fixed YAML patch structure directly with safe YAML string quoting in CommonJS (no YAML npm dependency).
- **Clean lifecycle:** write the patch file outside the tracked repo tree (`{stateDir}/runner/{dispatchId}.dsh-patch.yml`) and remove it on completion, timeout, or error so `git status` stays clean.

### Steps
1. **Update model/agent compatibility in `llm_config.cjs`.**
   Allow `opencode-go/*` models on `dsh` in `isModelCompatibleWithAgent` and `validateProfileHarnessCompatibility` while keeping `gemini-*` restricted to `antigravity` and rejecting `opencode-go/*` on unrelated agents.
   - Done when: `sdw-config check` passes for a multi-agent profile with `{ agent: "dsh", model: "opencode-go/deepseek-v4.1-flash", effort: "high" }`.
2. **Add `dsh` patch builder and dispatch formatting in `harness_adapters.cjs`.**
   Implement `parseDshModelRef` and `buildDshPatchYaml` (pure functions, safe YAML quoting, zero external deps) and update `formatDispatch` `case 'dsh'` with `--patch`, role-based `--permission-mode`, and `--approval-policy never`.
   - Done when: `formatDispatch('dsh', ...)` emits the expected command shape and `buildDshPatchYaml` produces valid YAML verified against `dsh headless --patch <file> --dump-config`.
3. **Wire ephemeral patch lifecycle, argv, and env allowlist in `sdw_runner.cjs`.**
   Update `sanitizedEnv` for `dsh` API keys without leaking foreign session vars, update `buildDispatchArgv` `case 'dsh'`, and create/clean up the per-dispatch patch YAML in `dispatchEnvelope`.
   - Done when: `sdw_runner.cjs dispatch --agent dsh --model opencode-go/deepseek-v4.1-flash --effort high ...` spawns `dsh` with `--patch <file>`, `--permission-mode`, `--approval-policy never`, and cleans up the patch file on exit.
4. **Add unit tests and verify.**
   Cover config validation, YAML generation, argv construction, env sanitization, and cleanup across `tests/sdw_config.test.cjs`, `tests/sdw_harness_adapters.test.cjs`, `tests/sdw_profile_harness_validation.test.cjs`, and `tests/sdw_run_dispatch.test.cjs`, then run `npm test`.
   - Done when: all new and existing tests pass with exit code `0`.

### Acceptance Criteria (EARS)
- AC1: When `enableMultiAgent` is true and a role configures `agent: "dsh"` (or `"deepseek-harness"`) with an `opencode-go/*` model, the system shall accept the configuration in `isModelCompatibleWithAgent`, `validateProfileHarnessCompatibility`, and `sdw-config check`.
- AC2: When `sdw_runner.cjs dispatch` runs a role with `agent: "dsh"` and a `provider/model` ID (e.g. `opencode-go/deepseek-v4.1-flash`), the system shall generate a temporary `--patch` YAML file setting `agent-default-model.config.provider` to the provider segment and `agent-default-model.config.model` to the model segment (stripping any `#effort` suffix).
- AC3: When a `dsh` role specifies a ranked `effort` (`low`, `medium`, `high`, `xhigh`, `max`), the system shall set `agent-default-model.config.reasoningEffort` to the effective effort in the generated `--patch` YAML; when `effort` is absent or `"default"`, the system shall omit `reasoningEffort`.
- AC4: When a `dsh` role targets a pi-ai provider such as `opencode-go`, the system shall include `llm-pi-ai.config.providers.<provider>: {}` and `credentials` (`disabled: false`) in the generated `--patch` YAML so `dsh headless` activates the provider route and saved credentials.
- AC5: When `sdw_runner.cjs` spawns `dsh headless`, the system shall pass `--approval-policy never` and role-appropriate `--permission-mode` (`read-only` for `judge` and `reviewer`; `workspace-write` for `implement`, `test`, and `fixer`).
- AC6: When `sdw_runner.cjs` builds the sanitized environment for a `dsh` child process, the system shall forward `DSH_*` plus provider API-key variables (`OPENCODE_API_KEY`, `OPENCODE_GO_API_KEY`, `DEEPSEEK_API_KEY`) while excluding foreign harness session markers (`OPENCODE_SESSION_ID`, `OPENCODE_RUN`, `ANTIGRAVITY_*`, `AGY_*`).
- AC7: When a `dsh` dispatch completes, fails, or times out, the system shall remove the ephemeral per-dispatch patch YAML file so no stray patch files remain.

### Invariants & Edge Cases
- INV1: Existing `opencode`, `antigravity`, `claude-code`, `cursor`, and `muse` dispatch argv, env sanitization, and compatibility rules remain unchanged. (AC1, AC6)
- INV2: `model: "current"` or omitted model for `dsh` emits no `agent-default-model` override so `dsh` uses its configured profile default. (AC2)
- INV3: Generated YAML patch values are safely quoted/escaped so special characters in model or provider strings cannot inject arbitrary YAML keys or `!!js` tags. (AC2, AC3, AC4)
- INV4: Zero runtime npm dependencies are added; patch serialization uses Node.js 22.20+ standard library only. (AC2, AC3, AC4)
- INV5: Slashless `gemini-*` models remain rejected for `dsh` (and all non-`antigravity` agents). (AC1)

### Negative scenarios
- NS1: A role with `agent: "dsh"` and `model: "gemini-helium-medium"` fails validation in `isModelCompatibleWithAgent` and `sdw-config check` naming role, agent, and model. (AC1, INV5)
- NS2: A `dsh` child spawned from an `opencode` host receives `OPENCODE_API_KEY` (when set) and `DSH_*`, but never receives `OPENCODE_SESSION_ID` or `OPENCODE_RUN`. (AC6)
- NS3: If the `dsh` subprocess fails with a non-zero exit code or times out, the ephemeral `{dispatchId}.dsh-patch.yml` file is still removed during settlement. (AC7)
- NS4: A model value containing YAML control characters or `!!js` does not produce an executable YAML tag in the generated patch file. (AC2, AC3, AC4, INV3)

### Validation commands
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00536-us-536-feat-sdw-run-sdw-config-adapt-ds.md`
- `node --test tests/sdw_config.test.cjs tests/sdw_harness_adapters.test.cjs tests/sdw_profile_harness_validation.test.cjs tests/sdw_run_dispatch.test.cjs`
- `node skills/sdw-run/scripts/conformance_tests.cjs audit --check --root .`
- `npm test`

## Memory Reconciliation

- Consulted: `sdw-memory query "dsh deepseek-harness sdw_runner opencode-go provider" --backend auto` (constitution + history + traps; `spec-memo` skipped because `memo` CLI is absent from non-interactive `PATH`); no existing trap conflicts with `dsh --patch` YAML dispatch or `opencode-go/*` compatibility.
- Fixed by this spec: n/a because no consulted trap is recorded for this change.
- Not fixed: n/a because no consulted trap is recorded for this change.
