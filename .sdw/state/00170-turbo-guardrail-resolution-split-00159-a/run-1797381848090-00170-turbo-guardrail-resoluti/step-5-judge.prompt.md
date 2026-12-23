# Conformance judge — 00170-turbo-guardrail-resolution-split-00159-a

You are an independent acceptance-criteria judge. Decide, for every criterion below, whether the provided diff satisfies it.

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Criticity: strict
A criterion passes only when the diff contains the behaviour the criterion demands, including its failure path.

## Acceptance criteria (4)
- AC1: The system shall resolve absent `turboGuardrailMaxAcs` and `turboGuardrailMaxTargetFiles` to 15 and 6, so batch `auto` and single-run `--turbo` keep today's behavior.
- AC2: When `turboGuardrailMaxAcs` and `turboGuardrailMaxTargetFiles` are configured, the system shall delegate batch `auto` items within the configured limits to turbo, fall back to full beyond them, and refuse unforced single-run `--turbo` beyond them with a remedy message naming the configured values.
- AC3: While a forced turbo path is active (`turboBatch: on`, batch `--turbo`, or `--turbo-forced`), the system shall bypass the guardrail and record the counts and configured limits as a bypassed warning.
- AC4: If a guardrail limit is not a non-negative integer, then the system shall fail `sdw-config check` and batch start with an error naming the offending key and delegate nothing.

## Code diff (11 file(s), 44425 byte(s))

### Touched files
- .sdw/config.json
- .sdw/config.schema.json
- skills/sdw-batch/scripts/batch_queue.cjs
- skills/sdw-config/references/config.schema.json
- skills/sdw-config/references/config_spec.md
- skills/sdw-config/scripts/sdw_config.cjs
- skills/sdw-run/scripts/sdw_run.cjs
- tests/sdw_batch_turbo.test.cjs
- tests/sdw_config.test.cjs
- tests/sdw_config_defaults.test.cjs
- tests/sdw_run_turbo.test.cjs

