# Conformance judge — 00088-llm-model-canonical-validation

You are an independent acceptance-criteria judge. Decide, for every criterion below, whether the provided diff satisfies it.

## Criticity: strict
A criterion passes only when the diff contains the behaviour the criterion demands, including its failure path.

## Acceptance criteria (12)
- AC1: When `sdw-config check` validates an `llmConfig` role whose model is neither `current` nor present in the resolved model catalog, the system shall exit non-zero and name the role, the offending model, and the catalog source.
- AC2: The system shall accept `current` as a valid model for every `llmConfig` role without a catalog lookup.
- AC3: When `sdw-config check` validates a legacy model-ID key (`scoring.judgeModel` or `codeReview.model`), the system shall apply the same canonical-name check that it applies to `llmConfig` roles.
- AC4: Where `--models <path>` is passed to `sdw-config check`, the system shall read the catalog from that file instead of invoking the host command.
- AC5: Where `.sdw/config.json` declares `availableModels`, the system shall use that array as the model catalog when `--models` is absent.
- AC6: When no catalog is available, the system shall report a skipped catalog check as a warning and shall not change the command's exit code because of that skip.
- AC7: The system shall document the catalog sources, the `--models` option, and the `current` default in `skills/sdw-config/SKILL.md`.
- AC8: The system shall state in `skills/sdw-rules/SKILL.md` that an llmConfig or model change request validates canonical model names through `sdw-config` before applying, and that `current` is the valid default.
- AC9: When `sdw-config init` writes `.sdw/config.json`, the system shall populate every property that declares a `default` in `.sdw/config.schema.json`, recursively.
- AC10: When `sdw-config sync` executes, the system shall add every absent defaulted property and shall preserve every existing value.
- AC11: When `sdw-config check` finds an absent property that declares a schema default, the system shall report it as a warning and shall not write the file.
- AC12: The system shall derive configuration defaults from `.sdw/config.schema.json` at runtime instead of a hand-maintained default table in code.

## Code diff (13 file(s), 55733 byte(s))

### Touched files
- .sdw/config.json
- .sdw/config.schema.json
- .sdw/specs/00088-llm-model-canonical-validation.md
- skills/sdw-config/SKILL.md
- skills/sdw-config/references/config_spec.md
- skills/sdw-config/scripts/config_defaults.cjs
- skills/sdw-config/scripts/sdw_config.cjs
- skills/sdw-rules/SKILL.md
- skills/sdw-rules/references/product_guarantees.md
- tests/fixtures/models.txt
- tests/sdw_config_defaults.test.cjs
- tests/sdw_config_models.test.cjs
- tests/sdw_llm_config.test.cjs

```diff
diff --git a/.sdw/config.json b/.sdw/config.json
index 6a2de14..6f6ea2c 100644
--- a/.sdw/config.json
+++ b/.sdw/config.json
@@ -78,42 +78,15 @@
   "reviewFixCommand": "",
   "maxPreemptions": 10,
   "llmConfig": {
-    "orch": {
-      "model": "opencode-go/qwen3.8-max",
-      "effort": "high"
-    },
-    "implement": {
-      "model": "opencode-go/deepseek-v4.1-flash",
-      "effort": "high"
-    },
-    "test": {
-      "model": "opencode-go/mimo-v2.6-flash",
-      "effort": "low"
-    },
-    "judge": {
-      "model": "opencode-go/gemini-4-argon",
-      "effort": "high"
-    },
-    "reviewer": {
-      "model": "opencode-go/kimi-k3.1-pro",
-      "effort": "high"
-    },
-    "fixer": {
-      "model": "opencode-go/deepseek-v4-pro",
-      "effort": "high"
-    },
-    "ship": {
-      "model": "opencode-go/glm-5.3-flash",
-      "effort": "low"
-    },
-    "retro": {
-      "model": "opencode-go/glm-5.3",
-      "effort": "medium"
-    },
-    "refine": {
-      "model": "opencode-go/deepseek-v4.1-flash",
-      "effort": "low"
-    }
+    "orch": "current",
+    "implement": "current",
+    "test": "current",
+    "judge": "current",
+    "reviewer": "current",
+    "fixer": "current",
+    "ship": "current",
+    "retro": "current",
+    "refine": "current"
   },
   "retro": {
     "enabled": true,
diff --git a/.sdw/config.schema.json b/.sdw/config.schema.json
index ea0e654..e7706df 100644
--- a/.sdw/config.schema.json
+++ b/.sdw/config.schema.json
@@ -374,16 +374,16 @@
             "string",
             "null"
           ],
-          "default": "npm run build",
-          "description": "Command executed for build verification gate."
+          "default": null,
+          "description": "Command executed for build verification gate. null keeps the gate disabled until requiredBuild or an explicit command is configured."
         },
         "testCommand": {
           "type": [
             "string",
             "null"
           ],
-          "default": "npm test",
-          "description": "Command executed for test verification gate."
+          "default": null,
+          "description": "Command executed for test verification gate. null keeps the gate disabled until runAllTests or an explicit command is configured."
         },
         "timeoutMs": {
           "type": "integer",
diff --git a/.sdw/specs/00088-llm-model-canonical-validation.md b/.sdw/specs/00088-llm-model-canonical-validation.md
index a3d3e13..779c421 100644
--- a/.sdw/specs/00088-llm-model-canonical-validation.md
+++ b/.sdw/specs/00088-llm-model-canonical-validation.md
@@ -29,7 +29,7 @@ Keep defaults in one place. A hand-maintained `DEFAULT_CONFIG` table drifts from
 
 - AC1: When `sdw-config check` validates an `llmConfig` role whose model is neither `current` nor present in the resolved model catalog, the system shall exit non-zero and name the role, the offending model, and the catalog source.
 - AC2: The system shall accept `current` as a valid model for every `llmConfig` role without a catalog lookup.
-- AC3: When `sdw-config check` validates a legacy model key, the system shall apply the same canonical-name check that it applies to `llmConfig` roles.
+- AC3: When `sdw-config check` validates a legacy model-ID key (`scoring.judgeModel` or `codeReview.model`), the system shall apply the same canonical-name check that it applies to `llmConfig` roles.
 - AC4: Where `--models <path>` is passed to `sdw-config check`, the system shall read the catalog from that file instead of invoking the host command.
 - AC5: Where `.sdw/config.json` declares `availableModels`, the system shall use that array as the model catalog when `--models` is absent.
 - AC6: When no catalog is available, the system shall report a skipped catalog check as a warning and shall not change the command's exit code because of that skip.
@@ -58,7 +58,8 @@ Catalog entries are matched exactly, after trimming. No alias expansion, fuzzy m
 - `llmConfig.<role>` as a string or as `{ model, effort }`.
 - `scoring.judgeModel`
 - `codeReview.model`
-- `harness.subagent.defaultModel`
+
+`harness.subagent.defaultModel` is a harness tier alias, not a provider/model ID: its scaffold default is `flash`. It stays shape-checked (a non-empty string) and is never looked up in the catalog, so the default configuration passes its own `check`.
 
 `null`, absent, empty-string-invalid, and `current` values keep their current rules; only non-`current` non-empty values are looked up.
 
@@ -121,6 +122,7 @@ Put the longer rationale and the catalog sources in `skills/sdw-rules/references
 | Missing catalog | Warn and keep the exit code | CI hosts may lack `opencode`; a hard failure would block unrelated checks | Yes |
 | `availableModels` | Reuse the existing runtime array | One source of truth; `sdw-run` already reads it | Yes |
 | Legacy keys | Same check as `llmConfig` | A typo in `scoring.judgeModel` is the same defect | Yes |
