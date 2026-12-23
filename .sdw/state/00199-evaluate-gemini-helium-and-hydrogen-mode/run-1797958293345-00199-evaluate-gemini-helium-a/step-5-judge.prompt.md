## Role Brief: conformance_judge

- **Mission:** Judge delivered changes strictly against the supplied requirements and evidence.
- **Expertise:** Mapping outcomes to observable behavior, detecting gaps, and weighing overall quality.
- **Decisions:** Verify each requirement independently; when the Step 4 gate record is reusable on the identical tree, rely on that pass and limit any tests to affected or targeted suites, otherwise run the required tests yourself.
- **Non-goals:** Does not modify code, re-run implementation, duplicate the verification Step 4 already recorded for the identical tree, or treat a missing, stale, or mismatched gate record as a pass.
- **Done when:** Every requirement has a verdict with concrete evidence and a consistent aggregate score.

## Dispatch Identity
- Provider: unresolved
- Model: gemini-helium-high
- Effective effort: high
- Harness: antigravity

# Conformance judge — 00199-evaluate-gemini-helium-and-hydrogen-mode

You are an independent acceptance-criteria judge. Decide, for every criterion below, whether the provided diff satisfies it.

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Criticity: strict
A criterion passes only when the diff contains the behaviour the criterion demands, including its failure path.

## Acceptance criteria (15)
- AC1: When the environment carries `ANTIGRAVITY_CONVERSATION_ID`, `ANTIGRAVITY_ROOT_CONVERSATION_ID`, `ANTIGRAVITY_TRAJECTORY_ID`, or `ANTIGRAVITY_AGENT`, the system shall classify the `antigravity` match as session evidence in `isSessionEvidence()`.
- AC2: When both `ANTIGRAVITY_CONVERSATION_ID` and `OPENCODE_SESSION_ID` are present in the environment, the system shall detect `antigravity` ahead of `opencode` in `detectHarness()`.
- AC3: When only the `~/.gemini/antigravity` filesystem marker is present alongside `OPENCODE_SESSION_ID`, the system shall detect `opencode` ahead of `antigravity`.
- AC4: When `formatDispatch()` targets `antigravity` and the resolved effort is `default` or not in `none|low|medium|high|xhigh|max`, the system shall omit `--effort` from the emitted CLI command.
- AC5: When `formatDispatch()` targets `antigravity` with an unsuffixed or omitted model and an effective effort in `none|low|medium|high|xhigh|max`, the system shall emit `--effort <value>` in the CLI command.
- AC6: When `formatDispatch()` targets `antigravity` with a model ID ending in `-(none|low|medium|high|xhigh|max)`, the system shall omit `--effort` from the emitted CLI command.
- AC7: When `formatDispatch()` targets `antigravity`, the system shall include `--disable-slash-commands` in the emitted CLI command.
- AC8: When `formatDispatch()` targets `antigravity`, the system shall map read-only roles (`judge`, `reviewer`) to `--mode plan`.
- AC9: When `formatDispatch()` targets `antigravity`, the system shall map writer roles (`implement`, `test`, `fixer`) to `--mode accept-edits`.
- AC10: Where a positive numeric `timeoutMs` option is passed to `formatDispatch()` for `antigravity`, the system shall emit `--print-timeout <ceil(timeoutMs/1000)>s`.
- AC11: When `--models` and `config.availableModels` are absent under an active `antigravity` harness, the system shall query `agy models` before `opencode models` in `resolveModelCatalog()`.
- AC12: While `--models` or a non-empty `config.availableModels` array is supplied, the system shall preserve catalog precedence without invoking `agy models`.
- AC13: The system shall preserve existing dispatch command shapes and confirmation modalities for all non-Antigravity adapters (`dsh`, `claude-code`, `cursor-sdk`, `cursor`, `opencode`, `muse`, `generic`).
- AC14: The system shall document Profiles A, B, and C using verified `agy models` IDs in `skills/sdw-config/references/llm_config_migration.md`.
- AC15: The system shall document the updated Antigravity session markers and `agy -p` dispatch contract in `skills/sdw-run/references/orchestrator_protocol.md`.

## Code diff (9 file(s), 37734 byte(s))

### Touched files
- .sdw/config.json
- FEATURES.md
- skills/sdw-config/references/llm_config_migration.md
- skills/sdw-config/scripts/sdw_config.cjs
- skills/sdw-run/references/orchestrator_protocol.md
- skills/sdw-run/scripts/harness_adapters.cjs
- tests/sdw_config_models.test.cjs
- tests/sdw_effort_xhigh_max_default.test.cjs
- tests/sdw_harness_adapters.test.cjs

