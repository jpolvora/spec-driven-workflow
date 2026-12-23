# Conformance judge — 00152-affected-file-test-selection-foundation-

You are an independent acceptance-criteria judge. Decide, for every criterion below, whether the provided diff satisfies it.

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Criticity: strict
A criterion passes only when the diff contains the behaviour the criterion demands, including its failure path.

## Acceptance criteria (5)
- AC1: While `verification.testScope` resolves to `affected` and `runAllTests` is true, the system shall execute only the selected tests at every during-run gate wired by this foundation (Step 4, review-fix verification, sandbox promote) and shall record the selection manifest with per-test reasons, selected/total counts, and selector and execution durations.
- AC2: When the verification delta touches shared infrastructure, when the selection is empty while production files changed, when selection covers most of the suite, or when selection fails, the system shall run the full suite and record the named fallback reason.
- AC3: While `verification.testScope` resolves to `affected` and `affectedTestCommand` is unset, the system shall run the full suite at during-run gates with fallback reason `no-affected-command`, and `sdw-config check` shall additionally fail when `runAllTests` is true in that combination, naming the missing key.
- AC4: The Step 8 ship gate shall run the full suite exactly once under `runAllTests`, in both the internal and delegated configurations, regardless of `verification.testScope`.
- AC5: When `verification.testScope` is invalid, `affectedTestCommand` holds a non-string non-null value, or `runAllTests` is true with `testScope` resolving to `affected` and no `affectedTestCommand`, the `sdw-config check` command shall fail naming the offending key.

## Code diff (11 file(s), 81813 byte(s))

### Touched files
- .sdw/config.json
- .sdw/config.schema.json
- skills/sdw-config/references/config.schema.json
- skills/sdw-config/references/config_spec.md
- skills/sdw-config/scripts/sdw_config.cjs
- skills/sdw-run/scripts/sandbox.cjs
- skills/sdw-run/scripts/sdw_run.cjs
- skills/sdw-run/scripts/test_selection.cjs
- skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs
- tests/sdw_enable_testing_features.test.cjs
- tests/sdw_refinement_gates.test.cjs

