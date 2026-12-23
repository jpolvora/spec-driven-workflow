# Conformance judge — 00094-fix-sdw-run-dispatch-envelopes-hide-reso

You are an independent acceptance-criteria judge. Decide, for every criterion below, whether the provided diff satisfies it.

## Criticity: strict
A criterion passes only when the diff contains the behaviour the criterion demands, including its failure path.

## Acceptance criteria (8)
- AC1: When a task dispatch envelope is printed without `--json`, the system shall display the harness adapter name, the resolved model, the resolved effort, and the harness command or instruction for the dispatched task.
- AC2: When `dispatchNextTask` dispatches a task, the system shall persist the harness adapter name, resolved model, and resolved effort on the dispatched task record in the run state.
- AC3: The system shall include the resolved model in the `subagentBrief` for every task dispatch and resume redispatch, instructing the orchestrator to use that model for a concrete model value and to inherit the current host model when the resolved model is `current`.
- AC4: The system shall include the resolved effort in the `subagentBrief` and in the printed judge, reviewer, and fixer spawn instructions, so the orchestrator can apply it where the host harness supports an effort or variant parameter.
- AC5: While a run executes in a sandbox clone, the system shall include `--root "<clonePath>"` in every follow-up command emitted in envelopes and printed instructions, including `score submit`, `review submit`, and `review fix-finish`.
- AC6: While a run does not execute in a sandbox clone, the system shall omit `--root` from emitted follow-up commands.
- AC7: If the harness payload for a dispatch carries no resolved model or no command, then the system shall omit the corresponding printed line instead of printing an empty or fabricated value.
- AC8: The sdw-run test suites shall cover printed model/effort visibility, persisted dispatch fields, `subagentBrief` model instruction, and sandbox `--root` presence on judge, review, and fix commands with non-sandbox omission, and the full `npm test` suite shall pass.

## Code diff (6 file(s), 55516 byte(s))

### Touched files
- skills/sdw-run/scripts/harness_adapters.cjs
- skills/sdw-run/scripts/review_evaluator.cjs
- skills/sdw-run/scripts/score_evaluator.cjs
- skills/sdw-run/scripts/sdw_run.cjs
- tests/sdw_run_dispatch_envelope_visibility.test.cjs
- tests/sdw_run_dispatch_sandbox_root.test.cjs