```diff
diff --git a/.sdw/config.json b/.sdw/config.json
index dc006cb..d67db57 100644
--- a/.sdw/config.json
+++ b/.sdw/config.json
@@ -121,11 +121,11 @@
       "effort": "medium"
     },
     "ship": {
-      "model": "gemini-helium-low",
+      "model": "gemini-4-hydrogen-low",
       "effort": "low"
     },
     "retro": {
-      "model": "gemini-helium-low",
+      "model": "gemini-4-hydrogen-low",
       "effort": "low"
     },
     "refine": {
diff --git a/FEATURES.md b/FEATURES.md
index a1d15b4..b2ca86f 100644
--- a/FEATURES.md
+++ b/FEATURES.md
@@ -16,7 +16,7 @@
 |---|---|---|
 | **Bounded context** | Monolithic prompts consume the window every turn | Tier 1 `SKILL.md` ≤ 120 lines (`sdw-rules` ≤ 80) plus three-tier progressive disclosure, enforced by `sdw-rules doctor` and tested token budgets |
 | **Deterministic advancement** | Prompt suggestions decide when work is "done" | Empirical `Done when:` gates, build/test verification, a per-criterion score, and fail-closed verdicts |
-| **Portable harness support** | Vendor-specific IDE bindings | Harness-agnostic Markdown + Node.js scripts; auto-detected adapter shapes (Antigravity, Cursor, Claude Code, OpenCode, Codex, CLI, dsh via `DSH_USER_AGENT_SUFFIX`), refreshed command shapes (`dsh headless`, `opencode run --variant`, `claude -p`, `agent -p --trust --force`, `agy -p --effort`), and portable `{projectRoot}` path tokens |
+| **Portable harness support** | Vendor-specific IDE bindings | Harness-agnostic Markdown + Node.js scripts; auto-detected adapter shapes (Antigravity, Cursor, Claude Code, OpenCode, Codex, CLI, dsh via `DSH_USER_AGENT_SUFFIX`), refreshed command shapes (`dsh headless`, `opencode run --variant`, `claude -p`, `agent -p --trust --force`, `agy -p --effort` with `--disable-slash-commands`, role-based `--mode`, `--print-timeout`, and effort-suffix omission), and portable `{projectRoot}` path tokens |
 | **Lightweight runtime** | Heavy dependency trees | Zero runtime npm dependencies; Node.js 22 standard library only, checked by `sdw-rules doctor` and the native suite |
 | **Scored quality** | "Looks good to me" completions | A 0–10 judge score over ACs plus diff, `scoreMin` default 9/10; below it a feedback loop re-implements, and a missing verdict fails closed |
 | **Constitution-ready** | Docs drift from shipped behavior | Generated constitution bundle with an automatic delivery-time `sdw-project update` hook, area-split current-state with a reconstructive fold, memory query-back, and fenced reverse-specs |
@@ -103,7 +103,7 @@
 - **Schema-Synced Defaults (`sync`):** Adds every absent schema-defaulted key to `config.json` while preserving every existing value, and refuses to overwrite a `config.json` that is not a JSON object.
 - **Dynamic Token Resolution (`parse`):** Seamlessly substitutes environment tokens (such as `{projectRoot}`) across paths on Windows and POSIX systems.
 - **JSON Schema Validation Gate (`check`):** Validates workspace configuration against `config.schema.json` to prevent invalid configurations from halting agent workflows.
-- **Canonical Model Validation (`check --models`):** Verifies every configured non-`current` model ID against a catalog resolved from `--models`, `availableModels`, or the host `opencode models` command; `current` inherits the host model and needs no lookup.
+- **Canonical Model Validation (`check --models`):** Verifies every configured non-`current` model ID against a catalog resolved from `--models`, `availableModels`, or the host CLI (`agy models` / `opencode models`, preferring `agy models` under Antigravity); `current` inherits the host model and needs no lookup.
 - **Extensible Governance & SCM Provider Selection:** Centralizes scoring thresholds (`scoreMin`), remote code review flags (`scmCodeReviewEnabled`), branch push behaviors (`pushDelivery`), feature branches (`useFeatureBranches`), task worktrees (`useWorktrees`), parallel DAG dispatch (`enableParallelDAG`, default `false`; `parallelDagMinAcs`, default `6`), branching strategy presets and lanes (`branching`), security checks (`securityChecksEnabled`), and explicit SCM provider routing (`scmProvider`: `none` | `ado` | `github`) with fail-safe disable modes and CLI capability verification in `check`; `check` rejects a non-boolean `enableParallelDAG` and a non-integer or negative `parallelDagMinAcs`, naming the key.
 
 ---
diff --git a/skills/sdw-config/references/llm_config_migration.md b/skills/sdw-config/references/llm_config_migration.md
index efd848a..b8c64d6 100644
--- a/skills/sdw-config/references/llm_config_migration.md
+++ b/skills/sdw-config/references/llm_config_migration.md
@@ -75,3 +75,77 @@ Cheap judge and reviewer models with a strong implement model:
 
 The first recipe shows the strong implement pattern; the second recipe shows
 the cheap judge and reviewer pattern alongside a strong implement model.
+
+## Antigravity (`agy`) Gemini Helium & Hydrogen Profiles
+
+Verified `agy models` Google/Gemini IDs encode effort directly in the model ID
+(`-low`, `-medium`, `-high`, `-xhigh`), with no bare `gemini-helium` or
+`gemini-4-hydrogen` IDs. Carbon has no `-xhigh` ID, and Orchestrator planner
+IDs carry no effort suffix. Validate edits with
+`node skills/sdw-config/scripts/sdw_config.cjs check`.
+
+### Profile A: Helium-first frugal (best cost/benefit, all plans)
+
+```json
+{
+  "harness": {
+    "adapter": "auto",
+    "subagent": {
+      "defaultModel": "gemini-helium-low",
+      "defaultEffort": "low"
+    }
+  },
+  "llmConfig": {
+    "orch": { "model": "current" },
+    "implement": { "model": "gemini-helium-medium" },
+    "test": { "model": "gemini-helium-low" },
+    "judge": { "model": "gemini-helium-high" },
+    "reviewer": { "model": "gemini-helium-high" },
+    "fixer": { "model": "gemini-helium-medium" },
+    "ship": { "model": "gemini-helium-low" },
+    "retro": { "model": "gemini-helium-low" },
+    "refine": { "model": "gemini-helium-medium" }
+  }
+}
+```
+
+### Profile B: Escalated gate / Orchestrator (Pro / Ultra / Team / PAYG)
+
+Use Profile A as the base, set `orch` to `{ "model": "gemini-pro-orchestrator-neon" }`
+(or `"gemini-pro-orchestrator"` for Carbon planning), and raise `judge` and
+`reviewer` to `{ "model": "gemini-helium-xhigh" }`, `{ "model": "gemini-4-neon-high" }`,
+or `{ "model": "gemini-4-carbon-high" }` for multi-subsystem specs or after a
+Step 5/7 rejection.
+
+### Profile C: Hydrogen fallback
+
+Replace `gemini-helium-<tier>` with `gemini-4-hydrogen-<tier>` (`gemini-4-hydrogen-low`,
+`gemini-4-hydrogen-medium`, `gemini-4-hydrogen-high`, `gemini-4-hydrogen-xhigh`)
+only on accounts or builds where Helium is unavailable in `agy models`.
+
+### `harness.effortVariants` and `agy models` Validation Caveat
+
+Because verified `agy models` IDs already encode effort in the suffix, omit
+redundant `effort` fields on suffixed `llmConfig` entries. If you keep clamping
+metadata for explicit overrides, map each suffixed ID to its single matching
+level:
+
+```json
+{
+  "harness": {
+    "effortVariants": {
+      "gemini-helium-low": ["low"],
+      "gemini-helium-medium": ["medium"],
+      "gemini-helium-high": ["high"],
+      "gemini-helium-xhigh": ["xhigh"],
+      "gemini-4-carbon-high": ["high"]
+    }
+  }
+}
+```
+
+`sdw-config check` resolves the model catalog in order: `--models <file>`,
+then `config.availableModels`, then host CLI (`agy models` before
+`opencode models` when the active harness is `antigravity`; `opencode models`
+before `agy models` otherwise). If the CLI is missing or fails on a read-only
+filesystem, `sdw-config check` degrades cleanly to a skipped-catalog warning.
diff --git a/skills/sdw-config/scripts/sdw_config.cjs b/skills/sdw-config/scripts/sdw_config.cjs
index a4f1e32..dc86d36 100644
--- a/skills/sdw-config/scripts/sdw_config.cjs
+++ b/skills/sdw-config/scripts/sdw_config.cjs
@@ -22,13 +22,15 @@ const VALID_LLM_EFFORTS = (llmConfigHelper && llmConfigHelper.VALID_EFFORTS) ||
 // registry in sdw-run (VALID_ADAPTERS: 'auto' sentinel, canonical ids, then
 // aliases, all in registry order). The literal fallback only covers a
 // standalone sdw-config install without its sibling sdw-run skill.
+let harnessAdaptersModule = null;
 let harnessAdaptersFromRegistry = null;
 try {
-  const harnessAdapters = require('../../sdw-run/scripts/harness_adapters.cjs');
-  if (harnessAdapters && Array.isArray(harnessAdapters.VALID_ADAPTERS) && harnessAdapters.VALID_ADAPTERS.length > 0) {
-    harnessAdaptersFromRegistry = [...harnessAdapters.VALID_ADAPTERS];
+  harnessAdaptersModule = require('../../sdw-run/scripts/harness_adapters.cjs');
+  if (harnessAdaptersModule && Array.isArray(harnessAdaptersModule.VALID_ADAPTERS) && harnessAdaptersModule.VALID_ADAPTERS.length > 0) {
+    harnessAdaptersFromRegistry = [...harnessAdaptersModule.VALID_ADAPTERS];
   }
 } catch (_) {
+  harnessAdaptersModule = null;
   harnessAdaptersFromRegistry = null;
 }
 const HARNESS_ADAPTERS = harnessAdaptersFromRegistry || [
@@ -2581,6 +2583,44 @@ function readExplicitCatalog(options) {
   }
 }
 
+function detectActiveHarnessForCatalog(config, env) {
+  const configured = config && config.harness && typeof config.harness.adapter === 'string'
+    ? config.harness.adapter.trim().toLowerCase()
+    : '';
+  if (configured && configured !== 'auto') {
+    if (harnessAdaptersModule && typeof harnessAdaptersModule.normalizeAdapter === 'function') {
+      return harnessAdaptersModule.normalizeAdapter(configured) || configured;
+    }
+    return configured === 'agy' ? 'antigravity' : configured;
+  }
+  const activeEnv = env || process.env;
+  if (harnessAdaptersModule && typeof harnessAdaptersModule.detectHarness === 'function') {
+    return harnessAdaptersModule.detectHarness(activeEnv);
+  }
+  if (activeEnv.ANTIGRAVITY_CONVERSATION_ID || activeEnv.ANTIGRAVITY_ROOT_CONVERSATION_ID
+    || activeEnv.ANTIGRAVITY_TRAJECTORY_ID || activeEnv.ANTIGRAVITY_AGENT) {
+    return 'antigravity';
+  }
+  return null;
+}
+
+function queryCliModelCatalog(command, runExec, filterFn) {
+  try {
+    const stdout = runExec(command, {
+      encoding: 'utf8',
+      stdio: ['ignore', 'pipe', 'ignore'],
+      timeout: 15000,
+      windowsHide: true
+    });
+    const parsed = parseModelCatalog(stdout);
+    const models = filterFn ? parsed.filter(filterFn) : parsed;
+    if (models.length > 0) return { source: command, models };
+  } catch (_) {
+    // No host catalog: try the next candidate or downgrade to a warning (AC6).
+  }
+  return null;
+}
+
 function resolveModelCatalog(options, config) {
   const explicit = readExplicitCatalog(options);
   if (explicit) return explicit;
@@ -2590,17 +2630,22 @@ function resolveModelCatalog(options, config) {
       .map(model => model.trim());
     if (models.length > 0) return { source: 'availableModels', models };
   }
-  try {
-    const stdout = execSync('opencode models', {
-      encoding: 'utf8',
-      stdio: ['ignore', 'pipe', 'ignore'],
-      timeout: 15000,
-      windowsHide: true
-    });
-    const models = parseModelCatalog(stdout).filter(line => /^[^\s/]+\/[^\s]+$/.test(line));
-    if (models.length > 0) return { source: 'opencode models', models };
-  } catch (_) {
-    // No host catalog: the caller downgrades this to a warning (AC6).
+  const runExec = (options && typeof options.execSync === 'function') ? options.execSync : execSync;
+  const env = (options && options.env && typeof options.env === 'object') ? options.env : process.env;
+  const activeHarness = detectActiveHarnessForCatalog(config, env);
+  const opencodeFilter = line => /^[^\s/]+\/[^\s]+$/.test(line);
+  const candidates = activeHarness === 'antigravity'
+    ? [
+        { command: 'agy models', filter: null },
+        { command: 'opencode models', filter: opencodeFilter }
+      ]
+    : [
+        { command: 'opencode models', filter: opencodeFilter },
+        { command: 'agy models', filter: null }
+      ];
+  for (const candidate of candidates) {
+    const result = queryCliModelCatalog(candidate.command, runExec, candidate.filter);
+    if (result) return result;
   }
   return null;
 }
diff --git a/skills/sdw-run/references/orchestrator_protocol.md b/skills/sdw-run/references/orchestrator_protocol.md
index ff73993..759b121 100644
--- a/skills/sdw-run/references/orchestrator_protocol.md
+++ b/skills/sdw-run/references/orchestrator_protocol.md
@@ -375,7 +375,7 @@ Re-executes an already delivered specification in refinement mode instead of imp
 The Harness Adapter Layer (`skills/sdw-run/scripts/harness_adapters.cjs`) abstracts environment-specific subagent dispatch mechanics, model/effort flags, and user confirmation modalities while preserving core SDW agnosticism.
 
 - **Auto-Detection (`adapter: "auto"`):** Evaluates environment and filesystem markers from the one adapter registry in `harness_adapters.cjs`. Canonical ids and registered aliases (`agy`, `deepseek-harness`, `claude`, `cursor-sdk-engine`, `cursor-cli`, `grok`, `opencode2`, `meta-muse`, `unknown`) resolve to their canonical adapter. Precedence (most specific first): `antigravity` > `dsh` > `claude-code` > `cursor-sdk` > `cursor` > `opencode` > `muse` > `generic`. Markers:
-  - `antigravity`: `ANTIGRAVITY_*` or `AGY_*` env, or `~/.gemini/antigravity`
+  - `antigravity`: session env markers `ANTIGRAVITY_CONVERSATION_ID`, `ANTIGRAVITY_ROOT_CONVERSATION_ID`, `ANTIGRAVITY_TRAJECTORY_ID`, or `ANTIGRAVITY_AGENT` (session class, outranking foreign session markers); ambient `ANTIGRAVITY_*` or `AGY_*` env; or install marker `~/.gemini/antigravity` (lower class than foreign session markers)
   - `dsh`: `DSH_USER_AGENT_SUFFIX` starting with `dsh-profile/`, `DSH_HOME` set, `$DSH_HOME/profiles`, or `~/.dsh/profiles`
   - `claude-code`: `CLAUDE_*` env
   - `cursor-sdk`: `CURSOR_SDK_*` env
@@ -384,7 +384,7 @@ The Harness Adapter Layer (`skills/sdw-run/scripts/harness_adapters.cjs`) abstra
   - `muse`: `MUSE_*` env, `$XDG_CONFIG_HOME/muse`, or `~/.config/muse`
   - `generic`: Default fallback when no specific markers match
 - **Dispatch Formatting:** CLI adapters embed the shared prompt instruction text (shell-escaped) and omit model flags for the `current` sentinel:
-  - `antigravity`: Emits `agy -p "<promptText>" [--model <model>] [--effort <effort>]` CLI execution command.
+  - `antigravity`: Emits `agy -p "<promptText>" --disable-slash-commands [--mode plan|accept-edits] [--model <model>] [--effort <effort>] [--print-timeout <Ns>]` CLI execution command. Omits `--effort` when effort is `default` or outside `none|low|medium|high|xhigh|max`, and omits `--effort` whenever `--model` already ends in `-(none|low|medium|high|xhigh|max)`. Maps read-only roles (`judge`, `reviewer`) to `--mode plan` and writer roles (`implement`, `test`, `fixer`) to `--mode accept-edits` (omitted otherwise). Emits `--print-timeout <ceil(timeoutMs/1000)>s` when a positive numeric `timeoutMs` is supplied. Never emits `--dangerously-skip-permissions` by default (operator responsibility only for isolated CI/sandbox runs). Optional `--output-format json` + `--json-schema <path>` may be used when structured output replaces free-text parsing.
   - `dsh`: Emits `dsh headless "<promptText>"` CLI execution command; model/effort stay envelope metadata.
   - `opencode`: Emits `opencode run [-m <model>] [--variant <effort>] "<promptText>"` CLI execution command.
   - `claude-code`: Emits `claude -p "<promptText>" [--model <model>]` CLI execution command.
diff --git a/skills/sdw-run/scripts/harness_adapters.cjs b/skills/sdw-run/scripts/harness_adapters.cjs
index 6b7f451..2f47dca 100644
--- a/skills/sdw-run/scripts/harness_adapters.cjs
+++ b/skills/sdw-run/scripts/harness_adapters.cjs
@@ -6,6 +6,21 @@ const os = require('os');
 const sandbox = require('./sandbox.cjs');
 
 const VALID_EFFORTS = ['low', 'medium', 'high', 'xhigh', 'max', 'default'];
+const AGY_VALID_EFFORTS = ['none', 'low', 'medium', 'high', 'xhigh', 'max'];
+const AGY_EFFORT_SUFFIX_RE = /-(?:none|low|medium|high|xhigh|max)$/;
+const AGY_ROLE_MODES = {
+  judge: 'plan',
+  reviewer: 'plan',
+  implement: 'accept-edits',
+  test: 'accept-edits',
+  fixer: 'accept-edits'
+};
+const AGY_SESSION_ENV_VARS = new Set([
+  'ANTIGRAVITY_CONVERSATION_ID',
+  'ANTIGRAVITY_ROOT_CONVERSATION_ID',
+  'ANTIGRAVITY_TRAJECTORY_ID',
+  'ANTIGRAVITY_AGENT'
+]);
 const EFFORT_RANK = ['low', 'medium', 'high', 'xhigh', 'max'];
 
 // One declarative adapter registry (spec 00133): canonical ids in precedence
@@ -63,7 +78,7 @@ function fsExists(targetPath) {
 // evidence of the harness running this session. Ambient env markers and
 // filesystem markers only show that a harness is installed.
 function isSessionEvidence(marker) {
-  return /^[A-Z][A-Z0-9_]*SESSION_ID$/.test(marker);
+  return /^[A-Z][A-Z0-9_]*SESSION_ID$/.test(marker) || AGY_SESSION_ENV_VARS.has(marker);
 }
 
 // Collects every adapter whose markers match, ordered by evidence strength:
@@ -290,11 +305,11 @@ function resolveDispatchModel(taskContext = {}, options = {}) {
   // Precedence: explicit taskContext value > resolved llmConfig/legacy/current > harness defaults > built-in.
   // Legacy knobs remain supported overrides below an explicit llmConfig value.
   const model = taskContext.model || resolvedModel || subagentDefaults.defaultModel || 'flash';
-  const requestedEffort = taskContext.requestedEffort
-    || taskContext.effort
-    || resolvedEffort
-    || subagentDefaults.defaultEffort
-    || 'low';
+  const requestedEffort = taskContext.requestedEffort !== undefined && taskContext.requestedEffort !== null
+    ? taskContext.requestedEffort
+    : (taskContext.effort !== undefined && taskContext.effort !== null
+      ? taskContext.effort
+      : (resolvedEffort || subagentDefaults.defaultEffort || 'low'));
   const resolved = resolveEffectiveEffort(requestedEffort, model, options.config || {});
   return {
     model,
@@ -331,7 +346,7 @@ function formatDispatch(adapterName, taskContext = {}, options = {}) {
   const promptText = promptFile
     ? `Read ${promptFile} and execute it exactly as written, then report back per its report contract.`
     : (taskContext.promptContent || '');
-  const { model, effort, requestedEffort, effectiveEffort } = resolveDispatchModel(taskContext, options);
+  const { model, effort, requestedEffort, effectiveEffort, llmRole } = resolveDispatchModel(taskContext, options);
   // Escape order matters: backslash first, then the characters that stay
   // shell-active inside double quotes (" $ `), so the quoted argument is inert.
   const escapedPromptText = promptText
