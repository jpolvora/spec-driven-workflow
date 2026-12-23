# Conformance judge — 00091-feat-add-dsh-deepseek-harness-as-an-auto

You are an independent acceptance-criteria judge. Decide, for every criterion below, whether the provided diff satisfies it.

## Criticity: strict
A criterion passes only when the diff contains the behaviour the criterion demands, including its failure path.

## Acceptance criteria (12)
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

## Code diff (9 file(s), 64632 byte(s))

### Touched files
- .sdw/config.json
- .sdw/config.schema.json
- .sdw/specs/00091-feat-add-dsh-deepseek-harness-as-an-auto.md
- FEATURES.md
- skills/sdw-config/references/config.schema.json
- skills/sdw-config/scripts/sdw_config.cjs
- skills/sdw-run/scripts/harness_adapters.cjs
- tests/sdw_harness_adapters.test.cjs
- tests/sdw_llm_config_production_wiring.test.cjs

```diff
diff --git a/.sdw/config.json b/.sdw/config.json
index 1029fb0..18aecf8 100644
--- a/.sdw/config.json
+++ b/.sdw/config.json
@@ -84,15 +84,15 @@
   "reviewFixCommand": "",
   "maxPreemptions": 10,
   "llmConfig": {
-    "orch": { "model": "current", "effort": "low" },
-    "implement": { "model": "current", "effort": "low" },
+    "orch": { "model": "current", "effort": "high" },
+    "implement": { "model": "current", "effort": "high" },
     "test": { "model": "current", "effort": "low" },
-    "judge": { "model": "opencode-go/muse-spark-1.3-contributor", "effort": "low" },
+    "judge": { "model": "opencode-go/muse-spark-1.3-contributor", "effort": "high" },
     "reviewer": { "model": "opencode-go/deepseek-v4.1-flash", "effort": "low" },
     "fixer": { "model": "current", "effort": "low" },
     "ship": { "model": "current", "effort": "low" },
-    "retro": { "model": "current", "effort": "low" },
-    "refine": { "model": "current", "effort": "low" }
+    "retro": { "model": "current", "effort": "high" },
+    "refine": { "model": "current", "effort": "medium" }
   },
   "retro": {
     "enabled": true,
diff --git a/.sdw/config.schema.json b/.sdw/config.schema.json
index 90f3732..f0c885b 100644
--- a/.sdw/config.schema.json
+++ b/.sdw/config.schema.json
@@ -502,7 +502,8 @@
             "claude-code",
             "opencode",
             "cursor",
-            "generic"
+            "generic",
+            "dsh"
           ],
           "default": "auto",
           "description": "Active agent harness adapter. Defaults to auto-detection."
diff --git a/.sdw/specs/00091-feat-add-dsh-deepseek-harness-as-an-auto.md b/.sdw/specs/00091-feat-add-dsh-deepseek-harness-as-an-auto.md
index d9c3e49..4ce0d40 100644
--- a/.sdw/specs/00091-feat-add-dsh-deepseek-harness-as-an-auto.md
+++ b/.sdw/specs/00091-feat-add-dsh-deepseek-harness-as-an-auto.md
@@ -1,19 +1,19 @@
 ---
 id: null
 slug: 00091-feat-add-dsh-deepseek-harness-as-an-auto
-title: "feat: add dsh (DeepSeek Harness) as an auto-detectable configurable harness adapter"
+title: "feat: add dsh harness adapter and refresh official CLI dispatch parameters"
 source: local
 type: feature
-status: draft
+status: ready-to-implement
 specDate: 2026-12-11
 ---
-# Specification — feat: add dsh (DeepSeek Harness) as an auto-detectable configurable harness adapter
+# Specification — feat: add dsh harness adapter and refresh official CLI dispatch parameters
 
 ## Description
 
 ## Summary
 
-Add **`dsh`** (DeepSeek Harness, `@deepseek-ai/dsh`) as a first-class value of `harness.adapter`: selectable explicitly in `.sdw/config.json` and auto-detected while `harness.adapter` is `auto`. Dispatch follows the existing `opencode` CLI-adapter shape: a one-shot headless DeepSeek Harness run executing the task prompt. Everything else (other adapters, detection order for existing markers, invalid-value fallback, subagent model/effort resolution) is unchanged.
+Add **`dsh`** (DeepSeek Harness, `@deepseek-ai/dsh`) as a first-class value of `harness.adapter`: selectable explicitly in `.sdw/config.json` and auto-detected while `harness.adapter` is `auto`. Dispatch follows the existing `opencode` CLI-adapter shape: a one-shot headless DeepSeek Harness run executing the task prompt. In the same change, refresh the other adapters' dispatch parameters against each vendor's official CLI documentation: `opencode run` gains `--variant` for resolved effort, `claude-code` moves from the nonexistent `claude agent --prompt` instruction to `claude -p`, `cursor` moves from prose instructions to `agent -p --trust --force`, and `antigravity` moves from an unverified PascalCase invoke envelope to `agy -p` with `--model` and `--effort`. Detection precedence for existing markers, the invalid-value fallback, generic dispatch, and subagent model/effort resolution remain unchanged.
 
 ## Motivation
 
@@ -21,6 +21,8 @@ Add **`dsh`** (DeepSeek Harness, `@deepseek-ai/dsh`) as a first-class value of `
 
 Today a session booted inside dsh is misdetected (no marker matches, so dispatch falls back to `generic` instructions), and there is no way to pin dsh explicitly. Adding the adapter makes sdw-run dispatch correctly from inside dsh sessions and lets maintainers pin it deterministically.
 
+An official-documentation audit performed while authoring this specification found the older adapters' dispatch parameters stale: the `claude-code` envelope emits `claude agent --prompt`, a subcommand Claude Code does not provide; `cursor` emits prose instead of the documented `agent -p` headless CLI; `antigravity` emits a PascalCase invoke envelope instead of the documented `agy -p` CLI; and `opencode` silently drops the resolved reasoning effort even though `opencode run --variant` exists for it. Refreshing those parameters in this change keeps every configurable harness executable, not merely selectable.
+
 ## Detection evidence (verified against the installed launcher)
 
 - `dsh` is the npm package `@deepseek-ai/dsh`; `Usage: dsh [--profile] <name> [options] [app-args...]`, with `dsh headless "run the tests"` documented as "answer one task, print the result, and exit".