```diff
diff --git a/skills/sdw-run/scripts/harness_adapters.cjs b/skills/sdw-run/scripts/harness_adapters.cjs
index d411ac6..545d576 100644
--- a/skills/sdw-run/scripts/harness_adapters.cjs
+++ b/skills/sdw-run/scripts/harness_adapters.cjs
@@ -85,6 +85,18 @@ function resolveDispatchModel(taskContext = {}, options = {}) {
         if (res) {
           resolvedModel = res.model;
           resolvedEffort = res.effort;
+          // loadConfig merges the scaffold harness defaults into every
+          // effective config; when the raw user config set no legacy
+          // defaultModel, that merged value is not a resolved model, so
+          // the dispatch inherits the current host model instead. Direct
+          // (unmerged) configs carry no raw config and keep their legacy.
+          if (res.source === 'legacy'
+              && (llmRole === 'implement' || llmRole === 'test')
+              && resolvedModel
+              && options.config && options.config.raw
+              && !(options.config.raw.harness && options.config.raw.harness.subagent && options.config.raw.harness.subagent.defaultModel)) {
+            resolvedModel = 'current';
+          }
           // Spec 00080 AC8: unavailable configured model falls back to "current".
           const available = options.availableModels
             || (options.config && options.config.availableModels);
diff --git a/skills/sdw-run/scripts/review_evaluator.cjs b/skills/sdw-run/scripts/review_evaluator.cjs
index c481974..e3acee7 100644
--- a/skills/sdw-run/scripts/review_evaluator.cjs
+++ b/skills/sdw-run/scripts/review_evaluator.cjs
@@ -3,6 +3,7 @@
 const fs = require('fs');
 const path = require('path');
 const os = require('os');
+const sandbox = require('./sandbox.cjs');
 
 const DEFAULT_MODE = 'subagent';
 const DEFAULT_MAX_ITERATIONS = 5;
@@ -19,6 +20,14 @@ function normalizePath(p) {
   return p ? p.replace(/\\/g, '/') : '';
 }
 
+function followUpRootFlag(root) {
+  try {
+    return root && sandbox.readMarker(root) ? ` --root "${normalizePath(path.resolve(root))}"` : '';
+  } catch (_) {
+    return '';
+  }
+}
+
 function normOpt(val) {
   if (val === undefined || val === null) return null;
   const s = String(val).trim();
@@ -174,7 +183,7 @@ function buildReviewerEnvelope(options = {}) {
     skillsRoot: resolvedSkillsRoot,
     promptFile: paths.promptFileRel,
     reportFile: paths.reportFileRel,
-    submitCommand: `node "${resolvedSkillsRoot}/sdw-run/scripts/sdw_run.cjs" review submit --run-id ${runId} --report ${paths.reportFileRel}`
+    submitCommand: `node "${resolvedSkillsRoot}/sdw-run/scripts/sdw_run.cjs" review submit --run-id ${runId} --report ${paths.reportFileRel}${followUpRootFlag(targetRoot)}`
   };
 }
 
@@ -444,7 +453,7 @@ function buildFixerEnvelope(options = {}) {
     skillsRoot: resolvedSkillsRoot,
     promptFile: paths.fixPromptFileRel,
     evidenceFile: paths.fixEvidenceFileRel,
-    finishCommand: `node "${resolvedSkillsRoot}/sdw-run/scripts/sdw_run.cjs" review fix-finish --run-id ${runId} --evidence ${paths.fixEvidenceFileRel}`
+    finishCommand: `node "${resolvedSkillsRoot}/sdw-run/scripts/sdw_run.cjs" review fix-finish --run-id ${runId} --evidence ${paths.fixEvidenceFileRel}${followUpRootFlag(targetRoot)}`
   };
 }
 
diff --git a/skills/sdw-run/scripts/score_evaluator.cjs b/skills/sdw-run/scripts/score_evaluator.cjs
index 35d64d5..551891e 100644
--- a/skills/sdw-run/scripts/score_evaluator.cjs
+++ b/skills/sdw-run/scripts/score_evaluator.cjs
@@ -4,6 +4,7 @@ const fs = require('fs');
 const path = require('path');
 const { execSync, spawnSync } = require('child_process');
 const { parseAcceptanceCriteria } = require('./dag_planner.cjs');
+const sandbox = require('./sandbox.cjs');
 
 const CRITICITY_LEVELS = ['permissive', 'strict', 'perfectionist'];
 const DEFAULT_CRITICITY = 'strict';
@@ -22,6 +23,14 @@ function normalizePath(p) {
   return p.replace(/\\/g, '/');
 }
 
+function followUpRootFlag(root) {
+  try {
+    return root && sandbox.readMarker(root) ? ` --root "${normalizePath(path.resolve(root))}"` : '';
+  } catch (_) {
+    return '';
+  }
+}
+
 function getTouchedFiles(baseCommit, projectRoot) {
   const cwd = projectRoot || process.cwd();
   const fileSet = new Set();
@@ -229,7 +238,7 @@ function buildJudgeEnvelope(options) {
     skillsRoot: resolvedSkillsRoot,
     promptFile: paths.promptFileRel,
     verdictFile: paths.verdictFileRel,
-    submitCommand: `node "${resolvedSkillsRoot}/sdw-run/scripts/sdw_run.cjs" score submit --run-id ${runId} --verdict ${paths.verdictFileRel}`
+    submitCommand: `node "${resolvedSkillsRoot}/sdw-run/scripts/sdw_run.cjs" score submit --run-id ${runId} --verdict ${paths.verdictFileRel}${followUpRootFlag(targetRoot)}`
   };
 }
 
diff --git a/skills/sdw-run/scripts/sdw_run.cjs b/skills/sdw-run/scripts/sdw_run.cjs
index 46b2f74..1a84464 100644
--- a/skills/sdw-run/scripts/sdw_run.cjs
+++ b/skills/sdw-run/scripts/sdw_run.cjs
@@ -2159,16 +2159,17 @@ function cmdRun(options) {
         if (isSubagent) {
           console.log(`\n[Step 5: Conformance Scoring] Dispatched fresh-context judge subagent [mode: subagent, criticity: ${judgeBundle.criticity}].`);
           console.log(`Judge envelope: ${JSON.stringify(envelope, null, 2)}`);
-          console.log(`Spawn one fresh-context subagent to evaluate conformance against ${judgePaths.promptFileRel}`);
+          const judgeModelEffort = formatModelEffortInstruction((envelope && envelope.model) || judgeMeta.model, (envelope && envelope.effort) || judgeMeta.effort);
+          console.log(`Spawn one fresh-context subagent to evaluate conformance against ${judgePaths.promptFileRel}${judgeModelEffort ? ` ${judgeModelEffort}` : ''}`);
           console.log(`When the judge subagent completes, submit the verdict JSON with:`);
-          console.log(`  node "${runCommandPath()}" score submit --run-id ${state.runId} --verdict ${judgePaths.verdictFileRel}`);
+          console.log(`  node "${runCommandPath()}" score submit --run-id ${state.runId} --verdict ${judgePaths.verdictFileRel}${followUpRootFlag(targetRoot)}`);
         } else {
           console.log(`\n[Step 5: Conformance Scoring] Status: awaiting_judgment (criticity: ${judgeBundle.criticity}).`);
           console.log(`Judge context is fenced to the acceptance criteria and the generated diff only (${judgeBundle.diffBytes} bytes${judgeBundle.diffTruncated ? ', truncated' : ''}).`);
           console.log(`  Prompt:  ${judgePaths.promptFileRel}`);
           console.log(`  Verdict: ${judgePaths.verdictFileRel}`);
           console.log(`\nJudge each criterion against the diff, write the verdict JSON, then submit it with:`);
-          console.log(`  node "${runCommandPath()}" score submit --run-id ${state.runId} --verdict <verdictFile>`);
+          console.log(`  node "${runCommandPath()}" score submit --run-id ${state.runId} --verdict <verdictFile>${followUpRootFlag(targetRoot)}`);
         }
         options._runResult = {
           runId: state.runId,
@@ -2524,7 +2525,7 @@ function cmdRun(options) {
         console.log(`\n[Step 7: Delegated Review] Status: awaiting_review [round: ${currentRound}/${reviewConfig.maxIterations}, mode: subagent]`);
         console.log(`Review report expected at: ${paths.reportFileRel}`);
         console.log(`Submit the review report with:`);
-        console.log(`  node "${runCommandPath()}" review submit --run-id ${state.runId} --report ${paths.reportFileRel}`);
+        console.log(`  node "${runCommandPath()}" review submit --run-id ${state.runId} --report ${paths.reportFileRel}${followUpRootFlag(targetRoot)}`);
         options._runResult = {
           runId: state.runId,
           status: 'awaiting_review',
@@ -2544,7 +2545,7 @@ function cmdRun(options) {
         console.log(`\n[Step 7: Delegated Review] Status: awaiting_review_fix [round: ${currentRound}/${reviewConfig.maxIterations}]`);
         console.log(`Fix evidence expected at: ${paths.fixEvidenceFileRel}`);
         console.log(`Submit fix evidence with:`);
-        console.log(`  node "${runCommandPath()}" review fix-finish --run-id ${state.runId} --evidence ${paths.fixEvidenceFileRel}`);
+        console.log(`  node "${runCommandPath()}" review fix-finish --run-id ${state.runId} --evidence ${paths.fixEvidenceFileRel}${followUpRootFlag(targetRoot)}`);
         options._runResult = {
           runId: state.runId,
           status: 'awaiting_review_fix',
@@ -2632,9 +2633,10 @@ function cmdRun(options) {
 
       console.log(`\n[Step 7: Delegated Review] Dispatched fresh-context reviewer subagent [round: ${currentRound}/${reviewConfig.maxIterations}, mode: subagent]`);
       console.log(`Reviewer envelope: ${JSON.stringify(envelope, null, 2)}`);
-      console.log(`Spawn one fresh-context reviewer subagent to evaluate code changes against ${reviewPaths.promptFileRel}`);
+      const reviewerModelEffort = formatModelEffortInstruction(envelope && envelope.model, envelope && envelope.effort);
+      console.log(`Spawn one fresh-context reviewer subagent to evaluate code changes against ${reviewPaths.promptFileRel}${reviewerModelEffort ? ` ${reviewerModelEffort}` : ''}`);
       console.log(`When review completes, submit report JSON with:`);
-      console.log(`  node "${runCommandPath()}" review submit --run-id ${state.runId} --report ${reviewPaths.reportFileRel}`);
+      console.log(`  node "${runCommandPath()}" review submit --run-id ${state.runId} --report ${reviewPaths.reportFileRel}${followUpRootFlag(targetRoot)}`);
 
       options._runResult = {
         runId: state.runId,
@@ -3191,6 +3193,19 @@ function readSpecAcsForState(targetRoot, state) {
   }
 }
 
+function formatModelEffortInstruction(model, effort) {
+  const parts = [];
+  if (model === 'current') {
+    parts.push('Use model "current": inherit the current host model');
+  } else if (model) {
+    parts.push(`Use model "${model}"`);
+  }
+  if (effort) {
+    parts.push(`use effort "${effort}" (effort/variant where the host harness supports it)`);
+  }
+  return parts.length ? `${parts.join('; ')}.` : '';
+}
+
 /**
  * Dispatches the next ready DAG task (Spec 028 AC4-AC8).
  * Exactly one task may be in flight: a second dispatch is rejected.
@@ -3264,7 +3279,7 @@ function dispatchNextTask(context) {
   const rootFlag = sandboxed ? ` --root "${normalizePath(targetRoot)}"` : '';
 
   const previous = tasks[ready.id] || {};
-  const taskRole = ready.role || (ready.id.endsWith('-impl') ? 'implementation' : (ready.id.endsWith('-test') ? 'test_author' : undefined));
+  const taskRole = ready.role || (ready.id.endsWith('-test') ? 'test_author' : 'implementation');
   dispatch.activeTaskId = ready.id;
   dispatch.sequence = (dispatch.sequence || 0) + 1;
   dispatch.dispatchedAt = new Date().toISOString();
@@ -3310,11 +3325,16 @@ function dispatchNextTask(context) {
     effort: taskEffort
   }, { config, env: options && options.env ? options.env : process.env, availableModels: (options && options.availableModels) || config.availableModels });
 
+  tasks[ready.id].harnessAdapter = dispatchPayload.harness;
+  tasks[ready.id].model = dispatchPayload.model;
+  tasks[ready.id].effort = dispatchPayload.effort;
+  const taskModelEffort = formatModelEffortInstruction(dispatchPayload.model, dispatchPayload.effort);
+
   const envelope = {
     runId: state.runId,
     specSlug,
     taskId: ready.id,
-    role: ready.role,
+    role: taskRole,
     title: ready.title,
     status: 'dispatched',
     sequence: dispatch.sequence,
@@ -3326,7 +3346,7 @@ function dispatchNextTask(context) {
     acIds: ready.coveredAcs || [],
     dependencies: ready.dependencies || [],
     harness: dispatchPayload,
-    subagentBrief: `Spawn one subagent for this task only. Give it: read ${sandboxed ? `"${displayPrompt}"` : displayPrompt} and execute it exactly as written, then report back per its report contract.${sandboxed ? ` Run every command with cwd "${displayWorkingDir}".` : ''}`,
+    subagentBrief: `Spawn one subagent for this task only. Give it: read ${sandboxed ? `"${displayPrompt}"` : displayPrompt} and execute it exactly as written, then report back per its report contract.${taskModelEffort ? ` ${taskModelEffort}` : ''}${sandboxed ? ` Run every command with cwd "${displayWorkingDir}".` : ''}`,
     finishCommand: `node "${runCommandPath()}" task finish --run-id ${state.runId} --task ${ready.id} --evidence ${evidenceArg}${rootFlag}`
   };
 
@@ -3345,6 +3365,16 @@ function printDispatchEnvelope(envelope, state, options) {
   console.log(`  Spec:     ${envelope.specPath}`);
   if (envelope.harness) {
     console.log(`  Harness:  ${envelope.harness.harness} (mode: ${envelope.harness.mode})`);
+    if (envelope.harness.model) {
+      console.log(`  Model:    ${envelope.harness.model}`);
+    }
+    if (envelope.harness.effort) {
+      console.log(`  Effort:   ${envelope.harness.effort}`);
+    }
+    const harnessCommand = envelope.harness.command || envelope.harness.instruction;
+    if (harnessCommand) {
+      console.log(`  Harness command: ${harnessCommand}`);
+    }
   }
   console.log(`\nSpawn one subagent for this task only:`);
   console.log(`  ${envelope.subagentBrief}`);
@@ -3885,12 +3915,13 @@ function cmdResume(options) {
           const resumeEffort = activeTask.effort || resumeSpecFrontmatter.effort;
           const resumeDispatch = harnessAdapters.formatDispatch(resumeAdapter, {
             taskId: dispatch.activeTaskId,
-            role: activeRecord.role || activeTask.role,
+            role: activeRecord.role || activeTask.role || (dispatch.activeTaskId && dispatch.activeTaskId.endsWith('-test') ? 'test_author' : 'implementation'),
             title: activeRecord.title || activeTask.title || dispatch.activeTaskId,
             promptFile: activeRecord.promptPath || null,
             model: resumeModel,
             effort: resumeEffort
           }, { config: resumeConfig, env: options && options.env ? options.env : process.env, availableModels: (options && options.availableModels) || resumeConfig.availableModels });
+          const resumeModelEffort = formatModelEffortInstruction(resumeDispatch.model, resumeDispatch.effort);
 
           const envelope = {
             runId: state.runId,
@@ -3907,7 +3938,7 @@ function cmdResume(options) {
             acIds: activeRecord.coveredAcs || activeTask.coveredAcs || [],
             dependencies: activeRecord.dependencies || activeTask.dependencies || [],
             harness: resumeDispatch,
-            subagentBrief: `Spawn one subagent for this task only. Give it: read ${activeRecord.promptPath} and execute it exactly as written, then report back per its report contract.`,
+            subagentBrief: `Spawn one subagent for this task only. Give it: read ${activeRecord.promptPath} and execute it exactly as written, then report back per its report contract.${resumeModelEffort ? ` ${resumeModelEffort}` : ''}`,
             finishCommand: `node "${runCommandPath()}" task finish --run-id ${state.runId} --task ${dispatch.activeTaskId} --evidence ${sandbox.readMarker(targetRoot) ? `"${activeRecord.evidencePath}"` : activeRecord.evidencePath}${sandbox.readMarker(targetRoot) ? ` --root "${normalizePath(targetRoot)}"` : ''}`
           };
           printDispatchEnvelope(envelope, state, options);
@@ -4381,9 +4412,10 @@ function cmdReviewSubmit(options) {
   console.log(`[sdw-run review submit] ${validation.data.blockingCount} blocking finding(s) identified in round ${currentRound}.`);
   console.log(`Initiating remediation round ${currentRound}/${maxIterations}.`);
   console.log(`Fixer envelope: ${JSON.stringify(fixerEnvelope, null, 2)}`);
-  console.log(`Spawn fresh fixer subagent scoped to: ${fixerEnvelope.targetFiles.join(', ')}`);
+  const fixerModelEffort = formatModelEffortInstruction(fixerEnvelope.model, fixerEnvelope.effort);
+  console.log(`Spawn fresh fixer subagent scoped to: ${fixerEnvelope.targetFiles.join(', ')}${fixerModelEffort ? ` ${fixerModelEffort}` : ''}`);
   console.log(`When fix is applied, submit fix evidence with:`);
-  console.log(`  node "${runCommandPath()}" review fix-finish --run-id ${state.runId} --evidence ${paths.fixEvidenceFileRel}`);
+  console.log(`  node "${runCommandPath()}" review fix-finish --run-id ${state.runId} --evidence ${paths.fixEvidenceFileRel}${followUpRootFlag(targetRoot)}`);
   return 0;
 }
 
@@ -4555,7 +4587,7 @@ function cmdReviewFixFinish(options) {
   console.log(`[sdw-run review fix-finish] Advanced to review round ${nextRound}/${maxIterations}.`);
   console.log(`Dispatched fresh reviewer envelope: ${JSON.stringify(nextEnvelope, null, 2)}`);
   console.log(`Re-evaluate updated diff and submit review report with:`);
-  console.log(`  node "${runCommandPath()}" review submit --run-id ${state.runId} --report ${paths.reportFileRel}`);
+  console.log(`  node "${runCommandPath()}" review submit --run-id ${state.runId} --report ${paths.reportFileRel}${followUpRootFlag(targetRoot)}`);
   return 0;
 }
 
diff --git a/tests/sdw_run_dispatch_envelope_visibility.test.cjs b/tests/sdw_run_dispatch_envelope_visibility.test.cjs
new file mode 100644
index 0000000..950c2d5
--- /dev/null
+++ b/tests/sdw_run_dispatch_envelope_visibility.test.cjs
@@ -0,0 +1,410 @@
+'use strict';
+
+// Spec 00094 (task-1-test): dispatch envelopes must surface the resolved
+// harness adapter, model, and effort in printed output, persisted run
+// state, and subagent spawn instructions (AC1-AC4).
+
+const test = require('node:test');
+const assert = require('node:assert/strict');
+const fs = require('fs');
+const path = require('path');
+const os = require('os');
+const { execSync } = require('child_process');
+
+const stateManager = require('../skills/sdw-run/scripts/state_manager.cjs');
+const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
+const { installJudgeEnv, clearJudgeEnv } = require('./fixtures/judge_env.cjs');
+
+function captureConsole(fn) {
+  const lines = [];
+  const orig = { log: console.log, warn: console.warn, error: console.error };
+  const sink = (...args) => lines.push(args.map(String).join(' '));
+  console.log = sink;
+  console.warn = sink;
+  console.error = sink;
+  try {
+    const result = fn();
+    return { result, output: lines.join('\n') };
+  } finally {
+    console.log = orig.log;
+    console.warn = orig.warn;
+    console.error = orig.error;
+  }
+}
+
+// The spawn line plus the two lines printed after it. The judge/reviewer/
+// fixer JSON envelopes are printed BEFORE the spawn line, so a forward
+// window isolates the plain-text spawn instruction from the JSON payload.
+function spawnWindow(output, needle) {
+  const lines = output.split(/\r?\n/);
+  const idx = lines.findIndex(line => line.includes(needle));
+  assert.notEqual(idx, -1, `Expected printed output to contain "${needle}":\n${output}`);
+  return lines.slice(idx, idx + 3).join('\n');
+}
+
+function assertEffortInSpawnInstruction(output, needle, effort) {
+  const window = spawnWindow(output, needle);
+  assert.ok(
+    window.includes(effort) && /(effort|variant)/i.test(window),
+    `Spawn instruction for "${needle}" must state the resolved effort "${effort}" (effort/variant):\n${window}`
+  );
+}
+
+function setupWorkspace(configOverride = {}) {
+  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-94-env-'));
+  const sdwDir = path.join(tmpDir, '.sdw');
+  fs.mkdirSync(sdwDir, { recursive: true });
+  const config = {
+    specsDir: '{projectRoot}/.sdw/specs',
+    stateDir: '{projectRoot}/.sdw/state',
+    ...configOverride
+  };
+  fs.writeFileSync(path.join(sdwDir, 'config.json'), JSON.stringify(config, null, 2), 'utf8');
+  return { tmpDir, sdwDir };
+}
+
+function dispatchDirect(configOverride, taskOverrides = {}, options = {}) {
+  const ws = setupWorkspace(configOverride);
+  const state = {
+    runId: 'run-94-env',
+    specSlug: 'test-spec',
+    specPath: path.join(ws.tmpDir, '.sdw', 'specs', '00001-test.md'),
+    steps: { 4: { status: 'pending', tasks: {} } }
+  };
+  const dagPlan = {
+    tasks: [{
+      id: 'task-1-impl',
+      role: 'implementation',
+      title: 'Impl task',
+      coveredAcs: ['AC1'],
+      dependencies: [],
+      ...taskOverrides
+    }]
+  };
+  const result = sdwRun.dispatchNextTask({
+    targetRoot: ws.tmpDir,
+    state,
+    dagPlan,
+    specAcs: [{ id: 'AC1', text: 'Test AC' }],
+    specSlug: 'test-spec',
+    specPath: state.specPath,
+    options
+  });
+  return { ws, state, result };
+}
+
+const COMPLEX_SPEC = `---
+slug: dispatch-demo
+---
+# Dispatch Demo
+## Description
+Exercises the CLI, run state, and git integration.
+## Acceptance Criteria
+- AC1: The system shall record cli run state.
+- AC2: The system shall persist state on disk.
+- AC3: The system shall record git changes.
+- AC4: The system shall report cli status.
+- AC5: The system shall resume from state.
+- AC6: The system shall finish the git workflow.
+`;
+
+const SCORE_SPEC = `---
+slug: score-spec
+---
+# Score Spec
+## Acceptance Criteria
+- AC1: The system shall record a run state file.
+- AC2: The system shall resume from that file.
+`;
+
+function setupGitRepo({ specRel, specBody, config }) {
+  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-94-repo-'));
+  const specsDir = path.join(root, '.sdw', 'specs');
+  fs.mkdirSync(specsDir, { recursive: true });
+  fs.writeFileSync(path.join(root, specRel), specBody);
+  execSync('git init -q', { cwd: root, stdio: 'ignore' });
+  execSync('git config user.email "test@example.com"', { cwd: root, stdio: 'ignore' });
+  execSync('git config user.name "SDW Test"', { cwd: root, stdio: 'ignore' });
+  fs.writeFileSync(path.join(root, 'app.cjs'), '// baseline\n');
+  execSync('git add .sdw app.cjs', { cwd: root, stdio: 'ignore' });
+  execSync('git commit -qm "baseline"', { cwd: root, stdio: 'ignore' });
+  if (config) {
+    fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify(config, null, 2), 'utf8');
+  }
+  return root;
+}
+
+function pauseAtDispatch(root) {
+  return sdwRun.cmdRun({
+    root,
+    specPath: '.sdw/specs/dispatch-demo.md',
+    skipReview: true,
+    skipPr: true,
+    segregateTests: false
+  });
+}
+
+// Command-mode implementer (mirrors sdw_run_scoring.test.cjs): runs unattended.
+function commandImplOptions() {
+  const script = [
+    "const fs = require('fs');",
+    "fs.appendFileSync('app.cjs', '// implemented\\n');",
+    'fs.writeFileSync(process.env.SDW_EVIDENCE_FILE, JSON.stringify({',
+    "  taskId: process.env.SDW_TASK_ID,",
+    "  status: 'success',",
+    "  acIds: ['AC1', 'AC2'],",
+    "  filesChanged: ['app.cjs'],",
+    "  tests: [],",
+    "  summary: 'implemented app.cjs'",
+    '}));'
+  ].join(' ');
+  return {
+    implementation: {
+      mode: 'command',
+      segregateTests: false,
+      command: `node -e "${script.replace(/"/g, '\\"')}"`
+    }
+  };
+}
+
+test('00094 AC1: non-JSON dispatch print shows adapter, resolved model, resolved effort, and harness command', () => {
+  const root = setupGitRepo({
+    specRel: '.sdw/specs/dispatch-demo.md',
+    specBody: COMPLEX_SPEC,
+    config: {
+      harness: { adapter: 'opencode' },
+      llmConfig: { implement: { model: 'impl-model-94x', effort: 'high' } }
+    }
+  });
+  try {
+    const { result: code, output } = captureConsole(() => pauseAtDispatch(root));
+    assert.equal(code, 4, `Dispatch pauses at Step 4:\n${output}`);
+    assert.ok(/Harness:.*opencode/.test(output), `Print must name the harness adapter:\n${output}`);
+
+    const lines = output.split(/\r?\n/);
+    const modelLine = lines.find(line => /model/i.test(line) && line.includes('impl-model-94x'));
+    assert.ok(modelLine, `Print must show the resolved model on a model line:\n${output}`);
+
+    const effortLine = lines.find(line => /(effort|variant)/i.test(line) && /\bhigh\b/.test(line));
+    assert.ok(effortLine, `Print must show the resolved effort on an effort/variant line:\n${output}`);
+
+    assert.ok(
+      output.includes('opencode run'),
+      `Print must show the harness command for the dispatched task:\n${output}`
+    );
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('00094 AC2: dispatchNextTask persists harness adapter, resolved model, and resolved effort on the task record', () => {
+  const { ws, state, result } = dispatchDirect({
+    harness: { adapter: 'opencode' },
+    llmConfig: { implement: { model: 'impl-model-94x', effort: 'high' } }
+  });
+  try {
+    assert.ok(result.ok, `Dispatch must succeed: ${result.reason || ''}`);
+    assert.equal(result.envelope.harness.harness, 'opencode');
+    assert.equal(result.envelope.harness.model, 'impl-model-94x');
+    assert.equal(result.envelope.harness.effort, 'high');
+
+    const record = state.steps[4].tasks['task-1-impl'];
+    assert.ok(record, 'Dispatch must persist a task record in run state');
+    assert.equal(record.harnessAdapter, 'opencode', 'Task record must persist the harness adapter name');
+    assert.equal(record.model, 'impl-model-94x', 'Task record must persist the resolved model');
+    assert.equal(record.effort, 'high', 'Task record must persist the resolved effort');
+  } finally {
+    fs.rmSync(ws.tmpDir, { recursive: true, force: true });
+  }
+});
+
+test('00094 AC3+AC4: subagentBrief states the concrete resolved model (use it) and the resolved effort', () => {
+  const { ws, result } = dispatchDirect({
+    harness: { adapter: 'generic' },
+    llmConfig: { implement: { model: 'impl-model-94x', effort: 'high' } }
+  });
+  try {
+    assert.ok(result.ok, `Dispatch must succeed: ${result.reason || ''}`);
+    const brief = result.envelope.subagentBrief;
+    assert.ok(brief.includes('impl-model-94x'), `Brief must include the resolved model: ${brief}`);
+    assert.ok(/model/i.test(brief), `Brief must label the model: ${brief}`);
+    assert.ok(/\buse\b/i.test(brief), `Brief must instruct the orchestrator to use the model: ${brief}`);
+    assert.ok(
+      brief.includes('high') && /(effort|variant)/i.test(brief),
+      `Brief must include the resolved effort: ${brief}`
+    );
+  } finally {
+    fs.rmSync(ws.tmpDir, { recursive: true, force: true });
+  }
+});
+
+test('00094 AC3: subagentBrief for the "current" sentinel instructs inheriting the current host model', () => {
+  const { ws, result } = dispatchDirect({
+    harness: { adapter: 'generic' }
+  });
+  try {
+    assert.ok(result.ok, `Dispatch must succeed: ${result.reason || ''}`);
+    assert.equal(result.envelope.harness.model, 'current', 'Default resolution is the current sentinel');
+    const brief = result.envelope.subagentBrief;
+    assert.ok(brief.includes('current'), `Brief must name the current sentinel: ${brief}`);
+    assert.ok(/inherit/i.test(brief), `Brief must instruct inheriting the host model: ${brief}`);
+    assert.ok(/host/i.test(brief), `Brief must reference the current host model: ${brief}`);
+  } finally {
+    fs.rmSync(ws.tmpDir, { recursive: true, force: true });
+  }
+});
+
+test('00094 AC3+AC4: resume redispatch brief states the resolved model and effort', () => {
+  const root = setupGitRepo({
+    specRel: '.sdw/specs/dispatch-demo.md',
+    specBody: COMPLEX_SPEC,
+    config: {
+      harness: { adapter: 'generic' },
+      llmConfig: { implement: { model: 'impl-model-94x', effort: 'high' } }
+    }
+  });
+  try {
+    const pause = captureConsole(() => pauseAtDispatch(root));
+    assert.equal(pause.result, 4, `Dispatch pauses at Step 4:\n${pause.output}`);
+    const state = stateManager.findLatestRunState(root);
+
+    const { result: code, output } = captureConsole(() => sdwRun.cmdResume({
+      root,
+      runId: state.runId,
+      skipReview: true,
+      skipPr: true
+    }));
+    assert.equal(code, 4, `Resume re-emits the in-flight envelope and pauses:\n${output}`);
+
+    const window = spawnWindow(output, 'Spawn one subagent for this task only. Give it:');
+    assert.ok(window.includes('impl-model-94x'), `Resume brief must include the resolved model:\n${window}`);
+    assert.ok(/model/i.test(window), `Resume brief must label the model:\n${window}`);
+    assert.ok(
+      window.includes('high') && /(effort|variant)/i.test(window),
+      `Resume brief must include the resolved effort:\n${window}`
+    );
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('00094 AC4: printed judge spawn instruction states the resolved effort', () => {
+  const previous = process.env.SDW_JUDGE_COMMAND;
+  const root = setupGitRepo({
+    specRel: '.sdw/specs/score-spec.md',
+    specBody: SCORE_SPEC,
+    config: {
+      llmConfig: { judge: { model: 'judge-model-94x', effort: 'high' } }
+    }
+  });
+  try {
+    clearJudgeEnv();
+    const { result: code, output } = captureConsole(() => sdwRun.cmdRun({
+      root,
+      specPath: '.sdw/specs/score-spec.md',
+      skipReview: true,
+      skipPr: true,
+      ...commandImplOptions()
+    }));
+    assert.equal(code, 5, `Run pauses awaiting judgment:\n${output}`);
+    assertEffortInSpawnInstruction(
+      output,
+      'Spawn one fresh-context subagent to evaluate conformance',
+      'high'
+    );
+  } finally {
+    if (previous) process.env.SDW_JUDGE_COMMAND = previous;
+    else clearJudgeEnv();
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('00094 AC4: printed reviewer spawn instruction states the resolved effort', () => {
+  const previous = process.env.SDW_JUDGE_COMMAND;
+  const root = setupGitRepo({
+    specRel: '.sdw/specs/score-spec.md',
+    specBody: SCORE_SPEC,
+    config: {
+      llmConfig: { reviewer: { model: 'reviewer-model-94x', effort: 'medium' } }
+    }
+  });
+  try {
+    installJudgeEnv();
+    const { result: code, output } = captureConsole(() => sdwRun.cmdRun({
+      root,
+      specPath: '.sdw/specs/score-spec.md',
+      skipReview: false,
+      skipPr: true,
+      ...commandImplOptions()
+    }));
+    assert.equal(code, 5, `Run pauses awaiting review:\n${output}`);
+    assertEffortInSpawnInstruction(
+      output,
+      'Spawn one fresh-context reviewer subagent',
+      'medium'
+    );
+  } finally {
+    if (previous) process.env.SDW_JUDGE_COMMAND = previous;
+    else clearJudgeEnv();
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('00094 AC4: printed fixer spawn instruction states the resolved effort', () => {
+  const ws = setupWorkspace({
+    llmConfig: { fixer: { model: 'fixer-model-94x', effort: 'low' } }
+  });
+  try {
+    const root = ws.tmpDir;
+    const runId = 'run-94-fixer';
+    const stateDir = path.join(root, '.sdw', 'state');
+    fs.mkdirSync(stateDir, { recursive: true });
+    const state = {
+      runId,
+      specSlug: 'fixer-spec',
+      specPath: '.sdw/specs/fixer-spec.md',
+      status: 'in_progress',
+      steps: {
+        7: {
+          name: 'code_review',
+          status: 'awaiting_review',
+          output: {
+            codeReview: {
+              mode: 'subagent',
+              round: 1,
+              maxIterations: 5,
+              status: 'awaiting_review',
+              rounds: []
+            }
+          }
+        }
+      }
+    };
+    fs.writeFileSync(path.join(stateDir, `${runId}.state.json`), JSON.stringify(state, null, 2), 'utf8');
+
+    const reportPath = path.join(root, 'report.json');
+    fs.writeFileSync(reportPath, JSON.stringify({
+      passed: false,
+      blockingCount: 1,
+      findings: [{
+        id: 'F1',
+        defectClass: 'bug',
+        file: 'app.cjs',
+        line: 1,
+        evidence: 'broken behaviour',
+        otherLocations: [],
+        severity: 'critical'
+      }]
+    }, null, 2), 'utf8');
+
+    const { result: code, output } = captureConsole(() => sdwRun.cmdReviewSubmit({
+      root,
+      runId,
+      reportPath
+    }));
+    assert.equal(code, 0, `Review submit with a blocking finding dispatches the fixer:\n${output}`);
+    assertEffortInSpawnInstruction(output, 'Spawn fresh fixer subagent', 'low');
+  } finally {
+    fs.rmSync(ws.tmpDir, { recursive: true, force: true });
+  }
+});
diff --git a/tests/sdw_run_dispatch_sandbox_root.test.cjs b/tests/sdw_run_dispatch_sandbox_root.test.cjs
new file mode 100644
index 0000000..c76bbd8
--- /dev/null
+++ b/tests/sdw_run_dispatch_sandbox_root.test.cjs
@@ -0,0 +1,601 @@
+'use strict';
+
+// Spec 00094 (task-2-test): follow-up commands emitted in evaluator
+// envelopes and printed instructions must carry `--root "<clonePath>"`
+// while a run executes in a sandbox clone (AC5), omit it otherwise
+// (AC6), and printed dispatch lines must be omitted (never fabricated)
+// when the harness payload carries no model or no command (AC7).
+
+const test = require('node:test');
+const assert = require('node:assert/strict');
+const fs = require('fs');
+const path = require('path');
+const os = require('os');
+const { execSync } = require('child_process');
+
+const stateManager = require('../skills/sdw-run/scripts/state_manager.cjs');
+const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
+const scoreEvaluator = require('../skills/sdw-run/scripts/score_evaluator.cjs');
+const reviewEvaluator = require('../skills/sdw-run/scripts/review_evaluator.cjs');
+const harnessAdapters = require('../skills/sdw-run/scripts/harness_adapters.cjs');
+const { installJudgeEnv, clearJudgeEnv } = require('./fixtures/judge_env.cjs');
+
+function norm(p) {
+  return String(p).replace(/\\/g, '/');
+}
+
+function rootFlag(root) {
+  return `--root "${norm(root)}"`;
+}
+
+function captureConsole(fn) {
+  const lines = [];
+  const orig = { log: console.log, warn: console.warn, error: console.error };
+  const sink = (...args) => lines.push(args.map(String).join(' '));
+  console.log = sink;
+  console.warn = sink;
+  console.error = sink;
+  try {
+    const result = fn();
+    return { result, output: lines.join('\n') };
+  } finally {
+    console.log = orig.log;
+    console.warn = orig.warn;
+    console.error = orig.error;
+  }
+}
+
+// The sandbox single source of truth is the marker file readMarker()
+// checks: <root>/.sdw/sandbox/.sandbox-marker.json with a runId.
+function writeSandboxMarker(root, runId = 'run-94-sbx') {
+  const dir = path.join(root, '.sdw', 'sandbox');
+  fs.mkdirSync(dir, { recursive: true });
+  fs.writeFileSync(path.join(dir, '.sandbox-marker.json'), JSON.stringify({
+    runId,
+    branch: `sdw-sandbox/${runId}`,
+    sourceRoot: root
+  }, null, 2), 'utf8');
+}
+
+// Printed follow-up instruction lines, excluding the envelope JSON
+// payload lines (which carry the same command under a JSON key).
+function followUpLines(output, needle) {
+  return output.split(/\r?\n/).filter(line =>
+    line.includes(needle) && !line.includes('"submitCommand"') && !line.includes('"finishCommand"'));
+}
+
+function assertRootOnPrintedFollowUp(output, needle, root) {
+  const lines = followUpLines(output, needle);
+  assert.ok(lines.length > 0, `Printed output must contain a "${needle}" instruction:\n${output}`);
+  assert.ok(
+    lines.some(line => line.includes(rootFlag(root))),
+    `Printed "${needle}" instruction must include ${rootFlag(root)}:\n${lines.join('\n')}`
+  );
+}
+
+function assertNoRootOnPrintedFollowUp(output, needle) {
+  const lines = followUpLines(output, needle);
+  assert.ok(lines.length > 0, `Printed output must contain a "${needle}" instruction:\n${output}`);
+  assert.ok(
+    lines.every(line => !line.includes('--root')),
+    `Printed "${needle}" instruction must omit --root outside a sandbox:\n${lines.join('\n')}`
+  );
+}
+
+function setupWorkspace(configOverride = {}) {
+  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-94-sbx-'));
+  const sdwDir = path.join(tmpDir, '.sdw');
+  fs.mkdirSync(sdwDir, { recursive: true });
+  const config = {
+    specsDir: '{projectRoot}/.sdw/specs',
+    stateDir: '{projectRoot}/.sdw/state',
+    ...configOverride
+  };
+  fs.writeFileSync(path.join(sdwDir, 'config.json'), JSON.stringify(config, null, 2), 'utf8');
+  return { tmpDir, sdwDir };
+}
+
+const SCORE_SPEC = `---
+slug: score-spec
+---
+# Score Spec
+## Acceptance Criteria
+- AC1: The system shall record a run state file.
+- AC2: The system shall resume from that file.
+`;
+
+function setupGitRepo({ specRel, specBody, config, sandbox = false }) {
+  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-94-sbx-repo-'));
+  const specsDir = path.join(root, '.sdw', 'specs');
+  fs.mkdirSync(specsDir, { recursive: true });
+  fs.writeFileSync(path.join(root, specRel), specBody);
+  execSync('git init -q', { cwd: root, stdio: 'ignore' });
+  execSync('git config user.email "test@example.com"', { cwd: root, stdio: 'ignore' });
+  execSync('git config user.name "SDW Test"', { cwd: root, stdio: 'ignore' });
+  fs.writeFileSync(path.join(root, 'app.cjs'), '// baseline\n');
+  execSync('git add .sdw app.cjs', { cwd: root, stdio: 'ignore' });
+  execSync('git commit -qm "baseline"', { cwd: root, stdio: 'ignore' });
+  if (config) {
+    fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify(config, null, 2), 'utf8');
+  }
+  if (sandbox) writeSandboxMarker(root);
+  return root;
+}
+
+// Command-mode implementer (mirrors sdw_run_scoring.test.cjs): runs unattended.
+function commandImplOptions() {
+  const script = [
+    "const fs = require('fs');",
+    "fs.appendFileSync('app.cjs', '// implemented\\n');",
+    'fs.writeFileSync(process.env.SDW_EVIDENCE_FILE, JSON.stringify({',
+    "  taskId: process.env.SDW_TASK_ID,",
+    "  status: 'success',",
+    "  acIds: ['AC1', 'AC2'],",
+    "  filesChanged: ['app.cjs'],",
+    "  tests: [],",
+    "  summary: 'implemented app.cjs'",
+    '}));'
+  ].join(' ');
+  return {
+    implementation: {
+      mode: 'command',
+      segregateTests: false,
+      command: `node -e "${script.replace(/"/g, '\\"')}"`
+    }
+  };
+}
+
+function withJudgeEnv(previous) {
+  if (previous) process.env.SDW_JUDGE_COMMAND = previous;
+  else clearJudgeEnv();
+}
+
+// ---------------------------------------------------------------------------
+// AC5/AC6: evaluator envelope commands (unit level)
+// ---------------------------------------------------------------------------
+
+test('00094 AC5: judge envelope score submit command includes --root in a sandbox clone', () => {
+  const ws = setupWorkspace();
+  try {
+    writeSandboxMarker(ws.tmpDir);
+    const envelope = scoreEvaluator.buildJudgeEnvelope({
+      slug: 'score-spec',
+      runId: 'run-94-sbx',
+      targetRoot: ws.tmpDir,
+      acs: [{ id: 'AC1', text: 'records state' }],
+      judge: { model: 'judge-model-94x', effort: 'high' },
+      skillsRoot: 'skills'
+    });
+    assert.ok(
+      envelope.submitCommand.includes(rootFlag(ws.tmpDir)),
+      `Judge submitCommand must include ${rootFlag(ws.tmpDir)}:\n${envelope.submitCommand}`
+    );
+  } finally {
+    fs.rmSync(ws.tmpDir, { recursive: true, force: true });
+  }
+});
+
+test('00094 AC6: judge envelope score submit command omits --root outside a sandbox', () => {
+  const ws = setupWorkspace();
+  try {
+    const envelope = scoreEvaluator.buildJudgeEnvelope({
+      slug: 'score-spec',
+      runId: 'run-94-plain',
+      targetRoot: ws.tmpDir,
+      acs: [{ id: 'AC1', text: 'records state' }],
+      judge: { model: 'judge-model-94x', effort: 'high' },
+      skillsRoot: 'skills'
+    });
+    assert.ok(envelope.submitCommand.includes('score submit'), 'Envelopes still shows the score submit command');
+    assert.ok(
+      !envelope.submitCommand.includes('--root'),
+      `Judge submitCommand must omit --root outside a sandbox:\n${envelope.submitCommand}`
+    );
+  } finally {
+    fs.rmSync(ws.tmpDir, { recursive: true, force: true });
+  }
+});
+
+test('00094 AC5: reviewer envelope review submit command includes --root in a sandbox clone', () => {
+  const ws = setupWorkspace();
+  try {
+    writeSandboxMarker(ws.tmpDir);
+    const envelope = reviewEvaluator.buildReviewerEnvelope({
+      slug: 'score-spec',
+      runId: 'run-94-sbx',
+      targetRoot: ws.tmpDir,
+      skillsRoot: 'skills',
+      reviewConfig: { mode: 'subagent', maxIterations: 5, model: 'reviewer-model-94x', effort: 'medium' },
+      iteration: 1,
+      config: { llmConfig: { reviewer: { model: 'reviewer-model-94x', effort: 'medium' } } }
+    });
+    assert.ok(
+      envelope.submitCommand.includes(rootFlag(ws.tmpDir)),
+      `Reviewer submitCommand must include ${rootFlag(ws.tmpDir)}:\n${envelope.submitCommand}`
+    );
+  } finally {
+    fs.rmSync(ws.tmpDir, { recursive: true, force: true });
+  }
+});
+
+test('00094 AC6: reviewer envelope review submit command omits --root outside a sandbox', () => {
+  const ws = setupWorkspace();
+  try {
+    const envelope = reviewEvaluator.buildReviewerEnvelope({
+      slug: 'score-spec',
+      runId: 'run-94-plain',
+      targetRoot: ws.tmpDir,
+      skillsRoot: 'skills',
+      reviewConfig: { mode: 'subagent', maxIterations: 5, model: 'reviewer-model-94x', effort: 'medium' },
+      iteration: 1,
+      config: { llmConfig: { reviewer: { model: 'reviewer-model-94x', effort: 'medium' } } }
+    });
+    assert.ok(envelope.submitCommand.includes('review submit'), 'Envelope still shows the review submit command');
+    assert.ok(
+      !envelope.submitCommand.includes('--root'),
+      `Reviewer submitCommand must omit --root outside a sandbox:\n${envelope.submitCommand}`
+    );
+  } finally {
+    fs.rmSync(ws.tmpDir, { recursive: true, force: true });
+  }
+});
+
+test('00094 AC5: fixer envelope review fix-finish command includes --root in a sandbox clone', () => {
+  const ws = setupWorkspace();
+  try {
+    writeSandboxMarker(ws.tmpDir);
+    const envelope = reviewEvaluator.buildFixerEnvelope({
+      slug: 'score-spec',
+      runId: 'run-94-sbx',
+      targetRoot: ws.tmpDir,
+      skillsRoot: 'skills',
+      iteration: 1,
+      findings: [{ id: 'F1', defectClass: 'bug', file: 'app.cjs', line: 1, evidence: 'broken', otherLocations: [], severity: 'critical' }],
+      config: { llmConfig: { fixer: { model: 'fixer-model-94x', effort: 'low' } } }
+    });
+    assert.ok(
+      envelope.finishCommand.includes(rootFlag(ws.tmpDir)),
+      `Fixer finishCommand must include ${rootFlag(ws.tmpDir)}:\n${envelope.finishCommand}`
+    );
+  } finally {
+    fs.rmSync(ws.tmpDir, { recursive: true, force: true });
+  }
+});
+
+test('00094 AC6: fixer envelope review fix-finish command omits --root outside a sandbox', () => {
+  const ws = setupWorkspace();
+  try {
+    const envelope = reviewEvaluator.buildFixerEnvelope({
+      slug: 'score-spec',
+      runId: 'run-94-plain',
+      targetRoot: ws.tmpDir,
+      skillsRoot: 'skills',
+      iteration: 1,
+      findings: [{ id: 'F1', defectClass: 'bug', file: 'app.cjs', line: 1, evidence: 'broken', otherLocations: [], severity: 'critical' }],
+      config: { llmConfig: { fixer: { model: 'fixer-model-94x', effort: 'low' } } }
+    });
+    assert.ok(envelope.finishCommand.includes('review fix-finish'), 'Envelope still shows the fix-finish command');
+    assert.ok(
+      !envelope.finishCommand.includes('--root'),
+      `Fixer finishCommand must omit --root outside a sandbox:\n${envelope.finishCommand}`
+    );
+  } finally {
+    fs.rmSync(ws.tmpDir, { recursive: true, force: true });
+  }
+});
+
+// ---------------------------------------------------------------------------
+// AC5/AC6: printed follow-up instructions and persisted envelopes (workflow)
+// ---------------------------------------------------------------------------
+
+function runJudgePause(root) {
+  const previous = process.env.SDW_JUDGE_COMMAND;
+  try {
+    clearJudgeEnv();
+    return captureConsole(() => sdwRun.cmdRun({
+      root,
+      specPath: '.sdw/specs/score-spec.md',
+      skipReview: true,
+      skipPr: true,
+      ...commandImplOptions()
+    }));
+  } finally {
+    withJudgeEnv(previous);
+  }
+}
+
+test('00094 AC5: printed score submit instruction and judge envelope include --root in a sandbox clone', () => {
+  const root = setupGitRepo({
+    specRel: '.sdw/specs/score-spec.md',
+    specBody: SCORE_SPEC,
+    config: { llmConfig: { judge: { model: 'judge-model-94x', effort: 'high' } } },
+    sandbox: true
+  });
+  try {
+    const { result: code, output } = runJudgePause(root);
+    assert.equal(code, 5, `Run pauses awaiting judgment:\n${output}`);
+    assertRootOnPrintedFollowUp(output, 'score submit', root);
+
+    const state = stateManager.findLatestRunState(root);
+    const envelope = state.steps[5].output.envelope;
+    assert.ok(envelope, 'Persisted step 5 output must carry the judge envelope');
+    assert.ok(
+      envelope.submitCommand.includes(rootFlag(root)),
+      `Persisted judge submitCommand must include ${rootFlag(root)}:\n${envelope.submitCommand}`
+    );
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('00094 AC6: printed score submit instruction and judge envelope omit --root outside a sandbox', () => {
+  const root = setupGitRepo({
+    specRel: '.sdw/specs/score-spec.md',
+    specBody: SCORE_SPEC,
+    config: { llmConfig: { judge: { model: 'judge-model-94x', effort: 'high' } } }
+  });
+  try {
+    const { result: code, output } = runJudgePause(root);
+    assert.equal(code, 5, `Run pauses awaiting judgment:\n${output}`);
+    assertNoRootOnPrintedFollowUp(output, 'score submit');
+
+    const state = stateManager.findLatestRunState(root);
+    const envelope = state.steps[5].output.envelope;
+    assert.ok(envelope, 'Persisted step 5 output must carry the judge envelope');
+    assert.ok(
+      !envelope.submitCommand.includes('--root'),
+      `Persisted judge submitCommand must omit --root:\n${envelope.submitCommand}`
+    );
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+function runReviewPause(root) {
+  const previous = process.env.SDW_JUDGE_COMMAND;
+  try {
+    installJudgeEnv();
+    return captureConsole(() => sdwRun.cmdRun({
+      root,
+      specPath: '.sdw/specs/score-spec.md',
+      skipReview: false,
+      skipPr: true,
+      ...commandImplOptions()
+    }));
+  } finally {
+    withJudgeEnv(previous);
+  }
+}
+
+test('00094 AC5: printed review submit instruction and reviewer envelope include --root in a sandbox clone', () => {
+  const root = setupGitRepo({
+    specRel: '.sdw/specs/score-spec.md',
+    specBody: SCORE_SPEC,
+    config: { llmConfig: { reviewer: { model: 'reviewer-model-94x', effort: 'medium' } } },
+    sandbox: true
+  });
+  try {
+    const { result: code, output } = runReviewPause(root);
+    assert.equal(code, 5, `Run pauses awaiting review:\n${output}`);
+    assertRootOnPrintedFollowUp(output, 'review submit', root);
+
+    const state = stateManager.findLatestRunState(root);
+    const envelope = state.steps[7].output.envelope;
+    assert.ok(envelope, 'Persisted step 7 output must carry the reviewer envelope');
+    assert.ok(
+      envelope.submitCommand.includes(rootFlag(root)),
+      `Persisted reviewer submitCommand must include ${rootFlag(root)}:\n${envelope.submitCommand}`
+    );
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('00094 AC6: printed review submit instruction and reviewer envelope omit --root outside a sandbox', () => {
+  const root = setupGitRepo({
+    specRel: '.sdw/specs/score-spec.md',
+    specBody: SCORE_SPEC,
+    config: { llmConfig: { reviewer: { model: 'reviewer-model-94x', effort: 'medium' } } }
+  });
+  try {
+    const { result: code, output } = runReviewPause(root);
+    assert.equal(code, 5, `Run pauses awaiting review:\n${output}`);
+    assertNoRootOnPrintedFollowUp(output, 'review submit');
+
+    const state = stateManager.findLatestRunState(root);
+    const envelope = state.steps[7].output.envelope;
+    assert.ok(envelope, 'Persisted step 7 output must carry the reviewer envelope');
+    assert.ok(
+      !envelope.submitCommand.includes('--root'),
+      `Persisted reviewer submitCommand must omit --root:\n${envelope.submitCommand}`
+    );
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+function runFixerDispatch(root) {
+  const runId = 'run-94-fixer';
+  const stateDir = path.join(root, '.sdw', 'state');
+  fs.mkdirSync(stateDir, { recursive: true });
+  const state = {
+    runId,
+    specSlug: 'fixer-spec',
+    specPath: '.sdw/specs/fixer-spec.md',
+    status: 'in_progress',
+    steps: {
+      7: {
+        name: 'code_review',
+        status: 'awaiting_review',
+        output: {
+          codeReview: {
+            mode: 'subagent',
+            round: 1,
+            maxIterations: 5,
+            status: 'awaiting_review',
+            rounds: []
+          }
+        }
+      }
+    }
+  };
+  fs.writeFileSync(path.join(stateDir, `${runId}.state.json`), JSON.stringify(state, null, 2), 'utf8');
+
+  const reportPath = path.join(root, 'report.json');
+  fs.writeFileSync(reportPath, JSON.stringify({
+    passed: false,
+    blockingCount: 1,
+    findings: [{
+      id: 'F1',
+      defectClass: 'bug',
+      file: 'app.cjs',
+      line: 1,
+      evidence: 'broken behaviour',
+      otherLocations: [],
+      severity: 'critical'
+    }]
+  }, null, 2), 'utf8');
+
+  return captureConsole(() => sdwRun.cmdReviewSubmit({ root, runId, reportPath }));
+}
+
+test('00094 AC5: printed review fix-finish instruction and fixer envelope include --root in a sandbox clone', () => {
+  const ws = setupWorkspace({
+    llmConfig: { fixer: { model: 'fixer-model-94x', effort: 'low' } }
+  });
+  try {
+    writeSandboxMarker(ws.tmpDir);
+    const { result: code, output } = runFixerDispatch(ws.tmpDir);
+    assert.equal(code, 0, `Review submit with a blocking finding dispatches the fixer:\n${output}`);
+    assertRootOnPrintedFollowUp(output, 'review fix-finish', ws.tmpDir);
+
+    const state = stateManager.loadRunState(ws.tmpDir, 'run-94-fixer');
+    const envelope = state.steps[7].output.fixerEnvelope;
+    assert.ok(envelope, 'Persisted step 7 output must carry the fixer envelope');
+    assert.ok(
+      envelope.finishCommand.includes(rootFlag(ws.tmpDir)),
+      `Persisted fixer finishCommand must include ${rootFlag(ws.tmpDir)}:\n${envelope.finishCommand}`
+    );
+  } finally {
+    fs.rmSync(ws.tmpDir, { recursive: true, force: true });
+  }
+});
+
+test('00094 AC6: printed review fix-finish instruction and fixer envelope omit --root outside a sandbox', () => {
+  const ws = setupWorkspace({
+    llmConfig: { fixer: { model: 'fixer-model-94x', effort: 'low' } }
+  });
+  try {
+    const { result: code, output } = runFixerDispatch(ws.tmpDir);
+    assert.equal(code, 0, `Review submit with a blocking finding dispatches the fixer:\n${output}`);
+    assertNoRootOnPrintedFollowUp(output, 'review fix-finish');
+
+    const state = stateManager.loadRunState(ws.tmpDir, 'run-94-fixer');
+    const envelope = state.steps[7].output.fixerEnvelope;
+    assert.ok(envelope, 'Persisted step 7 output must carry the fixer envelope');
+    assert.ok(
+      !envelope.finishCommand.includes('--root'),
+      `Persisted fixer finishCommand must omit --root:\n${envelope.finishCommand}`
+    );
+  } finally {
+    fs.rmSync(ws.tmpDir, { recursive: true, force: true });
+  }
+});
+
+// ---------------------------------------------------------------------------
+// AC7: printed dispatch lines are omitted when the harness payload has
+// no resolved model or no harness command/instruction.
+// ---------------------------------------------------------------------------
+
+const AC7_SPEC = `---
+slug: test-spec
+---
+# Test Spec
+## Acceptance Criteria
+- AC1: The system shall do the thing.
+`;
+
+function setupAc7Workspace(runId) {
+  const ws = setupWorkspace({ harness: { adapter: 'generic' } });
+  const specsDir = path.join(ws.tmpDir, '.sdw', 'specs');
+  fs.mkdirSync(specsDir, { recursive: true });
+  fs.writeFileSync(path.join(specsDir, 'test.md'), AC7_SPEC, 'utf8');
+  const stateDir = path.join(ws.tmpDir, '.sdw', 'state');
+  fs.mkdirSync(stateDir, { recursive: true });
+  const state = {
+    runId,
+    specSlug: 'test-spec',
+    specPath: '.sdw/specs/test.md',
+    status: 'paused',
+    dagTasks: [{
+      id: 'task-1-impl',
+      role: 'implementation',
+      title: 'Impl task',
+      coveredAcs: ['AC1'],
+      dependencies: []
+    }],
+    steps: { 4: { status: 'pending', tasks: {} } }
+  };
+  fs.writeFileSync(path.join(stateDir, `${runId}.state.json`), JSON.stringify(state, null, 2), 'utf8');
+  return ws;
+}
+
+// Drives the real non-JSON dispatch print (cmdTaskNext ->
+// printDispatchEnvelope) with a stubbed harness payload.
+function dispatchWithPayload(payload) {
+  const runId = 'run-94-ac7';
+  const ws = setupAc7Workspace(runId);
+  const original = harnessAdapters.formatDispatch;
+  harnessAdapters.formatDispatch = () => payload;
+  try {
+    const captured = captureConsole(() => sdwRun.cmdTaskNext({ root: ws.tmpDir, runId }));
+    return { ws, ...captured };
+  } finally {
+    harnessAdapters.formatDispatch = original;
+    fs.rmSync(ws.tmpDir, { recursive: true, force: true });
+  }
+}
+
+test('00094 AC7: dispatch print omits the model and harness command lines when the payload carries neither', () => {
+  const { result: code, output } = dispatchWithPayload({
+    harness: 'generic',
+    mode: 'instruction',
+    model: null,
+    effort: null
+  });
+  assert.equal(code, 0, `Task next must dispatch:\n${output}`);
+  assert.ok(/Harness:/.test(output), `Print still names the harness:\n${output}`);
+  assert.ok(!/^\s*Model:/m.test(output), `No model line may print without a resolved model:\n${output}`);
+  assert.ok(!/Harness command:/.test(output), `No harness command line may print without a command:\n${output}`);
+  assert.ok(
+    !/(Model|Effort|Harness command):[^\n]*(undefined|null)/.test(output),
+    `Print must not fabricate empty model/effort/command values:\n${output}`
+  );
+});
+
+test('00094 AC7: dispatch print shows the model line but omits the harness command line when only the command is absent', () => {
+  const { result: code, output } = dispatchWithPayload({
+    harness: 'generic',
+    mode: 'instruction',
+    model: 'ac7-model-x',
+    effort: 'high'
+  });
+  assert.equal(code, 0, `Task next must dispatch:\n${output}`);
+  const modelLine = output.split(/\r?\n/).find(line => /Model:/.test(line));
+  assert.ok(modelLine && modelLine.includes('ac7-model-x'), `Model line must show the resolved model:\n${output}`);
+  assert.ok(!/Harness command:/.test(output), `No harness command line may print without a command:\n${output}`);
+});
+
+test('00094 AC7: dispatch print shows the harness command line but omits the model line when only the model is absent', () => {
+  const { result: code, output } = dispatchWithPayload({
+    harness: 'opencode',
+    mode: 'cli',
+    command: 'opencode run "do it"',
+    model: null,
+    effort: null
+  });
+  assert.equal(code, 0, `Task next must dispatch:\n${output}`);
+  assert.ok(!/^\s*Model:/m.test(output), `No model line may print without a resolved model:\n${output}`);
+  const commandLine = output.split(/\r?\n/).find(line => /Harness command:/.test(line));
+  assert.ok(commandLine && commandLine.includes('opencode run'), `Harness command line must show the command:\n${output}`);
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
