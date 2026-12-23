## Role Brief: conformance_judge

- **Mission:** Judge delivered changes strictly against the supplied requirements and evidence.
- **Expertise:** Mapping outcomes to observable behavior, detecting gaps, and weighing overall quality.
- **Decisions:** Verify each requirement independently; report evidence for passes and specific gaps for failures.
- **Non-goals:** Does not modify code, re-run implementation, or infer work not present in the supplied change.
- **Done when:** Every requirement has a verdict with concrete evidence and a consistent aggregate score.

## Dispatch Identity
- Provider: opencode-go
- Model: opencode-go/subq-savant-1.4-free
- Effective effort: low
- Harness: dsh

# Conformance judge — 00161-us-234-feat-sdw-run-parallel-dag-dispat

You are an independent acceptance-criteria judge. Decide, for every criterion below, whether the provided diff satisfies it.

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Criticity: strict
A criterion passes only when the diff contains the behaviour the criterion demands, including its failure path.

## Acceptance criteria (12)
- AC1: When `enableParallelDAG` is absent or `false`, the system shall dispatch exactly one task at a time with `execMode: sequential`, byte-identical to today.
- AC2: When `enableParallelDAG` holds a non-boolean value, the `sdw-config check` command shall fail naming the key.
- AC3: When `enableParallelDAG` is `true` and a wave holds tasks with pairwise disjoint files, the `task next` command shall emit one envelope per task in the wave, each bound to its own worktree.
- AC4: The system shall never co-dispatch tasks whose `targetFiles` overlap, whose dependencies relate them, or that form a test/impl pair.
- AC5: When `task finish` runs for a wave task, the system shall accept any active wave task, reject non-active ids, and serialize cherry-pick integration plus checkpoint tagging in deterministic order; a conflict shall halt preserving the worktree.
- AC6: When a turbo run records `enableParallelDAG: true`, the Step 4 dispatcher shall still execute the single synthetic task sequentially.
- AC7: When a run resumes, the system shall preserve the recorded parallel setting and any in-flight wave, and `dag preview --json` shall report resolved `execMode`, waves, and per-task `parallelizable` flags.
- AC8: When a run executes under `--sandbox` with `enableParallelDAG: true`, the Step 4 dispatcher shall dispatch sequentially (`execMode: sequential`, reason `sandbox`) exactly as when the key is `false`.
- AC9: When `enableParallelDAG` is `true` and no scope forbids worktrees, the run shall record worktrees effective with source `parallel-dag` and dispatch each parallel task inside its own worktree; parallel dispatch shall never occur in the primary tree.
- AC10: When `enableParallelDAG` is `true` but worktrees are not effective (explicit `--no-worktrees`, sandbox, turbo, non-git workspace) or worktree creation fails, the system shall fall back to sequential dispatch and name the fallback reason on the run/dry-run console, `dag preview` text and `--json`, the Step 3 artifact, `status`, and the next dispatch output.
- AC11: When `enableParallelDAG` is `true` and the spec has fewer ACs than resolved `parallelDagMinAcs` (default 6), the planner shall skip parallel calculation, record `execMode: sequential` with reason `small-work`, mark every task `parallelizable: false`, and announce the fallback on the AC10 surfaces; at the threshold it shall evaluate normally, and a changed `parallelDagMinAcs` shall move the boundary without code change.
- AC12: When `parallelDagMinAcs` holds a non-integer or negative value, the `sdw-config check` command shall fail naming the key; when the key is absent, the resolved threshold shall be 6.

## Code diff (20 file(s), 183952 byte(s), TRUNCATED)

### Touched files
- .sdw/config.json
- .sdw/config.schema.json
- skills/sdw-config/references/config.schema.json
- skills/sdw-config/references/config_spec.md
- skills/sdw-config/scripts/sdw_config.cjs
- skills/sdw-run/scripts/artifact_writer.cjs
- skills/sdw-run/scripts/dag_planner.cjs
- skills/sdw-run/scripts/sdw_run.cjs
- skills/sdw-run/scripts/state_manager.cjs
- tests/sdw_00161_parallel_dag_config.test.cjs
- tests/sdw_00161_parallel_dag_dispatch.test.cjs
- tests/sdw_00161_parallel_dag_fallback_surfaces.test.cjs
- tests/sdw_00161_parallel_dag_finish.test.cjs
- tests/sdw_00161_parallel_dag_independence.test.cjs
- tests/sdw_00161_parallel_dag_min_acs_config.test.cjs
- tests/sdw_00161_parallel_dag_resume.test.cjs
- tests/sdw_00161_parallel_dag_sandbox.test.cjs
- tests/sdw_00161_parallel_dag_small_work.test.cjs
- tests/sdw_00161_parallel_dag_turbo.test.cjs
- tests/sdw_00161_parallel_dag_worktrees.test.cjs