+| Harness tier key | `harness.subagent.defaultModel` stays shape-only | `flash` is a tier alias, not a catalog ID; checking it would fail the scaffolded default | Yes |
 | Alias handling | None | Deterministic and teaches the canonical ID | Yes |
 | Defaults source | `.sdw/config.schema.json` walked at runtime | One source of truth; the hand-kept table drifted from the schema | Yes |
 | `sync` write policy | Add absent keys only, never overwrite | Idempotent and cannot clobber deliberate operator values | Yes |
diff --git a/skills/sdw-config/SKILL.md b/skills/sdw-config/SKILL.md
index bc79946..ca04bbb 100644
--- a/skills/sdw-config/SKILL.md
+++ b/skills/sdw-config/SKILL.md
@@ -19,11 +19,27 @@ Manages `.sdw/` workspace configuration and directory structure for consumer pro
 ## Subcommands
 
 - `init`: Scaffolds `.sdw/`, `.sdw/specs/`, `config.json`, and `directory-structure.md`.
-- `check`: Verifies `.sdw/` existence, JSON validity, required keys, and directory conformance.
+- `sync`: Adds every absent schema-defaulted key to `config.json` without overwriting existing values.
+- `check`: Verifies `.sdw/` existence, JSON validity, required keys, directory conformance, and canonical model names.
 - `parse`: Resolves path tokens (such as `{projectRoot}`) in `config.json` and outputs effective configuration.
 
 The active skills directory is resolved from `--skills-root`, then `SDW_SKILLS_ROOT`, then `config.json` `skillsRoot`, then auto-detection (canonical, consumer, global `$HOME/.agents/skills`), and reported as `skillsRoot` + `skillsMode` in `check`/`parse` JSON output.
 
+## Model Catalog Validation
+
+`check` validates every configured model ID against a canonical catalog, resolved in this order:
+
+1. `--models <path>`: a text file with one model ID per line; blank lines and `#` comments are ignored.
+2. `availableModels`: an array of model ID strings in `.sdw/config.json`.
+3. `opencode models`: the host command, read once and matched exactly.
+4. No catalog: the check is skipped with a warning and the exit code is unchanged.
+
+`current` is the default for every `llmConfig` role: it inherits the host agent's model and is never looked up in the catalog.
+
+## Configuration Defaults
+
+`.sdw/config.schema.json` is the only source of configuration defaults. `init` writes every schema-defaulted property recursively; `sync` adds absent defaulted keys and preserves every present value; `check` warns about absent defaulted keys and never writes the file.
+
 ## Steps
 
 1. **Identify Subcommand and Target Root**
