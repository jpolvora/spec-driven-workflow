# Conformance judge — 00133-us-201-harness-auto-detection-add-agy-d

You are an independent acceptance-criteria judge. Decide, for every criterion below, whether the provided diff satisfies it.

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Criticity: strict
A criterion passes only when the diff contains the behaviour the criterion demands, including its failure path.

## Acceptance criteria (7)
- AC1: When an adapter name is given as a canonical id or a registered alias (`agy`, `antigravity`, `dsh`, `deepseek-harness`, `muse`, `meta-muse`, `grok`, `cursor`, `cursor-cli`, `cursor-sdk`, `cursor-sdk-engine`, `opencode`, `opencode2`, `claude`, `claude-code`, `unknown`, `generic`), the system shall resolve it to the documented canonical adapter.
- AC2: When only the markers of one adapter are present, the system shall detect that adapter, with a per-adapter test setting only those markers.
- AC3: When markers of more than one adapter match, the system shall resolve the winner by the documented precedence order and diagnostics shall name every matching adapter and marker.
- AC4: When no adapter markers match, the system shall resolve to `generic` and diagnostics shall list the inspected markers.
- AC5: When harness diagnostics are requested for a task context, the system shall name the resolved adapter, the matched marker (or none), and the emitted dispatch command.
- AC6: The system shall drive `VALID_ADAPTERS` and the `harness.adapter` config schema enum from the one registry, so no adapter id or alias exists in one place but not another.
- AC7: The system shall pass `node skills/sdw-rules/scripts/sdw_rules.cjs doctor` and `npm test`.

## Code diff (6 file(s), 58628 byte(s))

### Touched files
- .sdw/config.schema.json
- skills/sdw-config/references/config.schema.json
- skills/sdw-config/scripts/sdw_config.cjs
- skills/sdw-run/references/orchestrator_protocol.md
- skills/sdw-run/scripts/harness_adapters.cjs
- tests/sdw_harness_adapters.test.cjs