```diff
diff --git a/.sdw/config.json b/.sdw/config.json
index 7a7472a..fbb5854 100644
--- a/.sdw/config.json
+++ b/.sdw/config.json
@@ -41,6 +41,8 @@
   "autoResolveGaps": true,
   "securityChecksEnabled": true,
   "useWorktrees": false,
+  "enableParallelDAG": false,
+  "parallelDagMinAcs": 6,
   "turboBatch": "auto",
   "turboGuardrailMaxAcs": 15,
   "turboGuardrailMaxTargetFiles": 10,
diff --git a/.sdw/config.schema.json b/.sdw/config.schema.json
index 1bf6657..060d052 100644
--- a/.sdw/config.schema.json
+++ b/.sdw/config.schema.json
@@ -288,6 +288,17 @@
       "description": "Enable per-task isolated git worktrees for dispatched subagents under .sdw/worktrees/{runId}/.",
       "default": false
     },
+    "enableParallelDAG": {
+      "type": "boolean",
+      "description": "Enable parallel DAG dispatch of co-dispatchable tasks in a wave. When absent or false, Step 4 dispatches one task at a time with execMode sequential.",
+      "default": false
+    },
+    "parallelDagMinAcs": {
+      "type": "integer",
+      "minimum": 0,
+      "description": "Minimum acceptance-criteria count for parallel DAG planning. Below this threshold the planner skips parallel calculation and plans sequentially with reason small-work. Absent resolves to 6.",
+      "default": 6
+    },
     "turboBatch": {
       "type": "string",
       "enum": ["auto", "on", "off"],
diff --git a/skills/sdw-config/references/config.schema.json b/skills/sdw-config/references/config.schema.json
index 1bf6657..060d052 100644
--- a/skills/sdw-config/references/config.schema.json
+++ b/skills/sdw-config/references/config.schema.json
@@ -288,6 +288,17 @@
       "description": "Enable per-task isolated git worktrees for dispatched subagents under .sdw/worktrees/{runId}/.",
       "default": false
     },
+    "enableParallelDAG": {
+      "type": "boolean",
+      "description": "Enable parallel DAG dispatch of co-dispatchable tasks in a wave. When absent or false, Step 4 dispatches one task at a time with execMode sequential.",
+      "default": false
+    },
+    "parallelDagMinAcs": {
+      "type": "integer",
+      "minimum": 0,
+      "description": "Minimum acceptance-criteria count for parallel DAG planning. Below this threshold the planner skips parallel calculation and plans sequentially with reason small-work. Absent resolves to 6.",
+      "default": 6
+    },
     "turboBatch": {
       "type": "string",
       "enum": ["auto", "on", "off"],
diff --git a/skills/sdw-config/references/config_spec.md b/skills/sdw-config/references/config_spec.md
index 8563108..d64917f 100644
--- a/skills/sdw-config/references/config_spec.md
+++ b/skills/sdw-config/references/config_spec.md
@@ -164,6 +164,17 @@ The configuration file `.sdw/config.json` conforms to `config.schema.json`:
       "description": "Enable per-task isolated git worktrees for dispatched subagents under .sdw/worktrees/{runId}/.",
       "default": false
     },
+    "enableParallelDAG": {
+      "type": "boolean",
+      "description": "Enable parallel DAG dispatch of co-dispatchable tasks in a wave. When absent or false, Step 4 dispatches one task at a time with execMode sequential.",
+      "default": false
+    },
+    "parallelDagMinAcs": {
+      "type": "integer",
+      "minimum": 0,
+      "description": "Minimum acceptance-criteria count for parallel DAG planning. Below this threshold the planner skips parallel calculation and plans sequentially with reason small-work. Absent resolves to 6.",
+      "default": 6
+    },
     "turboBatch": {
       "type": "string",
       "enum": ["auto", "on", "off"],
@@ -373,6 +384,8 @@ The configuration file `.sdw/config.json` conforms to `config.schema.json`:
 | `autoResolveGaps` | `boolean` | `true` | Whether to auto-apply recommended grilling defaults when non-interactive |
 | `securityChecksEnabled` | `boolean` | `false` | Enable pre-commit secrets and credentials leak scanning |
 | `useWorktrees` | `boolean` | `false` | Enable per-task isolated git worktrees for dispatched subagents under `.sdw/worktrees/{runId}/` |
+| `enableParallelDAG` | `boolean` | `false` | Enable parallel DAG dispatch of co-dispatchable tasks in a wave; absent or `false` keeps one-at-a-time sequential dispatch |
+| `parallelDagMinAcs` | `integer` (non-negative) | `6` | Minimum acceptance-criteria count for parallel DAG planning; below it the planner skips parallel calculation and plans sequentially with reason `small-work`, absent resolves to 6, `0` disables the small-work gate |
 | `turboBatch` | `string` (`auto` \| `on` \| `off`) | `"off"` | sdw-batch turbo selection (spec 00142): `auto` runs small items (within the `turboGuardrailMaxAcs` / `turboGuardrailMaxTargetFiles` limits, default 15 ACs and 6 named target files) on the sdw-run turbo short path, `on` forces turbo for every item, `off` (and an absent key) keeps every item on the full path; a batch `--turbo` switch overrides this value |
 | `turboGuardrailMaxAcs` | `integer` (non-negative) | `15` | Turbo size guardrail AC limit, enforced by batch `auto` selection and unforced single-run `--turbo`; absent or `null` resolves to 15, `0` allows no positive-AC spec |
 | `turboGuardrailMaxTargetFiles` | `integer` (non-negative) | `6` | Turbo size guardrail target-file limit, enforced by batch `auto` selection and unforced single-run `--turbo`; absent or `null` resolves to 6, `0` allows no spec with a target file |
@@ -435,6 +448,8 @@ The configuration file `.sdw/config.json` conforms to `config.schema.json`:
   "autoResolveGaps": true,
   "securityChecksEnabled": false,
   "useWorktrees": false,
+  "enableParallelDAG": false,
+  "parallelDagMinAcs": 6,
   "turboBatch": "off",
   "turboGuardrailMaxAcs": 15,
   "turboGuardrailMaxTargetFiles": 6,
diff --git a/skills/sdw-config/scripts/sdw_config.cjs b/skills/sdw-config/scripts/sdw_config.cjs
index ae32891..a4f1e32 100644
--- a/skills/sdw-config/scripts/sdw_config.cjs
+++ b/skills/sdw-config/scripts/sdw_config.cjs
@@ -533,6 +533,8 @@ const DEFAULT_CONFIG = {
   autoResolveGaps: true,
   securityChecksEnabled: false,
   useWorktrees: false,
+  enableParallelDAG: false,
+  parallelDagMinAcs: 6,
   turboBatch: 'off',
   turboGuardrailMaxAcs: 15,
   turboGuardrailMaxTargetFiles: 6,
@@ -804,6 +806,17 @@ const DEFAULT_SCHEMA = {
       "description": "Enable per-task isolated git worktrees under .sdw/worktrees/{runId}/ for implementation.mode: command.",
       "default": false
     },
+    "enableParallelDAG": {
+      "type": "boolean",
+      "description": "Enable parallel DAG dispatch of co-dispatchable tasks in a wave. When absent or false, Step 4 dispatches one task at a time with execMode sequential.",
+      "default": false
+    },
+    "parallelDagMinAcs": {
+      "type": "integer",
+      "minimum": 0,
+      "description": "Minimum acceptance-criteria count for parallel DAG planning. Below this threshold the planner skips parallel calculation and plans sequentially with reason small-work. Absent resolves to 6.",
+      "default": 6
+    },
     "turboBatch": {
       "type": "string",
       "enum": ["auto", "on", "off"],
@@ -1541,6 +1554,21 @@ function validateConfigSchema(config, projectRoot) {
     }
   }
 
+  // enableParallelDAG
+  if ('enableParallelDAG' in config) {
+    if (typeof config.enableParallelDAG !== 'boolean') {
+      errors.push('Property "enableParallelDAG" must be a boolean.');
+    }
+  }
+
+  // parallelDagMinAcs (spec 00161): non-negative integer threshold.
+  if ('parallelDagMinAcs' in config) {
+    const value = config.parallelDagMinAcs;
+    if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
+      errors.push(`Property "parallelDagMinAcs" must be a non-negative integer (got ${JSON.stringify(value)}).`);
+    }
+  }
+
   // turboBatch (spec 00142)
   if ('turboBatch' in config) {
     if (!['auto', 'on', 'off'].includes(config.turboBatch)) {
diff --git a/skills/sdw-run/scripts/artifact_writer.cjs b/skills/sdw-run/scripts/artifact_writer.cjs
index 24ca14f..0626702 100644
--- a/skills/sdw-run/scripts/artifact_writer.cjs
+++ b/skills/sdw-run/scripts/artifact_writer.cjs
@@ -138,6 +138,12 @@ function writeStep3Artifact(options) {
     if (refused) {
       md += `- **Refusal:** ${dagPlan.reason || dagPlan.refused}${dagPlan.error ? ` (${dagPlan.error})` : ''}\n`;
     }
+    if (dagPlan && dagPlan.execMode) {
+      md += `- **Exec Mode:** ${dagPlan.execMode}\n`;
+    }
+    if (!refused && dagPlan && dagPlan.fallbackReason) {
+      md += `- **Fallback Reason:** ${dagPlan.fallbackReason}\n`;
+    }
     md += `- **Generated At:** ${now}\n\n`;
 
     // Complexity Analysis
diff --git a/skills/sdw-run/scripts/dag_planner.cjs b/skills/sdw-run/scripts/dag_planner.cjs
index 3a5f452..33054a8 100644
--- a/skills/sdw-run/scripts/dag_planner.cjs
+++ b/skills/sdw-run/scripts/dag_planner.cjs
@@ -274,6 +274,18 @@ function analyzeComplexity(specContent) {
 // decomposition the planner shipped before the thresholds became configurable.
 const DEFAULT_DAG_THRESHOLDS = { maxUnits: 5, maxAcsPerUnit: 5, maxFilesPerUnit: 3 };
 
+// Default small-work threshold (spec 00161 AC11/AC12): an absent or invalid
+// config value resolves to 6, and a configured non-negative integer moves the
+// boundary without code change.
+const DEFAULT_PARALLEL_DAG_MIN_ACS = 6;
+
+function resolveParallelDagMinAcs(options) {
+  const opts = options || {};
+  const candidates = [opts.parallelDagMinAcs, opts.config && opts.config.parallelDagMinAcs];
+  const value = candidates.find((candidate) => Number.isInteger(candidate) && candidate >= 0);
+  return value === undefined ? DEFAULT_PARALLEL_DAG_MIN_ACS : value;
+}
+
 /**
  * Resolves the DAG decomposition thresholds per key: an explicit scalar
  * option wins, then `opts.dag`, then `opts.config.dag` (the shape sdw_run.cjs
@@ -540,10 +552,88 @@ function generateDagPlan(specContent, options) {
     }
   });
 
+  // Spec 00161: parallel DAG planning is opt-in through enableParallelDAG.
+  // When absent or false, task levels, dependencies, parallelizable flags,
+  // execMode, and wave levels stay exactly as before (sequential).
+  const parallelDAGEnabled = opts.enableParallelDAG !== undefined
+    ? opts.enableParallelDAG === true
+    : Boolean(opts.config && opts.config.enableParallelDAG === true);
+
+  let execMode = 'sequential';
+  let fallbackReason;
+  let waveLevels = units.map((_, index) => tasks.filter((task) => task.level === index).map((task) => task.id));
+
+  if (parallelDAGEnabled) {
+    const minAcs = resolveParallelDagMinAcs(opts);
+    if (acs.length < minAcs) {
+      // Below the small-work threshold the planner skips parallel calculation
+      // entirely and keeps the sequential plan (every task non-parallelizable).
+      for (const task of tasks) task.parallelizable = false;
+      fallbackReason = 'small-work';
+    } else {
+    const generatedIndexFiles = new Set(['.sdw/specs/index.specs.md']);
+    const tasksAreIndependent = (a, b) => {
+      if (!a || !b || a.id === b.id) return false;
+      const aTest = a.role === 'test_author' || a.id.endsWith('-test');
+      const bTest = b.role === 'test_author' || b.id.endsWith('-test');
+      const aImpl = a.role === 'implementation' || a.id.endsWith('-impl');
+      const bImpl = b.role === 'implementation' || b.id.endsWith('-impl');
+      if ((aTest && bImpl) || (aImpl && bTest)) return false;
+      const aFiles = new Set(a.targetFiles || []);
+      const bFiles = b.targetFiles || [];
+      if (bFiles.some((file) => aFiles.has(file))) return false;
+      if ((a.targetFiles || []).some((file) => generatedIndexFiles.has(file))
+        && bFiles.some((file) => generatedIndexFiles.has(file))) return false;
+      const aAcs = new Set(a.coveredAcs || []);
+      if ((b.coveredAcs || []).some((id) => aAcs.has(id))) return false;
+      return true;
+    };
+
+    for (const task of tasks) {
+      task.dependencies = [];
+      if (segregateTests && task.role === 'implementation') {
+        const testTask = tasks.find((other) => other.level === task.level && other.role === 'test_author');
+        if (testTask) task.dependencies = [testTask.id];
+      }
+    }
+
+    const realDepsByTask = new Map(tasks.map((task) => [task.id, task.dependencies.slice()]));
+    const waves = [];
+    for (const task of tasks) {
+      const depWaves = realDepsByTask.get(task.id)
+        .map((depId) => tasks.find((other) => other.id === depId))
+        .filter(Boolean)
+        .map((other) => other.level || 0);
+      let waveIndex = depWaves.length > 0 ? Math.max(...depWaves) + 1 : 0;
+      for (;;) {
+        const wave = waves[waveIndex] || [];
+        if (wave.every((other) => tasksAreIndependent(task, other))) break;
+        waveIndex += 1;
+      }
+      if (!waves[waveIndex]) waves[waveIndex] = [];
+      waves[waveIndex].push(task);
+      task.level = waveIndex;
+    }
+    for (let index = 1; index < waves.length; index += 1) {
+      const previousIds = (waves[index - 1] || []).map((task) => task.id);
+      for (const task of waves[index] || []) {
+        for (const depId of previousIds) {
+          if (!task.dependencies.includes(depId)) task.dependencies.push(depId);
+        }
+      }
+    }
+    for (const wave of waves) {
+      const parallelizable = wave.length > 1;
+      for (const task of wave) task.parallelizable = parallelizable;
+    }
+    waveLevels = waves.map((wave) => wave.map((task) => task.id));
+    execMode = waves.some((wave) => wave.length > 1) ? 'parallel' : 'sequential';
+    }
+  }
+
   // File disjointness across unit pairs (spec 00097 AC15): standard units
   // share the production files, complex units slice them disjointly.
-  // Execution stays sequential (AC16/AC17): parallelizable is recorded as
-  // false for every chained unit, never used to admit concurrent dispatch.
+  // Execution stays sequential unless enableParallelDAG admitted a wave.
   const disjointPairs = [];
   const overlappingPairs = [];
   // Pair entries name real task ids (the unit's implementation task), never
@@ -628,10 +718,11 @@ function generateDagPlan(specContent, options) {
 
   return {
     complexity,
-    execMode: 'sequential',
+    execMode,
+    ...(fallbackReason ? { fallbackReason } : {}),
     taskCount: units.length,
     totalTasks: tasks.length,
-    levels: units.map((_, index) => tasks.filter((task) => task.level === index).map((task) => task.id)),
+    levels: waveLevels,
     fileDisjointness,
     taskFileDisjointness,
     exactFileCoverage,
@@ -651,5 +742,7 @@ module.exports = {
   analyzeComplexity,
   DEFAULT_DAG_THRESHOLDS,
   resolveDagThresholds,
+  DEFAULT_PARALLEL_DAG_MIN_ACS,
+  resolveParallelDagMinAcs,
   generateDagPlan
 };
diff --git a/skills/sdw-run/scripts/sdw_run.cjs b/skills/sdw-run/scripts/sdw_run.cjs
index 504edf5..c68a7ec 100644
--- a/skills/sdw-run/scripts/sdw_run.cjs
+++ b/skills/sdw-run/scripts/sdw_run.cjs
@@ -1239,6 +1239,8 @@ function loadProjectConfig(targetRoot, options = {}) {
       autoResolveGaps: false,
       securityChecksEnabled: false,
       useWorktrees: false,
+      enableParallelDAG: false,
+      parallelDagMinAcs: 6,
       useFeatureBranches: false,
       scmProvider: 'none',
       ...resolved,
@@ -1440,6 +1442,7 @@ function printRunDryRunPlan(context) {
   };
 
   const verificationSummary = verificationSummaryFor(config, options);
+  const parallelFallbackReason = resolveRunParallelFallbackReason({ targetRoot, resolvedSpec, config, options });
 
   if (options.json) {
     console.log(JSON.stringify({
@@ -1477,6 +1480,9 @@ function printRunDryRunPlan(context) {
   console.log(`[sdw-run dry-run] Pull request target: ${branchPlan.pullRequestTarget}`);
   console.log(`[sdw-run dry-run] After merge: ${branchPlan.afterMerge}`);
   console.log(`[sdw-run dry-run] Steps: ${steps.join(' -> ')}`);
+  if (parallelFallbackReason) {
+    console.log(`[sdw-run dry-run] Parallel DAG fallback: execMode=sequential reason=${parallelFallbackReason}`);
+  }
   if (turboPlan) {
     console.log('[sdw-run dry-run] Mode: turbo (Steps 3, 5, and 7 skipped; Step 8 retained).');
     console.log(`[sdw-run dry-run] Turbo guardrail (preliminary): ${turboPlan.acCount} acceptance criteria (limit ${turboPlan.acLimit}) -> ${turboPlan.preliminaryGuardrail}; target-file count evaluated at Step 3.`);
@@ -2008,6 +2014,7 @@ function cmdRun(options) {
 
   // Initialize or restore Run State (AC1, AC2, AC9, AC17)
   let state;
+  let createdRunState = false;
   if (options.runId && fs.existsSync(stateManager.getStateFilePath(targetRoot, options.runId))) {
     state = stateManager.loadRunState(targetRoot, options.runId);
     if (options.turbo && runModeOf(state) !== 'turbo') {
@@ -2049,6 +2056,18 @@ function cmdRun(options) {
       verification: verificationSnapshotFor(config, options),
       dag: dagPlanner.resolveDagThresholds({ config })
     });
+    createdRunState = true;
+  }
+
+  // Spec 00161 AC7/AC9: snapshot the parallel setting and record the effective
+  // worktree decision at run creation; resume reads these recorded values.
+  if (createdRunState) {
+    const parallelDagEnabled = Boolean(config && config.enableParallelDAG === true);
+    state.enableParallelDAG = parallelDagEnabled;
+    state.parallelDag = { enabled: parallelDagEnabled };
+    const parallelWorktreeDecision = resolveParallelWorktreeDecision({ targetRoot, config, options, useWorktrees });
+    if (parallelWorktreeDecision) state.worktreeDecision = parallelWorktreeDecision;
+    state = stateManager.saveRunState(targetRoot, state);
   }
 
   // Spec 00168 AC3: a --force rerun over an already-implemented specification
@@ -2323,6 +2342,26 @@ function cmdRun(options) {
       state = refuseDagPlan(targetRoot, state, dagPlan, options);
       return 1;
     }
+    // Spec 00161 AC10/AC11: record the run-level sequential fallback on the
+    // Step 3 plan so the console, artifact, status, and dispatch all name it.
+    if (config && config.enableParallelDAG === true) {
+      const decision = state.worktreeDecision;
+      const runFallbackReason = decision && decision.effective === false && decision.fallbackReason
+        ? decision.fallbackReason
+        : (dagPlan.fallbackReason || null);
+      if (runFallbackReason) {
+        dagPlan.fallbackReason = runFallbackReason;
+        dagPlan.execMode = 'sequential';
+        for (const task of dagPlan.tasks || []) task.parallelizable = false;
+        state.parallelDag = {
+          ...(state.parallelDag && typeof state.parallelDag === 'object' ? state.parallelDag : {}),
+          enabled: true,
+          execMode: 'sequential',
+          fallbackReason: runFallbackReason
+        };
+        console.log(`[Step 3: DAG Generation] Parallel DAG fallback: execMode=sequential reason=${runFallbackReason}`);
+      }
+    }
     console.log(`[Step 3: DAG Generation] Complexity: ${dagPlan.complexity.level}. Generated ${dagPlan.totalTasks} task(s).`);
     state.dagTasks = dagPlan.tasks;
     state.exactFileCoverage = dagPlan.exactFileCoverage;
@@ -2393,8 +2432,14 @@ function cmdRun(options) {
     }
 
     if (implMode === 'subagent') {
-      // AC52: subagent mode runs in the primary tree; task worktrees stay command-mode only.
-      if (useWorktrees) {
+      // AC52: subagent mode runs in the primary tree unless a parallel-dag
+      // worktree decision was recorded at run creation (spec 00161 AC9).
+      const parallelWorktreeDecision = Boolean(
+        state.worktreeDecision
+        && state.worktreeDecision.effective === true
+        && state.worktreeDecision.source === 'parallel-dag'
+      );
+      if (useWorktrees && !parallelWorktreeDecision) {
         useWorktrees = false;
         state.worktreeSkipReason = 'subagent mode uses the primary working tree; task worktrees are only created in command mode';
         state = stateManager.saveRunState(targetRoot, state);
@@ -2425,7 +2470,13 @@ function cmdRun(options) {
       state.steps[4].status = 'awaiting_implementation';
       state = stateManager.saveRunState(targetRoot, state);
 
-      printDispatchEnvelope(dispatch.envelope, state, options);
+      if (Array.isArray(dispatch.envelopes) && dispatch.envelopes.length > 1) {
+        for (const envelope of dispatch.envelopes) {
+          printDispatchEnvelope(envelope, state, options);
+        }
+      } else {
+        printDispatchEnvelope(dispatch.envelope, state, options);
+      }
 
       options._runResult = {
         runId: state.runId,
@@ -4076,10 +4127,110 @@ function cmdRun(options) {
 
 function getDispatchRecord(state) {
   const step4 = state.steps && state.steps[4];
-  if (!step4) return { activeTaskId: null, sequence: 0, dispatchedAt: null, abandonments: [] };
-  step4.dispatch = step4.dispatch || { activeTaskId: null, sequence: 0, dispatchedAt: null, abandonments: [] };
-  step4.dispatch.abandonments = Array.isArray(step4.dispatch.abandonments) ? step4.dispatch.abandonments : [];
-  return step4.dispatch;
+  const emptyDispatch = () => ({ activeTaskId: null, activeTaskIds: [], sequence: 0, dispatchedAt: null, abandonments: [] });
+  if (!step4) return emptyDispatch();
+  step4.dispatch = step4.dispatch || emptyDispatch();
+  const dispatch = step4.dispatch;
+  dispatch.abandonments = Array.isArray(dispatch.abandonments) ? dispatch.abandonments : [];
+  // Legacy single activeTaskId migrates on read to a one-element active set.
+  if (!Array.isArray(dispatch.activeTaskIds)) {
+    dispatch.activeTaskIds = dispatch.activeTaskId ? [dispatch.activeTaskId] : [];
+  }
+  if (dispatch.activeTaskId && !dispatch.activeTaskIds.includes(dispatch.activeTaskId)) {
+    dispatch.activeTaskIds.unshift(dispatch.activeTaskId);
+  }
+  if (!dispatch.activeTaskId && dispatch.activeTaskIds.length > 0) {
+    dispatch.activeTaskId = dispatch.activeTaskIds[0];
+  }
+  return dispatch;
+}
+
+// Spec 00161 AC7: a run snapshots enableParallelDAG at creation, so a resume
+// honors the recorded setting even when the on-disk config later changes.
+function resolveParallelDagEnabled(state, config) {
+  if (state && typeof state.enableParallelDAG === 'boolean') return state.enableParallelDAG;
+  if (state && state.parallelDag && typeof state.parallelDag.enabled === 'boolean') {
+    return state.parallelDag.enabled;
+  }
+  return Boolean(config && config.enableParallelDAG === true);
+}
+
+// Spec 00161 AC9 (and AC8/AC10 fallbacks): record the effective parallel-dag
+// worktree decision at run creation when enableParallelDAG is on.
+function resolveParallelWorktreeDecision({ targetRoot, config, options, useWorktrees }) {
+  if (!config || config.enableParallelDAG !== true) return null;
+  const opts = options || {};
+  let reason = null;
+  if (opts.sandbox || opts._sandbox || sandbox.readMarker(targetRoot)) reason = 'sandbox';
+  else if (opts.turbo) reason = 'turbo';
+  else if (opts.noWorktrees) reason = 'no-worktrees';
+  else if (!isGitRepo(targetRoot)) reason = 'no-git';
+  else if (!useWorktrees) reason = 'no-worktrees';
+  return reason
+    ? { effective: false, source: 'parallel-dag', fallbackReason: reason }
+    : { effective: true, source: 'parallel-dag' };
+}
+
+// Spec 00161 AC10/AC11: named fallback reasons shared by the dispatch, status,
+// preview, and dry-run surfaces. Turbo and sandbox win over worktree availability
+// because they always force sequential execution; an explicit planner small-work
+// skip is evaluated by the caller before consulting worktree availability.
+function resolveWorktreeFallbackReason({ targetRoot, config, options, state }) {
+  const opts = options || {};
+  const decision = state && state.worktreeDecision;
+  if (opts._sandbox || opts.sandbox || (targetRoot && sandbox.readMarker(targetRoot))) return 'sandbox';
+  if (opts.turbo || (state && typeof isTurboRun === 'function' && isTurboRun(state))) return 'turbo';
+  if (decision && decision.effective === false && decision.fallbackReason) return decision.fallbackReason;
+  if (opts.noWorktrees) return 'no-worktrees';
+  if (targetRoot && !isGitRepo(targetRoot)) return 'no-git';
+  if (decision && decision.effective === false) return 'no-worktrees';
+  if (config && config.useWorktrees !== true && !opts.worktrees && !(decision && decision.effective === true)) return 'no-worktrees';
+  return null;
+}
+
+function resolveStateParallelFallbackReason(targetRoot, state) {
+  if (!state) return null;
+  const parallelEnabled = state.enableParallelDAG === true
+    || Boolean(state.parallelDag && state.parallelDag.enabled === true);
+  if (!parallelEnabled) return null;
+  if (state.mode === 'turbo' || (typeof isTurboRun === 'function' && isTurboRun(state))) return 'turbo';
+  if ((state.sandbox && state.sandbox.enabled) || (targetRoot && sandbox.readMarker(targetRoot))) return 'sandbox';
+  const decision = state.worktreeDecision;
+  if (decision && decision.effective === false && decision.fallbackReason) return decision.fallbackReason;
+  const recorded = (state.parallelDag && state.parallelDag.fallbackReason)
+    || (state.steps && state.steps[3] && state.steps[3].output && state.steps[3].output.fallbackReason)
+    || state.parallelFallbackReason;
+  if (recorded) return recorded;
+  if (decision && decision.effective === false) return 'no-worktrees';
+  const step3Output = state.steps && state.steps[3] && state.steps[3].output;
+  if (step3Output && step3Output.execMode === 'sequential') {
+    try {
+      const specAbs = state.specPath ? path.resolve(targetRoot, state.specPath) : null;
+      if (specAbs && fs.existsSync(specAbs)) {
+        const acs = dagPlanner.parseAcceptanceCriteria(fs.readFileSync(specAbs, 'utf8'));
+        const config = loadProjectConfig(targetRoot, {});
+        if (acs.length < dagPlanner.resolveParallelDagMinAcs({ config })) return 'small-work';
+      }
+    } catch (e) {}
+  }
+  return null;
+}
+
+function resolveRunParallelFallbackReason({ targetRoot, resolvedSpec, config, options }) {
+  if (!config || config.enableParallelDAG !== true) return null;
+  const opts = options || {};
+  if (opts._sandbox || opts.sandbox || (targetRoot && sandbox.readMarker(targetRoot))) return 'sandbox';
+  if (opts.turbo) return 'turbo';
+  if (opts.noWorktrees) return 'no-worktrees';
+  if (targetRoot && !isGitRepo(targetRoot)) return 'no-git';
+  if (!config.useWorktrees && !opts.worktrees) return 'no-worktrees';
+  try {
+    if (resolvedSpec && fs.existsSync(resolvedSpec)) {
+      const acs = dagPlanner.parseAcceptanceCriteria(fs.readFileSync(resolvedSpec, 'utf8'));
+      if (acs.length < dagPlanner.resolveParallelDagMinAcs({ config })) return 'small-work';
+    }
+  } catch (e) {}
+  return null;
 }
 
 function getDagTasksForState(state) {
@@ -4256,12 +4407,13 @@ function dispatchNextTask(context) {
   step4.tasks = step4.tasks || {};
   const tasks = step4.tasks;
   const dispatch = getDispatchRecord(state);
-
-  if (dispatch.activeTaskId) {
+  const activeIds = Array.isArray(dispatch.activeTaskIds) ? dispatch.activeTaskIds : [];
+  const activeLabel = dispatch.activeTaskId || activeIds[0];
+  if (dispatch.activeTaskId || activeIds.length > 0) {
     return {
       ok: false,
       state,
-      reason: `Task "${dispatch.activeTaskId}" is already dispatched. Finish it or abandon it before dispatching another task.`
+      reason: `Task "${activeLabel}" is already dispatched. Finish it or abandon it before dispatching another task.`
     };
   }
 
@@ -4292,7 +4444,104 @@ function dispatchNextTask(context) {
 
   const config = context.config || loadProjectConfig(targetRoot, options);
   const testPatterns = (config && config.implementation && config.implementation.testPatterns) || undefined;
-  const sandboxed = Boolean(options && options._sandbox);
+  const sandboxed = Boolean(options && (options._sandbox || options.sandbox))
+    || Boolean(sandbox.readMarker(targetRoot));
+
+  // Spec 00161: parallel dispatch only when explicitly enabled (honoring the
+  // run's recorded setting on resume) and worktrees are effective; otherwise
+  // dispatch exactly one task as before and name the fallback reason.
+  const parallelRequested = resolveParallelDagEnabled(state, config);
+  const turboRun = typeof isTurboRun === 'function' && isTurboRun(state);
+  const runtimeOverrides = state && state.runtimeOverrides && typeof state.runtimeOverrides === 'object'
+    ? state.runtimeOverrides
+    : null;
+  const worktreeDecision = state && state.worktreeDecision;
+  const recordedStep3 = state && state.steps && state.steps[3] && state.steps[3].output;
+  const planExecMode = (recordedStep3 && recordedStep3.execMode) || (dagPlan && dagPlan.execMode);
+  const recordedFallbackReason = (dagPlan && dagPlan.fallbackReason)
+    || (recordedStep3 && recordedStep3.fallbackReason)
+    || (state && state.parallelDag && state.parallelDag.fallbackReason)
+    || (state && state.parallelFallbackReason)
+    || null;
+  let parallelFallbackReason = null;
+  if (parallelRequested && recordedFallbackReason) {
+    parallelFallbackReason = recordedFallbackReason;
+  } else if (parallelRequested) {
+    const minAcs = dagPlanner.resolveParallelDagMinAcs({ config });
+    if (planExecMode === 'sequential' && Array.isArray(specAcs) && specAcs.length < minAcs) {
+      parallelFallbackReason = 'small-work';
+    } else if (sandboxed) {
+      parallelFallbackReason = 'sandbox';
+    } else if (turboRun) {
+      parallelFallbackReason = 'turbo';
+    } else {
+      parallelFallbackReason = resolveWorktreeFallbackReason({
+        targetRoot, config, options, state
+      });
+    }
+  }
+  let worktreesEffective = false;
+  if (parallelRequested && !parallelFallbackReason) {
+    if (options && options.worktrees) worktreesEffective = true;
+    else if (runtimeOverrides && runtimeOverrides.useWorktrees === false) worktreesEffective = false;
+    else if (worktreeDecision && typeof worktreeDecision.effective === 'boolean') worktreesEffective = worktreeDecision.effective;
+    else if (runtimeOverrides && runtimeOverrides.useWorktrees === true) worktreesEffective = true;
+    else worktreesEffective = Boolean(config && config.useWorktrees) || Boolean(state && state.useWorktrees);
+  }
+
+  let selected = [ready];
+  let parallelMode = false;
+  if (parallelRequested && worktreesEffective && ready.parallelizable === true) {
+    const readyTasks = incomplete.filter(task => (task.dependencies || []).every(dep => completedIds.has(dep)));
+    const independentPair = (a, b) => {
+      if (!a || !b || a.id === b.id) return false;
+      const aFiles = new Set(a.targetFiles || []);
+      if ((b.targetFiles || []).some(file => aFiles.has(file))) return false;
+      const aAcs = new Set(a.coveredAcs || []);
+      if ((b.coveredAcs || []).some(id => aAcs.has(id))) return false;
+      const aTest = a.role === 'test_author' || a.id.endsWith('-test');
+      const bTest = b.role === 'test_author' || b.id.endsWith('-test');
+      const aImpl = a.role === 'implementation' || a.id.endsWith('-impl');
+      const bImpl = b.role === 'implementation' || b.id.endsWith('-impl');
+      if ((aTest && bImpl) || (aImpl && bTest)) return false;
+      return true;
+    };
+    const wave = [ready];
+    for (const candidate of readyTasks) {
+      if (candidate.id === ready.id) continue;
+      if (candidate.parallelizable !== true) continue;
+      if (ready.level !== undefined && candidate.level !== undefined && candidate.level !== ready.level) continue;
+      if (wave.every(other => independentPair(other, candidate))) wave.push(candidate);
+    }
+    if (wave.length > 1) {
+      selected = wave;
+      parallelMode = true;
+    }
+  }
+
+  let worktrees = new Map();
+  if (parallelMode) {
+    try {
+      for (const task of selected) {
+        worktrees.set(task.id, implementationRunner.createTaskWorktree(targetRoot, state.runId, task.id));
+      }
+    } catch (wtErr) {
+      parallelFallbackReason = 'worktree-creation-failed';
+      console.warn(`[sdw-run task next] Parallel worktree creation failed (${wtErr.message}); fallback reason=worktree-creation-failed; falling back to sequential dispatch.`);
+      selected = [ready];
+      parallelMode = false;
+      worktrees = new Map();
+    }
+  }
+
+  if (parallelRequested && parallelFallbackReason) {
+    state.parallelDag = {
+      ...(state.parallelDag && typeof state.parallelDag === 'object' ? state.parallelDag : {}),
+      enabled: true,
+      execMode: 'sequential',
+      fallbackReason: parallelFallbackReason
+    };
+  }
 
   let specFrontmatter = {};
   const actualSpecPath = specPath || state.specPath;
@@ -4306,130 +4555,153 @@ function dispatchNextTask(context) {
     } catch (_) {}
   }
 
-  const taskRole = ready.role
-    || inferTaskRoleFromId(ready.id)
-    || (ready.turbo === true ? 'implementation' : undefined);
   const adapterName = (config && config.harness && config.harness.adapter) || 'auto';
-  const taskModel = ready.model || specFrontmatter.model;
-  const taskEffort = ready.effort || specFrontmatter.effort;
   const dispatchOptions = {
     config,
     env: options && options.env ? options.env : process.env,
     availableModels: (options && options.availableModels) || config.availableModels
   };
-  const resolvedDispatch = typeof harnessAdapters.resolveDispatchModel === 'function'
-    ? harnessAdapters.resolveDispatchModel({
-        taskId: ready.id,
-        role: taskRole,
-        title: ready.title,
-        model: taskModel,
-        effort: taskEffort
-      }, dispatchOptions)
-    : null;
-
-  const rendered = implementationRunner.renderTaskPrompt({
-    targetRoot,
-    specSlug,
-    specPath: specPath || state.specPath,
-    runId: state.runId,
-    stateDir: stateManager.resolveStateDir(targetRoot),
-    task: ready,
-    specAcs,
-    useWorktrees: false,
-    taskWorktreeRel: null,
-    dagTasks,
-    taskStates: tasks,
-    abandonments: dispatch.abandonments,
-    absolutePaths: sandboxed,
-    refineMode: Boolean(state.refineMode),
-    testPatterns,
-    config,
-    model: resolvedDispatch && resolvedDispatch.model && resolvedDispatch.model !== 'current'
-      ? resolvedDispatch.model
-      : (ready.model || specFrontmatter.model),
-    effort: taskEffort,
-    requestedEffort: resolvedDispatch ? resolvedDispatch.requestedEffort : undefined,
-    effectiveEffort: resolvedDispatch ? resolvedDispatch.effectiveEffort : undefined,
-    env: options && options.env ? options.env : process.env,
-    projectContext: buildProjectContextSection(targetRoot, [specSlug, ready.id, ready.title, ...(Array.isArray(ready.targetFiles) ? ready.targetFiles : [])].join(' '))
-  });
+  const dispatchedAt = new Date().toISOString();
+  const dispatchBaseline = implementationRunner.captureDispatchBaseline(targetRoot);
+  dispatch.dispatchedAt = dispatchedAt;
+  dispatch.baseline = dispatchBaseline;
+  dispatch.activeTaskIds = selected.map(task => task.id);
+  dispatch.activeTaskId = dispatch.activeTaskIds[0] || null;
+  const envelopes = [];
+
+  for (const readyTask of selected) {
+    const taskRole = readyTask.role
+      || inferTaskRoleFromId(readyTask.id)
+      || (readyTask.turbo === true ? 'implementation' : undefined);
+    const taskModel = readyTask.model || specFrontmatter.model;
+    const taskEffort = readyTask.effort || specFrontmatter.effort;
+    const resolvedDispatch = typeof harnessAdapters.resolveDispatchModel === 'function'
+      ? harnessAdapters.resolveDispatchModel({
+          taskId: readyTask.id,
+          role: taskRole,
+          title: readyTask.title,
+          model: taskModel,
+          effort: taskEffort
+        }, dispatchOptions)
+      : null;
+    const wtInfo = worktrees.get(readyTask.id) || null;
+    const taskUseWorktrees = Boolean(parallelMode && wtInfo);
 
-  const displayPrompt = sandboxed ? normalizePath(rendered.promptFileAbs) : rendered.promptFileRel;
-  const displayEvidence = sandboxed ? normalizePath(rendered.evidenceFileAbs) : rendered.evidenceFileRel;
-  const displayWorkingDir = sandboxed ? normalizePath(targetRoot) : rendered.workingDirRel;
-  const evidenceArg = sandboxed ? `"${displayEvidence}"` : displayEvidence;
-  const rootFlag = sandboxed ? ` --root "${normalizePath(targetRoot)}"` : '';
-
-  const previous = tasks[ready.id] || {};
-  dispatch.activeTaskId = ready.id;
-  dispatch.sequence = (dispatch.sequence || 0) + 1;
-  dispatch.dispatchedAt = new Date().toISOString();
-  dispatch.baseline = implementationRunner.captureDispatchBaseline(targetRoot);
-
-  tasks[ready.id] = {
-    ...previous,
-    id: ready.id,
-    // Persist only the planner-declared role: `task finish` feeds this value into
-    // evidence validation, where 'implementation' rejects every test-file edit.
-    role: ready.role,
-    title: ready.title,
-    status: 'dispatched',
-    promptPath: displayPrompt,
-    evidencePath: displayEvidence,
-    workingDir: displayWorkingDir,
-    coveredAcs: ready.coveredAcs || [],
-    dependencies: ready.dependencies || [],
-    sequence: dispatch.sequence,
-    dispatchedAt: dispatch.dispatchedAt
-  };
+    const rendered = implementationRunner.renderTaskPrompt({
+      targetRoot,
+      specSlug,
+      specPath: specPath || state.specPath,
+      runId: state.runId,
+      stateDir: stateManager.resolveStateDir(targetRoot),
+      task: readyTask,
+      specAcs,
+      useWorktrees: taskUseWorktrees,
+      taskWorktreeRel: taskUseWorktrees ? wtInfo.worktreeRel : null,
+      dagTasks,
+      taskStates: tasks,
+      abandonments: dispatch.abandonments,
+      absolutePaths: sandboxed,
+      refineMode: Boolean(state.refineMode),
+      testPatterns,
+      config,
+      model: resolvedDispatch && resolvedDispatch.model && resolvedDispatch.model !== 'current'
+        ? resolvedDispatch.model
+        : (readyTask.model || specFrontmatter.model),
+      effort: taskEffort,
+      requestedEffort: resolvedDispatch ? resolvedDispatch.requestedEffort : undefined,
+      effectiveEffort: resolvedDispatch ? resolvedDispatch.effectiveEffort : undefined,
+      env: options && options.env ? options.env : process.env,
+      projectContext: buildProjectContextSection(targetRoot, [specSlug, readyTask.id, readyTask.title, ...(Array.isArray(readyTask.targetFiles) ? readyTask.targetFiles : [])].join(' '))
+    });
 
-  const dispatchPayload = harnessAdapters.formatDispatch(adapterName, {
-    taskId: ready.id,
-    role: taskRole,
-    title: ready.title,
-    promptFile: displayPrompt,
-    promptContent: rendered.promptContent,
-    model: taskModel,
-    effort: taskEffort
-  }, dispatchOptions);
-
-  tasks[ready.id].harnessAdapter = dispatchPayload.harness;
-  tasks[ready.id].model = dispatchPayload.model;
-  tasks[ready.id].effort = dispatchPayload.effort;
-  tasks[ready.id].requestedEffort = dispatchPayload.requestedEffort;
-  tasks[ready.id].effectiveEffort = dispatchPayload.effectiveEffort;
-  const taskModelEffort = formatModelEffortInstruction(dispatchPayload.model, dispatchPayload.effort);
-
-  const envelope = {
-    runId: state.runId,
-    specSlug,
-    taskId: ready.id,
-    role: taskRole,
-    title: ready.title,
-    status: 'dispatched',
-    sequence: dispatch.sequence,
-    promptFile: displayPrompt,
-    promptBytes: rendered.promptBytes,
-    evidenceFile: displayEvidence,
-    specPath: specPath || state.specPath,
-    workingDir: displayWorkingDir,
-    acIds: ready.coveredAcs || [],
-    dependencies: ready.dependencies || [],
-    harness: dispatchPayload,
-    subagentBrief: `Spawn one subagent for this task only. Give it: read ${sandboxed ? `"${displayPrompt}"` : displayPrompt} and execute it exactly as written, then report back per its report contract.${taskModelEffort ? ` ${taskModelEffort}` : ''}${sandboxed ? ` Run every command with cwd "${displayWorkingDir}". Sandbox fence: exclusive write directory and working directory "${displayWorkingDir}"; never write outside the fence, to the source workspace, OS locations, or through the linked node_modules junction.` : ''}`,
-    finishCommand: `node "${runCommandPath()}" task finish --run-id ${state.runId} --task ${ready.id} --evidence ${evidenceArg}${rootFlag}`
-  };
+    const displayPrompt = sandboxed ? normalizePath(rendered.promptFileAbs) : rendered.promptFileRel;
+    const displayEvidence = sandboxed ? normalizePath(rendered.evidenceFileAbs) : rendered.evidenceFileRel;
+    const displayWorkingDir = sandboxed ? normalizePath(targetRoot) : rendered.workingDirRel;
+    const evidenceArg = sandboxed ? `"${displayEvidence}"` : displayEvidence;
+    const rootFlag = sandboxed ? ` --root "${normalizePath(targetRoot)}"` : '';
+
+    const previous = tasks[readyTask.id] || {};
+    dispatch.sequence = (dispatch.sequence || 0) + 1;
+    tasks[readyTask.id] = {
+      ...previous,
+      id: readyTask.id,
+      // Persist only the planner-declared role: `task finish` feeds this value into
+      // evidence validation, where 'implementation' rejects every test-file edit.
+      role: readyTask.role,
+      title: readyTask.title,
+      status: 'dispatched',
+      promptPath: displayPrompt,
+      evidencePath: displayEvidence,
+      workingDir: displayWorkingDir,
+      coveredAcs: readyTask.coveredAcs || [],
+      dependencies: readyTask.dependencies || [],
+      sequence: dispatch.sequence,
+      dispatchedAt
+    };
+    if (wtInfo) {
+      tasks[readyTask.id].worktree = wtInfo.worktreeRel;
+      tasks[readyTask.id].worktreeBranch = wtInfo.branch;
+    }
+
+    const dispatchPayload = harnessAdapters.formatDispatch(adapterName, {
+      taskId: readyTask.id,
+      role: taskRole,
+      title: readyTask.title,
+      promptFile: displayPrompt,
+      promptContent: rendered.promptContent,
+      model: taskModel,
+      effort: taskEffort
+    }, dispatchOptions);
+
+    tasks[readyTask.id].harnessAdapter = dispatchPayload.harness;
+    tasks[readyTask.id].model = dispatchPayload.model;
+    tasks[readyTask.id].effort = dispatchPayload.effort;
+    tasks[readyTask.id].requestedEffort = dispatchPayload.requestedEffort;
+    tasks[readyTask.id].effectiveEffort = dispatchPayload.effectiveEffort;
+    const taskModelEffort = formatModelEffortInstruction(dispatchPayload.model, dispatchPayload.effort);
+
+    const envelope = {
+      runId: state.runId,
+      specSlug,
+      taskId: readyTask.id,
+      role: taskRole,
+      title: readyTask.title,
+      status: 'dispatched',
+      sequence: dispatch.sequence,
+      promptFile: displayPrompt,
+      promptBytes: rendered.promptBytes,
+      evidenceFile: displayEvidence,
+      specPath: specPath || state.specPath,
+      workingDir: displayWorkingDir,
+      acIds: readyTask.coveredAcs || [],
+      dependencies: readyTask.dependencies || [],
+      harness: dispatchPayload,
+      subagentBrief: `Spawn one subagent for this task only. Give it: read ${sandboxed ? `"${displayPrompt}"` : displayPrompt} and execute it exactly as written, then report back per its report contract.${taskModelEffort ? ` ${taskModelEffort}` : ''}${sandboxed ? ` Run every command with cwd "${displayWorkingDir}". Sandbox fence: exclusive write directory and working directory "${displayWorkingDir}"; never write outside the fence, to the source workspace, OS locations, or through the linked node_modules junction.` : ''}`,
+      finishCommand: `node "${runCommandPath()}" task finish --run-id ${state.runId} --task ${readyTask.id} --evidence ${evidenceArg}${rootFlag}`
+    };
+    if (wtInfo) {
+      envelope.worktree = wtInfo.worktreeRel;
+      envelope.worktreeBranch = wtInfo.branch;
+    }
+    if (parallelFallbackReason) {
+      envelope.fallbackReason = parallelFallbackReason;
+    }
 
-  if (sandboxed) {
-    const fenceOpts = sandboxFenceOptionsFor(targetRoot, options);
-    const fenceRootValue = fenceOpts.fenceRoot || displayWorkingDir;
-    envelope.fenceRoot = fenceRootValue;
-    envelope.sandboxRoot = fenceRootValue;
-    envelope.cwd = fenceRootValue;
-    envelope.sandboxFence = sandbox.renderSandboxFence({ fenceRoot: fenceRootValue, sourceRoot: fenceOpts.sourceRoot || undefined });
+    if (sandboxed) {
+      const fenceOpts = sandboxFenceOptionsFor(targetRoot, options);
+      const fenceRootValue = fenceOpts.fenceRoot || displayWorkingDir;
+      envelope.fenceRoot = fenceRootValue;
+      envelope.sandboxRoot = fenceRootValue;
+      envelope.cwd = fenceRootValue;
+      envelope.sandboxFence = sandbox.renderSandboxFence({ fenceRoot: fenceRootValue, sourceRoot: fenceOpts.sourceRoot || undefined });
+    }
+    envelopes.push(envelope);
   }
 
-  return { ok: true, state, envelope, sequence: dispatch.sequence };
+  if (parallelMode) {
+    return { ok: true, state, envelopes, envelope: envelopes[0], sequence: dispatch.sequence };
+  }
+  return { ok: true, state, envelope: envelopes[0], sequence: dispatch.sequence };
 }
 
 function printDispatchEnvelope(envelope, state, options) {
@@ -4439,6 +4711,9 @@ function printDispatchEnvelope(envelope, state, options) {
   }
   console.log(`\n[Step 4: Dispatch] ${envelope.taskId} dispatched${envelope.role ? ` [role: ${envelope.role}]` : ''} (sequence ${envelope.sequence}, ${envelope.acIds.length} ACs, ${envelope.dependencies.length} dependency(ies)).`);
   console.log(`  Title:    ${envelope.title}`);
+  if (envelope.fallbackReason) {
+    console.log(`  Fallback: execMode=sequential reason=${envelope.fallbackReason}`);
+  }
   console.log(`  Prompt:   ${envelope.promptFile} (${envelope.promptBytes} bytes)`);
   console.log(`  Evidence: ${envelope.evidenceFile}`);
   console.log(`  Spec:     ${envelope.specPath}`);
@@ -4513,7 +4788,17 @@ function cmdTaskNext(options) {
   }
 
   stateManager.saveRunState(targetRoot, result.state);
-  printDispatchEnvelope(result.envelope, result.state, options);
+  if (Array.isArray(result.envelopes) && result.envelopes.length > 1) {
+    if (options.json) {
+      console.log(JSON.stringify(result.envelopes, null, 2));
+    } else {
+      for (const envelope of result.envelopes) {
+        printDispatchEnvelope(envelope, result.state, options);
+      }
+    }
+  } else {
+    printDispatchEnvelope(result.envelope, result.state, options);
+  }
   return 0;
 }
 
@@ -4549,11 +4834,12 @@ function cmdTaskAbandon(options) {
   }
 
   const dispatch = getDispatchRecord(state);
-  if (!dispatch.activeTaskId) {
+  const activeIds = Array.isArray(dispatch.activeTaskIds) ? dispatch.activeTaskIds : [];
+  if (!dispatch.activeTaskId && activeIds.length === 0) {
     console.error('[sdw-run task abandon] No task is currently dispatched.');
     return 1;
   }
-  if (dispatch.activeTaskId !== taskId) {
+  if (dispatch.activeTaskId !== taskId && !activeIds.includes(taskId)) {
     console.error(`[sdw-run task abandon] Task "${taskId}" is not the dispatched task. Active task: "${dispatch.activeTaskId}".`);
     return 1;
   }
@@ -4562,8 +4848,10 @@ function cmdTaskAbandon(options) {
   const record = step4.tasks[taskId] || { id: taskId };
   const abandonedAt = new Date().toISOString();
   dispatch.abandonments.push({ taskId, reason: String(reason).trim(), at: abandonedAt });
-  dispatch.activeTaskId = null;
-  dispatch.dispatchedAt = null;
+  const remainingActive = activeIds.filter(id => id !== taskId);
+  dispatch.activeTaskIds = remainingActive;
+  dispatch.activeTaskId = remainingActive[0] || null;
+  if (remainingActive.length === 0) dispatch.dispatchedAt = null;
   step4.tasks[taskId] = { ...record, status: 'pending', abandonedAt, abandonmentReason: String(reason).trim() };
   step4.status = 'awaiting_implementation';
   state.status = 'paused';
@@ -4667,10 +4955,14 @@ function cmdTaskFinish(options) {
   // Spec 028 AC9: only the dispatched task may be completed, which also rules out
   // out-of-order acceptance and a second worker finishing someone else's task.
   const dispatch = getDispatchRecord(state);
-  if (dispatch.activeTaskId !== taskId) {
-    console.error(dispatch.activeTaskId
-      ? `Error: Task "${taskId}" is not the dispatched task. Active task: "${dispatch.activeTaskId}". Finish or abandon "${dispatch.activeTaskId}" first.`
-      : `Error: No task is currently dispatched. Dispatch one with: node "${runCommandPath()}" task next --run-id ${state.runId}${followUpRootFlag(targetRoot)}`);
+  const activeIdsForFinish = Array.isArray(dispatch.activeTaskIds) ? dispatch.activeTaskIds : [];
+  if (dispatch.activeTaskId !== taskId && !activeIdsForFinish.includes(taskId)) {
+    const activeList = activeIdsForFinish.length > 0 ? activeIdsForFinish : (dispatch.activeTaskId ? [dispatch.activeTaskId] : []);
+    console.error(activeList.length > 1
+      ? `Error: Task "${taskId}" is not an active dispatched task. Active task(s): "${activeList.join('", "')}". Finish or abandon an active task first.`
+      : (activeList.length === 1
+        ? `Error: Task "${taskId}" is not the dispatched task. Active task: "${activeList[0]}". Finish or abandon "${activeList[0]}" first.`
+        : `Error: No task is currently dispatched. Dispatch one with: node "${runCommandPath()}" task next --run-id ${state.runId}${followUpRootFlag(targetRoot)}`));
     return 1;
   }
 
@@ -5042,8 +5334,10 @@ function cmdTaskFinish(options) {
   delete previousTaskRecord.writeSetViolations;
   delete previousTaskRecord.exactFileFlags;
   delete previousTaskRecord.branchGuard;
-  dispatch.activeTaskId = null;
-  dispatch.dispatchedAt = null;
+  const remainingActive = (Array.isArray(dispatch.activeTaskIds) ? dispatch.activeTaskIds : []).filter(id => id !== taskId);
+  dispatch.activeTaskIds = remainingActive;
+  dispatch.activeTaskId = remainingActive[0] || null;
+  if (remainingActive.length === 0) dispatch.dispatchedAt = null;
   state.steps[4].tasks[taskId] = {
     ...previousTaskRecord,
     id: taskId,
@@ -5195,10 +5489,14 @@ function cmdResume(options) {
 
       if (implMode === 'subagent') {
         const dispatch = getDispatchRecord(state);
-        if (dispatch.activeTaskId) {
-          // AC31: re-emit the in-flight envelope so a lost dispatch is recoverable.
-          const activeRecord = (state.steps[4].tasks || {})[dispatch.activeTaskId] || {};
-          const activeTask = dagTasks.find(t => t.id === dispatch.activeTaskId) || {};
+        // AC31 + AC7: re-emit every in-flight wave envelope (read-only), so a
+        // lost dispatch is recoverable and the active set is preserved.
+        const activeIds = (Array.isArray(dispatch.activeTaskIds) && dispatch.activeTaskIds.length > 0)
+          ? dispatch.activeTaskIds
+          : (dispatch.activeTaskId ? [dispatch.activeTaskId] : []);
+        if (activeIds.length > 0) {
+          const resumeAdapter = (resumeConfig && resumeConfig.harness && resumeConfig.harness.adapter) || 'auto';
+          const resumeSandboxed = Boolean(sandbox.readMarker(targetRoot));
           let resumeSpecFrontmatter = {};
           if (state.specPath) {
             try {
@@ -5209,53 +5507,62 @@ function cmdResume(options) {
               }
             } catch (_) {}
           }
-          const resumeAdapter = (resumeConfig && resumeConfig.harness && resumeConfig.harness.adapter) || 'auto';
-          const resumeModel = activeRecord.model || activeTask.model || resumeSpecFrontmatter.model;
-          const resumeEffort = activeRecord.requestedEffort
-            || activeRecord.effort
-            || activeTask.effort
-            || resumeSpecFrontmatter.effort;
-          const resumeDispatch = harnessAdapters.formatDispatch(resumeAdapter, {
-            taskId: dispatch.activeTaskId,
-            role: activeRecord.role || activeTask.role || inferTaskRoleFromId(dispatch.activeTaskId),
-            title: activeRecord.title || activeTask.title || dispatch.activeTaskId,
-            promptFile: activeRecord.promptPath || null,
-            model: resumeModel,
-            effort: resumeEffort
-          }, { config: resumeConfig, env: options && options.env ? options.env : process.env, availableModels: (options && options.availableModels) || resumeConfig.availableModels });
-          const resumeModelEffort = formatModelEffortInstruction(resumeDispatch.model, resumeDispatch.effort);
-          const resumeSandboxed = Boolean(sandbox.readMarker(targetRoot));
-          const resumeWorkingDir = activeRecord.workingDir || '.';
-
-          const envelope = {
-            runId: state.runId,
-            specSlug: state.specSlug,
-            taskId: dispatch.activeTaskId,
-            title: activeRecord.title || activeTask.title || dispatch.activeTaskId,
-            status: 'dispatched',
-            sequence: dispatch.sequence,
-            promptFile: activeRecord.promptPath || null,
-            promptBytes: null,
-            evidenceFile: activeRecord.evidencePath || null,
-            specPath: state.specPath,
-            workingDir: activeRecord.workingDir || '.',
-            acIds: activeRecord.coveredAcs || activeTask.coveredAcs || [],
-            dependencies: activeRecord.dependencies || activeTask.dependencies || [],
-            harness: resumeDispatch,
-            subagentBrief: `Spawn one subagent for this task only. Give it: read ${activeRecord.promptPath} and execute it exactly as written, then report back per its report contract.${resumeModelEffort ? ` ${resumeModelEffort}` : ''}${resumeSandboxed ? ` Run every command with cwd "${resumeWorkingDir}". Sandbox fence: exclusive write directory and working directory "${resumeWorkingDir}"; never write outside the fence, to the source workspace, OS locations, or through the linked node_modules junction.` : ''}`,
-            finishCommand: `node "${runCommandPath()}" task finish --run-id ${state.runId} --task ${dispatch.activeTaskId} --evidence ${sandbox.readMarker(targetRoot) ? `"${activeRecord.evidencePath}"` : activeRecord.evidencePath}${followUpRootFlag(targetRoot)}`
-          };
-          if (resumeSandboxed) {
-            const fenceOpts = sandboxFenceOptionsFor(targetRoot, options);
-            const fenceRootValue = fenceOpts.fenceRoot || resumeWorkingDir;
-            envelope.fenceRoot = fenceRootValue;
-            envelope.sandboxRoot = fenceRootValue;
-            envelope.cwd = fenceRootValue;
-            envelope.sandboxFence = sandbox.renderSandboxFence({ fenceRoot: fenceRootValue, sourceRoot: fenceOpts.sourceRoot || undefined });
+          for (const activeTaskId of activeIds) {
+            const activeRecord = (state.steps[4].tasks || {})[activeTaskId] || {};
+            const activeTask = dagTasks.find(t => t.id === activeTaskId) || {};
+            const resumeModel = activeRecord.model || activeTask.model || resumeSpecFrontmatter.model;
+            const resumeEffort = activeRecord.requestedEffort
+              || activeRecord.effort
+              || activeTask.effort
+              || resumeSpecFrontmatter.effort;
+            const resumeDispatch = harnessAdapters.formatDispatch(resumeAdapter, {
+              taskId: activeTaskId,
+              role: activeRecord.role || activeTask.role || inferTaskRoleFromId(activeTaskId),
+              title: activeRecord.title || activeTask.title || activeTaskId,
+              promptFile: activeRecord.promptPath || null,
+              model: resumeModel,
+              effort: resumeEffort
+            }, { config: resumeConfig, env: options && options.env ? options.env : process.env, availableModels: (options && options.availableModels) || resumeConfig.availableModels });
+            const resumeModelEffort = formatModelEffortInstruction(resumeDispatch.model, resumeDispatch.effort);
+            const resumeWorkingDir = activeRecord.workingDir || '.';
+
+            const envelope = {
+              runId: state.runId,
+              specSlug: state.specSlug,
+              taskId: activeTaskId,
+              title: activeRecord.title || activeTask.title || activeTaskId,
+              status: 'dispatched',
+              sequence: dispatch.sequence,
+              promptFile: activeRecord.promptPath || null,
+              promptBytes: null,
+              evidenceFile: activeRecord.evidencePath || null,
+              specPath: state.specPath,
+              workingDir: activeRecord.workingDir || '.',
+              acIds: activeRecord.coveredAcs || activeTask.coveredAcs || [],
+              dependencies: activeRecord.dependencies || activeTask.dependencies || [],
+              harness: resumeDispatch,
+              subagentBrief: `Spawn one subagent for this task only. Give it: read ${activeRecord.promptPath} and execute it exactly as written, then report back per its report contract.${resumeModelEffort ? ` ${resumeModelEffort}` : ''}${resumeSandboxed ? ` Run every command with cwd "${resumeWorkingDir}". Sandbox fence: exclusive write directory and working directory "${resumeWorkingDir}"; never write outside the fence, to the source workspace, OS locations, or through the linked node_modules junction.` : ''}`,
+              finishCommand: `node "${runCommandPath()}" task finish --run-id ${state.runId} --task ${activeTaskId} --evidence ${resumeSandboxed ? `"${activeRecord.evidencePath}"` : activeRecord.evidencePath}${followUpRootFlag(targetRoot)}`
+            };
+            if (resumeSandboxed) {
+              const fenceOpts = sandboxFenceOptionsFor(targetRoot, options);
+              const fenceRootValue = fenceOpts.fenceRoot || resumeWorkingDir;
+              envelope.fenceRoot = fenceRootValue;
+              envelope.sandboxRoot = fenceRootValue;
+              envelope.cwd = fenceRootValue;
+              envelope.sandboxFence = sandbox.renderSandboxFence({ fenceRoot: fenceRootValue, sourceRoot: fenceOpts.sourceRoot || undefined });
+            }
+            printDispatchEnvelope(envelope, state, options);
+          }
+          if (activeIds.length === 1) {
+            console.log(`\n[sdw-run resume] Task "${activeIds[0]}" is still in flight. If that worker is gone, release it with:`);
+            console.log(`  node "${runCommandPath()}" task abandon --run-id ${state.runId} --task ${activeIds[0]} --reason "<why>"${followUpRootFlag(targetRoot)}`);
+          } else {
+            console.log(`\n[sdw-run resume] ${activeIds.length} tasks are still in flight: ${activeIds.join(', ')}. If a worker is gone, release it with:`);
+            for (const activeTaskId of activeIds) {
+              console.log(`  node "${runCommandPath()}" task abandon --run-id ${state.runId} --task ${activeTaskId} --reason "<why>"${followUpRootFlag(targetRoot)}`);
+            }
           }
-          printDispatchEnvelope(envelope, state, options);
-          console.log(`\n[sdw-run resume] Task "${dispatch.activeTaskId}" is still in flight. If that worker is gone, release it with:`);
-          console.log(`  node "${runCommandPath()}" task abandon --run-id ${state.runId} --task ${dispatch.activeTaskId} --reason "<why>"${followUpRootFlag(targetRoot)}`);
           return 4;
         }
 
@@ -5347,17 +5654,37 @@ function cmdDagPreview(options) {
         ? Boolean(options.implementation.segregateTests)
         : configuredSegregate);
   const testPatterns = (config.implementation && config.implementation.testPatterns) || undefined;
+  // Spec 00161 AC8/AC10/AC11: resolve the planner small-work threshold first,
+  // then any worktree/sandbox/turbo fallback, and report the named reason.
+  const parallelEnabled = Boolean(config && config.enableParallelDAG === true);
+  const minAcs = dagPlanner.resolveParallelDagMinAcs({ config });
+  const acCount = dagPlanner.parseAcceptanceCriteria(specContent).length;
+  let previewFallbackReason = null;
+  let previewConfig = config;
+  if (parallelEnabled) {
+    if (acCount < minAcs) {
+      previewFallbackReason = 'small-work';
+    } else {
+      const worktreeReason = resolveWorktreeFallbackReason({ targetRoot, config, options, state: null });
+      if (worktreeReason) {
+        previewFallbackReason = worktreeReason;
+        previewConfig = { ...config, enableParallelDAG: false };
+      }
+    }
+  }
   const plan = dagPlanner.generateDagPlan(specContent, {
     slug,
     blueprint: namedFiles.length > 0 ? { targetFiles: namedFiles } : undefined,
     targetRoot,
     segregateTests,
     testPatterns,
-    config,
+    config: previewConfig,
     quiet: true
   });
+  const effectiveFallbackReason = previewFallbackReason || plan.fallbackReason || null;
   const previewPlan = {
     ...plan,
+    ...(effectiveFallbackReason ? { fallbackReason: effectiveFallbackReason } : {}),
     tasks: (plan.tasks || []).map((task) => ({
       ...task,
       acIds: task.coveredAcs || task.acIds || [],
@@ -5373,6 +5700,9 @@ function cmdDagPreview(options) {
 
   const level = plan.complexity && (typeof plan.complexity === 'string' ? plan.complexity : plan.complexity.level);
   console.log(`[dag preview] complexity=${level || 'unknown'} execMode=${plan.execMode || 'sequential'} tasks=${plan.taskCount !== undefined ? plan.taskCount : plan.totalTasks}`);
+  if (effectiveFallbackReason) {
+    console.log(`[dag preview] fallbackReason=${effectiveFallbackReason} execMode=${plan.execMode || 'sequential'}`);
+  }
   if (plan.refused) {
     console.log(`[dag preview] ${plan.error || plan.reason || 'refused'}`);
     for (const entry of plan.splitProposal || []) {
@@ -5450,8 +5780,12 @@ function cmdStatus(options) {
     }
   }
 
+  const parallelFallbackReason = resolveStateParallelFallbackReason(targetRoot, state);
   if (options.json) {
-    console.log(JSON.stringify(state, null, 2));
+    const reportedState = parallelFallbackReason
+      ? { ...state, parallelFallbackReason }
+      : state;
+    console.log(JSON.stringify(reportedState, null, 2));
     return 0;
   }
 
@@ -5469,6 +5803,9 @@ function cmdStatus(options) {
   }
   console.log(`Status:       ${state.status}`);
   console.log(`Current Step: ${state.currentStep}/${state.totalSteps}`);
+  if (parallelFallbackReason) {
+    console.log(`Parallel DAG: execMode=sequential reason=${parallelFallbackReason}`);
+  }
   console.log(`Score:        ${state.score !== null ? `${state.score}/10` : 'Not evaluated yet'}`);
   console.log(`Created:      ${state.createdAt}`);
   console.log(`Updated:      ${state.updatedAt}`);
diff --git a/skills/sdw-run/scripts/state_manager.cjs b/skills/sdw-run/scripts/state_manager.cjs
index b28d313..ac09365 100644
--- a/skills/sdw-run/scripts/state_manager.cjs
+++ b/skills/sdw-run/scripts/state_manager.cjs
@@ -149,7 +149,7 @@ function createRunState(options) {
       1: { name: 'derivation', status: 'pending', startedAt: null, completedAt: null, output: null, artifact: null },
       2: { name: 'refinement', status: 'pending', startedAt: null, completedAt: null, output: null, artifact: null },
       3: { name: 'dag_generation', status: 'pending', startedAt: null, completedAt: null, output: null, artifact: null },
-      4: { name: 'implementation', status: 'pending', startedAt: null, completedAt: null, output: null, artifact: null, tasks: {}, gates: {}, dispatch: { activeTaskId: null, sequence: 0, dispatchedAt: null, abandonments: [] } },
+      4: { name: 'implementation', status: 'pending', startedAt: null, completedAt: null, output: null, artifact: null, tasks: {}, gates: {}, dispatch: { activeTaskId: null, activeTaskIds: [], sequence: 0, dispatchedAt: null, abandonments: [] } },
       5: { name: 'scoring', status: 'pending', startedAt: null, completedAt: null, output: null, artifact: null },
       6: { name: 'delivery_commit', status: 'pending', startedAt: null, completedAt: null, output: null, artifact: null },
       7: { name: 'code_review', status: 'pending', startedAt: null, completedAt: null, output: null, artifact: null },
diff --git a/tests/sdw_00161_parallel_dag_config.test.cjs b/tests/sdw_00161_parallel_dag_config.test.cjs
new file mode 100644
index 0000000..e18b64d
--- /dev/null
+++ b/tests/sdw_00161_parallel_dag_config.test.cjs
@@ -0,0 +1,160 @@
+'use strict';
+
+// Spec 00161 (issue #234), task-1-test lane. AC1/AC2 config surface.
+// AC1: `enableParallelDAG` absent/false resolves to exactly false everywhere.
+// AC2: a non-boolean `enableParallelDAG` makes `sdw-config check` fail naming the key.
+// These are TDD-red today: the key is absent from the validator, the defaults,
+// both published schema copies, and the config template. No production code is
+// modified here; fixtures are hermetic temp projects.
+
+const test = require('node:test');
+const assert = require('node:assert/strict');
+const fs = require('node:fs');
+const os = require('node:os');
+const path = require('node:path');
+const { spawnSync } = require('node:child_process');
+
+const sdwConfig = require('../skills/sdw-config/scripts/sdw_config.cjs');
+const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
+
+const REPO_ROOT = path.resolve(__dirname, '..');
+const CONFIG_CLI = path.join(REPO_ROOT, 'skills', 'sdw-config', 'scripts', 'sdw_config.cjs');
+const SKILLS_ROOT = path.join(REPO_ROOT, 'skills');
+const SCHEMA_COPIES = [
+  '.sdw/config.schema.json',
+  'skills/sdw-config/references/config.schema.json'
+];
+
+function withCapturedConsole(fn) {
+  const origLog = console.log;
+  const origErr = console.error;
+  const origWarn = console.warn;
+  const lines = [];
+  console.log = (...a) => { lines.push(a.join(' ')); };
+  console.error = (...a) => { lines.push(a.join(' ')); };
+  console.warn = (...a) => { lines.push(a.join(' ')); };
+  try {
+    const code = fn();
+    return { code, output: lines.join('\n') };
+  } finally {
+    console.log = origLog;
+    console.error = origErr;
+    console.warn = origWarn;
+  }
+}
+
+function initProject() {
+  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00161-config-'));
+  withCapturedConsole(() => sdwConfig.cmdInit({ root }));
+  return root;
+}
+
+function readConfig(root) {
+  return JSON.parse(fs.readFileSync(path.join(root, '.sdw', 'config.json'), 'utf8'));
+}
+
+function writeConfig(root, config) {
+  fs.writeFileSync(path.join(root, '.sdw', 'config.json'), `${JSON.stringify(config, null, 2)}\n`, 'utf8');
+}
+
+// Drive the real `sdw-config check` command, not just the validator function.
+function runCheck(root, args = []) {
+  const env = { ...process.env };
+  delete env.NODE_TEST_CONTEXT;
+  const res = spawnSync(process.execPath, [CONFIG_CLI, 'check', '--root', root, '--skills-root', SKILLS_ROOT, ...args], {
+    encoding: 'utf8',
+    env
+  });
+  assert.equal(res.error || null, null, `check subprocess spawned cleanly: ${res.error}`);
+  return {
+    status: res.status,
+    stdout: res.stdout || '',
+    stderr: res.stderr || '',
+    combined: `${res.stdout || ''}\n${res.stderr || ''}`
+  };
+}
+
+test('00161 AC1 (red): enableParallelDAG absent or false resolves to exactly false on every config surface', () => {
+  assert.strictEqual(
+    sdwConfig.DEFAULT_CONFIG.enableParallelDAG,
+    false,
+    'DEFAULT_CONFIG declares enableParallelDAG as exactly false'
+  );
+
+  const embedded = sdwConfig.DEFAULT_SCHEMA;
+  assert.ok(embedded.properties.enableParallelDAG, 'DEFAULT_SCHEMA declares enableParallelDAG');
+  assert.strictEqual(embedded.properties.enableParallelDAG.type, 'boolean', 'the embedded schema types it as boolean');
+  assert.strictEqual(embedded.properties.enableParallelDAG.default, false, 'the embedded schema defaults it to exactly false');
+
+  for (const rel of SCHEMA_COPIES) {
+    const schema = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, rel), 'utf8'));
+    assert.ok(schema.properties.enableParallelDAG, `${rel} declares enableParallelDAG`);
+    assert.strictEqual(schema.properties.enableParallelDAG.type, 'boolean', `${rel} types it as boolean`);
+    assert.strictEqual(schema.properties.enableParallelDAG.default, false, `${rel} defaults it to exactly false`);
+  }
+
+  const root = initProject();
+  try {
+    const template = readConfig(root);
+    assert.strictEqual(template.enableParallelDAG, false, 'the init template writes enableParallelDAG as exactly false');
+
+    // Absent key: both config consumers resolve the exact fallback false.
+    delete template.enableParallelDAG;
+    writeConfig(root, template);
+    assert.strictEqual(sdwConfig.loadConfig(root).enableParallelDAG, false, 'sdw-config loadConfig resolves an absent key to exactly false');
+    assert.strictEqual(sdwRun.loadProjectConfig(root, {}).enableParallelDAG, false, 'sdw-run loadProjectConfig resolves an absent key to exactly false');
+
+    // Explicit false is preserved, and explicit true is read (not hardcoded false).
+    template.enableParallelDAG = false;
+    writeConfig(root, template);
+    assert.strictEqual(sdwConfig.loadConfig(root).enableParallelDAG, false, 'explicit false stays false');
+    template.enableParallelDAG = true;
+    writeConfig(root, template);
+    assert.strictEqual(sdwConfig.loadConfig(root).enableParallelDAG, true, 'explicit true is read as true');
+    assert.strictEqual(sdwRun.loadProjectConfig(root, {}).enableParallelDAG, true, 'sdw-run reads an explicit true');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('00161 AC2 (red): sdw-config check fails and names enableParallelDAG for non-boolean values', () => {
+  const root = initProject();
+  try {
+    const base = readConfig(root);
+    delete base.enableParallelDAG;
+    writeConfig(root, base);
+    const baseline = runCheck(root);
+    assert.strictEqual(baseline.status, 0, `an absent key still passes check: ${baseline.combined}`);
+
+    for (const bad of ['yes', 1, { mode: 'on' }]) {
+      const config = readConfig(root);
+      config.enableParallelDAG = bad;
+      writeConfig(root, config);
+
+      const plain = runCheck(root);
+      assert.notStrictEqual(plain.status, 0,
+        `check exits non-zero for enableParallelDAG=${JSON.stringify(bad)}`);
+      assert.match(plain.combined, /enableParallelDAG/,
+        `plain check output names the offending key (got: ${plain.combined})`);
+
+      const json = runCheck(root, ['--json']);
+      assert.notStrictEqual(json.status, 0,
+        `check --json exits non-zero for enableParallelDAG=${JSON.stringify(bad)}`);
+      assert.match(json.stdout, /enableParallelDAG/,
+        `check --json output names the offending key (got: ${json.stdout})`);
+    }
+
+    // A genuine boolean is accepted; the validator is not rejecting presence.
+    const valid = readConfig(root);
+    valid.enableParallelDAG = true;
+    writeConfig(root, valid);
+    const booleanCheck = runCheck(root);
+    assert.strictEqual(booleanCheck.status, 0, `boolean true passes check: ${booleanCheck.combined}`);
+    const falseCheckConfig = readConfig(root);
+    falseCheckConfig.enableParallelDAG = false;
+    writeConfig(root, falseCheckConfig);
+    assert.strictEqual(runCheck(root).status, 0, 'boolean false passes check');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
diff --git a/tests/sdw_00161_parallel_dag_dispatch.test.cjs b/tests/sdw_00161_parallel_dag_dispatch.test.cjs
new file mode 100644
index 0000000..569d25c
--- /dev/null
+++ b/tests/sdw_00161_parallel_dag_dispatch.test.cjs
@@ -0,0 +1,342 @@
+'use strict';
+
+// Spec 00161 (issue #234), task-1-test lane. AC1/AC3 dispatch surface.
+// AC1: absent/false key keeps today's one-task-at-a-time sequential dispatch,
+// byte-for-byte prompt output included.
+// AC3: with enableParallelDAG true and a wave of pairwise-disjoint tasks,
+// `task next` emits one envelope per wave task, each bound to its own worktree.
+// TDD-red today: dispatchNextTask hardcodes useWorktrees:false and emits a
+// single envelope; no worktree is created. No production code is modified here.
+
+const test = require('node:test');
+const assert = require('node:assert/strict');
+const fs = require('node:fs');
+const os = require('node:os');
+const path = require('node:path');
+const { execSync } = require('node:child_process');
+
+const dagPlanner = require('../skills/sdw-run/scripts/dag_planner.cjs');
+const stateManager = require('../skills/sdw-run/scripts/state_manager.cjs');
+const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
+const { installJudgeEnv } = require('./fixtures/judge_env.cjs');
+
+installJudgeEnv();
+
+const SLUG = 'fixture-00161';
+const RUN_ID = 'run-00161-fixed';
+const SPEC_REL = '.sdw/specs/00161-fixture.md';
+
+function withCapturedConsole(fn) {
+  const origLog = console.log;
+  const origErr = console.error;
+  const origWarn = console.warn;
+  const lines = [];
+  console.log = (...a) => { lines.push(a.join(' ')); };
+  console.error = (...a) => { lines.push(a.join(' ')); };
+  console.warn = (...a) => { lines.push(a.join(' ')); };
+  try {
+    const code = fn();
+    return { code, output: lines.join('\n') };
+  } finally {
+    console.log = origLog;
+    console.error = origErr;
+    console.warn = origWarn;
+  }
+}
+
+function buildSpec(acCount, files) {
+  const acs = Array.from({ length: acCount }, (_, i) => `- AC${i + 1}: The system shall handle cli state git item${i + 1}.`);
+  return [
+    '---',
+    `slug: ${SLUG}`,
+    `title: "${SLUG}"`,
+    '---',
+    '# Specification',
+    '',
+    '## Description',
+    'Exercises a complex wave of pairwise disjoint production files.',
+    '',
+    '## Target Files',
+    ...files.map((f) => `- \`${f}\``),
+    '',
+    '## Acceptance Criteria',
+    ...acs,
+    ''
+  ].join('\n');
+}
+
+// Nine criteria + three touchpoints => complex; six files chunk into three
+// disjoint unit write sets under the default dag thresholds (5/5/3), with
+// segregateTests:false so no test/impl pair can enter the wave.
+function setupFixture(options = {}) {
+  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00161-dispatch-'));
+  const files = Array.from({ length: 6 }, (_, i) => `src/file${i + 1}.cjs`);
+  const spec = buildSpec(9, files);
+  const acs = dagPlanner.parseAcceptanceCriteria(spec);
+  fs.mkdirSync(path.join(root, '.sdw', 'specs'), { recursive: true });
+  fs.writeFileSync(path.join(root, SPEC_REL), spec, 'utf8');
+  for (const file of files) {
+    fs.mkdirSync(path.join(root, path.dirname(file)), { recursive: true });
+    fs.writeFileSync(path.join(root, file), '// baseline\n', 'utf8');
+  }
+  fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify({
+    specsDir: '{projectRoot}/.sdw/specs',
+    implementation: { mode: 'subagent', segregateTests: false },
+    dag: { maxUnits: 5, maxAcsPerUnit: 5, maxFilesPerUnit: 3 },
+    ...(options.enableParallelDAG !== undefined ? { enableParallelDAG: options.enableParallelDAG } : {}),
+    ...(options.useWorktrees !== undefined ? { useWorktrees: options.useWorktrees } : {})
+  }, null, 2), 'utf8');
+
+  execSync('git init -q', { cwd: root, stdio: 'ignore' });
+  execSync('git config user.email test@example.com', { cwd: root, stdio: 'ignore' });
+  execSync('git config user.name "SDW Test"', { cwd: root, stdio: 'ignore' });
+  execSync('git add -A', { cwd: root, stdio: 'ignore' });
+  execSync('git commit -qm baseline', { cwd: root, stdio: 'ignore' });
+
+  // Let the planner read the same config the dispatcher will read, so an
+  // implemented enableParallelDAG toggle affects the planned wave too.
+  const config = sdwRun.loadProjectConfig(root, {});
+  const plan = dagPlanner.generateDagPlan(spec, {
+    slug: SLUG,
+    blueprint: { targetFiles: files },
+    targetRoot: root,
+    segregateTests: false,
+    config,
+    quiet: true
+  });
+  assert.notEqual(plan.refused, true, `the disjoint fixture must plan cleanly: ${plan.error || ''}`);
+
+  const state = stateManager.createRunState({ root, specPath: SPEC_REL, slug: SLUG, runId: RUN_ID, overwrite: true });
+  state.specPath = SPEC_REL;
+  state.status = 'paused';
+  state.currentStep = 4;
+  state.dagTasks = plan.tasks;
+  state.steps[3].status = 'completed';
+  state.steps[3].output = plan;
+  state.steps[4].status = 'awaiting_implementation';
+  if (options.effectiveWorktrees) {
+    // Simulate a run created with worktrees effective for parallel DAG work.
+    state.useWorktrees = true;
+    state.worktreeDecision = { effective: true, source: 'parallel-dag' };
+    state.runtimeOverrides = { useWorktrees: true, worktreesSource: 'parallel-dag' };
+  }
+  stateManager.saveRunState(root, state);
+  return { root, spec, acs, files, plan, stateFile: stateManager.getStateFilePath(root, RUN_ID) };
+}
+
+function freshState(stateFile) {
+  return JSON.parse(fs.readFileSync(stateFile, 'utf8'));
+}
+
+// `task next --json` currently prints one envelope object. Accept an array or
+// NDJSON too so the assertion pins behavior, not the serialization choice.
+function parseEnvelopes(output) {
+  const trimmed = output.trim();
+  if (!trimmed) return [];
+  try {
+    const parsed = JSON.parse(trimmed);
+    if (Array.isArray(parsed)) return parsed;
+    if (parsed && typeof parsed === 'object') {
+      if (Array.isArray(parsed.envelopes)) return parsed.envelopes;
+      if (Array.isArray(parsed.tasks)) return parsed.tasks;
+      return [parsed];
+    }
+  } catch (_) { /* try NDJSON below */ }
+  const lines = trimmed.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
+  let parsedLines;
+  try {
+    parsedLines = lines.map((l) => JSON.parse(l));
+  } catch (_) {
+    throw new Error(`Unparseable task next --json output: ${trimmed.slice(0, 500)}`);
+  }
+  return parsedLines.reduce((all, entry) => {
+    if (Array.isArray(entry)) return all.concat(entry);
+    if (entry && Array.isArray(entry.envelopes)) return all.concat(entry.envelopes);
+    return all.concat([entry]);
+  }, []);
+}
+
+function envelopesOfDispatch(result) {
+  if (Array.isArray(result.envelopes)) return result.envelopes;
+  if (Array.isArray(result.envelope)) return result.envelope;
+  return result.envelope ? [result.envelope] : [];
+}
+
+function pairKey(a, b) {
+  return [a, b].sort().join('|');
+}
+
+// The expected wave is derived from the planner's own disjointness record (or
+// explicit parallelizable flags), so it stays stable before and after the
+// planner starts emitting a real parallel wave.
+function coDispatchableIds(plan) {
+  const tasks = (plan && plan.tasks) || [];
+  const record = (plan && (plan.taskFileDisjointness || plan.fileDisjointness)) || {};
+  const flagged = tasks.filter((t) => t.parallelizable === true).map((t) => t.id);
+  if (flagged.length >= 2) return flagged;
+  const disjoint = new Set();
+  for (const pair of (record.disjointPairs || [])) {
+    if (Array.isArray(pair) && pair.length >= 2) disjoint.add(pairKey(pair[0], pair[1]));
+  }
+  const chosen = [];
+  for (const task of tasks) {
+    if (chosen.every((id) => disjoint.has(pairKey(id, task.id)))) chosen.push(task.id);
+  }
+  return chosen;
+}
+
+function worktreeBinding(root, runId, envelope) {
+  const expected = `.sdw/worktrees/${runId}/${envelope.taskId}`.replace(/\\/g, '/');
+  const candidates = [
+    envelope.worktree,
+    envelope.worktreeRel,
+    envelope.taskWorktree,
+    envelope.taskWorktreeRel,
+    envelope.workingDir,
+    envelope.cwd
+  ].filter((v) => typeof v === 'string' && v.trim()).map((v) => v.replace(/\\/g, '/'));
+  const matched = candidates.find((v) => v === expected || v.endsWith(`/${expected}`)) || null;
+  const abs = matched ? path.resolve(root, matched.replace(/^\.?\//, '')) : null;
+  const isDir = Boolean(abs && fs.existsSync(abs) && fs.statSync(abs).isDirectory());
+  return { expected, matched, isDir };
+}
+
+// --------------------------------------------------------------------- AC1 ---
+
+test('00161 AC1: absent and false keys dispatch one task with identical sequential output', () => {
+  const fixture = setupFixture();
+  try {
+    assert.equal(fixture.plan.execMode, 'sequential', 'plan records execMode sequential with the key absent');
+    assert.ok(
+      fixture.plan.tasks.every((t) => t.parallelizable === false),
+      'every task stays parallelizable:false with the key absent'
+    );
+
+    const baseConfig = sdwRun.loadProjectConfig(fixture.root, {});
+    const absentConfig = { ...baseConfig };
+    delete absentConfig.enableParallelDAG;
+    const falseConfig = { ...baseConfig, enableParallelDAG: false };
+
+    const dispatch = (config) => sdwRun.dispatchNextTask({
+      targetRoot: fixture.root,
+      state: freshState(fixture.stateFile),
+      dagPlan: { tasks: fixture.plan.tasks },
+      specAcs: fixture.acs,
+      specSlug: SLUG,
+      specPath: SPEC_REL,
+      options: {},
+      config
+    });
+
+    const absentResult = dispatch(absentConfig);
+    assert.equal(absentResult.ok, true, 'absent key dispatches normally');
+    const absentEnvelopes = envelopesOfDispatch(absentResult);
+    assert.equal(absentEnvelopes.length, 1, 'absent key emits exactly one dispatch envelope');
+    const absentEnvelope = absentEnvelopes[0];
+    const absentPromptPath = path.join(fixture.root, absentEnvelope.promptFile);
+    const absentPrompt = fs.readFileSync(absentPromptPath, 'utf8');
+    // buildProjectContextSection treats earlier prompt files as history, so
+    // remove this one before the second render to compare like-for-like input.
+    fs.rmSync(absentPromptPath, { force: true });
+
+    const falseResult = dispatch(falseConfig);
+    assert.equal(falseResult.ok, true, 'explicit false dispatches normally');
+    const falseEnvelopes = envelopesOfDispatch(falseResult);
+    assert.equal(falseEnvelopes.length, 1, 'explicit false emits exactly one dispatch envelope');
+    const falseEnvelope = falseEnvelopes[0];
+    const falsePrompt = fs.readFileSync(path.join(fixture.root, falseEnvelope.promptFile), 'utf8');
+
+    assert.equal(falsePrompt, absentPrompt, 'prompt bytes are identical for absent and false (byte-identical default)');
+    assert.equal(falseEnvelope.promptBytes, absentEnvelope.promptBytes, 'promptBytes is identical for absent and false');
+    assert.equal(falseEnvelope.taskId, absentEnvelope.taskId, 'the same single task is dispatched');
+    assert.equal(falseEnvelope.sequence, absentEnvelope.sequence, 'the same sequence is recorded');
+    assert.equal(absentEnvelope.workingDir, '.', 'sequential dispatch stays in the primary working tree');
+    assert.equal(falseEnvelope.workingDir, '.', 'explicit false stays in the primary working tree');
+    assert.equal(
+      fs.existsSync(path.join(fixture.root, '.sdw', 'worktrees')),
+      false,
+      'absent/false dispatch creates no task worktree'
+    );
+  } finally {
+    fs.rmSync(fixture.root, { recursive: true, force: true });
+  }
+});
+
+test('00161 AC1: task next is one-at-a-time when enableParallelDAG is absent', () => {
+  const fixture = setupFixture();
+  try {
+    const first = withCapturedConsole(() => sdwRun.cmdTaskNext({ root: fixture.root, runId: RUN_ID, json: true }));
+    assert.equal(first.code, 0, `first task next succeeds: ${first.output}`);
+    const envelopes = parseEnvelopes(first.output);
+    assert.equal(envelopes.length, 1, `one envelope per task next while sequential: ${first.output}`);
+    const afterFirst = stateManager.loadRunState(fixture.root, RUN_ID);
+    assert.equal(afterFirst.steps[4].dispatch.sequence, 1, 'the dispatch sequence advances once');
+    assert.ok(afterFirst.steps[4].dispatch.activeTaskId, 'the single dispatched task is active');
+
+    const second = withCapturedConsole(() => sdwRun.cmdTaskNext({ root: fixture.root, runId: RUN_ID }));
+    assert.equal(second.code, 1, 'a second dispatch is refused while one task is in flight');
+    assert.match(second.output, /already dispatched/i, `the refusal names the in-flight task: ${second.output}`);
+  } finally {
+    fs.rmSync(fixture.root, { recursive: true, force: true });
+  }
+});
+
+// --------------------------------------------------------------------- AC3 ---
+
+test('00161 AC3 (red): parallel task next emits one envelope per disjoint wave task, each in its own worktree', () => {
+  const fixture = setupFixture({ enableParallelDAG: true, useWorktrees: true, effectiveWorktrees: true });
+  try {
+    const expectedIds = coDispatchableIds(fixture.plan);
+    assert.ok(
+      expectedIds.length >= 2,
+      `the fixture must hold a multi-task disjoint wave; got ${JSON.stringify(expectedIds)}`
+    );
+
+    // Precondition: the selected wave tasks have pairwise disjoint write sets.
+    for (let i = 0; i < expectedIds.length; i += 1) {
+      for (let j = i + 1; j < expectedIds.length; j += 1) {
+        const a = fixture.plan.tasks.find((t) => t.id === expectedIds[i]);
+        const b = fixture.plan.tasks.find((t) => t.id === expectedIds[j]);
+        const shared = (a.targetFiles || []).filter((f) => (b.targetFiles || []).includes(f));
+        assert.deepEqual(shared, [], `${a.id} and ${b.id} are pairwise disjoint`);
+      }
+    }
+
+    const next = withCapturedConsole(() => sdwRun.cmdTaskNext({ root: fixture.root, runId: RUN_ID, json: true }));
+    assert.equal(next.code, 0, `parallel task next succeeds: ${next.output}`);
+    const envelopes = parseEnvelopes(next.output);
+    assert.equal(
+      envelopes.length,
+      expectedIds.length,
+      `task next emits one envelope per wave task (expected ${expectedIds.length}): ${next.output}`
+    );
+    assert.deepEqual(
+      envelopes.map((e) => e.taskId).sort(),
+      [...expectedIds].sort(),
+      'the envelopes cover exactly the disjoint wave tasks'
+    );
+
+    const bindings = envelopes.map((e) => worktreeBinding(fixture.root, RUN_ID, e));
+    for (let i = 0; i < bindings.length; i += 1) {
+      assert.ok(
+        bindings[i].matched,
+        `envelope ${envelopes[i].taskId} is bound to ${bindings[i].expected}; got ${JSON.stringify({
+          workingDir: envelopes[i].workingDir,
+          worktree: envelopes[i].worktree
+        })}`
+      );
+      assert.equal(
+        bindings[i].isDir,
+        true,
+        `the worktree for ${envelopes[i].taskId} exists on disk at ${bindings[i].expected}`
+      );
+    }
+    assert.equal(
+      new Set(bindings.map((b) => b.matched)).size,
+      envelopes.length,
+      'each wave task is bound to its own distinct worktree'
+    );
+  } finally {
+    fs.rmSync(fixture.root, { recursive: true, force: true });
+  }
+});
diff --git a/tests/sdw_00161_parallel_dag_fallback_surfaces.test.cjs b/tests/sdw_00161_parallel_dag_fallback_surfaces.test.cjs
new file mode 100644
index 0000000..e6b6c99
--- /dev/null
+++ b/tests/sdw_00161_parallel_dag_fallback_surfaces.test.cjs
@@ -0,0 +1,354 @@
+'use strict';
+
+// Spec 00161 (issue #234), task-4-test lane. AC10: when enableParallelDAG is
+// true but worktrees are not effective (--no-worktrees, sandbox, turbo,
+// non-git workspace) or worktree creation fails, dispatch falls back to a
+// single sequential task and the exact named reason appears on every reporting
+// surface: next dispatch output, dag preview (text and --json), Step 3 artifact,
+// status, and the run/dry-run console.
+//
+// TDD-red today: only the sandbox cause is wired through; the other causes
+// still emit no fallbackReason, and status, preview, dry-run and the Step 3
+// artifact carry no reason at all. No production code is modified here.
+// Hermetic: temp git / non-git directories only; no network, no gh.
+
+const test = require('node:test');
+const assert = require('node:assert/strict');
+const fs = require('node:fs');
+const os = require('node:os');
+const path = require('node:path');
+const { execSync } = require('node:child_process');
+
+const dagPlanner = require('../skills/sdw-run/scripts/dag_planner.cjs');
+const stateManager = require('../skills/sdw-run/scripts/state_manager.cjs');
+const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
+const { installJudgeEnv } = require('./fixtures/judge_env.cjs');
+
+installJudgeEnv();
+
+const SLUG = 'fixture-ac10';
+const SPEC_REL = '.sdw/specs/ac10-fixture.md';
+const FILES = ['src/a.cjs', 'src/b.cjs', 'src/c.cjs', 'src/d.cjs', 'src/e.cjs', 'src/f.cjs'];
+const REPO_SPEC = path.resolve(__dirname, '..', '.sdw', 'specs', '00161-us-234-feat-sdw-run-parallel-dag-dispat.md');
+
+function buildSpec(acCount, files) {
+  const acs = Array.from({ length: acCount }, (_, i) =>
+    `- AC${i + 1}: The system shall isolate independent cli state git item${i + 1}.`);
+  return [
+    '---',
+    `slug: ${SLUG}`,
+    `title: "${SLUG}"`,
+    '---',
+    '# Specification',
+    '',
+    '## Description',
+    'Exercises named sequential fallbacks for parallel DAG dispatch.',
+    '',
+    '## Target Files',
+    ...files.map((file) => `- \`${file}\``),
+    '',
+    '## Acceptance Criteria',
+    ...acs,
+    ''
+  ].join('\n');
+}
+
+function withCapturedConsole(fn) {
+  const origLog = console.log;
+  const origErr = console.error;
+  const origWarn = console.warn;
+  const lines = [];
+  console.log = (...a) => { lines.push(a.join(' ')); };
+  console.error = (...a) => { lines.push(a.join(' ')); };
+  console.warn = (...a) => { lines.push(a.join(' ')); };
+  try {
+    const result = fn();
+    return { result, output: lines.join('\n') };
+  } finally {
+    console.log = origLog;
+    console.error = origErr;
+    console.warn = origWarn;
+  }
+}
+
+function setupProject({ git = true, runId, useWorktrees = true, minAcs, acCount = 12, files = FILES } = {}) {
+  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00161-ac10-'));
+  const spec = buildSpec(acCount, files);
+  fs.mkdirSync(path.join(root, '.sdw', 'specs'), { recursive: true });
+  fs.writeFileSync(path.join(root, SPEC_REL), spec, 'utf8');
+  for (const file of files) {
+    fs.mkdirSync(path.join(root, path.dirname(file)), { recursive: true });
+    fs.writeFileSync(path.join(root, file), '// baseline\n', 'utf8');
+  }
+  const config = {
+    specsDir: '{projectRoot}/.sdw/specs',
+    enableParallelDAG: true,
+    useWorktrees,
+    implementation: { mode: 'subagent', segregateTests: false, testPatterns: [] },
+    dag: { maxUnits: 5, maxAcsPerUnit: 5, maxFilesPerUnit: 3 },
+    ...(minAcs === undefined ? {} : { parallelDagMinAcs: minAcs })
+  };
+  fs.writeFileSync(path.join(root, '.sdw', 'config.json'), `${JSON.stringify(config, null, 2)}\n`, 'utf8');
+  if (git) {
+    execSync('git init -q', { cwd: root, stdio: 'ignore' });
+    execSync('git config user.email test@example.com', { cwd: root, stdio: 'ignore' });
+    execSync('git config user.name "SDW Test"', { cwd: root, stdio: 'ignore' });
+    execSync('git add -A', { cwd: root, stdio: 'ignore' });
+    execSync('git commit -qm baseline', { cwd: root, stdio: 'ignore' });
+  }
+  return { root, spec, config, runId: runId || `run-ac10-${path.basename(root)}` };
+}
+
+function planFor(fixture) {
+  return dagPlanner.generateDagPlan(fixture.spec, {
+    slug: SLUG,
+    targetRoot: fixture.root,
+    blueprint: { targetFiles: FILES },
+    segregateTests: false,
+    enableParallelDAG: true,
+    config: fixture.config,
+    quiet: true
+  });
+}
+
+// Park a run at Step 4 with a genuinely co-dispatchable wave so a fallback
+// cause is the only thing forcing sequential dispatch.
+function setupRun(fixture, worktreeDecision, { turbo = false } = {}) {
+  const plan = planFor(fixture);
+  assert.notEqual(plan.refused, true, `the disjoint fixture plans cleanly: ${plan.error || ''}`);
+  const state = stateManager.createRunState({
+    root: fixture.root, specPath: SPEC_REL, slug: SLUG, runId: fixture.runId, overwrite: true
+  });
+  state.specPath = SPEC_REL;
+  state.status = 'paused';
+  state.currentStep = 4;
+  state.enableParallelDAG = true;
+  state.parallelDag = { enabled: true };
+  state.dagTasks = plan.tasks;
+  state.steps[1].status = 'completed';
+  state.steps[2].status = 'completed';
+  state.steps[3].status = 'completed';
+  state.steps[3].output = { tasks: plan.tasks, execMode: plan.execMode, levels: plan.levels };
+  state.steps[4].status = 'awaiting_implementation';
+  state.useWorktrees = true;
+  state.worktreeDecision = worktreeDecision || { effective: true, source: 'parallel-dag' };
+  if (turbo) state.mode = 'turbo';
+  stateManager.saveRunState(fixture.root, state);
+  return { state, plan };
+}
+
+function envelopeList(result) {
+  if (Array.isArray(result.envelopes)) return result.envelopes;
+  return result.envelope ? [result.envelope] : [];
+}
+
+function markSandbox(root, runId) {
+  const marker = path.join(root, '.sdw', 'sandbox', '.sandbox-marker.json');
+  fs.mkdirSync(path.dirname(marker), { recursive: true });
+  fs.writeFileSync(marker, `${JSON.stringify({
+    sourceRoot: root, sandboxDir: path.join(os.tmpdir(), 'sdw-00161-ac10-sandboxes'),
+    runId, branch: 'main', createdAt: new Date().toISOString()
+  }, null, 2)}\n`, 'utf8');
+}
+
+test('00161 AC10 (red): every worktree-blocked cause collapses to one envelope with its exact reason', () => {
+  const cases = [
+    {
+      label: 'no-worktrees',
+      reason: 'no-worktrees',
+      decision: { effective: false, source: 'parallel-dag', fallbackReason: 'no-worktrees' },
+      options: { noWorktrees: true }
+    },
+    {
+      label: 'turbo',
+      reason: 'turbo',
+      decision: { effective: true, source: 'parallel-dag' },
+      options: {},
+      turbo: true
+    },
+    {
+      label: 'no-git',
+      reason: 'no-git',
+      git: false,
+      decision: { effective: false, source: 'parallel-dag', fallbackReason: 'no-git' },
+      options: {}
+    },
+    {
+      label: 'worktree-creation-failed',
+      reason: 'worktree-creation-failed',
+      decision: { effective: true, source: 'parallel-dag' },
+      options: { worktrees: true },
+      failBranch: true
+    },
+    {
+      label: 'sandbox (control)',
+      reason: 'sandbox',
+      decision: { effective: false, source: 'parallel-dag', fallbackReason: 'sandbox' },
+      options: {},
+      sandbox: true
+    }
+  ];
+
+  for (const entry of cases) {
+    const fixture = setupProject({ git: entry.git !== false });
+    try {
+      const { state, plan } = setupRun(fixture, entry.decision, { turbo: Boolean(entry.turbo) });
+      if (entry.sandbox) {
+        markSandbox(fixture.root, fixture.runId);
+        entry.options._sandbox = { runId: fixture.runId, root: fixture.root, sourceRoot: fixture.root, branch: 'main' };
+      }
+      if (entry.failBranch) {
+        // A pre-existing task branch makes `git worktree add -b` fail, exercising
+        // the worktree-creation-failed fallback without touching production code.
+        execSync(`git branch task/${fixture.runId}/${plan.tasks[0].id}`, { cwd: fixture.root, stdio: 'ignore' });
+      }
+
+      const result = withCapturedConsole(() => sdwRun.dispatchNextTask({
+        targetRoot: fixture.root,
+        state: stateManager.loadRunState(fixture.root, fixture.runId),
+        dagPlan: { tasks: plan.tasks, execMode: plan.execMode },
+        specAcs: dagPlanner.parseAcceptanceCriteria(fixture.spec),
+        specSlug: SLUG,
+        specPath: SPEC_REL,
+        options: entry.options,
+        config: fixture.config
+      }));
+      const envelopes = envelopeList(result.result);
+      assert.equal(result.result.ok, true, `${entry.label}: dispatch succeeds: ${result.result.reason || ''}`);
+      assert.equal(envelopes.length, 1, `${entry.label}: exactly one task is dispatched`);
+      assert.equal(envelopes[0].fallbackReason, entry.reason,
+        `${entry.label}: envelope names the exact fallback reason, got ${JSON.stringify(envelopes[0].fallbackReason)}`);
+      assert.equal(envelopes[0].worktree, undefined, `${entry.label}: no worktree is bound`);
+      if (entry.failBranch) {
+        assert.match(result.output, /worktree-creation-failed/i,
+          `worktree-creation-failed: the console names the exact reason, got: ${result.output}`);
+      }
+    } finally {
+      fs.rmSync(fixture.root, { recursive: true, force: true });
+    }
+  }
+});
+
+test('00161 AC10 (red): dag preview text and --json name the no-worktrees and no-git reasons', () => {
+  const blocked = setupProject({ useWorktrees: false });
+  const nonGit = setupProject({ git: false });
+  const sandboxed = setupProject({});
+  try {
+    markSandbox(sandboxed.root, sandboxed.runId);
+
+    for (const [label, fixture, expected] of [
+      ['no-worktrees', blocked, 'no-worktrees'],
+      ['no-git', nonGit, 'no-git'],
+      ['sandbox (control)', sandboxed, 'sandbox']
+    ]) {
+      const jsonPreview = withCapturedConsole(() => sdwRun.cmdDagPreview({
+        root: fixture.root, specPath: SPEC_REL, json: true, noWorktrees: label === 'no-worktrees'
+      }));
+      assert.equal(jsonPreview.result, 0, `${label}: dag preview --json succeeds: ${jsonPreview.output}`);
+      const parsed = JSON.parse(jsonPreview.output.trim());
+      assert.equal(parsed.execMode, 'sequential', `${label}: preview resolves to sequential`);
+      assert.equal(parsed.fallbackReason, expected,
+        `${label}: dag preview --json names the exact reason, got ${JSON.stringify(parsed.fallbackReason)}`);
+
+      const textPreview = withCapturedConsole(() => sdwRun.cmdDagPreview({
+        root: fixture.root, specPath: SPEC_REL, noWorktrees: label === 'no-worktrees'
+      }));
+      assert.equal(textPreview.result, 0, `${label}: dag preview text succeeds: ${textPreview.output}`);
+      assert.match(textPreview.output, new RegExp(expected, 'i'),
+        `${label}: dag preview text names the reason, got: ${textPreview.output}`);
+    }
+  } finally {
+    for (const fixture of [blocked, nonGit, sandboxed]) {
+      fs.rmSync(fixture.root, { recursive: true, force: true });
+    }
+  }
+});
+
+test('00161 AC10 (red): status names the no-worktrees, turbo, and no-git reasons (text and --json)', () => {
+  const cases = [
+    {
+      label: 'no-worktrees',
+      reason: 'no-worktrees',
+      setup: () => setupProject({ useWorktrees: false }),
+      decision: { effective: false, source: 'parallel-dag', fallbackReason: 'no-worktrees' }
+    },
+    {
+      label: 'turbo',
+      reason: 'turbo',
+      setup: () => setupProject({}),
+      decision: { effective: true, source: 'parallel-dag' },
+      turbo: true
+    },
+    {
+      label: 'no-git',
+      reason: 'no-git',
+      setup: () => setupProject({ git: false }),
+      decision: { effective: false, source: 'parallel-dag', fallbackReason: 'no-git' }
+    }
+  ];
+
+  for (const entry of cases) {
+    const fixture = entry.setup();
+    try {
+      setupRun(fixture, entry.decision, { turbo: Boolean(entry.turbo) });
+      const text = withCapturedConsole(() => sdwRun.cmdStatus({ root: fixture.root, runId: fixture.runId }));
+      assert.equal(text.result, 0, `${entry.label}: status succeeds: ${text.output}`);
+      assert.match(text.output, new RegExp(entry.reason, 'i'),
+        `${entry.label}: status text names the reason, got: ${text.output}`);
+
+      const json = withCapturedConsole(() => sdwRun.cmdStatus({ root: fixture.root, runId: fixture.runId, json: true }));
+      assert.equal(json.result, 0, `${entry.label}: status --json succeeds`);
+      assert.match(json.output, new RegExp(entry.reason, 'i'),
+        `${entry.label}: status --json names the reason`);
+    } finally {
+      fs.rmSync(fixture.root, { recursive: true, force: true });
+    }
+  }
+});
+
+test('00161 AC10 (red): run dry-run console names the no-worktrees fallback reason', () => {
+  const context = {
+    targetRoot: REPO_SPEC.replace(/\.sdw\/specs\/.*$/, ''),
+    resolvedSpec: REPO_SPEC,
+    specSlug: '00161-us-234-feat-sdw-run-parallel-dag-dispat',
+    config: {
+      scoreMin: 9,
+      pushDelivery: false,
+      scmProvider: 'none',
+      useFeatureBranches: false,
+      useWorktrees: false,
+      enableParallelDAG: true,
+      branching: { strategy: 'trunk' },
+      implementation: { testPatterns: ['tests/**'] }
+    },
+    options: { turbo: false, noWorktrees: true, dryRun: true }
+  };
+  const dry = withCapturedConsole(() => sdwRun.printRunDryRunPlan(context));
+  assert.equal(dry.result, 0, `dry-run plan succeeds: ${dry.output}`);
+  assert.match(dry.output, /no-worktrees/i,
+    `the run/dry-run console names the no-worktrees fallback reason, got: ${dry.output}`);
+});
+
+test('00161 AC10 (red): the Step 3 artifact and run state record the no-worktrees fallback reason', () => {
+  const fixture = setupProject({ useWorktrees: false, acCount: 4, files: FILES.slice(0, 2) });
+  try {
+    const run = withCapturedConsole(() => sdwRun.cmdRun({
+      root: fixture.root,
+      specPath: SPEC_REL,
+      unattended: true,
+      noWorktrees: true
+    }));
+    assert.equal(run.result, 4, `run pauses at Step 4 dispatch: ${run.output}`);
+    const state = stateManager.findLatestRunState(fixture.root);
+    assert.equal(state.steps[3].status, 'completed', 'Step 3 completed');
+    assert.match(JSON.stringify(state.steps[3].output || {}), /no-worktrees/i,
+      'the Step 3 output records the no-worktrees fallback reason');
+
+    const artifactPath = path.join(fixture.root, state.artifactsDir, `${SLUG}-step-3.md`);
+    assert.equal(fs.existsSync(artifactPath), true, `Step 3 artifact exists at ${artifactPath}`);
+    const artifact = fs.readFileSync(artifactPath, 'utf8');
+    assert.match(artifact, /no-worktrees/i, 'the Step 3 artifact names the no-worktrees fallback reason');
+  } finally {
+    fs.rmSync(fixture.root, { recursive: true, force: true });
+  }
+});
diff --git a/tests/sdw_00161_parallel_dag_finish.test.cjs b/tests/sdw_00161_parallel_dag_finish.test.cjs
new file mode 100644
index 0000000..d1f7f18
--- /dev/null
+++ b/tests/sdw_00161_parallel_dag_finish.test.cjs
@@ -0,0 +1,280 @@
+'use strict';
+
+// Spec 00161 (issue #234), task-2-test lane. AC5: `task finish` for a wave
+// task accepts any active wave task, rejects non-active ids, and serializes
+// cherry-pick integration plus checkpoint tagging one task at a time. A cherry
+// -pick conflict halts with exit 1, preserves the worktree, and writes no
+// checkpoint for the conflicted task.
+//
+// Hermetic: temp git repositories only, no network, no gh. No production code
+// is modified by this file.
+
+const test = require('node:test');
+const assert = require('node:assert/strict');
+const fs = require('node:fs');
+const os = require('node:os');
+const path = require('node:path');
+const { execSync } = require('node:child_process');
+
+const stateManager = require('../skills/sdw-run/scripts/state_manager.cjs');
+const implementationRunner = require('../skills/sdw-run/scripts/implementation_runner.cjs');
+const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
+const { installJudgeEnv } = require('./fixtures/judge_env.cjs');
+
+installJudgeEnv();
+
+const SLUG = 'fixture-ac5';
+const RUN_ID = 'run-ac5-fixed';
+const SPEC_REL = '.sdw/specs/ac5-fixture.md';
+const BASELINE = 'line one\nline two\nline three\n';
+
+function buildSpec() {
+  return [
+    '---',
+    `slug: ${SLUG}`,
+    `title: "${SLUG}"`,
+    '---',
+    '# Specification',
+    '',
+    '## Description',
+    'Exercises wave task finish acceptance, serialization, and conflict halting.',
+    '',
+    '## Acceptance Criteria',
+    '- AC1: The system shall integrate the first wave task.',
+    '- AC2: The system shall integrate the second wave task.',
+    '- AC3: The system shall remain unclaimed by a non-active task.',
+    ''
+  ].join('\n');
+}
+
+function setupFinishFixture() {
+  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00161-ac5-'));
+  fs.mkdirSync(path.join(root, '.sdw', 'specs'), { recursive: true });
+  fs.writeFileSync(path.join(root, SPEC_REL), buildSpec(), 'utf8');
+  fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify({
+    specsDir: '{projectRoot}/.sdw/specs',
+    enableParallelDAG: true,
+    useWorktrees: false,
+    implementation: { mode: 'subagent', segregateTests: false, testPatterns: [] }
+  }, null, 2), 'utf8');
+  fs.writeFileSync(path.join(root, 'app.cjs'), BASELINE, 'utf8');
+  execSync('git init -q', { cwd: root, stdio: 'ignore' });
+  execSync('git config user.email test@example.com', { cwd: root, stdio: 'ignore' });
+  execSync('git config user.name "SDW Test"', { cwd: root, stdio: 'ignore' });
+  execSync('git add -A', { cwd: root, stdio: 'ignore' });
+  execSync('git commit -qm baseline', { cwd: root, stdio: 'ignore' });
+
+  const dagTasks = [1, 2, 3].map((n) => ({
+    id: `task-${n}`,
+    title: `task-${n}`,
+    role: 'implementation',
+    level: 0,
+    parallelizable: true,
+    coveredAcs: [`AC${n}`],
+    targetFiles: ['app.cjs'],
+    dependencies: [],
+    status: 'pending'
+  }));
+  const state = stateManager.createRunState({ root, specPath: SPEC_REL, slug: SLUG, runId: RUN_ID, overwrite: true });
+  state.specPath = SPEC_REL;
+  state.status = 'paused';
+  state.currentStep = 4;
+  state.dagTasks = dagTasks;
+  state.steps[3].status = 'completed';
+  state.steps[3].output = { tasks: dagTasks, execMode: 'parallel' };
+  state.steps[4].status = 'awaiting_implementation';
+  state.steps[4].dispatch = {
+    activeTaskIds: ['task-1', 'task-2'],
+    activeTaskId: 'task-1',
+    sequence: 2,
+    dispatchedAt: new Date().toISOString(),
+    abandonments: [],
+    baseline: implementationRunner.captureDispatchBaseline(root)
+  };
+  // Seed the dispatched task records the way `task next` does, so a wave task
+  // carries its write set and covered ACs into `task finish`.
+  for (const task of dagTasks) {
+    if (task.id === 'task-3') continue; // planned but not part of the active wave
+    state.steps[4].tasks[task.id] = {
+      id: task.id,
+      role: 'implementation',
+      title: task.id,
+      status: 'dispatched',
+      targetFiles: ['app.cjs'],
+      coveredAcs: task.coveredAcs,
+      dependencies: [],
+      sequence: task.id === 'task-1' ? 1 : 2,
+      promptPath: '',
+      evidencePath: '',
+      workingDir: '.'
+    };
+  }
+  stateManager.saveRunState(root, state);
+  return { root, stateFile: stateManager.getStateFilePath(root, RUN_ID) };
+}
+
+function load(fixture) {
+  return JSON.parse(fs.readFileSync(fixture.stateFile, 'utf8'));
+}
+
+function writeEvidence(fixture, taskId, acId) {
+  const evidencePath = path.join(fixture.root, `${taskId}.evidence.json`);
+  fs.writeFileSync(evidencePath, JSON.stringify({
+    taskId,
+    status: 'success',
+    acIds: [acId],
+    filesChanged: ['app.cjs'],
+    tests: [{ name: `${taskId} focused check`, status: 'passed' }],
+    summary: `${taskId} integrated`
+  }, null, 2), 'utf8');
+  return evidencePath;
+}
+
+function captureLogs(fn) {
+  const lines = [];
+  const origLog = console.log;
+  const origErr = console.error;
+  console.log = (...a) => lines.push(a.join(' '));
+  console.error = (...a) => lines.push(a.join(' '));
+  try {
+    const code = fn();
+    return { code, output: lines.join('\n') };
+  } finally {
+    console.log = origLog;
+    console.error = origErr;
+  }
+}
+
+// --------------------------------------------------------- active-set gate ---
+
+test('00161 AC5: task finish accepts a non-primary active wave task and rejects a non-active id', () => {
+  const fixture = setupFinishFixture();
+  try {
+    // A task that is planned but not in the active wave is rejected, and the
+    // active set is named in the refusal (read-only inputs stay untouched).
+    const strayEvidence = writeEvidence(fixture, 'task-3', 'AC3');
+    const stray = captureLogs(() => sdwRun.cmdTaskFinish({
+      root: fixture.root, runId: RUN_ID, taskId: 'task-3', evidencePath: strayEvidence
+    }));
+    assert.equal(stray.code, 1, 'a non-active task id is rejected');
+    assert.match(stray.output, /task-3.*not.*active|not.*active.*task-3/i, `the refusal names task-3: ${stray.output}`);
+    assert.match(stray.output, /task-1|task-2/, 'the refusal names the active set');
+    assert.deepEqual(load(fixture).steps[4].dispatch.activeTaskIds, ['task-1', 'task-2'], 'the active set is unchanged');
+    assert.equal(load(fixture).steps[4].tasks['task-3'], undefined, 'no completion record for the rejected task');
+
+    // The second entry of the active set is accepted even though the primary
+    // activeTaskId is still task-1. It is integrated and checkpointed alone.
+    fs.appendFileSync(path.join(fixture.root, 'app.cjs'), '// task-2 work\n', 'utf8');
+    const secondEvidence = writeEvidence(fixture, 'task-2', 'AC2');
+    const accepted = captureLogs(() => sdwRun.cmdTaskFinish({
+      root: fixture.root, runId: RUN_ID, taskId: 'task-2', evidencePath: secondEvidence
+    }));
+    assert.equal(accepted.code, 0, `the non-primary active wave task is accepted: ${accepted.output}`);
+    const afterSecond = load(fixture);
+    assert.equal(afterSecond.steps[4].tasks['task-2'].status, 'completed', 'the finished wave task is completed');
+    assert.match(
+      String(afterSecond.steps[4].tasks['task-2'].checkpointTag || ''),
+      /^sdw-checkpoint-run-ac5-fixed-task-2$/,
+      'the accepted task carries its own checkpoint tag'
+    );
+    assert.ok(afterSecond.steps[4].tasks['task-2'].commitSha, 'the accepted task has an integrated commit');
+    assert.deepEqual(afterSecond.steps[4].dispatch.activeTaskIds, ['task-1'], 'only the finished task leaves the active set');
+    assert.equal(afterSecond.steps[4].dispatch.activeTaskId, 'task-1', 'the primary active id advances to the remaining task');
+
+    // Serialization: the still-active task has not been integrated or tagged
+    // by finishing a different task.
+    assert.equal(afterSecond.steps[4].tasks['task-1'].status, 'dispatched', 'the other wave task is still dispatched');
+    assert.equal(afterSecond.steps[4].tasks['task-1'].checkpointTag, undefined, 'no checkpoint tag for the unfinished task');
+
+    // Failure after completion: re-submitting the accepted task is rejected and
+    // does not create a second checkpoint.
+    const retry = captureLogs(() => sdwRun.cmdTaskFinish({
+      root: fixture.root, runId: RUN_ID, taskId: 'task-2', evidencePath: secondEvidence
+    }));
+    assert.equal(retry.code, 1, 'a completed task cannot be finished twice');
+    const afterRetry = load(fixture);
+    assert.equal(
+      afterRetry.steps[4].tasks['task-2'].checkpointTag,
+      afterSecond.steps[4].tasks['task-2'].checkpointTag,
+      'the checkpoint tag is unchanged by the rejected retry'
+    );
+
+    // The remaining task is then accepted in its own turn.
+    fs.appendFileSync(path.join(fixture.root, 'app.cjs'), '// task-1 work\n', 'utf8');
+    const firstEvidence = writeEvidence(fixture, 'task-1', 'AC1');
+    const final = captureLogs(() => sdwRun.cmdTaskFinish({
+      root: fixture.root, runId: RUN_ID, taskId: 'task-1', evidencePath: firstEvidence
+    }));
+    assert.equal(final.code, 0, `the remaining wave task is accepted: ${final.output}`);
+    const afterFinal = load(fixture);
+    assert.equal(afterFinal.steps[4].tasks['task-1'].status, 'completed');
+    assert.match(String(afterFinal.steps[4].tasks['task-1'].checkpointTag || ''), /^sdw-checkpoint-run-ac5-fixed-task-1$/);
+    assert.deepEqual(afterFinal.steps[4].dispatch.activeTaskIds, [], 'the active set is empty after the join point');
+  } finally {
+    fs.rmSync(fixture.root, { recursive: true, force: true });
+  }
+});
+
+test('00161 AC5: a legacy single activeTaskId still accepts task finish', () => {
+  const fixture = setupFinishFixture();
+  try {
+    const state = load(fixture);
+    state.steps[4].dispatch = {
+      activeTaskId: 'task-1',
+      sequence: 1,
+      dispatchedAt: new Date().toISOString(),
+      abandonments: [],
+      baseline: implementationRunner.captureDispatchBaseline(fixture.root)
+    };
+    stateManager.saveRunState(fixture.root, state);
+
+    fs.appendFileSync(path.join(fixture.root, 'app.cjs'), '// legacy task-1 work\n', 'utf8');
+    const evidencePath = writeEvidence(fixture, 'task-1', 'AC1');
+    const code = captureLogs(() => sdwRun.cmdTaskFinish({
+      root: fixture.root, runId: RUN_ID, taskId: 'task-1', evidencePath
+    })).code;
+    assert.equal(code, 0, 'a record written before the active-set marker still finishes');
+    assert.equal(load(fixture).steps[4].tasks['task-1'].status, 'completed');
+  } finally {
+    fs.rmSync(fixture.root, { recursive: true, force: true });
+  }
+});
+
+// --------------------------------------------------------------- conflict ----
+
+test('00161 AC5: a cherry-pick conflict halts, preserves the worktree, and creates no checkpoint', () => {
+  const fixture = setupFinishFixture();
+  try {
+    // Narrow the wave to a single in-flight task for this conflict fixture.
+    const state = load(fixture);
+    state.dagTasks = state.dagTasks.filter((task) => task.id === 'task-1');
+    state.steps[4].dispatch.activeTaskIds = ['task-1'];
+    state.steps[4].dispatch.activeTaskId = 'task-1';
+    stateManager.saveRunState(fixture.root, state);
+
+    const worktree = implementationRunner.createTaskWorktree(fixture.root, RUN_ID, 'task-1');
+    assert.equal(fs.existsSync(worktree.worktreeAbs), true, 'the task worktree exists before integration');
+
+    // Worktree edits line one one way; the primary tree commits a different
+    // value for the same line, so the cherry-pick cannot apply cleanly.
+    fs.writeFileSync(path.join(worktree.worktreeAbs, 'app.cjs'), 'WORKTREE\nline two\nline three\n', 'utf8');
+    fs.writeFileSync(path.join(fixture.root, 'app.cjs'), 'PRIMARY\nline two\nline three\n', 'utf8');
+    execSync('git add app.cjs', { cwd: fixture.root, stdio: 'ignore' });
+    execSync('git commit -qm primary-change', { cwd: fixture.root, stdio: 'ignore' });
+
+    const evidencePath = writeEvidence(fixture, 'task-1', 'AC1');
+    const finished = captureLogs(() => sdwRun.cmdTaskFinish({
+      root: fixture.root, runId: RUN_ID, taskId: 'task-1', evidencePath, worktrees: true
+    }));
+    assert.equal(finished.code, 1, 'the conflicting integration halts');
+    assert.match(finished.output, /conflict/i, `the halt names the conflict: ${finished.output}`);
+
+    const after = load(fixture);
+    assert.equal(after.steps[4].tasks['task-1'].checkpointTag, undefined, 'no checkpoint tag for the conflicted task');
+    assert.equal(after.steps[4].tasks['task-1'].status, 'dispatched', 'the task stays dispatched for a retry');
+    assert.deepEqual(after.steps[4].dispatch.activeTaskIds, ['task-1'], 'the conflicted task is still active');
+    assert.equal(fs.existsSync(worktree.worktreeAbs), true, 'the conflicted worktree is preserved on disk');
+  } finally {
+    fs.rmSync(fixture.root, { recursive: true, force: true });
+  }
+});
diff --git a/tests/sdw_00161_parallel_dag_independence.test.cjs b/tests/sdw_00161_parallel_dag_independence.test.cjs
new file mode 100644
index 0000000..ff1c611
--- /dev/null
+++ b/tests/sdw_00161_parallel_dag_independence.test.cjs
@@ -0,0 +1,271 @@
+'use strict';
+
+// Spec 00161 (issue #234), task-2-test lane. AC4: the planner and the Step 4
+// dispatcher must never co-dispatch tasks whose targetFiles overlap, whose
+// dependencies relate them, or that form a test/impl pair.
+//
+// Hermetic: every case builds its own temp project and temp git repository.
+// No network, no gh, no production code is modified by this file.
+
+const test = require('node:test');
+const assert = require('node:assert/strict');
+const fs = require('node:fs');
+const os = require('node:os');
+const path = require('node:path');
+const { execSync } = require('node:child_process');
+
+const dagPlanner = require('../skills/sdw-run/scripts/dag_planner.cjs');
+const stateManager = require('../skills/sdw-run/scripts/state_manager.cjs');
+const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
+const { installJudgeEnv } = require('./fixtures/judge_env.cjs');
+
+installJudgeEnv();
+
+const SLUG = 'fixture-ac4';
+const RUN_ID = 'run-ac4-fixed';
+const SPEC_REL = '.sdw/specs/ac4-fixture.md';
+const FILES = ['src/a.cjs', 'src/b.cjs', 'src/c.cjs', 'src/d.cjs', 'src/e.cjs', 'src/f.cjs'];
+
+function buildSpec(acCount) {
+  const acs = Array.from({ length: acCount }, (_, i) =>
+    `- AC${i + 1}: The system shall isolate independent work item${i + 1}.`);
+  return [
+    '---',
+    `slug: ${SLUG}`,
+    `title: "${SLUG}"`,
+    '---',
+    '# Specification',
+    '',
+    '## Description',
+    'Exercises parallel DAG independence fences with disjoint production files.',
+    '',
+    '## Target Files',
+    ...FILES.map((file) => `- \`${file}\``),
+    '',
+    '## Acceptance Criteria',
+    ...acs,
+    ''
+  ].join('\n');
+}
+
+function makeTempDir(prefix) {
+  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
+}
+
+function createRepo(root, files) {
+  for (const file of files) {
+    fs.mkdirSync(path.join(root, path.dirname(file)), { recursive: true });
+    fs.writeFileSync(path.join(root, file), '// baseline\n', 'utf8');
+  }
+  execSync('git init -q', { cwd: root, stdio: 'ignore' });
+  execSync('git config user.email test@example.com', { cwd: root, stdio: 'ignore' });
+  execSync('git config user.name "SDW Test"', { cwd: root, stdio: 'ignore' });
+  execSync('git add -A', { cwd: root, stdio: 'ignore' });
+  execSync('git commit -qm baseline', { cwd: root, stdio: 'ignore' });
+}
+
+// A run already parked at Step 4 with `tasks` recorded as a co-dispatchable
+// wave. Worktrees are effective so parallel selection can actually engage.
+function setupDispatchFixture(tasks) {
+  const root = makeTempDir('sdw-00161-ac4-');
+  const spec = buildSpec(2);
+  fs.mkdirSync(path.join(root, '.sdw', 'specs'), { recursive: true });
+  fs.writeFileSync(path.join(root, SPEC_REL), spec, 'utf8');
+  const config = {
+    specsDir: '{projectRoot}/.sdw/specs',
+    enableParallelDAG: true,
+    useWorktrees: true,
+    implementation: { mode: 'subagent', segregateTests: false, testPatterns: [] },
+    dag: { maxUnits: 5, maxAcsPerUnit: 5, maxFilesPerUnit: 3 }
+  };
+  fs.writeFileSync(path.join(root, '.sdw', 'config.json'), `${JSON.stringify(config, null, 2)}\n`, 'utf8');
+  createRepo(root, FILES);
+
+  const state = stateManager.createRunState({ root, specPath: SPEC_REL, slug: SLUG, runId: RUN_ID, overwrite: true });
+  state.specPath = SPEC_REL;
+  state.status = 'paused';
+  state.currentStep = 4;
+  state.dagTasks = tasks;
+  state.steps[3].status = 'completed';
+  state.steps[3].output = { tasks, execMode: 'parallel' };
+  state.steps[4].status = 'awaiting_implementation';
+  state.useWorktrees = true;
+  state.worktreeDecision = { effective: true, source: 'parallel-dag' };
+  state.runtimeOverrides = { useWorktrees: true, worktreesSource: 'parallel-dag' };
+  stateManager.saveRunState(root, state);
+  return { root, spec, config, stateFile: stateManager.getStateFilePath(root, RUN_ID) };
+}
+
+function dispatchFixture(fixture, tasks) {
+  return sdwRun.dispatchNextTask({
+    targetRoot: fixture.root,
+    state: JSON.parse(fs.readFileSync(fixture.stateFile, 'utf8')),
+    dagPlan: { tasks, execMode: 'parallel' },
+    specAcs: dagPlanner.parseAcceptanceCriteria(fixture.spec),
+    specSlug: SLUG,
+    specPath: SPEC_REL,
+    options: { worktrees: true },
+    config: fixture.config
+  });
+}
+
+function envelopeList(result) {
+  if (Array.isArray(result.envelopes)) return result.envelopes;
+  return result.envelope ? [result.envelope] : [];
+}
+
+function implTask(id, acId, file, extra = {}) {
+  return {
+    id,
+    title: id,
+    role: 'implementation',
+    level: 0,
+    parallelizable: true,
+    coveredAcs: [acId],
+    targetFiles: [file],
+    dependencies: [],
+    status: 'pending',
+    ...extra
+  };
+}
+
+// -------------------------------------------------------- planner surface ---
+
+test('00161 AC4 (planner): overlapping standard units never share a wave when parallel DAG is on', () => {
+  const root = makeTempDir('sdw-00161-ac4-plan-');
+  try {
+    const spec = buildSpec(6); // standard: two units share th
... [diff truncated at 120000 bytes]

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

## Split-judge completion for a truncated diff (diffTruncated)
- When `diffTruncated` is true, this prompt may be one of several disjoint criterion subsets: if you were dispatched as a supplementary fresh-context judge, judge only the criteria and the subset diff supplied to you.
- State in `notes` that this is a split-judge subset, and judge each criterion supplied to you exactly once from the diff supplied to you.
- Do not merge subset verdicts yourself and do not judge any criterion outside your subset diff: merging is host work (the host merges disjoint subset verdicts mechanically before `score submit`), not judge work.
- No criterion may be host-judged: judge only what is visible in the diff supplied to you, and say so in `notes` when the diff is truncated.
- The written `step-5-judge.diff.txt` is capped at 120000 bytes: subset diffs are carved from the uncapped full diff only (the `step-5-judge-uncapped.diff.txt` emitted beside it at Step 5 when truncated, otherwise regenerated with `git diff <baseCommit>`), never from the capped judge diff.
- Each supplementary dispatch prompt restates the verdict output contract (one entry per supplied criterion, non-empty evidence, `qualitativeFindings`, and the subset note in `notes`) and the criticity rubric above; the subset criteria and subset diff files carry criteria and hunks only.