@@ -43,20 +45,29 @@ Today a session booted inside dsh is misdetected (no marker matches, so dispatch
 
 ### Dispatch envelope
 
-- `formatDispatch('dsh', taskContext, options)` returns `mode: 'cli'` with `harness: 'dsh'`, the resolved `model`/`effort`, and a `command` of the shape `dsh headless "<promptText>"`, reusing the prompt-text construction the `opencode` and `generic` branches already share (`Read <promptFile> and execute it exactly as written, then report back per its report contract.` when a prompt file exists, else the provided prompt content).
-- The resolved model is recorded in the envelope but is **not** passed as a CLI flag: dsh model selection lives in the profile configuration, mirroring how `current` is never forwarded as a model id to opencode. Effort likewise stays envelope metadata in this iteration.
-- The confirmation/prompt modality helper gains no dsh-specific branch; `dsh` takes the same default modality as `generic`.
+All CLI adapters share one prompt-text construction (`Read <promptFile> and execute it exactly as written, then report back per its report contract.` when a prompt file exists, else the provided prompt content) and embed that text, shell-escaped for double quotes, instead of passing a bare prompt-file path as the message. Resolved `model`/`effort` are always recorded on the envelope.
+
+- **`dsh`**: returns `mode: 'cli'` with a `command` of the shape `dsh headless "<promptText>"`. The resolved model is recorded but **not** passed as a CLI flag: dsh model selection lives in the profile configuration, mirroring how `current` is never forwarded as a model id to opencode. Effort likewise stays envelope metadata in this iteration.
+- **`opencode`**: returns `mode: 'cli'` with `opencode run [-m <model>] [--variant <effort>] "<promptText>"`. The `-m` flag is omitted when the resolved model is `current` or absent; `--variant` carries a resolved valid effort (`low|medium|high`) and is omitted when no valid effort is resolved.
+- **`claude-code`**: returns `mode: 'cli'` with `claude -p "<promptText>" [--model <model>]`, replacing the instruction-only envelope that used the nonexistent `claude agent --prompt` subcommand. The `--model` flag is omitted when the resolved model is `current` or absent. Effort stays envelope metadata because no generic Claude Code effort CLI flag was verified in the official headless documentation.
+- **`cursor`**: returns `mode: 'cli'` with `agent -p --trust --force [--model <model>] "<promptText>"`, replacing the prose instruction envelope. `--trust` (headless-only workspace trust) and `--force` (apply edits/commands without prompting) are the documented flags an unattended Cursor CLI worker needs to actually perform a task; `--model` is omitted when the resolved model is `current` or absent. Effort stays envelope metadata because Cursor effort is encoded in model slugs, not a separate verified flag. The binary name is `agent`, as used throughout the official Cursor CLI documentation.
+- **`antigravity`**: returns `mode: 'cli'` with `agy -p "<promptText>" [--model <model>] [--effort <effort>]`, replacing the PascalCase `invoke_subagent` envelope. `--model` is omitted when the resolved model is `current` or absent; `--effort` carries a resolved valid effort (`low|medium|high`, a subset of the vendor's `low` through `max`) and is omitted when no valid effort is resolved.
+- **`generic`**: unchanged instruction envelope.
+
+The confirmation/prompt modality helper gains no dsh-specific branch beyond joining the existing `readline` group with `claude-code`, `opencode`, and `cursor`; `dsh` therefore resolves to the same modality as `generic`, and `antigravity` keeps `ask_question`.
 
 ### Documentation sync
 
-- Where adapter values are enumerated for users (`FEATURES.md` harness-adapters description, config reference tables if present), add `dsh` with its detection marker and headless dispatch in one line each. No other docs change.
+- Where adapter values are enumerated for users (`FEATURES.md` harness-adapters description, config reference tables if present), add `dsh` with its detection marker and headless dispatch, and update the same listings to name the refreshed dispatch shapes (`opencode run --variant`, `claude -p`, `agent -p --trust --force`, `agy -p --model --effort`). No other docs change.
 
 ## Decisions already taken
 
 - **Detection signal**: `DSH_USER_AGENT_SUFFIX` prefix `dsh-profile/` (verified in the installed launcher), env-only, no `~/.dsh` filesystem probe.
 - **Dispatch shape**: `dsh headless "<promptText>"` one-shot CLI envelope, parallel to the `opencode` branch; no model flag, because the dsh profile owns model selection.
 - **No profile configurability**: a future `harness.dsh.profile` key is out of scope until a second real use case appears (YAGNI, per `sdw-rules`).
-- **Tests stay hermetic**: detection/dispatch tests inject env objects and assert envelope shapes; no test boots a real dsh session or requires the `dsh` binary in CI.
+- **Existing-adapter parameters refresh from official docs**: OpenCode `opencode run --model/--variant` (opencode.ai CLI docs), Claude Code `claude -p [--model]` (code.claude.com headless docs), Cursor `agent -p --trust --force [--model]` (cursor.com CLI headless/parameters docs), Antigravity `agy -p [--model] [--effort]` (antigravity.google CLI reference/headless docs), all verified by web search/fetch during authoring. Cursor `agent` (not the `cursor-agent` alias) is the spelling the official docs use in examples.
+- **Permission flags stay minimal**: the only automatic-approval flags added are Cursor's documented headless `--trust`/`--force`, which a file-editing worker cannot complete without. OpenCode `--auto` and Claude `--allowedTools`/`--permission-mode` are not added: no verified need, and broad auto-approval is a security decision outside this change.
+- **Tests stay hermetic**: detection/dispatch tests inject env objects and assert envelope shapes; no test boots a real dsh, Claude, Cursor, Antigravity, or OpenCode session or requires those binaries in CI.
 
 ## Out of Scope
 
@@ -66,7 +77,8 @@ Today a session booted inside dsh is misdetected (no marker matches, so dispatch
 | Passing model/effort as dsh CLI flags | dsh selects models via profile config; there is no verified flag contract |
 | Filesystem detection via `~/.dsh` / `DSH_HOME` | Installation presence is not session identity; would false-positive multi-harness hosts |
 | Installing or bundling `dsh` | It is a host tool like `opencode`; SDW detects and dispatches to it, never vendors it |
-| Changes to other adapters or detection order | Existing sessions must behave byte-identically |
+| Changes to existing detection markers, precedence, or the invalid-value fallback | Only the dsh check is inserted, after Antigravity; existing sessions detect identically |
+| Permission-broadening flags beyond Cursor `--trust`/`--force` (OpenCode `--auto`, Claude `--allowedTools`/`--permission-mode`, Antigravity sandbox changes) | Not needed to name the correct invocation shape; separate security decision |
 
 ## Acceptance Criteria
 
@@ -75,10 +87,13 @@ Today a session booted inside dsh is misdetected (no marker matches, so dispatch
 - AC3: When `DSH_USER_AGENT_SUFFIX` is absent or lacks the `dsh-profile/` prefix, the system shall not detect `dsh`, regardless of any `~/.dsh` directory present on disk (no filesystem fallback).
 - AC4: When dispatch formats a task for the `dsh` adapter, the system shall emit a `cli` envelope whose command starts with `dsh headless ` and carries the shared prompt instruction text (prompt-file instruction when a prompt file exists, otherwise the provided prompt content).
 - AC5: The `dsh` dispatch envelope shall record the resolved model and effort, and shall not pass the resolved model as a CLI flag token in the command.
-- AC6: The system shall keep every existing adapter's detection and dispatch behavior unchanged, including marker precedence for antigravity, claude-code, opencode and cursor, the `generic` fallthrough, and the warn-and-fall-back behavior for unrecognized adapter values.
+- AC6: The system shall keep every existing adapter's detection behavior unchanged, including marker precedence for antigravity, claude-code, opencode and cursor, the `generic` fallthrough, and the warn-and-fall-back behavior for unrecognized adapter values.
 - AC7: The harness confirmation/prompt modality for `dsh` shall resolve to the same default as `generic`.
 - AC8: When `harness` is absent from `.sdw/config.json`, the system shall keep defaulting `adapter` to `auto` and `sdw-config check` shall pass the scaffolded default configuration.
 - AC9: The system shall enumerate `dsh`, with its `DSH_USER_AGENT_SUFFIX` detection marker and headless dispatch, in user-facing adapter listings (the `FEATURES.md` harness-adapters description and any config reference table that lists adapter values).
+- AC10: When dispatch formats an `opencode` or `antigravity` task, the system shall emit `opencode run` with `-m` omitted for `current`/absent model and `--variant` carrying a resolved valid effort, or `agy -p` with `--model` omitted for `current`/absent model and `--effort` carrying a resolved valid effort.
+- AC11: When dispatch formats a `claude-code` or `cursor` task, the system shall emit a `cli` envelope with `claude -p` or `agent -p --trust --force` respectively, omitting `--model` when the resolved model is `current` or absent.
+- AC12: When any `cli`-mode adapter dispatch carries a prompt file, the system shall embed the shared prompt instruction text (the `Read <promptFile> ...` instruction) in the command instead of the bare prompt-file path, and shall shell-escape embedded double quotes in the prompt argument.
 
 ### Design Intent
 
@@ -92,7 +107,7 @@ Spec 00078 (harness adapters and agent-agnostic dispatch): adapter enum, env-mar
 
 - All helper scripts and tooling anchors must use Node.js CommonJS (.cjs) using standard library modules only.
 - Adhere strictly to the 3-Tier skill authoring standard and EARS acceptance criteria conventions.
-- Files in scope: `skills/sdw-run/scripts/harness_adapters.cjs`, `.sdw/config.schema.json`, `skills/sdw-config/references/config.schema.json`, `tests/sdw_harness_adapters.test.cjs`, `FEATURES.md` (and adapter-enumerating config reference tables if any).
+- Files in scope: `skills/sdw-run/scripts/harness_adapters.cjs`, `skills/sdw-config/scripts/sdw_config.cjs` (scaffold `DEFAULT_SCHEMA` adapter enum), `.sdw/config.schema.json`, `skills/sdw-config/references/config.schema.json`, `tests/sdw_harness_adapters.test.cjs`, `FEATURES.md` (and adapter-enumerating config reference tables if any).
 
 ## Out of Scope
 
@@ -107,6 +122,7 @@ Spec 00078 (harness adapters and agent-agnostic dispatch): adapter enum, env-mar
 | Detection marker | `DSH_USER_AGENT_SUFFIX` with `dsh-profile/` prefix, env-only | Verified set by the installed launcher's profile boot; inherited by booted apps | y |
 | Dispatch profile | Shipped `headless` profile, no config key | One-shot task mode matches the opencode `run` shape; YAGNI on profile options | y |
 | Model passing | Envelope metadata only, no CLI flag | dsh owns model selection via profile config | y |
+| Existing CLI shapes | `opencode run --variant`, `claude -p`, `agent -p --trust --force`, `agy -p --effort` from official vendor docs | Web-verified during authoring (opencode.ai, code.claude.com, cursor.com, antigravity.google) | y |
 
 ## Definition of Ready (DoR)
 
diff --git a/FEATURES.md b/FEATURES.md
index 1726004..711bc0b 100644
--- a/FEATURES.md
+++ b/FEATURES.md
@@ -16,7 +16,7 @@
 |---|---|---|
 | **Context Window Overhead** | 3,000–10,000 tokens consumed on every turn by monolithic prompts | **≤ 120 lines** of Tier 1 dispatch rules, freeing 95%+ of context for code |
 | **Execution Determinism** | Stochastic, unpredictable prompt suggestions | Empirical exit criteria (`Done when:`), automated tests, and strict scoring gates |
-| **Agent / Harness Support** | Locked into proprietary harnesses or vendor-specific IDEs | **100% Agent & Harness Agnostic** (Antigravity, Cursor, Claude Code, OpenCode, Codex, CLI) |
+| **Agent / Harness Support** | Locked into proprietary harnesses or vendor-specific IDEs | **100% Agent & Harness Agnostic** (Antigravity, Cursor, Claude Code, OpenCode, Codex, CLI, dsh; harness adapter `dsh` detected via `DSH_USER_AGENT_SUFFIX` with `dsh headless` dispatch; refreshed shapes: `opencode run --variant`, `claude -p`, `agent -p --trust --force`, `agy -p --effort`) |
 | **Runtime Dependencies** | Heavy npm dependency trees and fragile Python wrappers | **Zero runtime npm dependencies** — pure Node.js 22 CommonJS standard library |
 | **Quality Assurance** | "Looks good to me" subjective completions | **Quantitative Conformance Scoring (0–10)** with automated re-implementation feedback loops |
 
diff --git a/skills/sdw-config/references/config.schema.json b/skills/sdw-config/references/config.schema.json
index 90f3732..f0c885b 100644
--- a/skills/sdw-config/references/config.schema.json
+++ b/skills/sdw-config/references/config.schema.json
@@ -502,7 +502,8 @@
             "claude-code",
             "opencode",
             "cursor",
-            "generic"
+            "generic",
+            "dsh"
           ],
           "default": "auto",
           "description": "Active agent harness adapter. Defaults to auto-detection."
diff --git a/skills/sdw-config/scripts/sdw_config.cjs b/skills/sdw-config/scripts/sdw_config.cjs
index 1978c23..c10d5bd 100644
--- a/skills/sdw-config/scripts/sdw_config.cjs
+++ b/skills/sdw-config/scripts/sdw_config.cjs
@@ -903,7 +903,8 @@ const DEFAULT_SCHEMA = {
             "claude-code",
             "opencode",
             "cursor",
-            "generic"
+            "generic",
+            "dsh"
           ],
           "default": "auto",
           "description": "Active agent harness adapter. Defaults to auto-detection."
@@ -1214,7 +1215,7 @@ function validateConfigSchema(config, projectRoot) {
       errors.push('Property "harness" must be an object.');
     } else {
       if ('adapter' in config.harness) {
-        const allowedAdapters = ['auto', 'antigravity', 'claude-code', 'opencode', 'cursor', 'generic'];
+        const allowedAdapters = ['auto', 'antigravity', 'claude-code', 'opencode', 'cursor', 'generic', 'dsh'];
         if (typeof config.harness.adapter !== 'string' || !allowedAdapters.includes(config.harness.adapter)) {
           errors.push(`Property "harness.adapter" must be one of: ${allowedAdapters.join(', ')}.`);
         }
diff --git a/skills/sdw-run/scripts/harness_adapters.cjs b/skills/sdw-run/scripts/harness_adapters.cjs
index 2b8f6fa..f5fcbd4 100644
--- a/skills/sdw-run/scripts/harness_adapters.cjs
+++ b/skills/sdw-run/scripts/harness_adapters.cjs
@@ -4,7 +4,7 @@ const fs = require('fs');
 const path = require('path');
 const os = require('os');
 
-const VALID_ADAPTERS = ['auto', 'antigravity', 'claude-code', 'opencode', 'cursor', 'generic'];
+const VALID_ADAPTERS = ['auto', 'antigravity', 'claude-code', 'opencode', 'cursor', 'generic', 'dsh'];
 const VALID_EFFORTS = ['low', 'medium', 'high'];
 
 /**
@@ -12,7 +12,7 @@ const VALID_EFFORTS = ['low', 'medium', 'high'];
  * 
  * @param {object} [env=process.env]
  * @param {object} [options={}]
- * @returns {string} One of: 'antigravity', 'claude-code', 'opencode', 'cursor', 'generic'
+ * @returns {string} One of: 'antigravity', 'dsh', 'claude-code', 'opencode', 'cursor', 'generic'
  */
 function detectHarness(env = process.env, options = {}) {
   if (!env || typeof env !== 'object') {
@@ -35,6 +35,11 @@ function detectHarness(env = process.env, options = {}) {
     }
   }
 
+  // dsh environment detection (env marker only, no filesystem fallback)
+  if (typeof env.DSH_USER_AGENT_SUFFIX === 'string' && env.DSH_USER_AGENT_SUFFIX.startsWith('dsh-profile/')) {
+    return 'dsh';
+  }
+
   // Claude Code environment detection
   if (env.CLAUDE_CODE || env.CLAUDE_PROJECT_DIR) {
     return 'claude-code';
@@ -53,14 +58,6 @@ function detectHarness(env = process.env, options = {}) {
   return 'generic';
 }
 
-function resolveRoleName(role) {
-  if (role === 'implementation') return 'Implementation Worker';
-  if (role === 'test_author') return 'Test Author Worker';
-  if (role === 'conformance_judge') return 'Conformance Judge';
-  if (role === 'code_reviewer') return 'Code Reviewer';
-  return role || 'Task Worker';
-}
-
 // Spec 00080 AC3: map dispatch task roles to llmConfig roles.
 function taskRoleToLlmRole(role) {
   if (!role || typeof role !== 'string') return null;
@@ -130,32 +127,36 @@ function formatDispatch(adapterName, taskContext = {}, options = {}) {
     target = 'generic';
   }
 
-  const roleName = resolveRoleName(taskContext.role);
   const promptFile = taskContext.promptFile || '';
   const promptText = promptFile
     ? `Read ${promptFile} and execute it exactly as written, then report back per its report contract.`
     : (taskContext.promptContent || '');
   const { model, effort } = resolveDispatchModel(taskContext, options);
+  const escapedPromptText = promptText.replace(/"/g, '\\"');
+  // "current" is an inherit marker, not a harness model id: omit it so the
+  // harness keeps its own model.
+  const modelFlagValue = model && model !== 'current' ? model : null;
+  const effortFlagValue = VALID_EFFORTS.includes(effort) ? effort : null;
 
   switch (target) {
-    case 'antigravity':
+    case 'antigravity': {
+      const command = `agy -p "${escapedPromptText}"`
+        + (modelFlagValue ? ` --model ${modelFlagValue}` : '')
+        + (effortFlagValue ? ` --effort ${effortFlagValue}` : '');
       return {
         harness: 'antigravity',
-        mode: 'invoke_subagent',
-        envelope: {
-          TypeName: taskContext.typeName || 'self',
-          Role: roleName,
-          Prompt: promptText,
-          // "current" is an inherit marker, not a harness model id: omit it
-          // so the harness keeps its own model (mirrors the opencode branch).
-          ...(model && model !== 'current' ? { Model: model } : {}),
-          Effort: effort
-        }
+        mode: 'cli',
+        command,
+        model,
+        effort
       };
+    }
 
     case 'opencode': {
-      const modelFlag = model && model !== 'current' ? `-m ${model}` : '';
-      const command = `opencode run ${modelFlag} "${promptFile || promptText}"`.trim();
+      const command = 'opencode run'
+        + (modelFlagValue ? ` -m ${modelFlagValue}` : '')
+        + (effortFlagValue ? ` --variant ${effortFlagValue}` : '')
+        + ` "${escapedPromptText}"`;
       return {
         harness: 'opencode',
         mode: 'cli',
@@ -165,25 +166,37 @@ function formatDispatch(adapterName, taskContext = {}, options = {}) {
       };
     }
 
+    case 'dsh': {
+      const command = `dsh headless "${escapedPromptText}"`;
+      return {
+        harness: 'dsh',
+        mode: 'cli',
+        command,
+        model,
+        effort
+      };
+    }
+
     case 'claude-code': {
-      const instruction = `claude agent --prompt "Read ${promptFile || taskContext.taskId} and execute it."`;
+      const command = `claude -p "${escapedPromptText}"`
+        + (modelFlagValue ? ` --model ${modelFlagValue}` : '');
       return {
         harness: 'claude-code',
-        mode: 'instruction',
-        instruction,
-        promptFile,
+        mode: 'cli',
+        command,
         model,
         effort
       };
     }
 
     case 'cursor': {
-      const instruction = `Cursor subagent task for ${taskContext.taskId}: read ${promptFile} and execute.`;
+      const command = 'agent -p --trust --force'
+        + (modelFlagValue ? ` --model ${modelFlagValue}` : '')
+        + ` "${escapedPromptText}"`;
       return {
         harness: 'cursor',
-        mode: 'instruction',
-        instruction,
-        promptFile,
+        mode: 'cli',
+        command,
         model,
         effort
       };
@@ -229,7 +242,7 @@ function formatConfirmation(adapterName, promptContext = {}, options = {}) {
     };
   }
 
-  if (target === 'generic' || target === 'claude-code' || target === 'opencode' || target === 'cursor') {
+  if (target === 'generic' || target === 'claude-code' || target === 'opencode' || target === 'cursor' || target === 'dsh') {
     return {
       harness: target,
       modality: 'readline',
diff --git a/tests/sdw_harness_adapters.test.cjs b/tests/sdw_harness_adapters.test.cjs
index e4495b6..6c5ce3b 100644
--- a/tests/sdw_harness_adapters.test.cjs
+++ b/tests/sdw_harness_adapters.test.cjs
@@ -44,7 +44,7 @@ test('AC1: harness.adapter configuration defaults to auto and supports valid enu
   assert.equal(cfg1.harness.adapter, 'auto', 'Default adapter must be auto');
 
   // 2. Explicit valid enum values
-  const validAdapters = ['auto', 'antigravity', 'claude-code', 'opencode', 'cursor', 'generic'];
+  const validAdapters = ['auto', 'antigravity', 'claude-code', 'opencode', 'cursor', 'generic', 'dsh'];
   for (const adapter of validAdapters) {
     const ws = setupWorkspace({ harness: { adapter } });
     const cfg = sdwConfig.loadConfig(ws.tmpDir);
@@ -82,7 +82,7 @@ test('AC2: detectHarness detects active agent harness from environment variables
   assert.equal(harnessAdapters.detectHarness({ SOME_OTHER_VAR: 'value' }), 'generic');
 });
 
-test('AC3: Antigravity dispatch emits invoke_subagent envelope with Model and Role', () => {
+test('AC3 (updated for 00091 AC10): Antigravity dispatch emits agy -p CLI command with model and effort flags', () => {
   assert.ok(harnessAdapters, 'harness_adapters module must be available');
   assert.equal(typeof harnessAdapters.formatDispatch, 'function');
 
@@ -98,14 +98,20 @@ test('AC3: Antigravity dispatch emits invoke_subagent envelope with Model and Ro
 
   const dispatch = harnessAdapters.formatDispatch('antigravity', taskContext, {});
   assert.equal(dispatch.harness, 'antigravity');
-  assert.equal(dispatch.mode, 'invoke_subagent');
-  assert.ok(dispatch.envelope, 'Must provide dispatch envelope');
-  assert.equal(dispatch.envelope.Role, 'Implementation Worker');
-  assert.equal(dispatch.envelope.Model, 'flash');
-  assert.ok(dispatch.envelope.Prompt.includes(taskContext.promptFile));
+  assert.equal(dispatch.mode, 'cli', 'Antigravity dispatch must be a cli envelope, not the retired invoke_subagent shape');
+  assert.ok(dispatch.command, 'Must provide CLI command');
+  assert.ok(dispatch.command.includes('agy -p'), `Command must invoke agy -p: ${dispatch.command}`);
+  assert.ok(!dispatch.command.includes('invoke_subagent'), `Command must not use the retired invoke_subagent envelope: ${dispatch.command}`);
+  assert.ok(dispatch.command.includes('--model flash'), `Command must carry the resolved model: ${dispatch.command}`);
+  assert.ok(dispatch.command.includes('--effort low'), `Command must carry the resolved effort: ${dispatch.command}`);
+  assert.equal(dispatch.model, 'flash', 'Envelope must record the resolved model');
+  assert.equal(dispatch.effort, 'low', 'Envelope must record the resolved effort');
+  const instruction = `Read ${taskContext.promptFile} and execute it exactly as written, then report back per its report contract.`;
+  assert.ok(dispatch.command.includes(instruction),
+    `Command must carry the shared prompt-file instruction: ${dispatch.command}`);
 });
 
-test('AC4: OpenCode dispatch emits opencode CLI command with designated model flags', () => {
+test('AC4 (extended for 00091 AC10): OpenCode dispatch emits opencode CLI command with designated model flags and --variant effort', () => {
   assert.ok(harnessAdapters, 'harness_adapters module must be available');
 
   const taskContext = {
@@ -125,9 +131,13 @@ test('AC4: OpenCode dispatch emits opencode CLI command with designated model fl
   assert.ok(dispatch.command.includes('opencode run'), `Command should invoke opencode run: ${dispatch.command}`);
   assert.ok(dispatch.command.includes('-m opencode/deepseek-v4.1-flash-free') || dispatch.command.includes('--model opencode/deepseek-v4.1-flash-free'),
     `Command should specify model: ${dispatch.command}`);
+  assert.ok(dispatch.command.includes('--variant medium'),
+    `Command should carry the resolved effort as --variant: ${dispatch.command}`);
+  assert.equal(dispatch.model, 'opencode/deepseek-v4.1-flash-free', 'Envelope must record the resolved model');
+  assert.equal(dispatch.effort, 'medium', 'Envelope must record the resolved effort');
 });
 
-test('AC5: Claude Code dispatch emits task instructions formatted for Claude Code execution', () => {
+test('AC5 (updated for 00091 AC11): Claude Code dispatch emits claude -p CLI command with model flag', () => {
   assert.ok(harnessAdapters, 'harness_adapters module must be available');
 
   const taskContext = {
@@ -142,10 +152,19 @@ test('AC5: Claude Code dispatch emits task instructions formatted for Claude Cod
 
   const dispatch = harnessAdapters.formatDispatch('claude-code', taskContext, {});
   assert.equal(dispatch.harness, 'claude-code');
-  assert.ok(dispatch.instruction || dispatch.command, 'Must provide instruction or command');
-  const text = dispatch.instruction || dispatch.command;
-  assert.ok(text.includes(taskContext.promptFile) || text.includes('task-1-impl'),
-    `Instruction should reference prompt file or taskId: ${text}`);
+  assert.equal(dispatch.mode, 'cli', 'Claude Code dispatch must be a cli envelope, not the retired instruction shape');
+  assert.ok(dispatch.command, 'Must provide CLI command');
+  assert.ok(dispatch.command.includes('claude -p'), `Command must invoke claude -p: ${dispatch.command}`);
+  assert.ok(!dispatch.command.includes('claude agent --prompt'),
+    `Command must not use the retired claude agent --prompt shape: ${dispatch.command}`);
+  assert.ok(!dispatch.command.includes('claude agent'), `Command must not use a claude agent subcommand: ${dispatch.command}`);
+  assert.ok(dispatch.command.includes('--model claude-3-5-sonnet'),
+    `Command should specify the resolved model: ${dispatch.command}`);
+  assert.equal(dispatch.model, 'claude-3-5-sonnet', 'Envelope must record the resolved model');
+  assert.equal(dispatch.effort, 'high', 'Envelope must record the resolved effort');
+  const instruction = `Read ${taskContext.promptFile} and execute it exactly as written, then report back per its report contract.`;
+  assert.ok(dispatch.command.includes(instruction),
+    `Command must carry the shared prompt-file instruction: ${dispatch.command}`);
 });
 
 test('AC6: Configurable subagent model and effort defaults under harness.subagent in .sdw/config.json', () => {
@@ -173,7 +192,7 @@ test('AC6: Configurable subagent model and effort defaults under harness.subagen
   assert.equal(cfg2.harness.subagent.defaultEffort, 'medium');
 });
 
-test('AC7: Specification frontmatter model and effort override harness config defaults', () => {
+test('AC7 (updated for 00091 AC10): Specification frontmatter model and effort override harness config defaults', () => {
   assert.ok(harnessAdapters, 'harness_adapters module must be available');
 
   const configDefaults = {
@@ -193,8 +212,14 @@ test('AC7: Specification frontmatter model and effort override harness config de
     effort: configDefaults.subagent.defaultEffort
   };
   const dispatchDefault = harnessAdapters.formatDispatch('antigravity', taskNoOverride, {});
-  assert.equal(dispatchDefault.envelope.Model, 'flash');
-  assert.equal(dispatchDefault.envelope.Effort, 'low');
+  assert.equal(dispatchDefault.harness, 'antigravity');
+  assert.equal(dispatchDefault.mode, 'cli', 'Antigravity dispatch must use the refreshed cli shape (00091 AC10)');
+  assert.equal(dispatchDefault.model, 'flash');
+  assert.equal(dispatchDefault.effort, 'low');
+  assert.ok(dispatchDefault.command.includes('--model flash'),
+    `Default model must reach the agy command: ${dispatchDefault.command}`);
+  assert.ok(dispatchDefault.command.includes('--effort low'),
+    `Default effort must reach the agy command: ${dispatchDefault.command}`);
 
   // 2. Task with frontmatter overrides
   const frontmatterOverrides = {
@@ -209,8 +234,12 @@ test('AC7: Specification frontmatter model and effort override harness config de
     effort: frontmatterOverrides.effort
   };
   const dispatchOverride = harnessAdapters.formatDispatch('antigravity', taskWithOverride, {});
-  assert.equal(dispatchOverride.envelope.Model, 'pro', 'Frontmatter model must override default');
-  assert.equal(dispatchOverride.envelope.Effort, 'high', 'Frontmatter effort must override default');
+  assert.equal(dispatchOverride.model, 'pro', 'Frontmatter model must override default');
+  assert.equal(dispatchOverride.effort, 'high', 'Frontmatter effort must override default');
+  assert.ok(dispatchOverride.command.includes('--model pro'),
+    `Frontmatter model must reach the agy command: ${dispatchOverride.command}`);
+  assert.ok(dispatchOverride.command.includes('--effort high'),
+    `Frontmatter effort must reach the agy command: ${dispatchOverride.command}`);
 });
 
 test('AC8: Unrecognized harness adapter logs actionable warning and falls back to generic', () => {
@@ -282,14 +311,21 @@ test('AC10: Harness configuration properties registered in .sdw/config.schema.js
 
   assert.ok(schema.properties.harness, 'Schema must define harness property');
   assert.ok(schema.properties.harness.properties.adapter, 'Schema must define harness.adapter');
-  assert.deepEqual(schema.properties.harness.properties.adapter.enum,
-    ['auto', 'antigravity', 'claude-code', 'opencode', 'cursor', 'generic']);
+  const expectedAdapters = ['auto', 'antigravity', 'claude-code', 'opencode', 'cursor', 'generic', 'dsh'];
+  const schemaEnum = schema.properties.harness.properties.adapter.enum;
+  assert.equal(schemaEnum.length, expectedAdapters.length, 'Schema adapter enum must list exactly the known adapters');
+  for (const adapter of expectedAdapters) {
+    assert.ok(schemaEnum.includes(adapter), `Schema adapter enum must include "${adapter}"`);
+  }
   assert.ok(schema.properties.harness.properties.subagent, 'Schema must define harness.subagent');
 
   // Also verify sdw_config.DEFAULT_SCHEMA has harness property
   assert.ok(sdwConfig.DEFAULT_SCHEMA.properties.harness, 'DEFAULT_SCHEMA must define harness property');
-  assert.deepEqual(sdwConfig.DEFAULT_SCHEMA.properties.harness.properties.adapter.enum,
-    ['auto', 'antigravity', 'claude-code', 'opencode', 'cursor', 'generic']);
+  const defaultEnum = sdwConfig.DEFAULT_SCHEMA.properties.harness.properties.adapter.enum;
+  assert.equal(defaultEnum.length, expectedAdapters.length, 'DEFAULT_SCHEMA adapter enum must list exactly the known adapters');
+  for (const adapter of expectedAdapters) {
+    assert.ok(defaultEnum.includes(adapter), `DEFAULT_SCHEMA adapter enum must include "${adapter}"`);
+  }
 });
 
 test('AC11: Reference documentation defines harness adapter interface and dispatch protocol', () => {
@@ -363,3 +399,478 @@ test('AC13: sdw_run dispatchNextTask attaches harness dispatch envelope', () =>
   assert.equal(result.envelope.harness.harness, 'generic');
   assert.equal(result.envelope.harness.mode, 'instruction');
 });
+
+// Spec 00091: dsh (DeepSeek Harness) adapter, AC1-AC5
+
+test('00091 AC1: sdw-config validation accepts adapter "dsh" and both schema copies list it', () => {
+  assert.ok(sdwConfig, 'sdw_config module must be available');
+  assert.equal(typeof sdwConfig.validateConfigSchema, 'function');
+
+  // sdw-config check passes with adapter: "dsh" (validateConfigSchema backs check)
+  const accepted = sdwConfig.validateConfigSchema({
+    specsDir: '{projectRoot}/.sdw/specs',
+    harness: { adapter: 'dsh' }
+  }, process.cwd());
+  assert.equal(accepted.valid, true,
+    `adapter "dsh" must pass config validation: ${JSON.stringify(accepted.errors)}`);
+  assert.ok(!accepted.errors.some(e => e.includes('harness.adapter')),
+    `No harness.adapter error expected for "dsh": ${JSON.stringify(accepted.errors)}`);
+
+  // Loaded config carries the explicit dsh adapter
+  const ws = setupWorkspace({ harness: { adapter: 'dsh' } });
+  assert.equal(sdwConfig.loadConfig(ws.tmpDir).harness.adapter, 'dsh');
+
+  // Both schema copies list "dsh" in the harness.adapter enum
+  const root = path.resolve(__dirname, '..');
+  const schemaCopies = [
+    path.join(root, '.sdw', 'config.schema.json'),
+    path.join(root, 'skills', 'sdw-config', 'references', 'config.schema.json')
+  ];
+  for (const schemaPath of schemaCopies) {
+    const schema = JSON.parse(fs.readFileSync(schemaPath, 'utf8'));
+    const adapterEnum = schema.properties.harness.properties.adapter.enum;
+    assert.ok(Array.isArray(adapterEnum), `${schemaPath} must define harness.adapter enum`);
+    assert.ok(adapterEnum.includes('dsh'), `${schemaPath} adapter enum must include "dsh": ${JSON.stringify(adapterEnum)}`);
+  }
+
+  // Embedded DEFAULT_SCHEMA stays in sync with the schema copies
+  const defaultEnum = sdwConfig.DEFAULT_SCHEMA.properties.harness.properties.adapter.enum;
+  assert.ok(defaultEnum.includes('dsh'), `DEFAULT_SCHEMA adapter enum must include "dsh": ${JSON.stringify(defaultEnum)}`);
+
+  // Input rejection: values outside the enum are still rejected descriptively
+  const rejected = sdwConfig.validateConfigSchema({
+    specsDir: '{projectRoot}/.sdw/specs',
+    harness: { adapter: 'not-a-harness' }
+  }, process.cwd());
+  assert.equal(rejected.valid, false, 'Unknown harness.adapter must be rejected');
+  assert.ok(rejected.errors.some(e => e.includes('harness.adapter')),
+    `Rejection must name harness.adapter: ${JSON.stringify(rejected.errors)}`);
+});
+
+test('00091 AC2: auto detection returns dsh for DSH_USER_AGENT_SUFFIX with dsh-profile/ prefix', () => {
+  assert.ok(harnessAdapters, 'harness_adapters module must be available');
+  assert.equal(typeof harnessAdapters.detectHarness, 'function');
+
+  assert.equal(harnessAdapters.detectHarness({ DSH_USER_AGENT_SUFFIX: 'dsh-profile/headless' }), 'dsh');
+  assert.equal(harnessAdapters.detectHarness({ DSH_USER_AGENT_SUFFIX: 'dsh-profile/web' }), 'dsh');
+  assert.equal(harnessAdapters.detectHarness({ DSH_USER_AGENT_SUFFIX: 'dsh-profile/tui' }), 'dsh');
+
+  // adapter "auto" dispatch routes through detection to the dsh envelope
+  const dispatch = harnessAdapters.formatDispatch('auto', {
+    taskId: 'task-1-test',
+    role: 'implementation',
+    promptFile: '.sdw/state/00091/task-task-1-test.prompt.md',
+    model: 'dsh-test-model',
+    effort: 'medium'
+  }, { env: { DSH_USER_AGENT_SUFFIX: 'dsh-profile/headless' } });
+  assert.equal(dispatch.harness, 'dsh', 'auto with dsh-profile marker must dispatch as dsh');
+  assert.equal(dispatch.mode, 'cli');
+});
+
+test('00091 AC3: no dsh detection without the dsh-profile/ prefix, and no ~/.dsh filesystem fallback', () => {
+  assert.ok(harnessAdapters, 'harness_adapters module must be available');
+
+  // Fake home carrying only an installation marker ~/.dsh (no session marker)
+  const fakeHome = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-fake-dsh-home-'));
+  fs.mkdirSync(path.join(fakeHome, '.dsh', 'profiles', 'headless'), { recursive: true });
+
+  // Absent env marker: installation on disk must not detect dsh
+  assert.equal(harnessAdapters.detectHarness({ HOME: fakeHome }), 'generic');
+  assert.equal(harnessAdapters.detectHarness({}, { homedir: fakeHome }), 'generic');
+  assert.equal(harnessAdapters.detectHarness({ HOME: fakeHome, DSH_HOME: path.join(fakeHome, '.dsh') }), 'generic');
+  assert.notEqual(harnessAdapters.detectHarness({ HOME: fakeHome }), 'dsh');
+
+  // Marker present but lacking the exact dsh-profile/ prefix must not detect dsh
+  for (const suffix of ['', 'dsh-profile', 'prefix-dsh-profile/headless', 'other-profile/headless', 'DSH-PROFILE/headless']) {
+    assert.equal(
+      harnessAdapters.detectHarness({ DSH_USER_AGENT_SUFFIX: suffix, HOME: fakeHome }),
+      'generic',
+      `DSH_USER_AGENT_SUFFIX "${suffix}" must not detect dsh`);
+  }
+
+  // Non-string marker value lacks the prefix and must not detect or crash
+  assert.equal(harnessAdapters.detectHarness({ DSH_USER_AGENT_SUFFIX: 123, HOME: fakeHome }), 'generic');
+});
+
+test('00091 AC4: dsh dispatch emits cli envelope starting with "dsh headless " carrying shared prompt text', () => {
+  assert.ok(harnessAdapters, 'harness_adapters module must be available');
+  assert.equal(typeof harnessAdapters.formatDispatch, 'function');
+
+  // Prompt file exists: shared prompt-file instruction text is carried
+  const promptFile = '.sdw/state/00091/task-task-1-test.prompt.md';
+  const instruction = `Read ${promptFile} and execute it exactly as written, then report back per its report contract.`;
+  const withFile = harnessAdapters.formatDispatch('dsh', {
+    taskId: 'task-1-test',
+    role: 'implementation',
+    promptFile,
+    promptContent: 'Prompt content that must yield to the prompt-file instruction.',
+    model: 'dsh-test-model',
+    effort: 'medium'
+  }, {});
+  assert.equal(withFile.harness, 'dsh');
+  assert.equal(withFile.mode, 'cli');
+  assert.ok(withFile.command, 'dsh dispatch must provide a CLI command');
+  assert.ok(withFile.command.startsWith('dsh headless '),
+    `Command must start with "dsh headless ": ${withFile.command}`);
+  assert.ok(withFile.command.includes(instruction),
+    `Command must carry the prompt-file instruction: ${withFile.command}`);
+
+  // No prompt file: provided prompt content is carried verbatim
+  const promptContent = 'Execute the dsh dispatch check ZZMARKER and report back.';
+  const withoutFile = harnessAdapters.formatDispatch('dsh', {
+    taskId: 'task-1-test',
+    role: 'implementation',
+    promptContent,
+    model: 'dsh-test-model',
+    effort: 'medium'
+  }, {});
+  assert.equal(withoutFile.harness, 'dsh');
+  assert.equal(withoutFile.mode, 'cli');
+  assert.ok(withoutFile.command.startsWith('dsh headless '),
+    `Command must start with "dsh headless ": ${withoutFile.command}`);
+  assert.ok(withoutFile.command.includes(promptContent),
+    `Command must carry the provided prompt content: ${withoutFile.command}`);
+});
+
+test('00091 AC5: dsh envelope records resolved model and effort without passing model as a CLI flag token', () => {
+  assert.ok(harnessAdapters, 'harness_adapters module must be available');
+
+  const dispatch = harnessAdapters.formatDispatch('dsh', {
+    taskId: 'task-1-test',
+    role: 'implementation',
+    promptFile: '.sdw/state/00091/task-task-1-test.prompt.md',
+    model: 'dsh-test-model-xyz',
+    effort: 'high'
+  }, {});
+
+  assert.equal(dispatch.harness, 'dsh');
+  assert.equal(dispatch.model, 'dsh-test-model-xyz', 'Envelope must record the resolved model');
+  assert.equal(dispatch.effort, 'high', 'Envelope must record the resolved effort');
+  assert.ok(dispatch.command, 'dsh dispatch must provide a CLI command');
+  assert.ok(!dispatch.command.includes('-m dsh-test-model-xyz'),
+    `Model must not be passed as a -m flag token: ${dispatch.command}`);
+  assert.ok(!dispatch.command.includes('--model dsh-test-model-xyz'),
+    `Model must not be passed as a --model flag token: ${dispatch.command}`);
+  assert.ok(!dispatch.command.includes('dsh-test-model-xyz'),
+    `Resolved model must not appear as a CLI flag token in the command: ${dispatch.command}`);
+});
+
+test('00091 AC6: existing detection precedence unchanged, dsh inserted after antigravity, generic fallthrough, invalid adapter warns and falls back', () => {
+  assert.ok(harnessAdapters, 'harness_adapters module must be available');
+  assert.equal(typeof harnessAdapters.detectHarness, 'function');
+
+  const dshEnv = { DSH_USER_AGENT_SUFFIX: 'dsh-profile/headless' };
+  const emptyHome = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-empty-home-'));
+
+  // Antigravity wins over every later marker, including the dsh marker
+  assert.equal(harnessAdapters.detectHarness({ HOME: emptyHome, ANTIGRAVITY_APP: '1', ...dshEnv }), 'antigravity');
+  assert.equal(harnessAdapters.detectHarness({ HOME: emptyHome, AGY_SESSION_ID: 's-1', ...dshEnv }), 'antigravity');
+  assert.equal(harnessAdapters.detectHarness({
+    HOME: emptyHome, ANTIGRAVITY_APP: '1', CLAUDE_CODE: '1', OPENCODE_RUN: '1',
+    CURSOR_PROJECT_DIR: '/project', ...dshEnv
+  }), 'antigravity');
+
+  // Antigravity filesystem marker also wins over the dsh marker
+  const agyHome = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-agy-home-'));
+  fs.mkdirSync(path.join(agyHome, '.gemini', 'antigravity'), { recursive: true });
+  assert.equal(harnessAdapters.detectHarness({ HOME: agyHome, ...dshEnv }), 'antigravity');
+  assert.equal(harnessAdapters.detectHarness({ ...dshEnv }, { homedir: agyHome }), 'antigravity');
+
+  // dsh is inserted after antigravity and before claude-code/opencode/cursor
+  assert.equal(harnessAdapters.detectHarness({ HOME: emptyHome, ...dshEnv, CLAUDE_CODE: '1' }), 'dsh');
+  assert.equal(harnessAdapters.detectHarness({ HOME: emptyHome, ...dshEnv, CLAUDE_PROJECT_DIR: '/project' }), 'dsh');
+  assert.equal(harnessAdapters.detectHarness({ HOME: emptyHome, ...dshEnv, OPENCODE_RUN: '1' }), 'dsh');
+  assert.equal(harnessAdapters.detectHarness({ HOME: emptyHome, ...dshEnv, OPENCODE_API_KEY: 'k' }), 'dsh');
+  assert.equal(harnessAdapters.detectHarness({ HOME: emptyHome, ...dshEnv, CURSOR_PROJECT_DIR: '/project' }), 'dsh');
+
+  // Precedence among the pre-existing markers is unchanged
+  assert.equal(harnessAdapters.detectHarness({ HOME: emptyHome, CLAUDE_CODE: '1', OPENCODE_RUN: '1' }), 'claude-code');
+  assert.equal(harnessAdapters.detectHarness({ HOME: emptyHome, CLAUDE_PROJECT_DIR: '/p', OPENCODE_API_KEY: 'k' }), 'claude-code');
+  assert.equal(harnessAdapters.detectHarness({ HOME: emptyHome, CLAUDE_CODE: '1', CURSOR_PROJECT_DIR: '/p' }), 'claude-code');
+  assert.equal(harnessAdapters.detectHarness({ HOME: emptyHome, OPENCODE_RUN: '1', CURSOR_PROJECT_DIR: '/p' }), 'opencode');
+  assert.equal(harnessAdapters.detectHarness({ HOME: emptyHome, OPENCODE_API_KEY: 'k', CURSOR_PROJECT_DIR: '/p' }), 'opencode');
+
+  // Generic fallthrough when no marker matches
+  assert.equal(harnessAdapters.detectHarness({ HOME: emptyHome }), 'generic');
+  assert.equal(harnessAdapters.detectHarness({ HOME: emptyHome, SOME_OTHER_VAR: 'value' }), 'generic');
+
+  // Unrecognized adapter value warns and falls back to generic (input rejection)
+  const warnings = [];
+  const originalWarn = console.warn;
+  console.warn = (...args) => warnings.push(args.join(' '));
+  try {
+    const dispatch = harnessAdapters.formatDispatch('unsupported_harness_xyz', {
+      taskId: 'task-1-test',
+      role: 'implementation',
+      promptFile: '.sdw/state/00091/task-task-1-test.prompt.md'
+    }, {});
+    assert.equal(dispatch.harness, 'generic', 'Unrecognized adapter must fall back to generic');
+    assert.equal(dispatch.mode, 'instruction');
+    assert.ok(warnings.some(w => w.includes('Unrecognized harness adapter') && w.includes('generic')),
+      `Warning must be logged: ${JSON.stringify(warnings)}`);
+  } finally {
+    console.warn = originalWarn;
+  }
+});
+
+test('00091 AC7: dsh confirmation modality resolves like generic (readline)', () => {
+  assert.ok(harnessAdapters, 'harness_adapters module must be available');
+  assert.equal(typeof harnessAdapters.formatConfirmation, 'function');
+
+  const dshConf = harnessAdapters.formatConfirmation('dsh', { question: 'Proceed with implementation?' });
+  assert.equal(dshConf.harness, 'dsh');
+  assert.equal(dshConf.modality, 'readline', 'dsh must join the readline confirmation group');
+
+  const genericConf = harnessAdapters.formatConfirmation('generic', { question: 'Proceed with implementation?' });
+  assert.equal(genericConf.harness, 'generic');
+  assert.equal(genericConf.modality, 'readline');
+  assert.equal(dshConf.modality, genericConf.modality, 'dsh modality must resolve to the same default as generic');
+
+  // Antigravity keeps its ask_question modality (unchanged)
+  const agyConf = harnessAdapters.formatConfirmation('antigravity', { question: 'Proceed?' });
+  assert.equal(agyConf.harness, 'antigravity');
+  assert.equal(agyConf.modality, 'ask_question');
+});
+
+test('00091 AC8: absent harness defaults adapter to auto and scaffolded default config passes validation', () => {
+  assert.ok(sdwConfig, 'sdw_config module must be available');
+  assert.equal(typeof sdwConfig.validateConfigSchema, 'function');
+
+  // Config file without a harness key loads with adapter "auto"
+  const ws = setupWorkspace();
+  const rawConfig = JSON.parse(fs.readFileSync(path.join(ws.sdwDir, 'config.json'), 'utf8'));
+  assert.ok(!('harness' in rawConfig), 'Fixture config must omit the harness key');
+  const cfg = sdwConfig.loadConfig(ws.tmpDir);
+  assert.ok(cfg.harness, 'Loaded config must populate harness defaults');
+  assert.equal(cfg.harness.adapter, 'auto', 'Absent harness must default adapter to auto');
+
+  // A config without harness passes schema validation (the check behind sdw-config check)
+  const absent = sdwConfig.validateConfigSchema({
+    specsDir: '{projectRoot}/.sdw/specs',
+    stateDir: '{projectRoot}/.sdw/state'
+  }, process.cwd());
+  assert.equal(absent.valid, true, `Config without harness must pass validation: ${JSON.stringify(absent.errors)}`);
+
+  // The scaffolded default configuration passes sdw-config check validation
+  const scaffolded = JSON.parse(JSON.stringify(sdwConfig.DEFAULT_CONFIG));
+  assert.equal(scaffolded.harness.adapter, 'auto', 'Scaffolded default adapter must be auto');
+  const checked = sdwConfig.validateConfigSchema(scaffolded, process.cwd());
+  assert.equal(checked.valid, true, `Scaffolded default config must pass validation: ${JSON.stringify(checked.errors)}`);
+});
+
+test('00091 AC9: FEATURES.md enumerates dsh with its marker and the refreshed dispatch shapes', () => {
+  const root = path.resolve(__dirname, '..');
+  const featuresPath = path.join(root, 'FEATURES.md');
+  assert.ok(fs.existsSync(featuresPath), 'FEATURES.md must exist');
+  const features = fs.readFileSync(featuresPath, 'utf8');
+
+  assert.ok(/\bdsh\b/.test(features), 'FEATURES.md must enumerate the dsh adapter');
+  assert.ok(features.includes('DSH_USER_AGENT_SUFFIX'),
+    'FEATURES.md must name the DSH_USER_AGENT_SUFFIX detection marker');
+  assert.ok(features.includes('dsh headless'),
+    'FEATURES.md must name the dsh headless dispatch shape');
+  assert.ok(features.includes('opencode run --variant'),
+    'FEATURES.md must name the refreshed opencode dispatch shape');
+  assert.ok(features.includes('claude -p'),
+    'FEATURES.md must name the refreshed claude-code dispatch shape');
+  assert.ok(features.includes('agent -p --trust --force'),
+    'FEATURES.md must name the refreshed cursor dispatch shape');
+  assert.ok(features.includes('agy -p --effort'),
+    'FEATURES.md must name the refreshed antigravity dispatch shape');
+});
+
+test('00091 AC10: opencode --variant and antigravity agy -p --effort refresh, with current/absent model omission', () => {
+  assert.ok(harnessAdapters, 'harness_adapters module must be available');
+
+  // opencode: model "current" omits -m, resolved valid effort rides --variant
+  const ocCurrent = harnessAdapters.formatDispatch('opencode', {
+    taskId: 'task-2-test',
+    role: 'implementation',
+    promptContent: 'Run the marker task and report.',
+    model: 'current',
+    effort: 'medium'
+  }, {});
+  assert.equal(ocCurrent.harness, 'opencode');
+  assert.equal(ocCurrent.mode, 'cli');
+  assert.ok(ocCurrent.command.includes('opencode run'), `Command must invoke opencode run: ${ocCurrent.command}`);
+  assert.ok(!/\s-m\s/.test(ocCurrent.command), `Model "current" must omit the -m flag: ${ocCurrent.command}`);
+  assert.ok(!ocCurrent.command.includes('current'), `Sentinel "current" must not leak into the command: ${ocCurrent.command}`);
+  assert.ok(ocCurrent.command.includes('--variant medium'),
+    `Resolved valid effort must ride --variant: ${ocCurrent.command}`);
+
+  // opencode: absent model resolves to current and likewise omits -m
+  const ocAbsent = harnessAdapters.formatDispatch('opencode', {
+    taskId: 'task-2-test',
+    role: 'implementation',
+    promptContent: 'Run the marker task and report.',
+    effort: 'high'
+  }, { config: {} });
+  assert.equal(ocAbsent.mode, 'cli');
+  assert.ok(!/\s-m\s/.test(ocAbsent.command), `Absent model must omit the -m flag: ${ocAbsent.command}`);
+  assert.ok(ocAbsent.command.includes('--variant high'),
+    `Resolved valid effort must ride --variant: ${ocAbsent.command}`);
+
+  // opencode: an invalid effort is omitted instead of riding --variant
+  const ocInvalidEffort = harnessAdapters.formatDispatch('opencode', {
+    taskId: 'task-2-test',
+    role: 'implementation',
+    promptContent: 'Run the marker task and report.',
+    model: 'opencode/deepseek-v4.1-flash-free',
+    effort: 'ultra'
+  }, {});
+  assert.ok(ocInvalidEffort.command.includes('-m opencode/deepseek-v4.1-flash-free'),
+    `Concrete model must ride -m: ${ocInvalidEffort.command}`);
+  assert.ok(!ocInvalidEffort.command.includes('--variant'),
+    `Invalid effort must be omitted from the command: ${ocInvalidEffort.command}`);
+
+  // antigravity: cli-mode agy -p, model "current" omits --model, valid effort rides --effort
+  const agyCurrent = harnessAdapters.formatDispatch('antigravity', {
+    taskId: 'task-2-test',
+    role: 'implementation',
+    promptContent: 'Run the marker task and report.',
+    model: 'current',
+    effort: 'high'
+  }, {});
+  assert.equal(agyCurrent.harness, 'antigravity');
+  assert.equal(agyCurrent.mode, 'cli');
+  assert.ok(agyCurrent.command, 'Antigravity dispatch must provide a CLI command');
+  assert.ok(agyCurrent.command.includes('agy -p'), `Command must invoke agy -p: ${agyCurrent.command}`);
+  assert.ok(!agyCurrent.command.includes('--model'), `Model "current" must omit --model: ${agyCurrent.command}`);
+  assert.ok(!agyCurrent.command.includes('current'), `Sentinel "current" must not leak into the command: ${agyCurrent.command}`);
+  assert.ok(agyCurrent.command.includes('--effort high'),
+    `Resolved valid effort must ride --effort: ${agyCurrent.command}`);
+
+  // antigravity: absent model likewise omits --model
+  const agyAbsent = harnessAdapters.formatDispatch('antigravity', {
+    taskId: 'task-2-test',
+    role: 'implementation',
+    promptContent: 'Run the marker task and report.',
+    effort: 'low'
+  }, { config: {} });
+  assert.equal(agyAbsent.mode, 'cli');
+  assert.ok(!agyAbsent.command.includes('--model'), `Absent model must omit --model: ${agyAbsent.command}`);
+  assert.ok(agyAbsent.command.includes('--effort low'),
+    `Resolved valid effort must ride --effort: ${agyAbsent.command}`);
+
+  // antigravity: an invalid effort is omitted instead of riding --effort
+  const agyInvalidEffort = harnessAdapters.formatDispatch('antigravity', {
+    taskId: 'task-2-test',
+    role: 'implementation',
+    promptContent: 'Run the marker task and report.',
+    model: 'flash',
+    effort: 'ultra'
+  }, {});
+  assert.ok(agyInvalidEffort.command.includes('--model flash'),
+    `Concrete model must ride --model: ${agyInvalidEffort.command}`);
+  assert.ok(!agyInvalidEffort.command.includes('--effort'),
+    `Invalid effort must be omitted from the command: ${agyInvalidEffort.command}`);
+});
+
+test('00091 AC11: claude-code emits claude -p and cursor emits agent -p --trust --force, omitting --model for current', () => {
+  assert.ok(harnessAdapters, 'harness_adapters module must be available');
+
+  // claude-code: cli-mode claude -p, model "current" omits --model
+  const claudeCurrent = harnessAdapters.formatDispatch('claude-code', {
+    taskId: 'task-2-test',
+    role: 'implementation',
+    promptContent: 'Run the marker task and report.',
+    model: 'current',
+    effort: 'high'
+  }, {});
+  assert.equal(claudeCurrent.harness, 'claude-code');
+  assert.equal(claudeCurrent.mode, 'cli');
+  assert.ok(claudeCurrent.command, 'Claude Code dispatch must provide a CLI command');
+  assert.ok(claudeCurrent.command.includes('claude -p'), `Command must invoke claude -p: ${claudeCurrent.command}`);
+  assert.ok(!claudeCurrent.command.includes('claude agent'), `Command must not use a claude agent subcommand: ${claudeCurrent.command}`);
+  assert.ok(!claudeCurrent.command.includes('--model'), `Model "current" must omit --model: ${claudeCurrent.command}`);
+  assert.ok(!claudeCurrent.command.includes('current'), `Sentinel "current" must not leak into the command: ${claudeCurrent.command}`);
+  assert.equal(claudeCurrent.model, 'current', 'Envelope must record the resolved model');
+  assert.equal(claudeCurrent.effort, 'high', 'Envelope must record the resolved effort');
+
+  // claude-code: concrete model rides --model
+  const claudeConcrete = harnessAdapters.formatDispatch('claude-code', {
+    taskId: 'task-2-test',
+    role: 'implementation',
+    promptContent: 'Run the marker task and report.',
+    model: 'claude-3-5-sonnet',
+    effort: 'low'
+  }, {});
+  assert.equal(claudeConcrete.mode, 'cli');
+  assert.ok(claudeConcrete.command.includes('claude -p'), `Command must invoke claude -p: ${claudeConcrete.command}`);
+  assert.ok(claudeConcrete.command.includes('--model claude-3-5-sonnet'),
+    `Concrete model must ride --model: ${claudeConcrete.command}`);
+
+  // cursor: cli-mode agent -p --trust --force, model "current" omits --model
+  const cursorCurrent = harnessAdapters.formatDispatch('cursor', {
+    taskId: 'task-2-test',
+    role: 'implementation',
+    promptContent: 'Run the marker task and report.',
+    model: 'current',
+    effort: 'medium'
+  }, {});
+  assert.equal(cursorCurrent.harness, 'cursor');
+  assert.equal(cursorCurrent.mode, 'cli');
+  assert.ok(cursorCurrent.command, 'Cursor dispatch must provide a CLI command');
+  assert.ok(cursorCurrent.command.includes('agent -p --trust --force'),
+    `Command must invoke agent -p --trust --force: ${cursorCurrent.command}`);
+  assert.ok(!cursorCurrent.command.includes('--model'), `Model "current" must omit --model: ${cursorCurrent.command}`);
+  assert.ok(!cursorCurrent.command.includes('current'), `Sentinel "current" must not leak into the command: ${cursorCurrent.command}`);
+  assert.equal(cursorCurrent.model, 'current', 'Envelope must record the resolved model');
+  assert.equal(cursorCurrent.effort, 'medium', 'Envelope must record the resolved effort');
+
+  // cursor: concrete model rides --model alongside the trust/force flags
+  const cursorConcrete = harnessAdapters.formatDispatch('cursor', {
+    taskId: 'task-2-test',
+    role: 'implementation',
+    promptContent: 'Run the marker task and report.',
+    model: 'cursor-model-xyz',
+    effort: 'low'
+  }, {});
+  assert.equal(cursorConcrete.mode, 'cli');
+  assert.ok(cursorConcrete.command.includes('agent -p --trust --force'),
+    `Command must invoke agent -p --trust --force: ${cursorConcrete.command}`);
+  assert.ok(cursorConcrete.command.includes('--model cursor-model-xyz'),
+    `Concrete model must ride --model: ${cursorConcrete.command}`);
+});
+
+test('00091 AC12: every cli-mode adapter embeds the shared prompt instruction and shell-escapes embedded double quotes', () => {
+  assert.ok(harnessAdapters, 'harness_adapters module must be available');
+
+  const cliAdapters = ['opencode', 'claude-code', 'cursor', 'antigravity', 'dsh'];
+  const promptFile = '.sdw/state/00091/task-task-2-test.prompt.md';
+  const instruction = `Read ${promptFile} and execute it exactly as written, then report back per its report contract.`;
+
+  for (const adapter of cliAdapters) {
+    // Prompt file set: the shared instruction text replaces the bare prompt-file path
+    const withFile = harnessAdapters.formatDispatch(adapter, {
+      taskId: 'task-2-test',
+      role: 'implementation',
+      promptFile,
+      promptContent: 'Prompt content that must yield to the prompt-file instruction.',
+      model: 'some-model-xyz',
+      effort: 'medium'
+    }, {});
+    assert.equal(withFile.harness, adapter);
+    assert.equal(withFile.mode, 'cli', `${adapter} dispatch must be cli-mode`);
+    assert.ok(withFile.command, `${adapter} dispatch must provide a CLI command`);
+    assert.ok(withFile.command.includes(instruction),
+      `${adapter} command must embed the shared prompt instruction: ${withFile.command}`);
+    assert.ok(!withFile.command.includes(`"${promptFile}"`),
+      `${adapter} command must not pass the bare prompt-file path as the message: ${withFile.command}`);
+
+    // Double quote inside promptContent arrives shell-escaped in the command
+    const quoted = harnessAdapters.formatDispatch(adapter, {
+      taskId: 'task-2-test',
+      role: 'implementation',
+      promptContent: 'Say "hello" ZZMARKER and report back.',
+      model: 'some-model-xyz',
+      effort: 'medium'
+    }, {});
+    assert.equal(quoted.mode, 'cli', `${adapter} dispatch must be cli-mode`);
+    assert.ok(quoted.command, `${adapter} dispatch must provide a CLI command`);
+    assert.ok(quoted.command.includes('\\"hello\\"'),
+      `${adapter} command must shell-escape embedded double quotes: ${quoted.command}`);
+    assert.ok(!quoted.command.includes('"hello"'),
+      `${adapter} command must not leak unescaped double quotes: ${quoted.command}`);
+  }
+});
diff --git a/tests/sdw_llm_config_production_wiring.test.cjs b/tests/sdw_llm_config_production_wiring.test.cjs
index dd3f0db..bcd2ee6 100644
--- a/tests/sdw_llm_config_production_wiring.test.cjs
+++ b/tests/sdw_llm_config_production_wiring.test.cjs
@@ -265,14 +265,18 @@ test('Convergence: runJudgeCommand omits SDW_JUDGE_MODEL for the current sentine
   }
 });
 
-// Convergence: Antigravity envelope must omit the "current" sentinel (AC3/AC4).
-test('Convergence: antigravity envelope omits Model for the current sentinel', () => {
+// Convergence (spec 00091 AC10): the antigravity `agy -p` cli envelope must
+// omit the "current" sentinel from --model, mirroring the opencode branch.
+test('Convergence: antigravity agy command omits --model for the current sentinel', () => {
   const adapters = require('../skills/sdw-run/scripts/harness_adapters.cjs');
   const base = { taskId: 't-1', role: 'implementation', promptFile: 'p.md', promptContent: '' };
   const current = adapters.formatDispatch('antigravity', base, { config: {}, env: {} });
-  assert.ok(!('Model' in current.envelope), `Sentinel must be omitted: ${JSON.stringify(current.envelope)}`);
+  assert.equal(current.mode, 'cli', `Antigravity dispatches via the agy CLI: ${JSON.stringify(current)}`);
+  assert.ok(current.command.startsWith('agy -p '), `Command must be an agy headless run: ${current.command}`);
+  assert.ok(!current.command.includes('--model'), `Sentinel must be omitted: ${current.command}`);
   const concrete = adapters.formatDispatch('antigravity', base, {
     config: { llmConfig: { implement: 'impl-model-7' } }, env: {}
   });
-  assert.equal(concrete.envelope.Model, 'impl-model-7', 'Concrete model ids must still dispatch');
+  assert.equal(concrete.model, 'impl-model-7', 'Concrete model ids must still dispatch');
+  assert.ok(concrete.command.includes('--model impl-model-7'), `Concrete model must reach the command: ${concrete.command}`);
 });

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