@@ -346,9 +361,17 @@ function formatDispatch(adapterName, taskContext = {}, options = {}) {
 
   switch (target) {
     case 'antigravity': {
+      const modelHasEffortSuffix = Boolean(modelFlagValue && AGY_EFFORT_SUFFIX_RE.test(modelFlagValue));
+      const agyEffortFlagValue = !modelHasEffortSuffix && AGY_VALID_EFFORTS.includes(effort) ? effort : null;
+      const agyModeFlagValue = llmRole && AGY_ROLE_MODES[llmRole] ? AGY_ROLE_MODES[llmRole] : null;
+      const hasTimeout = typeof options.timeoutMs === 'number' && Number.isFinite(options.timeoutMs) && options.timeoutMs > 0;
+      const printTimeoutFlag = hasTimeout ? ` --print-timeout ${Math.ceil(options.timeoutMs / 1000)}s` : '';
       const command = `agy -p "${escapedPromptText}"`
+        + ' --disable-slash-commands'
+        + (agyModeFlagValue ? ` --mode ${agyModeFlagValue}` : '')
         + (modelFlagValue ? ` --model ${modelFlagValue}` : '')
-        + (effortFlagValue ? ` --effort ${effortFlagValue}` : '');
+        + (agyEffortFlagValue ? ` --effort ${agyEffortFlagValue}` : '')
+        + printTimeoutFlag;
       return {
         harness: 'antigravity',
         mode: 'cli',
@@ -517,6 +540,7 @@ module.exports = {
   resolveCanonicalAdapter,
   resolveEffectiveEffort,
   resolveDispatchModel,
+  isSessionEvidence,
   detectHarness,
   diagnoseHarness,
   formatDispatch,
diff --git a/tests/sdw_config_models.test.cjs b/tests/sdw_config_models.test.cjs
index 99363df..8e5cd6f 100644
--- a/tests/sdw_config_models.test.cjs
+++ b/tests/sdw_config_models.test.cjs
@@ -231,3 +231,79 @@ test('AC6: a missing catalog warns and does not change the exit code', (t) => {
   assert.match(text, /--models|availableModels/, 'names the remediation');
   assert.doesNotMatch(text, /is not in the catalog/, 'no model is rejected without a catalog');
 });
+
+function makeCatalogBin(t, logFile, { agyStdout = 'gemini-helium-low\ngemini-helium-medium\n', opencodeStdout = 'opencode-go/gpt-5.2\n' } = {}) {
+  const binDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00199-bin-'));
+  t.after(() => fs.rmSync(binDir, { recursive: true, force: true }));
+  const writeShim = (name, out) => {
+    const file = path.join(binDir, name);
+    const lines = String(out).split(/\r?\n/).filter(Boolean)
+      .map((line) => `printf '%s\\n' '${line.replace(/'/g, "'\\''")}'`)
+      .join('\n');
+    const body = `#!/bin/sh\necho "${name} $@" >> "${logFile}"\n${lines}\n`;
+    fs.writeFileSync(file, body, { mode: 0o755 });
+  };
+  writeShim('agy', agyStdout);
+  writeShim('opencode', opencodeStdout);
+  return binDir;
+}
+
+test('00199 AC11: under active antigravity harness, resolveModelCatalog queries agy models before opencode models', (t) => {
+  const root = makeProject(t);
+  const logFile = path.join(root, 'cli-calls.log');
+  const binDir = makeCatalogBin(t, logFile);
+  writeConfig(root, { llmConfig: { test: 'gemini-helium-low' } });
+
+  const proc = runCheck(root, ['--json'], {
+    PATH: binDir,
+    ANTIGRAVITY_CONVERSATION_ID: 'conv-00199-ac11'
+  });
+  const text = output(proc);
+  assert.equal(proc.status, 0, `expected success with agy models catalog, got ${proc.status}: ${text}`);
+  const data = JSON.parse(proc.stdout);
+  const check = (data.checks || []).find(entry => entry.id === 'llm_models_canonical');
+  assert.ok(check, 'JSON carries llm_models_canonical check');
+  assert.equal(check.source, 'agy models', `expected catalog source "agy models", got ${check.source}`);
+  const calls = fs.existsSync(logFile) ? fs.readFileSync(logFile, 'utf8').trim().split('\n').filter(Boolean) : [];
+  assert.equal(calls[0], 'agy models', `expected first CLI call to be "agy models", got ${JSON.stringify(calls)}`);
+});
+
+test('00199 AC12: --models and non-empty availableModels preserve precedence without invoking agy models', (t) => {
+  const root = makeProject(t);
+  const logFile = path.join(root, 'cli-calls.log');
+  const binDir = makeCatalogBin(t, logFile);
+
+  // Case 1: --models supplied
+  writeConfig(root, { llmConfig: { test: 'opencode-go/gpt-5.2' } });
+  const procFile = runCheck(root, ['--models', MODELS_FIXTURE, '--json'], {
+    PATH: binDir,
+    ANTIGRAVITY_CONVERSATION_ID: 'conv-00199-ac12-file'
+  });
+  assert.equal(procFile.status, 0, `expected success from --models: ${output(procFile)}`);
+  assert.equal(fs.existsSync(logFile), false, 'agy models must not be invoked when --models is supplied');
+
+  // Case 2: non-empty config.availableModels supplied
+  writeConfig(root, {
+    availableModels: ['gemini-helium-low'],
+    llmConfig: { test: 'gemini-helium-low' }
+  });
+  const procAvail = runCheck(root, ['--json'], {
+    PATH: binDir,
+    ANTIGRAVITY_CONVERSATION_ID: 'conv-00199-ac12-avail'
+  });
+  assert.equal(procAvail.status, 0, `expected success from availableModels: ${output(procAvail)}`);
+  assert.equal(fs.existsSync(logFile), false, 'agy models must not be invoked when availableModels is non-empty');
+});
+
+test('00199 AC14: llm_config_migration.md documents Profiles A, B, and C with verified agy models IDs', () => {
+  const refPath = path.resolve(SKILLS_ROOT, 'sdw-config', 'references', 'llm_config_migration.md');
+  const content = fs.readFileSync(refPath, 'utf8');
+  assert.match(content, /Profile A/i, 'documents Profile A');
+  assert.match(content, /Profile B/i, 'documents Profile B');
+  assert.match(content, /Profile C/i, 'documents Profile C');
+  assert.ok(content.includes('gemini-helium-low'), 'includes verified ID gemini-helium-low');
+  assert.ok(content.includes('gemini-helium-medium'), 'includes verified ID gemini-helium-medium');
+  assert.ok(content.includes('gemini-helium-high'), 'includes verified ID gemini-helium-high');
+  assert.ok(content.includes('gemini-4-hydrogen-'), 'includes verified Hydrogen model IDs');
+  assert.ok(content.includes('gemini-pro-orchestrator'), 'includes verified Orchestrator model ID');
+});
diff --git a/tests/sdw_effort_xhigh_max_default.test.cjs b/tests/sdw_effort_xhigh_max_default.test.cjs
index 7ccdb35..81a1e67 100644
--- a/tests/sdw_effort_xhigh_max_default.test.cjs
+++ b/tests/sdw_effort_xhigh_max_default.test.cjs
@@ -222,10 +222,17 @@ test('AC2: judge/reviewer/fixer/implement/test dispatch reaches every harness ad
         `opencode/${llmRole} command must carry --variant ${effort}: ${opencode.command}`
       );
       const antigravity = harnessAdapters.formatDispatch('antigravity', taskContext, { config });
-      assert.ok(
-        antigravity.command.includes(`--effort ${effort}`),
-        `antigravity/${llmRole} command must carry --effort ${effort}: ${antigravity.command}`
-      );
+      if (effort === 'default') {
+        assert.ok(
+          !antigravity.command.includes('--effort'),
+          `antigravity/${llmRole} command must omit --effort for sentinel "default" (spec 00199 AC4): ${antigravity.command}`
+        );
+      } else {
+        assert.ok(
+          antigravity.command.includes(`--effort ${effort}`),
+          `antigravity/${llmRole} command must carry --effort ${effort}: ${antigravity.command}`
+        );
+      }
     }
   }
 });
diff --git a/tests/sdw_harness_adapters.test.cjs b/tests/sdw_harness_adapters.test.cjs
index d7070dc..a5a4649 100644
--- a/tests/sdw_harness_adapters.test.cjs
+++ b/tests/sdw_harness_adapters.test.cjs
@@ -1330,7 +1330,7 @@ test('00133 AC5: antigravity diagnostics name the adapter, the matched marker, a
   assert.equal(diagnostics.dispatch.mode, 'cli', 'antigravity dispatches through its CLI emitter');
   assert.equal(
     diagnostics.dispatch.command,
-    'agy -p "Read .sdw/state/00133-run/task-5-impl.prompt.md and execute it exactly as written, then report back per its report contract." --effort low',
+    'agy -p "Read .sdw/state/00133-run/task-5-impl.prompt.md and execute it exactly as written, then report back per its report contract." --disable-slash-commands --mode accept-edits --effort low',
     `Diagnostics must name the exact command emitted for the task context: ${JSON.stringify(diagnostics.dispatch)}`);
 });
 