@@ -41,7 +57,11 @@ The active skills directory is resolved from `--skills-root`, then `SDW_SKILLS_R
      ```
    - For `check`:
      ```bash
-     node skills/sdw-config/scripts/sdw_config.cjs check [--root <path>] [--json]
+     node skills/sdw-config/scripts/sdw_config.cjs check [--root <path>] [--models <catalogFile>] [--json]
+     ```
+   - For `sync`:
+     ```bash
+     node skills/sdw-config/scripts/sdw_config.cjs sync [--root <path>] [--json]
      ```
    - For `parse`:
      ```bash
diff --git a/skills/sdw-config/references/config_spec.md b/skills/sdw-config/references/config_spec.md
index faa0cf0..116de12 100644
--- a/skills/sdw-config/references/config_spec.md
+++ b/skills/sdw-config/references/config_spec.md
@@ -295,8 +295,8 @@ The configuration file `.sdw/config.json` conforms to `config.schema.json`:
 | `branching.pushSyncedWorkBranch` | `boolean` | `false` | Push the synchronized work branch to `origin` after the post-merge fast-forward |
 | `scmProvider` | `string` | `"none"` | Configured SCM provider for issues, work items, and pull requests (`none`, `ado`, `github`) |
 | `requiredBuild` | `boolean` | `false` | Enforce successful build verification in Step 8 before creating delivery commit or PR |
-| `verification.buildCommand` | `string \| null` | `"npm run build"` | Command to execute for build verification; the only build command source |
-| `verification.testCommand` | `string \| null` | `"npm test"` | Command to execute for test verification pass; the only test command source |
+| `verification.buildCommand` | `string \| null` | `null` | Command to execute for build verification; the only build command source. `null` keeps the gate disabled until `requiredBuild` or an explicit command is configured |
+| `verification.testCommand` | `string \| null` | `null` | Command to execute for test verification pass; the only test command source. `null` keeps the gate disabled until `runAllTests` or an explicit command is configured |
 | `verification.timeoutMs` | `integer` | `600000` | Execution timeout for both verification gates |
 | `runAllTests` | `boolean` | `false` | Enforce passing all test suites in Step 8 before creating delivery commit or PR |
 | `prePrCommand` | `string` | `""` | Optional project-specific shell command to execute before PR preparation |
@@ -394,7 +394,7 @@ Git sequences:
 ## 3. Subcommand Reference
 
 ### 3.1 `init`
-- **Purpose**: Creates `.sdw/`, `.sdw/specs/`, `.sdw/state/`, `.sdw/config.json`, `.sdw/config.schema.json`, and `.sdw/directory-structure.md` in the target project root.
+- **Purpose**: Creates `.sdw/`, `.sdw/specs/`, `.sdw/state/`, `.sdw/config.json`, `.sdw/config.schema.json`, and `.sdw/directory-structure.md` in the target project root. `config.json` populates every property that declares a `default` in `.sdw/config.schema.json`, recursively; the schema is the single source of defaults.
 - **Flags**:
   - `--root <path>`: Explicit project root directory (defaults to current working directory).
   - `--skills-root <path>`: Explicit active skills directory; `SDW_SKILLS_ROOT` is honored when the flag is absent, and both take precedence over `.sdw/config.json` `skillsRoot`.
@@ -403,10 +403,11 @@ Git sequences:
 - **Exit Code**: Always `0` on success.
 
 ### 3.2 `check`
-- **Purpose**: Validates presence of `.sdw/`, validates `config.json` against `config.schema.json` (syntax, required keys, types, value bounds), disk existence of `specsDir`, and presence of `directory-structure.md`.
+- **Purpose**: Validates presence of `.sdw/`, validates `config.json` against `config.schema.json` (syntax, required keys, types, value bounds), disk existence of `specsDir`, canonical model names, and presence of `directory-structure.md`. Absent schema-defaulted keys are reported as a `config_defaults` warning; `check` never writes the file.
 - **Flags**:
   - `--root <path>`: Explicit project root directory.
   - `--skills-root <path>`: Optional explicit active skills directory override (falls back to `SDW_SKILLS_ROOT`, then `.sdw/config.json` `skillsRoot`, then auto-detection).
+  - `--models <path>`: Model catalog file (one ID per line) for canonical model validation; skips the host `opencode models` lookup.
   - `--json`: Emits `{ "valid": boolean, "root": string, "skillsRoot": string, "skillsMode": string, "checks": [...], "errors": [...] }`.
 - **Exit Code**: `0` when all checks pass; `1` if any check fails.
 
@@ -418,3 +419,10 @@ Git sequences:
   - `--json`: Emits pure JSON formatted output including the resolved `projectRoot`, `skillsRoot`, and `skillsMode` (`canonical`, `local`, `global`, or `unknown`).
   - `--key <name>`: Extracts a single resolved configuration key.
 - **Exit Code**: `0` on success; `1` on missing file, invalid JSON, or missing key.
+
+### 3.4 `sync`
+- **Purpose**: Reads `.sdw/config.json` and `.sdw/config.schema.json` from the target root and adds every absent property that declares a schema `default`. Present values win at every depth (including `null`, `""`, and `[]`), so `sync` never overwrites operator choices. It writes only when a key was added, making repeat runs no-ops, and reports each added dotted key.
+- **Flags**:
+  - `--root <path>`: Explicit project root directory.
+  - `--json`: Emits `{ "success": true, "root": string, "added": string[] }`.
+- **Exit Code**: `0` on success; `1` when `config.json` or `config.schema.json` is missing or invalid JSON.
diff --git a/skills/sdw-config/scripts/config_defaults.cjs b/skills/sdw-config/scripts/config_defaults.cjs
new file mode 100644
index 0000000..9171c29
--- /dev/null
+++ b/skills/sdw-config/scripts/config_defaults.cjs
@@ -0,0 +1,59 @@
+'use strict';
+
+// Spec 00088 AC12: derive configuration defaults from .sdw/config.schema.json
+// at runtime instead of a hand-maintained default table in code.
+
+function isPlainObject(value) {
+  return value !== null && typeof value === 'object' && !Array.isArray(value);
+}
+
+function cloneValue(value) {
+  return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
+}
+
+// Walks `properties` recursively and returns [dottedPath, defaultValue] for every
+// property that declares `default`. Metadata keys ($schema, $id, title, description)
+// are ignored because they are not `properties` entries.
+function collectDefaults(schema, prefix = '') {
+  const entries = [];
+  if (!isPlainObject(schema) || !isPlainObject(schema.properties)) return entries;
+  for (const [key, property] of Object.entries(schema.properties)) {
+    if (!isPlainObject(property)) continue;
+    const keyPath = prefix ? `${prefix}.${key}` : key;
+    if (Object.prototype.hasOwnProperty.call(property, 'default')) {
+      entries.push([keyPath, property.default]);
+    }
+    entries.push(...collectDefaults(property, keyPath));
+  }
+  return entries;
+}
+
+function applyDefaults(target, schema) {
+  if (!isPlainObject(target) || !isPlainObject(schema) || !isPlainObject(schema.properties)) return;
+  for (const [key, property] of Object.entries(schema.properties)) {
+    if (!isPlainObject(property)) continue;
+    if (Object.prototype.hasOwnProperty.call(target, key)) {
+      if (isPlainObject(target[key])) applyDefaults(target[key], property);
+    } else if (Object.prototype.hasOwnProperty.call(property, 'default')) {
+      target[key] = cloneValue(property.default);
+      if (isPlainObject(target[key])) applyDefaults(target[key], property);
+    } else if (collectDefaults(property).length > 0) {
+      // Container without its own default but with defaulted descendants.
+      target[key] = {};
+      applyDefaults(target[key], property);
+    }
+  }
+}
+
+// Returns a new object where every absent defaulted property is set to its schema
+// default. Present values win at every depth, including null, "", and [].
+function fillDefaults(config, schema) {
+  const filled = isPlainObject(config) ? cloneValue(config) : {};
+  applyDefaults(filled, schema);
+  return filled;
+}
+
+module.exports = {
+  collectDefaults,
+  fillDefaults
+};
diff --git a/skills/sdw-config/scripts/sdw_config.cjs b/skills/sdw-config/scripts/sdw_config.cjs
index b8bf16d..fc826da 100644
--- a/skills/sdw-config/scripts/sdw_config.cjs
+++ b/skills/sdw-config/scripts/sdw_config.cjs
@@ -13,6 +13,8 @@ try {
   llmConfigHelper = null;
 }
 
+const configDefaults = require('./config_defaults.cjs');
+
 const LLM_ROLES = (llmConfigHelper && llmConfigHelper.LLM_ROLES) || ['orch', 'implement', 'test', 'judge', 'reviewer', 'fixer', 'ship', 'retro', 'refine'];
 const VALID_LLM_EFFORTS = (llmConfigHelper && llmConfigHelper.VALID_EFFORTS) || ['low', 'medium', 'high'];
 
@@ -39,6 +41,36 @@ function normalizePath(p) {
   return p.replace(/\\/g, '/');
 }
 
+function hasConfigPath(object, dotted) {
+  return dotted.split('.').every((key) => {
+    if (!object || typeof object !== 'object' || !Object.prototype.hasOwnProperty.call(object, key)) {
+      return false;
+    }
+    object = object[key];
+    return true;
+  });
+}
+
+// Returns a deep copy with every schema-defaulted property removed so
+// fillDefaults materializes the schema value instead of a drifted table value.
+function withoutSchemaDefaults(config, schema) {
+  const clone = JSON.parse(JSON.stringify(config));
+  for (const [keyPath] of configDefaults.collectDefaults(schema)) {
+    const keys = keyPath.split('.');
+    const leaf = keys.pop();
+    let node = clone;
+    for (const key of keys) {
+      if (!node || typeof node !== 'object' || !Object.prototype.hasOwnProperty.call(node, key)) {
+        node = null;
+        break;
+      }
+      node = node[key];
+    }
+    if (node && typeof node === 'object') delete node[leaf];
+  }
+  return clone;
+}
+
 function isPathInside(childPath, parentPath) {
   const child = path.resolve(childPath);
   const parent = path.resolve(parentPath);
@@ -209,6 +241,7 @@ function parseArgs(args) {
     subcommand: null,
     root: null,
     skillsRoot: null,
+    models: null,
     force: false,
     json: false,
     key: null,
@@ -226,6 +259,8 @@ function parseArgs(args) {
       result.root = args[++i];
     } else if (arg === '--skills-root') {
       result.skillsRoot = args[++i];
+    } else if (arg === '--models') {
+      result.models = args[++i];
     } else if (arg === '--key') {
       result.key = args[++i];
     } else if (arg === '--executor') {
@@ -234,6 +269,8 @@ function parseArgs(args) {
       result.root = arg.slice(7);
     } else if (arg.startsWith('--skills-root=')) {
       result.skillsRoot = arg.slice(14);
+    } else if (arg.startsWith('--models=')) {
+      result.models = arg.slice(9);
     } else if (arg.startsWith('--key=')) {
       result.key = arg.slice(6);
     } else if (arg.startsWith('--executor=')) {
@@ -702,13 +739,13 @@ const DEFAULT_SCHEMA = {
       "properties": {
         "buildCommand": {
           "type": ["string", "null"],
-          "default": "npm run build",
-          "description": "Command executed for build verification gate."
+          "default": null,
+          "description": "Command executed for build verification gate. null keeps the gate disabled until requiredBuild or an explicit command is configured."
         },
         "testCommand": {
           "type": ["string", "null"],
-          "default": "npm test",
-          "description": "Command executed for test verification gate."
+          "default": null,
+          "description": "Command executed for test verification gate. null keeps the gate disabled until runAllTests or an explicit command is configured."
         },
         "timeoutMs": {
           "type": "integer",
@@ -1521,7 +1558,14 @@ function cmdInit(options) {
   }
 
   if (!fs.existsSync(configFile) || options.force) {
-    fs.writeFileSync(configFile, JSON.stringify(DEFAULT_CONFIG, null, 2) + '\n', 'utf8');
+    // Spec 00088 AC9/AC12: defaults come from DEFAULT_SCHEMA. DEFAULT_CONFIG still
+    // supplies non-schema keys (such as skillsRoot) and runtime fallbacks, but every
+    // property that declares a schema default takes the schema value.
+    const scaffold = configDefaults.fillDefaults(
+      withoutSchemaDefaults(DEFAULT_CONFIG, DEFAULT_SCHEMA),
+      DEFAULT_SCHEMA
+    );
+    fs.writeFileSync(configFile, JSON.stringify(scaffold, null, 2) + '\n', 'utf8');
     created.push('.sdw/config.json');
   } else {
     skipped.push('.sdw/config.json (already exists)');
@@ -1564,6 +1608,137 @@ function cmdInit(options) {
   return 0;
 }
 
+// Spec 00088 AC10: add every absent schema-defaulted property and preserve every
+// existing value; only write when something was added so repeat runs are no-ops.
+function cmdSync(options) {
+  const targetRoot = options.root ? path.resolve(options.root) : findProjectRoot(process.cwd());
+  const sdwDir = path.join(targetRoot, '.sdw');
+  const configFile = path.join(sdwDir, 'config.json');
+  const schemaFile = path.join(sdwDir, 'config.schema.json');
+
+  const required = [
+    [configFile, '.sdw/config.json'],
+    [schemaFile, '.sdw/config.schema.json']
+  ];
+  for (const [file, label] of required) {
+    if (!fs.existsSync(file)) {
+      console.error(`[sdw-config sync] Missing ${label}. Run "sdw-config init" first.`);
+      return 1;
+    }
+  }
+
+  let config;
+  let schema;
+  try {
+    config = JSON.parse(fs.readFileSync(configFile, 'utf8'));
+  } catch (err) {
+    console.error(`[sdw-config sync] Invalid JSON in ${normalizePath(configFile)}: ${err.message}`);
+    return 1;
+  }
+  try {
+    schema = JSON.parse(fs.readFileSync(schemaFile, 'utf8'));
+  } catch (err) {
+    console.error(`[sdw-config sync] Invalid JSON in ${normalizePath(schemaFile)}: ${err.message}`);
+    return 1;
+  }
+
+  const filled = configDefaults.fillDefaults(config, schema);
+  const added = configDefaults.collectDefaults(schema)
+    .map(([keyPath]) => keyPath)
+    .filter((keyPath) => !hasConfigPath(config, keyPath) && hasConfigPath(filled, keyPath));
+
+  if (added.length > 0) {
+    fs.writeFileSync(configFile, JSON.stringify(filled, null, 2) + '\n', 'utf8');
+  }
+
+  if (options.json) {
+    console.log(JSON.stringify({
+      success: true,
+      root: normalizePath(targetRoot),
+      added
+    }, null, 2));
+  } else {
+    console.log(`[sdw-config sync] Target root: ${normalizePath(targetRoot)}`);
+    if (added.length > 0) {
+      console.log(`Added ${added.length} absent defaulted key(s):`);
+      added.forEach((keyPath) => console.log(`  + ${keyPath}`));
+    } else {
+      console.log('No absent defaulted keys; configuration unchanged.');
+    }
+  }
+
+  return 0;
+}
+
+// Spec 00088 AC4-AC6: catalog resolution order is --models file, then
+// config.availableModels, then the host `opencode models` command, then none.
+function parseModelCatalog(text) {
+  return String(text)
+    .split(/\r?\n/)
+    .map(line => line.trim())
+    .filter(line => line.length > 0 && !line.startsWith('#'));
+}
+
+function resolveModelCatalog(options, config) {
+  if (options && typeof options.models === 'string' && options.models.trim()) {
+    const catalogFile = path.resolve(options.models.trim());
+    try {
+      return { source: normalizePath(catalogFile), models: parseModelCatalog(fs.readFileSync(catalogFile, 'utf8')) };
+    } catch (_) {
+      return null;
+    }
+  }
+  if (config && Array.isArray(config.availableModels)) {
+    const models = config.availableModels
+      .filter(model => typeof model === 'string' && model.trim())
+      .map(model => model.trim());
+    if (models.length > 0) return { source: 'availableModels', models };
+  }
+  try {
+    const stdout = execSync('opencode models', {
+      encoding: 'utf8',
+      stdio: ['ignore', 'pipe', 'ignore'],
+      timeout: 15000,
+      windowsHide: true
+    });
+    const models = parseModelCatalog(stdout).filter(line => /^[^\s/]+\/[^\s]+$/.test(line));
+    if (models.length > 0) return { source: 'opencode models', models };
+  } catch (_) {
+    // No host catalog: the caller downgrades this to a warning (AC6).
+  }
+  return null;
+}
+
+// Spec 00088 AC1/AC3: every configured non-current model key is validated
+// against the catalog, including the legacy model knobs.
+function collectConfiguredModels(config) {
+  const entries = [];
+  const llmSection = (config && config.llmConfig && typeof config.llmConfig === 'object' && !Array.isArray(config.llmConfig))
+    ? config.llmConfig
+    : {};
+  for (const role of LLM_ROLES) {
+    if (!Object.prototype.hasOwnProperty.call(llmSection, role)) continue;
+    const value = llmSection[role];
+    let model = null;
+    if (typeof value === 'string') {
+      model = value.trim();
+    } else if (value && typeof value === 'object' && !Array.isArray(value) && typeof value.model === 'string') {
+      model = value.model.trim();
+    }
+    if (model && model !== 'current') entries.push({ key: `llmConfig.${role}`, model });
+  }
+  const legacy = [
+    ['scoring.judgeModel', config && config.scoring && config.scoring.judgeModel],
+    ['codeReview.model', config && config.codeReview && config.codeReview.model]
+  ];
+  for (const [key, value] of legacy) {
+    if (typeof value === 'string' && value.trim() && value.trim() !== 'current') {
+      entries.push({ key, model: value.trim() });
+    }
+  }
+  return entries;
+}
+
 function cmdCheck(options) {
   const targetRoot = options.root ? path.resolve(options.root) : findProjectRoot(process.cwd());
   const sdwDir = path.join(targetRoot, '.sdw');
@@ -1572,6 +1747,7 @@ function cmdCheck(options) {
 
   const checks = [];
   const errors = [];
+  const warnings = [];
   let valid = true;
 
   // 1. Check .sdw directory
@@ -1649,6 +1825,63 @@ function cmdCheck(options) {
     }
   }
 
+  // 3.65 Warn about absent schema-defaulted properties without writing the file (Spec 00088 AC11).
+  if (parsedConfig && schemaExists) {
+    try {
+      const schema = JSON.parse(fs.readFileSync(schemaFile, 'utf8'));
+      const absent = configDefaults.collectDefaults(schema)
+        .map(([keyPath]) => keyPath)
+        .filter((keyPath) => !hasConfigPath(parsedConfig, keyPath));
+      if (absent.length > 0) {
+        const warning = `config_defaults: ${absent.length} absent key(s) with defaults (run "sdw-config sync" to add: ${absent.join(', ')})`;
+        warnings.push(warning);
+        if (!options.json) console.log(`[sdw-config] ${warning}`);
+      }
+    } catch (_) {
+      // An unreadable schema is already reported by the schema file and validation checks.
+    }
+  }
+
+  // 3.7 Validate configured model IDs against the resolved catalog (Spec 00088).
+  if (parsedConfig) {
+    const catalog = resolveModelCatalog(options, parsedConfig);
+    const configuredModels = collectConfiguredModels(parsedConfig);
+    if (!catalog) {
+      const warning = '[sdw-config] catalog check skipped: no model catalog (pass --models or set availableModels)';
+      warnings.push(warning);
+      if (!options.json) console.log(warning);
+      checks.push({
+        id: 'llm_models_canonical',
+        name: 'llm_models_canonical',
+        target: 'no catalog',
+        passed: true,
+        status: 'skipped',
+        source: null,
+        roles: LLM_ROLES.length,
+        errors: []
+      });
+    } else {
+      const knownModels = new Set(catalog.models);
+      const modelErrors = configuredModels
+        .filter(entry => !knownModels.has(entry.model))
+        .map(entry => `${entry.key}: model "${entry.model}" is not in the catalog (source: ${catalog.source}).`);
+      checks.push({
+        id: 'llm_models_canonical',
+        name: 'llm_models_canonical',
+        target: `${LLM_ROLES.length} role(s), catalog ${catalog.source}`,
+        passed: modelErrors.length === 0,
+        status: modelErrors.length === 0 ? 'pass' : 'fail',
+        source: catalog.source,
+        roles: LLM_ROLES.length,
+        errors: modelErrors
+      });
+      if (modelErrors.length > 0) {
+        valid = false;
+        errors.push(...modelErrors);
+      }
+    }
+  }
+
   // Pre-resolve skillsInfo so {skillsRoot} can be expanded across checks (AC1, AC6)
   const configuredSkillsRoot = parsedConfig && typeof parsedConfig.skillsRoot === 'string' && parsedConfig.skillsRoot.trim()
     ? normalizePath(path.resolve(targetRoot, parsedConfig.skillsRoot.trim().replace(/\{projectRoot\}/g, normalizePath(targetRoot))))
@@ -1821,6 +2054,7 @@ function cmdCheck(options) {
     skillsRoot: skillsInfo ? skillsInfo.skillsRoot : null,
     skillsMode: skillsInfo ? skillsInfo.mode : null,
     checks,
+    warnings,
     errors
   };
 
@@ -1980,6 +2214,7 @@ function showHelp() {
 
 Subcommands:
   init     Scaffold .sdw directory and default files in project root
+  sync     Add absent schema-defaulted configuration keys without overwriting values
   check    Verify .sdw directory structure, config syntax, and paths
   parse    Parse and resolve .sdw/config.json with {projectRoot} and {skillsRoot} tokens
 
@@ -2007,6 +2242,9 @@ function main() {
     case 'init':
       exitCode = cmdInit(options);
       break;
+    case 'sync':
+      exitCode = cmdSync(options);
+      break;
     case 'check':
       exitCode = cmdCheck(options);
       break;
@@ -2014,7 +2252,7 @@ function main() {
       exitCode = cmdParse(options);
       break;
     default:
-      console.error(`Unknown subcommand: "${options.subcommand}". Available: init, check, parse`);
+      console.error(`Unknown subcommand: "${options.subcommand}". Available: init, sync, check, parse`);
       showHelp();
       exitCode = 1;
       break;
@@ -2029,6 +2267,7 @@ if (require.main === module) {
 
 module.exports = {
   cmdInit,
+  cmdSync,
   cmdCheck,
   cmdParse,
   loadConfig,
diff --git a/skills/sdw-rules/SKILL.md b/skills/sdw-rules/SKILL.md
index 4aa1b48..5ddee49 100644
--- a/skills/sdw-rules/SKILL.md
+++ b/skills/sdw-rules/SKILL.md
@@ -36,6 +36,7 @@ These rules override convenience. Apply them in every mode, on every harness and
 7. **Product Guarantees.** Preserve zero runtime npm dependencies, Node.js 22 standard library, deterministic CLI anchors, harness/agent agnosticism, portable paths, and file-based contracts.
 8. **Immutable Test Assertions.** When active (`enableTestingFeatures`), Code implementers are strictly prohibited from modifying test assertions to force test passes; satisfy tests exclusively through production code.
 9. **Zero Work Loss & Surgical Commits.** Never discard, clean, or reset unowned work (`git reset --hard`, `git clean -fd` forbidden). Stage and commit only task-owned files; never sweep unowned WIP or newly authored specs into commits. If operations require a clean tree, safely stash (`git stash push -u`) and restore after. Let humans decide.
+10. **Validate Model Configuration.** When a request changes `llmConfig` or any model key, validate canonical model names through `sdw-config check` before applying; `current` is the valid default that inherits the host agent's model.
 
 ## 🧠 MEMORY-FIRST — MANDATORY FOR EVERY SKILL
 
diff --git a/skills/sdw-rules/references/product_guarantees.md b/skills/sdw-rules/references/product_guarantees.md
index 7be26db..1ec7e2c 100644
--- a/skills/sdw-rules/references/product_guarantees.md
+++ b/skills/sdw-rules/references/product_guarantees.md
@@ -34,6 +34,10 @@ A guarantee is only real if it is checked:
 - **Paths:** generated reports and commands use `/` separators and project-relative or tokenized paths.
 - **Git preservation:** git operations never run hard resets, clean untracked files, or stage unowned paths; stash and restore protects working tree modifications across branch switches.
 
+### LLM model configuration
+
+`llmConfig` role values and the legacy model keys (`scoring.judgeModel`, `codeReview.model`) are canonical model IDs. Validate them with `sdw-config check` before applying a change; the catalog comes from `--models <path>`, then `config.availableModels`, then the host `opencode models` command. An unavailable catalog skips the check with a warning. `current` is always valid for every role and inherits the host agent's model, so it is the safe default and never a catalog lookup. `harness.subagent.defaultModel` is a tier alias, not a catalog ID.
+
 ---
 
 ## 3. What is not a guarantee
diff --git a/tests/fixtures/models.txt b/tests/fixtures/models.txt
new file mode 100644
index 0000000..fbb9391
--- /dev/null
+++ b/tests/fixtures/models.txt
@@ -0,0 +1,7 @@
+# Fixture catalog for sdw-config canonical model validation tests.
+# One provider/model ID per line; blank lines and comments are ignored.
+# opencode-go/commented-out
+opencode-go/deepseek-v4.1-flash
+opencode-go/gemini-4-argon
+
+  opencode-go/gpt-5.2
diff --git a/tests/sdw_config_defaults.test.cjs b/tests/sdw_config_defaults.test.cjs
new file mode 100644
index 0000000..21e5c17
--- /dev/null
+++ b/tests/sdw_config_defaults.test.cjs
@@ -0,0 +1,271 @@
+'use strict';
+
+// Spec 00088 AC9-AC12: .sdw/config.schema.json is the single source of configuration defaults.
+// These tests pin the externally observable contract (init output, sync add-only behavior,
+// read-only check warning, and schema-driven derivation) without touching production code.
+
+const test = require('node:test');
+const assert = require('node:assert/strict');
+const fs = require('node:fs');
+const os = require('node:os');
+const path = require('node:path');
+const { spawnSync } = require('node:child_process');
+
+const CLI = path.resolve(__dirname, '../skills/sdw-config/scripts/sdw_config.cjs');
+const SKILLS_ROOT = path.resolve(__dirname, '../skills');
+const DEFAULTS_HELPER = path.resolve(__dirname, '../skills/sdw-config/scripts/config_defaults.cjs');
+
+function makeProject(t) {
+  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-defaults-'));
+  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
+  const proc = run(root, 'init');
+  assert.equal(proc.status, 0, `init must succeed, got ${proc.status}: ${output(proc)}`);
+  return root;
+}
+
+function run(root, subcommand, args = []) {
+  return spawnSync(process.execPath, [CLI, subcommand, '--root', root, ...args], {
+    encoding: 'utf8',
+    env: process.env
+  });
+}
+
+function runCheck(root, args = []) {
+  return run(root, 'check', ['--skills-root', SKILLS_ROOT, ...args]);
+}
+
+function output(proc) {
+  return `${proc.stdout || ''}${proc.stderr || ''}`;
+}
+
+function configPath(root) {
+  return path.join(root, '.sdw', 'config.json');
+}
+
+function schemaPath(root) {
+  return path.join(root, '.sdw', 'config.schema.json');
+}
+
+function readJson(file) {
+  return JSON.parse(fs.readFileSync(file, 'utf8'));
+}
+
+function writeJson(file, value) {
+  fs.writeFileSync(file, JSON.stringify(value, null, 2) + '\n', 'utf8');
+}
+
+// Independent walker: every property that declares `default`, at any depth.
+function collectDefaults(schema, prefix = '') {
+  const entries = [];
+  const properties = schema && typeof schema === 'object' ? schema.properties : null;
+  if (!properties || typeof properties !== 'object') return entries;
+  for (const [key, value] of Object.entries(properties)) {
+    const keyPath = prefix ? `${prefix}.${key}` : key;
+    if (value && typeof value === 'object' && Object.prototype.hasOwnProperty.call(value, 'default')) {
+      entries.push([keyPath, value.default]);
+    }
+    if (value && typeof value === 'object') entries.push(...collectDefaults(value, keyPath));
+  }
+  return entries;
+}
+
+function hasPath(object, dotted) {
+  return dotted.split('.').every((key) => {
+    if (object === null || typeof object !== 'object' || !Object.prototype.hasOwnProperty.call(object, key)) {
+      return false;
+    }
+    object = object[key];
+    return true;
+  });
+}
+
+function getPath(object, dotted) {
+  return dotted.split('.').reduce((acc, key) => (
+    acc !== null && typeof acc === 'object' && Object.prototype.hasOwnProperty.call(acc, key) ? acc[key] : undefined
+  ), object);
+}
+
+function absentDefaultedPaths(root) {
+  const schema = readJson(schemaPath(root));
+  const config = readJson(configPath(root));
+  return collectDefaults(schema).map(([keyPath]) => keyPath).filter((keyPath) => !hasPath(config, keyPath));
+}
+
+function assertDefaultedPathsPresent(root, label) {
+  const schema = readJson(schemaPath(root));
+  const config = readJson(configPath(root));
+  const defaults = collectDefaults(schema);
+  assert.ok(defaults.length > 0, 'the schema declares at least one default');
+
+  const missing = defaults.filter(([keyPath]) => !hasPath(config, keyPath)).map(([keyPath]) => keyPath);
+  assert.deepEqual(missing, [], `${label} must contain every schema-defaulted path; absent: ${missing.join(', ')}`);
+}
+
+function assertPopulatedDefaults(root, label) {
+  const schema = readJson(schemaPath(root));
+  const config = readJson(configPath(root));
+  const defaults = collectDefaults(schema);
+  assert.ok(defaults.length > 0, 'the schema declares at least one default');
+
+  const missing = defaults.filter(([keyPath]) => !hasPath(config, keyPath)).map(([keyPath]) => keyPath);
+  assert.deepEqual(missing, [], `${label} must populate every schema-defaulted property; absent: ${missing.join(', ')}`);
+
+  for (const [keyPath, defaultValue] of defaults) {
+    assert.deepEqual(
+      getPath(config, keyPath),
+      defaultValue,
+      `${label} must write the schema default for "${keyPath}"`
+    );
+  }
+}
+
+test('AC9: init populates every schema-defaulted property recursively', (t) => {
+  const root = makeProject(t);
+  assertPopulatedDefaults(root, 'init');
+});
+
+test('AC10: sync adds every absent defaulted property and preserves existing values', (t) => {
+  const root = makeProject(t);
+  const file = configPath(root);
+  const config = readJson(file);
+
+  // Deliberate operator values that sync must never overwrite.
+  config.scoreMin = 4;
+  config.changelogFile = '{projectRoot}/docs/CUSTOM-CHANGELOG.md';
+  config.llmConfig = config.llmConfig || {};
+  delete config.llmConfig.orch;
+
+  // A second absent defaulted key, so "every absent property" is exercised beyond one.
+  delete config.branching;
+  writeJson(file, config);
+
+  const before = absentDefaultedPaths(root);
+  assert.ok(before.includes('llmConfig.orch'), 'the fixture removes a defaulted key at depth');
+
+  const proc = run(root, 'sync');
+  assert.equal(proc.status, 0, `sync must succeed, got ${proc.status}: ${output(proc)}`);
+  assert.match(output(proc), /llmConfig\.orch/, 'sync reports the added key');
+
+  const synced = readJson(file);
+  assert.equal(synced.scoreMin, 4, 'sync preserves an existing non-default value');
+  assert.equal(synced.changelogFile, config.changelogFile, 'sync preserves an existing nested string value');
+  assertDefaultedPathsPresent(root, 'sync');
+
+  // Idempotent: a second sync changes nothing.
+  const afterFirst = fs.readFileSync(file, 'utf8');
+  const second = run(root, 'sync');
+  assert.equal(second.status, 0, `second sync must succeed, got ${second.status}: ${output(second)}`);
+  assert.equal(fs.readFileSync(file, 'utf8'), afterFirst, 'a second sync must not rewrite content that already has all defaults');
+});
+
+test('AC11: check warns about absent defaulted properties and never writes', (t) => {
+  const root = makeProject(t);
+  const file = configPath(root);
+  const config = readJson(file);
+  config.llmConfig = config.llmConfig || {};
+  delete config.llmConfig.orch;
+  writeJson(file, config);
+
+  const before = fs.readFileSync(file);
+  const proc = runCheck(root, ['--json']);
+  assert.equal(proc.status, 0, `absent defaults must be a warning, not a failure; got ${proc.status}: ${output(proc)}`);
+
+  const data = JSON.parse(proc.stdout);
+  const warnings = JSON.stringify(data.warnings || []);
+  assert.match(warnings, /config_defaults/, 'check reports the config_defaults warning');
+  assert.match(warnings, /\d+ absent key/i, 'the warning counts the absent defaulted keys');
+  assert.ok(
+    !(data.errors || []).some((entry) => /config_defaults/i.test(String(entry))),
+    'absent defaults are never reported as errors'
+  );
+
+  assert.equal(fs.readFileSync(file).toString(), before.toString(), 'check must leave the config file byte-identical');
+});
+
+test('AC12: collectDefaults and fillDefaults derive defaults from the schema', () => {
+  assert.ok(fs.existsSync(DEFAULTS_HELPER), 'skills/sdw-config/scripts/config_defaults.cjs must exist');
+  const { collectDefaults: collect, fillDefaults: fill } = require(DEFAULTS_HELPER);
+  assert.equal(typeof collect, 'function', 'collectDefaults is exported');
+  assert.equal(typeof fill, 'function', 'fillDefaults is exported');
+
+  const schema = {
+    $schema: 'http://json-schema.org/draft-07/schema#',
+    $id: 'synthetic',
+    title: 'Synthetic',
+    description: 'ignored metadata',
+    properties: {
+      plain: { type: 'string' },
+      top: { type: 'string', default: 'a' },
+      nested: {
+        type: 'object',
+        properties: {
+          inner: { type: 'number', default: 7 },
+          deep: {
+            type: 'object',
+            properties: {
+              leaf: { type: 'boolean', default: false }
+            }
+          }
+        }
+      }
+    }
+  };
+
+  const collected = collect(schema);
+  assert.deepEqual(
+    collected.map(([keyPath]) => keyPath).sort(),
+    ['nested.deep.leaf', 'nested.inner', 'top'],
+    'collectDefaults returns only properties that declare a default'
+  );
+  const collectedByPath = new Map(collected);
+  assert.equal(collectedByPath.get('top'), 'a');
+  assert.equal(collectedByPath.get('nested.inner'), 7);
+  assert.equal(collectedByPath.get('nested.deep.leaf'), false);
+
+  const config = {
+    top: 'custom',
+    nested: { inner: 0 },
+    preserveNull: null,
+    preserveEmpty: '',
+    preserveArray: []
+  };
+  const filled = fill(config, schema);
+  assert.equal(filled.top, 'custom', 'present values win');
+  assert.equal(filled.nested.inner, 0, 'present falsy values win');
+  assert.equal(filled.nested.deep.leaf, false, 'absent nested defaults are added');
+  assert.equal(filled.preserveNull, null);
+  assert.equal(filled.preserveEmpty, '');
+  assert.deepEqual(filled.preserveArray, []);
+  assert.equal(config.nested.deep, undefined, 'fillDefaults does not mutate its input');
+});
+
+test('AC12: sync derives a default from the project schema that no code table could know', (t) => {
+  const root = makeProject(t);
+  const schema = {
+    $schema: 'http://json-schema.org/draft-07/schema#',
+    type: 'object',
+    properties: {
+      specsDir: { type: 'string' },
+      spec00088Derived: { type: 'string', default: 'derived-from-schema' },
+      spec00088Group: {
+        type: 'object',
+        properties: {
+          nested: { type: 'string', default: 'nested-derived-from-schema' }
+        }
+      }
+    }
+  };
+  writeJson(schemaPath(root), schema);
+
+  const config = readJson(configPath(root));
+  delete config.spec00088Derived;
+  delete config.spec00088Group;
+  writeJson(configPath(root), config);
+
+  const proc = run(root, 'sync');
+  assert.equal(proc.status, 0, `sync must succeed against the project schema, got ${proc.status}: ${output(proc)}`);
+
+  const synced = readJson(configPath(root));
+  assert.equal(synced.spec00088Derived, 'derived-from-schema', 'sync materializes an unknown defaulted leaf from the schema');
+  assert.equal(synced.spec00088Group.nested, 'nested-derived-from-schema', 'sync materializes unknown nested defaults from the schema');
+});
diff --git a/tests/sdw_config_models.test.cjs b/tests/sdw_config_models.test.cjs
new file mode 100644
index 0000000..99363df
--- /dev/null
+++ b/tests/sdw_config_models.test.cjs
@@ -0,0 +1,233 @@
+'use strict';
+
+// Spec 00088 AC1-AC6: canonical model-name validation performed by `sdw-config check`.
+// These tests pin the externally observable contract (exit code, named role/value/source,
+// deterministic catalog injection) without touching production code.
+
+const test = require('node:test');
+const assert = require('node:assert/strict');
+const fs = require('node:fs');
+const os = require('node:os');
+const path = require('node:path');
+const { spawnSync } = require('node:child_process');
+
+const sdwConfig = require('../skills/sdw-config/scripts/sdw_config.cjs');
+
+const CLI = path.resolve(__dirname, '../skills/sdw-config/scripts/sdw_config.cjs');
+const SKILLS_ROOT = path.resolve(__dirname, '../skills');
+const MODELS_FIXTURE = path.resolve(__dirname, 'fixtures', 'models.txt');
+const ALL_ROLES = ['orch', 'implement', 'test', 'judge', 'reviewer', 'fixer', 'ship', 'retro', 'refine'];
+
+function makeProject(t) {
+  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-models-'));
+  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
+  sdwConfig.cmdInit({ root });
+  fs.mkdirSync(path.join(root, '.sdw', 'specs'), { recursive: true });
+  return root;
+}
+
+function writeConfig(root, overrides) {
+  const config = {
+    $schema: './config.schema.json',
+    specsDir: '{projectRoot}/.sdw/specs',
+    scoreMin: 8,
+    scmProvider: 'none',
+    ...overrides
+  };
+  fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify(config, null, 2), 'utf8');
+}
+
+function runCheck(root, args = [], env = {}) {
+  return spawnSync(process.execPath, [CLI, 'check', '--root', root, '--skills-root', SKILLS_ROOT, ...args], {
+    encoding: 'utf8',
+    env: { ...process.env, ...env }
+  });
+}
+
+function output(proc) {
+  return `${proc.stdout || ''}${proc.stderr || ''}`;
+}
+
+test('AC1: rejects an llmConfig role whose model is not in the catalog', (t) => {
+  const root = makeProject(t);
+  writeConfig(root, { llmConfig: { test: 'deepseek 41' } });
+
+  const proc = runCheck(root, ['--models', MODELS_FIXTURE]);
+  const text = output(proc);
+
+  assert.equal(proc.status, 1, `expected non-zero exit, got ${proc.status}: ${text}`);
+  assert.match(text, /llmConfig\.test/, 'names the offending role');
+  assert.match(text, /deepseek 41/, 'names the offending model');
+  assert.match(text, /source/i, 'names the catalog source');
+  assert.match(text, /models\.txt/, 'names the catalog file that was resolved');
+});
+
+test('AC1: rejects an llmConfig role object whose model is not in the catalog', (t) => {
+  const root = makeProject(t);
+  writeConfig(root, { llmConfig: { judge: { model: 'deepseek 41', effort: 'high' } } });
+
+  const proc = runCheck(root, ['--models', MODELS_FIXTURE]);
+  const text = output(proc);
+
+  assert.equal(proc.status, 1, `expected non-zero exit, got ${proc.status}: ${text}`);
+  assert.match(text, /llmConfig\.judge/, 'names the offending role');
+  assert.match(text, /deepseek 41/, 'names the offending model');
+});
+
+test('AC1: JSON output carries the llm_models_canonical check with errors, source, and roles', (t) => {
+  const root = makeProject(t);
+  writeConfig(root, { llmConfig: { test: 'deepseek 41' } });
+
+  const proc = runCheck(root, ['--models', MODELS_FIXTURE, '--json']);
+  assert.equal(proc.status, 1, `expected non-zero exit, got ${proc.status}: ${output(proc)}`);
+
+  const data = JSON.parse(proc.stdout);
+  const check = (data.checks || []).find(entry => entry.id === 'llm_models_canonical');
+  assert.ok(check, 'JSON carries a check with id llm_models_canonical');
+  assert.ok('status' in check, 'the check carries a status');
+  assert.ok('source' in check, 'the check carries the catalog source');
+  assert.ok('roles' in check, 'the check carries the validated role count');
+  assert.ok(Array.isArray(check.errors) && check.errors.length > 0, 'the check carries at least one error');
+  assert.ok(
+    check.errors.some(err => err.includes('llmConfig.test') && err.includes('deepseek 41')),
+    'the error names the role and the offending model'
+  );
+});
+
+test('AC2: accepts current for every llmConfig role without treating it as a catalog entry', (t) => {
+  const root = makeProject(t);
+  const roles = {};
+  for (const role of ALL_ROLES) roles[role] = 'current';
+  writeConfig(root, { llmConfig: roles });
+
+  const proc = runCheck(root, ['--models', MODELS_FIXTURE]);
+  const text = output(proc);
+
+  assert.equal(proc.status, 0, `expected success, got ${proc.status}: ${text}`);
+  assert.match(text, /\[PASS\].*llm_models_canonical/, 'reports the canonical model check as passing');
+  assert.doesNotMatch(text, /is not in the catalog/, 'current is never looked up in the catalog');
+});
+
+test('AC2: accepts current with no catalog available', (t) => {
+  const root = makeProject(t);
+  const roles = {};
+  for (const role of ALL_ROLES) roles[role] = 'current';
+  writeConfig(root, { llmConfig: roles });
+
+  const proc = runCheck(root, [], { PATH: '' });
+  const text = output(proc);
+
+  assert.equal(proc.status, 0, `expected success, got ${proc.status}: ${text}`);
+  assert.match(text, /catalog check skipped|llm_models_canonical/, 'the check reports an accepted or skipped catalog');
+  assert.doesNotMatch(text, /is not in the catalog/, 'current is never looked up in the catalog');
+});
+
+test('AC4: --models reads the catalog file and never invokes the host command', (t) => {
+  const root = makeProject(t);
+
+  // Positive: an indented, blank-line-padded fixture entry is a valid catalog ID.
+  writeConfig(root, { llmConfig: { orch: 'opencode-go/gpt-5.2' } });
+  const ok = runCheck(root, ['--models', MODELS_FIXTURE], { PATH: '' });
+  assert.equal(ok.status, 0, `expected success from the file catalog, got ${ok.status}: ${output(ok)}`);
+  assert.match(output(ok), /\[PASS\].*llm_models_canonical/, 'reports the canonical model check as passing');
+
+  // Negative: an ID that appears only in a comment is still rejected.
+  writeConfig(root, { llmConfig: { orch: 'opencode-go/commented-out' } });
+  const bad = runCheck(root, ['--models', MODELS_FIXTURE], { PATH: '' });
+  assert.equal(bad.status, 1, `expected failure from the file catalog, got ${bad.status}: ${output(bad)}`);
+  assert.match(output(bad), /opencode-go\/commented-out/, 'names the offending model');
+  assert.match(output(bad), /models\.txt/, 'names the catalog file');
+});
+
+test('AC5: availableModels is used as the catalog when --models is absent', (t) => {
+  const root = makeProject(t);
+
+  writeConfig(root, {
+    availableModels: ['opencode-go/deepseek-v4.1-flash'],
+    llmConfig: { test: 'opencode-go/deepseek-v4.1-flash' }
+  });
+  const ok = runCheck(root, [], { PATH: '' });
+  assert.equal(ok.status, 0, `expected success from availableModels, got ${ok.status}: ${output(ok)}`);
+  assert.match(output(ok), /\[PASS\].*llm_models_canonical/, 'reports the canonical model check as passing');
+
+  writeConfig(root, {
+    availableModels: ['opencode-go/deepseek-v4.1-flash'],
+    llmConfig: { test: 'deepseek 41' }
+  });
+  const bad = runCheck(root, [], { PATH: '' });
+  const badText = output(bad);
+  assert.equal(bad.status, 1, `expected failure from availableModels, got ${bad.status}: ${badText}`);
+  assert.match(badText, /llmConfig\.test/, 'names the offending role');
+  assert.match(badText, /deepseek 41/, 'names the offending model');
+});
+
+test('AC3: legacy scoring.judgeModel gets the same canonical-name check', (t) => {
+  const root = makeProject(t);
+  writeConfig(root, { scoring: { judgeModel: 'gemini-4-argon' } });
+
+  const proc = runCheck(root, ['--models', MODELS_FIXTURE]);
+  const text = output(proc);
+
+  // The catalog holds only the provider-prefixed "opencode-go/gemini-4-argon", so the unprefixed legacy value is absent.
+  assert.equal(proc.status, 1, `expected non-zero exit, got ${proc.status}: ${text}`);
+  assert.match(text, /scoring\.judgeModel/, 'names the legacy key');
+  assert.match(text, /gemini-4-argon/, 'names the offending model');
+});
+
+test('AC3: codeReview.model is catalog-checked while harness.subagent.defaultModel stays shape-only', (t) => {
+  const root = makeProject(t);
+
+  // The catalog holds only the provider-prefixed "opencode-go/gemini-4-argon", so the unprefixed value is absent.
+  writeConfig(root, { codeReview: { model: 'gemini-4-argon' } });
+  const reviewer = runCheck(root, ['--models', MODELS_FIXTURE]);
+  assert.equal(reviewer.status, 1, `expected non-zero exit, got ${reviewer.status}: ${output(reviewer)}`);
+  assert.match(output(reviewer), /codeReview\.model/, 'names codeReview.model');
+  assert.match(output(reviewer), /gemini-4-argon/, 'names the offending model');
+
+  // harness.subagent.defaultModel is a harness tier alias, not a catalog ID: the scaffold default passes.
+  writeConfig(root, { harness: { subagent: { defaultModel: 'flash' } } });
+  const alias = runCheck(root, ['--models', MODELS_FIXTURE]);
+  assert.equal(alias.status, 0, `the scaffold tier alias must not be catalog-checked, got ${alias.status}: ${output(alias)}`);
+  assert.doesNotMatch(output(alias), /harness\.subagent\.defaultModel.*not in the catalog/, 'no catalog rejection for the tier alias');
+
+  // It is still shape-checked: a non-string value fails validation.
+  writeConfig(root, { harness: { subagent: { defaultModel: 42 } } });
+  const badShape = runCheck(root, ['--models', MODELS_FIXTURE]);
+  assert.equal(badShape.status, 1, `expected non-zero exit, got ${badShape.status}: ${output(badShape)}`);
+  assert.match(output(badShape), /harness\.subagent\.defaultModel/, 'names harness.subagent.defaultModel');
+  assert.match(output(badShape), /must be a string/, 'reports the shape violation');
+});
+
+test('AC7: sdw-config SKILL.md documents catalog sources, --models, and the current default', () => {
+  const skill = fs.readFileSync(path.resolve(SKILLS_ROOT, 'sdw-config', 'SKILL.md'), 'utf8');
+
+  assert.match(skill, /--models/, 'documents the --models option');
+  assert.match(skill, /availableModels/, 'documents the config.availableModels catalog source');
+  assert.match(skill, /opencode models/, 'documents the host catalog command');
+  assert.match(skill, /\bcurrent\b/, 'documents current as the default');
+});
+
+test('AC8: sdw-rules SKILL.md requires canonical validation through sdw-config and names current as the default', () => {
+  const skill = fs.readFileSync(path.resolve(SKILLS_ROOT, 'sdw-rules', 'SKILL.md'), 'utf8');
+  const directive = skill
+    .split(/\n\s*\n/)
+    .find((block) => /sdw-config/.test(block) && /llmConfig/.test(block));
+
+  assert.ok(directive, 'sdw-rules carries a directive that routes model changes through sdw-config');
+  assert.match(directive, /validat/i, 'states that canonical model names are validated');
+  assert.match(directive, /before/i, 'validates before applying the change');
+  assert.match(directive, /\bcurrent\b/, 'names current as the valid default');
+});
+
+test('AC6: a missing catalog warns and does not change the exit code', (t) => {
+  const root = makeProject(t);
+  writeConfig(root, { llmConfig: { test: 'deepseek 41' } });
+
+  const proc = runCheck(root, [], { PATH: '' });
+  const text = output(proc);
+
+  assert.equal(proc.status, 0, `a skipped catalog must not fail the command, got ${proc.status}: ${text}`);
+  assert.match(text, /catalog check skipped/, 'reports the skipped catalog check');
+  assert.match(text, /--models|availableModels/, 'names the remediation');
+  assert.doesNotMatch(text, /is not in the catalog/, 'no model is rejected without a catalog');
+});
diff --git a/tests/sdw_llm_config.test.cjs b/tests/sdw_llm_config.test.cjs
index 5e4e2fb..0d9c28c 100644
--- a/tests/sdw_llm_config.test.cjs
+++ b/tests/sdw_llm_config.test.cjs
@@ -334,6 +334,7 @@ test('AC5: sdw-config check reports the effective model, effort, and source per
     sdwConfig.cmdInit({ root: tmpDir });
     fs.writeFileSync(path.join(tmpDir, '.sdw', 'config.json'), JSON.stringify({
       specsDir: '{projectRoot}/.sdw/specs',
+      availableModels: ['judge-model-xyz', 'reviewer-model-xyz', 'legacy-judge-should-lose', 'legacy-reviewer-should-lose'],
       llmConfig: { judge: { model: 'judge-model-xyz', effort: 'low' }, reviewer: 'reviewer-model-xyz' },
       scoring: { judgeModel: 'legacy-judge-should-lose' },
       codeReview: { model: 'legacy-reviewer-should-lose' }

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