```diff
diff --git a/.sdw/config.json b/.sdw/config.json
index f8e55ce..3d71c66 100644
--- a/.sdw/config.json
+++ b/.sdw/config.json
@@ -76,6 +76,8 @@
   "verification": {
     "buildCommand": null,
     "testCommand": "npm test",
+    "testScope": "affected",
+    "affectedTestCommand": "node --test {files}",
     "timeoutMs": 600000
   },
   "requiredBuild": false,
@@ -107,7 +109,7 @@
       "effort": "xhigh"
     },
     "reviewer": {
-      "model": "opencode-go/beam-contributor",
+      "model": "opencode-go/deepseek-v4.1-flash",
       "effort": "default"
     },
     "judge": {
@@ -115,11 +117,11 @@
       "effort": "xhigh"
     },
     "ship": {
-      "model": "current",
+      "model": "opencode-go/beam-contributor",
       "effort": "default"
     },
     "retro": {
-      "model": "opencode-go/deepseek-v4.1-flash",
+      "model": "opencode-go/beam-contributor",
       "effort": "default"
     }
   },
diff --git a/.sdw/config.schema.json b/.sdw/config.schema.json
index c00bb4e..5f66292 100644
--- a/.sdw/config.schema.json
+++ b/.sdw/config.schema.json
@@ -423,6 +423,23 @@
           "default": null,
           "description": "Command executed for test verification gate. null keeps the gate disabled until runAllTests or an explicit command is configured."
         },
+        "testScope": {
+          "type": "string",
+          "enum": [
+            "affected",
+            "full"
+          ],
+          "default": "affected",
+          "description": "Scope of during-run test gates: affected runs only tests selected for the changed delta, full runs the whole suite. Absent resolves to affected. The Step 8 ship gate always runs the full suite regardless of this setting."
+        },
+        "affectedTestCommand": {
+          "type": [
+            "string",
+            "null"
+          ],
+          "default": null,
+          "description": "Command executed for affected-scope during-run test gates; {files} is replaced with the quotePath-quoted selected test files. Required when runAllTests is true, testing features are on, and testScope resolves to affected."
+        },
         "timeoutMs": {
           "type": "integer",
           "default": 600000,
@@ -438,7 +455,7 @@
     },
     "runAllTests": {
       "type": "boolean",
-      "description": "Enforce passing all test suites before creating delivery commit or PR.",
+      "description": "Master switch for test gates. When true, test gates run: during-run gates use verification.testScope (affected selection when configured), and the Step 8 ship gate always runs the full suite once.",
       "default": false
     },
     "prePrCommand": {
diff --git a/skills/sdw-config/references/config.schema.json b/skills/sdw-config/references/config.schema.json
index c00bb4e..5f66292 100644
--- a/skills/sdw-config/references/config.schema.json
+++ b/skills/sdw-config/references/config.schema.json
@@ -423,6 +423,23 @@
           "default": null,
           "description": "Command executed for test verification gate. null keeps the gate disabled until runAllTests or an explicit command is configured."
         },
+        "testScope": {
+          "type": "string",
+          "enum": [
+            "affected",
+            "full"
+          ],
+          "default": "affected",
+          "description": "Scope of during-run test gates: affected runs only tests selected for the changed delta, full runs the whole suite. Absent resolves to affected. The Step 8 ship gate always runs the full suite regardless of this setting."
+        },
+        "affectedTestCommand": {
+          "type": [
+            "string",
+            "null"
+          ],
+          "default": null,
+          "description": "Command executed for affected-scope during-run test gates; {files} is replaced with the quotePath-quoted selected test files. Required when runAllTests is true, testing features are on, and testScope resolves to affected."
+        },
         "timeoutMs": {
           "type": "integer",
           "default": 600000,
@@ -438,7 +455,7 @@
     },
     "runAllTests": {
       "type": "boolean",
-      "description": "Enforce passing all test suites before creating delivery commit or PR.",
+      "description": "Master switch for test gates. When true, test gates run: during-run gates use verification.testScope (affected selection when configured), and the Step 8 ship gate always runs the full suite once.",
       "default": false
     },
     "prePrCommand": {
diff --git a/skills/sdw-config/references/config_spec.md b/skills/sdw-config/references/config_spec.md
index e840dc3..2a945ae 100644
--- a/skills/sdw-config/references/config_spec.md
+++ b/skills/sdw-config/references/config_spec.md
@@ -231,7 +231,7 @@ The configuration file `.sdw/config.json` conforms to `config.schema.json`:
     },
     "runAllTests": {
       "type": "boolean",
-      "description": "Enforce passing all test suites in Step 8 before creating delivery commit or PR.",
+      "description": "Master switch for test gates. When true, test gates run: during-run gates use verification.testScope (affected selection when configured), and the Step 8 ship gate always runs the full suite once.",
       "default": false
     },
     "prePrCommand": {
@@ -348,8 +348,10 @@ The configuration file `.sdw/config.json` conforms to `config.schema.json`:
 | `requiredBuild` | `boolean` | `false` | Enforce successful build verification in Step 8 before creating delivery commit or PR |
 | `verification.buildCommand` | `string \| null` | `null` | Command to execute for build verification; the only build command source. `null` keeps the gate disabled until `requiredBuild` or an explicit command is configured |
 | `verification.testCommand` | `string \| null` | `null` | Command to execute for test verification pass; the only test command source. `null` keeps the gate disabled until `runAllTests` or an explicit command is configured |
+| `verification.testScope` | `string` | `"affected"` | Scope of during-run test gates: `"affected"` runs only tests selected for the changed delta, `"full"` runs the whole suite. Absent resolves to `"affected"`. The Step 8 ship gate always runs the full suite regardless of this setting |
+| `verification.affectedTestCommand` | `string \| null` | `null` | Command for affected-scope during-run test gates; `{files}` is replaced with the quotePath-quoted selected test files. Required when `runAllTests` is true, testing features are on, and `testScope` resolves to `"affected"` |
 | `verification.timeoutMs` | `integer` | `600000` | Execution timeout for both verification gates |
-| `runAllTests` | `boolean` | `false` | Enforce passing all test suites in Step 8 before creating delivery commit or PR |
+| `runAllTests` | `boolean` | `false` | Master switch for test gates. When true, test gates run: during-run gates use `verification.testScope` (affected selection when configured), and the Step 8 ship gate always runs the full suite once |
 | `prePrCommand` | `string` | `""` | Optional project-specific shell command to execute before PR preparation |
 | `prePrInstructions` | `string` | `""` | Optional project-specific instructions or checklist for agents to verify prior to PR |
 | `reviewFixCommand` | `string` | `""` | Optional command that applies review-thread fixes. When unset, sdw-ship-pr never resolves active threads automatically |
@@ -402,6 +404,13 @@ The configuration file `.sdw/config.json` conforms to `config.schema.json`:
     "pushSyncedWorkBranch": false
   },
   "scmProvider": "none",
+  "verification": {
+    "buildCommand": null,
+    "testCommand": null,
+    "testScope": "affected",
+    "affectedTestCommand": null,
+    "timeoutMs": 600000
+  },
   "requiredBuild": false,
   "runAllTests": false,
   "reviewFixCommand": "",
diff --git a/skills/sdw-config/scripts/sdw_config.cjs b/skills/sdw-config/scripts/sdw_config.cjs
index 5297254..65fdaa1 100644
--- a/skills/sdw-config/scripts/sdw_config.cjs
+++ b/skills/sdw-config/scripts/sdw_config.cjs
@@ -460,6 +460,8 @@ const DEFAULT_CONFIG = {
   verification: {
     buildCommand: null,
     testCommand: null,
+    testScope: 'affected',
+    affectedTestCommand: null,
     timeoutMs: 600000
   },
   requiredBuild: false,
@@ -812,6 +814,17 @@ const DEFAULT_SCHEMA = {
           "default": null,
           "description": "Command executed for test verification gate. null keeps the gate disabled until runAllTests or an explicit command is configured."
         },
+        "testScope": {
+          "type": "string",
+          "enum": ["affected", "full"],
+          "default": "affected",
+          "description": "Scope of during-run test gates: affected runs only tests selected for the changed delta, full runs the whole suite. Absent resolves to affected. The Step 8 ship gate always runs the full suite regardless of this setting."
+        },
+        "affectedTestCommand": {
+          "type": ["string", "null"],
+          "default": null,
+          "description": "Command executed for affected-scope during-run test gates; {files} is replaced with the quotePath-quoted selected test files. Required when runAllTests is true, testing features are on, and testScope resolves to affected."
+        },
         "timeoutMs": {
           "type": "integer",
           "default": 600000,
@@ -827,7 +840,7 @@ const DEFAULT_SCHEMA = {
     },
     "runAllTests": {
       "type": "boolean",
-      "description": "Enforce passing all test suites before creating delivery commit or PR.",
+      "description": "Master switch for test gates. When true, test gates run: during-run gates use verification.testScope (affected selection when configured), and the Step 8 ship gate always runs the full suite once.",
       "default": false
     },
     "prePrCommand": {
@@ -1430,6 +1443,17 @@ function validateConfigSchema(config, projectRoot) {
           errors.push('Property "verification.testCommand" must be a string or null.');
         }
       }
+      if ('testScope' in config.verification) {
+        const allowedTestScopes = ['affected', 'full'];
+        if (typeof config.verification.testScope !== 'string' || !allowedTestScopes.includes(config.verification.testScope)) {
+          errors.push(`Property "verification.testScope" must be one of: ${allowedTestScopes.join(', ')}.`);
+        }
+      }
+      if ('affectedTestCommand' in config.verification && config.verification.affectedTestCommand !== null) {
+        if (typeof config.verification.affectedTestCommand !== 'string') {
+          errors.push('Property "verification.affectedTestCommand" must be a string or null.');
+        }
+      }
       if ('timeoutMs' in config.verification) {
         if (typeof config.verification.timeoutMs !== 'number' || config.verification.timeoutMs <= 0) {
           errors.push('Property "verification.timeoutMs" must be a positive integer.');
@@ -1536,6 +1560,14 @@ function validateConfigSchema(config, projectRoot) {
       if (!testCmd || typeof testCmd !== 'string' || testCmd.trim().length === 0) {
         errors.push('Missing required test command: "runAllTests" is true but "verification.testCommand" is not specified.');
       }
+      const verificationCfg = config.verification || {};
+      const resolvesToAffected = verificationCfg.testScope === undefined
+        || verificationCfg.testScope === null
+        || verificationCfg.testScope === 'affected';
+      const affectedCmd = verificationCfg.affectedTestCommand;
+      if (resolvesToAffected && !(typeof affectedCmd === 'string' && affectedCmd.trim().length > 0)) {
+        errors.push('Missing required affected test command: "runAllTests" is true but "verification.affectedTestCommand" is not specified.');
+      }
     }
   }
 
diff --git a/skills/sdw-run/scripts/sandbox.cjs b/skills/sdw-run/scripts/sandbox.cjs
index 4cb6d8e..4e13dd5 100644
--- a/skills/sdw-run/scripts/sandbox.cjs
+++ b/skills/sdw-run/scripts/sandbox.cjs
@@ -678,6 +678,15 @@ function readPromoteSpecAcs(sourceRoot, cloneRoot, slug, config) {
   return [];
 }
 
+function quotePathForCommand(value) {
+  const str = String(value);
+  if (process.platform === 'win32') {
+    if (/["\r\n]/.test(str)) throw new Error(`Unsafe path for command substitution: ${str}`);
+    return `"${str}"`;
+  }
+  return `'${str.replace(/'/g, "'\\''")}'`;
+}
+
 function runPromoteGateCommand(sourceRoot, command) {
   return spawnSync(command, {
     cwd: sourceRoot,
@@ -695,7 +704,54 @@ function evaluatePromotedResult(ctx) {
   const reqBuild = Boolean((config && config.requiredBuild) || (typeof verification.buildCommand === 'string' && verification.buildCommand.trim()));
   const reqTests = Boolean((config && config.runAllTests) || (typeof verification.testCommand === 'string' && verification.testCommand.trim()));
   if (reqBuild) gateSpecs.push(['build', (typeof verification.buildCommand === 'string' && verification.buildCommand.trim()) || 'npm run build']);
-  if (reqTests) gateSpecs.push(['test', (typeof verification.testCommand === 'string' && verification.testCommand.trim()) || 'npm test']);
+  const fullTestCommand = (typeof verification.testCommand === 'string' && verification.testCommand.trim()) || 'npm test';
+  const resolvePromoteTestSelection = () => {
+    const result = { command: fullTestCommand, scope: 'affected', fallbackReason: null, selected: [], total: 0, selectorMs: 0 };
+    let selector = null;
+    try { selector = require('./test_selection.cjs'); } catch (e) {}
+    const scope = selector && typeof selector.resolveTestScope === 'function'
+      ? selector.resolveTestScope(verification)
+      : (verification.testScope === 'full' ? 'full' : 'affected');
+    result.scope = scope;
+    if (scope === 'full') { result.fallbackReason = 'full-mode'; return result; }
+    if (ctx.fullTests === true || (ctx.state && ctx.state.verification && ctx.state.verification.fullTests === true)) {
+      result.fallbackReason = 'full-mode';
+      return result;
+    }
+    const affectedCommand = typeof verification.affectedTestCommand === 'string' && verification.affectedTestCommand.trim().length > 0
+      ? verification.affectedTestCommand
+      : null;
+    if (!affectedCommand) { result.fallbackReason = 'no-affected-command'; return result; }
+    if (!selector || typeof selector.selectAffectedTests !== 'function') {
+      result.fallbackReason = 'selector-error';
+      return result;
+    }
+    let changed = null;
+    if (ctx.prePromoteTip) {
+      const diffOut = tryGit(sourceRoot, ['diff', '--name-only', ctx.prePromoteTip]);
+      if (diffOut === null) { result.fallbackReason = 'selector-error'; return result; }
+      changed = diffOut ? diffOut.split(/\r?\n/).map(line => normalizePath(line.trim())).filter(Boolean) : [];
+    }
+    const selectorStart = Date.now();
+    const selection = selector.selectAffectedTests({
+      root: sourceRoot,
+      changed,
+      testPatterns: config && config.implementation && config.implementation.testPatterns,
+      maxImportDepth: 1
+    });
+    result.selectorMs = Date.now() - selectorStart;
+    result.selected = Array.isArray(selection.selected) ? selection.selected : [];
+    result.total = typeof selection.total === 'number' ? selection.total : 0;
+    if (selection.mode === 'affected') {
+      result.command = affectedCommand.replace(/\{files\}/g, result.selected.map(s => quotePathForCommand(s.file)).join(' '));
+      return result;
+    }
+    result.fallbackReason = selection.fallbackReason || 'selector-error';
+    if (result.fallbackReason === 'selection-too-broad' && result.selected.length > 0) {
+      result.command = affectedCommand.replace(/\{files\}/g, result.selected.map(s => quotePathForCommand(s.file)).join(' '));
+    }
+    return result;
+  };
   // Gates run at the top of every evaluation attempt: when the review step
   // moves the tip (fixer commits), the retry loop re-judges and re-reviews
   // the new tip, and it must also re-run the gates on it before ship-ready
@@ -713,6 +769,25 @@ function evaluatePromotedResult(ctx) {
       }
       facts.gates[gateName] = { status: 'passed', exitCode: 0, durationMs };
     }
+    if (reqTests) {
+      const testSelectionResult = resolvePromoteTestSelection();
+      const manifest = {
+        scope: testSelectionResult.scope,
+        fallbackReason: testSelectionResult.fallbackReason,
+        selected: testSelectionResult.selected,
+        total: testSelectionResult.total,
+        selectorMs: testSelectionResult.selectorMs
+      };
+      const started = Date.now();
+      const proc = runPromoteGateCommand(sourceRoot, testSelectionResult.command);
+      const durationMs = Date.now() - started;
+      if (proc.status !== 0) {
+        facts.gates.test = { status: 'failed', exitCode: proc.status || 1, durationMs, error: String(proc.stderr || proc.stdout || '').trim(), ...manifest };
+        const detail = String(proc.stderr || proc.stdout || '').trim().split(/\r?\n/).slice(-3).join(' ');
+        throw promoteEvalError(`verification gate "test" failed on the merged feature branch (gate test): ${detail || 'command exited non-zero'}`, facts);
+      }
+      facts.gates.test = { status: 'passed', exitCode: 0, durationMs, ...manifest };
+    }
   };
 
   const scoreEvaluator = require('./score_evaluator.cjs');
diff --git a/skills/sdw-run/scripts/sdw_run.cjs b/skills/sdw-run/scripts/sdw_run.cjs
index 59fe898..51d6384 100644
--- a/skills/sdw-run/scripts/sdw_run.cjs
+++ b/skills/sdw-run/scripts/sdw_run.cjs
@@ -14,6 +14,7 @@ const artifactWriter = require('./artifact_writer.cjs');
 const implementationRunner = require('./implementation_runner.cjs');
 const evidenceValidator = require('./evidence_validator.cjs');
 const sandbox = require('./sandbox.cjs');
+const testSelection = require('./test_selection.cjs');
 const reviewEvaluator = require('./review_evaluator.cjs');
 const harnessAdapters = require('./harness_adapters.cjs');
 const { assertNodeVersion } = require('./node_version_check.cjs');
@@ -759,6 +760,15 @@ function runSecurityGate(targetRoot, options = {}) {
   };
 }
 
+function quotePath(value) {
+  const str = String(value);
+  if (process.platform === 'win32') {
+    if (/["\r\n]/.test(str)) throw new Error(`Unsafe path for command substitution: ${str}`);
+    return `"${str}"`;
+  }
+  return `'${str.replace(/'/g, "'\\''")}'`;
+}
+
 function runVerificationGates(targetRoot, config, options = {}) {
   assertNodeVersion();
   const gates = {};
@@ -843,7 +853,13 @@ function runVerificationGates(targetRoot, config, options = {}) {
     console.log('[Step 4: Verification Gate] Test execution skipped (enableTestingFeatures: false).');
   } else if (reqTests && passed) {
     const testCmd = (config.verification && config.verification.testCommand) || 'npm test';
-    console.log(`[Step 4: Verification Gate] Executing test command: "${testCmd}"...`);
+    const resolvedScope = testSelection.resolveTestScope(verificationConfig);
+    const affectedTestCmd = typeof verificationConfig.affectedTestCommand === 'string' && verificationConfig.affectedTestCommand.trim().length > 0
+      ? verificationConfig.affectedTestCommand
+      : null;
+    const cumulativeChanged = new Set();
+    let cumulativeInitialized = false;
+    console.log(`[Step 4: Verification Gate] Executing test command (scope: ${resolvedScope}): "${resolvedScope === 'affected' && affectedTestCmd ? affectedTestCmd : testCmd}"...`);
     const start = Date.now();
     let testPassed = false;
     let testAttempts = 0;
@@ -851,11 +867,54 @@ function runVerificationGates(targetRoot, config, options = {}) {
     let lastErr = null;
 
     while (!testPassed && testAttempts <= maxFixAttempts) {
+      let attemptCmd = testCmd;
+      let attemptFallbackReason = null;
+      let attemptSelected = [];
+      let attemptTotal = 0;
+      let attemptSelectorMs = 0;
+      if (resolvedScope === 'full') {
+        attemptFallbackReason = 'full-mode';
+      } else if (!affectedTestCmd) {
+        attemptFallbackReason = 'no-affected-command';
+      } else {
+        const selectorStart = Date.now();
+        try {
+          if (!cumulativeInitialized) {
+            for (const f of testSelection.computeChangedFiles(targetRoot)) cumulativeChanged.add(f);
+            cumulativeInitialized = true;
+          }
+          for (const f of getStatusFiles(targetRoot)) cumulativeChanged.add(f);
+          const selection = testSelection.selectAffectedTests({
+            root: targetRoot,
+            changed: [...cumulativeChanged],
+            testPatterns: config.implementation && config.implementation.testPatterns,
+            maxImportDepth: 1
+          });
+          attemptSelected = Array.isArray(selection.selected) ? selection.selected : [];
+          attemptTotal = typeof selection.total === 'number' ? selection.total : 0;
+          if (selection.mode === 'affected') {
+            attemptCmd = affectedTestCmd.replace(/\{files\}/g, attemptSelected.map(s => quotePath(s.file)).join(' '));
+          } else {
+            attemptFallbackReason = selection.fallbackReason || 'selector-error';
+            if (attemptFallbackReason === 'selection-too-broad' && testAttempts > 0 && attemptSelected.length > 0) {
+              attemptCmd = affectedTestCmd.replace(/\{files\}/g, attemptSelected.map(s => quotePath(s.file)).join(' '));
+            }
+          }
+        } catch (e) {
+          attemptFallbackReason = 'selector-error';
+          attemptSelected = [];
+          attemptTotal = 0;
+        }
+        attemptSelectorMs = Date.now() - selectorStart;
+      }
+      if (attemptFallbackReason) {
+        console.log(`[Step 4: Verification Gate] Test scope fallback: ${attemptFallbackReason}.`);
+      }
       try {
-        execSync(testCmd, { cwd: targetRoot, stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8', timeout: gateTimeoutMs, maxBuffer: 64 * 1024 * 1024 });
+        execSync(attemptCmd, { cwd: targetRoot, stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8', timeout: gateTimeoutMs, maxBuffer: 64 * 1024 * 1024 });
         testPassed = true;
         const durationMs = Date.now() - start;
-        gates.test = { status: 'passed', exitCode: 0, durationMs };
+        gates.test = { status: 'passed', exitCode: 0, durationMs, scope: resolvedScope, fallbackReason: attemptFallbackReason, selected: attemptSelected, total: attemptTotal, selectorMs: attemptSelectorMs };
         console.log(`[Step 4: Verification Gate] Tests passed (${durationMs}ms).`);
       } catch (err) {
         lastErr = err;
@@ -865,7 +924,7 @@ function runVerificationGates(targetRoot, config, options = {}) {
           const errMsg = maxFixAttempts > 0
             ? `Test verification failed after ${maxFixAttempts} attempt(s): ${err.message}`
             : `Test verification failed: ${err.message}`;
-          gates.test = { status: 'failed', exitCode: err.status || 1, durationMs, error: errMsg };
+          gates.test = { status: 'failed', exitCode: err.status || 1, durationMs, error: errMsg, scope: resolvedScope, fallbackReason: attemptFallbackReason, selected: attemptSelected, total: attemptTotal, selectorMs: attemptSelectorMs };
           console.error(`[Step 4: Verification Gate] ${errMsg}`);
           if (runId) {
             stateManager.recordError(targetRoot, runId, 4, errMsg);
@@ -880,6 +939,7 @@ function runVerificationGates(targetRoot, config, options = {}) {
           options.testFixer(targetRoot, testAttempts);
         }
         const testFixDelta = diffSinceSnapshot(targetRoot, testFixBefore);
+        for (const f of testFixDelta) cumulativeChanged.add(f);
         if (testFixDelta.length > 0) {
           if (Boolean(config.securityChecksEnabled) && !options.skipSecurity) {
             const sec = runSecurityGate(targetRoot, { staged: false });
@@ -889,7 +949,7 @@ function runVerificationGates(targetRoot, config, options = {}) {
                 stateManager.recordError(targetRoot, runId, 4, 'Fix commit rejected: secret leak detected');
               }
               passed = false;
-              gates.test = { status: 'failed', exitCode: 1, durationMs: Date.now() - start, error: 'Fix commit rejected: secret leak detected' };
+              gates.test = { status: 'failed', exitCode: 1, durationMs: Date.now() - start, error: 'Fix commit rejected: secret leak detected', scope: resolvedScope, fallbackReason: attemptFallbackReason, selected: attemptSelected, total: attemptTotal, selectorMs: attemptSelectorMs };
               break;
             }
           }
@@ -946,6 +1006,11 @@ function loadProjectConfig(targetRoot, options = {}) {
         testPatterns: ['tests/**', '**/*.test.*', '**/*.spec.*'],
         envAllowlist: ['PATH', 'HOME', 'USERPROFILE', 'TEMP', 'TMP', 'LANG', 'LC_ALL'],
         ...((resolved && resolved.implementation) || {})
+      },
+      verification: {
+        testScope: 'affected',
+        affectedTestCommand: null,
+        ...((resolved && resolved.verification) || {})
       }
     };
   }
@@ -3191,6 +3256,11 @@ function cmdRun(options) {
     }
     state = stateManager.updateStepState(targetRoot, state.runId, 8, 'in_progress');
 
+    // Spec 00152 AC4: exactly one full-suite run at ship time. The internal
+    // branch below owns it when fixer hooks force that branch; the flag is
+    // forwarded to sdw-ship-pr so delegation does not repeat the run.
+    let step8InternalTestGateRan = false;
+
     // If sdw-ship-pr is available and no unit-test fixer hooks are passed, delegate pre-PR gates to sdw-ship-pr as single owner
     if (!hasShipPr || options.testFixer || options.buildFixer || options.prePrHook) {
       // 1. Project-Specific Pre-PR Instructions / Lifecycle Hook (AC11, AC12)
@@ -3348,6 +3418,7 @@ function cmdRun(options) {
               }
             }
           }
+          step8InternalTestGateRan = true;
         }
       }
     }
@@ -3421,6 +3492,7 @@ function cmdRun(options) {
           ...(wantPoll ? ['--poll-pr'] : []),
           ...(wantMerge ? ['--merge'] : []),
           ...(options.dryRun || options.sandbox || options._sandbox ? ['--dry-run'] : []),
+          ...(step8InternalTestGateRan ? ['--skip-tests'] : []),
           ...(options.ackPrepare ? ['--ack-prepare', options.ackPrepare] : []),
           '--json'
         ];
diff --git a/skills/sdw-run/scripts/test_selection.cjs b/skills/sdw-run/scripts/test_selection.cjs
new file mode 100644
index 0000000..b6dbfae
--- /dev/null
+++ b/skills/sdw-run/scripts/test_selection.cjs
@@ -0,0 +1,382 @@
+'use strict';
+
+const fs = require('fs');
+const path = require('path');
+const { spawnSync } = require('child_process');
+
+const DEFAULT_TEST_PATTERNS = ['tests/**', '**/*.test.*', '**/*.spec.*'];
+const BROAD_FRACTION = 0.8;
+const MAX_IMPORT_DEPTH = 8;
+const MAX_FAN_IN = 64;
+const SKIP_DIRS = new Set(['.git', 'node_modules', '.sdw', 'coverage', 'dist', 'build', '.next', 'vendor']);
+const SOURCE_EXTENSIONS = new Set(['.js', '.cjs', '.mjs', '.jsx', '.ts', '.tsx', '.mts', '.cts']);
+const RESOLVE_EXTENSIONS = ['', '.js', '.cjs', '.mjs', '.jsx', '.ts', '.tsx', '.mts', '.cts', '.json'];
+
+const SHARED_BASENAMES = new Set([
+  'package.json', 'package-lock.json', 'yarn.lock', 'pnpm-lock.yaml',
+  'pnpm-workspace.yaml', 'bun.lockb', 'deno.lock', '.nvmrc'
+]);
+
+function normalizeRel(value) {
+  return String(value || '')
+    .replace(/\\/g, '/')
+    .replace(/^\.\//, '')
+    .replace(/\/{2,}/g, '/');
+}
+
+function globToRegExp(glob) {
+  const pattern = normalizeRel(glob);
+  let source = '^';
+  for (let i = 0; i < pattern.length; i += 1) {
+    const ch = pattern[i];
+    if (ch === '*') {
+      if (pattern[i + 1] === '*') {
+        if (pattern[i + 2] === '/') {
+          source += '(?:.*/)?';
+          i += 2;
+        } else {
+          source += '.*';
+          i += 1;
+        }
+      } else {
+        source += '[^/]*';
+      }
+    } else if (ch === '?') {
+      source += '[^/]';
+    } else if ('.+^${}()|[]\\'.includes(ch)) {
+      source += `\\${ch}`;
+    } else {
+      source += ch;
+    }
+  }
+  return new RegExp(`${source}$`);
+}
+
+function resolvePatterns(options) {
+  const candidates = [
+    options && options.testPatterns,
+    options && options.config && options.config.implementation && options.config.implementation.testPatterns,
+    options && options.config && options.config.testPatterns
+  ];
+  for (const candidate of candidates) {
+    if (Array.isArray(candidate) && candidate.length > 0 && candidate.every(p => typeof p === 'string')) {
+      return candidate;
+    }
+  }
+  return DEFAULT_TEST_PATTERNS;
+}
+
+function isTestFile(file, patterns) {
+  const rel = normalizeRel(file);
+  const active = Array.isArray(patterns) && patterns.length > 0 ? patterns : DEFAULT_TEST_PATTERNS;
+  return active.some(pattern => globToRegExp(pattern).test(rel));
+}
+
+function isSharedInfrastructure(file) {
+  const rel = normalizeRel(file);
+  const base = rel.split('/').pop() || rel;
+  if (SHARED_BASENAMES.has(base)) return true;
+  if (rel === '.sdw/config.json' || rel === '.sdw/config.schema.json') return true;
+  if (rel.startsWith('.github/workflows/')) return true;
+  if (/^tsconfig(\..*)?\.json$/.test(base)) return true;
+  if (/^\.(eslintrc|prettierrc|babelrc|stylelintrc)(\..*)?$/.test(base)) return true;
+  if (/(jest|vitest|ava|mocha|playwright|cypress|karma|babel|webpack|vite|rollup|esbuild|turbo|nx)[^/]*\.config\.(js|cjs|mjs|ts|json)$/.test(base)) return true;
+  const segments = rel.split('/');
+  const helperDir = segments.some(seg => ['helpers', 'helper', 'support', 'fixtures', '__fixtures__', '__helpers__', 'test-helpers', 'shared'].includes(seg));
+  const inTestTree = segments.some(seg => ['tests', 'test', '__tests__', 'spec'].includes(seg));
+  if (helperDir && inTestTree) return true;
+  if (/(^|[^a-z])(helpers?|support|shared)([^a-z]|$)/.test(base) && inTestTree) return true;
+  if (rel.startsWith('bin/')) return true;
+  if (/(^|\/)(index|main|cli)\.(js|cjs|mjs|ts|tsx|mts|cts|jsx)$/.test(rel)) return true;
+  return false;
+}
+
+function isScopedExcluded(rel) {
+  const n = normalizeRel(rel);
+  return n.startsWith('.sdw/state/') || n === '.sdw/state'
+    || n.startsWith('.sdw/worktrees/') || n === '.sdw/worktrees'
+    || n.startsWith('.sdw/sandbox/') || n === '.sdw/sandbox'
+    || n.startsWith('.git/');
+}
+
+function walkFiles(root) {
+  const out = [];
+  const stack = [''];
+  while (stack.length > 0) {
+    const relDir = stack.pop();
+    const absDir = relDir ? path.join(root, relDir) : root;
+    let entries;
+    try {
+      entries = fs.readdirSync(absDir, { withFileTypes: true });
+    } catch (e) {
+      continue;
+    }
+    entries.sort((a, b) => String(a.name).localeCompare(String(b.name)));
+    for (const entry of entries) {
+      const rel = relDir ? `${relDir}/${entry.name}` : entry.name;
+      if (entry.isDirectory()) {
+        if (!SKIP_DIRS.has(entry.name) && !entry.name.startsWith('.')) stack.push(rel);
+      } else if (entry.isFile()) {
+        out.push(normalizeRel(rel));
+      }
+    }
+  }
+  return out.sort();
+}
+
+function discoverTestFiles(root, testPatterns) {
+  const absRoot = path.resolve(String(root || process.cwd()));
+  const patterns = Array.isArray(testPatterns) && testPatterns.length > 0 ? testPatterns : DEFAULT_TEST_PATTERNS;
+  return walkFiles(absRoot).filter(file => isTestFile(file, patterns));
+}
+
+function runGit(root, args) {
+  const proc = spawnSync('git', args, { cwd: root, encoding: 'utf8' });
+  if (proc.error) throw proc.error;
+  if (proc.status !== 0) {
+    throw new Error(String(proc.stderr || '').trim() || `git ${args.join(' ')} failed (exit ${proc.status})`);
+  }
+  return String(proc.stdout || '');
+}
+
+function computeChangedFiles(root) {
+  const absRoot = path.resolve(String(root || process.cwd()));
+  runGit(absRoot, ['rev-parse', '--git-dir']);
+  const files = new Set();
+  const status = runGit(absRoot, ['status', '--porcelain', '-z', '-uall']);
+  const tokens = status.split('\0');
+  for (let i = 0; i < tokens.length; i += 1) {
+    const token = tokens[i];
+    if (!token || token.length < 4) continue;
+    const code = token.slice(0, 2);
+    const rel = normalizeRel(token.slice(3).trim().replace(/^"(.*)"$/, '$1'));
+    if (rel) files.add(rel);
+    if ((code.includes('R') || code.includes('C')) && tokens[i + 1]) {
+      const orig = normalizeRel(tokens[i + 1].trim().replace(/^"(.*)"$/, '$1'));
+      if (orig) files.add(orig);
+      i += 1;
+    }
+  }
+  try {
+    const diff = runGit(absRoot, ['diff', '--name-only', 'HEAD']);
+    for (const line of diff.split(/\r?\n/)) {
+      const rel = normalizeRel(line.trim());
+      if (rel) files.add(rel);
+    }
+  } catch (e) {}
+  return [...files].filter(file => !isScopedExcluded(file)).sort();
+}
+
+const SPECIFIER_RE = /(?:require\s*\(\s*|import\s*\(?\s*|export\s+[^'";]*?\sfrom\s+|from\s+)['"]([^'"]+)['"]/g;
+const DYNAMIC_RE = /(?:require|import)\s*\(\s*(?!['"])/;
+
+function parseSpecifiers(content) {
+  const specs = [];
+  SPECIFIER_RE.lastIndex = 0;
+  let match;
+  while ((match = SPECIFIER_RE.exec(content)) !== null) {
+    if (match[1]) specs.push(match[1]);
+  }
+  return specs;
+}
+
+function resolveSpecifier(importerRel, spec, fileSet) {
+  if (!spec.startsWith('.')) return null;
+  const dir = path.posix.dirname(importerRel);
+  let base = path.posix.normalize(path.posix.join(dir === '.' ? '' : dir, spec));
+  base = normalizeRel(base);
+  const candidates = [];
+  for (const ext of RESOLVE_EXTENSIONS) candidates.push(`${base}${ext}`);
+  for (const ext of RESOLVE_EXTENSIONS) {
+    if (ext) candidates.push(`${base}/index${ext}`);
+  }
+  for (const candidate of candidates) {
+    if (fileSet.has(candidate)) return candidate;
+  }
+  return base;
+}
+
+function buildReverseGraph(root, allFiles) {
+  const fileSet = new Set(allFiles);
+  const reverse = new Map();
+  const addEdge = (target, importer) => {
+    if (!reverse.has(target)) reverse.set(target, new Set());
+    reverse.get(target).add(importer);
+  };
+  for (const rel of allFiles) {
+    if (!SOURCE_EXTENSIONS.has(path.posix.extname(rel))) continue;
+    let content;
+    try {
+      content = fs.readFileSync(path.join(root, rel), 'utf8');
+    } catch (e) {
+      continue;
+    }
+    for (const spec of parseSpecifiers(content)) {
+      const target = resolveSpecifier(rel, spec, fileSet);
+      if (target) addEdge(target, rel);
+    }
+  }
+  return reverse;
+}
+
+function stemOf(file) {
+  const base = normalizeRel(file).split('/').pop() || '';
+  return base
+    .replace(/\.(test|spec)\.[^.]+$/, '')
+    .replace(/\.[^.]+$/, '');
+}
+
+function hasDynamicSpecifier(root, rel) {
+  if (!SOURCE_EXTENSIONS.has(path.posix.extname(rel))) return false;
+  try {
+    return DYNAMIC_RE.test(fs.readFileSync(path.join(root, rel), 'utf8'));
+  } catch (e) {
+    return false;
+  }
+}
+
+function fullResult(selected, total, fallbackReason) {
+  return { selected, total, mode: 'full', fallbackReason };
+}
+
+function resolveTestScope(input) {
+  const verification = input && input.verification && typeof input.verification === 'object'
+    ? input.verification
+    : (input && typeof input === 'object' ? input : {});
+  if (verification.testScope === 'full') return 'full';
+  if (verification.testScope === 'affected' || verification.testScope === undefined || verification.testScope === null) {
+    return 'affected';
+  }
+  return 'full';
+}
+
+function selectAffectedTests(options) {
+  let total = 0;
+  try {
+    const opts = options && typeof options === 'object' ? options : {};
+    const root = path.resolve(String(opts.root || opts.cwd || process.cwd()));
+    let stat;
+    try {
+      stat = fs.statSync(root);
+    } catch (e) {
+      return fullResult([], 0, 'selector-error');
+    }
+    if (!stat.isDirectory()) return fullResult([], 0, 'selector-error');
+
+    const patterns = resolvePatterns(opts);
+    const allFiles = walkFiles(root);
+    const testFiles = allFiles.filter(file => isTestFile(file, patterns));
+    total = testFiles.length;
+    const testFileSet = new Set(testFiles);
+
+    const changedInput = opts.changed !== undefined ? opts.changed : opts.changedFiles;
+    let changed;
+    if (changedInput === null || changedInput === undefined) {
+      try {
+        changed = computeChangedFiles(root);
+      } catch (e) {
+        return fullResult([], total, 'selector-error');
+      }
+    } else if (Array.isArray(changedInput) || changedInput instanceof Set) {
+      changed = [...changedInput];
+    } else {
+      return fullResult([], total, 'selector-error');
+    }
+    changed = [...new Set(changed.map(value => {
+      let rel = String(value || '').trim();
+      if (path.isAbsolute(rel)) rel = path.relative(root, rel);
+      return normalizeRel(rel);
+    }).filter(Boolean))];
+
+    if (changed.length === 0) {
+      return { selected: [], total, mode: 'affected', fallbackReason: null };
+    }
+    if (changed.some(file => isSharedInfrastructure(file))) {
+      return fullResult([], total, 'shared-delta');
+    }
+    if (changed.some(file => hasDynamicSpecifier(root, file))) {
+      return fullResult([], total, 'shared-delta');
+    }
+
+    const reverse = buildReverseGraph(root, allFiles);
+    const reasons = new Map();
+    const addReason = (file, reason, rank) => {
+      if (!testFileSet.has(file)) return;
+      const current = reasons.get(file);
+      if (!current || rank < current.rank) reasons.set(file, { file, reason, rank });
+    };
+
+    for (const file of changed) {
+      if (testFileSet.has(file)) addReason(file, 'changed-test-file', 0);
+    }
+    for (const file of changed) {
+      if (isTestFile(file, patterns)) continue;
+      const stem = stemOf(file);
+      if (!stem) continue;
+      for (const testFile of testFiles) {
+        if (stemOf(testFile) === stem) addReason(testFile, `basename-match: ${file}`, 2);
+      }
+    }
+
+    const maxDepth = Number.isInteger(opts.maxImportDepth) && opts.maxImportDepth >= 0
+      ? opts.maxImportDepth
+      : MAX_IMPORT_DEPTH;
+    const visited = new Map();
+    const queue = [];
+    for (const file of changed) {
+      visited.set(file, { depth: 0, chain: [file] });
+      queue.push(file);
+    }
+    while (queue.length > 0) {
+      const current = queue.shift();
+      const info = visited.get(current);
+      if (!info || info.depth >= maxDepth) continue;
+      const importers = reverse.get(current);
+      if (!importers) continue;
+      if (importers.size > MAX_FAN_IN) return fullResult([], total, 'shared-delta');
+      for (const importer of importers) {
+        if (visited.has(importer)) continue;
+        visited.set(importer, { depth: info.depth + 1, chain: [...info.chain, importer] });
+        queue.push(importer);
+      }
+    }
+    for (const testFile of testFiles) {
+      const info = visited.get(testFile);
+      if (!info || info.depth === 0) continue;
+      if (info.depth === 1) {
+        addReason(testFile, `direct-import: ${info.chain[0]}`, 1);
+      } else {
+        addReason(testFile, `transitive-import: ${info.chain.join(' -> ')}`, 3);
+      }
+    }
+
+    const selected = [...reasons.values()]
+      .sort((a, b) => a.file.localeCompare(b.file))
+      .map(entry => ({ file: entry.file, reason: entry.reason }));
+
+    if (selected.length === 0) {
+      return fullResult([], total, 'empty-selection');
+    }
+    if (total > 0 && selected.length / total > BROAD_FRACTION) {
+      return fullResult(selected, total, 'selection-too-broad');
+    }
+    return { selected, total, mode: 'affected', fallbackReason: null };
+  } catch (e) {
+    return fullResult([], total, 'selector-error');
+  }
+}
+
+module.exports = {
+  DEFAULT_TEST_PATTERNS,
+  BROAD_FRACTION,
+  MAX_IMPORT_DEPTH,
+  MAX_FAN_IN,
+  selectAffectedTests,
+  discoverTestFiles,
+  computeChangedFiles,
+  getChangedFiles: computeChangedFiles,
+  listChangedFiles: computeChangedFiles,
+  isTestFile,
+  isSharedInfrastructure,
+  resolveTestScope
+};
diff --git a/skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs b/skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs
index fb869d4..16b3955 100644
--- a/skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs
+++ b/skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs
@@ -542,6 +542,8 @@ function parseArgs(args) {
       options.nativeWatch = false;
     } else if (arg === '--native-watch') {
       options.nativeWatch = true;
+    } else if (arg === '--skip-tests') {
+      options.skipTests = true;
     } else if (arg === '--dry-run') {
       options.dryRun = true;
     } else if (arg === '--json') {
@@ -1482,6 +1484,12 @@ async function runShipPr(options = {}, customExecutor = null) {
       boardRow('tests', 'skipped', 'enableTestingFeatures is false');
     } else if (!config.runAllTests) {
       boardRow('tests', 'skipped', 'runAllTests is false');
+    } else if (options.skipTests) {
+      // Spec 00152 AC4: sdw-run's internal Step 8 branch already ran the
+      // full suite (fixer hooks cannot cross into this child process), so
+      // the delegated ship gate must not run it a second time.
+      log('[sdw-ship-pr] runAllTests test gate skipped: already run by sdw-run Step 8 internal gate.');
+      boardRow('tests', 'skipped', 'full test gate already run by sdw-run Step 8 internal gate');
     } else if (dryRun) {
       log('[sdw-ship-pr] (dry-run) runAllTests not executed.');
       boardRow('tests', 'skipped', 'dry-run: tests were not executed');
@@ -2136,6 +2144,41 @@ async function runShipPr(options = {}, customExecutor = null) {
         };
         const reviewFixCommand = options.reviewFixCommand || config.reviewFixCommand || null;
         const testCommand = (config.verification && config.verification.testCommand) || 'npm test';
+        const resolveReviewFixTestCommand = (beforeSet) => {
+          const verification = (config && config.verification) || {};
+          const affectedCommand = typeof verification.affectedTestCommand === 'string' && verification.affectedTestCommand.trim().length > 0
+            ? verification.affectedTestCommand
+            : null;
+          if (!affectedCommand) return testCommand;
+          const scope = verification.testScope === undefined || verification.testScope === null ? 'affected' : verification.testScope;
+          if (scope !== 'affected') return testCommand;
+          let changed = [];
+          try {
+            const afterSet = listChangedPaths(executor);
+            changed = [...afterSet].filter(file => !(beforeSet && beforeSet.has(file)));
+          } catch (e) {}
+          let selector = null;
+          try { selector = require('../../sdw-run/scripts/test_selection.cjs'); } catch (e) {}
+          if (!selector || typeof selector.selectAffectedTests !== 'function') {
+            return affectedCommand.replace(/\{files\}/g, changed.map(file => shellQuote(file)).join(' '));
+          }
+          const selection = selector.selectAffectedTests({
+            root: projectRoot,
+            changed,
+            testPatterns: config.implementation && config.implementation.testPatterns,
+            maxImportDepth: 1
+          });
+          if (selection && selection.mode === 'affected') {
+            return affectedCommand.replace(/\{files\}/g, (selection.selected || []).map(s => shellQuote(s.file)).join(' '));
+          }
+          if (selection && selection.fallbackReason === 'selection-too-broad' && Array.isArray(selection.selected) && selection.selected.length > 0) {
+            return affectedCommand.replace(/\{files\}/g, selection.selected.map(s => shellQuote(s.file)).join(' '));
+          }
+          if (selection && selection.fallbackReason) {
+            log(`[sdw-ship-pr] Review-fix test scope fallback: ${selection.fallbackReason}; running full test command.`);
+          }
+          return testCommand;
+        };
         const runReviewSecurityGate = () => {
           if (!config.securityChecksEnabled || dryRun) return;
           let securityScanner = null;
@@ -2280,7 +2323,7 @@ async function runShipPr(options = {}, customExecutor = null) {
               log(`[sdw-ship-pr] ${failingChecks.length} failing check(s); applying reviewFixCommand...`);
               const beforeCheckFix = listChangedPaths(executor);
               executor(reviewFixCommand);
-              if (config.runAllTests && config.enableTestingFeatures !== false) executor(testCommand, { maxBuffer: 64 * 1024 * 1024 });
+              if (config.runAllTests && config.enableTestingFeatures !== false) executor(resolveReviewFixTestCommand(beforeCheckFix), { maxBuffer: 64 * 1024 * 1024 });
               runReviewSecurityGate();
               const changed = stageChangedSince(executor, beforeCheckFix, projectRoot);
               if (changed.length > 0) {
@@ -2359,8 +2402,9 @@ async function runShipPr(options = {}, customExecutor = null) {
               executor(effectiveFixCommand);
 
               if (config.runAllTests && config.enableTestingFeatures !== false) {
-                log(`[sdw-ship-pr] Verifying review fixes with test command: ${testCommand}`);
-                executor(testCommand, { maxBuffer: 64 * 1024 * 1024 });
+                const reviewTestCommand = resolveReviewFixTestCommand(beforeReviewFix);
+                log(`[sdw-ship-pr] Verifying review fixes with test command: ${reviewTestCommand}`);
+                executor(reviewTestCommand, { maxBuffer: 64 * 1024 * 1024 });
               }
 
               runReviewSecurityGate();
diff --git a/tests/sdw_enable_testing_features.test.cjs b/tests/sdw_enable_testing_features.test.cjs
index f844b1c..641bc48 100644
--- a/tests/sdw_enable_testing_features.test.cjs
+++ b/tests/sdw_enable_testing_features.test.cjs
@@ -937,3 +937,328 @@ test('AC16: Automated unit tests verify DAG generation, gate suppression, pre-PR
     fs.rmSync(tmpDir, { recursive: true, force: true });
   }
 });
+
+// ---------------------------------------------------------------------------
+// 00152 affected-file test selection foundation (AC1-AC3, TDD red)
+// Consumer-derived: sdw-config validation (AC3 rule) and the sdw-ship-pr
+// review-fix verification producer (AC1). AC4/AC5 belong to other tasks.
+// ---------------------------------------------------------------------------
+
+test('00152-AC3: config check fails naming verification.affectedTestCommand when runAllTests is true with affected scope and no affected command', () => {
+  const missing = sdwConfig.validateConfigSchema({
+    specsDir: '.sdw/specs',
+    enableTestingFeatures: true,
+    runAllTests: true,
+    verification: { testCommand: 'npm test', testScope: 'affected' }
+  });
+  assert.strictEqual(missing.valid, false, 'missing affectedTestCommand must fail validation');
+  assert.ok(
+    missing.errors.some(e => e.includes('verification.affectedTestCommand')),
+    `error must name the missing key, got: ${JSON.stringify(missing.errors)}`
+  );
+
+  const satisfied = sdwConfig.validateConfigSchema({
+    specsDir: '.sdw/specs',
+    enableTestingFeatures: true,
+    runAllTests: true,
+    verification: { testCommand: 'npm test', testScope: 'affected', affectedTestCommand: 'npm run test:affected -- {files}' }
+  });
+  assert.strictEqual(
+    satisfied.errors.filter(e => e.includes('affectedTestCommand')).length,
+    0,
+    'configured affectedTestCommand must satisfy the rule'
+  );
+});
+
+test('00152-AC1: sdw-ship-pr review-fix verification runs the affected command over the fix delta', async () => {
+  const tmpDir = setupTestRepo();
+  try {
+    const sdwDir = path.join(tmpDir, '.sdw');
+    const config = {
+      scmProvider: 'github',
+      baseBranch: 'master',
+      pushDelivery: false,
+      scmCodeReviewEnabled: true,
+      requiredBuild: false,
+      runAllTests: true,
+      enableTestingFeatures: true,
+      securityChecksEnabled: false,
+      verification: {
+        testCommand: 'npm test',
+        testScope: 'affected',
+        affectedTestCommand: 'node affected_check.cjs {files}'
+      }
+    };
+    fs.writeFileSync(path.join(sdwDir, 'config.json'), JSON.stringify(config, null, 2), 'utf8');
+
+    const executedCommands = [];
+    const fakeExecutor = (cmd) => {
+      executedCommands.push(cmd);
+      if (cmd.includes('where gh') || cmd.includes('command -v gh')) return '/usr/bin/gh';
+      if (cmd.includes('gh auth status')) return 'Logged in';
+      if (cmd.includes('gh repo view')) return JSON.stringify({ owner: { login: 'fake-owner' }, name: 'fake-repo' });
+      if (cmd.includes('gh pr list')) {
+        return JSON.stringify([{ number: 42, url: 'https://github.com/fake-owner/fake-repo/pull/42', headRefName: 'develop', baseRefName: 'master' }]);
+      }
+      if (cmd.includes('pr checks')) {
+        return JSON.stringify([{ name: 'ci/test', state: 'fail', bucket: 'fail' }]);
+      }
+      if (cmd.includes('git status --porcelain')) return '';
+      if (cmd.includes('git diff --name-only')) return '';
+      return '';
+    };
+
+    await sdwShipPr.runShipPr({
+      projectRoot: tmpDir,
+      config,
+      head: 'develop',
+      base: 'master',
+      maxIterations: 1,
+      reviewFixCommand: 'node fix_script.cjs'
+    }, fakeExecutor);
+
+    assert.strictEqual(
+      executedCommands.includes('node fix_script.cjs'),
+      true,
+      'reviewFixCommand must be executed'
+    );
+    assert.ok(
+      executedCommands.some(c => c.includes('affected_check.cjs')),
+      `review-fix verification must execute affectedTestCommand, got: ${JSON.stringify(executedCommands)}`
+    );
+  } finally {
+    fs.rmSync(tmpDir, { recursive: true, force: true });
+  }
+});
+
+test('00152-legacy: pre-foundation config without new keys still runs the full suite without throwing', () => {
+  const tmpDir = setupTestRepo();
+  try {
+    const marker = path.join(tmpDir, 'legacy.marker');
+    const config = {
+      enableTestingFeatures: true,
+      runAllTests: true,
+      verification: {
+        testCommand: `node -e "require('fs').writeFileSync('${marker}', 'full')"`
+      }
+    };
+    const res = sdwRun.runVerificationGates(tmpDir, config, { runAllTests: true });
+    assert.strictEqual(res.passed, true);
+    assert.strictEqual(res.gates.test.status, 'passed');
+    assert.ok(fs.existsSync(marker), 'legacy config without testScope keys must still run the full suite');
+  } finally {
+    fs.rmSync(tmpDir, { recursive: true, force: true });
+  }
+});
+
+// ---------------------------------------------------------------------------
+// 00152 affected-file test selection foundation (AC4: ship gate exactly-once,
+// delegated configuration, direct; AC5: sdw-config check validation)
+// Contract pinned here (from spec 00152 steps 1 + 4):
+// - AC4: the Step 8 ship gate runs the full suite exactly once under
+//   `runAllTests`, regardless of `verification.testScope`.
+// - AC5: `sdw-config check` fails naming the offending key when
+//   `verification.testScope` is invalid, `affectedTestCommand` holds a
+//   non-string non-null value, or `runAllTests` is true with `testScope`
+//   resolving to `affected` and no `affectedTestCommand`.
+// ---------------------------------------------------------------------------
+
+test('00152-AC4: sdw-ship-pr ship gate runs the full suite exactly once regardless of testScope', async () => {
+  for (const scope of ['affected', 'full']) {
+    const tmpDir = setupTestRepo();
+    try {
+      const config = {
+        scmProvider: 'none',
+        baseBranch: 'master',
+        pushDelivery: false,
+        scmCodeReviewEnabled: false,
+        requiredBuild: false,
+        runAllTests: true,
+        enableTestingFeatures: true,
+        securityChecksEnabled: false,
+        verification: {
+          testCommand: 'npm test',
+          testScope: scope,
+          affectedTestCommand: 'npm run test:affected -- {files}'
+        }
+      };
+      fs.writeFileSync(path.join(tmpDir, '.sdw', 'config.json'), JSON.stringify(config, null, 2), 'utf8');
+
+      const executedCommands = [];
+      const fakeExecutor = (cmd) => {
+        executedCommands.push(cmd);
+        return '';
+      };
+
+      const report = await sdwShipPr.runShipPr({
+        projectRoot: tmpDir,
+        config,
+        head: 'develop',
+        base: 'master'
+      }, fakeExecutor);
+
+      assert.strictEqual(report.prePrPassed, true, `pre-PR gates must pass with testScope ${scope}`);
+      const fullRuns = executedCommands.filter(cmd => cmd === 'npm test');
+      assert.strictEqual(fullRuns.length, 1, `ship gate must execute the full testCommand exactly once with testScope ${scope}`);
+      assert.ok(
+        executedCommands.every(cmd => !cmd.includes('test:affected')),
+        `ship gate must never execute affectedTestCommand with testScope ${scope}`
+      );
+      const testRow = report.prePrBoard.find(row => row.check === 'tests');
+      assert.ok(testRow, 'prePrBoard must contain a row for check "tests"');
+      assert.strictEqual(testRow.status, 'pass');
+      assert.strictEqual(testRow.evidence, 'npm test exited 0', 'tests row must record the full command');
+    } finally {
+      fs.rmSync(tmpDir, { recursive: true, force: true });
+    }
+  }
+});
+
+function writeAc5CheckRepo(mutator) {
+  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-ac5-check-'));
+  sdwConfig.cmdInit({ root: tmpDir });
+  const configPath = path.join(tmpDir, '.sdw', 'config.json');
+  const cfg = JSON.parse(fs.readFileSync(configPath, 'utf8'));
+  cfg.enableTestingFeatures = true;
+  cfg.runAllTests = true;
+  cfg.verification = { ...(cfg.verification || {}), testCommand: 'npm test' };
+  mutator(cfg);
+  fs.writeFileSync(configPath, JSON.stringify(cfg, null, 2), 'utf8');
+  return tmpDir;
+}
+
+function runAc5ConfigCheck(tmpDir) {
+  const skillsFixture = path.resolve(__dirname, '../skills');
+  const originalLog = console.log;
+  let out = '';
+  console.log = (msg) => { out += `${msg}\n`; };
+  let code;
+  try {
+    code = sdwConfig.cmdCheck({ root: tmpDir, skillsRoot: skillsFixture, json: true });
+  } finally {
+    console.log = originalLog;
+  }
+  const parsed = JSON.parse(out.slice(out.indexOf('{'), out.lastIndexOf('}') + 1));
+  return { code, errors: parsed.errors || [] };
+}
+
+test('00152-AC5: config check fails naming verification.testScope for an invalid scope', () => {
+  const invalid = {
+    specsDir: '.sdw/specs',
+    enableTestingFeatures: true,
+    runAllTests: true,
+    verification: { testCommand: 'npm test', testScope: 'turbo', affectedTestCommand: 'npm run test:affected -- {files}' }
+  };
+  const res = sdwConfig.validateConfigSchema(invalid);
+  assert.strictEqual(res.valid, false, 'invalid testScope must fail validation');
+  assert.deepStrictEqual(res.errors, ['Property "verification.testScope" must be one of: affected, full.']);
+
+  const tmpDir = writeAc5CheckRepo((cfg) => {
+    cfg.verification.testScope = 'turbo';
+    cfg.verification.affectedTestCommand = 'npm run test:affected -- {files}';
+  });
+  try {
+    const { code, errors } = runAc5ConfigCheck(tmpDir);
+    assert.strictEqual(code, 1, 'sdw-config check must exit 1 for an invalid testScope');
+    assert.deepStrictEqual(errors, ['Property "verification.testScope" must be one of: affected, full.']);
+  } finally {
+    fs.rmSync(tmpDir, { recursive: true, force: true });
+  }
+});
+
+test('00152-AC5: config check fails naming verification.affectedTestCommand for a non-string value', () => {
+  for (const bad of [123, true]) {
+    const invalid = {
+      specsDir: '.sdw/specs',
+      enableTestingFeatures: true,
+      runAllTests: true,
+      verification: { testCommand: 'npm test', testScope: 'affected', affectedTestCommand: bad }
+    };
+    const res = sdwConfig.validateConfigSchema(invalid);
+    assert.strictEqual(res.valid, false, `affectedTestCommand ${JSON.stringify(bad)} must fail validation`);
+    assert.deepStrictEqual(res.errors, [
+      'Property "verification.affectedTestCommand" must be a string or null.',
+      'Missing required affected test command: "runAllTests" is true but "verification.affectedTestCommand" is not specified.'
+    ]);
+  }
+
+  const tmpDir = writeAc5CheckRepo((cfg) => {
+    cfg.verification.testScope = 'affected';
+    cfg.verification.affectedTestCommand = 123;
+  });
+  try {
+    const { code, errors } = runAc5ConfigCheck(tmpDir);
+    assert.strictEqual(code, 1, 'sdw-config check must exit 1 for a non-string affectedTestCommand');
+    assert.deepStrictEqual(errors, [
+      'Property "verification.affectedTestCommand" must be a string or null.',
+      'Missing required affected test command: "runAllTests" is true but "verification.affectedTestCommand" is not specified.'
+    ]);
+  } finally {
+    fs.rmSync(tmpDir, { recursive: true, force: true });
+  }
+});
+
+test('00152-AC5: config check fails naming verification.affectedTestCommand when runAllTests is true with affected scope and no affected command', () => {
+  const cases = {
+    'absent key with explicit affected scope': { testCommand: 'npm test', testScope: 'affected' },
+    'explicit null with explicit affected scope': { testCommand: 'npm test', testScope: 'affected', affectedTestCommand: null },
+    'absent scope resolving to affected': { testCommand: 'npm test' }
+  };
+  for (const [label, verification] of Object.entries(cases)) {
+    const res = sdwConfig.validateConfigSchema({
+      specsDir: '.sdw/specs',
+      enableTestingFeatures: true,
+      runAllTests: true,
+      verification
+    });
+    assert.strictEqual(res.valid, false, `${label} must fail validation`);
+    assert.deepStrictEqual(res.errors, [
+      'Missing required affected test command: "runAllTests" is true but "verification.affectedTestCommand" is not specified.'
+    ], label);
+  }
+
+  const tmpDir = writeAc5CheckRepo((cfg) => {
+    cfg.verification.testScope = 'affected';
+  });
+  try {
+    const { code, errors } = runAc5ConfigCheck(tmpDir);
+    assert.strictEqual(code, 1, 'sdw-config check must exit 1 when the affected command is missing');
+    assert.deepStrictEqual(errors, [
+      'Missing required affected test command: "runAllTests" is true but "verification.affectedTestCommand" is not specified.'
+    ]);
+  } finally {
+    fs.rmSync(tmpDir, { recursive: true, force: true });
+  }
+});
+
+test('00152-AC5: config check passes for full scope without an affected command and for affected scope with one', () => {
+  const fullScope = sdwConfig.validateConfigSchema({
+    specsDir: '.sdw/specs',
+    enableTestingFeatures: true,
+    runAllTests: true,
+    verification: { testCommand: 'npm test', testScope: 'full' }
+  });
+  assert.strictEqual(fullScope.valid, true, 'testScope full must not require affectedTestCommand');
+  assert.strictEqual(fullScope.errors.filter(e => e.includes('affectedTestCommand')).length, 0);
+
+  const affectedScope = sdwConfig.validateConfigSchema({
+    specsDir: '.sdw/specs',
+    enableTestingFeatures: true,
+    runAllTests: true,
+    verification: { testCommand: 'npm test', testScope: 'affected', affectedTestCommand: 'npm run test:affected -- {files}' }
+  });
+  assert.strictEqual(affectedScope.valid, true, 'configured affectedTestCommand must satisfy the rule');
+  assert.strictEqual(affectedScope.errors.filter(e => e.includes('affectedTestCommand')).length, 0);
+
+  const tmpDir = writeAc5CheckRepo((cfg) => {
+    cfg.verification.testScope = 'affected';
+    cfg.verification.affectedTestCommand = 'npm run test:affected -- {files}';
+  });
+  try {
+    const { code, errors } = runAc5ConfigCheck(tmpDir);
+    assert.strictEqual(code, 0, 'sdw-config check must pass for a satisfied affected configuration');
+    assert.strictEqual(errors.filter(e => e.includes('affectedTestCommand')).length, 0);
+  } finally {
+    fs.rmSync(tmpDir, { recursive: true, force: true });
+  }
+});
diff --git a/tests/sdw_refinement_gates.test.cjs b/tests/sdw_refinement_gates.test.cjs
index b1d3d0f..8496625 100644
--- a/tests/sdw_refinement_gates.test.cjs
+++ b/tests/sdw_refinement_gates.test.cjs
@@ -455,3 +455,412 @@ test('sdw-refinement-gates - AC11, AC12: Project pre-PR commands stage changes,
     fs.rmSync(repoRoot, { recursive: true, force: true });
   }
 });
+
+// ---------------------------------------------------------------------------
+// 00152 affected-file test selection foundation (AC1-AC3, TDD red)
+//
+// Contract pinned here (from spec 00152 steps 2-3):
+// - skills/sdw-run/scripts/test_selection.cjs exports selectAffectedTests({ root, changed })
+//   returning { selected: [{ file, reason }], total, mode, fallbackReason } and never throws.
+// - runVerificationGates with verification.testScope 'affected' + affectedTestCommand
+//   containing '{files}' executes the affected command (quotePath-quoted selected list)
+//   and records gates.test { scope, fallbackReason, selected, total, durationMs, selectorMs }.
+// ---------------------------------------------------------------------------
+
+function setupAffectedRepo() {
+  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-affected-test-'));
+  execSync('git init', { cwd: tmpDir, stdio: 'ignore' });
+  execSync('git config user.name "SDW Tester"', { cwd: tmpDir, stdio: 'ignore' });
+  execSync('git config user.email "tester@sdw.org"', { cwd: tmpDir, stdio: 'ignore' });
+  fs.mkdirSync(path.join(tmpDir, 'src'), { recursive: true });
+  fs.mkdirSync(path.join(tmpDir, 'tests'), { recursive: true });
+  fs.writeFileSync(path.join(tmpDir, 'package.json'), JSON.stringify({ name: 'affected-probe', version: '1.0.0' }, null, 2), 'utf8');
+  fs.writeFileSync(path.join(tmpDir, 'src', 'alpha.cjs'), 'module.exports = { alpha: () => 1 };\n', 'utf8');
+  fs.writeFileSync(path.join(tmpDir, 'src', 'beta.cjs'), 'const { alpha } = require(\'./alpha\');\nmodule.exports = { beta: () => alpha() + 1 };\n', 'utf8');
+  fs.writeFileSync(path.join(tmpDir, 'src', 'gamma.cjs'), 'module.exports = { gamma: () => 3 };\n', 'utf8');
+  fs.writeFileSync(path.join(tmpDir, 'src', 'lonely.cjs'), 'module.exports = { lonely: () => 9 };\n', 'utf8');
+  for (const n of ['alpha', 'beta', 'gamma']) {
+    fs.writeFileSync(path.join(tmpDir, 'tests', `${n}.test.cjs`), `require('../src/${n}.cjs');\n`, 'utf8');
+  }
+  execSync('git add -A', { cwd: tmpDir, stdio: 'ignore' });
+  execSync('git commit -m "baseline"', { cwd: tmpDir, stdio: 'ignore' });
+  return tmpDir;
+}
+
+function writeAffectedRecorder(repoRoot, markerPath) {
+  const rec = path.join(repoRoot, 'affected_recorder.cjs');
+  fs.writeFileSync(rec, 'const fs = require(\'fs\');\nfs.appendFileSync(' + JSON.stringify(markerPath) + ', process.argv.slice(2).join(\' \') + \'\\n\');\n', 'utf8');
+  execSync('git add -A', { cwd: repoRoot, stdio: 'ignore' });
+  execSync('git commit -m "add affected recorder"', { cwd: repoRoot, stdio: 'ignore' });
+  return rec;
+}
+
+function fullMarkerCommand(markerPath) {
+  return `node -e "require('fs').writeFileSync('${markerPath}', 'full')"`;
+}
+
+test('00152-AC1: Step 4 affected gate runs only selected tests and records selection manifest', () => {
+  const repoRoot = setupAffectedRepo();
+  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-affected-mark-'));
+  try {
+    const fullMarker = path.join(scratch, 'full.marker');
+    const affectedMarker = path.join(scratch, 'affected.marker');
+    const recorder = writeAffectedRecorder(repoRoot, affectedMarker);
+    fs.writeFileSync(path.join(repoRoot, 'src', 'alpha.cjs'), 'module.exports = { alpha: () => 2 };\n', 'utf8');
+
+    const config = {
+      enableTestingFeatures: true,
+      runAllTests: true,
+      verification: {
+        testCommand: fullMarkerCommand(fullMarker),
+        testScope: 'affected',
+        affectedTestCommand: `node ${JSON.stringify(recorder)} {files}`
+      }
+    };
+    const before = JSON.parse(JSON.stringify(config));
+    const res = sdwRun.runVerificationGates(repoRoot, config, { runAllTests: true });
+
+    assert.strictEqual(res.passed, true);
+    const tg = res.gates.test;
+    assert.strictEqual(tg.status, 'passed');
+    assert.strictEqual(tg.scope, 'affected');
+    assert.strictEqual(tg.fallbackReason, null);
+    assert.ok(Array.isArray(tg.selected));
+    assert.strictEqual(tg.total, 3);
+    assert.ok(tg.selected.length < tg.total, 'affected run must select a strict subset');
+    for (const s of tg.selected) {
+      assert.ok(typeof s.file === 'string' && s.file.length > 0, 'each selection needs a file');
+      assert.ok(typeof s.reason === 'string' && s.reason.length > 0, 'each selection needs a reason');
+    }
+    assert.ok(typeof tg.durationMs === 'number', 'execution duration must be recorded');
+    assert.ok(typeof tg.selectorMs === 'number', 'selector duration must be recorded');
+    assert.ok(fs.existsSync(affectedMarker), 'affected command must run');
+    const got = fs.readFileSync(affectedMarker, 'utf8');
+    assert.ok(got.includes('alpha.test.cjs'), 'selection must cover the changed file');
+    assert.ok(!got.includes('beta.test.cjs') && !got.includes('gamma.test.cjs'), 'selection must exclude untouched files');
+    assert.ok(!fs.existsSync(fullMarker), 'full suite must not run on a narrow delta');
+    assert.deepStrictEqual(config, before, 'gate inputs are read-only');
+  } finally {
+    fs.rmSync(repoRoot, { recursive: true, force: true });
+    fs.rmSync(scratch, { recursive: true, force: true });
+  }
+});
+
+test('00152-AC1: fix-attempt loop re-runs selection as the delta grows, with distinct errors per attempt', () => {
+  const repoRoot = setupAffectedRepo();
+  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-affected-retry-'));
+  try {
+    const log = path.join(scratch, 'affected.log');
+    const countFile = path.join(scratch, 'count');
+    const fullMarker = path.join(scratch, 'full.marker');
+    const prog = path.join(repoRoot, 'affected_flaky.cjs');
+    fs.writeFileSync(prog,
+      'const fs = require(\'fs\');\n' +
+      `const log = ${JSON.stringify(log)};\n` +
+      `const countFile = ${JSON.stringify(countFile)};\n` +
+      'let n = 0;\ntry { n = Number(fs.readFileSync(countFile, \'utf8\')) || 0; } catch (e) {}\n' +
+      'n += 1;\nfs.writeFileSync(countFile, String(n));\n' +
+      'fs.appendFileSync(log, \'attempt\' + n + \': \' + process.argv.slice(2).join(\' \') + \'\\n\');\n' +
+      'if (n < 3) { console.error(\'error-attempt-\' + n); process.exit(1); }\n', 'utf8');
+    execSync('git add -A', { cwd: repoRoot, stdio: 'ignore' });
+    execSync('git commit -m "add flaky affected runner"', { cwd: repoRoot, stdio: 'ignore' });
+    fs.writeFileSync(path.join(repoRoot, 'src', 'alpha.cjs'), 'module.exports = { alpha: () => 2 };\n', 'utf8');
+
+    const config = {
+      enableTestingFeatures: true,
+      runAllTests: true,
+      verification: {
+        testCommand: fullMarkerCommand(fullMarker),
+        testScope: 'affected',
+        affectedTestCommand: `node ${JSON.stringify(prog)} {files}`
+      }
+    };
+    const res = sdwRun.runVerificationGates(repoRoot, config, {
+      runAllTests: true,
+      testFixer: (root, attempt) => {
+        const target = attempt === 1 ? 'beta' : 'gamma';
+        const p = path.join(root, 'src', `${target}.cjs`);
+        fs.writeFileSync(p, `// fix ${attempt}\n` + fs.readFileSync(p, 'utf8'), 'utf8');
+      }
+    });
+
+    assert.strictEqual(res.passed, true, 'third attempt passes');
+    assert.strictEqual(res.gates.test.status, 'passed');
+    assert.ok(fs.existsSync(log), 'affected command must run on every attempt');
+    const lines = fs.readFileSync(log, 'utf8').trim().split('\n');
+    assert.strictEqual(lines.length, 3, 'selection must re-run per attempt, never cached');
+    assert.ok(lines[0].includes('alpha.test.cjs') && !lines[0].includes('beta.test.cjs'), 'attempt 1 covers only the initial delta');
+    assert.ok(lines[1].includes('alpha.test.cjs') && lines[1].includes('beta.test.cjs'), 'attempt 2 selection grows with the fix delta');
+    assert.ok(lines[2].includes('gamma.test.cjs'), 'attempt 3 selection grows again');
+    assert.ok(!fs.existsSync(fullMarker), 'no spurious widening to full across retries');
+  } finally {
+    fs.rmSync(repoRoot, { recursive: true, force: true });
+    fs.rmSync(scratch, { recursive: true, force: true });
+  }
+});
+
+test('00152-AC2: shared-delta change runs the full suite with exact fallbackReason shared-delta', () => {
+  const repoRoot = setupAffectedRepo();
+  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-affected-shared-'));
+  try {
+    const fullMarker = path.join(scratch, 'full.marker');
+    const affectedMarker = path.join(scratch, 'affected.marker');
+    const recorder = writeAffectedRecorder(repoRoot, affectedMarker);
+    const pkgPath = path.join(repoRoot, 'package.json');
+    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
+    pkg.version = '1.0.1';
+    fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2), 'utf8');
+
+    const config = {
+      enableTestingFeatures: true,
+      runAllTests: true,
+      verification: {
+        testCommand: fullMarkerCommand(fullMarker),
+        testScope: 'affected',
+        affectedTestCommand: `node ${JSON.stringify(recorder)} {files}`
+      }
+    };
+    const res = sdwRun.runVerificationGates(repoRoot, config, { runAllTests: true });
+
+    assert.strictEqual(res.passed, true);
+    assert.strictEqual(res.gates.test.status, 'passed');
+    assert.strictEqual(res.gates.test.fallbackReason, 'shared-delta');
+    assert.ok(fs.existsSync(fullMarker), 'shared delta must run the full suite');
+    assert.ok(!fs.existsSync(affectedMarker), 'affected command must not run on a shared delta');
+  } finally {
+    fs.rmSync(repoRoot, { recursive: true, force: true });
+    fs.rmSync(scratch, { recursive: true, force: true });
+  }
+});
+
+test('00152-AC3: unset affectedTestCommand runs the full suite with exact fallbackReason no-affected-command', () => {
+  const repoRoot = setupAffectedRepo();
+  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-affected-nocmd-'));
+  try {
+    const fullMarker = path.join(scratch, 'full.marker');
+    fs.writeFileSync(path.join(repoRoot, 'src', 'alpha.cjs'), 'module.exports = { alpha: () => 2 };\n', 'utf8');
+
+    const config = {
+      enableTestingFeatures: true,
+      runAllTests: true,
+      verification: {
+        testCommand: fullMarkerCommand(fullMarker),
+        testScope: 'affected'
+      }
+    };
+    const res = sdwRun.runVerificationGates(repoRoot, config, { runAllTests: true });
+
+    assert.strictEqual(res.passed, true);
+    assert.strictEqual(res.gates.test.status, 'passed');
+    assert.strictEqual(res.gates.test.fallbackReason, 'no-affected-command');
+    assert.ok(fs.existsSync(fullMarker), 'full suite must run when no affected command is configured');
+  } finally {
+    fs.rmSync(repoRoot, { recursive: true, force: true });
+    fs.rmSync(scratch, { recursive: true, force: true });
+  }
+});
+
+test('00152-AC1/AC2: selector direct mapping selects the changed test file and its covering tests', () => {
+  const selector = require('../skills/sdw-run/scripts/test_selection.cjs');
+  const repoRoot = setupAffectedRepo();
+  try {
+    const direct = selector.selectAffectedTests({ root: repoRoot, changed: ['src/alpha.cjs'] });
+    assert.strictEqual(direct.mode, 'affected');
+    assert.strictEqual(direct.fallbackReason, null);
+    assert.ok(direct.total >= 3);
+    const files = direct.selected.map(s => s.file);
+    assert.ok(files.some(f => f.includes('alpha.test.cjs')), 'direct basename coverage');
+    assert.ok(files.some(f => f.includes('beta.test.cjs')), 'transitive import closure (beta requires alpha)');
+    assert.ok(!files.some(f => f.includes('gamma.test.cjs')), 'untouched file excluded');
+    for (const s of direct.selected) {
+      assert.ok(typeof s.reason === 'string' && s.reason.length > 0);
+    }
+
+    const testFile = selector.selectAffectedTests({ root: repoRoot, changed: ['tests/gamma.test.cjs'] });
+    assert.strictEqual(testFile.mode, 'affected');
+    assert.ok(testFile.selected.some(s => s.file.includes('gamma.test.cjs')), 'changed test file selected via testPatterns');
+  } finally {
+    fs.rmSync(repoRoot, { recursive: true, force: true });
+  }
+});
+
+test('00152-AC2: selector widens to full with exact fallbackReason shared-delta on shared infrastructure', () => {
+  const selector = require('../skills/sdw-run/scripts/test_selection.cjs');
+  const repoRoot = setupAffectedRepo();
+  try {
+    const r = selector.selectAffectedTests({ root: repoRoot, changed: ['package.json'] });
+    assert.strictEqual(r.mode, 'full');
+    assert.strictEqual(r.fallbackReason, 'shared-delta');
+  } finally {
+    fs.rmSync(repoRoot, { recursive: true, force: true });
+  }
+});
+
+test('00152-AC2: selector widens to full with exact fallbackReason empty-selection when nothing covers the delta', () => {
+  const selector = require('../skills/sdw-run/scripts/test_selection.cjs');
+  const repoRoot = setupAffectedRepo();
+  try {
+    const r = selector.selectAffectedTests({ root: repoRoot, changed: ['src/lonely.cjs'] });
+    assert.strictEqual(r.mode, 'full');
+    assert.strictEqual(r.fallbackReason, 'empty-selection');
+  } finally {
+    fs.rmSync(repoRoot, { recursive: true, force: true });
+  }
+});
+
+test('00152-AC2: selector widens to full with exact fallbackReason selection-too-broad when most of the suite is covered', () => {
+  const selector = require('../skills/sdw-run/scripts/test_selection.cjs');
+  const repoRoot = setupAffectedRepo();
+  try {
+    const r = selector.selectAffectedTests({ root: repoRoot, changed: ['src/alpha.cjs', 'src/beta.cjs', 'src/gamma.cjs'] });
+    assert.strictEqual(r.mode, 'full');
+    assert.strictEqual(r.fallbackReason, 'selection-too-broad');
+  } finally {
+    fs.rmSync(repoRoot, { recursive: true, force: true });
+  }
+});
+
+test('00152-AC2: selector never throws and returns exact fallbackReason selector-error on git failure', () => {
+  const selector = require('../skills/sdw-run/scripts/test_selection.cjs');
+  const plainDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-selector-nogit-'));
+  try {
+    let r;
+    assert.doesNotThrow(() => {
+      r = selector.selectAffectedTests({ root: plainDir, changed: null });
+    }, 'selector must never throw');
+    assert.strictEqual(r.mode, 'full');
+    assert.strictEqual(r.fallbackReason, 'selector-error');
+    assert.ok(Array.isArray(r.selected));
+    assert.ok(typeof r.total === 'number');
+  } finally {
+    fs.rmSync(plainDir, { recursive: true, force: true });
+  }
+});
+
+// ---------------------------------------------------------------------------
+// 00152 affected-file test selection foundation (AC4: Step 8 exactly-once full)
+//
+// Contract pinned here (from spec 00152 step 4):
+// - The Step 8 ship gate runs the full suite exactly once under `runAllTests`,
+//   in both the internal (pre-PR branch) and delegated (sdw-ship-pr)
+//   configurations, regardless of `verification.testScope`.
+// - The same run still uses the affected scope at during-run gates, so the
+//   affected probe must fire while the full probe fires exactly once.
+// ---------------------------------------------------------------------------
+
+function setupStep8Repo() {
+  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-step8-test-'));
+  execSync('git init', { cwd: tmpDir, stdio: 'ignore' });
+  execSync('git config user.name "SDW Tester"', { cwd: tmpDir, stdio: 'ignore' });
+  execSync('git config user.email "tester@sdw.org"', { cwd: tmpDir, stdio: 'ignore' });
+  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-step8-mark-'));
+  const fullMarker = path.join(scratch, 'full.marker');
+  const affectedMarker = path.join(scratch, 'affected.marker');
+  fs.mkdirSync(path.join(tmpDir, 'src'), { recursive: true });
+  fs.mkdirSync(path.join(tmpDir, 'tests'), { recursive: true });
+  fs.writeFileSync(path.join(tmpDir, 'package.json'), JSON.stringify({ name: 'step8-probe', version: '1.0.0' }, null, 2), 'utf8');
+  fs.writeFileSync(path.join(tmpDir, 'src', 'alpha.cjs'), 'module.exports = { alpha: () => 1 };\n', 'utf8');
+  fs.writeFileSync(path.join(tmpDir, 'src', 'beta.cjs'), 'const { alpha } = require(\'./alpha\');\nmodule.exports = { beta: () => alpha() + 1 };\n', 'utf8');
+  fs.writeFileSync(path.join(tmpDir, 'src', 'gamma.cjs'), 'module.exports = { gamma: () => 3 };\n', 'utf8');
+  for (const n of ['alpha', 'beta', 'gamma']) {
+    fs.writeFileSync(path.join(tmpDir, 'tests', `${n}.test.cjs`), `require('../src/${n}.cjs');\n`, 'utf8');
+  }
+  fs.writeFileSync(path.join(tmpDir, 'impl.cjs'),
+    'const fs = require(\'fs\');\n' +
+    'const ev = { taskId: process.env.SDW_TASK_ID, acIds: [\'AC1\'], filesChanged: [\'src/alpha.cjs\'], summary: \'task done\' };\n' +
+    'fs.writeFileSync(process.env.SDW_EVIDENCE_FILE, JSON.stringify(ev));\n' +
+    'fs.appendFileSync(\'src/alpha.cjs\', \'// task implementation\\n\');\n', 'utf8');
+  const affectedProbe = path.join(tmpDir, 'affected_probe.cjs');
+  fs.writeFileSync(affectedProbe,
+    'const fs = require(\'fs\');\n' +
+    `fs.appendFileSync(${JSON.stringify(affectedMarker)}, 'affected ' + process.argv.slice(2).join(' ') + '\\n');\n`, 'utf8');
+
+  sdwConfig.cmdInit({ root: tmpDir, force: true });
+  fs.writeFileSync(path.join(tmpDir, '.gitignore'), '.sdw/state/*\n!.sdw/state/.gitkeep\n.sdw/worktrees/\n', 'utf8');
+
+  const cfgPath = path.join(tmpDir, '.sdw', 'config.json');
+  const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
+  cfg.implementation = { mode: 'command', segregateTests: false, command: 'node impl.cjs' };
+  cfg.requiredBuild = false;
+  cfg.runAllTests = true;
+  cfg.enableTestingFeatures = true;
+  cfg.pushDelivery = false;
+  cfg.scmProvider = 'none';
+  const fullMarkerFwd = fullMarker.replace(/\\/g, '/');
+  cfg.verification = {
+    ...(cfg.verification || {}),
+    testCommand: `node -e "require('fs').appendFileSync('${fullMarkerFwd}', 'full\\n')"`,
+    testScope: 'affected',
+    affectedTestCommand: `node ${JSON.stringify(affectedProbe)} {files}`
+  };
+  fs.writeFileSync(cfgPath, JSON.stringify(cfg, null, 2), 'utf8');
+
+  const specPath = createDummySpec(tmpDir, 'test-step8-ship');
+  execSync('git add -A', { cwd: tmpDir, stdio: 'ignore' });
+  execSync('git commit -m "baseline"', { cwd: tmpDir, stdio: 'ignore' });
+  return { tmpDir, scratch, fullMarker, affectedMarker, specPath };
+}
+
+function countMarkerLines(markerPath) {
+  if (!fs.existsSync(markerPath)) return 0;
+  const content = fs.readFileSync(markerPath, 'utf8').trim();
+  if (!content) return 0;
+  return content.split('\n').length;
+}
+
+test('00152-AC4: Step 8 internal branch runs the full suite exactly once with testScope affected', () => {
+  const { tmpDir, scratch, fullMarker, affectedMarker, specPath } = setupStep8Repo();
+  try {
+    const runId = `run-${Date.now()}-step8-internal`;
+    // A testFixer hook forces the internal pre-PR branch (never invoked: probes exit 0).
+    const res = sdwRun.cmdRun({
+      specPath,
+      root: tmpDir,
+      runId,
+      skipSecurity: true,
+      skipReview: true,
+      unattended: true,
+      minScore: 0,
+      testFixer: () => {}
+    });
+
+    assert.strictEqual(res, 0, 'delivery must succeed');
+    assert.strictEqual(countMarkerLines(fullMarker), 1, 'Step 8 internal gate must run the full suite exactly once');
+    assert.deepStrictEqual(fs.readFileSync(fullMarker, 'utf8').trim().split('\n'), ['full']);
+    assert.ok(countMarkerLines(affectedMarker) >= 1, 'during-run gates must still use the affected scope');
+    const affectedLines = fs.readFileSync(affectedMarker, 'utf8').trim().split('\n');
+    assert.ok(affectedLines.some(l => l.includes('alpha.test.cjs')), 'affected selection must cover the changed file');
+    assert.ok(affectedLines.every(l => !l.includes('gamma.test.cjs')), 'affected selection must exclude untouched files');
+  } finally {
+    fs.rmSync(tmpDir, { recursive: true, force: true });
+    fs.rmSync(scratch, { recursive: true, force: true });
+  }
+});
+
+test('00152-AC4: Step 8 delegated branch runs the full suite exactly once with testScope affected', () => {
+  const { tmpDir, scratch, fullMarker, affectedMarker, specPath } = setupStep8Repo();
+  try {
+    const runId = `run-${Date.now()}-step8-delegated`;
+    // No fixer hooks: Step 8 delegates to sdw-ship-pr as the single full gate.
+    const res = sdwRun.cmdRun({
+      specPath,
+      root: tmpDir,
+      runId,
+      skipSecurity: true,
+      skipReview: true,
+      unattended: true,
+      minScore: 0
+    });
+
+    assert.strictEqual(res, 0, 'delivery must succeed');
+    assert.strictEqual(countMarkerLines(fullMarker), 1, 'Step 8 delegated gate must run the full suite exactly once');
+    assert.deepStrictEqual(fs.readFileSync(fullMarker, 'utf8').trim().split('\n'), ['full']);
+    assert.ok(countMarkerLines(affectedMarker) >= 1, 'during-run gates must still use the affected scope');
+    const affectedLines = fs.readFileSync(affectedMarker, 'utf8').trim().split('\n');
+    assert.ok(affectedLines.some(l => l.includes('alpha.test.cjs')), 'affected selection must cover the changed file');
+    assert.ok(affectedLines.every(l => !l.includes('gamma.test.cjs')), 'affected selection must exclude untouched files');
+  } finally {
+    fs.rmSync(tmpDir, { recursive: true, force: true });
+    fs.rmSync(scratch, { recursive: true, force: true });
+  }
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