```diff
diff --git a/.sdw/config.json b/.sdw/config.json
index 28c2768..2e29888 100644
--- a/.sdw/config.json
+++ b/.sdw/config.json
@@ -42,6 +42,8 @@
   "securityChecksEnabled": true,
   "useWorktrees": false,
   "turboBatch": "auto",
+  "turboGuardrailMaxAcs": 15,
+  "turboGuardrailMaxTargetFiles": 6,
   "useFeatureBranches": true,
   "branching": {
     "strategy": "gitflow",
diff --git a/.sdw/config.schema.json b/.sdw/config.schema.json
index 3eea473..0726a3a 100644
--- a/.sdw/config.schema.json
+++ b/.sdw/config.schema.json
@@ -294,6 +294,18 @@
       "description": "sdw-batch turbo selection (spec 00142): auto runs small items on the sdw-run turbo short path, on forces turbo for every item, off (default when absent) keeps every item on the full path. A batch --turbo switch overrides this value for that batch.",
       "default": "off"
     },
+    "turboGuardrailMaxAcs": {
+      "type": "integer",
+      "minimum": 0,
+      "description": "Turbo size guardrail: maximum acceptance criteria for the sdw-run turbo short path, enforced by batch auto selection (sdw-batch) and the unforced single-run --turbo refusal (sdw-run). Absent or null resolves to 15; 0 is allowed and means no positive-AC specification fits.",
+      "default": 15
+    },
+    "turboGuardrailMaxTargetFiles": {
+      "type": "integer",
+      "minimum": 0,
+      "description": "Turbo size guardrail: maximum resolved target files for the sdw-run turbo short path, enforced by batch auto selection (sdw-batch) and the unforced single-run --turbo refusal (sdw-run). Absent or null resolves to 6; 0 is allowed and means no specification with a target file fits.",
+      "default": 6
+    },
     "useFeatureBranches": {
       "type": "boolean",
       "description": "Automatically create and activate an isolated feature branch derived from specification slug.",
diff --git a/skills/sdw-batch/scripts/batch_queue.cjs b/skills/sdw-batch/scripts/batch_queue.cjs
index 22b07c0..5626e19 100644
--- a/skills/sdw-batch/scripts/batch_queue.cjs
+++ b/skills/sdw-batch/scripts/batch_queue.cjs
@@ -27,8 +27,6 @@ const PAUSE_STATUS = {
 // is never allowed to queue more follow-ups.
 const FOLLOW_UP_POLICIES = ['queue', 'record', 'none'];
 const TURBO_BATCH_VALUES = ['auto', 'on', 'off'];
-const TURBO_AC_LIMIT = 15;
-const TURBO_FILE_LIMIT = 6;
 const DEFAULT_FOLLOW_UP_POLICY = 'queue';
 const QUEUED_SEVERITIES = ['critical', 'high'];
 
@@ -42,6 +40,21 @@ function say(options, message) {
   else console.log(message);
 }
 
+// Spec 00170: the turbo guardrail limits resolve through the one shared
+// resolver in sdw-config (absent keys keep the 15/6 defaults). No second
+// default literal lives here.
+let turboGuardrailResolver = null;
+function turboGuardrailLimitsOf(config) {
+  if (!turboGuardrailResolver) {
+    const sdwConfig = require('../../sdw-config/scripts/sdw_config.cjs');
+    if (!sdwConfig || typeof sdwConfig.resolveTurboGuardrailLimits !== 'function') {
+      throw new Error('sdw-config resolveTurboGuardrailLimits is unavailable; cannot resolve turbo guardrail limits');
+    }
+    turboGuardrailResolver = sdwConfig.resolveTurboGuardrailLimits;
+  }
+  return turboGuardrailResolver(config || {});
+}
+
 function loadConfig(targetRoot) {
   const root = targetRoot ? path.resolve(targetRoot) : process.cwd();
   const configFile = path.join(root, '.sdw', 'config.json');
@@ -65,6 +78,9 @@ function loadConfig(targetRoot) {
   if (turboBatchPresent && !TURBO_BATCH_VALUES.includes(raw.turboBatch)) {
     throw new Error(`invalid turboBatch "${raw.turboBatch}" in .sdw/config.json: expected one of auto, on, off`);
   }
+  // Spec 00170 AC4: validate the guardrail limits at batch start, before any
+  // delegation and regardless of turboBatch or a CLI --turbo switch.
+  const turboGuardrailLimits = turboGuardrailLimitsOf(raw);
   return {
     root,
     specsDir: expand(raw.specsDir, path.join(root, '.sdw', 'specs')),
@@ -74,7 +90,10 @@ function loadConfig(targetRoot) {
     branching: raw.branching && typeof raw.branching === 'object' && !Array.isArray(raw.branching) ? raw.branching : {},
     scmProvider: typeof raw.scmProvider === 'string' && raw.scmProvider.trim() ? raw.scmProvider.trim() : 'none',
     turboBatch: turboBatchPresent ? raw.turboBatch : 'off',
-    turboBatchPresent
+    turboBatchPresent,
+    turboGuardrailMaxAcs: turboGuardrailLimits.acLimit,
+    turboGuardrailMaxTargetFiles: turboGuardrailLimits.targetFileLimit,
+    turboGuardrailLimits
   };
 }
 
@@ -154,7 +173,8 @@ function resolveBatchTurboDecision({ config, manifest, item } = {}) {
   if (policy.turboCli) return { mode: 'turbo', basis: 'cli-forced', forced: true, ...counts };
   if (snapshot === 'on') return { mode: 'turbo', basis: 'config-on', forced: true, ...counts };
   if (snapshot === 'auto') {
-    const fits = acCount <= TURBO_AC_LIMIT && targetFileCount <= TURBO_FILE_LIMIT;
+    const limits = turboGuardrailLimitsOf(config);
+    const fits = acCount <= limits.acLimit && targetFileCount <= limits.targetFileLimit;
     return { mode: fits ? 'turbo' : 'full', basis: 'config-auto', forced: false, auto: true, ...counts };
   }
   if (present) return { mode: 'full', basis: 'config-off', forced: false, ...counts };
diff --git a/skills/sdw-config/references/config.schema.json b/skills/sdw-config/references/config.schema.json
index 3eea473..0726a3a 100644
--- a/skills/sdw-config/references/config.schema.json
+++ b/skills/sdw-config/references/config.schema.json
@@ -294,6 +294,18 @@
       "description": "sdw-batch turbo selection (spec 00142): auto runs small items on the sdw-run turbo short path, on forces turbo for every item, off (default when absent) keeps every item on the full path. A batch --turbo switch overrides this value for that batch.",
       "default": "off"
     },
+    "turboGuardrailMaxAcs": {
+      "type": "integer",
+      "minimum": 0,
+      "description": "Turbo size guardrail: maximum acceptance criteria for the sdw-run turbo short path, enforced by batch auto selection (sdw-batch) and the unforced single-run --turbo refusal (sdw-run). Absent or null resolves to 15; 0 is allowed and means no positive-AC specification fits.",
+      "default": 15
+    },
+    "turboGuardrailMaxTargetFiles": {
+      "type": "integer",
+      "minimum": 0,
+      "description": "Turbo size guardrail: maximum resolved target files for the sdw-run turbo short path, enforced by batch auto selection (sdw-batch) and the unforced single-run --turbo refusal (sdw-run). Absent or null resolves to 6; 0 is allowed and means no specification with a target file fits.",
+      "default": 6
+    },
     "useFeatureBranches": {
       "type": "boolean",
       "description": "Automatically create and activate an isolated feature branch derived from specification slug.",
diff --git a/skills/sdw-config/references/config_spec.md b/skills/sdw-config/references/config_spec.md
index cfbee1f..ed17a77 100644
--- a/skills/sdw-config/references/config_spec.md
+++ b/skills/sdw-config/references/config_spec.md
@@ -170,6 +170,18 @@ The configuration file `.sdw/config.json` conforms to `config.schema.json`:
       "description": "sdw-batch turbo selection (spec 00142): auto runs small items on the sdw-run turbo short path, on forces turbo for every item, off (default when absent) keeps every item on the full path. A batch --turbo switch overrides this value for that batch.",
       "default": "off"
     },
+    "turboGuardrailMaxAcs": {
+      "type": "integer",
+      "minimum": 0,
+      "description": "Turbo size guardrail: maximum acceptance criteria for the sdw-run turbo short path, enforced by batch auto selection (sdw-batch) and the unforced single-run --turbo refusal (sdw-run). Absent or null resolves to 15; 0 is allowed and means no positive-AC specification fits.",
+      "default": 15
+    },
+    "turboGuardrailMaxTargetFiles": {
+      "type": "integer",
+      "minimum": 0,
+      "description": "Turbo size guardrail: maximum resolved target files for the sdw-run turbo short path, enforced by batch auto selection (sdw-batch) and the unforced single-run --turbo refusal (sdw-run). Absent or null resolves to 6; 0 is allowed and means no specification with a target file fits.",
+      "default": 6
+    },
     "useFeatureBranches": {
       "type": "boolean",
       "description": "Automatically create and activate an isolated feature branch derived from specification slug.",
@@ -360,7 +372,9 @@ The configuration file `.sdw/config.json` conforms to `config.schema.json`:
 | `autoResolveGaps` | `boolean` | `true` | Whether to auto-apply recommended grilling defaults when non-interactive |
 | `securityChecksEnabled` | `boolean` | `false` | Enable pre-commit secrets and credentials leak scanning |
 | `useWorktrees` | `boolean` | `false` | Enable per-task isolated git worktrees for dispatched subagents under `.sdw/worktrees/{runId}/` |
-| `turboBatch` | `string` (`auto` \| `on` \| `off`) | `"off"` | sdw-batch turbo selection (spec 00142): `auto` runs small items (at most 15 ACs and 6 named target files) on the sdw-run turbo short path, `on` forces turbo for every item, `off` (and an absent key) keeps every item on the full path; a batch `--turbo` switch overrides this value |
+| `turboBatch` | `string` (`auto` \| `on` \| `off`) | `"off"` | sdw-batch turbo selection (spec 00142): `auto` runs small items (within the `turboGuardrailMaxAcs` / `turboGuardrailMaxTargetFiles` limits, default 15 ACs and 6 named target files) on the sdw-run turbo short path, `on` forces turbo for every item, `off` (and an absent key) keeps every item on the full path; a batch `--turbo` switch overrides this value |
+| `turboGuardrailMaxAcs` | `integer` (non-negative) | `15` | Turbo size guardrail AC limit, enforced by batch `auto` selection and unforced single-run `--turbo`; absent or `null` resolves to 15, `0` allows no positive-AC spec |
+| `turboGuardrailMaxTargetFiles` | `integer` (non-negative) | `6` | Turbo size guardrail target-file limit, enforced by batch `auto` selection and unforced single-run `--turbo`; absent or `null` resolves to 6, `0` allows no spec with a target file |
 | `useFeatureBranches` | `boolean` | `false` | Automatically create and activate an isolated feature branch derived from specification slug |
 | `branching.strategy` | `string` | `"trunk"` | Branch preset: `trunk`, `github`, `develop`, `gitflow`, or `gitlab` (see §2.4) |
 | `branching.featurePrefix` | `string` | `"feature/"` | Prefix for the feature branch name: `{branching.featurePrefix}{specSlug}` |
@@ -421,6 +435,8 @@ The configuration file `.sdw/config.json` conforms to `config.schema.json`:
   "securityChecksEnabled": false,
   "useWorktrees": false,
   "turboBatch": "off",
+  "turboGuardrailMaxAcs": 15,
+  "turboGuardrailMaxTargetFiles": 6,
   "useFeatureBranches": false,
   "branching": {
     "strategy": "trunk",
diff --git a/skills/sdw-config/scripts/sdw_config.cjs b/skills/sdw-config/scripts/sdw_config.cjs
index 2f88ddf..9291570 100644
--- a/skills/sdw-config/scripts/sdw_config.cjs
+++ b/skills/sdw-config/scripts/sdw_config.cjs
@@ -534,6 +534,8 @@ const DEFAULT_CONFIG = {
   securityChecksEnabled: false,
   useWorktrees: false,
   turboBatch: 'off',
+  turboGuardrailMaxAcs: 15,
+  turboGuardrailMaxTargetFiles: 6,
   useFeatureBranches: false,
   branching: {
     strategy: 'trunk',
@@ -807,6 +809,18 @@ const DEFAULT_SCHEMA = {
       "description": "sdw-batch turbo selection (spec 00142): auto runs small items on the sdw-run turbo short path, on forces turbo for every item, off (default when absent) keeps every item on the full path. A batch --turbo switch overrides this value for that batch.",
       "default": "off"
     },
+    "turboGuardrailMaxAcs": {
+      "type": "integer",
+      "minimum": 0,
+      "description": "Turbo size guardrail: maximum acceptance criteria for the sdw-run turbo short path, enforced by batch auto selection (sdw-batch) and the unforced single-run --turbo refusal (sdw-run). Absent or null resolves to 15; 0 is allowed and means no positive-AC specification fits.",
+      "default": 15
+    },
+    "turboGuardrailMaxTargetFiles": {
+      "type": "integer",
+      "minimum": 0,
+      "description": "Turbo size guardrail: maximum resolved target files for the sdw-run turbo short path, enforced by batch auto selection (sdw-batch) and the unforced single-run --turbo refusal (sdw-run). Absent or null resolves to 6; 0 is allowed and means no specification with a target file fits.",
+      "default": 6
+    },
     "useFeatureBranches": {
       "type": "boolean",
       "description": "Automatically create and activate an isolated feature branch derived from specification slug.",
@@ -1297,6 +1311,40 @@ function constitutionPathEscapes(value) {
   return false;
 }
 
+// Spec 00170: the single resolution path for the turbo size guardrail limits.
+// Absent or null keys fall back to DEFAULT_CONFIG (15 ACs / 6 target files);
+// present values must be non-negative integers (0 is allowed and fits nothing
+// positive). Throws naming the offending key so batch start and sdw-run fail
+// closed instead of silently widening or narrowing the guardrail.
+function resolveTurboGuardrailLimits(config) {
+  const source = config && typeof config === 'object' && !Array.isArray(config) ? config : {};
+  const nested = source.turboGuardrailLimits && typeof source.turboGuardrailLimits === 'object' && !Array.isArray(source.turboGuardrailLimits)
+    ? source.turboGuardrailLimits
+    : {};
+  const pick = (key, nestedKey) => {
+    let value;
+    if (Object.prototype.hasOwnProperty.call(source, key) && source[key] !== null && source[key] !== undefined) {
+      value = source[key];
+    } else if (Object.prototype.hasOwnProperty.call(nested, nestedKey) && nested[nestedKey] !== null && nested[nestedKey] !== undefined) {
+      value = nested[nestedKey];
+    } else if (Object.prototype.hasOwnProperty.call(nested, key) && nested[key] !== null && nested[key] !== undefined) {
+      value = nested[key];
+    } else if (Object.prototype.hasOwnProperty.call(source, nestedKey) && source[nestedKey] !== null && source[nestedKey] !== undefined) {
+      value = source[nestedKey];
+    } else {
+      return DEFAULT_CONFIG[key];
+    }
+    if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
+      throw new Error(`invalid ${key} ${JSON.stringify(value)} in .sdw/config.json: expected a non-negative integer`);
+    }
+    return value;
+  };
+  return {
+    acLimit: pick('turboGuardrailMaxAcs', 'acLimit'),
+    targetFileLimit: pick('turboGuardrailMaxTargetFiles', 'targetFileLimit')
+  };
+}
+
 function validateConfigSchema(config, projectRoot) {
   const errors = [];
   if (!config || typeof config !== 'object' || Array.isArray(config)) {
@@ -1463,6 +1511,17 @@ function validateConfigSchema(config, projectRoot) {
     }
   }
 
+  // turboGuardrailMaxAcs / turboGuardrailMaxTargetFiles (spec 00170):
+  // non-negative integers; absent or null resolves through the shared resolver.
+  for (const key of ['turboGuardrailMaxAcs', 'turboGuardrailMaxTargetFiles']) {
+    if (key in config && config[key] !== null && config[key] !== undefined) {
+      const value = config[key];
+      if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
+        errors.push(`Property "${key}" must be a non-negative integer (got ${JSON.stringify(value)}).`);
+      }
+    }
+  }
+
   // useFeatureBranches
   if ('useFeatureBranches' in config) {
     if (typeof config.useFeatureBranches !== 'boolean') {
@@ -1874,6 +1933,11 @@ function loadConfig(targetRoot, options = {}) {
       ...((rawConfig && rawConfig.constitution && typeof rawConfig.constitution === 'object' && !Array.isArray(rawConfig.constitution)) ? rawConfig.constitution : {})
     }
   };
+  // Spec 00170: a null guardrail limit reads as absent (resolver semantics),
+  // so it must not override the DEFAULT_CONFIG values merged above.
+  for (const key of ['turboGuardrailMaxAcs', 'turboGuardrailMaxTargetFiles']) {
+    if (merged[key] === null || merged[key] === undefined) merged[key] = DEFAULT_CONFIG[key];
+  }
   const resolved = {};
 
   for (const [key, value] of Object.entries(merged)) {
@@ -3089,6 +3153,7 @@ module.exports = {
   rankAutoloadCandidates,
   loadConfig,
   validateConfigSchema,
+  resolveTurboGuardrailLimits,
   resolveBranching,
   resolveSkillsRoot,
   resolveLlmConfig,
diff --git a/skills/sdw-run/scripts/sdw_run.cjs b/skills/sdw-run/scripts/sdw_run.cjs
index 6a4c2c8..d47e9fb 100644
--- a/skills/sdw-run/scripts/sdw_run.cjs
+++ b/skills/sdw-run/scripts/sdw_run.cjs
@@ -627,8 +627,6 @@ function hasPendingShipDelivery(state) {
 // in the run state (state.blockedGate), a field the parent can read back.
 // Every gate-failure return path below records the gate before returning, and
 // all of those paths return before Step 8, so no ship or merge is attempted.
-const TURBO_AC_LIMIT = 15;
-const TURBO_FILE_LIMIT = 6;
 const TURBO_DISCLOSURE = 'Turbo delivery: judge scoring (Step 5) and local code review (Step 7) were skipped by explicit user choice; review is delegated to CI. A Step 8 loop converging with zero review threads is not a passed review.';
 
 function runModeOf(state) {
@@ -710,9 +708,27 @@ function formatVerificationSummary(summary) {
   return `Verification: ${scopeText}; --full-tests: ${summary.fullTests}${summary.fallbackReason ? `; fallbackReason: ${summary.fallbackReason}` : ''}`;
 }
 
-function turboGuardrailVerdict(acCount, targetFileCount) {
-  const pass = acCount <= TURBO_AC_LIMIT && targetFileCount <= TURBO_FILE_LIMIT;
-  return { pass, acCount, targetFileCount, acLimit: TURBO_AC_LIMIT, targetFileLimit: TURBO_FILE_LIMIT };
+// Spec 00170: turbo guardrail limits come from the one shared resolver in
+// sdw-config; no second default literal lives here. Accepts a config object
+// (flat turboGuardrailMaxAcs / turboGuardrailMaxTargetFiles keys), a resolved
+// limits object ({ acLimit, targetFileLimit }), or nothing (defaults).
+function turboGuardrailLimitsOf(config, targetRoot, options) {
+  let helper = null;
+  try {
+    helper = targetRoot ? getSdwConfigHelper(targetRoot, options || {}) : require('../../sdw-config/scripts/sdw_config.cjs');
+  } catch (e) {
+    if (e && /turboGuardrail/.test(String(e.message || ''))) throw e;
+  }
+  if (helper && typeof helper.resolveTurboGuardrailLimits === 'function') {
+    return helper.resolveTurboGuardrailLimits(config || {});
+  }
+  throw new Error('sdw-config resolveTurboGuardrailLimits is unavailable; cannot resolve turbo guardrail limits');
+}
+
+function turboGuardrailVerdict(acCount, targetFileCount, limitsOrConfig) {
+  const limits = turboGuardrailLimitsOf(limitsOrConfig);
+  const pass = acCount <= limits.acLimit && targetFileCount <= limits.targetFileLimit;
+  return { pass, acCount, targetFileCount, acLimit: limits.acLimit, targetFileLimit: limits.targetFileLimit };
 }
 
 function failedDeliveryGates(gates) {
@@ -1121,6 +1137,10 @@ function loadProjectConfig(targetRoot, options = {}) {
       autoResolveGaps: false,
       securityChecksEnabled: false,
       useWorktrees: false,
+      // Degraded-branch mirror of DEFAULT_CONFIG only (spec 00170): the
+      // shared resolver in sdw-config remains the authority when it loads.
+      turboGuardrailMaxAcs: 15,
+      turboGuardrailMaxTargetFiles: 6,
       useFeatureBranches: false,
       scmProvider: 'none',
       ...resolved,
@@ -1283,12 +1303,13 @@ function printRunDryRunPlan(context) {
       turboAcCount = null;
     }
   }
+  const turboLimits = turbo ? turboGuardrailLimitsOf(config, targetRoot, options) : null;
   const turboPlan = turbo ? {
     mode: 'turbo',
     acCount: turboAcCount,
-    acLimit: TURBO_AC_LIMIT,
-    targetFileLimit: TURBO_FILE_LIMIT,
-    preliminaryGuardrail: turboAcCount !== null && turboAcCount > TURBO_AC_LIMIT ? 'refuse' : 'pass',
+    acLimit: turboLimits.acLimit,
+    targetFileLimit: turboLimits.targetFileLimit,
+    preliminaryGuardrail: turboAcCount !== null && turboAcCount > turboLimits.acLimit ? 'refuse' : 'pass',
     preliminaryBasis: 'acceptance-criterion count only; the target-file count is evaluated at Step 3 after Step 2 resolution'
   } : null;
   const steps = turbo ? [
@@ -1360,7 +1381,7 @@ function printRunDryRunPlan(context) {
   console.log(`[sdw-run dry-run] Steps: ${steps.join(' -> ')}`);
   if (turboPlan) {
     console.log('[sdw-run dry-run] Mode: turbo (Steps 3, 5, and 7 skipped; Step 8 retained).');
-    console.log(`[sdw-run dry-run] Turbo guardrail (preliminary): ${turboPlan.acCount} acceptance criteria (limit ${TURBO_AC_LIMIT}) -> ${turboPlan.preliminaryGuardrail}; target-file count evaluated at Step 3.`);
+    console.log(`[sdw-run dry-run] Turbo guardrail (preliminary): ${turboPlan.acCount} acceptance criteria (limit ${turboPlan.acLimit}) -> ${turboPlan.preliminaryGuardrail}; target-file count evaluated at Step 3.`);
   }
   console.log('[sdw-run dry-run] No steps executed (--dry-run).');
   return 0;
@@ -2006,15 +2027,15 @@ function cmdRun(options) {
   if (turboMode && startStep <= 3 && state.steps[3].status !== 'completed' && state.steps[3].status !== 'skipped') {
     const turboAcs = dagPlanner.parseAcceptanceCriteria(effectiveSpecContent);
     const turboTargetFiles = dagPlanner.resolveDeclaredTargetFiles(effectiveSpecContent, { slug: specSlug, blueprint, targetRoot });
-    const verdict = turboGuardrailVerdict(turboAcs.length, turboTargetFiles.length);
+    const verdict = turboGuardrailVerdict(turboAcs.length, turboTargetFiles.length, turboGuardrailLimitsOf(config, targetRoot, options));
     if (!verdict.pass && !turboForced && turboAuto) {
       state.mode = 'full';
       state.turboFallback = { acCount: turboAcs.length, targetFileCount: turboTargetFiles.length, basis: 'auto-fallback', at: new Date().toISOString() };
       state = stateManager.saveRunState(targetRoot, state);
       turboMode = false;
-      console.log(`[Step 3: DAG Generation] Turbo batch-auto item exceeds the size guardrail (ACs ${turboAcs.length}/${TURBO_AC_LIMIT}, target files ${turboTargetFiles.length}/${TURBO_FILE_LIMIT}); falling back to the full path.`);
+      console.log(`[Step 3: DAG Generation] Turbo batch-auto item exceeds the size guardrail (ACs ${turboAcs.length}/${verdict.acLimit}, target files ${turboTargetFiles.length}/${verdict.targetFileLimit}); falling back to the full path.`);
     } else if (!verdict.pass && !turboForced) {
-      const message = `Turbo refused: specification has ${turboAcs.length} acceptance criteria (limit ${TURBO_AC_LIMIT}) and ${turboTargetFiles.length} resolved target files (limit ${TURBO_FILE_LIMIT}). Remedy: start a new full run without --turbo (--new-run) or split the specification.`;
+      const message = `Turbo refused: specification has ${turboAcs.length} acceptance criteria (limit ${verdict.acLimit}) and ${turboTargetFiles.length} resolved target files (limit ${verdict.targetFileLimit}). Remedy: start a new full run without --turbo (--new-run) or split the specification.`;
       console.error(`[Step 3: DAG Generation] ${message}`);
       state = stateManager.updateStepState(targetRoot, state.runId, 3, 'failed', { turboIneligible: true, reason: 'turbo', acCount: turboAcs.length, targetFileCount: turboTargetFiles.length, targetFiles: turboTargetFiles, error: message });
       state.status = 'failed';
@@ -2024,7 +2045,7 @@ function cmdRun(options) {
     } else {
       const guardrail = verdict.pass ? 'pass' : 'bypassed';
       if (!verdict.pass) {
-        console.log(`[Step 3: DAG Generation] Turbo forced: guardrail exceeded (ACs ${turboAcs.length}/${TURBO_AC_LIMIT}, target files ${turboTargetFiles.length}/${TURBO_FILE_LIMIT}); counts recorded as a bypassed warning.`);
+        console.log(`[Step 3: DAG Generation] Turbo forced: guardrail exceeded (ACs ${turboAcs.length}/${verdict.acLimit}, target files ${turboTargetFiles.length}/${verdict.targetFileLimit}); counts recorded as a bypassed warning.`);
       }
       const syntheticTask = {
         id: 'task-turbo',
@@ -2057,7 +2078,7 @@ function cmdRun(options) {
         targetFileCount: turboTargetFiles.length,
         targetFiles: turboTargetFiles,
         guardrail,
-        ...(guardrail === 'bypassed' ? { bypassedWarning: `forced turbo bypassed the size guardrail (ACs ${turboAcs.length}/${TURBO_AC_LIMIT}, target files ${turboTargetFiles.length}/${TURBO_FILE_LIMIT})` } : {}),
+        ...(guardrail === 'bypassed' ? { bypassedWarning: `forced turbo bypassed the size guardrail (ACs ${turboAcs.length}/${verdict.acLimit}, target files ${turboTargetFiles.length}/${verdict.targetFileLimit})` } : {}),
         tasks: dagPlan.tasks,
         totalTasks: 1
       });
@@ -6130,7 +6151,5 @@ module.exports = {
   runModeOf,
   isTurboRun,
   turboGuardrailVerdict,
-  TURBO_AC_LIMIT,
-  TURBO_FILE_LIMIT,
   TURBO_DISCLOSURE
 };
diff --git a/tests/sdw_batch_turbo.test.cjs b/tests/sdw_batch_turbo.test.cjs
index e0aeec5..0e2ea0e 100644
--- a/tests/sdw_batch_turbo.test.cjs
+++ b/tests/sdw_batch_turbo.test.cjs
@@ -238,3 +238,137 @@ test('invalid turboBatch value fails batch start naming the key and allowed valu
     fs.rmSync(root, { recursive: true, force: true });
   }
 });
+
+// ---------------------------------------------------------------------------
+// 00170-turbo-guardrail-resolution-split-00159-a (AC1-AC4). TDD-red: the batch
+// config reader still uses the hardcoded 15/6 constants and never validates the
+// new keys, so the configured-limit and invalid-limit cases below fail today.
+// ---------------------------------------------------------------------------
+
+test('00170 AC1: absent guardrail keys keep the 15/6 auto boundary', () => {
+  const root = setupRoot();
+  try {
+    writeConfig(root, { turboBatch: 'auto' });
+    const atLimit = writeSpec(root, '00001-at-limit.md', '00001-at-limit', 15);
+    const pastLimit = writeSpec(root, '00002-past-limit.md', '00002-past-limit', 16);
+    const decide = (spec) => queue.resolveBatchTurboDecision({
+      config: queue.loadConfig(root),
+      manifest: { policy: { turboBatch: 'auto', turboBatchPresent: true } },
+      item: { spec: path.relative(root, spec) }
+    });
+    assert.equal(decide(atLimit).mode, 'turbo', '15 ACs still fit the absent-key default');
+    assert.equal(decide(pastLimit).mode, 'full', '16 ACs still exceed the absent-key default');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('00170 AC2: configured guardrail limits drive batch auto selection (16 ACs turbo, 21 ACs full)', () => {
+  const root = setupRoot();
+  try {
+    writeConfig(root, { turboBatch: 'auto', turboGuardrailMaxAcs: 20, turboGuardrailMaxTargetFiles: 4 });
+    const within = writeSpec(root, '00001-within.md', '00001-within', 16);
+    const beyond = writeSpec(root, '00002-beyond.md', '00002-beyond', 21);
+    const calls = [];
+    const code = queue.runBatch([within, beyond], {
+      root,
+      noSync: true,
+      _invoke: ({ runId, turboDecision }) => {
+        calls.push(turboDecision);
+        writeRunnerState(root, runId);
+        return 0;
+      }
+    });
+    assert.equal(code, 0);
+    assert.equal(calls.length, 2);
+    assert.equal(calls[0].mode, 'turbo', '16 ACs fit the configured 20 AC limit');
+    assert.equal(calls[0].basis, 'config-auto');
+    assert.equal(calls[1].mode, 'full', '21 ACs exceed the configured 20 AC limit');
+    assert.equal(calls[1].basis, 'config-auto');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('00170 AC3: forced batch paths bypass the configured guardrail and stay forced', () => {
+  for (const scenario of [
+    { name: 'turboBatch on', config: { turboBatch: 'on', turboGuardrailMaxAcs: 20, turboGuardrailMaxTargetFiles: 4 }, cli: false, basis: 'config-on' },
+    { name: 'batch --turbo', config: { turboBatch: 'off', turboGuardrailMaxAcs: 20, turboGuardrailMaxTargetFiles: 4 }, cli: true, basis: 'cli-forced' }
+  ]) {
+    const root = setupRoot();
+    try {
+      writeConfig(root, scenario.config);
+      const big = writeSpec(root, '00001-big.md', '00001-big', 21);
+      const calls = [];
+      const code = queue.runBatch([big], {
+        root,
+        noSync: true,
+        turbo: scenario.cli,
+        _invoke: ({ runId, turboDecision }) => {
+          calls.push(turboDecision);
+          writeRunnerState(root, runId);
+          return 0;
+        }
+      });
+      assert.equal(code, 0, `${scenario.name} still delegates`);
+      assert.equal(calls[0].mode, 'turbo', `${scenario.name} bypasses the configured guardrail`);
+      assert.equal(calls[0].basis, scenario.basis);
+      assert.equal(calls[0].forced, true);
+    } finally {
+      fs.rmSync(root, { recursive: true, force: true });
+    }
+  }
+});
+
+test('00170 AC4: an invalid guardrail limit fails batch start naming the key and delegates nothing', () => {
+  const cases = [
+    ['turboGuardrailMaxAcs', -1],
+    ['turboGuardrailMaxAcs', 1.5],
+    ['turboGuardrailMaxAcs', '15'],
+    ['turboGuardrailMaxTargetFiles', -1],
+    ['turboGuardrailMaxTargetFiles', 1.5],
+    ['turboGuardrailMaxTargetFiles', '15']
+  ];
+  for (const [key, value] of cases) {
+    const root = setupRoot();
+    try {
+      writeConfig(root, { turboBatch: 'auto', [key]: value });
+      const spec = writeSpec(root, '00001-small.md', '00001-small', 2);
+      let delegated = false;
+      assert.throws(
+        () => queue.runBatch([spec], {
+          root,
+          noSync: true,
+          _invoke: () => { delegated = true; return 0; }
+        }),
+        new RegExp(key),
+        `batch start rejects ${key}=${JSON.stringify(value)} naming the key`
+      );
+      assert.equal(delegated, false, 'nothing is delegated on invalid config');
+    } finally {
+      fs.rmSync(root, { recursive: true, force: true });
+    }
+  }
+});
+
+test('00170 AC4 negative: an invalid limit plus batch --turbo still fails closed naming the key', () => {
+  const root = setupRoot();
+  try {
+    writeConfig(root, { turboBatch: 'auto', turboGuardrailMaxTargetFiles: -1 });
+    const spec = writeSpec(root, '00001-small.md', '00001-small', 2);
+    let delegated = false;
+    assert.throws(
+      () => queue.runBatch([spec], {
+        root,
+        noSync: true,
+        turbo: true,
+        _invoke: () => { delegated = true; return 0; }
+      }),
+      /turboGuardrailMaxTargetFiles/,
+      'the forced switch does not bypass config validation'
+    );
+    assert.equal(delegated, false);
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
diff --git a/tests/sdw_config.test.cjs b/tests/sdw_config.test.cjs
index b4b1820..3a6443e 100644
--- a/tests/sdw_config.test.cjs
+++ b/tests/sdw_config.test.cjs
@@ -2403,6 +2403,109 @@ test('00165 AC2: sdw-config check accepts retro.candidateMode without any schema
   }
 });
 
+// ---------------------------------------------------------------------------
+// 00170-turbo-guardrail-resolution-split-00159-a (split-a of parent 00159).
+// TDD-red: the two limit keys, the shared resolver, and their validation do
+// not exist yet, so every test below fails until the implementation lands.
+// Contract pinned for the implementer:
+//   resolveTurboGuardrailLimits(config) -> { acLimit, targetFileLimit }
+//   DEFAULT_CONFIG seeds turboGuardrailMaxAcs 15 / turboGuardrailMaxTargetFiles 6
+//   validateConfigSchema rejects -1, 1.5, "15" naming the offending key.
+// ---------------------------------------------------------------------------
+
+test('00170 AC1: resolveTurboGuardrailLimits falls back to exactly 15/6 for absent and null keys', () => {
+  assert.equal(typeof sdwConfig.resolveTurboGuardrailLimits, 'function',
+    'sdw-config exports one shared turbo guardrail resolver');
+  assert.deepEqual(sdwConfig.resolveTurboGuardrailLimits({}), { acLimit: 15, targetFileLimit: 6 });
+  assert.deepEqual(
+    sdwConfig.resolveTurboGuardrailLimits({ turboGuardrailMaxAcs: null, turboGuardrailMaxTargetFiles: null }),
+    { acLimit: 15, targetFileLimit: 6 },
+    'null keys fall back exactly like absent keys'
+  );
+});
+
+test('00170 AC1: resolver defaults equal DEFAULT_CONFIG values so the degraded-path mirror cannot drift', () => {
+  assert.equal(sdwConfig.DEFAULT_CONFIG.turboGuardrailMaxAcs, 15, 'DEFAULT_CONFIG seeds exactly 15');
+  assert.equal(sdwConfig.DEFAULT_CONFIG.turboGuardrailMaxTargetFiles, 6, 'DEFAULT_CONFIG seeds exactly 6');
+  assert.deepEqual(
+    sdwConfig.resolveTurboGuardrailLimits({}),
+    {
+      acLimit: sdwConfig.DEFAULT_CONFIG.turboGuardrailMaxAcs,
+      targetFileLimit: sdwConfig.DEFAULT_CONFIG.turboGuardrailMaxTargetFiles
+    },
+    'the resolver default is the DEFAULT_CONFIG authority, never a second literal'
+  );
+});
+
+test('00170 AC1: loadConfig resolves absent guardrail keys to exactly 15/6 (legacy config)', () => {
+  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00170-legacy-limits-'));
+  try {
+    assert.equal(sdwConfig.cmdInit({ root: tmpDir }), 0, 'cmdInit succeeds');
+    const cfgPath = path.join(tmpDir, '.sdw', 'config.json');
+    const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
+    delete cfg.turboGuardrailMaxAcs;
+    delete cfg.turboGuardrailMaxTargetFiles;
+    fs.writeFileSync(cfgPath, JSON.stringify(cfg, null, 2), 'utf8');
+
+    const loaded = sdwConfig.loadConfig(tmpDir);
+    assert.equal(loaded.turboGuardrailMaxAcs, 15, 'an absent turboGuardrailMaxAcs resolves to exactly 15');
+    assert.equal(loaded.turboGuardrailMaxTargetFiles, 6, 'an absent turboGuardrailMaxTargetFiles resolves to exactly 6');
+  } finally {
+    fs.rmSync(tmpDir, { recursive: true, force: true });
+  }
+});
+
+test('00170 AC2: resolveTurboGuardrailLimits honors configured limits', () => {
+  assert.deepEqual(
+    sdwConfig.resolveTurboGuardrailLimits({ turboGuardrailMaxAcs: 20, turboGuardrailMaxTargetFiles: 4 }),
+    { acLimit: 20, targetFileLimit: 4 },
+    'configured values win over the defaults'
+  );
+});
+
+test('00170 AC4: validateConfigSchema rejects invalid guardrail limits naming the offending key', () => {
+  for (const key of ['turboGuardrailMaxAcs', 'turboGuardrailMaxTargetFiles']) {
+    for (const value of [-1, 1.5, '15']) {
+      const result = sdwConfig.validateConfigSchema({ specsDir: '.sdw/specs', [key]: value });
+      assert.equal(result.valid, false, `${key}=${JSON.stringify(value)} is rejected`);
+      assert.ok(result.errors.some((e) => e.includes(key)), `rejection of ${key}=${JSON.stringify(value)} names the key`);
+    }
+    const valid = sdwConfig.validateConfigSchema({ specsDir: '.sdw/specs', [key]: 9 });
+    assert.equal(valid.valid, true, `a non-negative integer ${key} is valid`);
+  }
+});
+
+test('00170 AC4: the shared resolver throws naming the offending guardrail key', () => {
+  for (const key of ['turboGuardrailMaxAcs', 'turboGuardrailMaxTargetFiles']) {
+    for (const value of [-1, 1.5, '15']) {
+      assert.throws(
+        () => sdwConfig.resolveTurboGuardrailLimits({ [key]: value }),
+        new RegExp(key),
+        `the resolver names ${key} for ${JSON.stringify(value)}`
+      );
+    }
+  }
+});
+
+test('00170 AC4: sdw-config check fails naming the offending key and leaves the config untouched', () => {
+  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00170-check-limits-'));
+  try {
+    assert.equal(sdwConfig.cmdInit({ root: tmpDir }), 0, 'cmdInit succeeds');
+    const cfgPath = path.join(tmpDir, '.sdw', 'config.json');
+    const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
+    cfg.turboGuardrailMaxAcs = -1;
+    fs.writeFileSync(cfgPath, JSON.stringify(cfg, null, 2), 'utf8');
+    const before = fs.readFileSync(cfgPath);
+
+    const result = checkJson00165(tmpDir);
+    assert.notEqual(result.code, 0, 'check exits non-zero on a negative guardrail limit');
+    assert.match(`${result.stdout}${result.stderr}`, /turboGuardrailMaxAcs/, 'the error names the offending key');
+    assert.equal(fs.readFileSync(cfgPath).toString(), before.toString(), 'check never rewrites the config');
+  } finally {
+    fs.rmSync(tmpDir, { recursive: true, force: true });
+  }
+});
+
 
 
 
diff --git a/tests/sdw_config_defaults.test.cjs b/tests/sdw_config_defaults.test.cjs
index 47c812b..072ccd4 100644
--- a/tests/sdw_config_defaults.test.cjs
+++ b/tests/sdw_config_defaults.test.cjs
@@ -360,3 +360,57 @@ test('00165 AC3 negative: sync fails closed on an invalid published schema witho
   assert.equal(fs.readFileSync(configPath(root)).toString(), before.toString(),
     'config.json stays byte-identical after a failed sync');
 });
+
+// ---------------------------------------------------------------------------
+// 00170-turbo-guardrail-resolution-split-00159-a: AC1 pins the new guardrail
+// defaults across the embedded schema and both published schema copies, plus
+// init/sync materialization. TDD-red until those schema entries land.
+// ---------------------------------------------------------------------------
+
+test('00170 AC1: embedded and both published schemas declare guardrail defaults 15/6 as non-negative integers', () => {
+  const sdwConfig = require('../skills/sdw-config/scripts/sdw_config.cjs');
+  const repoRoot = path.resolve(__dirname, '..');
+  const copies = [
+    ['DEFAULT_SCHEMA', sdwConfig.DEFAULT_SCHEMA],
+    ['.sdw/config.schema.json', readJson(path.join(repoRoot, '.sdw', 'config.schema.json'))],
+    ['skills/sdw-config/references/config.schema.json',
+      readJson(path.join(repoRoot, 'skills', 'sdw-config', 'references', 'config.schema.json'))]
+  ];
+  const expected = [
+    ['turboGuardrailMaxAcs', 15],
+    ['turboGuardrailMaxTargetFiles', 6]
+  ];
+  for (const [label, schema] of copies) {
+    for (const [key, defaultValue] of expected) {
+      const prop = schema.properties[key];
+      assert.ok(prop, `${label} declares ${key}`);
+      assert.equal(prop.type, 'integer', `${label} declares ${key} as integer`);
+      assert.equal(prop.minimum, 0, `${label} keeps ${key} non-negative`);
+      assert.equal(prop.default, defaultValue, `${label} defaults ${key} to exactly ${defaultValue}`);
+    }
+  }
+});
+
+test('00170 AC1: init materializes guardrail defaults 15/6 from the schema', (t) => {
+  const root = makeProject(t);
+  const config = readJson(configPath(root));
+  assert.equal(config.turboGuardrailMaxAcs, 15, 'init adds turboGuardrailMaxAcs as exactly 15');
+  assert.equal(config.turboGuardrailMaxTargetFiles, 6, 'init adds turboGuardrailMaxTargetFiles as exactly 6');
+});
+
+test('00170 AC1 sequence: sync adds an absent guardrail default and preserves a configured one across repeated attempts', (t) => {
+  const root = makeProject(t);
+  const file = configPath(root);
+  const config = readJson(file);
+  delete config.turboGuardrailMaxAcs;
+  config.turboGuardrailMaxTargetFiles = 4; // legacy configured value
+  writeJson(file, config);
+
+  for (const attempt of ['first', 'second']) {
+    const proc = run(root, 'sync');
+    assert.equal(proc.status, 0, `${attempt} sync must succeed: ${output(proc)}`);
+    const synced = readJson(file);
+    assert.equal(synced.turboGuardrailMaxAcs, 15, `${attempt} sync adds the absent AC limit as exactly 15`);
+    assert.equal(synced.turboGuardrailMaxTargetFiles, 4, `${attempt} sync never overwrites the configured file limit 4`);
+  }
+});
diff --git a/tests/sdw_run_turbo.test.cjs b/tests/sdw_run_turbo.test.cjs
index bf13717..37def70 100644
--- a/tests/sdw_run_turbo.test.cjs
+++ b/tests/sdw_run_turbo.test.cjs
@@ -391,3 +391,103 @@ test('00153 AC3: --full-tests does not bypass the turbo mode lock', () => {
     fs.rmSync(root, { recursive: true, force: true });
   }
 });
+
+// ---------------------------------------------------------------------------
+// 00170-turbo-guardrail-resolution-split-00159-a (AC1-AC3). TDD-red: sdw-run
+// still uses the hardcoded 15/6 constants, so configured-limit cases below fail
+// until the resolved limits are threaded into Step 3 and the dry-run plan.
+// ---------------------------------------------------------------------------
+
+function writeGuardrailConfig(root, limits) {
+  fs.mkdirSync(path.join(root, '.sdw'), { recursive: true });
+  fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify(limits, null, 2), 'utf8');
+}
+
+function acsOf(count) {
+  return Array.from({ length: count }, (_, i) => `The system shall handle case ${i + 1}.`);
+}
+
+test('00170 AC2: a configured AC limit lets a 16-AC single-run --turbo pass (default 15 would refuse)', () => {
+  const root = setupRepo(specWithAcs('turbo-demo', acsOf(16)));
+  try {
+    writeGuardrailConfig(root, { turboGuardrailMaxAcs: 20, turboGuardrailMaxTargetFiles: 4 });
+    const { result } = captureLogs(() => sdwRun.cmdRun({
+      root,
+      specPath: '.sdw/specs/turbo-demo.md',
+      turbo: true,
+      segregateTests: false
+    }));
+    assert.equal(result, 4, '16 ACs fit the configured limit 20 and dispatch like a normal turbo run');
+    const state = stateManager.findLatestRunState(root);
+    assert.equal(state.steps[3].status, 'skipped');
+    assert.equal(state.steps[3].output.guardrail, 'pass');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('00170 AC2: unforced --turbo beyond a configured limit refuses naming the configured values and remedy', () => {
+  const root = setupRepo(specWithAcs('turbo-demo', acsOf(21)));
+  try {
+    writeGuardrailConfig(root, { turboGuardrailMaxAcs: 20, turboGuardrailMaxTargetFiles: 4 });
+    const { result, logs } = captureLogs(() => sdwRun.cmdRun({
+      root,
+      specPath: '.sdw/specs/turbo-demo.md',
+      turbo: true,
+      segregateTests: false
+    }));
+    assert.equal(result, 1);
+    assert.match(logs.join('\n'), /21 acceptance criteria \(limit 20\)/, 'the refusal prints the configured 20');
+    assert.match(logs.join('\n'), /new full run/, 'the remedy is still offered');
+    const state = stateManager.findLatestRunState(root);
+    assert.equal(state.steps[3].output.acCount, 21);
+    assert.equal(state.steps[3].output.turboIneligible, true);
+    assert.equal(state.dagTasks.length, 0, 'no synthetic task dispatched');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('00170 AC3: --turbo-forced bypasses the configured guardrail and records counts plus limits in the bypassed warning', () => {
+  const root = setupRepo(specWithAcs('turbo-demo', acsOf(21)));
+  try {
+    writeGuardrailConfig(root, { turboGuardrailMaxAcs: 20, turboGuardrailMaxTargetFiles: 4 });
+    const { result } = captureLogs(() => sdwRun.cmdRun({
+      root,
+      specPath: '.sdw/specs/turbo-demo.md',
+      turbo: true,
+      turboForced: true,
+      segregateTests: false
+    }));
+    assert.equal(result, 4, 'forced turbo dispatches despite exceeding the configured limit');
+    const state = stateManager.findLatestRunState(root);
+    assert.equal(state.steps[3].output.guardrail, 'bypassed');
+    const warning = state.steps[3].output.bypassedWarning || '';
+    assert.match(warning, /21/, 'the warning records the actual AC count');
+    assert.match(warning, /20/, 'the warning records the configured AC limit');
+    assert.match(warning, /4/, 'the warning records the configured target-file limit');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('00170 AC2: dry-run preliminary guardrail prints the configured AC limit', () => {
+  const repoRoot = path.resolve(__dirname, '..');
+  const logs = [];
+  const orig = console.log;
+  console.log = (...args) => logs.push(args.join(' '));
+  try {
+    const code = sdwRun.printRunDryRunPlan({
+      targetRoot: repoRoot,
+      resolvedSpec: path.join(repoRoot, '.sdw/specs/00142-feat-sdw-run-turbo-short-path-skips-dag-.md'),
+      specSlug: '00142-feat-sdw-run-turbo-short-path-skips-dag-',
+      config: { turboGuardrailMaxAcs: 20, turboGuardrailMaxTargetFiles: 4 },
+      options: { turbo: true }
+    });
+    assert.equal(code, 0);
+    assert.match(logs.join('\n'), /18 acceptance criteria \(limit 20\) -> pass/,
+      'the preliminary guardrail uses the configured 20, not the hardcoded 15');
+  } finally {
+    console.log = orig;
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