@@ -1734,3 +1734,235 @@ test('00187 AC4: an explicit configured adapter overrides session-based detectio
   assert.ok(explicitOpencode.command.startsWith('opencode run'),
     `Explicit opencode must keep its CLI command: ${explicitOpencode.command}`);
 });
+
+// --- Spec 00199: Evaluate Gemini Helium and Hydrogen models on Antigravity ---
+
+test('00199 AC1: isSessionEvidence classifies Antigravity session env vars as session evidence', () => {
+  assert.ok(harnessAdapters, 'harness_adapters module must be available');
+  assert.equal(typeof harnessAdapters.isSessionEvidence, 'function',
+    'harness_adapters must export isSessionEvidence');
+
+  const agySessionVars = [
+    'ANTIGRAVITY_CONVERSATION_ID',
+    'ANTIGRAVITY_ROOT_CONVERSATION_ID',
+    'ANTIGRAVITY_TRAJECTORY_ID',
+    'ANTIGRAVITY_AGENT'
+  ];
+  for (const key of agySessionVars) {
+    assert.equal(harnessAdapters.isSessionEvidence(key), true,
+      `Expected ${key} to be classified as session evidence`);
+  }
+
+  // Negative check: filesystem marker is not session evidence
+  assert.equal(harnessAdapters.isSessionEvidence('~/.gemini/antigravity'), false,
+    'Filesystem marker ~/.gemini/antigravity must not be classified as session evidence');
+});
+
+test('00199 AC2: detectHarness prefers antigravity over opencode when ANTIGRAVITY_CONVERSATION_ID and OPENCODE_SESSION_ID are both set', () => {
+  assert.ok(harnessAdapters, 'harness_adapters module must be available');
+  const home = isolatedHome('sdw-00199-ac2-home-');
+  const env = {
+    HOME: home,
+    ANTIGRAVITY_CONVERSATION_ID: 'conv-123',
+    OPENCODE_SESSION_ID: 'oc-456'
+  };
+  assert.equal(harnessAdapters.detectHarness(env), 'antigravity',
+    'ANTIGRAVITY_CONVERSATION_ID must beat OPENCODE_SESSION_ID in registry precedence order');
+});
+
+test('00199 AC3: detectHarness prefers opencode over ~/.gemini/antigravity install marker when OPENCODE_SESSION_ID is set', () => {
+  assert.ok(harnessAdapters, 'harness_adapters module must be available');
+  const home = isolatedHome('sdw-00199-ac3-home-');
+  fs.mkdirSync(path.join(home, '.gemini', 'antigravity'), { recursive: true });
+  const env = {
+    HOME: home,
+    OPENCODE_SESSION_ID: 'oc-789'
+  };
+  assert.equal(harnessAdapters.detectHarness(env), 'opencode',
+    'Install marker ~/.gemini/antigravity must never beat foreign OPENCODE_SESSION_ID');
+});
+
+test('00199 AC4: formatDispatch for antigravity omits --effort when effort is default or invalid', () => {
+  assert.ok(harnessAdapters, 'harness_adapters module must be available');
+  const invalidEfforts = ['default', 'turbo', 'ultra', ''];
+  for (const effort of invalidEfforts) {
+    const dispatch = harnessAdapters.formatDispatch('antigravity', {
+      taskId: 'task-1',
+      promptFile: '.sdw/state/00199/task.prompt.md',
+      model: 'gemini-helium',
+      effort
+    }, {});
+    assert.equal(dispatch.harness, 'antigravity');
+    assert.ok(!dispatch.command.includes('--effort'),
+      `Command must omit --effort for effort=${JSON.stringify(effort)}: ${dispatch.command}`);
+  }
+});
+
+test('00199 AC5: formatDispatch for antigravity emits --effort for valid efforts with unsuffixed or omitted model', () => {
+  assert.ok(harnessAdapters, 'harness_adapters module must be available');
+  const validEfforts = ['none', 'low', 'medium', 'high', 'xhigh', 'max'];
+  for (const effort of validEfforts) {
+    const withModel = harnessAdapters.formatDispatch('antigravity', {
+      taskId: 'task-1',
+      promptFile: '.sdw/state/00199/task.prompt.md',
+      model: 'gemini-helium',
+      effort
+    }, {});
+    assert.ok(withModel.command.includes(`--effort ${effort}`),
+      `Expected --effort ${effort} with unsuffixed model: ${withModel.command}`);
+
+    const withoutModel = harnessAdapters.formatDispatch('antigravity', {
+      taskId: 'task-1',
+      promptFile: '.sdw/state/00199/task.prompt.md',
+      effort
+    }, {});
+    assert.ok(withoutModel.command.includes(`--effort ${effort}`),
+      `Expected --effort ${effort} with omitted model: ${withoutModel.command}`);
+  }
+});
+
+test('00199 AC6: formatDispatch for antigravity omits --effort when model ID ends in effort suffix', () => {
+  assert.ok(harnessAdapters, 'harness_adapters module must be available');
+  const suffixes = ['none', 'low', 'medium', 'high', 'xhigh', 'max'];
+  for (const suffix of suffixes) {
+    const model = `gemini-helium-${suffix}`;
+    const dispatch = harnessAdapters.formatDispatch('antigravity', {
+      taskId: 'task-2',
+      promptFile: '.sdw/state/00199/task.prompt.md',
+      model,
+      effort: 'high'
+    }, {});
+    assert.equal(dispatch.harness, 'antigravity');
+    assert.ok(dispatch.command.includes(`--model ${model}`),
+      `Command must keep --model ${model}: ${dispatch.command}`);
+    assert.ok(!dispatch.command.includes('--effort'),
+      `Command must omit --effort for suffixed model ${model}: ${dispatch.command}`);
+  }
+});
+
+test('00199 AC7: formatDispatch for antigravity includes --disable-slash-commands', () => {
+  assert.ok(harnessAdapters, 'harness_adapters module must be available');
+  const dispatch = harnessAdapters.formatDispatch('antigravity', {
+    taskId: 'task-2',
+    promptFile: '.sdw/state/00199/task.prompt.md',
+    model: 'gemini-helium',
+    effort: 'low'
+  }, {});
+  assert.equal(dispatch.harness, 'antigravity');
+  assert.ok(dispatch.command.includes('--disable-slash-commands'),
+    `Command must include --disable-slash-commands: ${dispatch.command}`);
+});
+
+test('00199 AC8: formatDispatch for antigravity maps read-only roles (judge, reviewer) to --mode plan', () => {
+  assert.ok(harnessAdapters, 'harness_adapters module must be available');
+  for (const role of ['judge', 'reviewer']) {
+    const dispatch = harnessAdapters.formatDispatch('antigravity', {
+      taskId: 'task-2',
+      role,
+      promptFile: '.sdw/state/00199/task.prompt.md',
+      model: 'gemini-helium',
+      effort: 'low'
+    }, {});
+    assert.equal(dispatch.harness, 'antigravity');
+    assert.ok(dispatch.command.includes('--mode plan'),
+      `Role ${role} must map to --mode plan: ${dispatch.command}`);
+  }
+});
+
+test('00199 AC9: formatDispatch for antigravity maps writer roles (implement, test, fixer) to --mode accept-edits', () => {
+  assert.ok(harnessAdapters, 'harness_adapters module must be available');
+  for (const role of ['implement', 'test', 'fixer']) {
+    const dispatch = harnessAdapters.formatDispatch('antigravity', {
+      taskId: 'task-2',
+      role,
+      promptFile: '.sdw/state/00199/task.prompt.md',
+      model: 'gemini-helium',
+      effort: 'low'
+    }, {});
+    assert.equal(dispatch.harness, 'antigravity');
+    assert.ok(dispatch.command.includes('--mode accept-edits'),
+      `Role ${role} must map to --mode accept-edits: ${dispatch.command}`);
+  }
+});
+
+test('00199 AC10: formatDispatch for antigravity emits --print-timeout ceil(timeoutMs/1000)s for positive timeoutMs', () => {
+  assert.ok(harnessAdapters, 'harness_adapters module must be available');
+  const d1 = harnessAdapters.formatDispatch('antigravity', {
+    taskId: 'task-2',
+    promptFile: '.sdw/state/00199/task.prompt.md',
+    model: 'gemini-helium',
+    effort: 'low'
+  }, { timeoutMs: 120000 });
+  assert.ok(d1.command.includes('--print-timeout 120s'),
+    `Expected --print-timeout 120s: ${d1.command}`);
+
+  const d2 = harnessAdapters.formatDispatch('antigravity', {
+    taskId: 'task-2',
+    promptFile: '.sdw/state/00199/task.prompt.md',
+    model: 'gemini-helium',
+    effort: 'low'
+  }, { timeoutMs: 1501 });
+  assert.ok(d2.command.includes('--print-timeout 2s'),
+    `Expected --print-timeout 2s (ceil(1501/1000)): ${d2.command}`);
+
+  for (const invalid of [0, -1000, undefined, null]) {
+    const d = harnessAdapters.formatDispatch('antigravity', {
+      taskId: 'task-2',
+      promptFile: '.sdw/state/00199/task.prompt.md',
+      model: 'gemini-helium',
+      effort: 'low'
+    }, { timeoutMs: invalid });
+    assert.ok(!d.command.includes('--print-timeout'),
+      `Expected no --print-timeout for timeoutMs=${invalid}: ${d.command}`);
+  }
+});
+
+test('00199 AC13: non-Antigravity adapters preserve dispatch command shapes and confirmation modalities', () => {
+  assert.ok(harnessAdapters, 'harness_adapters module must be available');
+  const expected = {
+    dsh: { mode: 'cli', prefix: 'dsh headless ', confirm: 'readline' },
+    'claude-code': { mode: 'cli', prefix: 'claude -p ', confirm: 'readline' },
+    'cursor-sdk': { mode: 'instruction', confirm: 'readline' },
+    cursor: { mode: 'cli', prefix: 'agent -p ', confirm: 'readline' },
+    opencode: { mode: 'cli', prefix: 'opencode run ', confirm: 'readline' },
+    muse: { mode: 'cli', confirm: 'readline' },
+    generic: { mode: 'instruction', confirm: 'readline' }
+  };
+
+  for (const [adapter, spec] of Object.entries(expected)) {
+    const dispatch = harnessAdapters.formatDispatch(adapter, {
+      taskId: 'task-13',
+      role: 'implement',
+      promptFile: '.sdw/state/00199/task.prompt.md',
+      model: 'test-model',
+      effort: 'low'
+    }, { timeoutMs: 60000 });
+    assert.equal(dispatch.harness, adapter, `Expected harness ${adapter}`);
+    assert.equal(dispatch.mode, spec.mode, `Expected mode ${spec.mode} for ${adapter}`);
+    const text = dispatch.command || dispatch.instruction || '';
+    if (spec.prefix) {
+      assert.ok(text.startsWith(spec.prefix), `Expected ${adapter} command to start with "${spec.prefix}": ${text}`);
+    }
+    assert.ok(!text.includes('--disable-slash-commands'), `${adapter} must not emit --disable-slash-commands: ${text}`);
+    assert.ok(!text.includes('--mode accept-edits'), `${adapter} must not emit --mode accept-edits: ${text}`);
+    assert.ok(!text.includes('--print-timeout'), `${adapter} must not emit --print-timeout: ${text}`);
+    const confirm = harnessAdapters.formatConfirmation(adapter, { question: 'Proceed?' });
+    assert.equal(confirm.modality, spec.confirm, `Expected confirmation modality ${spec.confirm} for ${adapter}`);
+  }
+});
+
+test('00199 AC15: orchestrator_protocol.md documents updated Antigravity session markers and agy -p dispatch contract', () => {
+  const protocolPath = path.resolve(__dirname, '../skills/sdw-run/references/orchestrator_protocol.md');
+  const content = fs.readFileSync(protocolPath, 'utf8');
+  for (const marker of [
+    'ANTIGRAVITY_CONVERSATION_ID',
+    'ANTIGRAVITY_ROOT_CONVERSATION_ID',
+    'ANTIGRAVITY_TRAJECTORY_ID',
+    'ANTIGRAVITY_AGENT'
+  ]) {
+    assert.ok(content.includes(marker), `orchestrator_protocol.md must document ${marker}`);
+  }
+  assert.ok(content.includes('--disable-slash-commands'), 'orchestrator_protocol.md must document --disable-slash-commands');
+  assert.ok(content.includes('--mode'), 'orchestrator_protocol.md must document --mode');
+  assert.ok(content.includes('--print-timeout'), 'orchestrator_protocol.md must document --print-timeout');
+});

