---
id: "573"
slug: 00573-us-573-refactor-sdw-run-sdw-config-abst
title: "refactor(sdw-run,sdw-config): abstract agent runners behind pluggable base-class interface, one implementation per agent CLI"
source: github
sourceIssue: 573
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/573
type: feature
status: implemented
specDate: 2026-12-31
---
# refactor(sdw-run,sdw-config): abstract agent runners behind pluggable base-class interface, one implementation per agent CLI

Goal: Replace the duplicated per-agent lookup tables and `switch`/`if-else` dispatch chains across `sdw-run` and `sdw-config` with one pluggable `SdwRunnerBase` contract, one explicit leaf registry (`registry.cjs`) with a `createRunner(agentId, config)` factory, and one concrete implementation file per agent CLI.

Why: Per-role agent resolution already exists in `llm_config.cjs`, yet every downstream surface (`harness_adapters.cjs`, `sdw_runner.cjs`, `llm_config.cjs`, `sdw_config.cjs`) carries its own copy of canonical agent lists, alias maps, role-mode tables, env allowlists, session markers, model-compatibility rules, and CLI command switches. Adding or updating a harness (such as `00536` `dsh` or `00571` `claude-code`) forces lockstep edits across four files and already caused command-shape drift between `formatDispatch` and `buildDispatchArgv`.

User-visible change: External CLI flags, `.sdw/config.json` schema/semantics, dispatched commands, host-native subagent blocks, child-env sanitization, and `sdw-config check` outcomes remain byte-identical for all eight current agents (`antigravity`, `dsh`, `claude-code`, `cursor-sdk`, `cursor`, `opencode`, `muse`, `generic`), including all `00571` `claude-code` behaviors. Adding a future agent becomes a single concrete runner file plus one registry registration instead of multi-file switch edits, and `GLOSSARY.md`, `config_spec.md`, and `orchestrator_protocol.md` settle the runner/adapter/harness vocabulary.

Scope: Inventory all per-agent tables and branches across `sdw-run` and `sdw-config`; introduce leaf modules under `skills/sdw-run/scripts/runners/` (`base_runner.cjs`, `registry.cjs`, and concrete runner files for OpenCode, Antigravity, dsh, Claude Code, Cursor, Muse, and instruction-only `cursor-sdk`/`generic`); refactor `harness_adapters.cjs`, `sdw_runner.cjs`, `llm_config.cjs`, and `sdw_config.cjs` to consume the registry exclusively; add durable contract, pluggability, and no-duplication tests inside existing product suites without exceeding the `00434` corpus ceiling; synchronize reference docs and `GLOSSARY.md`.

Out of scope: New agent CLIs, new built-in profiles, workspace configuration schema edits, dynamic filesystem or npm plugin discovery, and TypeScript transpilation.

Human-owned decisions: Confirm the six settled design defaults recorded in `## Assumptions & Open Questions` (single `SdwRunnerBase` with capability flags, `buildArgv` with `nonInteractive` flag as single command source, leaf `skills/sdw-run/scripts/runners/` layering, retaining `harness_adapters.cjs` as a zero-duplication facade, class-per-agent layout justified by eight concrete runners, and JSDoc typedefs), and confirm single-spec execution under the repository's `.sdw/config.json` DAG cap (`7` units / `5` files per unit) versus splitting if targeting the `5`-unit / `3`-file default cap.

### Design Intent

Consolidate all per-agent metadata, command formatting, child-environment filtering, model-compatibility checks, and host-native subagent rendering behind one explicit leaf runner package (`skills/sdw-run/scripts/runners/`) so every cross-skill consumer reads a single authoritative source with zero runtime dependencies and zero behavioral drift for existing agents.

## Implementation Plan

### Prior Work Sweep