```diff
diff --git a/.sdw/config.schema.json b/.sdw/config.schema.json
index dd77b6b..59c173c 100644
--- a/.sdw/config.schema.json
+++ b/.sdw/config.schema.json
@@ -504,11 +504,22 @@
           "enum": [
             "auto",
             "antigravity",
+            "dsh",
             "claude-code",
-            "opencode",
+            "cursor-sdk",
             "cursor",
+            "opencode",
+            "muse",
             "generic",
-            "dsh"
+            "agy",
+            "deepseek-harness",
+            "claude",
+            "cursor-sdk-engine",
+            "cursor-cli",
+            "grok",
+            "opencode2",
+            "meta-muse",
+            "unknown"
           ],
           "default": "auto",
           "description": "Active agent harness adapter. Defaults to auto-detection."
diff --git a/skills/sdw-config/references/config.schema.json b/skills/sdw-config/references/config.schema.json
index dd77b6b..59c173c 100644
--- a/skills/sdw-config/references/config.schema.json
+++ b/skills/sdw-config/references/config.schema.json
@@ -504,11 +504,22 @@
           "enum": [
             "auto",
             "antigravity",
+            "dsh",
             "claude-code",
-            "opencode",
+            "cursor-sdk",
             "cursor",
+            "opencode",
+            "muse",
             "generic",
-            "dsh"
+            "agy",
+            "deepseek-harness",
+            "claude",
+            "cursor-sdk-engine",
+            "cursor-cli",
+            "grok",
+            "opencode2",
+            "meta-muse",
+            "unknown"
           ],
           "default": "auto",
           "description": "Active agent harness adapter. Defaults to auto-detection."
diff --git a/skills/sdw-config/scripts/sdw_config.cjs b/skills/sdw-config/scripts/sdw_config.cjs
index 42c7070..585e52e 100644
--- a/skills/sdw-config/scripts/sdw_config.cjs
+++ b/skills/sdw-config/scripts/sdw_config.cjs
@@ -18,6 +18,25 @@ const configDefaults = require('./config_defaults.cjs');
 const LLM_ROLES = (llmConfigHelper && llmConfigHelper.LLM_ROLES) || ['orch', 'implement', 'test', 'judge', 'reviewer', 'fixer', 'ship', 'retro', 'refine'];
 const VALID_LLM_EFFORTS = (llmConfigHelper && llmConfigHelper.VALID_EFFORTS) || ['low', 'medium', 'high', 'xhigh', 'max', 'default'];
 
+// Spec 00133 AC6: the harness.adapter enum is driven by the one adapter
+// registry in sdw-run (VALID_ADAPTERS: 'auto' sentinel, canonical ids, then
+// aliases, all in registry order). The literal fallback only covers a
+// standalone sdw-config install without its sibling sdw-run skill.
+let harnessAdaptersFromRegistry = null;
+try {
+  const harnessAdapters = require('../../sdw-run/scripts/harness_adapters.cjs');
+  if (harnessAdapters && Array.isArray(harnessAdapters.VALID_ADAPTERS) && harnessAdapters.VALID_ADAPTERS.length > 0) {
+    harnessAdaptersFromRegistry = [...harnessAdapters.VALID_ADAPTERS];
+  }
+} catch (_) {
+  harnessAdaptersFromRegistry = null;
+}
+const HARNESS_ADAPTERS = harnessAdaptersFromRegistry || [
+  'auto',
+  'antigravity', 'dsh', 'claude-code', 'cursor-sdk', 'cursor', 'opencode', 'muse', 'generic',
+  'agy', 'deepseek-harness', 'claude', 'cursor-sdk-engine', 'cursor-cli', 'grok', 'opencode2', 'meta-muse', 'unknown'
+];
+
 function resolveLlmConfig(a, b) {
   if (llmConfigHelper && typeof llmConfigHelper.resolveLlmConfig === 'function') {
     return llmConfigHelper.resolveLlmConfig(a, b);
@@ -903,15 +922,7 @@ const DEFAULT_SCHEMA = {
       "properties": {
         "adapter": {
           "type": "string",
-          "enum": [
-            "auto",
-            "antigravity",
-            "claude-code",
-            "opencode",
-            "cursor",
-            "generic",
-            "dsh"
-          ],
+          "enum": [...HARNESS_ADAPTERS],
           "default": "auto",
           "description": "Active agent harness adapter. Defaults to auto-detection."
         },
@@ -1224,7 +1235,7 @@ function validateConfigSchema(config, projectRoot) {
       errors.push('Property "harness" must be an object.');
     } else {
       if ('adapter' in config.harness) {
-        const allowedAdapters = ['auto', 'antigravity', 'claude-code', 'opencode', 'cursor', 'generic', 'dsh'];
+        const allowedAdapters = HARNESS_ADAPTERS;
         if (typeof config.harness.adapter !== 'string' || !allowedAdapters.includes(config.harness.adapter)) {
           errors.push(`Property "harness.adapter" must be one of: ${allowedAdapters.join(', ')}.`);
         }
diff --git a/skills/sdw-run/references/orchestrator_protocol.md b/skills/sdw-run/references/orchestrator_protocol.md
index 914dee5..97c0482 100644
--- a/skills/sdw-run/references/orchestrator_protocol.md
+++ b/skills/sdw-run/references/orchestrator_protocol.md
@@ -338,12 +338,14 @@ Re-executes an already delivered specification in refinement mode instead of imp
 
 The Harness Adapter Layer (`skills/sdw-run/scripts/harness_adapters.cjs`) abstracts environment-specific subagent dispatch mechanics, model/effort flags, and user confirmation modalities while preserving core SDW agnosticism.
 
-- **Auto-Detection (`adapter: "auto"`):** Evaluates environment markers:
-  - `antigravity`: `ANTIGRAVITY_APP` or `AGY_SESSION_ID`
-  - `dsh`: `DSH_USER_AGENT_SUFFIX` starting with `dsh-profile/` (env-only; no filesystem fallback)
-  - `claude-code`: `CLAUDE_CODE` or `CLAUDE_PROJECT_DIR`
-  - `opencode`: `OPENCODE_API_KEY` or `OPENCODE_RUN`
-  - `cursor`: `CURSOR_PROJECT_DIR`
+- **Auto-Detection (`adapter: "auto"`):** Evaluates environment and filesystem markers from the one adapter registry in `harness_adapters.cjs`. Canonical ids and registered aliases (`agy`, `deepseek-harness`, `claude`, `cursor-sdk-engine`, `cursor-cli`, `grok`, `opencode2`, `meta-muse`, `unknown`) resolve to their canonical adapter. Precedence (most specific first): `antigravity` > `dsh` > `claude-code` > `cursor-sdk` > `cursor` > `opencode` > `muse` > `generic`. Markers:
+  - `antigravity`: `ANTIGRAVITY_*` or `AGY_*` env, or `~/.gemini/antigravity`
+  - `dsh`: `DSH_USER_AGENT_SUFFIX` starting with `dsh-profile/`, `DSH_HOME` set, `$DSH_HOME/profiles`, or `~/.dsh/profiles`
+  - `claude-code`: `CLAUDE_*` env
+  - `cursor-sdk`: `CURSOR_SDK_*` env
+  - `cursor`: `CURSOR_*` (except `CURSOR_SDK_*`) or `GROK_*` env
+  - `opencode`: `OPENCODE_*` env
+  - `muse`: `MUSE_*` env, `$XDG_CONFIG_HOME/muse`, or `~/.config/muse`
   - `generic`: Default fallback when no specific markers match
 - **Dispatch Formatting:** CLI adapters embed the shared prompt instruction text (shell-escaped) and omit model flags for the `current` sentinel:
   - `antigravity`: Emits `agy -p "<promptText>" [--model <model>] [--effort <effort>]` CLI execution command.
@@ -351,12 +353,14 @@ The Harness Adapter Layer (`skills/sdw-run/scripts/harness_adapters.cjs`) abstra
   - `opencode`: Emits `opencode run [-m <model>] [--variant <effort>] "<promptText>"` CLI execution command.
   - `claude-code`: Emits `claude -p "<promptText>" [--model <model>]` CLI execution command.
   - `cursor`: Emits `agent -p --trust --force [--model <model>] "<promptText>"` CLI execution command.
+  - `muse`: Emits `muse exec [--model <model>] [--reasoning-effort <effort>] "<promptText>"` CLI execution command.
+  - `cursor-sdk`: Emits an instruction-mode envelope (no CLI binary exists; same envelope shape as `generic` with `harness: cursor-sdk`).
   - `generic`: Emits generic child process execution instruction.
 - **Model & Effort Precedence:**
   1. Specification frontmatter overrides (`model: ...`, `effort: ...`).
   2. Project configuration defaults (`harness.subagent.defaultModel`, `harness.subagent.defaultEffort`).
   3. Built-in defaults (`model: "flash"`, `effort: "low"`).
-- **Confirmation Modality:** Maps to `ask_question` in Antigravity and interactive `readline` in generic/terminal environments (including `dsh`, `claude-code`, `opencode`, and `cursor`).
+- **Confirmation Modality:** Maps to `ask_question` in Antigravity and interactive `readline` in generic/terminal environments (including `dsh`, `claude-code`, `opencode`, `cursor`, `cursor-sdk`, and `muse`).
 
 
 
diff --git a/skills/sdw-run/scripts/harness_adapters.cjs b/skills/sdw-run/scripts/harness_adapters.cjs
index dc4b719..e889a8c 100644
--- a/skills/sdw-run/scripts/harness_adapters.cjs
+++ b/skills/sdw-run/scripts/harness_adapters.cjs
@@ -5,9 +5,40 @@ const path = require('path');
 const os = require('os');
 const sandbox = require('./sandbox.cjs');
 
-const VALID_ADAPTERS = ['auto', 'antigravity', 'claude-code', 'opencode', 'cursor', 'generic', 'dsh'];
 const VALID_EFFORTS = ['low', 'medium', 'high', 'xhigh', 'max', 'default'];
 
+// One declarative adapter registry (spec 00133): canonical ids in precedence
+// order (most specific first; generic is the fallback), registered aliases,
+// and env prefixes per adapter. VALID_ADAPTERS, alias resolution, and
+// detection all read this table.
+const ADAPTER_REGISTRY = [
+  { id: 'antigravity', aliases: ['agy'], envPrefixes: ['ANTIGRAVITY_', 'AGY_'] },
+  { id: 'dsh', aliases: ['deepseek-harness'], envPrefixes: [] },
+  { id: 'claude-code', aliases: ['claude'], envPrefixes: ['CLAUDE_'] },
+  { id: 'cursor-sdk', aliases: ['cursor-sdk-engine'], envPrefixes: ['CURSOR_SDK_'] },
+  { id: 'cursor', aliases: ['cursor-cli', 'grok'], envPrefixes: ['CURSOR_', 'GROK_'] },
+  { id: 'opencode', aliases: ['opencode2'], envPrefixes: ['OPENCODE_'] },
+  { id: 'muse', aliases: ['meta-muse'], envPrefixes: ['MUSE_'] },
+  { id: 'generic', aliases: ['unknown'], envPrefixes: [] }
+];
+const CANONICAL_ADAPTERS = ADAPTER_REGISTRY.map((entry) => entry.id);
+const ADAPTER_ALIASES = {};
+for (const entry of ADAPTER_REGISTRY) {
+  for (const alias of entry.aliases) ADAPTER_ALIASES[alias] = entry.id;
+}
+const VALID_ADAPTERS = [
+  'auto',
+  ...CANONICAL_ADAPTERS,
+  ...ADAPTER_REGISTRY.flatMap((entry) => entry.aliases)
+];
+
+function resolveCanonicalAdapter(name) {
+  if (typeof name !== 'string') return null;
+  if (name === 'auto') return 'auto';
+  if (CANONICAL_ADAPTERS.includes(name)) return name;
+  return ADAPTER_ALIASES[name] || null;
+}
+
 // Single sandbox-root flag shared by every follow-up command emitter
 // (sdw_run, score_evaluator, review_evaluator). Emits --root only when
 // root is a sandbox clone (CR-002: one copy, no drift).
@@ -19,55 +50,123 @@ function followUpRootFlag(root) {
   }
 }
 
-/**
- * Detects the active runtime agent harness by inspecting environment variables and process markers (AC2).
- * 
- * @param {object} [env=process.env]
- * @param {object} [options={}]
- * @returns {string} One of: 'antigravity', 'dsh', 'claude-code', 'opencode', 'cursor', 'generic'
- */
-function detectHarness(env = process.env, options = {}) {
-  if (!env || typeof env !== 'object') {
-    return 'generic';
+function fsExists(targetPath) {
+  try {
+    return fs.existsSync(targetPath);
+  } catch (_) {
+    return false;
   }
+}
 
-  // Antigravity environment detection (env vars or filesystem marker)
-  if (env.ANTIGRAVITY_APP || env.AGY_SESSION_ID) {
-    return 'antigravity';
+// Collects every adapter whose markers match, in registry (precedence)
+// order. Detection is a pure function of the passed env and homedir.
+function collectHarnessMatches(env, options = {}) {
+  if (!env || typeof env !== 'object') {
+    return [];
   }
-
   const homedir = options.homedir || (env === process.env ? os.homedir() : (env.HOME || env.USERPROFILE));
-  if (homedir) {
-    try {
-      if (fs.existsSync(path.join(homedir, '.gemini', 'antigravity'))) {
-        return 'antigravity';
+  const matches = [];
+  for (const entry of ADAPTER_REGISTRY) {
+    if (entry.id === 'generic') continue;
+    const markers = [];
+    if (entry.id === 'dsh') {
+      if (typeof env.DSH_USER_AGENT_SUFFIX === 'string' && env.DSH_USER_AGENT_SUFFIX.startsWith('dsh-profile/')) {
+        markers.push('DSH_USER_AGENT_SUFFIX');
+      }
+      if (typeof env.DSH_HOME === 'string' && env.DSH_HOME) {
+        markers.push('DSH_HOME');
+      }
+    } else if (entry.envPrefixes.length > 0) {
+      for (const key of Object.keys(env)) {
+        if (!env[key]) continue;
+        // CURSOR_SDK_* belongs to cursor-sdk, not the broader CURSOR_* prefix.
+        if (entry.id === 'cursor' && key.startsWith('CURSOR_SDK_')) continue;
+        if (entry.envPrefixes.some((prefix) => key.startsWith(prefix))) {
+          markers.push(key);
+        }
       }
-    } catch (_) {
-      // ignore fs errors
+    }
+    if (homedir) {
+      if (entry.id === 'antigravity' && fsExists(path.join(homedir, '.gemini', 'antigravity'))) {
+        markers.push('~/.gemini/antigravity');
+      }
+      if (entry.id === 'dsh' && fsExists(path.join(homedir, '.dsh', 'profiles'))) {
+        markers.push('~/.dsh/profiles');
+      }
+      if (entry.id === 'muse' && fsExists(path.join(homedir, '.config', 'muse'))) {
+        markers.push('~/.config/muse');
+      }
+    }
+    if (entry.id === 'dsh' && typeof env.DSH_HOME === 'string' && env.DSH_HOME
+      && fsExists(path.join(env.DSH_HOME, 'profiles'))) {
+      markers.push('$DSH_HOME/profiles');
+    }
+    if (entry.id === 'muse' && typeof env.XDG_CONFIG_HOME === 'string' && env.XDG_CONFIG_HOME
+      && fsExists(path.join(env.XDG_CONFIG_HOME, 'muse'))) {
+      markers.push('$XDG_CONFIG_HOME/muse');
+    }
+    if (markers.length > 0) {
+      matches.push({ adapter: entry.id, markers });
     }
   }
+  return matches;
+}
 
-  // dsh environment detection (env marker only, no filesystem fallback)
-  if (typeof env.DSH_USER_AGENT_SUFFIX === 'string' && env.DSH_USER_AGENT_SUFFIX.startsWith('dsh-profile/')) {
-    return 'dsh';
-  }
-
-  // Claude Code environment detection
-  if (env.CLAUDE_CODE || env.CLAUDE_PROJECT_DIR) {
-    return 'claude-code';
-  }
-
-  // OpenCode environment detection
-  if (env.OPENCODE_API_KEY || env.OPENCODE_RUN) {
-    return 'opencode';
+// Every marker detection inspects, derived from the registry prefixes plus
+// the special env/fs markers collectHarnessMatches checks per adapter.
+function inspectedHarnessMarkers() {
+  const markers = [];
+  for (const entry of ADAPTER_REGISTRY) {
+    if (entry.id === 'generic') continue;
+    for (const prefix of entry.envPrefixes) markers.push(`${prefix}*`);
+    if (entry.id === 'antigravity') markers.push('~/.gemini/antigravity');
+    if (entry.id === 'dsh') {
+      markers.push('DSH_USER_AGENT_SUFFIX', 'DSH_HOME', '~/.dsh/profiles', '$DSH_HOME/profiles');
+    }
+    if (entry.id === 'muse') markers.push('~/.config/muse', '$XDG_CONFIG_HOME/muse');
   }
+  return markers;
+}
 
-  // Cursor environment detection
-  if (env.CURSOR_PROJECT_DIR) {
-    return 'cursor';
+/**
+ * Diagnoses harness detection (spec 00133 AC3/AC4/AC5): the resolved adapter,
+ * every matching adapter with its matched markers in precedence order, every
+ * marker detection inspected, the winner's first matched marker (null when
+ * generic), and, when options.taskContext is given, the dispatch envelope
+ * formatDispatch emits for that adapter and task context. Reads the same
+ * registry/matches as detectHarness, so the winner can never diverge from
+ * detection.
+ *
+ * @param {object} [env=process.env]
+ * @param {object} [options={}]
+ * @param {object} [options.taskContext] - Task context to emit dispatch for (AC5)
+ * @returns {{adapter: string, matches: Array<{adapter: string, markers: string[]}>, inspectedMarkers: string[], marker: string|null, dispatch?: object}}
+ */
+function diagnoseHarness(env = process.env, options = {}) {
+  const matches = collectHarnessMatches(env, options);
+  const adapter = matches.length > 0 ? matches[0].adapter : 'generic';
+  const diagnostics = {
+    adapter,
+    matches,
+    inspectedMarkers: inspectedHarnessMarkers(),
+    marker: matches.length > 0 ? matches[0].markers[0] : null
+  };
+  if (options.taskContext) {
+    const { taskContext, ...dispatchOptions } = options;
+    diagnostics.dispatch = formatDispatch(adapter, taskContext, { ...dispatchOptions, env });
   }
+  return diagnostics;
+}
 
-  return 'generic';
+/**
+ * Detects the active runtime agent harness by inspecting environment variables and process markers (AC2).
+ *
+ * @param {object} [env=process.env]
+ * @param {object} [options={}]
+ * @returns {string} One of the canonical adapter ids in ADAPTER_REGISTRY
+ */
+function detectHarness(env = process.env, options = {}) {
+  return diagnoseHarness(env, options).adapter;
 }
 
 // Spec 00080 AC3: map dispatch task roles to llmConfig roles.
@@ -134,9 +233,12 @@ function formatDispatch(adapterName, taskContext = {}, options = {}) {
     target = detectHarness(options.env || process.env, options);
   }
 
-  if (!VALID_ADAPTERS.includes(target)) {
+  const canonical = resolveCanonicalAdapter(target);
+  if (!canonical || canonical === 'auto') {
     console.warn(`[sdw-harness] Warning: Unrecognized harness adapter "${target}". Falling back to generic.`);
     target = 'generic';
+  } else {
+    target = canonical;
   }
 
   const promptFile = taskContext.promptFile || '';
@@ -220,6 +322,34 @@ function formatDispatch(adapterName, taskContext = {}, options = {}) {
       };
     }
 
+    case 'muse': {
+      const command = 'muse exec'
+        + (modelFlagValue ? ` --model ${modelFlagValue}` : '')
+        + (effortFlagValue ? ` --reasoning-effort ${effortFlagValue}` : '')
+        + ` "${escapedPromptText}"`;
+      return {
+        harness: 'muse',
+        mode: 'cli',
+        command,
+        model,
+        effort
+      };
+    }
+
+    case 'cursor-sdk': {
+      const instruction = promptFile
+        ? `Read ${promptFile} and execute it exactly as written, then report back per its report contract.`
+        : (promptText || `Execute task: ${taskContext.taskId || 'unspecified'}`);
+      return {
+        harness: 'cursor-sdk',
+        mode: 'instruction',
+        instruction,
+        promptFile,
+        model,
+        effort
+      };
+    }
+
     case 'generic':
     default: {
       const instruction = promptFile
@@ -249,6 +379,15 @@ function formatConfirmation(adapterName, promptContext = {}, options = {}) {
   let target = adapterName;
   if (!target || target === 'auto') {
     target = detectHarness(options.env || process.env, options);
+  } else {
+    const canonical = resolveCanonicalAdapter(target);
+    if (!canonical || canonical === 'auto') {
+      return {
+        harness: 'generic',
+        modality: 'default'
+      };
+    }
+    target = canonical;
   }
 
   if (target === 'antigravity') {
@@ -260,24 +399,22 @@ function formatConfirmation(adapterName, promptContext = {}, options = {}) {
     };
   }
 
-  if (target === 'generic' || target === 'claude-code' || target === 'opencode' || target === 'cursor' || target === 'dsh') {
-    return {
-      harness: target,
-      modality: 'readline',
-      prompt: promptContext.question
-    };
-  }
-
   return {
-    harness: 'generic',
-    modality: 'default'
+    harness: target,
+    modality: 'readline',
+    prompt: promptContext.question
   };
 }
 
 module.exports = {
   VALID_ADAPTERS,
   VALID_EFFORTS,
+  ADAPTER_REGISTRY,
+  CANONICAL_ADAPTERS,
+  ADAPTER_ALIASES,
+  resolveCanonicalAdapter,
   detectHarness,
+  diagnoseHarness,
   formatDispatch,
   formatConfirmation,
   followUpRootFlag
diff --git a/tests/sdw_harness_adapters.test.cjs b/tests/sdw_harness_adapters.test.cjs
index f3900c7..f26b403 100644
--- a/tests/sdw_harness_adapters.test.cjs
+++ b/tests/sdw_harness_adapters.test.cjs
@@ -5,6 +5,7 @@ const assert = require('node:assert/strict');
 const fs = require('fs');
 const path = require('path');
 const os = require('os');
+const { execFileSync } = require('child_process');
 
 function setupWorkspace(configOverride = {}) {
   const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-harness-test-'));
@@ -311,20 +312,22 @@ test('AC10: Harness configuration properties registered in .sdw/config.schema.js
 
   assert.ok(schema.properties.harness, 'Schema must define harness property');
   assert.ok(schema.properties.harness.properties.adapter, 'Schema must define harness.adapter');
-  const expectedAdapters = ['auto', 'antigravity', 'claude-code', 'opencode', 'cursor', 'generic', 'dsh'];
+  // Spec 00133 AC6 supersedes the fixed 00078 adapter list: the enum is driven
+  // by the adapter registry (canonical ids plus registered aliases), so this
+  // legacy test only pins that the 00078 canonical values stay accepted. The
+  // registry-driven enumeration is asserted by the 00133 AC6 tests below.
+  const legacyCanonicalAdapters = ['auto', 'antigravity', 'claude-code', 'opencode', 'cursor', 'generic', 'dsh'];
   const schemaEnum = schema.properties.harness.properties.adapter.enum;
-  assert.equal(schemaEnum.length, expectedAdapters.length, 'Schema adapter enum must list exactly the known adapters');
-  for (const adapter of expectedAdapters) {
-    assert.ok(schemaEnum.includes(adapter), `Schema adapter enum must include "${adapter}"`);
+  for (const adapter of legacyCanonicalAdapters) {
+    assert.ok(schemaEnum.includes(adapter), `Schema adapter enum must keep accepting "${adapter}"`);
   }
   assert.ok(schema.properties.harness.properties.subagent, 'Schema must define harness.subagent');
 
   // Also verify sdw_config.DEFAULT_SCHEMA has harness property
   assert.ok(sdwConfig.DEFAULT_SCHEMA.properties.harness, 'DEFAULT_SCHEMA must define harness property');
   const defaultEnum = sdwConfig.DEFAULT_SCHEMA.properties.harness.properties.adapter.enum;
-  assert.equal(defaultEnum.length, expectedAdapters.length, 'DEFAULT_SCHEMA adapter enum must list exactly the known adapters');
-  for (const adapter of expectedAdapters) {
-    assert.ok(defaultEnum.includes(adapter), `DEFAULT_SCHEMA adapter enum must include "${adapter}"`);
+  for (const adapter of legacyCanonicalAdapters) {
+    assert.ok(defaultEnum.includes(adapter), `DEFAULT_SCHEMA adapter enum must keep accepting "${adapter}"`);
   }
 });
 
@@ -467,29 +470,34 @@ test('00091 AC2: auto detection returns dsh for DSH_USER_AGENT_SUFFIX with dsh-p
   assert.equal(dispatch.mode, 'cli');
 });
 
-test('00091 AC3: no dsh detection without the dsh-profile/ prefix, and no ~/.dsh filesystem fallback', () => {
+test('00091 AC3 (env-only premise superseded by 00133 AC2): dsh gains DSH_HOME and profiles filesystem markers', () => {
   assert.ok(harnessAdapters, 'harness_adapters module must be available');
 
-  // Fake home carrying only an installation marker ~/.dsh (no session marker)
+  // Spec 00133 deliberate behavior change: dsh is no longer env-only. A dsh
+  // installation marker (~/.dsh/profiles or $DSH_HOME/profiles) now detects dsh,
+  // so the former "installation on disk must not detect dsh" premise is retired.
+
+  // Home carrying only the installation marker ~/.dsh/profiles detects dsh
   const fakeHome = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-fake-dsh-home-'));
   fs.mkdirSync(path.join(fakeHome, '.dsh', 'profiles', 'headless'), { recursive: true });
+  assert.equal(harnessAdapters.detectHarness({ HOME: fakeHome }), 'dsh');
+  assert.equal(harnessAdapters.detectHarness({}, { homedir: fakeHome }), 'dsh');
+  assert.equal(harnessAdapters.detectHarness({ HOME: fakeHome, DSH_HOME: path.join(fakeHome, '.dsh') }), 'dsh');
 
-  // Absent env marker: installation on disk must not detect dsh
-  assert.equal(harnessAdapters.detectHarness({ HOME: fakeHome }), 'generic');
-  assert.equal(harnessAdapters.detectHarness({}, { homedir: fakeHome }), 'generic');
-  assert.equal(harnessAdapters.detectHarness({ HOME: fakeHome, DSH_HOME: path.join(fakeHome, '.dsh') }), 'generic');
-  assert.notEqual(harnessAdapters.detectHarness({ HOME: fakeHome }), 'dsh');
+  // A home without any dsh marker keeps the exact generic fallback
+  const bareHome = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-bare-dsh-home-'));
+  assert.equal(harnessAdapters.detectHarness({ HOME: bareHome }), 'generic');
 
   // Marker present but lacking the exact dsh-profile/ prefix must not detect dsh
   for (const suffix of ['', 'dsh-profile', 'prefix-dsh-profile/headless', 'other-profile/headless', 'DSH-PROFILE/headless']) {
     assert.equal(
-      harnessAdapters.detectHarness({ DSH_USER_AGENT_SUFFIX: suffix, HOME: fakeHome }),
+      harnessAdapters.detectHarness({ DSH_USER_AGENT_SUFFIX: suffix, HOME: bareHome }),
       'generic',
       `DSH_USER_AGENT_SUFFIX "${suffix}" must not detect dsh`);
   }
 
   // Non-string marker value lacks the prefix and must not detect or crash
-  assert.equal(harnessAdapters.detectHarness({ DSH_USER_AGENT_SUFFIX: 123, HOME: fakeHome }), 'generic');
+  assert.equal(harnessAdapters.detectHarness({ DSH_USER_AGENT_SUFFIX: 123, HOME: bareHome }), 'generic');
 });
 
 test('00091 AC4: dsh dispatch emits cli envelope starting with "dsh headless " carrying shared prompt text', () => {
@@ -587,8 +595,8 @@ test('00091 AC6: existing detection precedence unchanged, dsh inserted after ant
   assert.equal(harnessAdapters.detectHarness({ HOME: emptyHome, CLAUDE_CODE: '1', OPENCODE_RUN: '1' }), 'claude-code');
   assert.equal(harnessAdapters.detectHarness({ HOME: emptyHome, CLAUDE_PROJECT_DIR: '/p', OPENCODE_API_KEY: 'k' }), 'claude-code');
   assert.equal(harnessAdapters.detectHarness({ HOME: emptyHome, CLAUDE_CODE: '1', CURSOR_PROJECT_DIR: '/p' }), 'claude-code');
-  assert.equal(harnessAdapters.detectHarness({ HOME: emptyHome, OPENCODE_RUN: '1', CURSOR_PROJECT_DIR: '/p' }), 'opencode');
-  assert.equal(harnessAdapters.detectHarness({ HOME: emptyHome, OPENCODE_API_KEY: 'k', CURSOR_PROJECT_DIR: '/p' }), 'opencode');
+  // The cursor-over-opencode collision order asserted here until spec 00133
+  // superseded it (00133 AC3 owns the collision fixture and diagnostics note).
 
   // Generic fallthrough when no marker matches
   assert.equal(harnessAdapters.detectHarness({ HOME: emptyHome }), 'generic');
@@ -881,3 +889,651 @@ test('00091 AC12: every cli-mode adapter embeds the shared prompt instruction an
       `${adapter} command must shell-escape backticks: ${quoted.command}`);
   }
 });
+
+// Spec 00133: one declarative adapter registry drives alias resolution (AC1)
+// and per-adapter marker detection (AC2).
+
+const PROMPT_FILE_00133 = '.sdw/state/00133/task-task-1-test.prompt.md';
+
+function isolatedHome(prefix) {
+  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
+}
+
+// Neutral environment: an empty HOME plus a matching XDG_CONFIG_HOME, so no
+// ambient filesystem marker (~/.gemini/antigravity, ~/.dsh/profiles,
+// ~/.config/muse) can leak into a detection case.
+function neutralEnv(home) {
+  return { HOME: home, XDG_CONFIG_HOME: path.join(home, '.config') };
+}
+
+function dispatchWith(adapterName, env) {
+  const warnings = [];
+  const originalWarn = console.warn;
+  console.warn = (...args) => warnings.push(args.join(' '));
+  try {
+    const envelope = harnessAdapters.formatDispatch(adapterName, {
+      taskId: 'task-1-test',
+      role: 'implementation',
+      promptFile: PROMPT_FILE_00133
+    }, { env });
+    return { envelope, warnings };
+  } finally {
+    console.warn = originalWarn;
+  }
+}
+
+test('00133 AC1: canonical ids and registered aliases resolve to the documented canonical adapter', () => {
+  assert.ok(harnessAdapters, 'harness_adapters module must be available');
+  assert.equal(typeof harnessAdapters.formatDispatch, 'function');
+
+  const env = neutralEnv(isolatedHome('sdw-00133-alias-home-'));
+  const documentedNames = [
+    ['agy', 'antigravity'],
+    ['antigravity', 'antigravity'],
+    ['dsh', 'dsh'],
+    ['deepseek-harness', 'dsh'],
+    ['muse', 'muse'],
+    ['meta-muse', 'muse'],
+    ['grok', 'cursor'],
+    ['cursor', 'cursor'],
+    ['cursor-cli', 'cursor'],
+    ['cursor-sdk', 'cursor-sdk'],
+    ['cursor-sdk-engine', 'cursor-sdk'],
+    ['opencode', 'opencode'],
+    ['opencode2', 'opencode'],
+    ['claude', 'claude-code'],
+    ['claude-code', 'claude-code'],
+    ['unknown', 'generic'],
+    ['generic', 'generic']
+  ];
+
+  for (const [name, canonical] of documentedNames) {
+    const resolved = dispatchWith(name, env);
+    assert.equal(resolved.envelope.harness, canonical,
+      `"${name}" must resolve to the documented canonical adapter "${canonical}"`);
+    assert.equal(resolved.warnings.filter(w => w.includes('Unrecognized harness adapter')).length, 0,
+      `"${name}" is a registered name and must not warn as unrecognized: ${JSON.stringify(resolved.warnings)}`);
+  }
+
+  // Alias resolution is not a rename-only shim: an alias dispatches with the
+  // exact envelope of its canonical id.
+  for (const [name, canonical] of documentedNames) {
+    if (name === canonical) continue;
+    assert.deepEqual(dispatchWith(name, env).envelope, dispatchWith(canonical, env).envelope,
+      `"${name}" must dispatch exactly like the canonical "${canonical}"`);
+  }
+});
+
+test('00133 AC1: the cursor-sdk review engine named by the code-review workflow resolves to the cursor-sdk adapter', () => {
+  assert.ok(harnessAdapters, 'harness_adapters module must be available');
+
+  // Named consumer outside this spec's files: the review workflow already
+  // selects the cursor-sdk engine through SDW_CODE_REVIEW_ENGINE.
+  const workflowPath = path.join(__dirname, '..', '.github', 'workflows', 'agentic-code-review.yml');
+  const workflow = fs.readFileSync(workflowPath, 'utf8');
+  assert.ok(/SDW_CODE_REVIEW_ENGINE/.test(workflow) && /cursor-sdk/.test(workflow),
+    'agentic-code-review.yml must keep naming the cursor-sdk engine');
+
+  const resolved = dispatchWith('cursor-sdk', neutralEnv(isolatedHome('sdw-00133-consumer-home-')));
+  assert.equal(resolved.envelope.harness, 'cursor-sdk',
+    'The cursor-sdk engine id must resolve to the cursor-sdk adapter, not cursor or generic');
+  assert.equal(resolved.envelope.mode, 'instruction',
+    'cursor-sdk has no CLI binary, so its documented envelope is instruction-mode');
+});
+
+test('00133 AC1: an unregistered adapter name falls back to the exact generic envelope with a warning', () => {
+  assert.ok(harnessAdapters, 'harness_adapters module must be available');
+
+  const resolved = dispatchWith('not-a-registered-harness', neutralEnv(isolatedHome('sdw-00133-invalid-home-')));
+  assert.equal(resolved.envelope.harness, 'generic', 'An unregistered adapter name must fall back to generic');
+  assert.equal(resolved.envelope.mode, 'instruction', 'The generic fallback must be instruction-mode');
+  assert.ok(resolved.envelope.instruction.includes(PROMPT_FILE_00133),
+    `The generic fallback must carry the prompt file: ${resolved.envelope.instruction}`);
+  assert.ok(resolved.warnings.some(w => w.includes('Unrecognized harness adapter') && w.includes('not-a-registered-harness')),
+    `The rejection must be reported descriptively: ${JSON.stringify(resolved.warnings)}`);
+});
+
+test('00133 AC2: each adapter is detected from only its own environment markers', () => {
+  assert.ok(harnessAdapters, 'harness_adapters module must be available');
+  assert.equal(typeof harnessAdapters.detectHarness, 'function');
+
+  const env = neutralEnv(isolatedHome('sdw-00133-detect-env-home-'));
+  const markerCases = [
+    { adapter: 'antigravity', marker: { ANTIGRAVITY_APP: '1' }, label: 'ANTIGRAVITY_APP' },
+    { adapter: 'antigravity', marker: { ANTIGRAVITY_WORKSPACE: '/ws' }, label: 'ANTIGRAVITY_* prefix' },
+    { adapter: 'antigravity', marker: { AGY_SESSION_ID: 'session-123' }, label: 'AGY_SESSION_ID' },
+    { adapter: 'antigravity', marker: { AGY_PROFILE: 'headless' }, label: 'AGY_* prefix' },
+    { adapter: 'dsh', marker: { DSH_USER_AGENT_SUFFIX: 'dsh-profile/headless' }, label: 'DSH_USER_AGENT_SUFFIX' },
+    { adapter: 'claude-code', marker: { CLAUDE_CODE: '1' }, label: 'CLAUDE_CODE' },
+    { adapter: 'claude-code', marker: { CLAUDE_PROJECT_DIR: '/project' }, label: 'CLAUDE_PROJECT_DIR' },
+    { adapter: 'claude-code', marker: { CLAUDE_SESSION: 'session-123' }, label: 'CLAUDE_* prefix' },
+    { adapter: 'cursor-sdk', marker: { CURSOR_SDK_TOKEN: 'sdk-token' }, label: 'CURSOR_SDK_* prefix' },
+    { adapter: 'cursor', marker: { CURSOR_PROJECT_DIR: '/project' }, label: 'CURSOR_PROJECT_DIR' },
+    { adapter: 'cursor', marker: { CURSOR_AGENT_ID: 'agent-1' }, label: 'CURSOR_* prefix' },
+    { adapter: 'cursor', marker: { GROK_SESSION: 'grok-session' }, label: 'GROK_* prefix' },
+    { adapter: 'opencode', marker: { OPENCODE_API_KEY: 'key' }, label: 'OPENCODE_API_KEY' },
+    { adapter: 'opencode', marker: { OPENCODE_RUN: '1' }, label: 'OPENCODE_RUN' },
+    { adapter: 'opencode', marker: { OPENCODE_EXTRA_FLAG: '1' }, label: 'OPENCODE_* prefix' },
+    { adapter: 'muse', marker: { MUSE_MODEL: 'muse-model' }, label: 'MUSE_* prefix' }
+  ];
+
+  for (const { adapter, marker, label } of markerCases) {
+    const detected = harnessAdapters.detectHarness({ ...env, ...marker });
+    assert.equal(detected, adapter,
+      `Only ${label} (${Object.keys(marker).join(', ')}) must detect "${adapter}"`);
+  }
+});
+
+test('00133 AC2: each adapter is detected from only its own filesystem markers', () => {
+  assert.ok(harnessAdapters, 'harness_adapters module must be available');
+
+  const homeWith = (prefix, relPath) => {
+    const home = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
+    if (relPath) fs.mkdirSync(path.join(home, relPath), { recursive: true });
+    return home;
+  };
+
+  // antigravity: ~/.gemini/antigravity
+  const agyHome = homeWith('sdw-00133-agy-home-', path.join('.gemini', 'antigravity'));
+  assert.equal(harnessAdapters.detectHarness(neutralEnv(agyHome)), 'antigravity',
+    '~/.gemini/antigravity alone must detect antigravity');
+
+  // dsh: ~/.dsh/profiles
+  const dshHome = homeWith('sdw-00133-dsh-home-', path.join('.dsh', 'profiles'));
+  assert.equal(harnessAdapters.detectHarness(neutralEnv(dshHome)), 'dsh',
+    '~/.dsh/profiles alone must detect dsh');
+
+  // dsh: $DSH_HOME/profiles
+  const dshExplicit = homeWith('sdw-00133-dsh-explicit-', 'profiles');
+  const dshExplicitEnv = { ...neutralEnv(homeWith('sdw-00133-dsh-explicit-home-')), DSH_HOME: dshExplicit };
+  assert.equal(harnessAdapters.detectHarness(dshExplicitEnv), 'dsh',
+    '$DSH_HOME/profiles alone must detect dsh');
+
+  // muse: ~/.config/muse
+  const museHome = homeWith('sdw-00133-muse-home-', path.join('.config', 'muse'));
+  assert.equal(harnessAdapters.detectHarness(neutralEnv(museHome)), 'muse',
+    '~/.config/muse alone must detect muse');
+
+  // muse: $XDG_CONFIG_HOME/muse
+  const xdgConfig = homeWith('sdw-00133-xdg-config-', 'muse');
+  const xdgEnv = { ...neutralEnv(homeWith('sdw-00133-xdg-home-')), XDG_CONFIG_HOME: xdgConfig };
+  assert.equal(harnessAdapters.detectHarness(xdgEnv), 'muse',
+    '$XDG_CONFIG_HOME/muse alone must detect muse');
+});
+
+// Spec 00133: marker collisions resolve by the documented precedence order and
+// diagnostics name every matching adapter and marker (AC3); an unmatched
+// environment resolves to generic and diagnostics list the inspected markers
+// (AC4).
+//
+// Diagnostics contract asserted here, read from the same registry that drives
+// detection:
+//   diagnoseHarness(env, options) -> {
+//     adapter: <canonical id>,                           // winner, 'generic' when none
+//     matches: [{ adapter, markers: [<marker>, ...] }],  // every matching adapter, precedence order
+//     inspectedMarkers: [<marker>, ...]                  // every marker detection inspected
+//   }
+const PRECEDENCE_00133 = [
+  'antigravity',
+  'dsh',
+  'claude-code',
+  'cursor-sdk',
+  'cursor',
+  'opencode',
+  'muse'
+];
+
+// One representative env marker per adapter, keyed by canonical id.
+const MARKER_00133 = {
+  antigravity: { ANTIGRAVITY_APP: '1' },
+  dsh: { DSH_USER_AGENT_SUFFIX: 'dsh-profile/headless' },
+  'claude-code': { CLAUDE_CODE: '1' },
+  'cursor-sdk': { CURSOR_SDK_TOKEN: 'sdk-token' },
+  cursor: { CURSOR_PROJECT_DIR: '/project' },
+  opencode: { OPENCODE_API_KEY: 'key' },
+  muse: { MUSE_MODEL: 'muse-model' }
+};
+
+function diagnoseWith(env) {
+  assert.ok(harnessAdapters, 'harness_adapters module must be available');
+  assert.equal(typeof harnessAdapters.diagnoseHarness, 'function',
+    'harness_adapters.cjs must expose diagnoseHarness(env, options) for detection diagnostics');
+  return harnessAdapters.diagnoseHarness(env);
+}
+
+test('00133 AC3: every marker collision resolves by the documented precedence order', () => {
+  assert.ok(harnessAdapters, 'harness_adapters module must be available');
+  assert.equal(typeof harnessAdapters.detectHarness, 'function');
+
+  const env = neutralEnv(isolatedHome('sdw-00133-precedence-home-'));
+
+  // Total order, no ties: for every suffix of the documented precedence list,
+  // the environment carrying exactly those markers resolves to the first one.
+  for (let start = 0; start < PRECEDENCE_00133.length; start += 1) {
+    const colliding = { ...env };
+    for (const adapter of PRECEDENCE_00133.slice(start)) {
+      Object.assign(colliding, MARKER_00133[adapter]);
+    }
+    const winner = PRECEDENCE_00133[start];
+    const expectedOrder = PRECEDENCE_00133.slice(start);
+
+    assert.equal(harnessAdapters.detectHarness(colliding), winner,
+      `Markers of ${expectedOrder.join(', ')} must resolve to the documented winner "${winner}"`);
+
+    const diagnostics = diagnoseWith(colliding);
+    assert.equal(diagnostics.adapter, winner,
+      `Diagnostics must report the documented winner "${winner}": ${JSON.stringify(diagnostics)}`);
+    assert.deepEqual(diagnostics.matches.map((match) => match.adapter), expectedOrder,
+      `Diagnostics must name every matching adapter in precedence order: ${JSON.stringify(diagnostics.matches)}`);
+    assert.equal(diagnostics.matches[0].adapter, diagnostics.adapter,
+      'The first reported match must be the resolved winner');
+  }
+});
+
+test('00133 AC3: a collision names every matching adapter and marker, and the winner is exact', () => {
+  const env = neutralEnv(isolatedHome('sdw-00133-collision-home-'));
+  const colliding = { ...env };
+  for (const adapter of PRECEDENCE_00133) Object.assign(colliding, MARKER_00133[adapter]);
+
+  assert.equal(harnessAdapters.detectHarness(colliding), 'antigravity',
+    'antigravity is most specific and must win the full collision');
+
+  const diagnostics = diagnoseWith(colliding);
+  assert.equal(diagnostics.adapter, 'antigravity',
+    `Diagnostics must resolve the exact winner "antigravity": ${JSON.stringify(diagnostics)}`);
+  assert.deepEqual(
+    diagnostics.matches,
+    PRECEDENCE_00133.map((adapter) => ({ adapter, markers: [Object.keys(MARKER_00133[adapter])[0]] })),
+    `Diagnostics must name every matching adapter and its marker: ${JSON.stringify(diagnostics.matches)}`);
+
+  // Diagnostics are a rendering of the same facts: every matching adapter and
+  // marker must be named in the serialized output.
+  const serialized = JSON.stringify(diagnostics);
+  for (const adapter of PRECEDENCE_00133) {
+    assert.ok(serialized.includes(adapter), `Diagnostics must name matching adapter "${adapter}": ${serialized}`);
+    assert.ok(serialized.includes(Object.keys(MARKER_00133[adapter])[0]),
+      `Diagnostics must name the marker of "${adapter}": ${serialized}`);
+  }
+});
+
+test('00133 AC3: the deliberate cursor-over-opencode change resolves to cursor and names both matches', () => {
+  const env = {
+    ...neutralEnv(isolatedHome('sdw-00133-cursor-collision-home-')),
+    CURSOR_PROJECT_DIR: '/project',
+    OPENCODE_API_KEY: 'ambient-key'
+  };
+
+  assert.equal(harnessAdapters.detectHarness(env), 'cursor',
+    'A Cursor session exporting OPENCODE_API_KEY must resolve to cursor, not opencode');
+
+  const diagnostics = diagnoseWith(env);
+  assert.equal(diagnostics.adapter, 'cursor', `Diagnostics must report "cursor": ${JSON.stringify(diagnostics)}`);
+  assert.deepEqual(diagnostics.matches, [
+    { adapter: 'cursor', markers: ['CURSOR_PROJECT_DIR'] },
+    { adapter: 'opencode', markers: ['OPENCODE_API_KEY'] }
+  ], `Diagnostics must name both colliding adapters and markers: ${JSON.stringify(diagnostics.matches)}`);
+});
+
+test('00133 AC3: CURSOR_SDK_* is never counted as a cursor marker during a collision', () => {
+  const env = {
+    ...neutralEnv(isolatedHome('sdw-00133-cursor-sdk-collision-home-')),
+    CURSOR_SDK_TOKEN: 'sdk-token',
+    GROK_SESSION: 'grok-session'
+  };
+
+  assert.equal(harnessAdapters.detectHarness(env), 'cursor-sdk',
+    'cursor-sdk is more specific than cursor and must win the collision');
+
+  const diagnostics = diagnoseWith(env);
+  assert.equal(diagnostics.adapter, 'cursor-sdk', `Diagnostics must report "cursor-sdk": ${JSON.stringify(diagnostics)}`);
+  assert.deepEqual(diagnostics.matches, [
+    { adapter: 'cursor-sdk', markers: ['CURSOR_SDK_TOKEN'] },
+    { adapter: 'cursor', markers: ['GROK_SESSION'] }
+  ], `CURSOR_SDK_* must be attributed only to cursor-sdk: ${JSON.stringify(diagnostics.matches)}`);
+});
+
+test('00133 AC3: sdw-run auto dispatch (consumer) resolves a collision by the documented winner', () => {
+  const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
+  assert.equal(typeof sdwRun.dispatchNextTask, 'function');
+
+  const ws = setupWorkspace({ harness: { adapter: 'auto' } });
+  const state = {
+    runId: 'run-00133-collision',
+    specSlug: 'test-spec',
+    specPath: path.join(ws.tmpDir, '.sdw', 'specs', '00001-test.md'),
+    steps: { 4: { status: 'pending', tasks: {} } }
+  };
+  const dagPlan = {
+    tasks: [{
+      id: 'task-1-impl',
+      role: 'implementation',
+      title: 'Test Implementation Task',
+      coveredAcs: ['AC3'],
+      dependencies: []
+    }]
+  };
+
+  const result = sdwRun.dispatchNextTask({
+    targetRoot: ws.tmpDir,
+    state,
+    dagPlan,
+    specAcs: [{ id: 'AC3', text: 'Collision resolves by documented precedence' }],
+    specSlug: 'test-spec',
+    specPath: state.specPath,
+    options: {
+      env: {
+        ...neutralEnv(isolatedHome('sdw-00133-dispatch-home-')),
+        CURSOR_PROJECT_DIR: '/project',
+        OPENCODE_API_KEY: 'ambient-key'
+      }
+    }
+  });
+
+  assert.ok(result.ok, 'Dispatch must succeed');
+  assert.equal(result.envelope.harness.harness, 'cursor',
+    'sdw-run auto dispatch must route a Cursor/OpenCode collision to cursor');
+});
+
+test('00133 AC4: an unmatched environment resolves to the exact generic fallback and lists the inspected markers', () => {
+  const env = neutralEnv(isolatedHome('sdw-00133-unmatched-home-'));
+
+  assert.equal(harnessAdapters.detectHarness(env), 'generic',
+    'An environment with no adapter marker must resolve to generic');
+
+  const diagnostics = diagnoseWith(env);
+  assert.equal(diagnostics.adapter, 'generic',
+    `Diagnostics must report the exact "generic" fallback: ${JSON.stringify(diagnostics)}`);
+  assert.deepEqual(diagnostics.matches, [],
+    `No adapter may be reported as matching: ${JSON.stringify(diagnostics.matches)}`);
+
+  assert.ok(Array.isArray(diagnostics.inspectedMarkers),
+    `Diagnostics must list the inspected markers: ${JSON.stringify(diagnostics)}`);
+  assert.ok(diagnostics.inspectedMarkers.length >= PRECEDENCE_00133.length,
+    `Diagnostics must inspect at least one marker per specific adapter: ${JSON.stringify(diagnostics.inspectedMarkers)}`);
+
+  const inspected = diagnostics.inspectedMarkers.join(' ').toLowerCase();
+  const familyTokens = {
+    antigravity: /antigravity|agy/,
+    dsh: /dsh/,
+    'claude-code': /claude/,
+    'cursor-sdk': /cursor_sdk/,
+    cursor: /cursor/,
+    opencode: /opencode/,
+    muse: /muse/
+  };
+  for (const adapter of PRECEDENCE_00133) {
+    assert.match(inspected, familyTokens[adapter],
+      `Inspected markers must cover adapter "${adapter}": ${JSON.stringify(diagnostics.inspectedMarkers)}`);
+  }
+});
+
+test('00133 AC4: a near-miss marker stays generic and diagnostics still list the inspected markers', () => {
+  const env = {
+    ...neutralEnv(isolatedHome('sdw-00133-near-miss-home-')),
+    DSH_USER_AGENT_SUFFIX: 'other-profile/headless',
+    SOME_OTHER_VAR: 'value'
+  };
+
+  assert.equal(harnessAdapters.detectHarness(env), 'generic',
+    'A DSH_USER_AGENT_SUFFIX without the dsh-profile/ prefix must resolve to generic');
+
+  const diagnostics = diagnoseWith(env);
+  assert.equal(diagnostics.adapter, 'generic',
+    `Diagnostics must report the exact "generic" fallback: ${JSON.stringify(diagnostics)}`);
+  assert.deepEqual(diagnostics.matches, [],
+    `A near-miss marker must not be reported as a match: ${JSON.stringify(diagnostics.matches)}`);
+  assert.match(diagnostics.inspectedMarkers.join(' ').toLowerCase(), /dsh/,
+    `Diagnostics must list the inspected dsh marker: ${JSON.stringify(diagnostics.inspectedMarkers)}`);
+});
+
+// Spec 00133 AC5: harness diagnostics requested for a task context must name
+// the resolved adapter, the matched marker (or none), and the emitted dispatch
+// command. diagnoseHarness(env, options) extends the AC3/AC4 shape:
+//   options.taskContext -> the task context the dispatch command is emitted for
+//   marker              -> the winner's first matched marker, or null (generic)
+//   dispatch            -> the dispatch envelope formatDispatch emits for that
+//                          adapter and task context: `command` in cli mode,
+//                          `instruction` in instruction mode
+const TASK_CONTEXT_00133 = {
+  taskId: 'task-5-impl',
+  title: 'Sentinel dispatch task',
+  role: 'implementation',
+  promptFile: '.sdw/state/00133-run/task-5-impl.prompt.md'
+};
+
+function diagnoseForTask(env, taskContext = TASK_CONTEXT_00133) {
+  assert.ok(harnessAdapters, 'harness_adapters module must be available');
+  assert.equal(typeof harnessAdapters.diagnoseHarness, 'function',
+    'harness_adapters.cjs must expose diagnoseHarness(env, options) for harness diagnostics');
+  return harnessAdapters.diagnoseHarness(env, { taskContext });
+}
+
+function emittedDispatchText(envelope) {
+  return envelope.command || envelope.instruction;
+}
+
+test('00133 AC5: antigravity diagnostics name the adapter, the matched marker, and the exact emitted command', () => {
+  const env = {
+    ...neutralEnv(isolatedHome('sdw-00133-ac5-antigravity-home-')),
+    ANTIGRAVITY_APP: '1'
+  };
+
+  const diagnostics = diagnoseForTask(env);
+  assert.equal(diagnostics.adapter, 'antigravity',
+    `Diagnostics must name the resolved adapter: ${JSON.stringify(diagnostics)}`);
+  assert.equal(diagnostics.marker, 'ANTIGRAVITY_APP',
+    `Diagnostics must name the matched marker: ${JSON.stringify(diagnostics)}`);
+  assert.ok(diagnostics.dispatch && typeof diagnostics.dispatch === 'object',
+    `Diagnostics must name the emitted dispatch command: ${JSON.stringify(diagnostics)}`);
+  assert.equal(diagnostics.dispatch.harness, 'antigravity',
+    'The emitted dispatch must target the resolved adapter');
+  assert.equal(diagnostics.dispatch.mode, 'cli', 'antigravity dispatches through its CLI emitter');
+  assert.equal(
+    diagnostics.dispatch.command,
+    'agy -p "Read .sdw/state/00133-run/task-5-impl.prompt.md and execute it exactly as written, then report back per its report contract." --effort low',
+    `Diagnostics must name the exact command emitted for the task context: ${JSON.stringify(diagnostics.dispatch)}`);
+});
+
+test('00133 AC5: generic diagnostics report no matched marker (null) and still name the emitted dispatch', () => {
+  const env = neutralEnv(isolatedHome('sdw-00133-ac5-generic-home-'));
+
+  const diagnostics = diagnoseForTask(env);
+  assert.equal(diagnostics.adapter, 'generic',
+    `Diagnostics must name the exact generic fallback: ${JSON.stringify(diagnostics)}`);
+  assert.equal(diagnostics.marker, null,
+    `An unmatched environment must report no matched marker as null: ${JSON.stringify(diagnostics)}`);
+  assert.ok(diagnostics.dispatch && typeof diagnostics.dispatch === 'object',
+    `Diagnostics must still name the emitted dispatch command: ${JSON.stringify(diagnostics)}`);
+  assert.equal(diagnostics.dispatch.harness, 'generic',
+    'The emitted dispatch must target the resolved generic fallback');
+  assert.equal(diagnostics.dispatch.mode, 'instruction', 'generic dispatches in instruction mode');
+  assert.equal(
+    diagnostics.dispatch.instruction,
+    'Read .sdw/state/00133-run/task-5-impl.prompt.md and execute it exactly as written, then report back per its report contract.',
+    `Diagnostics must name the exact instruction emitted for the task context: ${JSON.stringify(diagnostics.dispatch)}`);
+});
+
+test('00133 AC5: every adapter names its resolved id, matched marker, and the dispatch the emitter emits for the task context', () => {
+  for (const adapter of PRECEDENCE_00133) {
+    const marker = Object.keys(MARKER_00133[adapter])[0];
+    const env = {
+      ...neutralEnv(isolatedHome(`sdw-00133-ac5-${adapter}-home-`)),
+      ...MARKER_00133[adapter]
+    };
+
+    const diagnostics = diagnoseForTask(env);
+    assert.equal(diagnostics.adapter, adapter,
+      `Diagnostics must name the resolved adapter "${adapter}": ${JSON.stringify(diagnostics)}`);
+    assert.equal(diagnostics.marker, marker,
+      `Diagnostics must name the matched marker "${marker}" for ${adapter}: ${JSON.stringify(diagnostics)}`);
+    assert.equal(diagnostics.marker, diagnostics.matches[0].markers[0],
+      'The reported marker must be the winner\'s first matched marker');
+
+    const emitted = harnessAdapters.formatDispatch(adapter, TASK_CONTEXT_00133, { env });
+    assert.deepEqual(diagnostics.dispatch, emitted,
+      `Diagnostics must report the dispatch envelope emitted for ${adapter}: ${JSON.stringify(diagnostics.dispatch)}`);
+    assert.ok(emittedDispatchText(diagnostics.dispatch).includes(TASK_CONTEXT_00133.promptFile),
+      `The emitted dispatch must be built from the task context prompt file: ${JSON.stringify(diagnostics.dispatch)}`);
+
+    const serialized = JSON.stringify(diagnostics);
+    assert.ok(serialized.includes(marker),
+      `The serialized diagnostics must name the matched marker "${marker}": ${serialized}`);
+  }
+});
+
+// Spec 00133 AC6: one registry drives VALID_ADAPTERS and the harness.adapter
+// config schema enum (embedded DEFAULT_SCHEMA plus both config.schema.json
+// copies), so no adapter id or alias can exist in one place but not another.
+const REPO_ROOT_00133 = path.join(__dirname, '..');
+const PACKAGE_JSON_00133 = path.join(REPO_ROOT_00133, 'package.json');
+
+function registryAdapterList() {
+  assert.ok(Array.isArray(harnessAdapters.ADAPTER_REGISTRY),
+    'harness_adapters.cjs must expose the ADAPTER_REGISTRY that drives detection');
+  return harnessAdapters.ADAPTER_REGISTRY.flatMap((entry) => [entry.id, ...entry.aliases]);
+}
+
+function adapterEnumOf(schema, label) {
+  const enumValues = schema
+    && schema.properties && schema.properties.harness
+    && schema.properties.harness.properties && schema.properties.harness.properties.adapter
+    && schema.properties.harness.properties.adapter.enum;
+  assert.ok(Array.isArray(enumValues), `${label} must declare a harness.adapter enum: ${JSON.stringify(enumValues)}`);
+  return enumValues;
+}
+
+function readSchemaCopy(relativePath) {
+  const schemaPath = path.join(REPO_ROOT_00133, relativePath);
+  assert.ok(fs.existsSync(schemaPath), `${relativePath} must exist`);
+  return JSON.parse(fs.readFileSync(schemaPath, 'utf8'));
+}
+
+test('00133 AC6: VALID_ADAPTERS is exactly auto plus every registry id and alias, with no duplicate', () => {
+  const registered = registryAdapterList();
+  assert.equal(harnessAdapters.VALID_ADAPTERS[0], 'auto', 'VALID_ADAPTERS must start with the "auto" sentinel');
+  assert.deepEqual([...harnessAdapters.VALID_ADAPTERS].sort(), ['auto', ...registered].sort(),
+    `VALID_ADAPTERS must be driven by the registry, with no missing or extra id/alias: ${JSON.stringify(harnessAdapters.VALID_ADAPTERS)}`);
+  assert.equal(new Set(harnessAdapters.VALID_ADAPTERS).size, harnessAdapters.VALID_ADAPTERS.length,
+    `VALID_ADAPTERS must not repeat an adapter id or alias: ${JSON.stringify(harnessAdapters.VALID_ADAPTERS)}`);
+
+  // No canonical id may be re-registered as an alias of another adapter.
+  for (const canonical of harnessAdapters.CANONICAL_ADAPTERS) {
+    assert.equal(harnessAdapters.resolveCanonicalAdapter(canonical), canonical,
+      `Canonical id "${canonical}" must resolve to itself`);
+  }
+  for (const entry of harnessAdapters.ADAPTER_REGISTRY) {
+    for (const alias of entry.aliases) {
+      assert.ok(!harnessAdapters.CANONICAL_ADAPTERS.includes(alias),
+        `Alias "${alias}" of "${entry.id}" must not shadow a canonical adapter id`);
+      assert.equal(harnessAdapters.resolveCanonicalAdapter(alias), entry.id,
+        `Alias "${alias}" must resolve to "${entry.id}"`);
+    }
+  }
+});
+
+test('00133 AC6: the config schema enum is the registry-derived VALID_ADAPTERS, not a second hand-kept list', () => {
+  const expected = [...harnessAdapters.VALID_ADAPTERS].sort();
+  const defaultEnum = adapterEnumOf(sdwConfig.DEFAULT_SCHEMA, 'DEFAULT_SCHEMA');
+
+  assert.deepEqual([...defaultEnum].sort(), expected,
+    `DEFAULT_SCHEMA harness.adapter enum must be exactly VALID_ADAPTERS: ${JSON.stringify(defaultEnum)}`);
+
+  for (const relativePath of ['.sdw/config.schema.json', 'skills/sdw-config/references/config.schema.json']) {
+    const enumValues = adapterEnumOf(readSchemaCopy(relativePath), relativePath);
+    assert.deepEqual([...enumValues].sort(), expected,
+      `${relativePath} harness.adapter enum must be exactly VALID_ADAPTERS: ${JSON.stringify(enumValues)}`);
+    assert.deepEqual(enumValues, defaultEnum,
+      `${relativePath} harness.adapter enum must match DEFAULT_SCHEMA order: ${JSON.stringify(enumValues)}`);
+  }
+});
+
+test('00133 AC6: every registry adapter is accepted by the config validator', () => {
+  assert.ok(sdwConfig, 'sdw_config module must be available');
+  const baseConfig = {
+    specsDir: '{projectRoot}/.sdw/specs',
+    stateDir: '{projectRoot}/.sdw/state'
+  };
+
+  for (const adapter of harnessAdapters.VALID_ADAPTERS) {
+    const result = sdwConfig.validateConfigSchema({ ...baseConfig, harness: { adapter } }, REPO_ROOT_00133);
+    assert.deepEqual(result.errors, [],
+      `The config validator must accept registry adapter "${adapter}": ${JSON.stringify(result.errors)}`);
+  }
+});
+
+test('00133 AC6: an unregistered adapter is rejected with a descriptive error, not accepted', () => {
+  const result = sdwConfig.validateConfigSchema({
+    specsDir: '{projectRoot}/.sdw/specs',
+    stateDir: '{projectRoot}/.sdw/state',
+    harness: { adapter: 'not-an-adapter' }
+  }, REPO_ROOT_00133);
+
+  assert.equal(result.valid, false, 'An unregistered adapter must be rejected');
+  const adapterErrors = result.errors.filter((message) => message.includes('harness.adapter'));
+  assert.equal(adapterErrors.length, 1,
+    `Exactly one harness.adapter error must be reported: ${JSON.stringify(result.errors)}`);
+  assert.match(adapterErrors[0], /must be one of/,
+    `The rejection must be descriptive: ${adapterErrors[0]}`);
+  assert.ok(adapterErrors[0].includes('muse') && adapterErrors[0].includes('cursor-sdk'),
+    `The rejection must name the registry-driven values: ${adapterErrors[0]}`);
+});
+
+// Spec 00133 AC7: the delivery gate itself must pass — `sdw-rules doctor` and
+// `npm test`. The npm test half cannot be asserted from inside the suite it
+// runs (that would recurse), so this file pins the gate wiring and the absence
+// of skip/only escapes that would let the suite pass vacuously; the real full
+// suite execution is recorded in the task evidence.
+function runDoctorGate00133() {
+  const scriptPath = path.join(REPO_ROOT_00133, 'skills', 'sdw-rules', 'scripts', 'sdw_rules.cjs');
+  assert.ok(fs.existsSync(scriptPath), 'skills/sdw-rules/scripts/sdw_rules.cjs must exist');
+
+  // Strip the outer test-runner marker so the child cannot inherit a nested
+  // `node --test` context; doctor is a plain CLI process.
+  const env = { ...process.env };
+  delete env.NODE_TEST_CONTEXT;
+
+  try {
+    const stdout = execFileSync(process.execPath, [scriptPath, 'doctor', '--json'], {
+      cwd: REPO_ROOT_00133,
+      encoding: 'utf8',
+      env
+    });
+    return { status: 0, output: stdout };
+  } catch (error) {
+    const status = typeof error.status === 'number' ? error.status : -1;
+    return { status, output: `${error.stdout || ''}${error.stderr || ''}` };
+  }
+}
+
+test('00133 AC7: the sdw-rules doctor gate exits 0 and reports zero violations', () => {
+  const doctor = runDoctorGate00133();
+
+  assert.equal(doctor.status, 0,
+    `sdw-rules doctor must exit 0: ${doctor.output}`);
+  const report = JSON.parse(doctor.output);
+  assert.equal(report.passed, true,
+    `sdw-rules doctor must report passed: ${doctor.output}`);
+  assert.equal(report.violationsCount, 0,
+    `sdw-rules doctor must report zero violations: ${doctor.output}`);
+  assert.deepEqual(report.violations, [],
+    `sdw-rules doctor must report no violations: ${JSON.stringify(report.violations)}`);
+  assert.ok(report.checkedSkillsCount >= 15,
+    `sdw-rules doctor must verify the installed skill set: ${report.checkedSkillsCount}`);
+});
+
+test('00133 AC7: npm test runs every tests/*.test.cjs file, including this adapter suite, with no skip or only escape', () => {
+  const pkg = JSON.parse(fs.readFileSync(PACKAGE_JSON_00133, 'utf8'));
+  assert.equal(pkg.scripts && pkg.scripts.test, 'node --test tests/*.test.cjs',
+    `The npm test gate must run every tests/*.test.cjs suite: ${JSON.stringify(pkg.scripts)}`);
+
+  // This suite must be collected by that glob, not orphaned outside it.
+  const relativeTestFile = path.relative(REPO_ROOT_00133, __filename).split(path.sep).join('/');
+  assert.match(relativeTestFile, /^tests\/[^/]+\.test\.cjs$/,
+    `The adapter suite must match the npm test glob: ${relativeTestFile}`);
+
+  // No skip/only marker may silently drop the AC assertions from the gate.
+  const source = fs.readFileSync(__filename, 'utf8');
+  assert.doesNotMatch(source, /\btest\.only\s*\(/, 'The adapter suite must not mark a test as only');
+  assert.doesNotMatch(source, /\btest\.skip\s*\(/, 'The adapter suite must not skip a test');
+  assert.doesNotMatch(source, /\bskip\s*:\s*true\b/, 'The adapter suite must not skip a test via options');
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