```

## Qualitative evaluation instructions (sdw-rules harness)
Load and apply the `sdw-rules` skill (located at `skills/sdw-rules/SKILL.md` or `.agents/skills/sdw-rules/SKILL.md`) and its anti-patterns reference (`skills/sdw-rules/references/anti_patterns.md`).
Conduct an in-depth qualitative evaluation across the following dimensions:
1. Strict Acceptance Criteria verification against actual diff and touched files (verify each criterion independently with concrete file and diff citations).
2. Code quality, correctness, and implementation soundness.
3. Best practices, idioms, and design consistency.
4. Performance efficiency and unnecessary computational overhead.
5. Redundancy, duplicated logic, and repeated function calls.
6. Simplicity and anti-overengineering (enforce YAGNI; flag excessive abstractions or single-use patterns per sdw-rules).
7. File organization and modular structure.

## Output contract
Reply with JSON only, no prose around it:
```json
{
  "score": 0,
  "verdicts": [
    { "id": "AC1", "verdict": "verified", "evidence": "path/to/file:line" }
  ],
  "qualitativeFindings": {
    "quality": "assessment of code quality and correctness",
    "simplicity": "YAGNI compliance assessment",
    "performance": "efficiency assessment"
  },
  "notes": "optional short justification"
}
```

## Rules
- `score` is an integer from 0 to 10 and must equal round(verified criteria / total criteria * 10).
- Every criterion above appears exactly once in `verdicts`, with `verdict` set to `verified` or `failed`.
- `evidence` cites a file path from the diff; when failing, state the missing behaviour instead.
- Judge the criteria and the diff only. Never assume work that is not visible in the diff.
- When the diff is truncated, judge only what is visible and say so in `notes`.

## Step 4 Test Gate (reusable)
- Step 4 test gate passed on the identical tree. Rely on this gate result as evidence for the delivered change.
- Recorded gate: status passed; scope affected; selected suites ; total tests 167; duration 149562 ms.
- Do not rerun the full test suite. You may run affected or targeted suites only.