Verified directly against `develop` at `d5d98ca3` (immediately after PR #574 / spec `00571` landed):

- **`skills/sdw-run/scripts/harness_adapters.cjs`:** Owns `ADAPTER_REGISTRY` (8 entries in precedence order: `antigravity`, `dsh`, `claude-code`, `cursor-sdk`, `cursor`, `opencode`, `muse`, `generic`), `CANONICAL_ADAPTERS`, `ADAPTER_ALIASES`, `VALID_ADAPTERS`, `AGY_ROLE_MODES`, `DSH_ROLE_MODES`, `CLAUDE_ROLE_MODES`, `CLAUDE_HOST_ALIASES`, `AGY_SESSION_ENV_VARS`, `SESSION_EVIDENCE_MARKERS`, `AGY_VALID_EFFORTS`, `AGY_EFFORT_SUFFIX_RE`; per-agent logic in `collectHarnessMatches()`, `inspectedHarnessMarkers()`, `formatDispatch()` (8-branch switch), `formatHostNativeDispatch()` (`opencode`/`antigravity`/`claude-code`/`generic`/fallback), `formatConfirmation()` (`antigravity` `ask_question` vs `readline`), `parseDshModelRef()`, `buildDshPatchYaml()`, `mapClaudeHostModel()`, `configuredClaudeEffort()`, `claudeEffortFlag()`; shared runner-agnostic helpers (`resolveEffectiveEffort()`, `encodeModelReference()`, `resolveDispatchModel()`, `taskRoleToLlmRole()`, `followUpRootFlag()`, `escapeDoubleQuotedShell()`).
- **`skills/sdw-run/scripts/sdw_runner.cjs`:** Duplicates `AGENT_BINARIES`, `NO_CLI_AGENTS`, `AGY_ROLE_MODES`, `DSH_ROLE_MODES`, `CLAUDE_ROLE_MODES`, `ENV_PREFIXES`, `ENV_PREFIXES_BY_AGENT`, `ENV_EXCLUDE_PREFIXES_BY_AGENT`, `ENV_ALLOWLIST_BY_AGENT` (`dsh` 3 keys from `00536`; `claude-code` 10 exact `ANTHROPIC_*` keys from `00571`); per-agent logic in `normalizeAgent()`, `agentBinaryFor()`, `sanitizedEnv()`, `buildDispatchArgv()` (6-branch switch; emits `opencode run --auto` whereas `formatDispatch` emits `opencode run`, both pinned by `tests/sdw_run_dispatch.test.cjs:6279-6294`), and inline `dsh` suffix effort + `--patch` YAML temp-file lifecycle inside `dispatchEnvelope()`. Generic execution machinery (`runPreflight()`, `probeRunnable()`, `runWatchdogDispatch()`, `runSingleDispatchAttempt()`, `reapProcessGroup()`, `classifyDispatchOutcome()`, `reconcileRunnerRecords()`, `getRunnerStatus()`, `writeNativeDispatchRecord()`, `closeNativeDispatchRecord()`, `buildDispatchCommand()`) stays untouched.
- **`skills/sdw-config/scripts/llm_config.cjs`:** Duplicates `CANONICAL_AGENTS`, `normalizeAgentName()`, `normalizeHarnessName()`, `SESSION_MARKERS_BY_ADAPTER`; repeats `opencode-go/*` and slashless `gemini-*` compatibility checks in both `isModelCompatibleWithAgent()` and `validateProfileHarnessCompatibility()` (multi-agent and single-harness branches), plus `expectedHarnessForProfile()`.
- **`skills/sdw-config/scripts/sdw_config.cjs`:** Duplicates fallback arrays for `VALID_LLM_AGENTS` and `HARNESS_ADAPTERS`, duplicates `antigravity` session env fallback in `detectActiveHarnessForCatalog()`, and hardcodes `claude-code` `claude-aliases` catalog (4 aliases + 6 `ANTHROPIC_*MODEL` env keys + `/^claude-(opus|sonnet|haiku|fable)-[^\s]+$/i` matcher from `00571`) plus `antigravity`/`opencode` CLI catalog candidate order in `resolveModelCatalog()` and `cmdCheck()`.
- **Cross-skill consumers (read-only verified via `git grep`, no switch edits required once `harness_adapters.cjs` and `sdw_runner.cjs` act as facades):**
  - `skills/sdw-run/scripts/sdw_run.cjs`: calls `harnessAdapters.resolveCanonicalAdapter`, `detectHarness`, `encodeModelReference`, `resolveDispatchModel`, `formatDispatch`, and `sdwRunner.*`.
  - `skills/sdw-run/scripts/implementation_runner.cjs`: calls `sdwRunner.normalizeAgent`, `buildDispatchCommand`, `resolveRunnerConfig`, and `harnessAdapters.formatHostNativeDispatch` (note `00571` explicit-effort guard for `claude-code` stays aligned via runner descriptor/helper).
  - `skills/sdw-run/scripts/review_evaluator.cjs` & `skills/sdw-run/scripts/score_evaluator.cjs`: call `harnessAdapters.followUpRootFlag`, `resolveEffectiveEffort`, `formatHostNativeDispatch`, and `sdwRunner.buildDispatchCommand`, `resolveRunnerConfig`.
  - `skills/sdw-run/scripts/review_runner.cjs`, `skills/sdw-batch/scripts/sdw_batch.cjs`, `skills/sdw-yolo/scripts/sdw_yolo.cjs`: consume `sdw_runner.cjs`.
  - `skills/sdw-run/scripts/prompt_templates.cjs` & `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs`: consume `harnessAdapters.encodeModelReference`, `resolveEffectiveEffort`, `resolveCanonicalAdapter`, `detectHarness`.
- **Corpus baseline (`00434`):** `node skills/sdw-run/scripts/conformance_tests.cjs audit --json` reports `87` files and `1,938` top-level `test()` calls against the ceiling of `100` files / `1,938` calls (`unexplainedCandidates: []`). All new tests MUST be added as nested `await t.test(...)` blocks inside existing top-level tests in `tests/sdw_harness_adapters.test.cjs`, `tests/sdw_run_dispatch.test.cjs`, `tests/sdw_profile_harness_validation.test.cjs`, and `tests/sdw_config.test.cjs` so the top-level `test()` count stays at `1,938`.

#### Per-Agent Inventory to Contract Member Mapping (AC1)

| Existing Symbol / Table / Branch | File | Target Contract Member (`skills/sdw-run/scripts/runners/`) |
|---|---|---|
| `ADAPTER_REGISTRY`, `CANONICAL_ADAPTERS`, `ADAPTER_ALIASES`, `VALID_ADAPTERS`, `CANONICAL_AGENTS`, `HARNESS_ADAPTERS`, `VALID_LLM_AGENTS`, `normalizeAgentName`, `normalizeHarnessName`, `normalizeAgent` | `harness_adapters.cjs`, `llm_config.cjs`, `sdw_config.cjs`, `sdw_runner.cjs` | `Runner.descriptor.{id, aliases, configAgentIds}` + `registry.cjs` (`listRunners()`, `resolveCanonicalAgent()`, `getValidAdapters()`, `getCanonicalAgents()`, `createRunner()`) |
| `AGENT_BINARIES`, `NO_CLI_AGENTS`, `agentBinaryFor` | `sdw_runner.cjs` | `Runner.descriptor.{binary, supportsCli}` |
| `AGY_ROLE_MODES`, `DSH_ROLE_MODES`, `CLAUDE_ROLE_MODES` (2 copies each) | `harness_adapters.cjs`, `sdw_runner.cjs` | `Runner.descriptor.roleModes` (on `AntigravityRunner`, `DshRunner`, `ClaudeRunner`) |
| `ENV_PREFIXES_BY_AGENT`, `ENV_EXCLUDE_PREFIXES_BY_AGENT`, `ENV_ALLOWLIST_BY_AGENT` (including `00536` dsh 3 keys & `00571` claude-code 10 keys) | `sdw_runner.cjs` | `Runner.descriptor.{envPrefixes, envAllowlist, envExcludePrefixes}` + `SdwRunnerBase.sanitizeEnv(env)` |
| `SESSION_EVIDENCE_MARKERS`, `AGY_SESSION_ENV_VARS`, `SESSION_MARKERS_BY_ADAPTER`, `collectHarnessMatches`, `inspectedHarnessMarkers`, `detectSessionHarness` | `harness_adapters.cjs`, `llm_config.cjs`, `sdw_config.cjs` | `Runner.descriptor.{sessionEnvKeys, envPrefixes, envExcludePrefixes, installMarkers}` + `Runner.collectMarkers(env, options)` + `registry.cjs` (`detectSessionHarness()`, `collectHarnessMatches()`, `inspectedHarnessMarkers()`) |
| `formatDispatch` switch & `buildDispatchArgv` switch | `harness_adapters.cjs`, `sdw_runner.cjs` | `Runner.buildArgv(ctx)` (`ctx.nonInteractive` controls OpenCode `--auto`) + `SdwRunnerBase.formatShellCommand(ctx)` |
| `formatHostNativeDispatch` branches + `mapClaudeHostModel` + `claudeEffortFlag` | `harness_adapters.cjs` | `Runner.formatHostNative(ctx)` (concrete overrides on `OpencodeRunner`, `AntigravityRunner`, `ClaudeRunner`, `GenericRunner`; base fallback for others) |
| `formatConfirmation` (`antigravity` special case) | `harness_adapters.cjs` | `Runner.descriptor.confirmationModality` + `SdwRunnerBase.formatConfirmation(promptContext)` |
| `isModelCompatibleWithAgent`, `validateProfileHarnessCompatibility` model-family checks, `expectedHarnessForProfile` | `llm_config.cjs` | `Runner.isModelCompatible(model)` + `Runner.descriptor.profilePrefixes` |
| `parseDshModelRef`, `buildDshPatchYaml`, inline dsh temp patch write/cleanup in `dispatchEnvelope` | `harness_adapters.cjs`, `sdw_runner.cjs` | `DshRunner.parseModelRef()`, `DshRunner.buildPatchYaml()`, `DshRunner.normalizeDispatchInputs()`, `DshRunner.prepare(ctx)` -> `{ patchFile, cleanup }` |
| `resolveModelCatalog` (`claude-aliases` + 6 `ANTHROPIC_*MODEL` env keys, `agy models`/`opencode models` candidate order) & `cmdCheck` `claude-*` pattern | `sdw_config.cjs` | `Runner.resolveModelCatalog(env, runExec)` + `Runner.matchesCatalogModel(model, catalog)` |

### Steps

1. Create the leaf runner contract `SdwRunnerBase` (with JSDoc typedefs, fail-closed abstract methods `buildArgv`, `formatHostNative`, `isModelCompatible`, and shared helpers for shell escaping, env sanitization, confirmation formatting, and `prepare(ctx)` no-op default) in `skills/sdw-run/scripts/runners/base_runner.cjs` and the explicit precedence-ordered registry + factory (`createRunner`, `getRunnerClass`, `listRunners`, `resolveCanonicalAgent`, `getValidAdapters`, `getCanonicalAgents`, `detectSessionHarness`, `collectHarnessMatches`, `inspectedHarnessMarkers`, and test-scoped `registerRunner` / `unregisterRunner`) in `skills/sdw-run/scripts/runners/registry.cjs`.
   Done when: Both leaf files require only Node.js built-ins, throw deterministic errors on unimplemented base hooks and unknown agents, and load without circular dependencies.
2. Implement the concrete runner classes preserving byte-identical behavior (including all `00536` `dsh` and `00571` `claude-code` contracts): `skills/sdw-run/scripts/runners/antigravity_runner.cjs`, `skills/sdw-run/scripts/runners/dsh_runner.cjs`, `skills/sdw-run/scripts/runners/claude_runner.cjs`, `skills/sdw-run/scripts/runners/opencode_runner.cjs`, `skills/sdw-run/scripts/runners/cursor_runner.cjs`, `skills/sdw-run/scripts/runners/muse_runner.cjs`, and `skills/sdw-run/scripts/runners/generic_runner.cjs` (exporting `GenericRunner` and instruction-only `CursorSdkRunner`).
   Done when: Every concrete runner passes descriptor completeness, `buildArgv` (with `OpencodeRunner` honoring `nonInteractive` for `--auto`), `formatShellCommand`, `formatHostNative`, `sanitizeEnv`, `isModelCompatible`, `prepare`, and `resolveModelCatalog` checks.
3. Refactor `skills/sdw-run/scripts/harness_adapters.cjs` and `skills/sdw-run/scripts/sdw_runner.cjs` to delete all duplicated per-agent tables and switches (`ADAPTER_REGISTRY`, `AGY_/DSH_/CLAUDE_ROLE_MODES`, `AGENT_BINARIES`, `NO_CLI_AGENTS`, `ENV_*_BY_AGENT`, `SESSION_EVIDENCE_MARKERS`, `formatDispatch` switch, `buildDispatchArgv` switch, `formatHostNativeDispatch` branches, inline `dsh` patch lifecycle) and delegate to `skills/sdw-run/scripts/runners/registry.cjs` while preserving all existing public exports and the generic watchdog/preflight/record engine.
   Done when: `harness_adapters.cjs` and `sdw_runner.cjs` contain zero per-agent lookup tables or dispatch switches and all existing tests in `tests/sdw_harness_adapters.test.cjs` and `tests/sdw_run_dispatch.test.cjs` pass unchanged.
4. Refactor `skills/sdw-config/scripts/llm_config.cjs` and `skills/sdw-config/scripts/sdw_config.cjs` to delete `CANONICAL_AGENTS`, `SESSION_MARKERS_BY_ADAPTER`, duplicate alias maps, duplicate model-family checks, and fallback `HARNESS_ADAPTERS`/`VALID_LLM_AGENTS` literals, deriving agent enums, session detection, model-compatibility checks, and catalog lookup (`claude-aliases`, `agy models`, `opencode models`) from `skills/sdw-run/scripts/runners/registry.cjs`.
   Done when: `tests/sdw_profile_harness_validation.test.cjs`, `tests/sdw_config.test.cjs`, and `node skills/sdw-config/scripts/sdw_config.cjs check` pass with zero duplicated agent tables remaining.
5. Add durable nested `await t.test(...)` contract, pluggability, and single-source grep-gate tests inside existing top-level tests in `tests/sdw_harness_adapters.test.cjs` and `tests/sdw_run_dispatch.test.cjs` (keeping top-level `test()` count at `1,938` under `00434`), and update `skills/sdw-config/references/config_spec.md`, `skills/sdw-run/references/orchestrator_protocol.md`, and `GLOSSARY.md` in the same delivery.
   Done when: `npm test`, `node skills/sdw-run/scripts/conformance_tests.cjs audit --check`, and `node skills/sdw-rules/scripts/sdw_rules.cjs doctor` all exit `0`.

Exact files and symbols:

- `skills/sdw-run/scripts/runners/base_runner.cjs`: `SdwRunnerBase`, `VALID_EFFORTS`, `EFFORT_RANK`, `BASE_ENV_ALLOWLIST`, `escapeDoubleQuotedShell()`, `taskRoleToLlmRole()`
- `skills/sdw-run/scripts/runners/registry.cjs`: `RUNNER_REGISTRY`, `createRunner()`, `getRunnerClass()`, `listRunners()`, `resolveCanonicalAgent()`, `getValidAdapters()`, `getCanonicalAgents()`, `getAdapterAliases()`, `isSessionEvidence()`, `detectSessionHarness()`, `collectHarnessMatches()`, `inspectedHarnessMarkers()`, `registerRunner()`, `unregisterRunner()`
- `skills/sdw-run/scripts/runners/antigravity_runner.cjs`: `AntigravityRunner` (`descriptor`, `buildArgv()`, `formatHostNative()`, `isModelCompatible()`, `resolveModelCatalog()`)
- `skills/sdw-run/scripts/runners/dsh_runner.cjs`: `DshRunner` (`descriptor`, `buildArgv()`, `isModelCompatible()`, `parseModelRef()`, `buildPatchYaml()`, `normalizeDispatchInputs()`, `prepare()`)
- `skills/sdw-run/scripts/runners/claude_runner.cjs`: `ClaudeRunner` (`descriptor`, `CLAUDE_ROLE_MODES`, `CLAUDE_HOST_ALIASES`, `mapClaudeHostModel()`, `resolveExplicitEffort()`, `buildArgv()`, `formatHostNative()`, `isModelCompatible()`, `resolveModelCatalog()`, `matchesCatalogModel()`)
- `skills/sdw-run/scripts/runners/opencode_runner.cjs`: `OpencodeRunner` (`descriptor`, `buildArgv()`, `formatHostNative()`, `isModelCompatible()`, `resolveModelCatalog()`)
- `skills/sdw-run/scripts/runners/cursor_runner.cjs`: `CursorRunner` (`descriptor`, `buildArgv()`, `isModelCompatible()`)
- `skills/sdw-run/scripts/runners/muse_runner.cjs`: `MuseRunner` (`descriptor`, `buildArgv()`, `isModelCompatible()`)
- `skills/sdw-run/scripts/runners/generic_runner.cjs`: `GenericRunner`, `CursorSdkRunner` (`descriptor`, `buildArgv()`, `formatHostNative()`, `isModelCompatible()`)
- `skills/sdw-run/scripts/harness_adapters.cjs`: facade over `skills/sdw-run/scripts/runners/registry.cjs` preserving exported API (`VALID_ADAPTERS`, `ADAPTER_REGISTRY`, `CANONICAL_ADAPTERS`, `ADAPTER_ALIASES`, `resolveCanonicalAdapter()`, `detectHarness()`, `diagnoseHarness()`, `formatDispatch()`, `formatHostNativeDispatch()`, `formatConfirmation()`, `parseDshModelRef()`, `buildDshPatchYaml()`, `mapClaudeHostModel()`, `CLAUDE_ROLE_MODES`, plus shared `resolveEffectiveEffort()`, `encodeModelReference()`, `resolveDispatchModel()`, `followUpRootFlag()`)
- `skills/sdw-run/scripts/sdw_runner.cjs`: consumer of `skills/sdw-run/scripts/runners/registry.cjs` (`normalizeAgent()`, `agentBinaryFor()`, `sanitizedEnv()`, `buildDispatchArgv()`, `dispatchEnvelope()` calling `runner.prepare(ctx)` + `runner.buildArgv(ctx)`)
- `skills/sdw-config/scripts/llm_config.cjs`: consumer of `skills/sdw-run/scripts/runners/registry.cjs` (`CANONICAL_AGENTS`, `normalizeAgentName()`, `detectSessionHarness()`, `isModelCompatibleWithAgent()`, `validateProfileHarnessCompatibility()`)
- `skills/sdw-config/scripts/sdw_config.cjs`: consumer of `skills/sdw-run/scripts/runners/registry.cjs` (`HARNESS_ADAPTERS`, `VALID_LLM_AGENTS`, `detectActiveHarnessForCatalog()`, `resolveModelCatalog()`, `cmdCheck()`)
- `skills/sdw-config/references/config_spec.md`: document runner registry as single source for `harness.adapter` and per-role `agent` validation
- `skills/sdw-run/references/orchestrator_protocol.md`: update §11 to reference `skills/sdw-run/scripts/runners/` behind the `harness_adapters.cjs` facade
- `GLOSSARY.md`: settle and distinguish **Agent runner**, **Harness adapter**, and **Host harness**
- Durable product tests (nested `await t.test(...)` blocks inside existing top-level tests, respecting the `00434` corpus ceiling of `100` files / `1,938` top-level `test()` calls; zero new top-level files or `test()` calls): `tests/sdw_harness_adapters.test.cjs`, `tests/sdw_run_dispatch.test.cjs`, `tests/sdw_profile_harness_validation.test.cjs`, `tests/sdw_config.test.cjs`

## Acceptance Criteria

- AC1: The specification shall map every per-agent table, dispatch switch, model-compatibility rule, and cross-skill consumer across `harness_adapters.cjs`, `sdw_runner.cjs`, `llm_config.cjs`, and `sdw_config.cjs` to one runner contract member before implementation edits begin.
- AC2: The runner layer under `skills/sdw-run/scripts/runners/` shall provide `SdwRunnerBase` with fail-closed abstract hooks, an explicit registry in `registry.cjs`, and `createRunner(agentId, config)` that rejects unknown agents naming the offending value.
- AC3: When any of the eight registered agents (`antigravity`, `dsh`, `claude-code`, `cursor-sdk`, `cursor`, `opencode`, `muse`, `generic`) or its aliases is detected or dispatched, the runner layer shall emit byte-identical argv arrays, shell commands, host-native blocks, child environment variables, confirmation modalities, and session matches as before refactoring.
- AC4: While executing or validating the `claude-code` runner, the `ClaudeRunner` implementation shall preserve `CLAUDE_ROLE_MODES`, fail-closed `mapClaudeHostModel` alias mapping, the exact ten-key `ANTHROPIC_*` env allowlist, `--permission-prompts none`, explicit-only `--effort` forwarding, and the `claude-aliases` catalog without shelling out.
- AC5: The refactored modules `harness_adapters.cjs`, `sdw_runner.cjs`, `llm_config.cjs`, and `sdw_config.cjs` shall derive agent enums, alias maps, binary mappings, env rules, role modes, session markers, and model-compatibility checks solely from `skills/sdw-run/scripts/runners/registry.cjs` with all duplicate tables deleted.
- AC6: When a test registers a custom `SdwRunnerBase` subclass through the registry API, the shared dispatch path shall route through that runner without shared-switch edits and fail closed when a required abstract hook is unimplemented.
- AC7: When the durable runner contract tests run, the suite shall iterate every registered runner to verify descriptor completeness, uninterpolated `{binary, argv}` construction, non-empty host-native instructions, null binaries for instruction-only runners, and absence of duplicate agent tables.
- AC8: When the runner abstraction lands, the change shall update `skills/sdw-config/references/config_spec.md`, `skills/sdw-run/references/orchestrator_protocol.md`, and `GLOSSARY.md` in the same delivery to document the runner contract and settle runner, adapter, and harness terminology.

## Invariants & Edge Cases

- Producers: `skills/sdw-run/scripts/runners/registry.cjs` is the sole producer of canonical agent ids, aliases, adapter precedence order, binaries, role modes, env allowlists/exclusions, session markers, model-compatibility predicates, and catalog resolvers; concrete runners under `skills/sdw-run/scripts/runners/*_runner.cjs` declare their own static `descriptor` and hooks, while `sdw-config` (`llm_config.cjs`) remains the sole producer of `resolveRoleConfig()` and `dispatchChannel`.
- Consumers: `harness_adapters.cjs`, `sdw_runner.cjs`, `llm_config.cjs`, and `sdw_config.cjs` consume `registry.cjs` directly; `sdw_run.cjs`, `implementation_runner.cjs`, `review_evaluator.cjs`, `score_evaluator.cjs`, `review_runner.cjs`, `prompt_templates.cjs`, `sdw_ship_pr.cjs`, `sdw_batch.cjs`, and `sdw_yolo.cjs` consume the preserved `harness_adapters.cjs` and `sdw_runner.cjs` facades.
- Ordering keys: `RUNNER_REGISTRY` preserves the exact detection precedence order `antigravity` > `dsh` > `claude-code` > `cursor-sdk` > `cursor` > `opencode` > `muse` > `generic`, and `collectHarnessMatches()` still ranks session-evidence matches ahead of ambient/install matches before applying registry precedence.
- Legacy data: Existing `.sdw/config.json` files (including alias spellings `agy`, `claude`, `opencode2`, `deepseek-harness`, `cursor-cli`, `grok`, `cursor-sdk-engine`, `meta-muse`, `unknown`) and legacy `{stateDir}/runner/*.json` records without `dispatchChannel` remain readable without migration because no config key or runner-record schema changes.
- Multi-attempt and failure-after-success sequences: `DshRunner.prepare(ctx)` cleanup runs unconditionally in `finally` across `spawnSync` and async watchdog retries/failures (including missing binary or record-path escape), and test-registered runners via `registerRunner()` must be cleaned up via `unregisterRunner()` in `finally` so later tests never see leaked entries.
- INV1 (AC2, AC5): Acyclic module graph — every file under `skills/sdw-run/scripts/runners/` requires only Node.js standard library modules and sibling `./runners/*` modules, never `llm_config.cjs`, `sdw_config.cjs`, `harness_adapters.cjs`, or `sdw_runner.cjs`, preventing require cycles across skills.
- INV2 (AC3, AC4): `00571` `claude-code` isolation and non-Claude regression invariant — `ClaudeRunner` passes only `CLAUDE_*` plus the exact 10 `ANTHROPIC_*` allowlist keys (never arbitrary `ANTHROPIC_*` keys), never emits `--dangerously-skip-permissions`, omits `--effort` unless explicitly configured, and non-Claude runners never inherit `ANTHROPIC_*` or `CLAUDECODE` env vars.
- INV3 (AC3): Single command-shape source without breaking pinned OpenCode behavior — `OpencodeRunner.buildArgv(ctx)` includes `--auto` when `ctx.nonInteractive` is true (`sdw_runner.cjs` CLI spawn) and omits `--auto` when `ctx.nonInteractive` is false (`harness_adapters.formatDispatch` shell command), keeping `tests/sdw_run_dispatch.test.cjs` and `tests/sdw_harness_adapters.test.cjs` byte-identical.
- INV4 (AC3, AC7): Zero shell interpolation on spawned CLI argv — `buildArgv(ctx)` always passes `promptText` and `--patch` paths as raw argv elements (never pre-quoted), while `SdwRunnerBase.formatShellCommand(ctx)` applies double-quoted shell escaping only when rendering the human/resume shell string.
- INV5 (AC6, AC7): Test registry isolation and `00434` corpus cap — `registerRunner()`/`unregisterRunner()` never mutate default registry order for built-in runners after teardown, and all new assertions live in nested `await t.test(...)` blocks inside existing product suites (`87` files / `1,938` top-level `test()` calls, at or below the `100` / `1,938` ceiling).

### Negative scenarios

- NS1 (AC2): Calling `createRunner('nonexistent-agent', config)` or passing an empty/non-string agent id fails closed with a deterministic error naming the invalid agent id and allowed agents, never silently falling back to `generic`.
- NS2 (AC2, AC6): Instantiating a `SdwRunnerBase` subclass that omits `descriptor`, `buildArgv`, or `formatHostNative` (or calling those methods directly on `SdwRunnerBase`) fails closed with an explicit unimplemented-hook error naming the missing member and runner class.
- NS3 (AC3, AC4): Calling `ClaudeRunner.formatHostNative()` with an unmappable model such as `opencode-go/beam-contributor` or `gemini-helium-high` throws the exact `00571` fail-closed error naming role, rejected model, and allowed aliases (`opus, sonnet, haiku, fable`).
- NS4 (AC3, AC4): Passing hostile env vars (`ANTHROPIC_ADMIN_KEY`, `OPENCODE_SESSION_ID`, `CURSOR_SDK_TOKEN` to `cursor`, or `ANTIGRAVITY_CONVERSATION_ID` to `opencode`) into `sanitizeEnv()` strips every disallowed or foreign-harness variable.
- NS5 (AC5, AC7): Introducing a second hardcoded copy of `AGY_ROLE_MODES`, `DSH_ROLE_MODES`, `CLAUDE_ROLE_MODES`, `AGENT_BINARIES`, `ENV_ALLOWLIST_BY_AGENT`, or `SESSION_MARKERS_BY_ADAPTER` in `harness_adapters.cjs`, `sdw_runner.cjs`, `llm_config.cjs`, or `sdw_config.cjs` fails the single-source grep gate test.
- NS6 (AC2, AC6): Registering a fake runner with a duplicate canonical id or alias (without explicit test replacement cleanup) or an invalid descriptor is rejected fail-closed by `registerRunner()`.

### Validation commands

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00573-us-573-refactor-sdw-run-sdw-config-abst.md`
- `node skills/sdw-rules/scripts/sdw_rules.cjs audit-spec .sdw/specs/00573-us-573-refactor-sdw-run-sdw-config-abst.md`
- `node --test tests/sdw_harness_adapters.test.cjs tests/sdw_run_dispatch.test.cjs tests/sdw_profile_harness_validation.test.cjs tests/sdw_config.test.cjs`
- `npm test`
- `node skills/sdw-run/scripts/conformance_tests.cjs audit --check`
- `node skills/sdw-config/scripts/sdw_config.cjs check`
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`

## Out of Scope

| Feature | Reason |
|---------|--------|
| Adding new agent CLIs or new built-in profiles | This refactor consolidates the eight existing registered agents; new agents belong in follow-up feature specs that plug into the new contract. |
| Changing `.sdw/config.json` schema keys or `llmConfig`/`profiles` semantics | Configuration shape and precedence rules are already stable; this change is strictly internal to runner/adapter architecture. |
| Rewriting `sdw_runner.cjs` watchdog, process-group reaping, retry, or runner-record logic | Watchdog execution is already generic and shared; it becomes a consumer of `createRunner()`, not a rewrite target. |
| Dynamic filesystem or npm plugin discovery | SDW guarantees zero runtime npm dependencies and deterministic execution; the runner registry remains explicit and static in code. |
| TypeScript migration or build/transpile step | Product scripts must remain plain Node.js 22.20+ CommonJS (`.cjs`) using only standard library modules; JSDoc typedefs document the contract. |

## Assumptions & Open Questions

| Assumption | Chosen default | Rationale | Confirmed |
|------------|----------------|-----------|-----------|
| Single runner interface vs. split `CliRunner` / `HostNativeRunner` | Single `SdwRunnerBase` class with capability flags (`supportsCli`, `supportsHostSubagent`, `supportsEffort`, `supportsModelOverride`) | `opencode`, `antigravity`, and `claude-code` support both channels; a single base class avoids mixins/multiple inheritance in CJS while `cursor-sdk` and `generic` declare `supportsCli: false, binary: null`. | n |
| `buildArgv` single command source vs. separate shell hook | Single `buildArgv(ctx)` hook with `ctx.nonInteractive` boolean; `SdwRunnerBase.formatShellCommand(ctx)` derives shell strings from it | Eliminates command-shape duplication while keeping `opencode run` (follow-up/shell) and `opencode run --auto` (CLI spawn) byte-identical with pinned tests (`tests/sdw_run_dispatch.test.cjs:6279-6294`). | n |
| Registry home and cross-skill layering | Leaf package under `skills/sdw-run/scripts/runners/` (Node built-ins only) imported by `llm_config.cjs`, `sdw_config.cjs`, `harness_adapters.cjs`, and `sdw_runner.cjs` | Guarantees an acyclic dependency graph (`runners/` imports zero SDW modules) and matches existing `sdw_config.cjs` -> `sdw-run` cross-skill imports. | n |
| Retain `harness_adapters.cjs` as a facade vs. delete it | Keep `harness_adapters.cjs` as a thin zero-duplication facade over `./runners/registry.cjs` plus shared effort/model helpers | Preserves stable exports consumed across 3 skills and 5+ test suites while deleting 100% of duplicated per-agent switches and tables inside it. | n |
| Class-per-agent files vs. plain descriptor objects | One concrete `SdwRunnerBase` subclass file per CLI agent (`opencode`, `antigravity`, `dsh`, `claude-code`, `cursor`, `muse`) plus `generic_runner.cjs` (`GenericRunner` + `CursorSdkRunner`) | Eight materially distinct implementations (distinct argv flags, role modes, env allowlists, `dsh` YAML overlay lifecycle, `claude-code` alias/catalog logic) directly justify a base class + registry without violating the single-implementation YAGNI trap. | n |
| CJS contract documentation | JSDoc `@typedef` blocks in `base_runner.cjs` (`RunnerDescriptor`, `DispatchContext`, `ArgvResult`, `PrepareResult`, `HostNativeResult`) | Documents types cleanly with zero runtime dependencies and no compile step. | n |
| Step 3 DAG limits (`16` production/doc target files) | Execute as one spec under repo `.sdw/config.json` (`dag.maxUnits: 7, maxFilesPerUnit: 5`, yielding `4` units); split into Part A (leaf runners + `sdw-run` wiring) and Part B (`sdw-config` wiring + docs) only if targeting default thresholds (`maxUnits: 5, maxFilesPerUnit: 3`, where `ceil(16/3)=6 > 5` triggers `split-required`) | Keeps the atomic refactor together in this repository while documenting the exact split boundary if run under stricter default thresholds. | n |

## Definition of Ready (DoR)

| Readiness Item | Requirement | Verification Method |
|----------------|-------------|---------------------|
| Specification schema | YAML frontmatter, canonical dual-layer headings, EARS ACs, and mapped risks valid | `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00573-us-573-refactor-sdw-run-sdw-config-abst.md` |
| Scope discipline | Zero scope-creep or missing-section findings | `node skills/sdw-rules/scripts/sdw_rules.cjs audit-spec .sdw/specs/00573-us-573-refactor-sdw-run-sdw-config-abst.md` |
| Prior-work & `00571` alignment | All 4 core scripts, 9 downstream consumers, and `00571` `claude-code` contracts inventoried against `develop` (`d5d98ca3`) | Prior Work Sweep table in `## Implementation Plan` |
| Test corpus ceiling (`00434`) | New tests planned as nested `await t.test(...)` blocks inside existing product suites (`87` files / `1,938` calls <= `100` / `1,938`) | `node skills/sdw-run/scripts/conformance_tests.cjs audit --check` |

## Validation & Observation Notes

### Telemetry & Observable Signals

- `createRunner()` and `registerRunner()` throw explicit, deterministic `Error` messages naming the offending agent id or missing hook method.
- `sdw-config check --json` continues to emit identical `llm_models_canonical` (including `source: "claude-aliases"`), `config_schema_validation`, and profile/harness mismatch payloads.
- `sdw_runner.cjs preflight --json`, `dispatch --json`, `status --json`, and `reconcile --json` emit identical JSON envelopes and exit codes.

### Negative & Failing Test Scenarios

- Unknown or empty agent ids passed to `createRunner()` fail closed naming the offending value and valid agent ids (NS1, AC2).
- Incomplete `SdwRunnerBase` subclasses missing `descriptor`, `buildArgv`, or `formatHostNative` fail closed naming the missing contract member (NS2, AC2, AC6).
- Unmappable `claude-code` host models and disallowed/foreign env vars fail closed or are stripped deterministically without leaking across harness boundaries (NS3, NS4, AC3, AC4).
- Duplicate per-agent lookup tables reintroduced into `harness_adapters.cjs`, `sdw_runner.cjs`, `llm_config.cjs`, or `sdw_config.cjs` fail the single-source grep gate (NS5, AC5, AC7).

## Memory Reconciliation

- Consulted: `single-use-abstractions` (traps — prohibit class factories for single implementations), `no-unrequested-installers` (traps), `surgical-diff-hygiene` (traps), `.sdw/specs/constitution/area-general.md` (constitution), and prior `00133` harness-adapter history prompts via `node skills/sdw-memory/scripts/sdw_memory.cjs query "00573 runner harness adapter abstract refactor sdw_runner" --backend auto`.
- Fixed by this spec: n/a because this refactor eliminates 3-4 duplicated per-agent tables/switches across eight concrete runners rather than resolving an existing defect trap; `single-use-abstractions` is explicitly honored by restricting classes to the eight materially distinct runner implementations and keeping `sdw_runner.cjs` watchdog helpers as plain functions.
- Not fixed: `no-unrequested-installers` and `surgical-diff-hygiene` are standing operational rules outside this spec's code scope (applied as guardrails during authoring and implementation).
